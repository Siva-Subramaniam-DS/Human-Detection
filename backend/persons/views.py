"""
persons/views.py
Person registration CRUD API.
"""
import json
import os
import uuid
import logging
from datetime import datetime
from pathlib import Path
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser, JSONParser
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
def persons_list(request):
    """GET /api/persons/"""
    try:
        data = _read_json('persons.json')
        return Response(data)
    except Exception as e:
        return Response({'error': str(e)}, status=500)


@api_view(['POST'])
@parser_classes([MultiPartParser, JSONParser])
def persons_register(request):
    """POST /api/persons/register/"""
    try:
        aruco_id = int(request.data.get('aruco_id', -1))
        if aruco_id < 0:
            return Response({'error': 'aruco_id is required'}, status=400)

        name = request.data.get('name', '').strip()
        role = request.data.get('role', 'worker').strip()
        if not name:
            return Response({'error': 'name is required'}, status=400)

        data = _read_json('persons.json')
        persons = data.get('persons', [])

        # Check duplicate
        if any(p['aruco_id'] == aruco_id for p in persons):
            return Response({'error': f'ArUco ID {aruco_id} already registered'}, status=409)

        photo_filename = None
        if 'photo' in request.FILES:
            photo = request.FILES['photo']
            ext = Path(photo.name).suffix or '.jpg'
            safe_name = f"{aruco_id}_{name.replace(' ', '_')}{ext}"
            photo_dir = settings.MEDIA_ROOT / 'photos'
            photo_dir.mkdir(parents=True, exist_ok=True)
            save_path = photo_dir / safe_name
            with open(save_path, 'wb') as f:
                for chunk in photo.chunks():
                    f.write(chunk)
            photo_filename = safe_name

        person = {
            'aruco_id': aruco_id,
            'name': name,
            'role': role,
            'registered_at': datetime.now().isoformat(),
            'photo': photo_filename,
        }
        persons.append(person)
        data['persons'] = persons
        _write_json('persons.json', data)

        return Response({'status': 'registered', 'person': person}, status=201)
    except Exception as e:
        logger.error(f"Register error: {e}")
        return Response({'error': str(e)}, status=500)


@api_view(['DELETE'])
def persons_delete(request, aruco_id):
    """DELETE /api/persons/<aruco_id>/"""
    try:
        aruco_id = int(aruco_id)
        data = _read_json('persons.json')
        persons = data.get('persons', [])
        original_count = len(persons)
        persons = [p for p in persons if p['aruco_id'] != aruco_id]

        if len(persons) == original_count:
            return Response({'error': 'Person not found'}, status=404)

        data['persons'] = persons
        _write_json('persons.json', data)
        return Response({'status': 'deleted', 'aruco_id': aruco_id})
    except Exception as e:
        return Response({'error': str(e)}, status=500)


@api_view(['GET'])
def persons_detail(request, aruco_id):
    """GET /api/persons/<aruco_id>/"""
    try:
        data = _read_json('persons.json')
        person = next((p for p in data.get('persons', [])
                       if p['aruco_id'] == int(aruco_id)), None)
        if not person:
            return Response({'error': 'Not found'}, status=404)
        return Response(person)
    except Exception as e:
        return Response({'error': str(e)}, status=500)
