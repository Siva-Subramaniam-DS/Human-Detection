"""
camera/analyze_views.py
Upload a photo or video, run YOLOv8 pose inference, return annotated result.
"""
import os
import cv2
import uuid
import logging
import numpy as np
import tempfile
import base64
from pathlib import Path

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response

logger = logging.getLogger(__name__)

ALLOWED_IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.bmp', '.webp'}
ALLOWED_VIDEO_EXTS = {'.mp4', '.avi', '.mov', '.mkv', '.webm'}


def _get_model():
    """Load the YOLO model (reuses the already-loaded singleton from detector)."""
    try:
        from camera.detector import _yolo_model, _model_loaded, _load_yolo
        if not _model_loaded:
            _load_yolo()
        from camera.detector import _yolo_model as model
        return model
    except Exception as e:
        logger.error(f"Failed to get model: {e}")
        return None


def _run_pose_inference(frame, model, source_type='Photo'):
    """
    Run pose inference on a single frame.
    Returns (annotated_frame, list_of_person_dicts)
    """
    from camera.detector import (
        classify_activity, _draw_skeleton, ACTIVITY_COLORS,
        _ankle_history, _log_activity, _create_alert
    )

    results = model(frame, verbose=False, conf=0.1)
    persons = []
    annotated = frame.copy()
    h, w = annotated.shape[:2]

    if not results or results[0].keypoints is None:
        return annotated, persons

    kps_data = results[0].keypoints.data

    for i, kps_tensor in enumerate(kps_data):
        kps = kps_tensor.cpu().numpy()
        if len(kps) == 0:
            continue

        kps_full = [[float(kp[0]), float(kp[1]), float(kp[2])] for kp in kps]
        dummy_id = 8800 + i
        name = f"Manual Upload ({source_type})"
        activity, confidence = classify_activity(kps_full, dummy_id)

        # Log to activity_log.json
        try:
            _log_activity(
                aruco_id=dummy_id,
                name=name,
                activity=activity,
                confidence=confidence,
                keypoints=kps_full,
                camera_id=-1  # represents manual upload
            )
        except Exception as e:
            logger.error(f"Failed to log manual upload activity: {e}")

        # Create alert if lying down
        if activity == 'lying_down':
            try:
                _create_alert(
                    aruco_id=dummy_id,
                    name=name,
                    reason=f"Fall detected via manual {source_type.lower()} upload"
                )
            except Exception as e:
                logger.error(f"Failed to create manual upload alert: {e}")

        color = ACTIVITY_COLORS.get(activity, (0, 255, 0))
        _draw_skeleton(annotated, kps_full, color)

        valid_kps = [kp for kp in kps_full if kp[2] > 0.05]
        bbox = None
        if valid_kps:
            kpx = [kp[0] for kp in valid_kps]
            kpy = [kp[1] for kp in valid_kps]
            px_min = max(0, int(min(kpx)) - 20)
            py_min = max(0, int(min(kpy)) - 20)
            px_max = min(w, int(max(kpx)) + 20)
            py_max = min(h, int(max(kpy)) + 20)
            bbox = [px_min, py_min, px_max, py_max]

            cv2.rectangle(annotated, (px_min, py_min), (px_max, py_max), color, 2)
            label = f'Person {i+1} | {activity}'
            label_bg_w = min(len(label) * 11 + 8, w - px_min)
            cv2.rectangle(annotated, (px_min, max(0, py_min - 32)),
                          (px_min + label_bg_w, py_min), color, -1)
            cv2.putText(annotated, label, (px_min + 4, py_min - 8),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 2)

        persons.append({
            'person_id': i + 1,
            'activity': activity,
            'confidence': round(confidence, 4),
            'bbox': bbox,
        })

    return annotated, persons


@api_view(['POST'])
@parser_classes([MultiPartParser])
def analyze_image(request):
    """
    POST /api/analyze/image/
    Accepts: multipart/form-data with field 'file'
    Returns: JSON with base64-encoded annotated image + detections
    """
    if 'file' not in request.FILES:
        return Response({'error': 'No file provided. Use multipart field "file".'}, status=400)

    uploaded = request.FILES['file']
    ext = Path(uploaded.name).suffix.lower()

    if ext not in ALLOWED_IMAGE_EXTS:
        return Response({
            'error': f'Unsupported image format "{ext}". Allowed: {", ".join(ALLOWED_IMAGE_EXTS)}'
        }, status=400)

    model = _get_model()
    if model is None:
        return Response({'error': 'Model not loaded. Please try again shortly.'}, status=503)

    try:
        # Decode image from memory
        file_bytes = np.frombuffer(uploaded.read(), dtype=np.uint8)
        frame = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
        if frame is None:
            return Response({'error': 'Could not decode image file.'}, status=400)

        annotated, persons = _run_pose_inference(frame, model, source_type='Photo')

        # Encode annotated image as base64
        ret, buf = cv2.imencode('.jpg', annotated, [cv2.IMWRITE_JPEG_QUALITY, 88])
        if not ret:
            return Response({'error': 'Failed to encode output image.'}, status=500)

        img_b64 = base64.b64encode(buf.tobytes()).decode('utf-8')

        return Response({
            'type': 'image',
            'filename': uploaded.name,
            'persons_detected': len(persons),
            'persons': persons,
            'annotated_image': f'data:image/jpeg;base64,{img_b64}',
        })

    except Exception as e:
        logger.error(f"Image analysis error: {e}")
        return Response({'error': str(e)}, status=500)


@api_view(['POST'])
@parser_classes([MultiPartParser])
def analyze_video(request):
    """
    POST /api/analyze/video/
    Accepts: multipart/form-data with field 'file'
    Returns: JSON with per-frame summary + base64-encoded annotated preview frame
    """
    if 'file' not in request.FILES:
        return Response({'error': 'No file provided. Use multipart field "file".'}, status=400)

    uploaded = request.FILES['file']
    ext = Path(uploaded.name).suffix.lower()

    if ext not in ALLOWED_VIDEO_EXTS:
        return Response({
            'error': f'Unsupported video format "{ext}". Allowed: {", ".join(ALLOWED_VIDEO_EXTS)}'
        }, status=400)

    model = _get_model()
    if model is None:
        return Response({'error': 'Model not loaded. Please try again shortly.'}, status=503)

    # Save to temp file (OpenCV needs a file path for video)
    suffix = ext if ext else '.mp4'
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            for chunk in uploaded.chunks():
                tmp.write(chunk)
            tmp_path = tmp.name

        cap = cv2.VideoCapture(tmp_path)
        if not cap.isOpened():
            return Response({'error': 'Could not open video file.'}, status=400)

        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        duration_sec = round(total_frames / fps, 2) if fps > 0 else 0

        # Sample up to 30 evenly-spaced frames for analysis
        max_sample = 30
        if total_frames <= max_sample:
            sample_indices = list(range(total_frames))
        else:
            step = total_frames // max_sample
            sample_indices = list(range(0, total_frames, step))[:max_sample]

        activity_counts = {}
        preview_frame_b64 = None
        frame_results = []

        for fidx in sample_indices:
            cap.set(cv2.CAP_PROP_POS_FRAMES, fidx)
            ret, frame = cap.read()
            if not ret:
                continue

            annotated, persons = _run_pose_inference(frame, model, source_type='Video')

            for p in persons:
                act = p['activity']
                activity_counts[act] = activity_counts.get(act, 0) + 1

            if preview_frame_b64 is None and persons:
                # Use first frame with detections as the preview
                ret2, buf = cv2.imencode('.jpg', annotated, [cv2.IMWRITE_JPEG_QUALITY, 82])
                if ret2:
                    preview_frame_b64 = 'data:image/jpeg;base64,' + \
                        base64.b64encode(buf.tobytes()).decode('utf-8')

            frame_results.append({
                'frame_index': fidx,
                'timestamp_sec': round(fidx / fps, 2),
                'persons_detected': len(persons),
                'activities': [p['activity'] for p in persons],
            })

        cap.release()

        # If no preview found (no people at all), use first sampled frame
        if preview_frame_b64 is None and sample_indices:
            cap2 = cv2.VideoCapture(tmp_path)
            cap2.set(cv2.CAP_PROP_POS_FRAMES, sample_indices[0])
            ret3, frame3 = cap2.read()
            cap2.release()
            if ret3:
                ret4, buf4 = cv2.imencode('.jpg', frame3, [cv2.IMWRITE_JPEG_QUALITY, 82])
                if ret4:
                    preview_frame_b64 = 'data:image/jpeg;base64,' + \
                        base64.b64encode(buf4.tobytes()).decode('utf-8')

        dominant_activity = max(activity_counts, key=activity_counts.get) \
            if activity_counts else 'none'

        return Response({
            'type': 'video',
            'filename': uploaded.name,
            'total_frames': total_frames,
            'duration_sec': duration_sec,
            'fps': round(fps, 1),
            'frames_analyzed': len(frame_results),
            'activity_counts': activity_counts,
            'dominant_activity': dominant_activity,
            'frame_results': frame_results,
            'preview_image': preview_frame_b64,
        })

    except Exception as e:
        logger.error(f"Video analysis error: {e}")
        return Response({'error': str(e)}, status=500)
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except Exception:
                pass
