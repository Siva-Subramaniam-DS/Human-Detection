@echo off
echo ================================================
echo  HAMS - Human Activity Monitoring System
echo  Starting Django Backend (Daphne ASGI)
echo ================================================
cd /d "%~dp0backend"
set DJANGO_SETTINGS_MODULE=core.settings
daphne -b 0.0.0.0 -p 8000 core.asgi:application
