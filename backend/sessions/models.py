import random
import string
import uuid
from django.conf import settings
from django.db import models

#Create your models here

class LiveSession(models.Model):
    # For host
    room_code = models.CharField(max_length=6, unique=True, editable=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="live_sessions",
        null=True,
        blank=True,
    )
    activity = models.ForeignKey(
        'activities.Activity',
        on_delete=models.SET_NULL,
        related_name="live_sessions",
        null=True,
        blank=True,
        help_text="Activity associated with this session"
    )
    current_question = models.ForeignKey(
        'activities.Question',
        on_delete=models.SET_NULL,
        related_name='live_sessions_with_current_question',
        null=True,
        blank=True,
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.room_code:
            self.room_code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
        super().save(*args, **kwargs)

class Participant(models.Model):
    # For student
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session = models.ForeignKey(LiveSession, on_delete=models.CASCADE, related_name="participants")
    nickname = models.CharField(max_length=50, default="Anonymous")
    joined_at = models.DateTimeField(auto_now_add=True)