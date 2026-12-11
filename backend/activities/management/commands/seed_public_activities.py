import json

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from activities.models import Activity, Category, Question
from responses.models import Response
from sessions.models import LiveSession, Participant


MARKER_TEACHER_USERNAME = "marker_teacher"
MARKER_TEACHER_PASSWORD = "markerpass123"
SEED_HOST_PASSWORD = "seedpass123"
LIVE_SESSION_CODE = "LIVE01"
HISTORY_SESSION_CODE = "HIST01"

CATEGORY_NAMES = [
    "Python Foundations",
    "Data & SQL",
    "Web Engineering",
]

QUESTION_BANK = [
    {
        "question_text": "Python is an interpreted language.",
        "question_type": "true_false",
        "answer": True,
    },
    {
        "question_text": "Which HTTP method is typically used to fetch data?",
        "question_type": "mcq",
        "options": ["GET", "POST", "DELETE", "PATCH"],
        "correct_answer_index": 0,
    },
    {
        "question_text": "What does SQL stand for?",
        "question_type": "text",
        "correct_answers": ["Structured Query Language"],
    },
    {
        "question_text": "Order the software lifecycle phases.",
        "question_type": "ordering",
        "sortable_items": ["Requirements", "Design", "Implementation", "Testing"],
    },
    {
        "question_text": "React components should return JSX.",
        "question_type": "true_false",
        "answer": True,
    },
    {
        "question_text": "Which data structure uses FIFO ordering?",
        "question_type": "mcq",
        "options": ["Stack", "Queue", "Tree", "Graph"],
        "correct_answer_index": 1,
    },
    {
        "question_text": "Name one benefit of version control.",
        "question_type": "text",
        "correct_answers": ["Collaboration", "History tracking", "Rollback"],
    },
    {
        "question_text": "Order these from smallest to largest unit.",
        "question_type": "ordering",
        "sortable_items": ["Byte", "Kilobyte", "Megabyte", "Gigabyte"],
    },
]

PUBLIC_ACTIVITY_TITLES = [
    "Intro to Programming",
    "Database Basics",
    "Networks Quick Quiz",
    "Software Engineering Review",
    "Frontend Concepts",
    "Backend Fundamentals",
    "Operating Systems Checkpoint",
    "Algorithms Practice",
    "Security Essentials",
    "Web Development Warmup",
]

DEMO_ACTIVITY_DEFINITIONS = [
    {
        "title": "[Seeded Demo] Python Syntax Sprint",
        "visibility": Activity.VISIBILITY_PRIVATE,
        "category_name": "Python Foundations",
        "questions": [
            {
                "question_text": "Which value is printed by this snippet?",
                "question_type": "mcq",
                "options": ["HTML", "CSS", "Python", "It raises an error"],
                "correct_answer_index": 2,
                "code_snippet": "items = ['HTML', 'CSS', 'Python']\nprint(items[-1])",
                "code_language": "python",
                "time_limit": 30,
            },
            {
                "question_text": "Python uses indentation to define code blocks.",
                "question_type": "true_false",
                "answer": True,
                "time_limit": 20,
            },
            {
                "question_text": "Name one mutable built-in Python collection type.",
                "question_type": "text",
                "correct_answers": ["list", "dict", "set", "dictionary"],
                "time_limit": 25,
            },
            {
                "question_text": "Order the debugging flow from start to finish.",
                "question_type": "ordering",
                "sortable_items": ["Read the error", "Inspect the code", "Apply a fix", "Run again"],
                "time_limit": 35,
            },
        ],
    },
    {
        "title": "[Seeded Demo] SQL Query Builder",
        "visibility": Activity.VISIBILITY_PRIVATE,
        "category_name": "Data & SQL",
        "questions": [
            {
                "question_text": "SQL stands for Structured Query Language.",
                "question_type": "true_false",
                "answer": True,
            },
            {
                "question_text": "Which clause filters rows before grouping?",
                "question_type": "mcq",
                "options": ["WHERE", "HAVING", "ORDER BY", "JOIN"],
                "correct_answer_index": 0,
            },
            {
                "question_text": "Name one SQL command used to retrieve data.",
                "question_type": "text",
                "correct_answers": ["select", "SELECT"],
            },
            {
                "question_text": "Order the SELECT query clauses.",
                "question_type": "ordering",
                "sortable_items": ["SELECT", "FROM", "WHERE", "ORDER BY"],
            },
        ],
    },
    {
        "title": "[Seeded Demo] HTTP Concepts Lab",
        "visibility": Activity.VISIBILITY_PRIVATE,
        "category_name": "Web Engineering",
        "questions": [
            {
                "question_text": "A 404 status means the resource was not found.",
                "question_type": "true_false",
                "answer": True,
            },
            {
                "question_text": "Which protocol secures standard HTTP traffic?",
                "question_type": "mcq",
                "options": ["FTP", "SSH", "TLS", "SMTP"],
                "correct_answer_index": 2,
            },
            {
                "question_text": "Name one benefit of caching API responses.",
                "question_type": "text",
                "correct_answers": ["performance", "speed", "lower latency", "reduced load"],
            },
            {
                "question_text": "Order the request lifecycle.",
                "question_type": "ordering",
                "sortable_items": ["Client sends request", "Server processes", "Server returns response", "Client renders data"],
            },
        ],
    },
    {
        "title": "[Seeded Demo] Frontend State Check",
        "visibility": Activity.VISIBILITY_PRIVATE,
        "category_name": "Web Engineering",
        "questions": [
            {
                "question_text": "React components can re-render when state changes.",
                "question_type": "true_false",
                "answer": True,
            },
            {
                "question_text": "Which hook is commonly used for side effects?",
                "question_type": "mcq",
                "options": ["useMemo", "useRef", "useEffect", "useId"],
                "correct_answer_index": 2,
            },
            {
                "question_text": "Name one benefit of component reuse.",
                "question_type": "text",
                "correct_answers": ["consistency", "maintainability", "reuse", "faster development"],
            },
            {
                "question_text": "Order the UI delivery flow.",
                "question_type": "ordering",
                "sortable_items": ["Design", "Implement", "Test", "Ship"],
            },
        ],
    },
]

SHARED_ACTIVITY_DEFINITIONS = [
    {
        "title": "[Seeded Shared] API Review Workshop",
        "owner_username": "seed_host_1",
        "questions": [
            {
                "question_text": "REST APIs often exchange JSON payloads.",
                "question_type": "true_false",
                "answer": True,
            },
            {
                "question_text": "Which status code usually indicates a created resource?",
                "question_type": "mcq",
                "options": ["200", "201", "204", "500"],
                "correct_answer_index": 1,
            },
        ],
    },
    {
        "title": "[Seeded Shared] Pair Programming Retro",
        "owner_username": "seed_host_2",
        "questions": [
            {
                "question_text": "Pair programming encourages continuous code review.",
                "question_type": "true_false",
                "answer": True,
            },
            {
                "question_text": "Which practice improves team knowledge sharing?",
                "question_type": "mcq",
                "options": ["Silos", "Pairing", "Skipping reviews", "Working offline"],
                "correct_answer_index": 1,
            },
        ],
    },
]


class Command(BaseCommand):
    help = "Seed public activities plus deterministic demo data for key app features."

    def add_arguments(self, parser):
        parser.add_argument(
            "--count",
            type=int,
            default=25,
            help="Number of public activities to create.",
        )
        parser.add_argument(
            "--questions-per-activity",
            type=int,
            default=4,
            help="Number of questions to create in each public activity.",
        )
        parser.add_argument(
            "--owner-count",
            type=int,
            default=5,
            help="Number of seed host accounts to distribute public activities across.",
        )
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete previously seeded public activities before creating new ones.",
        )

    def handle(self, *args, **options):
        count = max(1, options["count"])
        questions_per_activity = max(1, options["questions_per_activity"])
        owner_count = max(1, options["owner_count"])
        should_reset = options["reset"]

        user_model = get_user_model()
        marker_teacher = self._upsert_user(
            user_model,
            username=MARKER_TEACHER_USERNAME,
            email="marker_teacher@example.com",
            password=MARKER_TEACHER_PASSWORD,
        )

        owners = [
            self._upsert_user(
                user_model,
                username=f"seed_host_{index}",
                email=f"seed_host_{index}@example.com",
                password=SEED_HOST_PASSWORD,
            )
            for index in range(1, owner_count + 1)
        ]
        owners_by_username = {owner.username: owner for owner in owners}

        if should_reset:
            Activity.objects.filter(title__startswith="[Seeded Public]").delete()
            self.stdout.write(self.style.WARNING("Deleted existing seeded public activities."))

        categories_by_name = {}
        for category_name in CATEGORY_NAMES:
            category, _created = Category.objects.get_or_create(
                name=category_name,
                created_by=marker_teacher,
            )
            categories_by_name[category_name] = category

        demo_activities = {}
        for definition in DEMO_ACTIVITY_DEFINITIONS:
            activity, _created = self._upsert_activity(
                title=definition["title"],
                created_by=marker_teacher,
                visibility=definition["visibility"],
                category=categories_by_name[definition["category_name"]],
                collaborators=[],
            )
            self._replace_questions(activity, definition["questions"])
            demo_activities[definition["title"]] = activity

        for definition in SHARED_ACTIVITY_DEFINITIONS:
            owner = owners_by_username.get(definition["owner_username"])
            if owner is None:
                continue
            activity, _created = self._upsert_activity(
                title=definition["title"],
                created_by=owner,
                visibility=Activity.VISIBILITY_SHARED,
                category=None,
                collaborators=[marker_teacher],
            )
            self._replace_questions(activity, definition["questions"])

        created_count = 0
        updated_count = 0

        for index in range(count):
            owner = owners[index % len(owners)]
            title_prefix = PUBLIC_ACTIVITY_TITLES[index % len(PUBLIC_ACTIVITY_TITLES)]
            title = f"[Seeded Public] {index + 1}. {title_prefix}"

            activity, created = self._upsert_activity(
                title=title,
                created_by=owner,
                visibility=Activity.VISIBILITY_PUBLIC,
                category=None,
                collaborators=[],
            )
            if created:
                created_count += 1
            else:
                updated_count += 1

            templates = [
                QUESTION_BANK[(index + question_index) % len(QUESTION_BANK)]
                for question_index in range(questions_per_activity)
            ]
            self._replace_questions(activity, templates)

        python_activity = demo_activities["[Seeded Demo] Python Syntax Sprint"]
        sql_activity = demo_activities["[Seeded Demo] SQL Query Builder"]

        live_session = self._upsert_session(
            room_code=LIVE_SESSION_CODE,
            created_by=marker_teacher,
            activity=python_activity,
            current_question=python_activity.questions.get(order=0),
            is_active=True,
        )
        live_participants = self._sync_participants(
            live_session,
            ["Ada", "Linus", "Grace", "Margaret"],
        )
        self._replace_session_responses(live_session, live_participants)

        history_session = self._upsert_session(
            room_code=HISTORY_SESSION_CODE,
            created_by=marker_teacher,
            activity=sql_activity,
            current_question=sql_activity.questions.get(order=0),
            is_active=False,
        )
        history_participants = self._sync_participants(
            history_session,
            ["Casey", "Jordan"],
        )
        self._replace_session_responses(history_session, history_participants)

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed complete: {created_count} public activities created, {updated_count} refreshed, "
                "plus deterministic demo records for activities, sharing, and sessions."
            )
        )
        self.stdout.write(f"  - {marker_teacher.username} / {MARKER_TEACHER_PASSWORD}")
        for owner in owners:
            self.stdout.write(f"  - {owner.username} / {SEED_HOST_PASSWORD}")

    def _upsert_user(self, user_model, *, username, email, password):
        user, _created = user_model.objects.get_or_create(
            username=username,
            defaults={"email": email},
        )

        update_fields = []
        if user.email != email:
            user.email = email
            update_fields.append("email")
        if not user.check_password(password):
            user.set_password(password)
            update_fields.append("password")
        if update_fields:
            user.save(update_fields=update_fields)

        return user

    def _upsert_activity(self, *, title, created_by, visibility, category, collaborators):
        activity, created = Activity.objects.get_or_create(
            title=title,
            defaults={
                "created_by": created_by,
                "visibility": visibility,
                "category": category,
            },
        )

        update_fields = []
        if activity.created_by_id != created_by.id:
            activity.created_by = created_by
            update_fields.append("created_by")
        if activity.visibility != visibility:
            activity.visibility = visibility
            update_fields.append("visibility")
        if activity.category_id != (category.id if category else None):
            activity.category = category
            update_fields.append("category")
        if update_fields:
            activity.save(update_fields=update_fields)

        activity.collaborators.set(collaborators)
        return activity, created

    def _replace_questions(self, activity, question_definitions):
        activity.questions.all().delete()

        for order, definition in enumerate(question_definitions):
            Question.objects.create(
                activity=activity,
                question_text=definition["question_text"],
                question_type=definition["question_type"],
                answer=definition.get("answer"),
                options=definition.get("options"),
                sortable_items=definition.get("sortable_items"),
                correct_answer_index=definition.get("correct_answer_index"),
                correct_answers=definition.get("correct_answers"),
                code_snippet=definition.get("code_snippet"),
                code_language=definition.get("code_language", "python"),
                time_limit=definition.get("time_limit"),
                order=order,
            )

    def _upsert_session(self, *, room_code, created_by, activity, current_question, is_active):
        session, _created = LiveSession.objects.get_or_create(
            room_code=room_code,
            defaults={
                "created_by": created_by,
                "activity": activity,
                "current_question": current_question,
                "is_active": is_active,
            },
        )

        update_fields = []
        if session.created_by_id != created_by.id:
            session.created_by = created_by
            update_fields.append("created_by")
        if session.activity_id != activity.id:
            session.activity = activity
            update_fields.append("activity")
        if session.current_question_id != current_question.id:
            session.current_question = current_question
            update_fields.append("current_question")
        if session.is_active != is_active:
            session.is_active = is_active
            update_fields.append("is_active")
        if update_fields:
            session.save(update_fields=update_fields)

        return session

    def _sync_participants(self, session, nicknames):
        session.participants.exclude(nickname__in=nicknames).delete()

        participants = []
        for nickname in nicknames:
            participant, _created = Participant.objects.get_or_create(
                session=session,
                nickname=nickname,
            )
            participants.append(participant)

        return participants

    def _replace_session_responses(self, session, participants):
        Response.objects.filter(participant__session=session).delete()

        questions = list(session.activity.questions.order_by("order", "id"))
        for participant_index, participant in enumerate(participants):
            for question in questions:
                answer_value, is_correct = self._build_response_for_participant(
                    question=question,
                    participant_index=participant_index,
                )
                Response.objects.create(
                    question=question,
                    participant=participant,
                    value=f"{participant.nickname}:{answer_value}",
                    is_correct=is_correct,
                )

    def _build_response_for_participant(self, *, question, participant_index):
        should_answer_correctly = participant_index % 2 == 0

        if question.question_type == "true_false":
            target = question.answer if should_answer_correctly else not question.answer
            return ("true" if target else "false"), target == question.answer

        if question.question_type == "mcq":
            option_count = len(question.options or []) or 2
            correct_index = question.correct_answer_index or 0
            chosen_index = correct_index if should_answer_correctly else (correct_index + 1) % option_count
            return str(chosen_index), chosen_index == correct_index

        if question.question_type == "text":
            correct_answers = question.correct_answers or []
            chosen_answer = correct_answers[0] if should_answer_correctly and correct_answers else "Unsure"
            is_correct = chosen_answer in correct_answers
            return chosen_answer, is_correct

        if question.question_type == "ordering":
            correct_order = question.sortable_items or []
            chosen_order = correct_order if should_answer_correctly else list(reversed(correct_order))
            return json.dumps(chosen_order), chosen_order == correct_order

        fallback_answer = ""
        return fallback_answer, False
