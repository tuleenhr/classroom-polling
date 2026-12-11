from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db.models import Q

from activities.models import Activity
from responses.models import Response
from sessions.models import LiveSession, Participant


SEEDED_ACTIVITY_PREFIXES = (
    "[Seeded Public]",
    "[Seeded Demo]",
    "[Seeded Shared]",
)
SEEDED_SESSION_CODES = ("LIVE01", "HIST01")


class Command(BaseCommand):
    help = "Remove deterministic seeded demo users, activities, and seeded session data."

    def handle(self, *args, **options):
        user_model = get_user_model()

        seeded_sessions = LiveSession.objects.filter(room_code__in=SEEDED_SESSION_CODES)
        deleted_responses, _ = Response.objects.filter(participant__session__in=seeded_sessions).delete()
        deleted_participants, _ = Participant.objects.filter(session__in=seeded_sessions).delete()
        deleted_sessions, _ = seeded_sessions.delete()

        activity_filter = Q()
        for prefix in SEEDED_ACTIVITY_PREFIXES:
            activity_filter |= Q(title__startswith=prefix)
        deleted_seed_activities, _ = Activity.objects.filter(activity_filter).delete()

        deleted_seed_users, _ = user_model.objects.filter(
            Q(username="marker_teacher") | Q(username__startswith="seed_host_")
        ).delete()

        self.stdout.write(
            self.style.SUCCESS(
                "Unseed complete: "
                f"removed {deleted_seed_users} demo users, "
                f"{deleted_seed_activities} seeded activity records, "
                f"{deleted_sessions} live sessions, "
                f"{deleted_participants} participants, and "
                f"{deleted_responses} responses."
            )
        )
        self.stdout.write("You can reseed immediately with: nix run .#seed")
