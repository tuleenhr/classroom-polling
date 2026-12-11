from django.urls import path

from users import views


urlpatterns = [
    path("csrf/", views.csrf_token, name="auth-csrf"),
    path("register/", views.register_user, name="auth-register"),
    path("users/", views.search_users, name="auth-user-search"),
    path("update/", views.update_user, name="auth-update"),
]
