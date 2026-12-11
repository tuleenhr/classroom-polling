from django.contrib import admin
from .models import LiveSession, Participant

@admin.register(LiveSession)
class LiveSessionAdmin(admin.ModelAdmin):
    list_display = ('room_code', 'is_active', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('room_code',)

@admin.register(Participant)
class ParticipantAdmin(admin.ModelAdmin):
    list_display = ('nickname', 'session', 'joined_at')
    search_fields = ('nickname', 'session__room_code')