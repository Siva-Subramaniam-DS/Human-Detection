"""
monitor/consumers.py
Django Channels WebSocket consumer for live monitoring.
"""
import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer

logger = logging.getLogger(__name__)


class MonitorConsumer(AsyncWebsocketConsumer):
    GROUP_NAME = 'monitor'

    async def connect(self):
        await self.channel_layer.group_add(self.GROUP_NAME, self.channel_name)
        await self.accept()
        logger.info(f"WS connected: {self.channel_name}")

        # Send current state immediately on connect
        from camera.detector import state
        import asyncio
        asyncio.create_task(self._send_initial())

    async def _send_initial(self):
        import asyncio
        await asyncio.sleep(0.1)
        from camera.detector import state, _count_unresolved_alerts
        from asgiref.sync import sync_to_async
        from datetime import datetime

        with state.lock:
            detections = list(state.detections)
            fps = state.fps

        count_alerts = await sync_to_async(_count_unresolved_alerts)()
        await self.send(json.dumps({
            'type': 'detection',
            'timestamp': datetime.now().isoformat(),
            'detections': detections,
            'unresolved_alerts': count_alerts,
            'fps': round(fps, 1),
        }))

    async def disconnect(self, code):
        await self.channel_layer.group_discard(self.GROUP_NAME, self.channel_name)
        logger.info(f"WS disconnected: {self.channel_name}")

    async def receive(self, text_data=None, bytes_data=None):
        # Ping/pong keep-alive
        if text_data:
            try:
                msg = json.loads(text_data)
                if msg.get('type') == 'ping':
                    await self.send(json.dumps({'type': 'pong'}))
            except Exception:
                pass

    async def detection_broadcast(self, event):
        """Receive broadcast from channel layer and forward to WebSocket client."""
        payload = event.get('payload', {})
        await self.send(json.dumps(payload))
