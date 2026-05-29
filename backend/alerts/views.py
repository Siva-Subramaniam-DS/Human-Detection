"""
alerts/views.py
Alert management API.
"""
import json
import logging
from datetime import datetime
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.conf import settings

logger = logging.getLogger(__name__)


def _data_path(filename):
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


@api_view(['GET'])
def alerts_list(request):
    """GET /api/alerts/?resolved=false"""
    try:
        data = _read_json('alerts.json')
        alerts = data.get('alerts', [])

        resolved_param = request.GET.get('resolved', 'false').lower()
        if resolved_param == 'false':
            alerts = [a for a in alerts if not a.get('resolved')]
        elif resolved_param == 'true':
            alerts = [a for a in alerts if a.get('resolved')]
        # 'all' returns everything

        alerts = sorted(alerts, key=lambda x: x.get('timestamp', ''), reverse=True)
        return Response({'alerts': alerts, 'total': len(alerts)})
    except Exception as e:
        return Response({'error': str(e)}, status=500)


@api_view(['PATCH'])
def alerts_resolve(request, alert_id):
    """PATCH /api/alerts/<alert_id>/resolve/"""
    try:
        data = _read_json('alerts.json')
        alerts = data.get('alerts', [])
        found = False
        for alert in alerts:
            if alert['alert_id'] == alert_id:
                alert['resolved'] = True
                alert['resolved_at'] = datetime.now().isoformat()
                found = True
                break
        if not found:
            return Response({'error': 'Alert not found'}, status=404)

        data['alerts'] = alerts
        _write_json('alerts.json', data)
        return Response({'status': 'resolved', 'alert_id': alert_id})
    except Exception as e:
        return Response({'error': str(e)}, status=500)


@api_view(['DELETE'])
def alerts_delete(request, alert_id):
    """DELETE /api/alerts/<alert_id>/"""
    try:
        data = _read_json('alerts.json')
        alerts = data.get('alerts', [])
        original = len(alerts)
        alerts = [a for a in alerts if a['alert_id'] != alert_id]
        if len(alerts) == original:
            return Response({'error': 'Alert not found'}, status=404)
        data['alerts'] = alerts
        _write_json('alerts.json', data)
        return Response({'status': 'deleted'})
    except Exception as e:
        return Response({'error': str(e)}, status=500)
