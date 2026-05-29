# SafeGuard HAMS (Human Activity Monitoring System)

SafeGuard HAMS is an enterprise-grade, real-time AI-powered command center designed for automated human activity tracking, safety monitoring, and fall detection. The system leverages **ArUco markers** for precise personnel identification, **YOLOv8** for real-time posture analysis/skeleton drawing, and a **dynamic geometry classifier** to track and record human activity statuses.

---

## 🏗️ Dual-System Architecture Overview

This repository hosts a hybrid architecture comprised of two specialized systems sharing a React frontend. Both systems are designed to provide robust security, but they operate through different backend servers:

```text
📁 Human Detection (Root Directory)
├── 📁 backend/
│   ├── 📁 camera/         # ArUco tracking, YOLOv8 pose logic, and Analyze views
│   ├── 📁 core/           # Django ASGI server configurations and URLs
│   ├── 📁 monitor/        # WebSockets consumers and channel routing
│   ├── 📁 data/           # JSON databases (alerts, persons, logs)
│   └── 📄 app.py          # FastAPI server (Access control & Face/RFID logging)
├── 📁 frontend/
│   └── 📁 src/            # React 18 frontend dashboard, pages, and dynamic hooks
├── 📄 start_backend.bat   # Launches HAMS Django Daphne server (Port 8000)
├── 📄 start_frontend.bat  # Launches React frontend (Port 3000)
└── 📄 start_system.py     # Launches SafeGuard FastAPI & Face Auth system
```

### 1. HAMS Command Center (Django ASGI)
* **Backend Framework**: Django Channels + Daphne ASGI Server (Port `8000`)
* **Computer Vision**: OpenCV + Ultralytics YOLOv8 Pose Estimation
* **Core Functions**:
  * Real-time webcam processing via ArUco identity tagging.
  * Asynchronous MJPEG stream generation.
  * WebSockets broadcasting of coordinates, posture data, and alerts at ~10 FPS.
  * Manual upload analyzer supporting dynamic format estimation (COCO 17-keypoint vs custom MPII 16-keypoint formats).

### 2. Access Guard (FastAPI App)
* **Backend Framework**: FastAPI + Uvicorn (Port `8000` default, customizable)
* **Core Functions**:
  * Face authentication logs and RFID access tracking.
  * Safety alert logs for zone check-ins (e.g. helmets, unauthorized entries).
  * Direct interaction with local terminal hardware scripts (`face_auth.py` / `safety_analysis.py`).

> [!WARNING]
> **Port Conflict Notice**: Since both the Django HAMS backend and the FastAPI Access backend default to port `8000`, they cannot run on the same port simultaneously. Choose the startup procedure corresponding to the system you want to run.

---

## ✨ Advanced AI Capabilities

### 1. Dynamic Keypoint Resolution (COCO vs. MPII)
Our system features an automated format detection engine built to support both standard and custom-trained pose networks:
* **Standard COCO Models** (17 keypoints: eyes, ears, shoulders, hips, knees, ankles, wrists).
* **Custom MPII Models** (16 keypoints: head top, neck, pelvis, thorax, and custom joint indices).
The classifier automatically maps joints and connects bones based on the format of your loaded model weights (`best.pt`), preventing scrambled skeletons.

### 2. Geometric Postural Classifier
Joint coordinates are processed in real-time to compute scale-invariant postures:
* 🏃‍♂️ **Walking**: Tracks alternating leg distance variance over a rolling 8-frame history.
* 🪑 **Sitting**: Evaluates hip-to-knee vertical distance against torso length.
* 🙋 **Raising Hand**: Triggers when wrist coordinates pass above the shoulders.
* 🛌 **Lying Down (Falls)**: Computes the full-body bounding box aspect ratio (width vs height) and vertical bone span.
* 🧍 **Standing**: Default upright pose where shoulder remains vertically higher than the hip.

---

## 🚀 Getting Started & Installation

### Prerequisites
Make sure you have the following installed on your machine:
* **Python 3.10+** (Required for YOLOv8 and Django Channels ASGI)
* **Node.js 18+** (Required for React and Vite package manager)
* A USB webcam or laptop camera connected to your system.

---

### Step-by-Step Installation

#### 1. Setup the Python Virtual Environment
Open a terminal in the project's root directory and run:

```bash
# Create the virtual environment
python -m venv .venv

# Activate the virtual environment
# On Windows:
.venv\Scripts\activate
# On macOS/Linux:
source .venv/bin/activate
```

#### 2. Install Python Dependencies
With the virtual environment activated, install the required packages:

```bash
pip install -r requirements.txt
```

> [!NOTE]
> If you are running the HAMS Django ASGI backend, also ensure `django`, `channels`, `daphne`, `django-cors-headers`, `djangorestframework`, and `ultralytics` are installed in your active environment:
> ```bash
> pip install django channels daphne django-cors-headers djangorestframework ultralytics filelock
> ```

#### 3. Setup the React Frontend
Open a new terminal, navigate into the `/frontend` directory, and install the Node modules:

```bash
cd frontend
npm install
```

---

## 🏃‍♂️ How to Run the Applications

### Option A: Running the HAMS Activity Monitor (Recommended)
This mode runs the full camera monitoring system, ArUco identity mapping, WebSocket broadcasting, and the **Photo/Video Upload Activity Analyzer**.

1. **Activate the Backend (Django Daphne)**:
   In your root directory, run:
   ```bash
   .\start_backend.bat
   ```
2. **Activate the Frontend (React)**:
   In a separate terminal or inside the `/frontend` folder, run:
   ```bash
   ..\start_frontend.bat
   ```
3. Open your browser and navigate to: **[http://localhost:3000](http://localhost:3000)**.

---

### Option B: Running the SafeGuard Access System (FastAPI)
This mode runs the smart entry authentication dashboard alongside local terminal face/RFID hardware integration.

1. **Start the Integrated Services**:
   In your root directory, run:
   ```bash
   python start_system.py
   ```
2. **Access the Telemetry Dashboard**:
   Open the `/dashboard/index.html` file in your browser to view access logs and terminal logs.

---

## 🔍 Using the Activity Analyzer (Photo & Video Upload)

The dashboard contains an **Activity Analyzer** page that allows you to drag-and-drop any photo or video file to run instant pose estimation on demand:

* **Automatic Saving**: Every analyzed photo or sampled video frame is automatically logged in the backend's persistent JSON database (`activity_log.json`) and shows up in your **Logs** history tab as `Manual Upload (Photo)` or `Manual Upload (Video)`.
* **Automatic Fall Alerts**: If you upload an image or video containing a person lying down on the ground, the system automatically registers a fall and generates an unresolved entry under the **Alerts** tab.
