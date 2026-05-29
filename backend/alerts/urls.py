from django.urls import path
from . import views

urlpatterns = [
    path('alerts/', views.alerts_list, name='alerts_list'),
    path('alerts/<str:alert_id>/resolve/', views.alerts_resolve, name='alerts_resolve'),
    path('alerts/<str:alert_id>/delete/', views.alerts_delete, name='alerts_delete'),
]
