from rest_framework import serializers
from .models import Question
from .models import Activity
from .models import Category
from .permissions import can_edit_activity, can_host_activity, can_manage_activity_sharing, get_access_type

class QuestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Question
        fields = '__all__'

class ActivitySerializer(serializers.ModelSerializer):
    category = serializers.SerializerMethodField()
    owner_username = serializers.CharField(source="created_by.username", read_only=True)
    collaborator_usernames = serializers.SerializerMethodField()
    can_edit = serializers.SerializerMethodField()
    can_host = serializers.SerializerMethodField()
    can_manage_sharing = serializers.SerializerMethodField()
    access_type = serializers.SerializerMethodField()

    def get_collaborator_usernames(self, obj):
        return list(obj.collaborators.order_by("username").values_list("username", flat=True))

    def get_can_edit(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return can_edit_activity(user, obj)

    def get_can_host(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return can_host_activity(user, obj)

    def get_can_manage_sharing(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return can_manage_activity_sharing(user, obj)

    def get_access_type(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return get_access_type(user, obj)

    class Meta:
        model = Activity
        fields = [
            "id",
            "title",
            "created_by",
            "category",
            "owner_username",
            "visibility",
            "collaborator_usernames",
            "created_at",
            "can_edit",
            "can_host",
            "can_manage_sharing",
            "access_type",
        ]

    def get_category(self, obj):
        if obj.category:
            return {"id": obj.category.id, "name": obj.category.name}
        return None


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'
