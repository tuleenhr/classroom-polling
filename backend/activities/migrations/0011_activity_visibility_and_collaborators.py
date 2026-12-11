from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("activities", "0010_merge_0009_and_0006_sortable"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="activity",
            name="collaborators",
            field=models.ManyToManyField(
                blank=True,
                related_name="shared_activities",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AddField(
            model_name="activity",
            name="visibility",
            field=models.CharField(
                choices=[
                    ("private", "Private"),
                    ("shared", "Shared"),
                    ("public", "Public"),
                ],
                default="private",
                max_length=16,
            ),
        ),
    ]
