from django.urls import path
from .views import (
    SubmitResponseView,
    ResponseCountView,
    CalculateScoreView,
    ResponseStatisticsView,
    StudentSessionSummaryView,
    ParticipantSessionsListView,
    LeaderboardView,
    export_leaderboard_csv,  
)

urlpatterns = [
    path("submit/", SubmitResponseView.as_view(), name="submit-response"),
    path("count/", ResponseCountView.as_view(), name="response-count"),
    path("statistics/", ResponseStatisticsView.as_view(), name="response-statistics"),
    path("calculate-score/", CalculateScoreView.as_view(), name="calculate-score"),
    path("leaderboard/", LeaderboardView.as_view(), name="leaderboard"),
    path("my-summary/", StudentSessionSummaryView.as_view(), name="student-summary"),
    path("list-my-sessions/", ParticipantSessionsListView.as_view(), name="list-participant-sessions"),
    path("export-leaderboard/<str:room_code>/", export_leaderboard_csv, name="export-leaderboard"),
]