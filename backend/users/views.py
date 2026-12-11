import json

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.db import IntegrityError
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework_simplejwt.tokens import RefreshToken

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response


def build_registration_email(identifier):
    candidate = identifier.strip().lower()
    if '@' in candidate:
        return candidate
    return f'{candidate}@local.invalid'


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def update_user(request):
    user = request.user
    email = request.data.get('email')
    first_name = request.data.get('first_name')
    last_name = request.data.get('last_name')
    username = request.data.get('username')

    if email: user.email = email
    if first_name: user.first_name = first_name
    if last_name: user.last_name = last_name
    if username: user.username = username

    new_password = request.data.get('new_password')
    if new_password:
        current_password = request.data.get('current_password')
        if not user.check_password(current_password):
            return Response({'error': 'Current password is incorrect.'}, status=400)
        user.set_password(new_password)

    user.save()

    refresh = RefreshToken.for_user(user)
    refresh['username'] = user.username
    refresh['email'] = user.email
    refresh['first_name'] = user.first_name
    refresh['last_name'] = user.last_name

    return Response({
        'refresh': str(refresh),
        'access': str(refresh.access_token)
    })


@ensure_csrf_cookie
def csrf_token(request):
    if request.method != "GET":
        return JsonResponse({"error": "GET required"}, status=405)

    return JsonResponse({"status": "ok"})


@csrf_protect
def register_user(request):
    if request.method != "POST":
        return JsonResponse({"error": "POST required"}, status=405)

    try:
        payload = json.loads(request.body or "{}")
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    username = payload.get("username", "").strip()
    password = payload.get("password", "").strip()
    confirm_password = payload.get("confirmPassword", "").strip()
    if not username or not password:
        return JsonResponse({"error": "Username and password are required"}, status=400)

    if len(password) < 9:
        return JsonResponse({"error": "Password must be at least 9 characters"}, status=400)

    if username.lower() in password.lower():
        return JsonResponse({"error": "Password cannot contain the username"}, status=400)

    if confirm_password and password != confirm_password:
        return JsonResponse({"error": "Passwords do not match"}, status=400)

    user_model = get_user_model()
    if user_model.objects.filter(username=username).exists():
        return JsonResponse({"error": "Username already exists"}, status=409)

    email = build_registration_email(username)
    if user_model.objects.filter(email=email).exists():
        return JsonResponse({"error": "Email already exists"}, status=409)

    try:
        user_model.objects.create_user(username=username, password=password, email=email)
    except IntegrityError:
        return JsonResponse({"error": "Username or email already exists"}, status=409)
    return JsonResponse({"status": "created"})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def search_users(request):
    query = str(request.query_params.get("q", "")).strip()
    if len(query) < 1:
        return Response({"users": []})

    user_model = get_user_model()
    users = (
        user_model.objects.filter(username__icontains=query)
        .exclude(id=request.user.id)
        .order_by("username")[:10]
    )

    return Response(
        {
            "users": [
                {
                    "id": user.id,
                    "username": user.username,
                }
                for user in users
            ]
        }
    )

