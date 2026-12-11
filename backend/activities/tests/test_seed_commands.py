from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase

from activities.models import Activity, Category, Question
from responses.models import Response
from sessions.models import LiveSession, Participant


User = get_user_model()


class SeedCommandTests(TestCase):
    def test_seed_command_creates_demo_data_for_multiple_features(self):
        call_command(
            "seed_public_activities",
            count=3,
            questions_per_activity=4,
            owner_count=2,
        )

        marker_teacher = User.objects.get(username="marker_teacher")
        self.assertTrue(marker_teacher.check_password("markerpass123"))

        seed_host_1 = User.objects.get(username="seed_host_1")
        self.assertTrue(seed_host_1.check_password("seedpass123"))

        self.assertEqual(Category.objects.filter(created_by=marker_teacher).count(), 3)
        self.assertEqual(
            Activity.objects.filter(created_by=marker_teacher, title__startswith="[Seeded Demo]").count(),
            4,
        )
        self.assertEqual(
            Activity.objects.filter(title__startswith="[Seeded Shared]", collaborators=marker_teacher).count(),
            2,
        )
        self.assertEqual(Activity.objects.filter(title__startswith="[Seeded Public]").count(), 3)

        python_activity = Activity.objects.get(
            created_by=marker_teacher,
            title="[Seeded Demo] Python Syntax Sprint",
        )
        code_question = python_activity.questions.get(order=0)
        self.assertIn("print(items[-1])", code_question.code_snippet)
        self.assertEqual(code_question.time_limit, 30)

        active_session = LiveSession.objects.get(room_code="LIVE01")
        self.assertTrue(active_session.is_active)
        self.assertEqual(active_session.activity, python_activity)
        self.assertIsNotNone(active_session.current_question)
        self.assertEqual(Participant.objects.filter(session=active_session).count(), 4)
        self.assertEqual(Response.objects.filter(participant__session=active_session).count(), 16)

        history_session = LiveSession.objects.get(room_code="HIST01")
        self.assertFalse(history_session.is_active)
        self.assertEqual(Participant.objects.filter(session=history_session).count(), 2)
        self.assertEqual(Response.objects.filter(participant__session=history_session).count(), 8)

    def test_seed_command_is_idempotent_for_deterministic_records(self):
        for _ in range(2):
            call_command(
                "seed_public_activities",
                count=3,
                questions_per_activity=4,
                owner_count=2,
            )

        marker_teacher = User.objects.get(username="marker_teacher")

        self.assertEqual(User.objects.filter(username="marker_teacher").count(), 1)
        self.assertEqual(User.objects.filter(username__startswith="seed_host_").count(), 2)
        self.assertEqual(Category.objects.filter(created_by=marker_teacher).count(), 3)
        self.assertEqual(
            Activity.objects.filter(created_by=marker_teacher, title__startswith="[Seeded Demo]").count(),
            4,
        )
        self.assertEqual(Activity.objects.filter(title__startswith="[Seeded Shared]").count(), 2)
        self.assertEqual(Activity.objects.filter(title__startswith="[Seeded Public]").count(), 3)
        self.assertEqual(LiveSession.objects.filter(room_code__in=["LIVE01", "HIST01"]).count(), 2)
        self.assertEqual(Participant.objects.filter(session__room_code="LIVE01").count(), 4)
        self.assertEqual(Response.objects.filter(participant__session__room_code="LIVE01").count(), 16)

    def test_unseed_command_removes_demo_users_and_transient_data(self):
        call_command(
            "seed_public_activities",
            count=3,
            questions_per_activity=4,
            owner_count=2,
        )

        call_command("unseed_demo_data")

        self.assertFalse(User.objects.filter(username="marker_teacher").exists())
        self.assertFalse(User.objects.filter(username__startswith="seed_host_").exists())
        self.assertEqual(Activity.objects.filter(title__startswith="[Seeded").count(), 0)
        self.assertEqual(Category.objects.count(), 0)
        self.assertEqual(LiveSession.objects.count(), 0)
        self.assertEqual(Participant.objects.count(), 0)
        self.assertEqual(Response.objects.count(), 0)

    def test_unseed_command_preserves_non_seeded_records(self):
        regular_teacher = User.objects.create_user(
            username="regular_teacher",
            email="regular@example.com",
            password="testpass123",
        )
        regular_activity = Activity.objects.create(
            title="Real Activity",
            created_by=regular_teacher,
        )
        regular_question = Question.objects.create(
            activity=regular_activity,
            question_text="Keep me",
            question_type="true_false",
            answer=True,
            order=0,
        )
        regular_session = LiveSession.objects.create(
            room_code="KEEP01",
            created_by=regular_teacher,
            activity=regular_activity,
            current_question=regular_question,
            is_active=True,
        )
        regular_participant = Participant.objects.create(
            session=regular_session,
            nickname="Persistent Student",
        )
        Response.objects.create(
            question=regular_question,
            participant=regular_participant,
            value="Persistent Student:true",
            is_correct=True,
        )

        call_command(
            "seed_public_activities",
            count=3,
            questions_per_activity=4,
            owner_count=2,
        )
        call_command("unseed_demo_data")

        self.assertTrue(User.objects.filter(username="regular_teacher").exists())
        self.assertTrue(Activity.objects.filter(title="Real Activity").exists())
        self.assertTrue(LiveSession.objects.filter(room_code="KEEP01").exists())
        self.assertTrue(Participant.objects.filter(session__room_code="KEEP01").exists())
        self.assertTrue(Response.objects.filter(participant__session__room_code="KEEP01").exists())
