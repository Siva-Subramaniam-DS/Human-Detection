"""
camera/detector.py
ArUco detection + YOLOv8 pose estimation background thread.
Broadcasts results via Django Channels every ~100ms (max 10 fps).
"""
import os
import sys
import cv2
import json
import time
import uuid
import threading
import logging
import numpy as np
from datetime import datetime
from pathlib import Path
from collections import deque

import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

logger = logging.getLogger(__name__)

# ──────────────────────────────────────────────
# Lazy imports after Django setup
# ──────────────────────────────────────────────
_yolo_model = None
_model_loaded = False


def _load_yolo():
    global _yolo_model, _model_loaded
    try:
        from ultralytics import YOLO
        from django.conf import settings

        model_path = settings.YOLO_MODEL_PATH
        if Path(model_path).exists():
            logger.info(f"Loading custom model: {model_path}")
            _yolo_model = YOLO(str(model_path))
        else:
            fallback = settings.YOLO_FALLBACK_MODEL
            logger.info(f"Custom model not found, loading fallback: {fallback}")
            _yolo_model = YOLO(fallback)

        _model_loaded = True
        logger.info("YOLOv8 pose model loaded ✓")
    except Exception as e:
        logger.error(f"Failed to load YOLO model: {e}")
        _model_loaded = False


# ──────────────────────────────────────────────
# JSON helpers with filelock
# ──────────────────────────────────────────────
def _data_path(filename):
    from django.conf import settings
    return str(settings.DATA_DIR / filename)


def _read_json(filename):
    from filelock import FileLock
    path = _data_path(filename)
    lock = FileLock(path + '.lock')
    with lock:
        with open(path, 'r') as f:
            return json.load(f)


def _write_json(filename, data):
    from filelock import FileLock
    path = _data_path(filename)
    lock = FileLock(path + '.lock')
    with lock:
        with open(path, 'w') as f:
            json.dump(data, f, indent=2)


def _get_persons_map():
    """Returns {aruco_id: person_dict}"""
    try:
        data = _read_json('persons.json')
        return {p['aruco_id']: p for p in data.get('persons', [])}
    except Exception:
        return {}


# ──────────────────────────────────────────────
# Activity Classification
# ──────────────────────────────────────────────
# COCO keypoint indices:
# 0:nose, 1:left_eye, 2:right_eye, 3:left_ear, 4:right_ear
# 5:left_shoulder, 6:right_shoulder, 7:left_elbow, 8:right_elbow
# 9:left_wrist, 10:right_wrist, 11:left_hip, 12:right_hip
# 13:left_knee, 14:right_knee, 15:left_ankle, 16:right_ankle

KP_LEFT_SHOULDER = 5
KP_RIGHT_SHOULDER = 6
KP_LEFT_HIP = 11
KP_RIGHT_HIP = 12
KP_LEFT_KNEE = 13
KP_RIGHT_KNEE = 14
KP_LEFT_ANKLE = 15
KP_RIGHT_ANKLE = 16
KP_LEFT_WRIST = 9
KP_RIGHT_WRIST = 10

# Rolling ankle history for walking detection {aruco_id: deque}
_ankle_history = {}


def _visible(kps, idx, thresh=0.25):
    """Check if keypoint is visible (confidence > thresh)."""
    if idx >= len(kps):
        return False
    return kps[idx][2] > thresh


def _y(kps, idx):
    return kps[idx][1] if idx < len(kps) else 0


def _x(kps, idx):
    return kps[idx][0] if idx < len(kps) else 0


def classify_activity(keypoints, aruco_id):
    """
    Classify activity from keypoint array [[x, y, conf], ...].
    Supports both COCO (17 keypoints) and MPII (16 keypoints) formats.
    Returns (activity_str, confidence_float)
    """
    kps = keypoints  # shape (16 or 17, 3) list

    if not kps or len(kps) < 16:
        return 'standing', 0.60  # person detected but too occluded to classify

    # Detect keypoint format based on length
    if len(kps) == 16:
        # MPII Format
        KP_LEFT_SHOULDER = 13
        KP_RIGHT_SHOULDER = 12
        KP_LEFT_HIP = 3
        KP_RIGHT_HIP = 2
        KP_LEFT_KNEE = 4
        KP_RIGHT_KNEE = 1
        KP_LEFT_ANKLE = 5
        KP_RIGHT_ANKLE = 0
        KP_LEFT_WRIST = 15
        KP_RIGHT_WRIST = 10
    else:
        # COCO Format (17 keypoints)
        KP_LEFT_SHOULDER = 5
        KP_RIGHT_SHOULDER = 6
        KP_LEFT_HIP = 11
        KP_RIGHT_HIP = 12
        KP_LEFT_KNEE = 13
        KP_RIGHT_KNEE = 14
        KP_LEFT_ANKLE = 15
        KP_RIGHT_ANKLE = 16
        KP_LEFT_WRIST = 9
        KP_RIGHT_WRIST = 10

    # Check visibility with robust threshold
    ls_vis = _visible(kps, KP_LEFT_SHOULDER)
    rs_vis = _visible(kps, KP_RIGHT_SHOULDER)
    lh_vis = _visible(kps, KP_LEFT_HIP)
    rh_vis = _visible(kps, KP_RIGHT_HIP)
    lk_vis = _visible(kps, KP_LEFT_KNEE)
    rk_vis = _visible(kps, KP_RIGHT_KNEE)
    la_vis = _visible(kps, KP_LEFT_ANKLE)
    ra_vis = _visible(kps, KP_RIGHT_ANKLE)
    lw_vis = _visible(kps, KP_LEFT_WRIST)
    rw_vis = _visible(kps, KP_RIGHT_WRIST)

    # Use single shoulder as fallback if only one is visible
    if ls_vis:
        shoulder_y = _y(kps, KP_LEFT_SHOULDER)
        shoulder_x = _x(kps, KP_LEFT_SHOULDER)
    elif rs_vis:
        shoulder_y = _y(kps, KP_RIGHT_SHOULDER)
        shoulder_x = _x(kps, KP_RIGHT_SHOULDER)
    else:
        # No shoulder visible at all — estimate from head / neck / nose
        head_idx = 9 if len(kps) == 16 else 0
        head_vis = _visible(kps, head_idx)
        if head_vis:
            shoulder_y = _y(kps, head_idx) + 40  # approximate shoulder below head/nose
            shoulder_x = _x(kps, head_idx)
        else:
            return 'standing', 0.60  # person detected but too occluded to classify

    # Average y for paired joints where both are visible; fallback to single side
    def _avg_y(idx_l, idx_r):
        vis_l = _visible(kps, idx_l)
        vis_r = _visible(kps, idx_r)
        if vis_l and vis_r:
            return (_y(kps, idx_l) + _y(kps, idx_r)) / 2
        elif vis_l:
            return _y(kps, idx_l)
        elif vis_r:
            return _y(kps, idx_r)
        return None

    hip_y   = _avg_y(KP_LEFT_HIP,   KP_RIGHT_HIP)
    knee_y  = _avg_y(KP_LEFT_KNEE,  KP_RIGHT_KNEE)
    ankle_y = _avg_y(KP_LEFT_ANKLE, KP_RIGHT_ANKLE)

    # Calculate torso length as a scale reference
    torso_h = None
    shoulder_y_avg = _avg_y(KP_LEFT_SHOULDER, KP_RIGHT_SHOULDER)
    hip_y_avg = _avg_y(KP_LEFT_HIP, KP_RIGHT_HIP)
    if shoulder_y_avg is not None and hip_y_avg is not None:
        torso_h = abs(hip_y_avg - shoulder_y_avg)

    # ── Fall / Lying: use full-body keypoint bounding-box aspect ratio
    # Collect all visible keypoints to compute the full-body bounding box
    visible_kps = [kp for kp in kps if kp[2] > 0.20]
    if len(visible_kps) >= 4:
        all_x = [kp[0] for kp in visible_kps]
        all_y = [kp[1] for kp in visible_kps]
        bbox_w = max(all_x) - min(all_x)   # horizontal span across all visible joints
        bbox_h = max(all_y) - min(all_y)   # vertical span across all visible joints

        # A lying/fallen person is wider than tall in image space.
        # Threshold: width / height > 1.25  →  horizontal body orientation.
        if bbox_h > 10 and bbox_w > 10:
            aspect_ratio = bbox_w / bbox_h
            if aspect_ratio > 1.25:
                return 'lying_down', 0.95

        # Secondary check: if the vertical spread of keypoints (shoulder → ankle)
        # is less than 55 % of the horizontal spread → body is nearly horizontal.
        if ankle_y is not None and bbox_w > 0:
            body_vertical_span = abs(shoulder_y - ankle_y)
            if body_vertical_span < bbox_w * 0.55:
                return 'lying_down', 0.92

    # ── Raising hand: wrist significantly above shoulder
    wrist_y = None
    if lw_vis:
        wrist_y = _y(kps, KP_LEFT_WRIST)
    if rw_vis:
        wy = _y(kps, KP_RIGHT_WRIST)
        wrist_y = min(wrist_y, wy) if wrist_y is not None else wy

    # Threshold: hand raised above shoulder by at least 35% of torso height (or absolute 45px fallback)
    hand_thresh = torso_h * 0.35 if (torso_h is not None and torso_h > 20) else 45.0
    if wrist_y is not None and wrist_y < shoulder_y - hand_thresh:
        return 'raising_hand', 0.88

    # ── Sitting: hip y close to knee y
    if hip_y is not None and knee_y is not None:
        # Threshold: hip-knee vertical distance < 35% of torso height (or absolute 50px fallback)
        sit_thresh = torso_h * 0.35 if (torso_h is not None and torso_h > 20) else 50.0
        if abs(hip_y - knee_y) < sit_thresh:
            return 'sitting', 0.85

    # ── Walking: alternating ankle positions
    if la_vis and ra_vis:
        la_x = _x(kps, KP_LEFT_ANKLE)
        ra_x = _x(kps, KP_RIGHT_ANKLE)
        
        # Scale-invariant ankle distance: normalize by torso height
        scale = torso_h if (torso_h is not None and torso_h > 20) else 100.0
        norm_dist = abs(la_x - ra_x) / scale
        
        history = _ankle_history.setdefault(aruco_id, deque(maxlen=8))
        history.append(norm_dist)
        
        if len(history) >= 4:
            variance = np.var(history)
            # A walking person has alternating feet gap causing significant normalized variance
            if variance > 0.02:
                return 'walking', 0.82

    # ── Standing: default upright posture (shoulder above hip)
    if hip_y is not None and shoulder_y < hip_y:
        return 'standing', 0.80

    # ── Final fallback — person detected, classify as standing
    return 'standing', 0.70


# ──────────────────────────────────────────────
# Log activity to JSON
# ──────────────────────────────────────────────
def _log_activity(aruco_id, name, activity, confidence, keypoints, camera_id=0):
    from django.conf import settings
    try:
        data = _read_json('activity_log.json')
        logs = data.get('logs', [])

        entry = {
            'log_id': str(uuid.uuid4()),
            'aruco_id': aruco_id,
            'name': name,
            'activity': activity,
            'confidence': round(confidence, 4),
            'timestamp': datetime.now().isoformat(),
            'camera_id': camera_id,
            'keypoints': keypoints,
        }
        logs.append(entry)

        # Archive if over limit
        max_entries = settings.LOG_MAX_ENTRIES
        if len(logs) > max_entries:
            archive_date = datetime.now().strftime('%Y%m%d_%H%M%S')
            archive_name = f'activity_log_archive_{archive_date}.json'
            _write_json(archive_name, {'logs': logs[:-max_entries]})
            logs = logs[-max_entries:]

        data['logs'] = logs
        _write_json('activity_log.json', data)
    except Exception as e:
        logger.error(f"Log activity error: {e}")


def _create_alert(aruco_id, name, reason):
    try:
        data = _read_json('alerts.json')
        alerts = data.get('alerts', [])
        alert = {
            'alert_id': str(uuid.uuid4()),
            'aruco_id': aruco_id,
            'name': name,
            'reason': reason,
            'timestamp': datetime.now().isoformat(),
            'resolved': False,
            'resolved_at': None,
        }
        alerts.append(alert)
        data['alerts'] = alerts
        _write_json('alerts.json', data)
        logger.warning(f"ALERT created: {reason} for {name} (ID {aruco_id})")
    except Exception as e:
        logger.error(f"Create alert error: {e}")


def _count_unresolved_alerts():
    try:
        data = _read_json('alerts.json')
        return sum(1 for a in data.get('alerts', []) if not a.get('resolved'))
    except Exception:
        return 0


# ──────────────────────────────────────────────
# Draw skeleton on frame
# ──────────────────────────────────────────────
COCO_CONNECTIONS = [
    (0, 1), (0, 2), (1, 3), (2, 4),           # face
    (5, 6), (5, 7), (7, 9), (6, 8), (8, 10),   # arms
    (5, 11), (6, 12), (11, 12),                  # torso
    (11, 13), (13, 15), (12, 14), (14, 16),      # legs
]

MPII_CONNECTIONS = [
    (9, 8), (8, 7), (7, 6),                      # head & spine
    (6, 2), (2, 1), (1, 0),                      # right leg
    (6, 3), (3, 4), (4, 5),                      # left leg
    (7, 12), (12, 11), (11, 10),                # right arm
    (7, 13), (13, 14), (14, 15),                # left arm
]

ACTIVITY_COLORS = {
    'standing': (0, 255, 80),
    'sitting': (255, 140, 0),
    'walking': (0, 200, 255),
    'raising_hand': (180, 0, 255),
    'lying_down': (0, 0, 255),
    'unknown': (128, 128, 128),
}


def _draw_skeleton(frame, keypoints, color=(0, 255, 0)):
    connections = MPII_CONNECTIONS if len(keypoints) == 16 else COCO_CONNECTIONS
    for i, j in connections:
        if i < len(keypoints) and j < len(keypoints):
            kp_i, kp_j = keypoints[i], keypoints[j]
            if kp_i[2] > 0.05 and kp_j[2] > 0.05:
                pt1 = (int(kp_i[0]), int(kp_i[1]))
                pt2 = (int(kp_j[0]), int(kp_j[1]))
                cv2.line(frame, pt1, pt2, color, 3)
    for kp in keypoints:
        if kp[2] > 0.05:
            cv2.circle(frame, (int(kp[0]), int(kp[1])), 6, (0, 0, 255), -1)
            cv2.circle(frame, (int(kp[0]), int(kp[1])), 3, (255, 255, 255), -1)


# ──────────────────────────────────────────────
# Global state shared with stream.py
# ──────────────────────────────────────────────
class DetectorState:
    frame = None          # latest annotated frame (numpy array)
    detections = []       # latest detection list
    fps = 0.0
    camera_on = False
    model_loaded = False
    lock = threading.Lock()


state = DetectorState()

# Last alert times to avoid spamming
_last_alert_time = {}   # {aruco_id: timestamp}
ALERT_COOLDOWN_SEC = 30


# ──────────────────────────────────────────────
# Main detector thread
# ──────────────────────────────────────────────
def run_detector():
    """Background daemon thread — ArUco + YOLOv8 inference loop."""
    from django.conf import settings
    import asyncio
    from asgiref.sync import async_to_sync
    from channels.layers import get_channel_layer

    logger.info("Detector thread starting …")
    _load_yolo()
    state.model_loaded = _model_loaded

    # ArUco setup
    aruco_dict = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
    aruco_params = cv2.aruco.DetectorParameters()
    aruco_detector = cv2.aruco.ArucoDetector(aruco_dict, aruco_params)

    cam_idx = settings.CAMERA_INDEX
    cap = cv2.VideoCapture(cam_idx, cv2.CAP_DSHOW)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, settings.CAMERA_WIDTH)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, settings.CAMERA_HEIGHT)
    cap.set(cv2.CAP_PROP_FPS, 30)

    if not cap.isOpened():
        logger.warning(f"Camera {cam_idx} not available, trying index 1 …")
        cap = cv2.VideoCapture(1, cv2.CAP_DSHOW)

    state.camera_on = cap.isOpened()
    if not state.camera_on:
        logger.error("No camera found. Detector running in demo mode.")

    channel_layer = get_channel_layer()
    expand = settings.ARUCO_EXPAND_FACTOR
    broadcast_interval = 1.0 / settings.BROADCAST_FPS

    frame_times = deque(maxlen=30)
    last_broadcast = 0.0
    log_interval = 3.0   # log activity every N seconds per person
    last_logged = {}      # {aruco_id: timestamp}

    logger.info("Detector loop started ✓")

    while True:
        t_start = time.time()

        if not state.camera_on:
            # Demo mode — generate a placeholder frame
            frame = np.zeros((720, 1280, 3), dtype=np.uint8)
            cv2.putText(frame, 'NO CAMERA — DEMO MODE', (400, 360),
                        cv2.FONT_HERSHEY_SIMPLEX, 1.5, (0, 120, 255), 3)
            _update_state(frame, [], 0.0)
            time.sleep(0.1)
            continue

        ret, frame = cap.read()
        if not ret:
            time.sleep(0.05)
            continue

        # ── ArUco detection
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        corners, ids, _ = aruco_detector.detectMarkers(gray)

        detections = []
        persons_map = _get_persons_map()
        h, w = frame.shape[:2]

        if ids is not None:
            for corner, aruco_id in zip(corners, ids.flatten()):
                aruco_id = int(aruco_id)
                pts = corner[0].astype(int)

                # Person info
                person = persons_map.get(aruco_id)
                name = person['name'] if person else f'Unknown ID: {aruco_id}'
                role = person.get('role', '?') if person else 'unknown'

                # Marker bounding box
                x_min, y_min = pts.min(axis=0)
                x_max, y_max = pts.max(axis=0)
                marker_w = x_max - x_min
                marker_h = y_max - y_min

                # Expand region for person crop: asymmetric vertically to ensure legs & feet are captured
                cx, cy = (x_min + x_max) // 2, (y_min + y_max) // 2
                crop_half_w = int(marker_w * expand * 1.5)
                cy1 = max(0, cy - int(marker_h * expand * 2.0))  # Head is up
                cy2 = min(h, cy + int(marker_h * expand * 6.5))  # Feet/legs are far down
                cx1 = max(0, cx - crop_half_w)
                cx2 = min(w, cx + crop_half_w)

                activity = 'unknown'
                confidence = 0.0
                keypoints = []
                pose_box_drawn = False

                if _model_loaded and _yolo_model and (cx2 - cx1) > 20 and (cy2 - cy1) > 20:
                    crop = frame[cy1:cy2, cx1:cx2]
                    try:
                        results = _yolo_model(crop, verbose=False, conf=0.1)
                        if results and results[0].keypoints is not None:
                            kps_data = results[0].keypoints.data
                            if len(kps_data) > 0:
                                # Take the first (most confident) person
                                kps = kps_data[0].cpu().numpy()  # (17, 3)
                                # Convert crop coords back to full frame
                                kps_full = []
                                for kp in kps:
                                    fx = float(kp[0]) + cx1
                                    fy = float(kp[1]) + cy1
                                    fv = float(kp[2])
                                    kps_full.append([fx, fy, fv])

                                activity, confidence = classify_activity(kps_full, aruco_id)

                                # Draw skeleton on full frame
                                color = ACTIVITY_COLORS.get(activity, (0, 255, 0))
                                _draw_skeleton(frame, kps_full, color)
                                
                                # Draw bounding box around the person based on visible keypoints
                                valid_kps = [kp for kp in kps_full if kp[2] > 0.3]
                                if len(valid_kps) > 0:
                                    kpx = [kp[0] for kp in valid_kps]
                                    kpy = [kp[1] for kp in valid_kps]
                                    px_min, px_max = int(min(kpx)), int(max(kpx))
                                    py_min, py_max = int(min(kpy)), int(max(kpy))
                                    # Add some padding to the bounding box
                                    px_min, py_min = max(0, px_min - 20), max(0, py_min - 20)
                                    px_max, py_max = min(w, px_max + 20), min(h, py_max + 20)
                                    cv2.rectangle(frame, (px_min, py_min), (px_max, py_max), color, 2)
                                    
                                    # Dynamic premium label
                                    label = f'{name} | {activity.replace("_", " ")}'
                                    (text_w, text_h), baseline = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 2)
                                    cv2.rectangle(frame, (px_min, max(0, py_min - 30)), (px_min + text_w + 10, py_min), color, -1)
                                    cv2.putText(frame, label, (px_min + 5, py_min - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 2)
                                    pose_box_drawn = True

                                keypoints = kps_full
                    except Exception as e:
                        logger.debug(f"YOLO inference error: {e}")

                # Draw ArUco boundary or accent
                color = ACTIVITY_COLORS.get(activity, (0, 255, 255))
                if not pose_box_drawn:
                    cv2.polylines(frame, [pts], True, color, 2)
                    label = f'{name} | {activity.replace("_", " ")}'
                    (text_w, text_h), baseline = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 2)
                    cv2.rectangle(frame, (x_min, y_min - 30), (x_min + text_w + 10, y_min), color, -1)
                    cv2.putText(frame, label, (x_min + 5, y_min - 8),
                                cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 2)
                else:
                    # Draw a subtle cyan accent on the ArUco marker to show live identity mapping
                    cv2.polylines(frame, [pts], True, (0, 255, 255), 2)

                # Alert for lying down
                if activity == 'lying_down':
                    now = time.time()
                    last = _last_alert_time.get(aruco_id, 0)
                    if now - last > ALERT_COOLDOWN_SEC:
                        _create_alert(aruco_id, name, 'Person fell down / lying on ground')
                        _last_alert_time[aruco_id] = now

                # Log activity periodically
                now = time.time()
                last_log = last_logged.get(aruco_id, 0)
                if now - last_log > log_interval and activity != 'unknown':
                    _log_activity(aruco_id, name, activity, confidence, keypoints)
                    last_logged[aruco_id] = now

                detections.append({
                    'aruco_id': aruco_id,
                    'name': name,
                    'role': role,
                    'activity': activity,
                    'confidence': round(confidence, 4),
                    'bbox': [int(x_min), int(y_min), int(x_max), int(y_max)],
                    'keypoints': [[round(k[0], 1), round(k[1], 1), round(k[2], 3)]
                                  for k in keypoints],
                })
        else:
            # Fallback: No ArUco markers detected. Run YOLO on the full frame to detect people anyway.
            if _model_loaded and _yolo_model:
                try:
                    results = _yolo_model(frame, verbose=False, conf=0.1)
                    if results and results[0].keypoints is not None:
                        kps_data = results[0].keypoints.data
                        for i, kps_tensor in enumerate(kps_data):
                            kps = kps_tensor.cpu().numpy()
                            if len(kps) == 0: continue
                            
                            kps_full = [[float(kp[0]), float(kp[1]), float(kp[2])] for kp in kps]
                            # Use a dummy ID for unknown people
                            dummy_id = 9900 + i
                            activity, confidence = classify_activity(kps_full, dummy_id)
                            
                            color = ACTIVITY_COLORS.get(activity, (0, 255, 0))
                            _draw_skeleton(frame, kps_full, color)
                            
                            valid_kps = [kp for kp in kps_full if kp[2] > 0.3]
                            if len(valid_kps) > 0:
                                kpx = [kp[0] for kp in valid_kps]
                                kpy = [kp[1] for kp in valid_kps]
                                px_min, px_max = int(min(kpx)), int(max(kpx))
                                py_min, py_max = int(min(kpy)), int(max(kpy))
                                px_min, py_min = max(0, px_min - 20), max(0, py_min - 20)
                                px_max, py_max = min(w, px_max + 20), min(h, py_max + 20)
                                cv2.rectangle(frame, (px_min, py_min), (px_max, py_max), color, 2)
                                label = f'Unknown | {activity.replace("_", " ")}'
                                (text_w, text_h), baseline = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 2)
                                cv2.rectangle(frame, (px_min, max(0, py_min - 30)), (px_min + text_w + 10, py_min), color, -1)
                                cv2.putText(frame, label, (px_min + 5, py_min - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 2)

                                detections.append({
                                    'aruco_id': dummy_id,
                                    'name': 'Unknown',
                                    'role': 'guest',
                                    'activity': activity,
                                    'confidence': round(confidence, 4),
                                    'bbox': [px_min, py_min, px_max, py_max],
                                    'keypoints': [[round(k[0], 1), round(k[1], 1), round(k[2], 3)]
                                                  for k in kps_full],
                                })
                except Exception as e:
                    logger.debug(f"YOLO full-frame inference error: {e}")

        # ── FPS calc
        t_end = time.time()
        frame_times.append(t_end - t_start)
        fps = 1.0 / (sum(frame_times) / len(frame_times)) if frame_times else 0

        # ── Draw FPS overlay
        cv2.putText(frame, f'FPS: {fps:.1f}', (w - 130, 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 100), 2)

        _update_state(frame, detections, fps)

        # ── Broadcast via Channels (rate-limited)
        now = time.time()
        if now - last_broadcast >= broadcast_interval:
            last_broadcast = now
            unresolved = _count_unresolved_alerts()
            msg = {
                'type': 'detection_broadcast',
                'payload': {
                    'type': 'detection',
                    'timestamp': datetime.now().isoformat(),
                    'detections': detections,
                    'unresolved_alerts': unresolved,
                    'fps': round(fps, 1),
                },
            }
            try:
                async_to_sync(channel_layer.group_send)('monitor', msg)
            except Exception as e:
                logger.debug(f"WS broadcast error: {e}")


def _update_state(frame, detections, fps):
    with state.lock:
        state.frame = frame.copy()
        state.detections = detections
        state.fps = fps


# ──────────────────────────────────────────────
# Start detector in daemon thread
# ──────────────────────────────────────────────
_detector_thread = None


def start_detector():
    global _detector_thread
    if _detector_thread and _detector_thread.is_alive():
        return
    _detector_thread = threading.Thread(target=run_detector, daemon=True, name='ArUcoDetector')
    _detector_thread.start()
    logger.info("Detector thread launched ✓")
