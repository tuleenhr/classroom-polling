QUESTION_TYPES = ["true_false", "mcq", "text", "ordering"]


class QuestionPayloadError(ValueError):
    pass


def _normalize_mcq_options(options):
    if not options or not isinstance(options, list) or len(options) < 2:
        raise QuestionPayloadError("MCQ questions require at least 2 options")

    valid_options = []
    valid_indices_map = {}
    new_index = 0
    for original_index, option in enumerate(options):
        if option and str(option).strip():
            valid_options.append(str(option).strip())
            valid_indices_map[original_index] = new_index
            new_index += 1

    if len(valid_options) < 2:
        raise QuestionPayloadError("MCQ questions require at least 2 non-empty options")

    return valid_options, valid_indices_map


def _normalize_text_answers(correct_answers):
    if correct_answers is None:
        return None
    if not isinstance(correct_answers, list):
        raise QuestionPayloadError("correct_answers must be a list")

    valid_answers = []
    for answer in correct_answers:
        if answer and str(answer).strip():
            trimmed_answer = str(answer).strip()
            if len(trimmed_answer) > 500:
                raise QuestionPayloadError("Each correct answer must be 500 characters or less")
            valid_answers.append(trimmed_answer)

    if len(valid_answers) > 10:
        raise QuestionPayloadError("Maximum 10 acceptable answers allowed")

    seen = set()
    unique_answers = []
    for answer in valid_answers:
        answer_lower = answer.lower()
        if answer_lower not in seen:
            seen.add(answer_lower)
            unique_answers.append(answer)

    return unique_answers if unique_answers else None


def _normalize_ordering_items(sortable_items, *, error_message):
    if not sortable_items or not isinstance(sortable_items, list) or len(sortable_items) < 2:
        raise QuestionPayloadError(error_message)

    valid_items = [str(item).strip() for item in sortable_items if item and str(item).strip()]
    if len(valid_items) < 2:
        raise QuestionPayloadError("Ordering questions require at least 2 non-empty items")

    return valid_items


def _normalize_true_false_answer(answer):
    if answer is None:
        return None
    if isinstance(answer, str):
        answer = answer.lower() in ("true", "1", "yes")
    return bool(answer)


def prepare_create_question_fields(data):
    activity_id = data.get("activity_id")
    question_text = data.get("question_text", "").strip()
    question_type = data.get("question_type", "true_false")
    answer = data.get("answer")
    options = data.get("options")
    sortable_items = data.get("sortable_items")
    correct_answer_index = data.get("correct_answer_index")
    correct_answers = data.get("correct_answers")
    code_snippet = data.get("code_snippet")
    code_language = data.get("code_language", "python")
    time_limit = data.get("time_limit")

    if not activity_id:
        raise QuestionPayloadError("activity_id is required")
    if not question_text:
        raise QuestionPayloadError("question_text is required")
    if question_type not in QUESTION_TYPES:
        raise QuestionPayloadError("question_type must be 'true_false', 'mcq', 'text', or 'ordering'")

    normalized = {
        "activity_id": activity_id,
        "question_text": question_text,
        "question_type": question_type,
        "answer": None,
        "options": None,
        "sortable_items": None,
        "correct_answer_index": None,
        "correct_answers": None,
        "code_snippet": code_snippet,
        "code_language": code_language,
        "time_limit": time_limit,
    }

    if question_type == "mcq":
        valid_options, valid_indices_map = _normalize_mcq_options(options)
        if correct_answer_index is None:
            raise QuestionPayloadError("MCQ questions require a correct_answer_index")
        if (
            not isinstance(correct_answer_index, int)
            or correct_answer_index < 0
            or correct_answer_index >= len(options)
        ):
            raise QuestionPayloadError("correct_answer_index must be a valid index in the options array")
        if correct_answer_index not in valid_indices_map:
            raise QuestionPayloadError("correct_answer_index must point to a non-empty option")

        normalized["options"] = valid_options
        normalized["correct_answer_index"] = valid_indices_map[correct_answer_index]
        return normalized

    if question_type == "text":
        normalized["correct_answers"] = _normalize_text_answers(correct_answers)
        return normalized

    if question_type == "ordering":
        normalized["sortable_items"] = _normalize_ordering_items(
            sortable_items,
            error_message="Ordering questions require at least 2 options",
        )
        return normalized

    normalized["answer"] = _normalize_true_false_answer(answer)
    return normalized


def apply_question_update(question, data):
    question_text = data.get("question_text")
    question_type = data.get("question_type")
    answer = data.get("answer")
    options = data.get("options")
    correct_answer_index = data.get("correct_answer_index")
    correct_answers = data.get("correct_answers")
    code_snippet = data.get("code_snippet")
    code_language = data.get("code_language")
    sortable_items = data.get("sortable_items")
    time_limit = data.get("time_limit")

    original_question_type = question.question_type

    if question_text is not None:
        question_text = question_text.strip()
        if not question_text:
            raise QuestionPayloadError("question_text cannot be empty")
        question.question_text = question_text

    if question_type is not None:
        if question_type not in QUESTION_TYPES:
            raise QuestionPayloadError("question_type must be 'true_false', 'mcq', or 'text'")
        question.question_type = question_type

    effective_question_type = question_type or original_question_type

    if effective_question_type == "mcq":
        if question_type == "mcq" and original_question_type != "mcq" and options is None:
            raise QuestionPayloadError("MCQ questions require options when changing question type")

        if options is not None:
            valid_options, valid_indices_map = _normalize_mcq_options(options)
            question.options = valid_options

            if correct_answer_index is not None:
                if not isinstance(correct_answer_index, int) or correct_answer_index < 0:
                    raise QuestionPayloadError("correct_answer_index must be a non-negative integer")
                if correct_answer_index >= len(options):
                    raise QuestionPayloadError("correct_answer_index must be a valid index in the options array")
                if correct_answer_index not in valid_indices_map:
                    raise QuestionPayloadError("correct_answer_index must point to a non-empty option")
                question.correct_answer_index = valid_indices_map[correct_answer_index]
            elif question.correct_answer_index is not None and question.correct_answer_index >= len(valid_options):
                raise QuestionPayloadError("Existing correct_answer_index is invalid for the new options")
        elif correct_answer_index is not None:
            if not question.options:
                raise QuestionPayloadError("Cannot set correct_answer_index without options")
            if (
                not isinstance(correct_answer_index, int)
                or correct_answer_index < 0
                or correct_answer_index >= len(question.options)
            ):
                raise QuestionPayloadError("correct_answer_index must be a valid index in the options array")
            question.correct_answer_index = correct_answer_index

        question.answer = None
        question.correct_answers = None

    elif effective_question_type == "text":
        if correct_answers is not None:
            question.correct_answers = _normalize_text_answers(correct_answers)
        question.answer = None
        question.options = None
        question.correct_answer_index = None

    elif effective_question_type == "true_false":
        if answer is not None:
            question.answer = _normalize_true_false_answer(answer)
        question.options = None
        question.correct_answer_index = None
        question.correct_answers = None

    elif effective_question_type == "ordering":
        if sortable_items is not None:
            question.sortable_items = _normalize_ordering_items(
                sortable_items,
                error_message="Ordering questions require at least 2 items",
            )
        question.answer = None
        question.options = None
        question.correct_answer_index = None
        question.correct_answers = None

    if code_snippet is not None:
        question.code_snippet = code_snippet
    if code_language is not None:
        question.code_language = code_language

    if time_limit is not None:
        question.time_limit = time_limit
    elif "time_limit" in data:
        question.time_limit = None

    return question
