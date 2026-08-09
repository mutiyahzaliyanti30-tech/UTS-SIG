from django.urls import path
from . import views

urlpatterns = [
    path('', views.index, name='index'),
    path('api/features/', views.api_features, name='api_features'),
    path('api/features/<int:pk>/', views.api_feature_detail, name='api_feature_detail'),
]
