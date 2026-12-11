import csv
import logging
from django.http import HttpResponse
from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.decorators import api_view, permission_classes

from activities.models import Question
from sessions.models import LiveSession, Participant
from .models import Response as PollResponse
from .services import (
    _coerce_room_code,
    build_export_results,
    build_leaderboard_payload,
    build_statistics_payload,
    build_student_summary_data,
    calculate_score_payload,
    determine_response_correctness,
    get_answered_count,
)

logger = logging.getLogger(__name__)

class SubmitResponseView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        room_code = _coerce_room_code(request.data.get("room_code"))
        participant_id = request.data.get("participant_id")
        question_id = request.data.get("question_id")
        answer = request.data.get("answer")

        missing_fields = []
        if not room_code:
            missing_fields.append("room_code")
        if not participant_id:
            missing_fields.append("participant_id")
        if question_id is None:
            missing_fields.append("question_id")
        if answer is None or str(answer).strip() == "" or answer == []:
            missing_fields.append("answer")

        if missing_fields:
            return Response(
                {"error": f"Missing required fields: {', '.join(missing_fields)}"}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            session = LiveSession.objects.get(room_code=room_code, is_active=True)
            participant = Participant.objects.get(id=participant_id, session=session)
            question = Question.objects.get(id=int(question_id))
            
            user_answer_str = str(answer).strip()
            is_correct = determine_response_correctness(question, answer)

            PollResponse.objects.update_or_create(
                participant=participant,
                question=question,
                defaults={
                    'value': f"{participant.nickname}:{user_answer_str}",
                    'is_correct': is_correct
                }
            )

            return Response({
                "message": "Response submitted",
                "is_correct": is_correct
            }, status=status.HTTP_201_CREATED)

        except (LiveSession.DoesNotExist, Participant.DoesNotExist, Question.DoesNotExist, ValueError):
            return Response({"error": "Invalid session or question data"}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            logger.error(f"Submission error: {str(e)}")
            return Response({"error": "Failed to save response"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ResponseCountView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        question_id = request.query_params.get("question_id")
        room_code = _coerce_room_code(request.query_params.get("room_code"))

        if not all([question_id, room_code]):
            return Response({"error": "question_id and room_code required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            question_id_int = int(question_id)
            question = Question.objects.get(id=question_id_int)
        except (Question.DoesNotExist, TypeError, ValueError):
            return Response({"error": "Question not found"}, status=status.HTTP_404_NOT_FOUND)

        try:
            session = LiveSession.objects.get(room_code=room_code, is_active=True)
        except LiveSession.DoesNotExist:
            return Response({"error": "Invalid or inactive room code"}, status=status.HTTP_404_NOT_FOUND)

        if session.created_by != request.user:
            return Response(
                {"error": "You do not have permission to view this session's responses"},
                status=status.HTTP_403_FORBIDDEN,
            )

        total_participants = Participant.objects.filter(session=session).count()
        answered_count = get_answered_count(session, question)

        return Response({
            "question_id": question_id_int,
            "answered_count": answered_count,
            "total_participants": total_participants
        }, status=status.HTTP_200_OK)


class ResponseStatisticsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        question_id = request.query_params.get("question_id")
        room_code = _coerce_room_code(request.query_params.get("room_code"))

        if not question_id:
            return Response({"error": "question_id is required"}, status=status.HTTP_400_BAD_REQUEST)
        if not room_code:
            return Response({"error": "room_code is required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            question_id_int = int(question_id)
            question = Question.objects.get(id=question_id_int)
        except (Question.DoesNotExist, TypeError, ValueError):
            return Response({"error": "Question not found"}, status=status.HTTP_404_NOT_FOUND)

        try:
            session = LiveSession.objects.get(room_code=room_code, is_active=True)
        except LiveSession.DoesNotExist:
            return Response({"error": "Invalid or inactive room code"}, status=status.HTTP_404_NOT_FOUND)

        responses = PollResponse.objects.filter(
            question=question,
            participant__session=session,
            created_at__gte=session.created_at
        ).select_related('participant')
        return Response(build_statistics_payload(question, responses), status=status.HTTP_200_OK)


class CalculateScoreView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        room_code = _coerce_room_code(request.data.get("room_code"))
        participant_id = request.data.get("participant_id")

        if not room_code or not participant_id:
            return Response({"error": "room_code and participant_id are required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            session = LiveSession.objects.get(room_code=room_code, is_active=True)
            participant = Participant.objects.get(id=participant_id, session=session)
            
            if not session.activity:
                return Response({"error": "No activity found"}, status=status.HTTP_400_BAD_REQUEST)
            return Response(calculate_score_payload(session, participant), status=status.HTTP_200_OK)

        except (LiveSession.DoesNotExist, Participant.DoesNotExist):
            return Response({"error": "Invalid participant or session"}, status=status.HTTP_404_NOT_FOUND)
        
    
class LeaderboardView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        room_code = _coerce_room_code(request.query_params.get("room_code"))
        question_id = request.query_params.get("question_id")

        if not room_code or question_id is None:
            return Response({"error": "room_code and question_id are required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            session = LiveSession.objects.get(room_code=room_code, is_active=True)
        except LiveSession.DoesNotExist:
            return Response({"error": "Invalid or inactive room code"}, status=status.HTTP_404_NOT_FOUND)

        try:
            question = Question.objects.select_related("activity").get(id=int(question_id))
        except (Question.DoesNotExist, ValueError, TypeError):
            return Response({"error": "Question not found"}, status=status.HTTP_404_NOT_FOUND)

        return Response(build_leaderboard_payload(session, question), status=status.HTTP_200_OK)

class StudentSessionSummaryView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        participant_id = request.query_params.get("participant_id")
        room_code = _coerce_room_code(request.query_params.get("room_code"))

        if not participant_id or not room_code:
            return Response({"error": "Missing participant_id or room_code"}, status=400)

        responses = PollResponse.objects.filter(
            participant_id=participant_id,
            participant__session__room_code=room_code
        ).select_related('question').order_by('question__order')

        return Response({
            "participant": participant_id,
            "answers": build_student_summary_data(responses)
        }, status=200)
        
    
class ParticipantSessionsListView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        participant_ids = request.data.get("participant_ids", [])
        if not participant_ids:
            return Response({"sessions": []})
        
        participants = Participant.objects.filter(id__in=participant_ids).select_related('session')
        
        sessions_data = []
        for p in participants:
            sessions_data.append({
                "room_code": p.session.room_code,
                "participant_id": str(p.id),
                "date": p.joined_at.strftime("%Y-%m-%d %H:%M")
            })
            
        return Response({"sessions": sessions_data}, status=200)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def export_leaderboard_csv(request, room_code):
    try:
        session = LiveSession.objects.select_related('activity').get(
            room_code=room_code, created_by=request.user
        )
    except LiveSession.DoesNotExist:
        return HttpResponse("Session not found", status=404)

    participants = list(Participant.objects.filter(session=session))
    sorted_results = build_export_results(session, participants)

    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = f'attachment; filename="Results_{room_code}.csv"'
    
    writer = csv.writer(response)
    writer.writerow(['🏆 FINAL SESSION REPORT'])
    writer.writerow(['Activity', session.activity.title if session.activity else 'N/A'])
    writer.writerow(['Room Code', room_code])
    writer.writerow(['Exported On', timezone.now().strftime('%Y-%m-%d %H:%M')])
    writer.writerow([])
    
    writer.writerow(['Rank', 'Participant Nickname', 'Final Score'])
    for i, res in enumerate(sorted_results, 1):
        writer.writerow([i, res['name'], res['score']])
    
    return response