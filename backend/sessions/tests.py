from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status
from .models import LiveSession, Participant
from activities.models import Activity, Question
from responses.models import Response as PollResponse
from unittest.mock import patch
from .helpers import _ADJECTIVES, _NOUNS

User = get_user_model()

class SessionJoinTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(username='teacher1', email='teacher1@example.com', password='password123')
        self.session = LiveSession.objects.create(room_code='TESTQR', created_by=self.teacher, is_active=True)
        self.join_url = '/api/sessions/join/'

    def test_join_session_success(self):
        """TC-01: Valid Room Code & New Nickname should succeed"""
        data = {'room_code': 'TESTQR', 'nickname': 'Damla'}
        response = self.client.post(self.join_url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_duplicate_nickname_fails(self):
        """TC-03: Duplicate Nickname in same room should be rejected"""
        Participant.objects.create(session=self.session, nickname='Damla')
        data = {'room_code': 'TESTQR', 'nickname': 'Damla'}
        response = self.client.post(self.join_url, data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_invalid_room_code(self):
        """TC-05: Non-existent room code should return 404"""
        data = {'room_code': 'FAKE99', 'nickname': 'Guest'}
        response = self.client.post(self.join_url, data)
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


    def test_direct_link_logic(self):
        """TC-02: Verify the API can handle a direct join request via room code"""
        data = {'room_code': self.session.room_code, 'nickname': 'DirectUser'}
        response = self.client.post(self.join_url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['room_code'], 'TESTQR')

    def test_session_cleanup_on_delete(self):
        """TC-08: Verify that deleting a session removes participants (Cascade)"""
        Participant.objects.create(session=self.session, nickname='TempUser')
        self.session.delete()
        self.assertEqual(Participant.objects.count(), 0)

    def test_join_generates_guest_name_when_missing(self):
        """TC-09: Missing nickname should generate guest name"""
        data = {'room_code': 'TESTQR'}
        response = self.client.post(self.join_url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        participant = Participant.objects.latest('joined_at')
        parts = participant.nickname.split(' ')
        self.assertEqual(len(parts), 2)
        self.assertIn(parts[0], _ADJECTIVES)
        self.assertIn(parts[1], _NOUNS)

    def test_authenticated_user_generates_name_when_missing(self):
        """TC-10: Authenticated user should generate name when missing"""
        user = User.objects.create_user(username='CleanUser', email='cleanuser@example.com', password='password123')
        self.client.force_authenticate(user=user)
        data = {'room_code': 'TESTQR'}
        response = self.client.post(self.join_url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        participant = Participant.objects.latest('joined_at')
        parts = participant.nickname.split(' ')
        self.assertEqual(len(parts), 2)
        self.assertIn(parts[0], _ADJECTIVES)
        self.assertIn(parts[1], _NOUNS)

    @patch('sessions.helpers.profanity.contains_profanity', return_value=True)
    def test_profanity_blocked_for_any_nickname(self, _mock_profanity):
        """TC-11: Profane nickname should be blocked"""
        data = {'room_code': 'TESTQR', 'nickname': 'BadName'}
        response = self.client.post(self.join_url, data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Participant.objects.count(), 0)

class StartQuestionViewTests(TestCase):
    """Tests for StartQuestionView"""
    
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(username='teacher', email='teacher@example.com', password='testpass123')
        self.client.force_authenticate(user=self.teacher)
        self.activity = Activity.objects.create(title='Test Activity', created_by=self.teacher)
        self.session = LiveSession.objects.create(
            room_code='TESTQR',
            created_by=self.teacher,
            activity=self.activity,
            is_active=True
        )
        
    def test_start_question_includes_sortable_items_for_ordering(self):
        """Test that StartQuestionView includes sortable_items in payload for ordering questions"""
        ordering_q = Question.objects.create(
            activity=self.activity,
            question_text='Arrange these in order',
            question_type='ordering',
            sortable_items=['First', 'Second', 'Third']
        )
        
        response = self.client.post('/api/sessions/start-question/', {
            'room_code': self.session.room_code,
            'question_id': ordering_q.id
        })
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('question', response.data)
        question_payload = response.data['question']
        self.assertEqual(question_payload['question_type'], 'ordering')
        self.assertEqual(question_payload['sortable_items'], ['First', 'Second', 'Third'])
        
    def test_start_question_includes_empty_sortable_items_for_non_ordering(self):
        """Test that StartQuestionView includes empty sortable_items for non-ordering questions"""
        mcq_q = Question.objects.create(
            activity=self.activity,
            question_text='What is 2+2?',
            question_type='mcq',
            options=['3', '4', '5'],
            correct_answer_index=1
        )
        
        response = self.client.post('/api/sessions/start-question/', {
            'room_code': self.session.room_code,
            'question_id': mcq_q.id
        })
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('question', response.data)
        question_payload = response.data['question']
        self.assertEqual(question_payload['question_type'], 'mcq')
        self.assertEqual(question_payload['sortable_items'], [])
        
    def test_start_question_includes_all_fields(self):
        """Test that StartQuestionView includes all required fields in payload"""
        ordering_q = Question.objects.create(
            activity=self.activity,
            question_text='Arrange these',
            question_type='ordering',
            sortable_items=['A', 'B', 'C'],
            code_snippet='print("test")',
            code_language='python'
        )
        
        response = self.client.post('/api/sessions/start-question/', {
            'room_code': self.session.room_code,
            'question_id': ordering_q.id
        })
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        question_payload = response.data['question']
        self.assertEqual(question_payload['id'], ordering_q.id)
        self.assertEqual(question_payload['text'], 'Arrange these')
        self.assertEqual(question_payload['question_type'], 'ordering')
        self.assertEqual(question_payload['sortable_items'], ['A', 'B', 'C'])
        self.assertEqual(question_payload['options'], [])
        self.assertEqual(question_payload['code_snippet'], 'print("test")')
        self.assertEqual(question_payload['code_language'], 'python')

    def test_start_question_persists_current_question_on_session(self):
        question = Question.objects.create(
            activity=self.activity,
            question_text='Persist me',
            question_type='true_false',
            answer=True,
        )

        response = self.client.post('/api/sessions/start-question/', {
            'room_code': self.session.room_code,
            'question_id': question.id
        })

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.session.refresh_from_db()
        self.assertEqual(self.session.current_question_id, question.id)


class SessionParticipantsStateTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(username='teacher_state', email='teacher_state@example.com', password='password123')
        self.activity = Activity.objects.create(title='State Activity', created_by=self.teacher)
        self.question = Question.objects.create(
            activity=self.activity,
            question_text='Current question',
            question_type='true_false',
            answer=True,
        )
        self.session = LiveSession.objects.create(
            room_code='STATE1',
            created_by=self.teacher,
            activity=self.activity,
            current_question=self.question,
            is_active=True,
        )
        self.participant = Participant.objects.create(session=self.session, nickname='Student')

    def test_participants_view_includes_current_question(self):
        response = self.client.get(f'/api/sessions/participants/?room_code={self.session.room_code}')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('current_question', response.data)
        self.assertEqual(response.data['current_question']['id'], self.question.id)
        self.assertEqual(response.data['current_question']['text'], self.question.question_text)

    def test_participants_view_reports_current_question_submission_state(self):
        PollResponse.objects.create(
            question=self.question,
            participant=self.participant,
            value='Student:true',
            is_correct=True,
        )

        response = self.client.get(
            f'/api/sessions/participants/?room_code={self.session.room_code}&participant_id={self.participant.id}'
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['has_submitted_current_question'])


class ToggleStatisticsViewTests(TestCase):
    """Tests for ToggleStatisticsView"""
    
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(username='teacher', email='teacher@example.com', password='testpass123')
        self.other_teacher = User.objects.create_user(username='other_teacher', email='other_teacher@example.com', password='testpass123')
        self.activity = Activity.objects.create(title='Test Activity', created_by=self.teacher)
        self.session = LiveSession.objects.create(
            room_code='TESTQR',
            created_by=self.teacher,
            activity=self.activity,
            is_active=True
        )
    
    def test_toggle_statistics_requires_auth(self):
        """Test that authentication is required"""
        response = self.client.post('/api/sessions/toggle-statistics/', {
            'room_code': self.session.room_code,
            'show': True
        })
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
    
    def test_toggle_statistics_requires_room_code(self):
        """Test that room_code is required"""
        self.client.force_authenticate(user=self.teacher)
        response = self.client.post('/api/sessions/toggle-statistics/', {
            'show': True
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('room_code', response.data['error'])
    
    def test_toggle_statistics_invalid_room_code(self):
        """Test that invalid room code returns 404"""
        self.client.force_authenticate(user=self.teacher)
        response = self.client.post('/api/sessions/toggle-statistics/', {
            'room_code': 'INVALID',
            'show': True
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
    
    def test_toggle_statistics_inactive_session(self):
        """Test that inactive session returns 404"""
        self.session.is_active = False
        self.session.save()
        self.client.force_authenticate(user=self.teacher)
        response = self.client.post('/api/sessions/toggle-statistics/', {
            'room_code': self.session.room_code,
            'show': True
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
    
    def test_toggle_statistics_other_teacher_forbidden(self):
        """Test that only session creator can toggle statistics"""
        self.client.force_authenticate(user=self.other_teacher)
        response = self.client.post('/api/sessions/toggle-statistics/', {
            'room_code': self.session.room_code,
            'show': True
        })
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn('permission', response.data['error'].lower())
    
    def test_toggle_statistics_show_true(self):
        """Test toggling statistics to show"""
        self.client.force_authenticate(user=self.teacher)
        response = self.client.post('/api/sessions/toggle-statistics/', {
            'room_code': self.session.room_code,
            'show': True
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['show'], True)
        self.assertIn('message', response.data)
    
    def test_toggle_statistics_show_false(self):
        """Test toggling statistics to hide"""
        self.client.force_authenticate(user=self.teacher)
        response = self.client.post('/api/sessions/toggle-statistics/', {
            'room_code': self.session.room_code,
            'show': False
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['show'], False)
    
    def test_toggle_statistics_show_statistics_field(self):
        """Test that show_statistics field is also accepted"""
        self.client.force_authenticate(user=self.teacher)
        response = self.client.post('/api/sessions/toggle-statistics/', {
            'room_code': self.session.room_code,
            'show_statistics': True
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['show'], True)
    
    def test_toggle_statistics_room_code_case_insensitive(self):
        """Test that room_code is case-insensitive"""
        self.client.force_authenticate(user=self.teacher)
        response = self.client.post('/api/sessions/toggle-statistics/', {
            'room_code': self.session.room_code.lower(),
            'show': True
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['show'], True)
    
    def test_toggle_statistics_defaults_to_false(self):
        """Test that show defaults to False if not provided"""
        self.client.force_authenticate(user=self.teacher)
        response = self.client.post('/api/sessions/toggle-statistics/', {
            'room_code': self.session.room_code
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['show'], False)


class SharedActivitySessionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(username='owner', email='owner@example.com', password='testpass123')
        self.collaborator = User.objects.create_user(username='collab', email='collab@example.com', password='testpass123')
        self.viewer = User.objects.create_user(username='viewer', email='viewer@example.com', password='testpass123')

        self.activity = Activity.objects.create(title='Shared Activity', created_by=self.owner)
        self.activity.collaborators.add(self.collaborator)
        self.question = Question.objects.create(
            activity=self.activity,
            question_text='Question',
            question_type='true_false',
            answer=True,
        )
        self.public_activity = Activity.objects.create(
            title='Public Activity',
            created_by=self.owner,
            visibility=Activity.VISIBILITY_PUBLIC,
        )
        self.public_question = Question.objects.create(
            activity=self.public_activity,
            question_text='Public Question',
            question_type='true_false',
            answer=True,
        )

    def test_collaborator_can_start_session_for_shared_activity(self):
        self.client.force_authenticate(user=self.collaborator)
        response = self.client.post('/api/sessions/start/', {'activity_id': self.activity.id})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_non_collaborator_cannot_start_session_for_private_activity(self):
        self.client.force_authenticate(user=self.viewer)
        response = self.client.post('/api/sessions/start/', {'activity_id': self.activity.id})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_public_activity_can_be_hosted_by_any_authenticated_user(self):
        self.client.force_authenticate(user=self.viewer)
        response = self.client.post('/api/sessions/start/', {'activity_id': self.public_activity.id})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_public_activity_question_can_be_started_by_session_host(self):
        self.client.force_authenticate(user=self.viewer)
        session_response = self.client.post('/api/sessions/start/', {'activity_id': self.public_activity.id})
        self.assertEqual(session_response.status_code, status.HTTP_201_CREATED)

        question_response = self.client.post('/api/sessions/start-question/', {
            'room_code': session_response.data['room_code'],
            'question_id': self.public_question.id,
        })
        self.assertEqual(question_response.status_code, status.HTTP_200_OK)


class BroadcastLeaderboardViewTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(
            username='teacher_lb',
            email='teacher_lb@example.com',
            password='testpass123',
        )
        self.other_teacher = User.objects.create_user(
            username='other_lb',
            email='other_lb@example.com',
            password='testpass123',
        )
        self.activity = Activity.objects.create(title='LB Activity', created_by=self.teacher)
        self.session = LiveSession.objects.create(created_by=self.teacher, activity=self.activity, is_active=True)
        self.participant = Participant.objects.create(session=self.session, nickname='Student1')
        self.question = Question.objects.create(
            activity=self.activity,
            question_text='Is 2+2=4?',
            question_type='true_false',
            answer=True,
            order=0,
        )

    def test_broadcast_leaderboard_requires_auth(self):
        resp = self.client.post('/api/sessions/broadcast-leaderboard/', {
            "room_code": self.session.room_code,
            "question_id": self.question.id,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_broadcast_leaderboard_forbidden_for_non_owner(self):
        self.client.force_authenticate(user=self.other_teacher)
        resp = self.client.post('/api/sessions/broadcast-leaderboard/', {
            "room_code": self.session.room_code,
            "question_id": self.question.id,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_broadcast_leaderboard_success(self):
        self.client.force_authenticate(user=self.teacher)
        resp = self.client.post('/api/sessions/broadcast-leaderboard/', {
            "room_code": self.session.room_code,
            "question_id": self.question.id,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn("leaderboard", resp.data)
        self.assertEqual(resp.data["leaderboard"]["room_code"], self.session.room_code)
        self.assertEqual(resp.data["leaderboard"]["question_id"], self.question.id)
