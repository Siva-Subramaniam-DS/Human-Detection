"""
camera/log_views.py
Activity log API endpoints.
"""
import json
import logging
from datetime import datetime
from rest_framework.decorators import api_view
from rest_framework.response import Response

logger = logging.getLogger(__name__)


def _read_json(filename):
    from filelock import FileLock
    from django.conf import settings
    path = str(settings.DATA_DIR / filename)
    lock = FileLock(path + '.lock')
    with lock:
        with open(path, 'r') as f:
            return json.load(f)


@api_view(['GET'])
def logs_list(request):
    """GET /api/logs/?aruco_id=&date=&activity=&page=&page_size="""
    try:
        data = _read_json('activity_log.json')
        logs = data.get('logs', [])

        # Filters
        aruco_id = request.GET.get('aruco_id')
        date_filter = request.GET.get('date')
        activity_filter = request.GET.get('activity')

        if aruco_id:
            logs = [l for l in logs if str(l.get('aruco_id')) == str(aruco_id)]
        if date_filter:
            logs = [l for l in logs if l.get('timestamp', '').startswith(date_filter)]
        if activity_filter:
            logs = [l for l in logs if l.get('activity') == activity_filter]

        # Sort newest first
        logs = sorted(logs, key=lambda x: x.get('timestamp', ''), reverse=True)

        # Pagination
        page_size = int(request.GET.get('page_size', 50))
        page = int(request.GET.get('page', 1))
        total = len(logs)
        start = (page - 1) * page_size
        end = start + page_size
        page_logs = logs[start:end]

        # Strip heavy keypoints from list view for performance
        for entry in page_logs:
            entry.pop('keypoints', None)

        return Response({
            'total': total,
            'page': page,
            'page_size': page_size,
            'pages': (total + page_size - 1) // page_size,
            'logs': page_logs,
        })
    except Exception as e:
        logger.error(f"Logs list error: {e}")
        return Response({'error': str(e)}, status=500)
