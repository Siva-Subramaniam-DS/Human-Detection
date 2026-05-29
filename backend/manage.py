#!/usr/bin/env python
"""Django manage.py — starts detector thread when server starts."""
import os
import sys


def main():
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Couldn't import Django. Is it installed and "
            "is your virtual environment active?"
        ) from exc

    # Start the camera detector thread when running the server
    if 'runserver' in sys.argv or any('daphne' in arg for arg in sys.argv):
        # Avoid double-start in Django's reloader child process
        if os.environ.get('RUN_MAIN') == 'true' or '--noreload' in sys.argv:
            _start_detector()

    execute_from_command_line(sys.argv)


def _start_detector():
    try:
        import django
        django.setup()
        from camera.detector import start_detector
        start_detector()
    except Exception as e:
        print(f"[WARNING] Could not start detector: {e}")


if __name__ == '__main__':
    main()
