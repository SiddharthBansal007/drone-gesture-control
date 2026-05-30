import cv2
import mediapipe as mp
import numpy as np
import tensorflow as tf
from collections import deque
import time
import os

# ── 1. Load Trained Model & Labels ──
model_dir = os.path.join(os.path.dirname(__file__), '..', 'models')
model = tf.keras.models.load_model(os.path.join(model_dir, 'gesture_model.h5'))
labels = np.load(os.path.join(model_dir, 'label_classes.npy'), allow_pickle=True)
print(f"Loaded model with classes: {list(labels)}")

# ── 2. MediaPipe Setup ──
mp_hands = mp.solutions.hands
mp_draw = mp.solutions.drawing_utils
hands = mp_hands.Hands(max_num_hands=1, min_detection_confidence=0.7, min_tracking_confidence=0.5)

# ── 3. Temporal Smoothing ──
# Sliding window of last 10 predictions — prevents flickering
prediction_window = deque(maxlen=10)
CONFIDENCE_THRESHOLD = 0.85

def get_smoothed_prediction(window):
    """Return gesture only if ≥70% of window agrees."""
    if len(window) == 0:
        return None, 0.0

    # Count occurrences of each gesture in the window
    gestures = [g for g, _ in window]
    most_common = max(set(gestures), key=gestures.count)
    agreement = gestures.count(most_common) / len(window)

    # Average confidence for the most common gesture
    avg_conf = np.mean([c for g, c in window if g == most_common])

    if agreement >= 0.7:
        return most_common, avg_conf
    return None, 0.0

# ── 4. Gesture-to-Command Mapping ──
GESTURE_COMMANDS = {
    'open_palm': 'HOVER / STAY',
    'fist': 'LAND',
    'index_up': 'ASCEND',
    'index_down': 'DESCEND',
    'two_fingers_left': 'MOVE LEFT',
    'two_fingers_right': 'MOVE RIGHT',
    'victory': 'MOVE FORWARD',
    'thumbs_up': 'TAKEOFF',
}

# ── 5. Main Loop ──
cap = cv2.VideoCapture(0)
prev_time = time.time()

while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.flip(frame, 1)
    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    results = hands.process(rgb_frame)

    gesture_text = "No hand detected"
    command_text = ""
    confidence = 0.0
    color = (100, 100, 100)  # Gray when no hand

    if results.multi_hand_landmarks:
        for hand_landmarks in results.multi_hand_landmarks:
            mp_draw.draw_landmarks(frame, hand_landmarks, mp_hands.HAND_CONNECTIONS)

            # Wrist-normalize landmarks (same as data collection)
            landmarks = hand_landmarks.landmark
            wrist = landmarks[0]
            row = []
            for lm in landmarks:
                row.extend([lm.x - wrist.x, lm.y - wrist.y, lm.z - wrist.z])

            # Predict
            input_data = np.array(row).reshape(1, -1)
            prediction = model.predict(input_data, verbose=0)[0]
            max_idx = np.argmax(prediction)
            confidence = prediction[max_idx]
            raw_gesture = labels[max_idx]

            # Add to sliding window only if above confidence threshold
            if confidence >= CONFIDENCE_THRESHOLD:
                prediction_window.append((raw_gesture, confidence))

            # Get smoothed prediction
            smoothed_gesture, smoothed_conf = get_smoothed_prediction(prediction_window)

            if smoothed_gesture:
                gesture_text = f"{smoothed_gesture} ({smoothed_conf:.0%})"
                command_text = GESTURE_COMMANDS.get(smoothed_gesture, "")
                color = (0, 255, 0)  # Green when confident
            else:
                gesture_text = f"Uncertain ({confidence:.0%})"
                color = (0, 165, 255)  # Orange when uncertain
    else:
        prediction_window.clear()

    # ── Display Info ──
    # Gesture label
    cv2.putText(frame, gesture_text, (10, 30),
                cv2.FONT_HERSHEY_SIMPLEX, 0.8, color, 2)

    # Drone command
    if command_text:
        cv2.putText(frame, f"Command: {command_text}", (10, 65),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 0), 2)

    # FPS counter
    curr_time = time.time()
    fps = 1 / (curr_time - prev_time) if (curr_time - prev_time) > 0 else 0
    prev_time = curr_time
    cv2.putText(frame, f"FPS: {fps:.0f}", (10, frame.shape[0] - 10),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)

    # Quit instruction
    cv2.putText(frame, "Press Q to quit", (frame.shape[1] - 160, frame.shape[0] - 10),
                cv2.FONT_HERSHEY_SIMPLEX, 0.4, (150, 150, 150), 1)

    cv2.imshow("Gesture Recognizer", frame)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

cap.release()
cv2.destroyAllWindows()
