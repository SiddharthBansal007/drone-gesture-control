import cv2
import mediapipe as mp
import csv
import os

# MediaPipe setup
mp_hands = mp.solutions.hands
mp_draw = mp.solutions.drawing_utils
hands = mp_hands.Hands(max_num_hands=1, min_detection_confidence=0.7, min_tracking_confidence=0.5)

# Gesture classes mapped to number keys
GESTURES = {
    ord('0'): 'open_palm',
    ord('1'): 'fist',
    ord('2'): 'index_up',
    ord('3'): 'index_down',
    ord('4'): 'two_fingers_left',
    ord('5'): 'two_fingers_right',
    ord('6'): 'victory',
    ord('7'): 'thumbs_up',
}

SAMPLES_PER_GESTURE = 400

# Storage
data = []
recording = False
current_gesture = None
frame_count = 0

# CSV header: 63 landmark features + label
header = [f'f{i}' for i in range(63)] + ['label']

cap = cv2.VideoCapture(0)

while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.flip(frame, 1)
    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    results = hands.process(rgb_frame)

    # Draw landmarks
    if results.multi_hand_landmarks:
        for hand_landmarks in results.multi_hand_landmarks:
            mp_draw.draw_landmarks(frame, hand_landmarks, mp_hands.HAND_CONNECTIONS)

            # Record if in recording mode
            if recording and frame_count < SAMPLES_PER_GESTURE:
                landmarks = hand_landmarks.landmark
                wrist = landmarks[0]

                # Wrist-normalize all 21 landmarks
                row = []
                for lm in landmarks:
                    row.extend([lm.x - wrist.x, lm.y - wrist.y, lm.z - wrist.z])

                row.append(current_gesture)
                data.append(row)
                frame_count += 1

                if frame_count >= SAMPLES_PER_GESTURE:
                    recording = False
                    print(f"Done recording '{current_gesture}' — {frame_count} samples collected.")

    # Display status on frame
    if recording:
        status = f"Recording: {current_gesture} [{frame_count}/{SAMPLES_PER_GESTURE}]"
        cv2.putText(frame, status, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)
    else:
        cv2.putText(frame, "Press 0-7 to record a gesture | S=Save | Q=Quit", (10, 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2)

    # Show total collected
    cv2.putText(frame, f"Total samples: {len(data)}", (10, 60),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 0), 2)

    cv2.imshow("Gesture Data Collection", frame)

    key = cv2.waitKey(1) & 0xFF

    # Start recording a gesture
    if key in GESTURES and not recording:
        current_gesture = GESTURES[key]
        frame_count = 0
        recording = True
        print(f"Recording '{current_gesture}'... hold the gesture steady.")

    # Save to CSV
    elif key == ord('s'):
        os.makedirs('../data', exist_ok=True)
        filepath = os.path.join(os.path.dirname(__file__), '..', 'data', 'gesture_data.csv')

        # Append if file exists, otherwise write with header
        file_exists = os.path.exists(filepath)
        with open(filepath, 'a', newline='') as f:
            writer = csv.writer(f)
            if not file_exists:
                writer.writerow(header)
            writer.writerows(data)

        print(f"Saved {len(data)} samples to data/gesture_data.csv")
        data = []

    # Quit
    elif key == ord('q'):
        if data:
            print(f"Warning: {len(data)} unsaved samples! Press 's' to save first.")
        else:
            break

cap.release()
cv2.destroyAllWindows()
