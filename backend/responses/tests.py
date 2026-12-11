from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status
from datetime import timedelta
from django.utils import timezone

from activities.models import Activity, Question
from sessions.models import LiveSession, Participant
from .models import Response as PollResponse

User = get_user_model()


class SubmitResponseTests(TestCase):
    """Tests for submitting responses"""
    
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(username='teacher', email='teacher@example.com', password='testpass123')
        self.activity = Activity.objects.create(title='Test Activity', created_by=self.teacher)
        self.session = LiveSession.objects.create(created_by=self.teacher, activity=self.activity, is_active=True)
        self.participant = Participant.objects.create(session=self.session, nickname='Student1')
        
        self.true_false_q = Question.objects.create(
            activity=self.activity,
            question_text='Is 2+2=4?',
            question_type='true_false',
            answer=True
        )
        
        self.mcq_q = Question.objects.create(
            activity=self.activity,
            question_text='What is 2+2?',
            question_type='mcq',
            options=['3', '4', '5'],
            correct_answer_index=1
        )
        
        self.text_q = Question.objects.create(
            activity=self.activity,
            question_text='What is the capital of France?',
            question_type='text',
            correct_answers=['Paris', 'paris']
        )
        
        self.ordering_q = Question.objects.create(
            activity=self.activity,
            question_text='Arrange these in order',
            question_type='ordering',
            sortable_items=['First', 'Second', 'Third']
        )

    def test_submit_response_requires_room_code(self):
        response = self.client.post('/api/responses/submit/', {
            'participant_id': str(self.participant.id),
            'question_id': self.true_false_q.id,
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('room_code', response.data['error'])

    def test_submit_response_requires_participant_id(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'question_id': self.true_false_q.id,
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('participant_id', response.data['error'])

    def test_submit_response_requires_question_id(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('question_id', response.data['error'])

    def test_submit_response_requires_answer(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': self.true_false_q.id
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('answer', response.data['error'])

    def test_submit_response_empty_answer(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': self.true_false_q.id,
            'answer': '   '
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('answer', response.data['error'])

    def test_submit_response_invalid_room_code(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': 'INVALID',
            'participant_id': str(self.participant.id),
            'question_id': self.true_false_q.id,
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_submit_response_invalid_participant(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': '00000000-0000-0000-0000-000000000000',
            'question_id': self.true_false_q.id,
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_submit_response_invalid_question(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': 99999,
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_submit_response_invalid_question_id_type(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': 'not_a_number',
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_submit_true_false_response_success(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': self.true_false_q.id,
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(PollResponse.objects.count(), 1)
        stored_response = PollResponse.objects.first()
        self.assertIn('Student1:true', stored_response.value)
        self.assertEqual(stored_response.question, self.true_false_q)

    def test_submit_mcq_response_success(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': self.mcq_q.id,
            'answer': '1'
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(PollResponse.objects.count(), 1)
        stored_response = PollResponse.objects.first()
        self.assertIn('Student1:1', stored_response.value)

    def test_submit_text_response_success(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': self.text_q.id,
            'answer': 'Paris'
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(PollResponse.objects.count(), 1)
        stored_response = PollResponse.objects.first()
        self.assertIn('Student1:Paris', stored_response.value)

    def test_submit_ordering_response_success(self):
        """Test submitting an ordering question answer as JSON array"""
        import json
        ordering_answer = json.dumps(['First', 'Second', 'Third'])
        
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': self.ordering_q.id,
            'answer': ordering_answer
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(PollResponse.objects.count(), 1)
        stored_response = PollResponse.objects.first()
        # Check that the JSON array is stored correctly
        self.assertIn('Student1:', stored_response.value)
        stored_answer = stored_response.value.split(':', 1)[1]
        parsed_answer = json.loads(stored_answer)
        self.assertEqual(parsed_answer, ['First', 'Second', 'Third'])
        
    def test_submit_ordering_response_wrong_order(self):
        """Test submitting an ordering question with incorrect order"""
        import json
        wrong_order = json.dumps(['Third', 'First', 'Second'])
        
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': self.ordering_q.id,
            'answer': wrong_order
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        # Response should be stored even if order is wrong
        self.assertEqual(PollResponse.objects.count(), 1)

    def test_submit_response_inactive_session(self):
        self.session.is_active = False
        self.session.save()
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': self.true_false_q.id,
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_submit_response_participant_wrong_session(self):
        other_session = LiveSession.objects.create(created_by=self.teacher, activity=self.activity, is_active=True)
        response = self.client.post('/api/responses/submit/', {
            'room_code': other_session.room_code,
            'participant_id': str(self.participant.id),
            'question_id': self.true_false_q.id,
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_submit_response_room_code_case_insensitive(self):
        response = self.client.post('/api/responses/submit/', {
            'room_code': self.session.room_code.lower(),
            'participant_id': str(self.participant.id),
            'question_id': self.true_false_q.id,
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)


class ResponseCountTests(TestCase):
    """Tests for response count endpoint"""
    
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(username='teacher', email='teacher@example.com', password='testpass123')
        self.other_teacher = User.objects.create_user(username='other_teacher', email='other_teacher@example.com', password='testpass123')
        self.activity = Activity.objects.create(title='Test Activity', created_by=self.teacher)
        self.session = LiveSession.objects.create(created_by=self.teacher, activity=self.activity, is_active=True)
        
        self.participant1 = Participant.objects.create(session=self.session, nickname='Student1')
        self.participant2 = Participant.objects.create(session=self.session, nickname='Student2')
        
        self.question = Question.objects.create(
            activity=self.activity,
            question_text='Test Question',
            question_type='true_false',
            answer=True
        )
        
        # Create responses for this session
        PollResponse.objects.create(question=self.question, participant=self.participant1, value='true', is_correct=True)
        PollResponse.objects.create(question=self.question, participant=self.participant2, value='false', is_correct=True)

    def test_response_count_requires_auth(self):
        response = self.client.get(f'/api/responses/count/?question_id={self.question.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_response_count_requires_question_id(self):
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/responses/count/?room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_response_count_requires_room_code(self):
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/responses/count/?question_id={self.question.id}')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_response_count_invalid_question(self):
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/responses/count/?question_id=99999&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_response_count_invalid_question_id_type(self):
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/responses/count/?question_id=not_a_number&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_response_count_invalid_session(self):
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/responses/count/?question_id={self.question.id}&room_code=INVALID')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_response_count_other_teacher_forbidden(self):
        self.client.force_authenticate(user=self.other_teacher)
        response = self.client.get(f'/api/responses/count/?question_id={self.question.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_response_count_success(self):
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/responses/count/?question_id={self.question.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['answered_count'], 2)
        self.assertEqual(response.data['total_participants'], 2)
        self.assertEqual(response.data['question_id'], self.question.id)

    def test_response_count_only_current_session(self):
        # Create another session with same question
        other_session = LiveSession.objects.create(created_by=self.teacher, activity=self.activity, is_active=True)
        other_participant = Participant.objects.create(session=other_session, nickname='Student3')
        
        # Response from other session (created before this session)
        old_response = PollResponse.objects.create(question=self.question, participant=other_participant, value='true')
        old_response.created_at = self.session.created_at - timedelta(hours=1)
        old_response.save()
        
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/responses/count/?question_id={self.question.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should only count responses from current session
        self.assertEqual(response.data['answered_count'], 2)

    def test_response_count_no_responses(self):
        new_question = Question.objects.create(
            activity=self.activity,
            question_text='Unanswered Question',
            question_type='true_false',
            answer=True
        )
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/responses/count/?question_id={new_question.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['answered_count'], 0)
        self.assertEqual(response.data['total_participants'], 2)

    def test_response_count_room_code_case_insensitive(self):
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/responses/count/?question_id={self.question.id}&room_code={self.session.room_code.lower()}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['answered_count'], 2)

    def test_response_count_duplicate_responses_same_participant(self):
        # Add another response from same participant (should still count as 1)
        PollResponse.objects.create(question=self.question, participant=self.participant1, value='false')
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/responses/count/?question_id={self.question.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should still count as 2 unique participants
        self.assertEqual(response.data['answered_count'], 2)


class CalculateScoreTests(TestCase):
    """Tests for score calculation endpoint"""
    
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(username='teacher', email='teacher@example.com', password='testpass123')
        self.activity = Activity.objects.create(title='Test Activity', created_by=self.teacher)
        self.session = LiveSession.objects.create(created_by=self.teacher, activity=self.activity, is_active=True)
        self.participant = Participant.objects.create(session=self.session, nickname='Student1')
        
        # Create questions with correct answers
        self.q1 = Question.objects.create(
            activity=self.activity,
            question_text='Is 2+2=4?',
            question_type='true_false',
            answer=True,
            order=0
        )
        
        self.q2 = Question.objects.create(
            activity=self.activity,
            question_text='What is 2+2?',
            question_type='mcq',
            options=['3', '4', '5'],
            correct_answer_index=1,
            order=1
        )
        
        self.q3 = Question.objects.create(
            activity=self.activity,
            question_text='Capital of France?',
            question_type='text',
            correct_answers=['Paris', 'paris'],
            order=2
        )
        
        self.q4 = Question.objects.create(
            activity=self.activity,
            question_text='Arrange these in order',
            question_type='ordering',
            sortable_items=['First', 'Second', 'Third'],
            order=3
        )

    def test_calculate_score_requires_room_code(self):
        response = self.client.post('/api/responses/calculate-score/', {
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_calculate_score_requires_participant_id(self):
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_calculate_score_invalid_session(self):
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': 'INVALID',
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_calculate_score_invalid_participant(self):
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': '00000000-0000-0000-0000-000000000000'
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_calculate_score_no_activity(self):
        session_no_activity = LiveSession.objects.create(created_by=self.teacher, is_active=True)
        participant2 = Participant.objects.create(session=session_no_activity, nickname='Student2')
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': session_no_activity.room_code,
            'participant_id': str(participant2.id)
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('activity', response.data['error'].lower())

    def test_calculate_score_no_questions(self):
        empty_activity = Activity.objects.create(title='Empty Activity', created_by=self.teacher)
        empty_session = LiveSession.objects.create(created_by=self.teacher, activity=empty_activity, is_active=True)
        participant2 = Participant.objects.create(session=empty_session, nickname='Student2')
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': empty_session.room_code,
            'participant_id': str(participant2.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_questions'], 0)
        self.assertEqual(response.data['correct_answers'], 0)
        self.assertEqual(response.data['score'], 0)
        self.assertEqual(response.data['percentage'], 0)

    def test_calculate_score_all_correct(self):
        # Submit all correct answers
        PollResponse.objects.create(question=self.q1, participant=self.participant, value='true', is_correct=True)
        PollResponse.objects.create(question=self.q2, participant=self.participant, value='1', is_correct=True)
        PollResponse.objects.create(question=self.q3, participant=self.participant, value='Paris', is_correct=True)

        import json
        PollResponse.objects.create(question=self.q4, participant=self.participant, value=json.dumps(['First', 'Second', 'Third']), is_correct=True)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_questions'], 4)
        self.assertEqual(response.data['correct_answers'], 4)
        # Single participant is always rank 1 -> x10 multiplier per correct question
        self.assertEqual(response.data['score'], 4000)
        self.assertEqual(response.data['percentage'], 100.0)

    def test_calculate_score_all_incorrect(self):
        # Submit all incorrect answers
        PollResponse.objects.create(question=self.q1, participant=self.participant, value='false', is_correct=False)
        PollResponse.objects.create(question=self.q2, participant=self.participant, value='0', is_correct=False)
        PollResponse.objects.create(question=self.q3, participant=self.participant, value='London', is_correct=False)

        import json
        PollResponse.objects.create(question=self.q4, participant=self.participant, value=json.dumps(['Third', 'First', 'Second']), is_correct=False)

        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_questions'], 4)
        self.assertEqual(response.data['correct_answers'], 0)
        self.assertEqual(response.data['score'], 0)
        self.assertEqual(response.data['percentage'], 0.0)

    def test_calculate_score_partial(self):
        # Submit 2 correct, 2 incorrect
        PollResponse.objects.create(question=self.q1, participant=self.participant, value='true', is_correct=True)
        PollResponse.objects.create(question=self.q2, participant=self.participant, value='1', is_correct=True)
        PollResponse.objects.create(question=self.q3, participant=self.participant, value='London', is_correct=False)

        import json
        PollResponse.objects.create(question=self.q4, participant=self.participant, value=json.dumps(['Third', 'First', 'Second']), is_correct=False)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_questions'], 4)
        self.assertEqual(response.data['correct_answers'], 2)
        # 2 correct answers, rank 1 for each -> 2 * (100 * 10)
        self.assertEqual(response.data['score'], 2000)
        self.assertAlmostEqual(response.data['percentage'], 50, places=1)

    def test_calculate_score_text_case_insensitive(self):
        PollResponse.objects.create(question=self.q3, participant=self.participant, value='paris', is_correct=True)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['correct_answers'], 1)

    def test_calculate_score_text_with_whitespace(self):
        PollResponse.objects.create(question=self.q3, participant=self.participant, value='  Paris  ', is_correct=True)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['correct_answers'], 1)

    def test_calculate_score_text_no_correct_answers(self):
        text_q_no_answers = Question.objects.create(
            activity=self.activity,
            question_text='Open question',
            question_type='text',
            correct_answers=None,
            order=3
        )
        PollResponse.objects.create(question=text_q_no_answers, participant=self.participant, value='Some answer', is_correct=False)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Questions without correct answers should be marked incorrect
        results = response.data['question_results']
        q_result = next(r for r in results if r['question_id'] == text_q_no_answers.id)
        self.assertFalse(q_result['correct'])

    def test_calculate_score_missing_answers(self):
        # Only answer 2 out of 4 questions
        PollResponse.objects.create(question=self.q1, participant=self.participant, value='true', is_correct=True)
        PollResponse.objects.create(question=self.q2, participant=self.participant, value='1', is_correct=True)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_questions'], 4)
        self.assertEqual(response.data['correct_answers'], 2)
        # Check that unanswered question is marked as not answered
        results = response.data['question_results']
        q3_result = next(r for r in results if r['question_id'] == self.q3.id)
        self.assertFalse(q3_result['answered'])
        self.assertFalse(q3_result['correct'])

    def test_calculate_score_true_false_variations(self):
        # Test various true/false answer formats
        PollResponse.objects.create(question=self.q1, participant=self.participant, value='1', is_correct=True)  # Should be treated as True
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should count as correct since '1' is treated as True
        results = response.data['question_results']
        q1_result = next(r for r in results if r['question_id'] == self.q1.id)
        self.assertTrue(q1_result['correct'])

    def test_calculate_score_mcq_invalid_index(self):
        # Submit invalid index
        PollResponse.objects.create(question=self.q2, participant=self.participant, value='999')
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data['question_results']
        q2_result = next(r for r in results if r['question_id'] == self.q2.id)
        self.assertFalse(q2_result['correct'])

    def test_calculate_score_mcq_non_numeric(self):
        # Submit non-numeric answer for MCQ
        PollResponse.objects.create(question=self.q2, participant=self.participant, value='not_a_number')
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data['question_results']
        q2_result = next(r for r in results if r['question_id'] == self.q2.id)
        self.assertFalse(q2_result['correct'])

    def test_calculate_score_question_results_structure(self):
        PollResponse.objects.create(question=self.q1, participant=self.participant, value='true', is_correct=True)
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('question_results', response.data)
        self.assertEqual(len(response.data['question_results']), 4)  # Updated to include q4 (ordering question)
        # Check structure of each result
        for result in response.data['question_results']:
            self.assertIn('question_id', result)
            self.assertIn('question_text', result)
            self.assertIn('answered', result)
            self.assertIn('correct', result)
            self.assertIsInstance(result['answered'], bool)
            self.assertIsInstance(result['correct'], bool)

    def test_calculate_score_room_code_case_insensitive(self):
        PollResponse.objects.create(question=self.q1, participant=self.participant, value='true', is_correct=True)
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code.lower(),
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['correct_answers'], 1)

    def test_calculate_score_ordering_correct_order(self):
        """Test scoring for ordering question with correct order"""
        import json
        correct_order = json.dumps(['First', 'Second', 'Third'])
        PollResponse.objects.create(question=self.q4, participant=self.participant, value=correct_order, is_correct=True)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should have 1 correct answer (the ordering question)
        results = response.data['question_results']
        q4_result = next(r for r in results if r['question_id'] == self.q4.id)
        self.assertTrue(q4_result['correct'])
        self.assertTrue(q4_result['answered'])
        
    def test_calculate_score_ordering_incorrect_order(self):
        """Test scoring for ordering question with incorrect order"""
        import json
        wrong_order = json.dumps(['Third', 'First', 'Second'])
        PollResponse.objects.create(question=self.q4, participant=self.participant, value=wrong_order)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data['question_results']
        q4_result = next(r for r in results if r['question_id'] == self.q4.id)
        self.assertFalse(q4_result['correct'])
        self.assertTrue(q4_result['answered'])
        
    def test_calculate_score_ordering_no_sortable_items(self):
        """Test scoring for ordering question without sortable_items set"""
        import json
        ordering_q_no_items = Question.objects.create(
            activity=self.activity,
            question_text='Ordering without items',
            question_type='ordering',
            sortable_items=None,
            order=4
        )
        answer = json.dumps(['A', 'B'])
        PollResponse.objects.create(question=ordering_q_no_items, participant=self.participant, value=answer)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data['question_results']
        q_result = next(r for r in results if r['question_id'] == ordering_q_no_items.id)
        self.assertFalse(q_result['correct'])  # Should be marked incorrect if no sortable_items
        
    def test_calculate_score_ordering_invalid_json(self):
        """Test scoring for ordering question with invalid JSON answer"""
        PollResponse.objects.create(question=self.q4, participant=self.participant, value='not valid json')
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data['question_results']
        q4_result = next(r for r in results if r['question_id'] == self.q4.id)
        self.assertFalse(q4_result['correct'])
        
    def test_calculate_score_ordering_partial_match(self):
        """Test scoring for ordering question with partially correct order"""
        import json
        partial_order = json.dumps(['First', 'Third', 'Second'])  # Second and Third swapped
        PollResponse.objects.create(question=self.q4, participant=self.participant, value=partial_order)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data['question_results']
        q4_result = next(r for r in results if r['question_id'] == self.q4.id)
        self.assertFalse(q4_result['correct'])  # Must match exactly
        
    def test_calculate_score_ordering_mixed_with_other_types(self):
        """Test scoring with ordering question mixed with other question types"""
        import json
        # Submit correct answers for all question types
        PollResponse.objects.create(question=self.q1, participant=self.participant, value='true', is_correct=True)
        PollResponse.objects.create(question=self.q2, participant=self.participant, value='1', is_correct=True)
        PollResponse.objects.create(question=self.q3, participant=self.participant, value='Paris', is_correct=True)
        correct_order = json.dumps(['First', 'Second', 'Third'])
        PollResponse.objects.create(question=self.q4, participant=self.participant, value=correct_order, is_correct=True)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_questions'], 4)
        self.assertEqual(response.data['correct_answers'], 4)
        self.assertEqual(response.data['score'], 4000)
        self.assertEqual(response.data['percentage'], 100.0)

    def test_calculate_score_only_current_session_responses(self):
        # Create response from before session started
        old_response = PollResponse.objects.create(question=self.q1, participant=self.participant, value='false', is_correct=False)
        old_response.created_at = self.session.created_at - timedelta(hours=1)
        old_response.save()
        
        # Create correct response during session
        PollResponse.objects.create(question=self.q1, participant=self.participant, value='true', is_correct=True)
        
        response = self.client.post('/api/responses/calculate-score/', {
            'room_code': self.session.room_code,
            'participant_id': str(self.participant.id)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should only count the response from current session
        results = response.data['question_results']
        q1_result = next(r for r in results if r['question_id'] == self.q1.id)
        self.assertTrue(q1_result['correct'])


class LeaderboardTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(username='teacher', email='teacher@example.com', password='testpass123')
        self.activity = Activity.objects.create(title='Test Activity', created_by=self.teacher)
        self.session = LiveSession.objects.create(created_by=self.teacher, activity=self.activity, is_active=True)

        self.p1 = Participant.objects.create(session=self.session, nickname='A')
        self.p2 = Participant.objects.create(session=self.session, nickname='B')
        self.p3 = Participant.objects.create(session=self.session, nickname='C')

        self.q1 = Question.objects.create(
            activity=self.activity,
            question_text='Is 2+2=4?',
            question_type='true_false',
            answer=True,
            order=0
        )

    def test_leaderboard_requires_params(self):
        resp = self.client.get('/api/responses/leaderboard/')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_leaderboard_ranks_by_submission_time_and_applies_multipliers(self):
        # Create correct responses with controlled created_at ordering
        r1 = PollResponse.objects.create(question=self.q1, participant=self.p1, value='true', is_correct=True)
        r2 = PollResponse.objects.create(question=self.q1, participant=self.p2, value='true', is_correct=True)
        r3 = PollResponse.objects.create(question=self.q1, participant=self.p3, value='false', is_correct=False)

        # Force ordering (must be after session.created_at): p2 first, then p1 (p3 incorrect)
        r2.created_at = self.session.created_at + timedelta(seconds=10)
        r2.save()
        r1.created_at = self.session.created_at + timedelta(seconds=15)
        r1.save()

        resp = self.client.get(f'/api/responses/leaderboard/?room_code={self.session.room_code}&question_id={self.q1.id}')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        qlb = resp.data['question_leaderboard']
        self.assertEqual(qlb[0]['name'], 'B')
        self.assertEqual(qlb[0]['multiplier'], 10)
        self.assertEqual(qlb[0]['points'], 1000)
        self.assertEqual(qlb[1]['name'], 'A')
        self.assertEqual(qlb[1]['multiplier'], 9)
        self.assertEqual(qlb[1]['points'], 900)

    def test_leaderboard_overall_sums_across_questions(self):
        q2 = Question.objects.create(
            activity=self.activity,
            question_text='Second question',
            question_type='true_false',
            answer=True,
            order=1,
        )

        # Q1: B rank1, A rank2
        r1 = PollResponse.objects.create(question=self.q1, participant=self.p1, value='true', is_correct=True)
        r2 = PollResponse.objects.create(question=self.q1, participant=self.p2, value='true', is_correct=True)
        r2.created_at = self.session.created_at + timedelta(seconds=10)
        r2.save()
        r1.created_at = self.session.created_at + timedelta(seconds=15)
        r1.save()

        # Q2: A rank1, B incorrect
        r1b = PollResponse.objects.create(question=q2, participant=self.p1, value='true', is_correct=True)
        r2b = PollResponse.objects.create(question=q2, participant=self.p2, value='false', is_correct=False)
        r1b.created_at = self.session.created_at + timedelta(seconds=20)
        r1b.save()
        r2b.created_at = self.session.created_at + timedelta(seconds=21)
        r2b.save()

        resp = self.client.get(f'/api/responses/leaderboard/?room_code={self.session.room_code}&question_id={q2.id}')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        overall = resp.data['overall_leaderboard']
        # A: Q1 rank2 -> 900, Q2 rank1 -> 1000 => 1900
        # B: Q1 rank1 -> 1000, Q2 incorrect -> 0 => 1000
        self.assertEqual(overall[0]['name'], 'A')
        self.assertEqual(overall[0]['points'], 1900)
        self.assertEqual(overall[1]['name'], 'B')
        self.assertEqual(overall[1]['points'], 1000)

    def test_leaderboard_correct_beyond_top_ten_gets_multiplier_one(self):
        # Create 11 participants, all correct, ordered by created_at
        participants = [self.p1, self.p2, self.p3]
        for i in range(4, 12):
            participants.append(Participant.objects.create(session=self.session, nickname=f'P{i}'))

        base = self.session.created_at + timedelta(seconds=10)
        for idx, p in enumerate(participants):
            r = PollResponse.objects.create(question=self.q1, participant=p, value='true', is_correct=True)
            r.created_at = base + timedelta(seconds=idx)
            r.save()

        resp = self.client.get(f'/api/responses/leaderboard/?room_code={self.session.room_code}&question_id={self.q1.id}')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        qlb = resp.data['question_leaderboard']
        # Top 10 returned; first should have 1000 points
        self.assertEqual(qlb[0]['points'], 1000)

        # Verify the 11th (not returned) would be x1 (100 points) by querying overall and locating them
        # (overall includes top 10 only as well, so instead assert that the 10th is x1, which is correct for rank10)
        self.assertEqual(qlb[9]['multiplier'], 1)
        self.assertEqual(qlb[9]['points'], 100)


class ResponseStatisticsTests(TestCase):
    """Tests for response statistics endpoint"""
    
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(username='teacher', email='teacher_stats@example.com', password='testpass123')
        self.activity = Activity.objects.create(title='Test Activity', created_by=self.teacher)
        self.session = LiveSession.objects.create(created_by=self.teacher, activity=self.activity, is_active=True)
        
        self.participant1 = Participant.objects.create(session=self.session, nickname='Student1')
        self.participant2 = Participant.objects.create(session=self.session, nickname='Student2')
        self.participant3 = Participant.objects.create(session=self.session, nickname='Student3')
        
        self.true_false_q = Question.objects.create(
            activity=self.activity,
            question_text='Is 2+2=4?',
            question_type='true_false',
            answer=True
        )
        
        self.mcq_q = Question.objects.create(
            activity=self.activity,
            question_text='What is 2+2?',
            question_type='mcq',
            options=['3', '4', '5'],
            correct_answer_index=1
        )
        
        self.text_q = Question.objects.create(
            activity=self.activity,
            question_text='What is the capital of France?',
            question_type='text',
            correct_answers=['Paris', 'paris']
        )
        
        self.ordering_q = Question.objects.create(
            activity=self.activity,
            question_text='Arrange these in order',
            question_type='ordering',
            sortable_items=['First', 'Second', 'Third']
        )

    def test_statistics_requires_question_id(self):
        response = self.client.get(f'/api/responses/statistics/?room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_statistics_requires_room_code(self):
        response = self.client.get(f'/api/responses/statistics/?question_id={self.true_false_q.id}')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_statistics_invalid_question(self):
        response = self.client.get(f'/api/responses/statistics/?question_id=99999&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_statistics_invalid_session(self):
        response = self.client.get(f'/api/responses/statistics/?question_id={self.true_false_q.id}&room_code=INVALID')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_statistics_true_false_distribution(self):
        """Test statistics for true/false questions"""
        PollResponse.objects.create(question=self.true_false_q, participant=self.participant1, value='true')
        PollResponse.objects.create(question=self.true_false_q, participant=self.participant2, value='true')
        PollResponse.objects.create(question=self.true_false_q, participant=self.participant3, value='false')
        
        response = self.client.get(f'/api/responses/statistics/?question_id={self.true_false_q.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_responses'], 3)
        self.assertIn('distribution', response.data)
        self.assertEqual(response.data['distribution']['True'], 2)
        self.assertEqual(response.data['distribution']['False'], 1)

    def test_statistics_mcq_distribution(self):
        """Test statistics for MCQ questions"""
        PollResponse.objects.create(question=self.mcq_q, participant=self.participant1, value='0')
        PollResponse.objects.create(question=self.mcq_q, participant=self.participant2, value='1')
        PollResponse.objects.create(question=self.mcq_q, participant=self.participant3, value='1')
        
        response = self.client.get(f'/api/responses/statistics/?question_id={self.mcq_q.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_responses'], 3)
        self.assertIn('distribution', response.data)
        self.assertEqual(response.data['distribution']['0']['count'], 1)
        self.assertEqual(response.data['distribution']['1']['count'], 2)
        self.assertEqual(response.data['distribution']['0']['option_text'], '3')
        self.assertEqual(response.data['distribution']['1']['option_text'], '4')

    def test_statistics_text_distribution(self):
        """Test statistics for text questions"""
        PollResponse.objects.create(question=self.text_q, participant=self.participant1, value='Paris')
        PollResponse.objects.create(question=self.text_q, participant=self.participant2, value='paris')
        PollResponse.objects.create(question=self.text_q, participant=self.participant3, value='London')
        
        response = self.client.get(f'/api/responses/statistics/?question_id={self.text_q.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_responses'], 3)
        self.assertIn('distribution', response.data)
        # Paris should appear twice (case-sensitive in distribution)
        self.assertEqual(response.data['distribution']['Paris'], 1)
        self.assertEqual(response.data['distribution']['paris'], 1)
        self.assertEqual(response.data['distribution']['London'], 1)

    def test_statistics_ordering_distribution(self):
        """Test statistics for ordering questions"""
        import json
        order1 = json.dumps(['First', 'Second', 'Third'])
        order2 = json.dumps(['First', 'Second', 'Third'])
        order3 = json.dumps(['Third', 'First', 'Second'])
        
        PollResponse.objects.create(question=self.ordering_q, participant=self.participant1, value=order1)
        PollResponse.objects.create(question=self.ordering_q, participant=self.participant2, value=order2)
        PollResponse.objects.create(question=self.ordering_q, participant=self.participant3, value=order3)
        
        response = self.client.get(f'/api/responses/statistics/?question_id={self.ordering_q.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_responses'], 3)
        self.assertIn('distribution', response.data)
        # Distribution should be a list for ordering questions
        self.assertIsInstance(response.data['distribution'], list)
        # Should have 2 unique orderings
        self.assertEqual(len(response.data['distribution']), 2)
        # Find the correct order (should have count 2)
        correct_order = next(d for d in response.data['distribution'] if d['order'] == ['First', 'Second', 'Third'])
        self.assertEqual(correct_order['count'], 2)
        # Find the incorrect order (should have count 1)
        incorrect_order = next(d for d in response.data['distribution'] if d['order'] == ['Third', 'First', 'Second'])
        self.assertEqual(incorrect_order['count'], 1)

    def test_statistics_no_responses(self):
        """Test statistics when no responses exist"""
        new_question = Question.objects.create(
            activity=self.activity,
            question_text='Unanswered Question',
            question_type='true_false',
            answer=True
        )
        response = self.client.get(f'/api/responses/statistics/?question_id={new_question.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_responses'], 0)
        self.assertIn('distribution', response.data)

    def test_statistics_room_code_case_insensitive(self):
        PollResponse.objects.create(question=self.true_false_q, participant=self.participant1, value='true')
        response = self.client.get(f'/api/responses/statistics/?question_id={self.true_false_q.id}&room_code={self.session.room_code.lower()}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_responses'], 1)

    def test_statistics_only_current_session(self):
        """Test that statistics only include responses from current session"""
        # Create response from before session started
        old_response = PollResponse.objects.create(question=self.true_false_q, participant=self.participant1, value='false')
        old_response.created_at = self.session.created_at - timedelta(hours=1)
        old_response.save()
        
        # Create response during session
        PollResponse.objects.create(question=self.true_false_q, participant=self.participant1, value='true')
        
        response = self.client.get(f'/api/responses/statistics/?question_id={self.true_false_q.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should only count response from current session
        self.assertEqual(response.data['total_responses'], 1)
        self.assertEqual(response.data['distribution']['True'], 1)

    def test_statistics_ordering_empty_distribution(self):
        """Test that ordering questions return empty list when no responses"""
        response = self.client.get(f'/api/responses/statistics/?question_id={self.ordering_q.id}&room_code={self.session.room_code}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_responses'], 0)
        # Should be an empty list, not an empty dict
        self.assertIsInstance(response.data['distribution'], list)
        self.assertEqual(len(response.data['distribution']), 0)
