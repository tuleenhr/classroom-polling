import random

from better_profanity import profanity

from .models import Participant

_ADJECTIVES = [
    "Brave", "Bright", "Calm", "Clever", "Daring", "Eager", "Friendly",
    "Gentle", "Happy", "Jolly", "Kind", "Lively", "Mighty", "Nimble",
    "Proud", "Quick", "Quiet", "Sunny", "Swift", "Witty",
]
_NOUNS = [
    "Falcon", "Otter", "Panda", "Tiger", "Eagle", "Dolphin", "Fox",
    "Koala", "Lynx", "Sparrow", "Turtle", "Whale", "Wolf", "Zebra",
    "Badger", "Hawk", "Rabbit", "Seal", "Yak", "Hedgehog",
]


def generate_guest_name():
    return f"{random.choice(_ADJECTIVES)} {random.choice(_NOUNS)}"


def generate_unique_guest_name(session, max_attempts=20):
    for _ in range(max_attempts):
        candidate = generate_guest_name()
        if not Participant.objects.filter(session=session, nickname=candidate).exists():
            return candidate
    return None


def is_name_appropriate(name):
    profanity.load_censor_words()
    return not profanity.contains_profanity(name)


def serialize_question(question):
    if not question:
        return None

    return {
        "id": question.id,
        "text": question.question_text,
        "question_type": question.question_type,
        "options": question.options or [],
        "sortable_items": question.sortable_items or [],
        "code_snippet": question.code_snippet or None,
        "code_language": question.code_language or None,
        "time_limit": question.time_limit,
    }
