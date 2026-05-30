import asyncio
import base64
import json
import time
import os
import csv

import cv2
import numpy as np
import mediapipe as mp
import tensorflow as tf
from collections import deque
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ── Paths ──
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MODEL_DIR = os.path.join(ROOT_DIR, 'models')
DATA_DIR = os.path.join(ROOT_DIR, 'data')
CONFIG_DIR = os.path.join(ROOT_DIR, 'config')
os.makedirs(CONFIG_DIR, exist_ok=True)

app = FastAPI(title="Drone Gesture Control API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Default Gesture Mapping ──
DEFAULT_GESTURE_COMMANDS = {
    'open_palm': 'HOVER / STAY',
    'fist': 'LAND',
    'index_up': 'ASCEND',
    'index_down': 'DESCEND',
    'two_fingers_left': 'MOVE LEFT',
    'two_fingers_right': 'MOVE RIGHT',
    'victory': 'MOVE FORWARD',
    'thumbs_up': 'TAKEOFF',
}

GESTURE_LIST = [
    'open_palm', 'fist', 'index_up', 'index_down',
    'two_fingers_left', 'two_fingers_right', 'victory', 'thumbs_up',
]

CONFIDENCE_THRESHOLD = 0.85


def get_mapping_path(profile: str = "default") -> str:
    return os.path.join(CONFIG_DIR, f'mapping_{profile}.json')


def load_gesture_commands(profile: str = "default") -> dict:
    path = get_mapping_path(profile)
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    return dict(DEFAULT_GESTURE_COMMANDS)


def save_gesture_commands(mapping: dict, profile: str = "default"):
    path = get_mapping_path(profile)
    with open(path, 'w') as f:
        json.dump(mapping, f, indent=2)


def get_profile_data_path(profile: str = "default") -> str:
    return os.path.join(DATA_DIR, f'gesture_data_{profile}.csv') if profile != "default" else os.path.join(DATA_DIR, 'gesture_data.csv')


def get_profile_model_dir(profile: str = "default") -> str:
    if profile == "default":
        return MODEL_DIR
    d = os.path.join(MODEL_DIR, profile)
    os.makedirs(d, exist_ok=True)
    return d


def load_model(profile: str = "default"):
    mdir = get_profile_model_dir(profile)
    model_path = os.path.join(mdir, 'gesture_model.h5')
    labels_path = os.path.join(mdir, 'label_classes.npy')
    if os.path.exists(model_path) and os.path.exists(labels_path):
        model = tf.keras.models.load_model(model_path)
        labels = np.load(labels_path, allow_pickle=True)
        return model, labels
    return None, None


def extract_landmarks(hand_landmarks):
    landmarks = hand_landmarks.landmark
    wrist = landmarks[0]
    row = []
    for lm in landmarks:
        row.extend([lm.x - wrist.x, lm.y - wrist.y, lm.z - wrist.z])
    return row


def get_smoothed_prediction(window):
    if len(window) == 0:
        return None, 0.0
    gestures = [g for g, _ in window]
    most_common = max(set(gestures), key=gestures.count)
    agreement = gestures.count(most_common) / len(window)
    avg_conf = float(np.mean([c for g, c in window if g == most_common]))
    if agreement >= 0.7:
        return most_common, avg_conf
    return None, 0.0


def decode_frame(data_url: str):
    if ',' in data_url:
        data_url = data_url.split(',', 1)[1]
    img_bytes = base64.b64decode(data_url)
    nparr = np.frombuffer(img_bytes, np.uint8)
    frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    return frame


# ── Evaluation cache ──
eval_cache: dict = {}


# ── REST endpoints ──

@app.get("/api/health")
async def health():
    model, labels = load_model()
    return {
        "status": "ok",
        "model_loaded": model is not None,
        "gestures": GESTURE_LIST,
        "commands": load_gesture_commands(),
    }


@app.get("/api/model/status")
async def model_status():
    model, labels = load_model()
    data_path = os.path.join(DATA_DIR, 'gesture_data.csv')
    sample_count = 0
    gesture_counts = {}
    if os.path.exists(data_path):
        import pandas as pd
        df = pd.read_csv(data_path)
        sample_count = len(df)
        gesture_counts = df['label'].value_counts().to_dict()
    return {
        "model_exists": model is not None,
        "total_samples": sample_count,
        "gesture_counts": gesture_counts,
        "gestures": GESTURE_LIST,
        "commands": load_gesture_commands(),
    }


# ── Mapping API ──

class MappingUpdate(BaseModel):
    mapping: dict


@app.get("/api/mapping")
async def get_mapping(profile: str = "default"):
    return {"mapping": load_gesture_commands(profile)}


@app.post("/api/mapping")
async def update_mapping(body: MappingUpdate, profile: str = "default"):
    save_gesture_commands(body.mapping, profile)
    return {"success": True}


# ── Multi-user profiles ──

@app.get("/api/profiles")
async def list_profiles():
    profiles = ["default"]
    if os.path.exists(DATA_DIR):
        for f in os.listdir(DATA_DIR):
            if f.startswith("gesture_data_") and f.endswith(".csv"):
                name = f[len("gesture_data_"):-len(".csv")]
                if name and name not in profiles:
                    profiles.append(name)
    if os.path.exists(MODEL_DIR):
        for d in os.listdir(MODEL_DIR):
            full = os.path.join(MODEL_DIR, d)
            if os.path.isdir(full) and d not in profiles:
                profiles.append(d)
    return {"profiles": profiles}


@app.post("/api/profiles/{profile}/train")
async def train_profile(profile: str):
    import pandas as pd
    from sklearn.model_selection import train_test_split
    from sklearn.preprocessing import LabelEncoder

    data_path = get_profile_data_path(profile)
    if not os.path.exists(data_path):
        return {"error": f"No training data for profile '{profile}'."}

    df = pd.read_csv(data_path)
    if len(df) < 50:
        return {"error": f"Only {len(df)} samples. Need at least 50."}

    X = df.drop('label', axis=1).values
    y_raw = df['label'].values

    encoder = LabelEncoder()
    y_int = encoder.fit_transform(y_raw)
    y = tf.keras.utils.to_categorical(y_int)
    num_classes = y.shape[1]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y_int
    )

    model = tf.keras.Sequential([
        tf.keras.layers.Input(shape=(63,)),
        tf.keras.layers.Dense(128, activation='relu'),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(64, activation='relu'),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(num_classes, activation='softmax'),
    ])
    model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
                  loss='categorical_crossentropy', metrics=['accuracy'])

    history = model.fit(X_train, y_train, epochs=50, batch_size=32, validation_split=0.2,
                        callbacks=[tf.keras.callbacks.EarlyStopping(patience=10, restore_best_weights=True)],
                        verbose=0)

    test_loss, test_acc = model.evaluate(X_test, y_test, verbose=0)

    mdir = get_profile_model_dir(profile)
    os.makedirs(mdir, exist_ok=True)
    model.save(os.path.join(mdir, 'gesture_model.h5'))
    np.save(os.path.join(mdir, 'label_classes.npy'), encoder.classes_)

    return {
        "success": True,
        "test_accuracy": round(float(test_acc), 4),
        "test_loss": round(float(test_loss), 4),
        "epochs_run": len(history.history['accuracy']),
        "classes": list(encoder.classes_),
        "train_samples": len(X_train),
        "test_samples": len(X_test),
    }


@app.post("/api/train")
async def train_model_endpoint():
    return await train_profile("default")


# ── Stats & Evaluation ──

@app.get("/api/stats")
async def get_stats():
    model, labels = load_model()
    data_path = os.path.join(DATA_DIR, 'gesture_data.csv')
    sample_count = 0
    gesture_counts = {}
    if os.path.exists(data_path):
        import pandas as pd
        df = pd.read_csv(data_path)
        sample_count = len(df)
        gesture_counts = df['label'].value_counts().to_dict()

    return {
        "model_exists": model is not None,
        "total_samples": sample_count,
        "gesture_counts": gesture_counts,
        "gestures": GESTURE_LIST,
        "confusion_matrix": eval_cache.get("confusion_matrix"),
        "class_labels": eval_cache.get("class_labels"),
        "test_accuracy": eval_cache.get("test_accuracy"),
        "per_class_accuracy": eval_cache.get("per_class_accuracy"),
        "avg_latency_ms": eval_cache.get("avg_latency_ms"),
    }


@app.post("/api/evaluate")
async def evaluate_model():
    import pandas as pd
    from sklearn.model_selection import train_test_split
    from sklearn.preprocessing import LabelEncoder
    from sklearn.metrics import confusion_matrix

    model, labels = load_model()
    if model is None:
        return {"error": "No model found. Train first."}

    data_path = os.path.join(DATA_DIR, 'gesture_data.csv')
    if not os.path.exists(data_path):
        return {"error": "No data found."}

    df = pd.read_csv(data_path)
    X = df.drop('label', axis=1).values
    y_raw = df['label'].values

    encoder = LabelEncoder()
    y_int = encoder.fit_transform(y_raw)
    y = tf.keras.utils.to_categorical(y_int)

    _, X_test, _, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y_int
    )
    _, _, _, y_test_int = train_test_split(
        X, y_int, test_size=0.2, random_state=42, stratify=y_int
    )

    # Measure latency
    latencies = []
    predictions = []
    for i in range(len(X_test)):
        inp = np.array(X_test[i], dtype=np.float32).reshape(1, -1)
        t0 = time.time()
        pred = model(inp, training=False)[0].numpy()
        latencies.append((time.time() - t0) * 1000)
        predictions.append(np.argmax(pred))

    predictions = np.array(predictions)
    test_acc = float(np.mean(predictions == y_test_int))

    cm = confusion_matrix(y_test_int, predictions)
    class_labels = list(encoder.classes_)

    # Per-class accuracy
    per_class = {}
    for i, label in enumerate(class_labels):
        mask = y_test_int == i
        if mask.sum() > 0:
            per_class[label] = float(np.mean(predictions[mask] == y_test_int[mask]))
        else:
            per_class[label] = 0.0

    eval_cache["confusion_matrix"] = cm.tolist()
    eval_cache["class_labels"] = class_labels
    eval_cache["test_accuracy"] = round(test_acc, 4)
    eval_cache["per_class_accuracy"] = per_class
    eval_cache["avg_latency_ms"] = round(float(np.mean(latencies)), 2)

    return {"success": True}


# ── WebSocket: Real-time gesture recognition ──

@app.websocket("/ws/recognize")
async def recognize_ws(websocket: WebSocket):
    await websocket.accept()

    profile = websocket.query_params.get("profile", "default")
    model, labels = load_model(profile)
    if model is None:
        await websocket.send_json({"error": "Model not loaded."})
        await websocket.close()
        return

    gesture_commands = load_gesture_commands(profile)

    mp_hands = mp.solutions.hands
    hands = mp_hands.Hands(max_num_hands=1, min_detection_confidence=0.7, min_tracking_confidence=0.5)
    prediction_window = deque(maxlen=10)
    prev_time = time.time()

    try:
        while True:
            data = await websocket.receive_text()
            frame = decode_frame(data)
            if frame is None:
                continue

            frame = cv2.flip(frame, 1)
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            results = hands.process(rgb_frame)

            curr_time = time.time()
            fps = 1 / (curr_time - prev_time) if (curr_time - prev_time) > 0 else 0
            prev_time = curr_time

            response = {
                "gesture": None, "confidence": 0.0, "command": None,
                "fps": round(fps, 1), "hand_detected": False, "landmarks": None,
            }

            if results.multi_hand_landmarks:
                hand_landmarks = results.multi_hand_landmarks[0]
                response["hand_detected"] = True

                lm_list = []
                for lm in hand_landmarks.landmark:
                    lm_list.append({"x": lm.x, "y": lm.y, "z": lm.z})
                response["landmarks"] = lm_list

                row = extract_landmarks(hand_landmarks)
                input_data = np.array(row, dtype=np.float32).reshape(1, -1)
                prediction = model(input_data, training=False)[0].numpy()
                max_idx = np.argmax(prediction)
                confidence = float(prediction[max_idx])
                raw_gesture = str(labels[max_idx])

                if confidence >= CONFIDENCE_THRESHOLD:
                    prediction_window.append((raw_gesture, confidence))

                smoothed_gesture, smoothed_conf = get_smoothed_prediction(prediction_window)
                if smoothed_gesture:
                    response["gesture"] = smoothed_gesture
                    response["confidence"] = round(smoothed_conf, 3)
                    cmd = gesture_commands.get(smoothed_gesture, "")
                    response["command"] = cmd if cmd != "NONE" else None
                else:
                    response["gesture"] = "uncertain"
                    response["confidence"] = round(confidence, 3)
            else:
                prediction_window.clear()

            await websocket.send_json(response)
    except WebSocketDisconnect:
        pass
    finally:
        hands.close()


# ── WebSocket: Data collection ──

@app.websocket("/ws/collect")
async def collect_ws(websocket: WebSocket):
    await websocket.accept()

    profile = websocket.query_params.get("profile", "default")
    mp_hands = mp.solutions.hands
    hands = mp_hands.Hands(max_num_hands=1, min_detection_confidence=0.7, min_tracking_confidence=0.5)

    collected_data = []
    recording = False
    current_gesture = None
    frame_count = 0
    samples_per_gesture = 400

    try:
        while True:
            raw = await websocket.receive_text()
            msg = json.loads(raw)
            action = msg.get("action")

            if action == "start_recording":
                current_gesture = msg.get("gesture")
                frame_count = 0
                recording = True
                await websocket.send_json({
                    "type": "status", "recording": True, "gesture": current_gesture,
                    "frame_count": 0, "total": samples_per_gesture,
                })
                continue

            if action == "stop_recording":
                recording = False
                await websocket.send_json({
                    "type": "status", "recording": False, "gesture": current_gesture,
                    "frame_count": frame_count,
                })
                continue

            if action == "save":
                os.makedirs(DATA_DIR, exist_ok=True)
                filepath = get_profile_data_path(profile)
                header = [f'f{i}' for i in range(63)] + ['label']
                file_exists = os.path.exists(filepath)
                with open(filepath, 'a', newline='') as f:
                    writer = csv.writer(f)
                    if not file_exists:
                        writer.writerow(header)
                    writer.writerows(collected_data)
                saved = len(collected_data)
                collected_data = []
                await websocket.send_json({"type": "saved", "samples_saved": saved})
                continue

            if action == "clear":
                collected_data = []
                await websocket.send_json({"type": "cleared"})
                continue

            if action == "frame":
                frame_data = msg.get("frame", "")
                frame = decode_frame(frame_data)
                if frame is None:
                    continue

                frame = cv2.flip(frame, 1)
                rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                results = hands.process(rgb_frame)

                response = {
                    "type": "frame_result", "hand_detected": False, "recording": recording,
                    "gesture": current_gesture, "frame_count": frame_count,
                    "total": samples_per_gesture, "total_collected": len(collected_data),
                    "landmarks": None,
                }

                if results.multi_hand_landmarks:
                    hand_landmarks = results.multi_hand_landmarks[0]
                    response["hand_detected"] = True

                    lm_list = []
                    for lm in hand_landmarks.landmark:
                        lm_list.append({"x": lm.x, "y": lm.y, "z": lm.z})
                    response["landmarks"] = lm_list

                    if recording and frame_count < samples_per_gesture:
                        row = extract_landmarks(hand_landmarks)
                        row.append(current_gesture)
                        collected_data.append(row)
                        frame_count += 1
                        response["frame_count"] = frame_count

                        if frame_count >= samples_per_gesture:
                            recording = False
                            response["recording"] = False

                await websocket.send_json(response)

    except WebSocketDisconnect:
        pass
    finally:
        hands.close()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8002)
