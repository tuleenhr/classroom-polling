from django.contrib.auth import get_user_model
from django.http import JsonResponse
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Activity, Category, Question
from .permissions import (
    accessible_activities_queryset,
    can_edit_activity,
    can_manage_activity_sharing,
    can_view_activity,
)
from .serializer import ActivitySerializer, CategorySerializer, QuestionSerializer


def activities_placeholder(request):
    return JsonResponse({"message": "Activities endpoint placeholder"})


def questions_placeholder(request):
    return JsonResponse({"message": "Questions endpoint placeholder"})


def _build_copied_activity_title(user, source_title):
    base_title = f"{source_title} (Copy)"
    candidate = base_title
    suffix = 2

    while Activity.objects.filter(created_by=user, title=candidate).exists():
        candidate = f"{base_title} {suffix}"
        suffix += 1

    return candidate

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_activity(request):
    title = (request.data.get("title") or "Untitled activity").strip() or "Untitled activity"
    category = None
    category_id = request.data.get("category")

    if category_id not in (None, ""):
        category = Category.objects.filter(id=category_id, created_by=request.user).first()
        if category is None:
            return Response(
                {"error": "Category not found"},
                status=status.HTTP_400_BAD_REQUEST,
            )

    activity = Activity.objects.create(title=title, created_by=request.user, category=category)
    return Response(ActivitySerializer(activity, context={"request": request}).data, status=status.HTTP_201_CREATED)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def activity(request, activityId):
    try:
        selected_activity = (
            Activity.objects.select_related("created_by", "category")
            .prefetch_related("collaborators")
            .get(id=activityId)
        )
    except Activity.DoesNotExist:
        return Response({"error": "Activity not found"}, status=status.HTTP_404_NOT_FOUND)

    if not can_view_activity(request.user, selected_activity):
        return Response(
            {"error": "You don't have permission to view this activity"},
            status=status.HTTP_403_FORBIDDEN,
        )

    questions = Question.objects.filter(activity_id=activityId).order_by("order", "id")
    serialized_questions = QuestionSerializer(questions, many=True)
    serialized_activity = ActivitySerializer(selected_activity, context={"request": request})
    return Response({"activity": serialized_activity.data, "questions": serialized_questions.data})

# Question creation is handled by question_views.CreateQuestionView
# This endpoint removed - using the full question CRUD from question_views instead

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_activities(request):
    public_title_query = str(request.query_params.get("public_title", "")).strip()
    public_owner_query = str(request.query_params.get("public_owner", "")).strip()
    public_search_active = bool(public_title_query or public_owner_query)

    accessible_activities = accessible_activities_queryset(request.user).order_by("title", "id")
    serializer_context = {"request": request}

    owned_activities = accessible_activities.filter(created_by=request.user)
    shared_activities = accessible_activities.filter(collaborators=request.user).exclude(created_by=request.user)

    hostable_activities = (owned_activities | shared_activities).distinct().order_by("title", "id")

    if public_search_active:
        public_activities = (
            accessible_activities.filter(visibility=Activity.VISIBILITY_PUBLIC)
            .exclude(created_by=request.user)
            .exclude(collaborators=request.user)
        )

        if public_title_query:
            public_activities = public_activities.filter(title__icontains=public_title_query)

        if public_owner_query:
            public_activities = public_activities.filter(created_by__username__icontains=public_owner_query)
    else:
        public_activities = Activity.objects.none()

    hostable_activities = (owned_activities | shared_activities | public_activities).distinct().order_by("title", "id")

    return Response(
        {
            "activities": ActivitySerializer(hostable_activities, many=True, context=serializer_context).data,
            "owned_activities": ActivitySerializer(owned_activities, many=True, context=serializer_context).data,
            "shared_activities": ActivitySerializer(shared_activities, many=True, context=serializer_context).data,
            "public_activities": ActivitySerializer(public_activities, many=True, context=serializer_context).data,
        }
    )


@api_view(["PUT"])
@permission_classes([IsAuthenticated])
def update_activity(request, activityId):
    try:
        selected_activity = (
            Activity.objects.select_related("created_by", "category")
            .prefetch_related("collaborators")
            .get(id=activityId)
        )
    except Activity.DoesNotExist:
        return Response({"error": "Activity not found"}, status=status.HTTP_404_NOT_FOUND)

    if not can_edit_activity(request.user, selected_activity):
        return Response(
            {"error": "You don't have permission to update this activity"},
            status=status.HTTP_403_FORBIDDEN,
        )

    owner_only_fields = {"title", "visibility", "collaborator_usernames", "category"}
    if owner_only_fields.intersection(request.data.keys()) and not can_manage_activity_sharing(request.user, selected_activity):
        return Response(
            {"error": "Only the activity owner can update sharing, title, or category settings"},
            status=status.HTTP_403_FORBIDDEN,
        )

    title = request.data.get("title")
    if title is not None:
        title = str(title).strip()
        if not title:
            return Response({"error": "Title cannot be empty"}, status=status.HTTP_400_BAD_REQUEST)
        if len(title) > 255:
            return Response({"error": "Title too long"}, status=status.HTTP_400_BAD_REQUEST)
        selected_activity.title = title

    if "visibility" in request.data or "collaborator_usernames" in request.data:
        visibility = request.data.get("visibility", selected_activity.visibility)
        if visibility not in dict(Activity.VISIBILITY_CHOICES):
            return Response({"error": "Invalid visibility"}, status=status.HTTP_400_BAD_REQUEST)
        selected_activity.visibility = visibility

        if "collaborator_usernames" in request.data:
            usernames = request.data.get("collaborator_usernames") or []
            if not isinstance(usernames, list):
                return Response({"error": "collaborator_usernames must be a list"}, status=status.HTTP_400_BAD_REQUEST)

            cleaned_usernames = sorted({str(username).strip() for username in usernames if str(username).strip()})
            user_model = get_user_model()
            collaborators = list(user_model.objects.filter(username__in=cleaned_usernames))
            found_usernames = {user.username for user in collaborators}
            missing = [username for username in cleaned_usernames if username not in found_usernames]
            if missing:
                return Response(
                    {"error": f"Unknown usernames: {', '.join(missing)}"},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            collaborators = [user for user in collaborators if user.id != selected_activity.created_by_id]
            selected_activity.collaborators.set(collaborators)

    if "category" in request.data:
        category_value = request.data.get("category")
        if category_value in (None, ""):
            selected_activity.category = None
        else:
            if isinstance(category_value, int) or (isinstance(category_value, str) and category_value.isdigit()):
                category = Category.objects.filter(id=int(category_value), created_by=request.user).first()
                if category is None:
                    return Response({"error": "Category not found"}, status=status.HTTP_400_BAD_REQUEST)
            else:
                category_name = str(category_value).strip()
                if not category_name:
                    return Response({"error": "Category name cannot be empty"}, status=status.HTTP_400_BAD_REQUEST)
                if len(category_name) > 50:
                    return Response({"error": "Category name too long"}, status=status.HTTP_400_BAD_REQUEST)
                category, _ = Category.objects.get_or_create(name=category_name, created_by=request.user)
            selected_activity.category = category

    selected_activity.save()
    selected_activity.refresh_from_db()
    return Response(ActivitySerializer(selected_activity, context={"request": request}).data, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def copy_activity(request, activityId):
    try:
        source_activity = Activity.objects.prefetch_related("questions").get(id=activityId)
    except Activity.DoesNotExist:
        return Response({"error": "Activity not found"}, status=status.HTTP_404_NOT_FOUND)

    if not can_view_activity(request.user, source_activity):
        return Response(
            {"error": "You don't have permission to copy this activity"},
            status=status.HTTP_403_FORBIDDEN,
        )

    copied_activity = Activity.objects.create(
        title=_build_copied_activity_title(request.user, source_activity.title),
        created_by=request.user,
        visibility=Activity.VISIBILITY_PRIVATE,
    )

    source_questions = Question.objects.filter(activity=source_activity).order_by("order", "id")
    copied_questions = [
        Question(
            activity=copied_activity,
            question_text=question.question_text,
            question_type=question.question_type,
            answer=question.answer,
            options=question.options,
            sortable_items=question.sortable_items,
            correct_answer_index=question.correct_answer_index,
            correct_answers=question.correct_answers,
            code_snippet=question.code_snippet,
            code_language=question.code_language,
            order=question.order,
        )
        for question in source_questions
    ]

    if copied_questions:
        Question.objects.bulk_create(copied_questions)

    return Response(
        ActivitySerializer(copied_activity, context={"request": request}).data,
        status=status.HTTP_201_CREATED,
    )

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_categorised_activities(request, categoryId):
    activities = Activity.objects.filter(created_by=request.user).filter(category=categoryId)
    serializedData = ActivitySerializer(activities, many=True, context={"request": request})
    return Response({"activities": serializedData.data})

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_uncategorised_activities(request):
    activities = Activity.objects.filter(created_by=request.user).filter(category=None)
    serializedData = ActivitySerializer(activities, many=True, context={"request": request})
    return Response({"activities": serializedData.data})

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def category(request, categoryId):
    try:
        category = Category.objects.get(id=categoryId)
    except Category.DoesNotExist:
        return Response({"error": "Category not found"}, status=status.HTTP_404_NOT_FOUND)

    if category.created_by_id != request.user.id:
        return Response(
            {"error": "You don't have permission to view this category"},
            status=status.HTTP_403_FORBIDDEN,
        )

    return Response({"name": category.name})

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_categories(request):
    categories = Category.objects.filter(created_by=request.user).order_by("name")
    serializedData = CategorySerializer(categories, many=True)
    return Response(serializedData.data)

@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_activity(request, activityId):
    try:
        activity = Activity.objects.get(id=activityId)
    except Activity.DoesNotExist:
        return Response({"error": "Activity not found"}, status=status.HTTP_404_NOT_FOUND)
    except (ValueError, TypeError):
        return Response({"error": "Invalid activity ID"}, status=status.HTTP_400_BAD_REQUEST)
    
    if activity.created_by != request.user:
        return Response(
            {"error": "You don't have permission to delete this activity"},
            status=status.HTTP_403_FORBIDDEN
        )
        
    try:
        activity.delete()
    except Exception as e:
        import traceback
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f"Error deleting activity: {str(e)}")
        logger.error(traceback.format_exc())
        return Response(
            {"error": f"Failed to delete activity: {str(e)}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
        
    return Response({"status": "deleted"}, status=status.HTTP_200_OK)

@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_category(request, categoryId):
    try:
        category = Category.objects.get(id=categoryId)
    except Category.DoesNotExist:
        return Response({"error": "Category not found"}, status=status.HTTP_404_NOT_FOUND)

    if category.created_by_id != request.user.id:
        return Response(
            {"error": "You don't have permission to delete this category"},
            status=status.HTTP_403_FORBIDDEN,
        )

    category.delete()

    return Response({"message": "Category deleted"}, status=status.HTTP_200_OK)