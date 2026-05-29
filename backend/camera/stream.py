"""
camera/stream.py
MJPEG streaming response generator.
"""
import cv2
import asyncio
import logging

logger = logging.getLogger(__name__)


async def mjpeg_frame_generator():
    """Yields MJPEG frames from the global detector state."""
    from camera.detector import state

    BOUNDARY = b'--frame\r\n'
    HEADER = b'Content-Type: image/jpeg\r\n\r\n'

    while True:
        with state.lock:
            frame = state.frame

        if frame is None:
            await asyncio.sleep(0.05)
            continue

        ret, jpeg = cv2.imencode(
            '.jpg', frame,
            [cv2.IMWRITE_JPEG_QUALITY, 80]
        )
        if not ret:
            await asyncio.sleep(0.05)
            continue

        yield BOUNDARY + HEADER + jpeg.tobytes() + b'\r\n'
        await asyncio.sleep(1 / 25)  # 25 fps stream cap
