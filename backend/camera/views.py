"""
camera/views.py
MJPEG stream endpoint + ArUco marker image generator.
"""
import cv2
import numpy as np
import logging
from django.http import StreamingHttpResponse, HttpResponse
from rest_framework.decorators import api_view
from rest_framework.response import Response

logger = logging.getLogger(__name__)


async def mjpeg_stream(request):
    from camera.stream import mjpeg_frame_generator
    return StreamingHttpResponse(
        mjpeg_frame_generator(),
        content_type='multipart/x-mixed-replace; boundary=frame',
    )


@api_view(['GET'])
def aruco_marker_image(request, aruco_id):
    """Generate and return a PNG of the requested ArUco marker."""
    try:
        aruco_id = int(aruco_id)
        aruco_dict = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
        # Marker size 300x300 px, border 1 cell
        marker_img = cv2.aruco.generateImageMarker(aruco_dict, aruco_id, 300)

        # Add white border & label for printing
        padded = cv2.copyMakeBorder(marker_img, 30, 50, 30, 30,
                                    cv2.BORDER_CONSTANT, value=255)
        cv2.putText(padded, f'ArUco ID: {aruco_id}',
                    (30, padded.shape[0] - 12),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, 0, 2)

        ret, buf = cv2.imencode('.png', padded)
        if not ret:
            return Response({'error': 'Encode failed'}, status=500)

        response = HttpResponse(buf.tobytes(), content_type='image/png')
        response['Content-Disposition'] = f'attachment; filename="aruco_{aruco_id}.png"'
        return response
    except Exception as e:
        logger.error(f"ArUco gen error: {e}")
        return Response({'error': str(e)}, status=500)


@api_view(['GET'])
def camera_status(request):
    from camera.detector import state, _model_loaded
    return Response({
        'camera_on': state.camera_on,
        'model_loaded': _model_loaded,
        'fps': round(state.fps, 1),
    })
