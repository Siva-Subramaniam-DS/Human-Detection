from django.urls import path
from . import views
from .log_views import logs_list
from .analyze_views import analyze_image, analyze_video

urlpatterns = [
    path('stream/mjpeg/', views.mjpeg_stream, name='mjpeg_stream'),
    path('aruco/<int:aruco_id>/image/', views.aruco_marker_image, name='aruco_marker'),
    path('camera/status/', views.camera_status, name='camera_status'),
    path('logs/', logs_list, name='logs_list'),
    path('analyze/image/', analyze_image, name='analyze_image'),
    path('analyze/video/', analyze_video, name='analyze_video'),
]
