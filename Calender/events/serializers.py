from rest_framework import serializers
from .models import CalendarEvent

class FlexibleDateTimeField(serializers.DateTimeField):
    def to_internal_value(self, value):
        if isinstance(value, str) and len(value) == 10:
            value = f"{value}T00:00:00Z"
        return super().to_internal_value(value)

class CalendarEventSerializer(serializers.ModelSerializer):
    id = serializers.CharField(read_only=True)
    allDay = serializers.BooleanField(source='all_day', required=False)
    start = FlexibleDateTimeField()
    end = FlexibleDateTimeField(required=False, allow_null=True)
    color = serializers.CharField(required=False, default='#4f46e5')
    backgroundColor = serializers.CharField(source='color', read_only=True)
    borderColor = serializers.CharField(source='color', read_only=True)

    class Meta:
        model = CalendarEvent
        fields = ['id', 'title', 'start', 'end', 'allDay', 'description', 'color', 'backgroundColor', 'borderColor']