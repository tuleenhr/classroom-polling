from django.conf import settings
from django.db import models


class Category(models.Model):
    name = models.CharField(max_length=50)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="categories",
    )

    class Meta:
        unique_together = ["name", "created_by"]

    def __str__(self):
        return self.name


class Activity(models.Model):
    VISIBILITY_PRIVATE = "private"
    VISIBILITY_SHARED = "shared"
    VISIBILITY_PUBLIC = "public"
    VISIBILITY_CHOICES = [
        (VISIBILITY_PRIVATE, "Private"),
        (VISIBILITY_SHARED, "Shared"),
        (VISIBILITY_PUBLIC, "Public"),
    ]

    title = models.CharField(max_length=255)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="activities",
    )
    visibility = models.CharField(
        max_length=16,
        choices=VISIBILITY_CHOICES,
        default=VISIBILITY_PRIVATE,
    )
    collaborators = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="shared_activities",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    category = models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL, related_name="activities")

    def __str__(self) -> str:
        return self.title

class Question(models.Model):
    QUESTION_TYPES = [
        ("true_false", "True/False"),
        ("mcq", "Multiple Choice"),
        ("text", "Text Response"),
        ("ordering", "Ordering"),
    ]

    activity = models.ForeignKey(
        Activity,
        on_delete=models.CASCADE,
        related_name="questions",
    )
    question_text = models.TextField()
    question_type = models.CharField(max_length=32, choices=QUESTION_TYPES, default="true_false")
    answer = models.BooleanField(null=True, blank=True, help_text="True/False answer for the question")
    options = models.JSONField(null=True, blank=True, help_text="List of options for MCQ questions")
    sortable_items = models.JSONField(null=True, blank=True, help_text="List of sortable items for ordering questions")
    correct_answer_index = models.IntegerField(null=True, blank=True, help_text="Index of correct option for MCQ questions")
    correct_answers = models.JSONField(null=True, blank=True, help_text="List of acceptable text answers for text questions")
    code_snippet = models.TextField(blank=True, null=True)
    code_language = models.CharField(max_length=50, blank=True, null=True, default="python")
    order = models.IntegerField(default=0, help_text="Order of question within activity (not used yet)")
    time_limit = models.IntegerField(null=True, blank=True, help_text="Time limit in seconds. Leave blank for infinite time.")
    
    def __str__(self) -> str:
        return f"{self.activity.title}: {self.question_text[:50]}"
