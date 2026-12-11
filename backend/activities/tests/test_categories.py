from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status
from activities.models import Activity, Category
from django.core.exceptions import ValidationError

User = get_user_model()

class CategoryModelTests(TestCase):
    def setUp(self):
        self.teacher1 = User.objects.create_user(username='teacher1', email='teacher1@example.com', password='testpass123')
        self.teacher2 = User.objects.create_user(username='teacher2', email='teacher2@example.com', password='testpass123')
        self.category = Category.objects.create(name='Test category', created_by=self.teacher1)
    
    def test_valid_category(self):
        try:
            self.category.full_clean()
        except ValidationError:
            self.fail("Default category is valid")

    def test_empty_name_activity_is_invalid(self):
        self.category.name = ""
        with self.assertRaises(ValidationError):
            self.category.full_clean()

    def test_long_name_category_is_invalid(self):
        self.category.name="a" * 51
        with self.assertRaises(ValidationError):
            self.category.full_clean()

    def test_category_without_creator_is_invalid(self):
        self.category.created_by = None
        with self.assertRaises(ValidationError):
            self.category.full_clean()
    
    def test_category_str(self):
        self.assertEqual(str(self.category), "Test category")
    
    def test_category_name_uniqueness_per_teacher(self):
        duplicate = Category(name='Test category', created_by=self.teacher1)
        with self.assertRaises(ValidationError):
            duplicate.full_clean()

        other_teacher_category = Category(name='Test category', created_by=self.teacher2)
        try:
            other_teacher_category.full_clean()
        except ValidationError:
            self.fail("Category with same name allowed for a different teacher")
    
class DeleteCategoryTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.teacher1 = User.objects.create_user(username='teacher1', email='teacher1b@example.com', password='testpass123')
        self.teacher2 = User.objects.create_user(username='teacher2', email='teacher2b@example.com', password='testpass123')

        self.category1 = Category.objects.create(name='Category 1', created_by=self.teacher1)
        self.category2 = Category.objects.create(name='Category 2', created_by=self.teacher2)

        self.activity1 = Activity.objects.create(title='Activity 1', created_by=self.teacher1, category=self.category1)
        self.activity2 = Activity.objects.create(title='Activity 2', created_by=self.teacher1, category=self.category1)
    
    def test_delete_requires_auth(self):
        response = self.client.delete(f'/api/categories/{self.category1.id}/delete/')
        self.assertIn(response.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])
    
    def test_delete_success(self):
        self.client.force_authenticate(user=self.teacher1)
        category_id = self.category1.id
        response = self.client.delete(f'/api/categories/{category_id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['message'], 'Category deleted')
        self.assertFalse(Category.objects.filter(id=category_id).exists())

        self.activity1.refresh_from_db()
        self.activity2.refresh_from_db()
        self.assertIsNone(self.activity1.category)
        self.assertIsNone(self.activity2.category)
    
    def test_delete_not_found(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.delete('/api/categories/99999/delete/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
    
    def test_delete_other_teacher_forbidden(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.delete(f'/api/categories/{self.category2.id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(Category.objects.filter(id=self.category2.id).exists())

class FetchingTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.teacher1 = User.objects.create_user(username='teacher1', email='teacher1c@example.com', password='pass')
        self.teacher2 = User.objects.create_user(username='teacher2', email='teacher2c@example.com', password='pass')

        self.cat1 = Category.objects.create(name="Math", created_by=self.teacher1)
        self.cat2 = Category.objects.create(name="Science", created_by=self.teacher1)

        self.cat3 = Category.objects.create(name="History", created_by=self.teacher2)

        self.act1 = Activity.objects.create(title="Chem", created_by=self.teacher1, category=self.cat1)
        self.act2 = Activity.objects.create(title="Physics", created_by=self.teacher1, category=self.cat2)
        self.act3 = Activity.objects.create(title="No Category", created_by=self.teacher1)  # uncategorised

        self.act4 = Activity.objects.create(title="Random", created_by=self.teacher2, category=self.cat3)

    def test_fetch_all_categories_for_teacher(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get('/api/categories/list/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        category_ids = [c['id'] for c in response.data]
        self.assertIn(self.cat1.id, category_ids)
        self.assertIn(self.cat2.id, category_ids)
        self.assertNotIn(self.cat3.id, category_ids) 

    def test_fetch_activities_for_category(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get(f'/api/categories/{self.cat1.id}/activities/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        activity_ids = [a['id'] for a in response.data["activities"]]
        self.assertIn(self.act1.id, activity_ids)
        self.assertNotIn(self.act2.id, activity_ids)
        self.assertNotIn(self.act3.id, activity_ids) 
        self.assertNotIn(self.act4.id, activity_ids)

    def test_fetch_uncategorised_activities(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get('/api/categories/uncategorised/activities/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        activity_ids = [a['id'] for a in response.data["activities"]]
        self.assertIn(self.act3.id, activity_ids)
        self.assertNotIn(self.act1.id, activity_ids)
        self.assertNotIn(self.act2.id, activity_ids)
        self.assertNotIn(self.act4.id, activity_ids)

    def test_unauthorized_cannot_fetch_other_teachers_categories(self):
        self.client.force_authenticate(user=self.teacher2)

        response = self.client.get(f'/api/categories/{self.cat1.id}/activities/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["activities"]), 0)

        response = self.client.get('/api/categories/uncategorised/activities/')
        activity_ids = [a['id'] for a in response.data["activities"]]

        self.assertNotIn(self.act3.id, activity_ids)
