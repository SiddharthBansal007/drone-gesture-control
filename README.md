# Drone Gesture Control System

A real-time hand gesture recognition system for controlling drones using a webcam. Built with a **Next.js** frontend and **FastAPI** backend, featuring MediaPipe hand tracking, a TensorFlow MLP classifier, and a 3D drone simulator.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Python](https://img.shields.io/badge/python-3.10+-green.svg)
![Next.js](https://img.shields.io/badge/Next.js-16-black.svg)

---

## Features

- **Real-time Gesture Recognition** - Webcam-based hand tracking via MediaPipe with temporal smoothing (10-frame window, 70% agreement threshold)
- **8 Gesture Commands** - Open palm, fist, index up/down, two fingers left/right, victory, thumbs up mapped to drone commands
- **3D Drone Simulator** - Interactive Three.js visualization that responds to gesture commands in real-time
- **Data Collection Pipeline** - Browser-based workflow to record gesture samples (400 frames per gesture)
- **Model Training** - Train an MLP classifier directly from the web UI with live accuracy feedback
- **Gesture Confirmation** - 1.5-second hold-to-confirm prevents accidental commands
- **Custom Gesture Mapping** - Reassign any gesture to any drone command
- **Multi-User Profiles** - Separate data collection and model training per user
- **Performance Dashboard** - Confusion matrix, per-class accuracy, latency metrics
- **Dark/Light Theme** - Toggle between themes with persistent preference
- **Command History** - Scrollable log of all confirmed commands with timestamps

## Architecture

```
Browser (Webcam) ──WebSocket──> FastAPI Backend
     │                              │
     │  base64 JPEG frames          │  MediaPipe hand detection
     │  @ 10 FPS                    │  21 landmarks -> 63 features
     │                              │  TensorFlow MLP inference
     │                              │
     │  <──JSON response────────────│
     │  gesture, confidence,
     │  command, landmarks
     │
     ▼
Next.js Frontend
  ├── Hand landmark overlay (Canvas)
  ├── 3D Drone simulator (Three.js)
  ├── Gesture confirmation ring
  └── Command history
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Three.js |
| Backend | FastAPI, Uvicorn, WebSockets |
| ML | TensorFlow/Keras, MediaPipe, scikit-learn |
| Hand Tracking | MediaPipe Hands (21 landmarks) |
| Model | MLP: Input(63) -> Dense(128, ReLU) -> Dropout(0.3) -> Dense(64, ReLU) -> Dropout(0.3) -> Dense(8, softmax) |

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+
- Webcam

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/drone-gesture-control.git
cd drone-gesture-control
```

### 2. Backend setup

```bash
# Create virtual environment
python -m venv venv

# Activate it
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r backend/requirements.txt
```

### 3. Frontend setup

```bash
cd frontend
npm install

# Create env file
cp .env.example .env.local
cd ..
```

### 4. Run the application

**Option A: Use the start script (Windows)**

```bash
start.bat
```

**Option B: Run manually (two terminals)**

Terminal 1 - Backend:
```bash
cd backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8002 --ws wsproto
```

Terminal 2 - Frontend:
```bash
cd frontend
npm run dev
```

### 5. Open the app

Navigate to [http://localhost:3000](http://localhost:3000)

## Usage Workflow

### Step 1: Collect Training Data

1. Go to **Collect Data** in the sidebar
2. Click **Start Camera** and allow webcam access
3. Select a gesture (e.g., "Open Palm")
4. Hold the gesture steady - 400 frames are auto-captured
5. Repeat for all 8 gestures
6. Click **Save** to persist the data

### Step 2: Train the Model

1. Go to **Train Model**
2. Verify you have 50+ samples
3. Click **Start Training**
4. Review accuracy and loss metrics

### Step 3: Control the Drone

1. Go to **Dashboard**
2. Click **Start Recognition**
3. Show gestures to the camera
4. Hold a gesture for 1.5 seconds to confirm a command
5. Watch the 3D drone simulator respond

## Gesture Reference

| Gesture | Command | Description |
|---------|---------|-------------|
| Open Palm | HOVER / STAY | Drone maintains position |
| Fist | LAND | Drone descends to ground |
| Index Up | ASCEND | Drone moves up |
| Index Down | DESCEND | Drone moves down |
| Two Fingers Left | MOVE LEFT | Drone moves left |
| Two Fingers Right | MOVE RIGHT | Drone moves right |
| Victory | MOVE FORWARD | Drone moves forward |
| Thumbs Up | TAKEOFF | Drone takes off |

Gesture-to-command mappings are fully customizable via the **Gesture Mapping** page.

## Project Structure

```
drone-gesture-control/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   └── main.py              # FastAPI app (REST + WebSocket endpoints)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx          # Dashboard (recognition + simulator)
│   │   │   ├── collect/page.tsx  # Data collection
│   │   │   ├── train/page.tsx    # Model training
│   │   │   ├── mapping/page.tsx  # Gesture mapping config
│   │   │   ├── stats/page.tsx    # Performance metrics
│   │   │   ├── layout.tsx        # Root layout
│   │   │   └── globals.css       # Design system
│   │   ├── components/
│   │   │   ├── DroneSimulator.tsx # Three.js 3D drone
│   │   │   ├── HandCanvas.tsx    # Landmark overlay
│   │   │   ├── ConfirmationRing.tsx
│   │   │   ├── GestureHistory.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   └── ClientLayout.tsx
│   │   ├── hooks/
│   │   │   ├── useWebcam.ts      # Camera access + frame capture
│   │   │   └── useWebSocket.ts   # WebSocket connection
│   │   ├── context/
│   │   │   └── ThemeContext.tsx   # Dark/light theme
│   │   └── lib/
│   │       └── config.ts         # API/WS base URLs
│   ├── .env.example
│   └── package.json
├── start.bat                      # One-click launcher (Windows)
├── requirements.txt               # Root-level Python deps
├── LICENSE
└── README.md
```

## API Reference

### REST Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Backend status and model info |
| GET | `/api/model/status` | Model existence, sample counts |
| POST | `/api/train` | Train model on default profile |
| POST | `/api/profiles/{profile}/train` | Train model for a specific profile |
| GET | `/api/mapping` | Get gesture-to-command mapping |
| POST | `/api/mapping` | Update gesture-to-command mapping |
| GET | `/api/profiles` | List all user profiles |
| GET | `/api/stats` | Model performance statistics |
| POST | `/api/evaluate` | Run model evaluation (confusion matrix, latency) |

### WebSocket Endpoints

| Endpoint | Description |
|----------|-------------|
| `/ws/recognize` | Real-time gesture recognition stream |
| `/ws/collect` | Data collection stream |

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8002` | Backend REST API URL |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:8002` | Backend WebSocket URL |

### Backend Port

The backend defaults to port 8002. Change it in `start.bat` or the `uvicorn` command.

## Troubleshooting

| Issue | Fix |
|-------|-----|
| WebSocket 400 Bad Request | Install wsproto: `pip install wsproto` and use `--ws wsproto` flag |
| Camera not detected | Ensure browser has webcam permissions and no other app is using it |
| Wrong gesture detection | Recollect training data, ensure hand is well-lit and centered |
| Port already in use | Kill existing processes: `netstat -ano \| findstr :8002` then `taskkill /PID <pid> /F` |
| 100% training accuracy | Collect more diverse samples in different lighting/angles |

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
