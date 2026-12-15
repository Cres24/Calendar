from datetime import datetime
from django.utils import timezone
from rest_framework import serializers
from .models import Event


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ['id', 'title', 'start', 'end', 'allDay', 'description', 'color']

    def validate_start(self, value):
        now = timezone.localtime()
        if 'T' in value:
            parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
            if timezone.is_naive(parsed):
                parsed = timezone.make_aware(parsed, timezone.get_current_timezone())
            if parsed < now:
                raise serializers.ValidationError("Events cannot be scheduled in the past.")
        else:
            parsed_date = datetime.strptime(value[:10], "%Y-%m-%d").date()
            if parsed_date < now.date():
                raise serializers.ValidationError("Events cannot be scheduled on past dates.")
        return value