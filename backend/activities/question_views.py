from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny

from .models import Activity, Question
from .permissions import accessible_activities_queryset, can_edit_activity, can_view_activity
from .question_payloads import (
    QuestionPayloadError,
    apply_question_update,
    prepare_create_question_fields,
)
from .serializer import QuestionSerializer


def _check_question_ownership(question, user):
    """Check if the user can edit the question's activity."""
    return can_edit_activity(user, question.activity)


class ListQuestionsView(APIView):
    """List all questions from activities owned by the logged-in teacher. Can filter by activity_id."""
    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]
    
    def get(self, request):
        # Filter by activity if activity_id is provided
        activity_id = request.query_params.get('activity_id')

        accessible_activity_ids = accessible_activities_queryset(request.user).values_list("id", flat=True)
        questions = Question.objects.filter(activity_id__in=accessible_activity_ids).select_related(
            "activity"
        )
        
        # Filter by specific activity if provided
        if activity_id:
            try:
                questions = questions.filter(activity_id=int(activity_id))
            except (ValueError, TypeError):
                return Response({"error": "Invalid activity_id"}, status=status.HTTP_400_BAD_REQUEST)
        
        # Order questions by order field, then by id for consistent ordering
        questions = questions.order_by('order', 'id')
        
        serializer = QuestionSerializer(questions, many=True)
        
        return Response({"questions": serializer.data}, status=status.HTTP_200_OK)


class GetQuestionView(APIView):
    """Get a single question by ID (only if owned by the teacher)."""
    permission_classes = [IsAuthenticated]
    
    def get(self, request, question_id):
        try:
            question = Question.objects.select_related("activity").get(id=question_id)
        except Question.DoesNotExist:
            return Response({"error": "Question not found"}, status=status.HTTP_404_NOT_FOUND)
        
        if not can_view_activity(request.user, question.activity):
            return Response(
                {"error": "You don't have permission to view this question"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        serializer = QuestionSerializer(question)
        return Response(serializer.data, status=status.HTTP_200_OK)


class CreateQuestionView(APIView):
    """Create a new question in an activity (activity must exist and belong to teacher)."""
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        try:
            question_fields = prepare_create_question_fields(request.data)
        except QuestionPayloadError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            activity = Activity.objects.get(id=question_fields["activity_id"])
        except Activity.DoesNotExist:
            return Response({"error": "Activity not found"}, status=status.HTTP_404_NOT_FOUND)
        
        if not can_edit_activity(request.user, activity):
            return Response(
                {"error": "You don't have permission to add questions to this activity"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Create question
        question = Question.objects.create(
            activity=activity,
            question_text=question_fields["question_text"],
            question_type=question_fields["question_type"],
            answer=question_fields["answer"],
            options=question_fields["options"],
            sortable_items=question_fields["sortable_items"],
            correct_answer_index=question_fields["correct_answer_index"],
            correct_answers=question_fields["correct_answers"],
            code_snippet=question_fields["code_snippet"],
            code_language=question_fields["code_language"],
            time_limit=question_fields["time_limit"],
        )
        
        return Response({
            "id": question.id,
            "activity_id": question.activity.id,
            "activity_title": question.activity.title,
            "question_text": question.question_text,
            "question_type": question.question_type,
            "answer": question.answer,
            "options": question.options,
            "sortable_items": question.sortable_items,
            "correct_answer_index": question.correct_answer_index,
            "correct_answers": question.correct_answers,
            "code_snippet": question.code_snippet,
            "code_language": question.code_language,
        }, status=status.HTTP_201_CREATED)


class UpdateQuestionView(APIView):
    """Update an existing question (only if owned by the teacher)."""
    permission_classes = [IsAuthenticated]
    
    def put(self, request, question_id):
        try:
            question = Question.objects.select_related("activity").get(id=question_id)
        except Question.DoesNotExist:
            return Response({"error": "Question not found"}, status=status.HTTP_404_NOT_FOUND)
        
        if not _check_question_ownership(question, request.user):
            return Response(
                {"error": "You don't have permission to edit this question"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        try:
            apply_question_update(question, request.data)
        except QuestionPayloadError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        
        question.save()
        
        serializer = QuestionSerializer(question)
        return Response(serializer.data, status=status.HTTP_200_OK)


class DeleteQuestionView(APIView):
    """Delete a question (only if owned by the teacher)."""
    permission_classes = [IsAuthenticated]
    
    def delete(self, request, question_id):
        try:
            question = Question.objects.select_related("activity").get(id=question_id)
        except Question.DoesNotExist:
            return Response({"error": "Question not found"}, status=status.HTTP_404_NOT_FOUND)
        
        if not _check_question_ownership(question, request.user):
            return Response(
                {"error": "You don't have permission to delete this question"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        question.delete()
        return Response({"status": "deleted"}, status=status.HTTP_200_OK)


class ReorderQuestionsView(APIView):
    """Reorder questions within an activity (bulk update order field)."""
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        """
        Reorder questions by providing a list of question IDs in the desired order.
        Request body: {
            "activity_id": <int>,
            "question_ids": [<id1>, <id2>, <id3>, ...]  # Ordered list of question IDs
        }
        """
        activity_id = request.data.get("activity_id")
        question_ids = request.data.get("question_ids")
        
        if not activity_id:
            return Response({"error": "activity_id is required"}, status=status.HTTP_400_BAD_REQUEST)
        
        if not question_ids or not isinstance(question_ids, list):
            return Response({"error": "question_ids must be a list"}, status=status.HTTP_400_BAD_REQUEST)
        
        if len(question_ids) == 0:
            return Response({"error": "question_ids cannot be empty"}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            activity = Activity.objects.get(id=activity_id)
        except Activity.DoesNotExist:
            return Response({"error": "Activity not found"}, status=status.HTTP_404_NOT_FOUND)
        
        if not can_edit_activity(request.user, activity):
            return Response(
                {"error": "You don't have permission to reorder questions in this activity"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Get all questions for this activity
        activity_questions = Question.objects.filter(activity_id=activity_id)
        activity_question_ids = set(activity_questions.values_list('id', flat=True))
        
        # Validate that all provided question IDs belong to this activity
        provided_ids = set(question_ids)
        if provided_ids != activity_question_ids:
            return Response(
                {"error": "All question IDs must belong to the specified activity"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Update order for each question based on its position in the list
        questions_to_update = []
        for order, question_id in enumerate(question_ids):
            try:
                question = Question.objects.get(id=question_id, activity_id=activity_id)
                question.order = order
                questions_to_update.append(question)
            except Question.DoesNotExist:
                return Response(
                    {"error": f"Question with id {question_id} not found in this activity"},
                    status=status.HTTP_404_NOT_FOUND
                )
        
        # Bulk update all questions
        Question.objects.bulk_update(questions_to_update, ['order'])
        
        return Response(
            {"message": "Questions reordered successfully", "question_ids": question_ids},
            status=status.HTTP_200_OK
        )

