from django.urls import path

from activities import views
from activities.question_views import (
    ListQuestionsView,
    GetQuestionView,
    CreateQuestionView,
    DeleteQuestionView,
    ReorderQuestionsView,
    UpdateQuestionView,
)


urlpatterns = [
    # Activity endpoints (from groupmate)
    path("activities/create/", views.create_activity, name="activity-create"),
    path("activities/list/", views.get_activities, name="activities-list"),
    path("activities/<int:activityId>/", views.activity, name="activity-detail"),
    path("activities/<int:activityId>/copy/", views.copy_activity, name="activity-copy"),
    path("activities/<int:activityId>/update/", views.update_activity, name="activity-update"),
    path("activities/<int:activityId>/delete/", views.delete_activity, name="activity-delete"),
    
    # Question endpoints (from user)
    path("questions/", ListQuestionsView.as_view(), name="questions-list"),
    path("questions/create/", CreateQuestionView.as_view(), name="question-create"),
    path("questions/<int:question_id>/", GetQuestionView.as_view(), name="question-detail"),
    path("questions/<int:question_id>/delete/", DeleteQuestionView.as_view(), name="question-delete"),
    path("questions/reorder/", ReorderQuestionsView.as_view(), name="questions-reorder"),
    path("questions/<int:question_id>/update/", UpdateQuestionView.as_view(), name="question-update"),

    # Category endpoints
    path("categories/list/", views.get_categories, name="categories-list"),
    path("categories/<int:categoryId>/", views.category, name="category-detail"),
    path("categories/<int:categoryId>/activities/", views.get_categorised_activities, name="categorised-activities"),
    path("categories/uncategorised/activities/", views.get_uncategorised_activities, name="categorised-activities"),
    path("categories/<int:categoryId>/delete/", views.delete_category, name="category-delete"),
]
