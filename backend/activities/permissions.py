from django.db.models import Q

from .models import Activity


def can_view_activity(user, activity):
    if not user or not user.is_authenticated:
        return False
    if activity.created_by_id == user.id:
        return True
    if activity.visibility == Activity.VISIBILITY_PUBLIC:
        return True
    return activity.collaborators.filter(id=user.id).exists()


def can_edit_activity(user, activity):
    if not user or not user.is_authenticated:
        return False
    if activity.created_by_id == user.id:
        return True
    return activity.collaborators.filter(id=user.id).exists()


def can_host_activity(user, activity):
    if not user or not user.is_authenticated:
        return False
    if can_edit_activity(user, activity):
        return True
    return activity.visibility == Activity.VISIBILITY_PUBLIC


def can_manage_activity_sharing(user, activity):
    if not user or not user.is_authenticated:
        return False
    return activity.created_by_id == user.id


def get_access_type(user, activity):
    if not user or not user.is_authenticated:
        return "none"
    if activity.created_by_id == user.id:
        return "owner"
    if activity.collaborators.filter(id=user.id).exists():
        return "collaborator"
    if activity.visibility == Activity.VISIBILITY_PUBLIC:
        return "public"
    return "none"


def accessible_activities_queryset(user):
    if not user or not user.is_authenticated:
        return Activity.objects.none()

    return (
        Activity.objects.filter(
            Q(created_by=user)
            | Q(collaborators=user)
            | Q(visibility=Activity.VISIBILITY_PUBLIC)
        )
        .select_related("created_by")
        .prefetch_related("collaborators")
        .distinct()
    )
