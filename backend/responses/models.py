from django.db import models
from activities.models import Question
from sessions.models import Participant

class Response(models.Model):
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name="responses")
    participant = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="answers", null=True, blank=True)
    value = models.TextField()  
    is_correct = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"{self.participant.nickname} -> Q{self.question_id}"
