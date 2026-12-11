from django.urls import path
from .views import (
    JoinSessionView,
    SessionParticipantsView,
    StartQuestionView,
    StartSessionView,
    EndSessionView,
    ToggleStatisticsView,
    BroadcastLeaderboardView,
)

urlpatterns = [
    path('start/', StartSessionView.as_view(), name='start-session'),
    path('start-question/', StartQuestionView.as_view(), name='start-question'),
    path('broadcast-leaderboard/', BroadcastLeaderboardView.as_view(), name='broadcast-leaderboard'),
    path('toggle-statistics/', ToggleStatisticsView.as_view(), name='toggle-statistics'),
    path('end/', EndSessionView.as_view(), name='end-session'),
    path('join/', JoinSessionView.as_view(), name='join-session'),
    path('participants/', SessionParticipantsView.as_view(), name='session-participants'),
]
