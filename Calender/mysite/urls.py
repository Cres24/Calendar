from django.contrib import admin
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from events.views import CalendarEventViewSet

router = DefaultRouter()
router.register(r'events', CalendarEventViewSet, basename='event')

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include(router.urls)),
]