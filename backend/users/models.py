from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models import Q, UniqueConstraint


class CustomUser(AbstractUser):
    email = models.EmailField(null=True, blank=True)

    class Meta:
        constraints = [
            UniqueConstraint(
                fields=["email"],
                condition=Q(email__isnull=False),
                name="unique_email_when_present"
            )
        ]

    def save(self, *args, **kwargs):
        if self.email == "":
            self.email = None
        super().save(*args, **kwargs)

    def __str__(self):
        return self.username