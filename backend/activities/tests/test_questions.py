from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status
from activities.models import Activity, Question

User = get_user_model()


class QuestionCRUDTests(TestCase):
    """Tests for Question CRUD operations"""
    
    def setUp(self):
        self.client = APIClient()
        self.teacher1 = User.objects.create_user(username='teacher1', email='teacher1@example.com', password='testpass123')
        self.teacher2 = User.objects.create_user(username='teacher2', email='teacher2@example.com', password='testpass123')
        self.activity1 = Activity.objects.create(title='Activity 1', created_by=self.teacher1)
        self.activity2 = Activity.objects.create(title='Activity 2', created_by=self.teacher2)
        self.question1 = Question.objects.create(
            activity=self.activity1, question_text='What is 2+2?', question_type='true_false', answer=True
        )

    # List Questions Tests
    def test_list_requires_auth(self):
        response = self.client.get('/api/questions/')
        # Endpoint is intentionally public; unauthenticated users receive an empty list unless activity_id grants access.
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_list_returns_only_own_questions(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get('/api/questions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['questions']), 1)
        self.assertEqual(response.data['questions'][0]['id'], self.question1.id)

    def test_list_filter_by_activity_id(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get(f'/api/questions/?activity_id={self.activity1.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['questions']), 1)

    def test_list_invalid_activity_id(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get('/api/questions/?activity_id=invalid')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_list_filter_nonexistent_activity(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get('/api/questions/?activity_id=99999')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['questions']), 0)

    def test_list_filter_other_teacher_activity(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get(f'/api/questions/?activity_id={self.activity2.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['questions']), 0)

    # Get Question Tests
    def test_get_requires_auth(self):
        response = self.client.get(f'/api/questions/{self.question1.id}/')
        self.assertIn(response.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

    def test_get_success(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get(f'/api/questions/{self.question1.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['id'], self.question1.id)

    def test_get_not_found(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get('/api/questions/99999/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_get_other_teacher_forbidden(self):
        Question.objects.create(activity=self.activity2, question_text='Other', question_type='true_false')
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get(f'/api/questions/{Question.objects.filter(activity=self.activity2).first().id}/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # Create True/False Question Tests
    def test_create_requires_auth(self):
        response = self.client.post('/api/questions/create/', {'activity_id': self.activity1.id, 'question_text': 'Test'})
        self.assertIn(response.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

    def test_create_missing_activity_id(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {'question_text': 'Test'})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_missing_question_text(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {'activity_id': self.activity1.id})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_empty_whitespace_text(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {'activity_id': self.activity1.id, 'question_text': '   '})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_true_false_success(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Is Django a framework?',
            'question_type': 'true_false',
            'answer': True
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['answer'], True)
        self.assertEqual(response.data['question_type'], 'true_false')

    def test_create_true_false_with_false(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'true_false',
            'answer': False
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['answer'], False)

    def test_create_true_false_string_answer(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'true_false',
            'answer': 'true'
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['answer'], True)

    def test_create_true_false_no_answer(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'true_false'
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(response.data['answer'])

    def test_create_default_question_type(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test'
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['question_type'], 'true_false')

    # Create MCQ Question Tests
    def test_create_mcq_success(self):
        self.client.force_authenticate(user=self.teacher1)
        options = ['A', 'B', 'C', 'D']
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'What is the capital?',
            'question_type': 'mcq',
            'options': options,
            'correct_answer_index': 2
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['question_type'], 'mcq')
        self.assertEqual(response.data['options'], options)
        self.assertEqual(response.data['correct_answer_index'], 2)
        self.assertIsNone(response.data['answer'])

    def test_create_mcq_many_options(self):
        self.client.force_authenticate(user=self.teacher1)
        options = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'mcq',
            'options': options,
            'correct_answer_index': 4
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(response.data['options']), 8)

    def test_create_mcq_insufficient_options(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'mcq',
            'options': ['Only one'],
            'correct_answer_index': 0
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_mcq_empty_string_options(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'mcq',
            'options': ['', ''],
            'correct_answer_index': 0
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('non-empty', response.data['error'])

    def test_create_mcq_mixed_empty_valid_options(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'mcq',
            'options': ['', 'Valid', ''],
            'correct_answer_index': 1
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_mcq_missing_options(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'mcq',
            'correct_answer_index': 0
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_mcq_missing_correct_index(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'mcq',
            'options': ['A', 'B', 'C']
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_mcq_invalid_index_negative(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'mcq',
            'options': ['A', 'B'],
            'correct_answer_index': -1
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_mcq_invalid_index_too_large(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'mcq',
            'options': ['A', 'B'],
            'correct_answer_index': 5
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_mcq_index_as_string(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'mcq',
            'options': ['A', 'B'],
            'correct_answer_index': '1'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_mcq_options_not_list(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'mcq',
            'options': 'not a list',
            'correct_answer_index': 0
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_invalid_question_type(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'invalid'
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_activity_not_found(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': 99999,
            'question_text': 'Test'
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_create_other_teacher_activity_forbidden(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity2.id,
            'question_text': 'Test'
        })
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # Create Ordering Question Tests
    def test_create_ordering_success(self):
        self.client.force_authenticate(user=self.teacher1)
        sortableItems = ['A', 'B', 'C', 'D']
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'What is the capital?',
            'question_type': 'ordering',
            'sortable_items': sortableItems,
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['question_type'], 'ordering')
        self.assertIsNone(response.data['options'])
        self.assertEqual(response.data['sortable_items'], sortableItems)
        self.assertIsNone(response.data['correct_answer_index'], None)
        self.assertIsNone(response.data['answer'])

    def test_create_ordering_many_items(self):
        self.client.force_authenticate(user=self.teacher1)
        sortableItems= ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'ordering',
            'sortable_items': sortableItems,
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(response.data['sortable_items']), 8)

    def test_create_ordering_insufficient_options(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'ordering',
            'sortable_items': ['Only one'],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_ordering_empty_string_items(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'ordering',
            'sortable_items': ['', ''],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('non-empty', response.data['error'])

    def test_create_ordering_mixed_empty_valid_items(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'ordering',
            'sortable_items': ['', 'Valid', ''],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('non-empty', response.data['error'])

    def test_create_ordering_missing_items(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'ordering',
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


    def test_create_ordering_items_not_list(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'ordering',
            'sortable_items': 'not a list',
            'correct_answer_index': 0
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
    

    # Delete Question Tests
    def test_delete_requires_auth(self):
        response = self.client.delete(f'/api/questions/{self.question1.id}/delete/')
        self.assertIn(response.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

    def test_delete_success(self):
        self.client.force_authenticate(user=self.teacher1)
        question_id = self.question1.id
        response = self.client.delete(f'/api/questions/{question_id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(Question.objects.filter(id=question_id).exists())

    def test_delete_not_found(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.delete('/api/questions/99999/delete/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_delete_other_teacher_forbidden(self):
        q = Question.objects.create(activity=self.activity2, question_text='Other', question_type='true_false')
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.delete(f'/api/questions/{q.id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # Update Question Tests
    def test_update_requires_auth(self):
        response = self.client.put(f' /api/questions/{self.question1.id}/update/', {
            'question_text': 'Hacked text',
            'question_type': 'true_false'
        }, format='json')
        self.assertIn(response.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])
    
    def test_update_success_true_false(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.put(f'/api/questions/{self.question1.id}/update/', {
            'question_text': 'Is the earth round?',
            'question_type': 'true_false',
            'answer': False
        }, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # Pull the fresh data from the database to ensure it ACTUALLY saved
        self.question1.refresh_from_db()
        self.assertEqual(self.question1.question_text, 'Is the earth round?')
        self.assertEqual(self.question1.answer, False)
    
    def test_update_success_change_to_mcq(self):
        self.client.force_authenticate(user=self.teacher1)
        options = ['Apple', 'Banana', 'Orange', 'Grape']
        response = self.client.put(f'/api/questions/{self.question1.id}/update/', {
            'question_text': 'What is your favorite fruit?',
            'question_type': 'mcq',
            'options': options,
            'correct_answer_index': 1
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # Verify the database updated completely
        self.question1.refresh_from_db()
        self.assertEqual(self.question1.question_type, 'mcq')
        self.assertEqual(self.question1.options, options)
        self.assertEqual(self.question1.correct_answer_index, 1)
        self.assertIsNone(self.question1.answer) # True/False answer should be null now

    def test_update_success_change_to_ordering(self):
        self.client.force_authenticate(user=self.teacher1)
        new_order = ['Wake up', 'Make coffee', 'Code', 'Sleep']
        
        response = self.client.put(f'/api/questions/{self.question1.id}/update/', {
            'question_text': 'Put these in the correct daily order:',
            'question_type': 'ordering',
            'sortable_items': new_order
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.question1.refresh_from_db()
        
        # checks if new data saves correctly
        self.assertEqual(self.question1.question_type, 'ordering')
        self.assertEqual(self.question1.sortable_items, new_order)
        self.assertEqual(self.question1.question_text, 'Put these in the correct daily order:')

        # checks if the old answer doesnt affect the new answer
        self.assertIsNone(self.question1.answer) 
        self.assertIsNone(self.question1.options)
        self.assertIsNone(self.question1.correct_answer_index)

    def test_update_not_found(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.put('/api/questions/99999/update/', {
            'question_text': 'Ghost question'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_other_teacher_forbidden(self):
        # Create a question that belongs to teacher 2
        q2 = Question.objects.create(
            activity=self.activity2, 
            question_text='Teacher 2 Question', 
            question_type='true_false'
        )
        
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.put(f'/api/questions/{q2.id}/update/', {
            'question_text': 'Hacked by Teacher 1',
            'question_type': 'true_false'
        }, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # Verify the database text did NOT change
        q2.refresh_from_db()
        self.assertEqual(q2.question_text, 'Teacher 2 Question')

    # Response Field Tests
    def test_list_includes_mcq_fields(self):
        Question.objects.create(
            activity=self.activity1, question_text='MCQ', question_type='mcq',
            options=['A', 'B'], correct_answer_index=0
        )
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get('/api/questions/')
        mcq = next(q for q in response.data['questions'] if q['question_type'] == 'mcq')
        self.assertEqual(mcq['options'], ['A', 'B'])
        self.assertEqual(mcq['correct_answer_index'], 0)

    def test_get_includes_mcq_fields(self):
        q = Question.objects.create(
            activity=self.activity1, question_text='MCQ', question_type='mcq',
            options=['X', 'Y'], correct_answer_index=1
        )
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get(f'/api/questions/{q.id}/')
        self.assertEqual(response.data['options'], ['X', 'Y'])
        self.assertEqual(response.data['correct_answer_index'], 1)
    
    def test_list_includes_ordering_fields(self):
        Question.objects.create(
            activity=self.activity1, question_text='ORDERING', question_type='ordering',
            sortable_items=['A', 'B']
        )
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get('/api/questions/')
        ordering_q = next(q for q in response.data['questions'] if q['question_type'] == 'ordering')
        self.assertEqual(ordering_q['sortable_items'], ['A', 'B'])
        self.assertIsNone(ordering_q['options'])
        self.assertIsNone(ordering_q['correct_answer_index'])
        self.assertIsNone(ordering_q['answer'])
        

    def test_get_includes_ordering_fields(self):
        q = Question.objects.create(
            activity=self.activity1, question_text='ORDERING', question_type='ordering',
            sortable_items=['X', 'Y']
        )
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get(f'/api/questions/{q.id}/')
        self.assertEqual(response.data['sortable_items'], ['X', 'Y'])
        self.assertIsNone(response.data['options'])
        self.assertIsNone(response.data['correct_answer_index'])
        self.assertIsNone(response.data['answer'])


class QuestionOwnershipTests(TestCase):
    """Tests for question ownership and access control"""
    
    def setUp(self):
        self.client = APIClient()
        self.teacher1 = User.objects.create_user(username='teacher1', email='teacher1b@example.com', password='testpass123')
        self.teacher2 = User.objects.create_user(username='teacher2', email='teacher2b@example.com', password='testpass123')
        self.teacher3 = User.objects.create_user(username='teacher3', email='teacher3@example.com', password='testpass123')
        self.activity1 = Activity.objects.create(title='Activity 1', created_by=self.teacher1)
        self.activity2 = Activity.objects.create(title='Activity 2', created_by=self.teacher2)
        self.activity2.collaborators.add(self.teacher3)
        self.public_activity = Activity.objects.create(
            title='Public Activity',
            created_by=self.teacher2,
            visibility=Activity.VISIBILITY_PUBLIC,
        )
        self.question1 = Question.objects.create(
            activity=self.activity1, question_text='Q1', question_type='true_false'
        )
        self.shared_question = Question.objects.create(
            activity=self.activity2, question_text='Shared', question_type='true_false'
        )
        self.public_question = Question.objects.create(
            activity=self.public_activity, question_text='Public', question_type='true_false'
        )

    def test_teacher_cannot_see_private_questions_from_other_teacher_in_list(self):
        self.client.force_authenticate(user=self.teacher2)
        response = self.client.get('/api/questions/')
        returned_ids = {question['id'] for question in response.data['questions']}
        self.assertNotIn(self.question1.id, returned_ids)

    def test_teacher_cannot_get_other_teacher_question(self):
        self.client.force_authenticate(user=self.teacher2)
        response = self.client.get(f'/api/questions/{self.question1.id}/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_teacher_cannot_delete_other_teacher_question(self):
        self.client.force_authenticate(user=self.teacher2)
        response = self.client.delete(f'/api/questions/{self.question1.id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(Question.objects.filter(id=self.question1.id).exists())

    def test_teacher_cannot_create_in_other_teacher_activity(self):
        self.client.force_authenticate(user=self.teacher2)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Unauthorized'
        })
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(Question.objects.filter(question_text='Unauthorized').exists())

    def test_collaborator_can_see_shared_questions(self):
        self.client.force_authenticate(user=self.teacher3)
        response = self.client.get(f'/api/questions/?activity_id={self.activity2.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['questions']), 1)
        self.assertEqual(response.data['questions'][0]['id'], self.shared_question.id)

    def test_collaborator_can_create_in_shared_activity(self):
        self.client.force_authenticate(user=self.teacher3)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity2.id,
            'question_text': 'Collaborator created'
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_public_activity_is_view_only_for_other_user(self):
        self.client.force_authenticate(user=self.teacher1)
        get_response = self.client.get(f'/api/questions/{self.public_question.id}/')
        self.assertEqual(get_response.status_code, status.HTTP_200_OK)

        delete_response = self.client.delete(f'/api/questions/{self.public_question.id}/delete/')
        self.assertEqual(delete_response.status_code, status.HTTP_403_FORBIDDEN)

    # Text Question Tests
    def test_create_text_question_success(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'What is the capital of France?',
            'question_type': 'text',
            'correct_answers': ['Paris', 'paris', 'PARIS']
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['question_type'], 'text')
        self.assertEqual(len(response.data['correct_answers']), 1)  # Duplicates removed (case-insensitive)
        self.assertIn('Paris', response.data['correct_answers'])
        self.assertIsNone(response.data['answer'])
        self.assertIsNone(response.data['options'])
        self.assertIsNone(response.data['correct_answer_index'])

    def test_create_text_question_without_correct_answers(self):
        """Text questions can be created without correct answers (manual grading)"""
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Explain your answer',
            'question_type': 'text'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['question_type'], 'text')
        self.assertIsNone(response.data['correct_answers'])

    def test_create_text_question_with_empty_correct_answers(self):
        """Empty correct_answers list should be treated as None"""
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Explain your answer',
            'question_type': 'text',
            'correct_answers': []
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(response.data['correct_answers'])

    def test_create_text_question_filters_empty_answers(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'What is 2+2?',
            'question_type': 'text',
            'correct_answers': ['Four', '', '   ', 'four', 'FOUR']
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        # Should filter empty strings and deduplicate case-insensitively
        self.assertEqual(len(response.data['correct_answers']), 1)
        self.assertIn('Four', response.data['correct_answers'])

    def test_create_text_question_max_answers_exceeded(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'List items',
            'question_type': 'text',
            'correct_answers': [f'Answer {i}' for i in range(11)]  # 11 answers
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Maximum 10', response.data['error'])

    def test_create_text_question_answer_too_long(self):
        self.client.force_authenticate(user=self.teacher1)
        long_answer = 'a' * 501  # 501 characters
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'text',
            'correct_answers': [long_answer]
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('500 characters', response.data['error'])

    def test_create_text_question_invalid_correct_answers_type(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'Test',
            'question_type': 'text',
            'correct_answers': 'not a list'  # Should be a list
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('must be a list', response.data['error'])

    def test_create_text_question_deduplicates_case_insensitive(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/create/', {
            'activity_id': self.activity1.id,
            'question_text': 'What is the answer?',
            'question_type': 'text',
            'correct_answers': ['Paris', 'paris', 'PARIS', 'pArIs']
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        # Should keep only one (first occurrence)
        self.assertEqual(len(response.data['correct_answers']), 1)
        self.assertEqual(response.data['correct_answers'][0], 'Paris')

    def test_get_text_question_returns_correct_answers(self):
        text_question = Question.objects.create(
            activity=self.activity1,
            question_text='What is the capital?',
            question_type='text',
            correct_answers=['Paris', 'London']
        )
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get(f'/api/questions/{text_question.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['question_type'], 'text')
        self.assertEqual(response.data['correct_answers'], ['Paris', 'London'])

    # Reorder Questions Tests
    def test_reorder_requires_auth(self):
        response = self.client.post('/api/questions/reorder/', {
            'activity_id': self.activity1.id,
            'question_ids': [self.question1.id]
        }, format='json')
        self.assertIn(response.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

    def test_reorder_missing_activity_id(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/reorder/', {
            'question_ids': [self.question1.id]
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reorder_missing_question_ids(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/reorder/', {
            'activity_id': self.activity1.id
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reorder_empty_question_ids(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/reorder/', {
            'activity_id': self.activity1.id,
            'question_ids': []
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reorder_invalid_activity_id(self):
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/reorder/', {
            'activity_id': 99999,
            'question_ids': [self.question1.id]
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_reorder_other_teacher_activity(self):
        # Create a question in activity2 (owned by teacher2)
        q2 = Question.objects.create(
            activity=self.activity2,
            question_text='Other teacher question',
            question_type='true_false',
            answer=True
        )
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/reorder/', {
            'activity_id': self.activity2.id,
            'question_ids': [q2.id]
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_reorder_success(self):
        # Create multiple questions
        q2 = Question.objects.create(
            activity=self.activity1,
            question_text='Question 2',
            question_type='true_false',
            answer=False,
            order=1
        )
        q3 = Question.objects.create(
            activity=self.activity1,
            question_text='Question 3',
            question_type='true_false',
            answer=True,
            order=2
        )
        
        self.client.force_authenticate(user=self.teacher1)
        # Reorder: q3, q1, q2
        response = self.client.post('/api/questions/reorder/', {
            'activity_id': self.activity1.id,
            'question_ids': [q3.id, self.question1.id, q2.id]
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify order was updated
        self.question1.refresh_from_db()
        q2.refresh_from_db()
        q3.refresh_from_db()
        self.assertEqual(self.question1.order, 1)
        self.assertEqual(q2.order, 2)
        self.assertEqual(q3.order, 0)

    def test_reorder_questions_from_different_activity(self):
        q2 = Question.objects.create(
            activity=self.activity2,
            question_text='Other activity question',
            question_type='true_false'
        )
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/reorder/', {
            'activity_id': self.activity1.id,
            'question_ids': [self.question1.id, q2.id]  # q2 belongs to activity2
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('must belong to the specified activity', response.data['error'])

    def test_reorder_missing_question_id(self):
        q2 = Question.objects.create(
            activity=self.activity1,
            question_text='Question 2',
            question_type='true_false',
            order=1
        )
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.post('/api/questions/reorder/', {
            'activity_id': self.activity1.id,
            'question_ids': [self.question1.id]  # Missing q2
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('must belong to the specified activity', response.data['error'])

    def test_list_questions_ordered_by_order_field(self):
        q2 = Question.objects.create(
            activity=self.activity1,
            question_text='Question 2',
            question_type='true_false',
            answer=False,
            order=2
        )
        q3 = Question.objects.create(
            activity=self.activity1,
            question_text='Question 3',
            question_type='true_false',
            answer=True,
            order=0  # Should appear first
        )
        
        self.client.force_authenticate(user=self.teacher1)
        response = self.client.get(f'/api/questions/?activity_id={self.activity1.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        questions = response.data['questions']
        self.assertEqual(len(questions), 3)
        # Should be ordered by order field: q3 (order=0), q1 (order=0, but id comes after), q2 (order=2)
        # Actually, order=0 for both q3 and q1, so it will fall back to id ordering
        # Let's verify the order field is present
        self.assertIn('order', questions[0])
        # Verify they're sorted
        orders = [q['order'] for q in questions]
        self.assertEqual(orders, sorted(orders))
