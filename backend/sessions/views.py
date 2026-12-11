from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from activities.models import Question, Activity
from activities.permissions import can_host_activity
from .models import LiveSession, Participant
from responses.models import Response as PollResponse
from responses.services import _coerce_room_code, build_leaderboard_payload
from .helpers import generate_unique_guest_name, is_name_appropriate, serialize_question

# Create your views here.

class StartSessionView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        activity_id = request.data.get('activity_id')
        activity = None
        
        if activity_id:
            try:
                # Convert to int, handle invalid input
                if isinstance(activity_id, str) and activity_id.strip() == '':
                    activity_id = None
                else:
                    activity_id_int = int(activity_id)
                    activity = Activity.objects.get(id=activity_id_int)
                    if not can_host_activity(request.user, activity):
                        return Response(
                            {"error": "You can only start sessions with activities you can host"},
                            status=status.HTTP_403_FORBIDDEN
                        )
            except Activity.DoesNotExist:
                return Response(
                    {"error": "Activity not found. It may have been deleted."},
                    status=status.HTTP_404_NOT_FOUND
                )
            except (ValueError, TypeError):
                return Response(
                    {"error": "Invalid activity ID format"},
                    status=status.HTTP_400_BAD_REQUEST
                )
        
        try:
            session = LiveSession.objects.create(
                is_active=True,
                created_by=request.user,
                activity=activity,
            )
            return Response({
                "room_code": session.room_code,
                "activity_id": activity.id if activity else None,
                "message": "Session started"
            }, status=status.HTTP_201_CREATED)
        except Exception as e:
            # Log the actual error for debugging - this will help identify the issue
            import traceback
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Error creating session: {str(e)}")
            logger.error(traceback.format_exc())
            return Response(
                {"error": f"Failed to create session: {str(e)}. Please check that migrations have been run."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class JoinSessionView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        code = request.data.get('room_code', '').upper()
        nickname = (request.data.get('nickname') or '').strip()
        
        try:
            # Check if the session exists and is active
            session = LiveSession.objects.get(room_code=code, is_active=True)

            if nickname and not is_name_appropriate(nickname):
                return Response(
                    {"error": "Please choose an appropriate nickname."},
                    status=status.HTTP_400_BAD_REQUEST
                )
            if not nickname:
                nickname = generate_unique_guest_name(session)
                if not nickname:
                    return Response(
                        {"error": "Could not generate a unique nickname. Please try again."},
                        status=status.HTTP_400_BAD_REQUEST
                    )
            
            # Search the database for any participant already in this session with this name
            if Participant.objects.filter(session=session, nickname=nickname).exists():
                return Response(
                    {"error": f"The nickname '{nickname}' is already taken in this room."}, 
                    status=status.HTTP_400_BAD_REQUEST
                )

            # If the name is unique, create the participant
            participant = Participant.objects.create(session=session, nickname=nickname)
            
            return Response({
                "participant_id": str(participant.id),
                "room_code": session.room_code,
                "message": "Joined successfully"
            }, status=status.HTTP_200_OK)
            
        except LiveSession.DoesNotExist:
            return Response({"error": "Invalid or inactive room code"}, status=status.HTTP_404_NOT_FOUND)


class SessionParticipantsView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        code = request.query_params.get('room_code', '').upper()
        participant_id = request.query_params.get("participant_id")
        if not code:
            return Response({"error": "room_code is required"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            session = LiveSession.objects.select_related("current_question", "created_by", "activity").get(
                room_code=code,
                is_active=True,
            )
        except LiveSession.DoesNotExist:
            return Response({"error": "Invalid or inactive room code"}, status=status.HTTP_404_NOT_FOUND)
            
        people = []
        if session.created_by:
            people.append({
                "id": str(session.created_by_id),
                "name": session.created_by.get_username(),
                "role": "teacher",
            })
            
        participants = session.participants.order_by("joined_at")
        for participant in participants:
            people.append({
                "id": str(participant.id),
                "name": participant.nickname,
                "role": "participant",
            })

        has_submitted_current_question = False
        if participant_id and session.current_question_id:
            has_submitted_current_question = PollResponse.objects.filter(
                participant_id=participant_id,
                participant__session=session,
                question_id=session.current_question_id,
            ).exists()
            
        return Response({
            "room_code": session.room_code,
            "participants": people,
            "total_count": len(people),
            "activity_id": session.activity.id if session.activity else None,
            "current_question": serialize_question(session.current_question),
            "has_submitted_current_question": has_submitted_current_question,
        }, status=status.HTTP_200_OK)


class StartQuestionView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        room_code = request.data.get("room_code", "").upper()
        question_id = request.data.get("question_id")

        if not room_code:
            return Response({"error": "room_code is required"}, status=status.HTTP_400_BAD_REQUEST)
        if question_id is None:
            return Response({"error": "question_id is required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            session = LiveSession.objects.get(room_code=room_code, is_active=True)
        except LiveSession.DoesNotExist:
            return Response({"error": "Invalid or inactive room code"}, status=status.HTTP_404_NOT_FOUND)

        if session.created_by != request.user:
            return Response(
                {"error": "You do not have permission to control this session"},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            question = Question.objects.select_related("activity").get(id=int(question_id))
        except (Question.DoesNotExist, ValueError, TypeError):
            return Response({"error": "Question not found"}, status=status.HTTP_404_NOT_FOUND)

        if not can_host_activity(request.user, question.activity):
            return Response(
                {"error": "You can only start questions from activities you can host"},
                status=status.HTTP_403_FORBIDDEN,
            )

        session.current_question = question
        session.save(update_fields=["current_question"])

        payload = serialize_question(question)

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"session_{room_code}",
            {
                "type": "broadcast_question",
                "question": payload,
            },
        )

        return Response(
            {
                "message": "Question started",
                "room_code": room_code,
                "question": payload,
            },
            status=status.HTTP_200_OK,
        )


class ToggleStatisticsView(APIView):
    """View to toggle statistics visibility for students"""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        room_code = request.data.get("room_code", "").upper()
        show = request.data.get("show")
        if show is None:
            show = request.data.get("show_statistics", False)
        
        if isinstance(show, str):
            show = show.lower() in ('true', '1', 'yes')
        else:
            show = bool(show)

        if not room_code:
            return Response({"error": "room_code is required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            session = LiveSession.objects.get(room_code=room_code, is_active=True)
        except LiveSession.DoesNotExist:
            return Response({"error": "Invalid or inactive room code"}, status=status.HTTP_404_NOT_FOUND)

        if session.created_by != request.user:
            return Response(
                {"error": "You do not have permission to control this session"},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Broadcast statistics visibility to all clients
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"session_{room_code}",
            {
                "type": "broadcast_statistics_visibility",
                "show": show,
            },
        )

        return Response(
            {
                "message": "Statistics visibility updated",
                "room_code": room_code,
                "show": bool(show),
            },
            status=status.HTTP_200_OK,
        )


class EndSessionView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        room_code = request.data.get("room_code", "").upper()

        if not room_code:
            return Response({"error": "room_code is required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            session = LiveSession.objects.get(room_code=room_code, is_active=True)
        except LiveSession.DoesNotExist:
            return Response({"error": "Invalid or inactive room code"}, status=status.HTTP_404_NOT_FOUND)

        if session.created_by != request.user:
            return Response(
                {"error": "You do not have permission to end this session"},
                status=status.HTTP_403_FORBIDDEN,
            )

        session.is_active = False
        session.current_question = None
        session.save(update_fields=["is_active", "current_question"])

        return Response(
            {"message": "Session ended", "room_code": room_code},
            status=status.HTTP_200_OK,
        )


class BroadcastLeaderboardView(APIView):
    """
    Teacher-only endpoint to broadcast a leaderboard screen to all websocket clients.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        room_code = _coerce_room_code(request.data.get("room_code"))
        question_id = request.data.get("question_id")

        if not room_code or question_id is None:
            return Response({"error": "room_code and question_id are required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            session = LiveSession.objects.get(room_code=room_code, is_active=True)
        except LiveSession.DoesNotExist:
            return Response({"error": "Invalid or inactive room code"}, status=status.HTTP_404_NOT_FOUND)

        if session.created_by != request.user:
            return Response(
                {"error": "You do not have permission to control this session"},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            question = Question.objects.select_related("activity").get(id=int(question_id))
        except (Question.DoesNotExist, ValueError, TypeError):
            return Response({"error": "Question not found"}, status=status.HTTP_404_NOT_FOUND)

        participants = list(Participant.objects.filter(session=session).order_by("joined_at"))
        leaderboard_data = build_leaderboard_payload(session, question, participants)

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"session_{room_code}",
            {
                "type": "broadcast_leaderboard",
                "leaderboard": leaderboard_data,
            },
        )

        return Response({"message": "Leaderboard broadcast", "room_code": room_code, "leaderboard": leaderboard_data}, status=status.HTTP_200_OK)