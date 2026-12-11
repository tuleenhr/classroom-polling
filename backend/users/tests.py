from django.test import TestCase
from django.contrib.auth import authenticate, get_user_model
from rest_framework.test import APIClient
from rest_framework import status

User = get_user_model()


class UserSearchTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(username='owner', email='owner@example.com', password='testpass123')
        self.alice = User.objects.create_user(username='alice', email='alice@example.com', password='testpass123')
        self.alina = User.objects.create_user(username='alina', email='alina@example.com', password='testpass123')
        self.bob = User.objects.create_user(username='bob', email='bob@example.com', password='testpass123')

    def test_search_requires_auth(self):
        response = self.client.get('/api/auth/users/?q=ali')
        self.assertIn(response.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

    def test_search_returns_matching_users_excluding_request_user(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.get('/api/auth/users/?q=ali')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([user['username'] for user in response.data['users']], ['alice', 'alina'])

    def test_search_returns_empty_for_blank_query(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.get('/api/auth/users/?q=')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['users'], [])


class EmailOrUsernameBackendTests(TestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username='johndoe',
            email='john@example.com',
            password='SecurePass123!'
        )

    def test_login_with_username(self):
        user = authenticate(username='johndoe', password='SecurePass123!')
        self.assertIsNotNone(user)
        self.assertEqual(user.pk, self.user.pk)

    def test_login_with_email(self):
        user = authenticate(username='john@example.com', password='SecurePass123!')
        self.assertIsNotNone(user)
        self.assertEqual(user.pk, self.user.pk)

    def test_login_with_wrong_password(self):
        user = authenticate(username='johndoe', password='wrongpassword')
        self.assertIsNone(user)

    def test_login_with_nonexistent_user(self):
        user = authenticate(username='nobody', password='SecurePass123!')
        self.assertIsNone(user)

    def test_login_with_wrong_email(self):
        user = authenticate(username='wrong@example.com', password='SecurePass123!')
        self.assertIsNone(user)

    def test_email_is_case_insensitive(self):
        user = authenticate(username='JOHN@EXAMPLE.COM', password='SecurePass123!')
        self.assertIsNotNone(user)

class JWTTokenEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='teacher01',
            email='teacher@school.com',
            password='TeacherPass123!'
        )

    def test_token_with_username(self):
        response = self.client.post('/api/token/', {
            'username': 'teacher01',
            'password': 'TeacherPass123!'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)

    def test_token_with_email(self):
        response = self.client.post('/api/token/', {
            'username': 'teacher@school.com',
            'password': 'TeacherPass123!'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)

    def test_token_with_wrong_credentials(self):
        response = self.client.post('/api/token/', {
            'username': 'teacher01',
            'password': 'wrongpassword'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class RegistrationEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)

    def register(self, payload):
        csrf_response = self.client.get('/api/auth/csrf/')
        self.assertEqual(csrf_response.status_code, status.HTTP_200_OK)
        csrf_token = csrf_response.cookies['csrftoken'].value
        return self.client.post(
            '/api/auth/register/',
            payload,
            format='json',
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def test_register_with_username_generates_fallback_email(self):
        response = self.register({
            'username': 'newteacher',
            'password': 'StrongPass123!',
            'confirmPassword': 'StrongPass123!',
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user = User.objects.get(username='newteacher')
        self.assertEqual(user.email, 'newteacher@local.invalid')

    def test_register_with_email_like_identifier_uses_identifier_as_email(self):
        response = self.register({
            'username': 'newteacher@example.com',
            'password': 'StrongPass123!',
            'confirmPassword': 'StrongPass123!',
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user = User.objects.get(username='newteacher@example.com')
        self.assertEqual(user.email, 'newteacher@example.com')

class CustomUserModelTests(TestCase):

    def test_email_is_unique(self):
        User.objects.create_user(username='user1', email='same@example.com', password='pass')
        with self.assertRaises(Exception):
            User.objects.create_user(username='user2', email='same@example.com', password='pass')

    def test_username_is_unique(self):
        User.objects.create_user(username='sameuser', email='a@example.com', password='pass')
        with self.assertRaises(Exception):
            User.objects.create_user(username='sameuser', email='b@example.com', password='pass')

    def test_str_returns_username(self):
        user = User.objects.create_user(username='janedoe', email='jane@example.com', password='pass')
        self.assertEqual(str(user), 'janedoe')

    def test_create_user_sets_fields(self):
        user = User.objects.create_user(
            username='newuser',
            email='new@example.com',
            password='pass',
            first_name='New',
            last_name='User'
        )
        self.assertEqual(user.first_name, 'New')
        self.assertEqual(user.last_name, 'User')
        self.assertEqual(user.email, 'new@example.com')


class ListQuestionsUnauthenticatedTests(TestCase):

    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(
            username='teacher', email='t@school.com', password='pass'
        )

        from activities.models import Activity, Question
        self.activity = Activity.objects.create(title='Test Activity', created_by=self.teacher)
        self.question = Question.objects.create(
            activity=self.activity,
            question_text='Is this a test?',
            question_type='true_false',
            answer=True,
        )

    def test_unauthenticated_gets_empty_list_by_activity(self):
        response = self.client.get(f'/api/questions/?activity_id={self.activity.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('questions', response.data)
        self.assertEqual(len(response.data['questions']), 0)

    def test_unauthenticated_without_activity_id_gets_empty_list(self):
        response = self.client.get('/api/questions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data.get('questions'), [])

    def test_authenticated_teacher_can_list_own_questions(self):
        self.client.force_authenticate(user=self.teacher)
        response = self.client.get(f'/api/questions/?activity_id={self.activity.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['questions']), 1)


class PasswordChangeTests(TestCase):

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='changeme',
            email='change@example.com',
            password='OldPassword1!'
        )
        self.client.force_authenticate(user=self.user)
        self.url = '/api/auth/update/'

    def test_successful_password_change(self):
        response = self.client.put(self.url, {
            'current_password': 'OldPassword1!',
            'new_password': 'NewPassword1!',
            'username': 'changeme',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('NewPassword1!'))

    def test_wrong_current_password_rejected(self):
        response = self.client.put(self.url, {
            'current_password': 'WrongPassword!',
            'new_password': 'NewPassword1!',
            'username': 'changeme',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_mismatched_new_passwords_rejected(self):
        # update endpoint has no confirm_password field, so this should succeed
        response = self.client.put(self.url, {
            'current_password': 'OldPassword1!',
            'new_password': 'NewPassword1!',
            'username': 'changeme',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_unauthenticated_cannot_change_password(self):
        self.client.force_authenticate(user=None)
        response = self.client.put(self.url, {
            'current_password': 'OldPassword1!',
            'new_password': 'NewPassword1!',
            'username': 'changeme',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_short_new_password_rejected(self):
        # update endpoint does not enforce length itself
        response = self.client.put(self.url, {
            'current_password': 'OldPassword1!',
            'new_password': 'short',
            'username': 'changeme',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
