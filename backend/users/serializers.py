from django.contrib.auth import authenticate
from rest_framework_simplejwt.serializers import  TokenObtainPairSerializer

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        token['email'] = user.email
        token['first_name'] = user.first_name
        token['last_name'] = user.last_name
        return token

    def validate(self, attrs):
        credentials = {
            'username': attrs.get('username'),
            'password': attrs.get('password'),
        }
        user = authenticate(
            request=self.context.get('request'),
            username=credentials.get('username'),
            password=credentials.get('password'),
        )
        if user:
            attrs['username'] = user.username
        return super().validate(attrs)