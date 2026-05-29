from django.urls import path
from . import views

urlpatterns = [
    path('', views.persons_list, name='persons_list'),
    path('register/', views.persons_register, name='persons_register'),
    path('<int:aruco_id>/', views.persons_detail, name='persons_detail'),
    path('<int:aruco_id>/delete/', views.persons_delete, name='persons_delete'),
]
