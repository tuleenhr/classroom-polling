from django.test import TestCase
from django.contrib.auth import get_user_model
from activities.models import Activity, Question

User = get_user_model()

class CodeQuestionTests(TestCase):

    def setUp(self):
        self.user = User.objects.create_user(username='testuser', email='testuser@example.com', password='password')
        self.activity = Activity.objects.create(
            title="Test Activity",
            created_by=self.user
        )

    def test_create_code_question(self):
        """
        Verify that a question can be saved with code_snippet and code_language.
        """
        question = Question.objects.create(
            activity=self.activity,
            question_text="Analyze this Python code.",
            question_type="code",
            code_language="python",
            code_snippet="print('Hello World')"
        )

        saved_question = Question.objects.get(id=question.id)

        self.assertEqual(saved_question.question_type, "code")
        self.assertEqual(saved_question.code_language, "python")
        self.assertEqual(saved_question.code_snippet, "print('Hello World')")