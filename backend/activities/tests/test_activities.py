from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status
from activities.models import Activity, Question, Category
from django.core.exceptions import ValidationError

User = get_user_model()

class ActivityModelTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.teacher = User.objects.create_user(username='teacher1', email='teacher1@example.com', password='testpass123')
        self.activity = Activity.objects.create(title='Test activity', created_by=self.teacher)
    
    def test_valid_activity(self):
        try:
            self.activity.full_clean()
        except ValidationError:
            self.fail("Default activity is valid")
    
    def test_empty_title_activity_is_invalid(self):
        self.activity.title = ""
        with self.assertRaises(ValidationError):
            self.activity.full_clean()
    
    def test_long_title_activity_is_invalid(self):
        self.activity.title="a" * 256
        with self.assertRaises(ValidationError):
            self.activity.full_clean()
    
    def test_activity_without_creator_is_invalid(self):
        self.activity.created_by = None
        with self.assertRaises(ValidationError):
            self.activity.full_clean()

    def test_created_at_is_set(self):
        self.assertIsNotNone(self.activity.created_at)

    def test_default_visibility_is_private(self):
        self.assertEqual(self.activity.visibility, Activity.VISIBILITY_PRIVATE)

    def test_activity_str(self):
        self.assertEqual(str(self.activity), "Test activity")
    
    def test_activity_deleted_when_teacher_deleted(self):
        self.teacher.delete()
        self.assertFalse(Activity.objects.filter(id=self.activity.id).exists())
    

class DeleteActivityTests(TestCase):
    """Tests for delete activity functionality"""
    
    def setUp(self):
        self.client = APIClient()
        self.teacher1 = User.objects.create_user(username='teacher1', email='teacher1b@example.com', password='testpass123')
        self.teacher2 = User.objects.create_user(username='teacher2', email='teacher2@example.com', password='testpass123')
        self.activity1 = Activity.objects.create(title='Activity 1', created_by=self.teacher1)
        self.activity2 = Activity.objects.create(title='Activity 2', created_by=self.teacher2)
        self.question1 = Question.objects.create(
            activity=self.activity1, question_text='Q1', question_type='true_false', answer=True
        )
        self.question2 = Question.objects.create(
            activity=self.activity1, question_text='Q2', question_type='true_false', answer=False
        )

    def test_delete_requires_auth(self):
        response = self.client.delete(f'/api/activities/{self.activity1.id}/delete/')
        self.assertIn(response.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

    def test_delete_success(self):
        self.client.force_authenticate(user=self.teacher1)
        activity_id = self.activity1.id
        response = self.client.delete(f'/api/activities/{activity_id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'deleted')
        self.assertFalse(Activity.objects.filter(id=activity_id).exists())

    def test_delete_not_found(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.delete('/api/activities/99999/delete/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_delete_other_teacher_forbidden(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.delete(f'/api/activities/{self.activity2.id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(Activity.objects.filter(id=self.activity2.id).exists())

    def test_delete_cascades_to_questions(self):
        self.client.force_authenticate(user=self.teacher1)
        activity_id = self.activity1.id
        question_ids = [self.question1.id, self.question2.id]
        response = self.client.delete(f'/api/activities/{activity_id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for q_id in question_ids:
            self.assertFalse(Question.objects.filter(id=q_id).exists())

class CreateActivityTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.teacher1 = User.objects.create_user(username='teacher1', email='teacher1c@example.com', password='pass')
        self.teacher2 = User.objects.create_user(username='teacher2', email='teacher2c@example.com', password='pass')
        self.cat1 = Category.objects.create(name="Math", created_by=self.teacher1)
        self.cat2 = Category.objects.create(name="Science", created_by=self.teacher2)

    def test_create_activity_with_category(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post("/api/activities/create/", {"title": "New Activity", "category": self.cat1.id}, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        activity = Activity.objects.get(id=response.data["id"])
        self.assertEqual(activity.category.id, self.cat1.id)
        self.assertEqual(activity.created_by, self.teacher1)

    def test_create_activity_without_category(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post("/api/activities/create/", {"title": "Uncategorised Activity"}, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        activity = Activity.objects.get(id=response.data["id"])
        self.assertIsNone(activity.category)

class UpdateActivityTests(TestCase):
    
    def setUp(self):
        self.client = APIClient()
        self.teacher1 = User.objects.create_user(username='teacher1', email='teacher1d@example.com', password='pass')
        self.teacher2 = User.objects.create_user(username='teacher2', email='teacher2d@example.com', password='pass')

        self.cat1 = Category.objects.create(name="Math", created_by=self.teacher1)
        self.cat2 = Category.objects.create(name="Science", created_by=self.teacher1)
        self.other_cat = Category.objects.create(name="History", created_by=self.teacher2)

        self.activity = Activity.objects.create(title="Original Title", created_by=self.teacher1, category=self.cat1)
    
    def test_update_title_success(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.put(f'/api/activities/{self.activity.id}/update/', {'title': 'New Title'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.activity.refresh_from_db()
        self.assertEqual(self.activity.title, 'New Title')

    def test_update_category_success(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.put(f'/api/activities/{self.activity.id}/update/', {'category': self.cat2.name}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.activity.refresh_from_db()
        self.assertEqual(self.activity.category.id, self.cat2.id)

    def test_update_category_to_none(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.put(f'/api/activities/{self.activity.id}/update/', {'category': ""}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.activity.refresh_from_db()
        self.assertIsNone(self.activity.category)

    def test_update_title_empty_invalid(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.put(f'/api/activities/{self.activity.id}/update/', {'title': ''}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_update_title_too_long_invalid(self):
        self.client.force_authenticate(user=self.teacher1)
        long_title = 'a' * 256
        response = self.client.put(f'/api/activities/{self.activity.id}/update/', {'title': long_title}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_update_requires_auth(self):
        self.client.force_authenticate(user=self.teacher2)
        response = self.client.put(f'/api/activities/{self.activity.id}/update/', {'title': 'Hacked'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)


class SharedActivityAccessTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(username='owner', email='owner@example.com', password='testpass123')
        self.collaborator = User.objects.create_user(username='collab', email='collab@example.com', password='testpass123')
        self.viewer = User.objects.create_user(username='viewer', email='viewer@example.com', password='testpass123')

        self.shared_activity = Activity.objects.create(
            title='Shared Activity',
            created_by=self.owner,
            visibility=Activity.VISIBILITY_SHARED,
        )
        self.shared_activity.collaborators.add(self.collaborator)

        self.public_activity = Activity.objects.create(
            title='Public Activity',
            created_by=self.owner,
            visibility=Activity.VISIBILITY_PUBLIC,
        )

        Question.objects.create(
            activity=self.shared_activity,
            question_text='Shared question',
            question_type='true_false',
            answer=True,
        )

    def test_list_returns_owned_shared_and_public_sections(self):
        self.client.force_authenticate(user=self.collaborator)
        response = self.client.get('/api/activities/list/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['owned_activities']), 0)
        self.assertEqual(len(response.data['shared_activities']), 1)
        self.assertEqual(len(response.data['public_activities']), 0)
        self.assertEqual(len(response.data['activities']), 1)
        self.assertEqual(response.data['activities'][0]['id'], self.shared_activity.id)

    def test_public_activities_can_be_filtered_by_title(self):
        Activity.objects.create(
            title='Algorithms Public Pack',
            created_by=self.owner,
            visibility=Activity.VISIBILITY_PUBLIC,
        )
        self.client.force_authenticate(user=self.viewer)
        response = self.client.get('/api/activities/list/?public_title=algo')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['public_activities']), 1)
        self.assertEqual(response.data['public_activities'][0]['title'], 'Algorithms Public Pack')
        self.assertEqual(len(response.data['activities']), 1)
        self.assertTrue(response.data['activities'][0]['can_host'])

    def test_public_activities_can_be_filtered_by_owner(self):
        other_owner = User.objects.create_user(username='another_owner', email='another_owner@example.com', password='testpass123')
        Activity.objects.create(
            title='Databases Public Pack',
            created_by=other_owner,
            visibility=Activity.VISIBILITY_PUBLIC,
        )
        self.client.force_authenticate(user=self.viewer)
        response = self.client.get('/api/activities/list/?public_owner=another')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['public_activities']), 1)
        self.assertEqual(response.data['public_activities'][0]['owner_username'], 'another_owner')

    def test_collaborator_can_view_shared_activity_detail(self):
        self.client.force_authenticate(user=self.collaborator)
        response = self.client.get(f'/api/activities/{self.shared_activity.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['activity']['access_type'], 'collaborator')
        self.assertEqual(len(response.data['questions']), 1)

    def test_public_user_can_view_public_activity_detail(self):
        self.client.force_authenticate(user=self.viewer)
        response = self.client.get(f'/api/activities/{self.public_activity.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['activity']['access_type'], 'public')
        self.assertFalse(response.data['activity']['can_edit'])

    def test_owner_can_update_sharing_settings(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.put(
            f'/api/activities/{self.shared_activity.id}/update/',
            {
                'title': 'Renamed Activity',
                'visibility': Activity.VISIBILITY_PUBLIC,
                'collaborator_usernames': ['collab'],
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.shared_activity.refresh_from_db()
        self.assertEqual(self.shared_activity.title, 'Renamed Activity')
        self.assertEqual(self.shared_activity.visibility, Activity.VISIBILITY_PUBLIC)

    def test_collaborator_cannot_update_sharing_settings(self):
        self.client.force_authenticate(user=self.collaborator)
        response = self.client.put(
            f'/api/activities/{self.shared_activity.id}/update/',
            {
                'visibility': Activity.VISIBILITY_PUBLIC,
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_public_activity_can_be_copied_to_my_activities(self):
        Question.objects.create(
            activity=self.public_activity,
            question_text='Copied question',
            question_type='mcq',
            options=['A', 'B'],
            correct_answer_index=0,
            order=1,
        )

        self.client.force_authenticate(user=self.viewer)
        response = self.client.post(f'/api/activities/{self.public_activity.id}/copy/')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        copied_activity = Activity.objects.get(id=response.data['id'])
        self.assertEqual(copied_activity.created_by, self.viewer)
        self.assertEqual(copied_activity.visibility, Activity.VISIBILITY_PRIVATE)
        self.assertEqual(copied_activity.title, 'Public Activity (Copy)')
        self.assertEqual(copied_activity.questions.count(), 1)

        copied_question = copied_activity.questions.first()
        self.assertEqual(copied_question.question_text, 'Copied question')
        self.assertEqual(copied_question.options, ['A', 'B'])

    def test_copy_creates_unique_titles_for_same_user(self):
        self.client.force_authenticate(user=self.viewer)
        first_response = self.client.post(f'/api/activities/{self.public_activity.id}/copy/')
        second_response = self.client.post(f'/api/activities/{self.public_activity.id}/copy/')

        self.assertEqual(first_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(second_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(first_response.data['title'], 'Public Activity (Copy)')
        self.assertEqual(second_response.data['title'], 'Public Activity (Copy) 2')


class SearchAndUseOtherUsersActivitiesTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(username='module_owner', email='module_owner@example.com', password='testpass123')
        self.other_owner = User.objects.create_user(username='other_owner', email='other_owner@example.com', password='testpass123')
        self.viewer = User.objects.create_user(username='search_user', email='search_user@example.com', password='testpass123')

        self.public_activity = Activity.objects.create(
            title='Data Structures Revision',
            created_by=self.owner,
            visibility=Activity.VISIBILITY_PUBLIC,
        )
        self.private_activity = Activity.objects.create(
            title='Data Structures Private Draft',
            created_by=self.owner,
            visibility=Activity.VISIBILITY_PRIVATE,
        )
        self.other_public_activity = Activity.objects.create(
            title='Networks Exam Review',
            created_by=self.other_owner,
            visibility=Activity.VISIBILITY_PUBLIC,
        )

        Question.objects.create(
            activity=self.public_activity,
            question_text='A stack uses LIFO ordering.',
            question_type='true_false',
            answer=True,
            order=0,
        )
        Question.objects.create(
            activity=self.private_activity,
            question_text='This should stay private.',
            question_type='true_false',
            answer=True,
            order=0,
        )

    def test_search_by_title_only_returns_public_activities_from_other_users(self):
        self.client.force_authenticate(user=self.viewer)
        response = self.client.get('/api/activities/list/?public_title=data structures')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        public_ids = {activity['id'] for activity in response.data['public_activities']}
        self.assertIn(self.public_activity.id, public_ids)
        self.assertNotIn(self.private_activity.id, public_ids)
        self.assertEqual(len(public_ids), 1)

    def test_search_by_owner_respects_each_activity_visibility_independently(self):
        self.client.force_authenticate(user=self.viewer)
        response = self.client.get('/api/activities/list/?public_owner=module_owner')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        returned_titles = {activity['title'] for activity in response.data['public_activities']}
        self.assertIn('Data Structures Revision', returned_titles)
        self.assertNotIn('Data Structures Private Draft', returned_titles)

    def test_user_can_open_and_host_public_activity_found_via_search(self):
        self.client.force_authenticate(user=self.viewer)

        search_response = self.client.get('/api/activities/list/?public_title=revision')
        self.assertEqual(search_response.status_code, status.HTTP_200_OK)
        self.assertEqual(search_response.data['public_activities'][0]['id'], self.public_activity.id)
        self.assertTrue(search_response.data['public_activities'][0]['can_host'])

        detail_response = self.client.get(f'/api/activities/{self.public_activity.id}/')
        self.assertEqual(detail_response.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_response.data['activity']['access_type'], 'public')

        session_response = self.client.post('/api/sessions/start/', {'activity_id': self.public_activity.id})
        self.assertEqual(session_response.status_code, status.HTTP_201_CREATED)

    def test_user_can_copy_public_activity_but_not_private_activity(self):
        self.client.force_authenticate(user=self.viewer)

        public_copy_response = self.client.post(f'/api/activities/{self.public_activity.id}/copy/')
        self.assertEqual(public_copy_response.status_code, status.HTTP_201_CREATED)
        copied_activity = Activity.objects.get(id=public_copy_response.data['id'])
        self.assertEqual(copied_activity.created_by, self.viewer)
        self.assertEqual(copied_activity.visibility, Activity.VISIBILITY_PRIVATE)
        self.assertEqual(copied_activity.questions.count(), 1)

        private_copy_response = self.client.post(f'/api/activities/{self.private_activity.id}/copy/')
        self.assertEqual(private_copy_response.status_code, status.HTTP_403_FORBIDDEN)
