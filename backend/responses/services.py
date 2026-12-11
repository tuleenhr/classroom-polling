import json
from collections import Counter

from activities.models import Question
from sessions.models import Participant

from .models import Response as PollResponse

_BASE_POINTS_CORRECT = 100
_TOP_TEN_MULTIPLIERS = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]


def _coerce_room_code(raw):
    return (raw or "").upper()


def extract_response_value(response):
    raw_answer = response.value
    if response.participant and raw_answer.startswith(f"{response.participant.nickname}:"):
        return raw_answer[len(f"{response.participant.nickname}:"):]
    return raw_answer


def determine_response_correctness(question, answer):
    user_answer_str = str(answer).strip()

    if question.question_type == "true_false":
        user_bool = user_answer_str.lower() in ("true", "1", "yes")
        return question.answer == user_bool

    if question.question_type == "mcq":
        try:
            return int(question.correct_answer_index) == int(user_answer_str)
        except (ValueError, TypeError):
            return False

    if question.question_type == "text":
        if not question.correct_answers:
            return False
        return any(
            str(valid_answer).strip().lower() == user_answer_str.lower()
            for valid_answer in question.correct_answers
        )

    if question.question_type == "ordering":
        try:
            user_order = json.loads(user_answer_str) if isinstance(answer, str) else answer
            return user_order == question.sortable_items
        except (json.JSONDecodeError, TypeError):
            return False

    return False


def _compute_points_for_question(*, session, question, participants):
    responses = (
        PollResponse.objects.filter(
            question=question,
            participant__session=session,
            created_at__gte=session.created_at,
        )
        .select_related("participant")
        .order_by("created_at")
    )

    seen = set()
    ordered = []
    response_by_participant_id = {}
    for response in responses:
        if not response.participant_id or response.participant_id in seen:
            continue
        seen.add(response.participant_id)
        response_by_participant_id[response.participant_id] = response
        ordered.append(response)

    correct_ordered = [response for response in ordered if response.is_correct]

    points_by_participant_id = {}
    meta_by_participant_id = {}

    for index, response in enumerate(correct_ordered):
        multiplier = _TOP_TEN_MULTIPLIERS[index] if index < len(_TOP_TEN_MULTIPLIERS) else 1
        points_by_participant_id[response.participant_id] = _BASE_POINTS_CORRECT * multiplier
        meta_by_participant_id[response.participant_id] = {
            "is_correct": True,
            "rank": index + 1,
            "multiplier": multiplier,
        }

    for participant in participants:
        if participant.id in points_by_participant_id:
            continue
        response = response_by_participant_id.get(participant.id)
        meta_by_participant_id[participant.id] = {
            "is_correct": bool(response.is_correct) if response else False,
            "rank": None,
            "multiplier": 0,
        }
        points_by_participant_id[participant.id] = 0

    return points_by_participant_id, meta_by_participant_id


def get_answered_count(session, question):
    responses = PollResponse.objects.filter(
        question=question,
        participant__session=session,
        created_at__gte=session.created_at,
    ).select_related("participant")

    answered_participants = {
        response.participant.id
        for response in responses
        if response.participant
    }
    return len(answered_participants)


def build_statistics_payload(question, responses):
    answers = []
    seen_participants = set()
    for response in responses:
        if response.participant and response.participant.id not in seen_participants:
            answers.append(extract_response_value(response))
            seen_participants.add(response.participant.id)

    statistics = {
        "question_id": question.id,
        "question_type": question.question_type,
        "total_responses": len(answers),
        "distribution": {},
    }

    if question.question_type == "true_false":
        true_count = sum(1 for answer in answers if str(answer).lower().strip() in ("true", "1", "yes"))
        false_count = sum(1 for answer in answers if str(answer).lower().strip() in ("false", "0", "no"))
        statistics["distribution"] = {
            "True": true_count,
            "False": false_count,
        }
        return statistics

    if question.question_type == "mcq":
        option_counts = {}
        if question.options:
            for index, option in enumerate(question.options):
                option_counts[str(index)] = {
                    "option_text": option,
                    "count": 0,
                }

        for answer in answers:
            try:
                option_index = int(answer)
                if str(option_index) in option_counts:
                    option_counts[str(option_index)]["count"] += 1
            except (ValueError, TypeError):
                pass

        statistics["distribution"] = option_counts
        return statistics

    if question.question_type == "text":
        statistics["distribution"] = dict(Counter(answers))
        return statistics

    ordering_counts = {}
    for answer in answers:
        try:
            order_list = json.loads(answer)
            if isinstance(order_list, list):
                order_key = json.dumps(order_list)
                if order_key not in ordering_counts:
                    ordering_counts[order_key] = {
                        "order": order_list,
                        "count": 0,
                    }
                ordering_counts[order_key]["count"] += 1
        except (json.JSONDecodeError, TypeError, ValueError):
            pass

    statistics["distribution"] = list(ordering_counts.values()) if ordering_counts else []
    return statistics


def calculate_score_payload(session, participant):
    questions = Question.objects.filter(activity=session.activity)
    responses = PollResponse.objects.filter(
        participant=participant,
        question__in=questions,
    )

    correct_count = responses.filter(is_correct=True).count()
    answered_questions = {response.question_id: response for response in responses}
    all_participants = list(Participant.objects.filter(session=session).order_by("joined_at"))

    question_results = []
    total_points = 0

    for question in questions.order_by("order", "id"):
        points_by_pid, meta_by_pid = _compute_points_for_question(
            session=session,
            question=question,
            participants=all_participants,
        )
        earned_points = points_by_pid.get(participant.id, 0)
        total_points += earned_points

        if question.id in answered_questions:
            response = answered_questions[question.id]
            question_results.append({
                "question_id": question.id,
                "question_text": question.question_text,
                "answered": True,
                "correct": response.is_correct,
                "points": earned_points,
                "multiplier": meta_by_pid.get(participant.id, {}).get("multiplier", 0),
            })
        else:
            question_results.append({
                "question_id": question.id,
                "question_text": question.question_text,
                "answered": False,
                "correct": False,
                "points": 0,
                "multiplier": 0,
            })

    total_questions = questions.count()
    return {
        "total_questions": total_questions,
        "correct_answers": correct_count,
        "score": total_points,
        "points": total_points,
        "percentage": round((correct_count / total_questions * 100), 1) if total_questions > 0 else 0,
        "question_results": question_results,
    }


def _build_overall_points(session, participants):
    overall_points = {participant.id: 0 for participant in participants}
    if not session.activity_id:
        return overall_points

    all_questions = list(Question.objects.filter(activity=session.activity).order_by("order", "id"))
    for question in all_questions:
        points, _ = _compute_points_for_question(session=session, question=question, participants=participants)
        for participant_id, value in points.items():
            overall_points[participant_id] = overall_points.get(participant_id, 0) + value

    return overall_points


def build_leaderboard_payload(session, question, participants=None):
    participants = participants or list(Participant.objects.filter(session=session).order_by("joined_at"))

    question_points, question_meta = _compute_points_for_question(
        session=session,
        question=question,
        participants=participants,
    )

    question_rows = []
    for participant in participants:
        meta = question_meta.get(participant.id, {})
        question_rows.append({
            "participant_id": str(participant.id),
            "name": participant.nickname,
            "points": question_points.get(participant.id, 0),
            "is_correct": meta.get("is_correct", False),
            "rank": meta.get("rank"),
            "multiplier": meta.get("multiplier", 0),
        })
    question_rows.sort(key=lambda row: (-row["points"], row["rank"] or 10**9, row["name"]))

    overall_points = _build_overall_points(session, participants)
    overall_rows = [
        {
            "participant_id": str(participant.id),
            "name": participant.nickname,
            "points": overall_points.get(participant.id, 0),
        }
        for participant in participants
    ]
    overall_rows.sort(key=lambda row: (-row["points"], row["name"]))

    return {
        "room_code": session.room_code,
        "question_id": question.id,
        "question_text": question.question_text,
        "question_leaderboard": question_rows[:10],
        "overall_leaderboard": overall_rows[:10],
    }


def build_student_summary_data(responses):
    summary_data = []
    for answer in responses:
        question = answer.question
        correct_value = "N/A"

        if question.question_type == "true_false":
            correct_value = "True" if question.answer else "False"
        elif question.question_type == "mcq":
            if question.options and question.correct_answer_index is not None:
                try:
                    correct_value = question.options[int(question.correct_answer_index)]
                except Exception:
                    correct_value = "Index Error"
        elif question.question_type == "text":
            correct_value = ", ".join(question.correct_answers) if question.correct_answers else "N/A"
        elif question.question_type == "ordering":
            correct_value = " -> ".join(map(str, question.sortable_items)) if question.sortable_items else "N/A"

        summary_data.append({
            "question": question.question_text,
            "your_answer": extract_response_value(answer),
            "is_correct": answer.is_correct,
            "type": question.question_type,
            "correct_answer": correct_value,
        })

    return summary_data


def build_export_results(session, participants):
    overall_points = _build_overall_points(session, participants)
    sorted_results = [
        {
            "name": participant.nickname,
            "score": overall_points.get(participant.id, 0),
        }
        for participant in participants
    ]
    sorted_results.sort(key=lambda result: result["score"], reverse=True)
    return sorted_results
