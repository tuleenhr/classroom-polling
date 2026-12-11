import json
from channels.generic.websocket import AsyncWebsocketConsumer

class SessionConsumer(AsyncWebsocketConsumer):
    async def connect(self):  
        self.room_code = self.scope['url_route']['kwargs']['room_code']
        self.room_group_name = f'session_{self.room_code}'

        # Join room group
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
        await self.accept()

    async def disconnect(self, close_code):
        # Leave room group
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )
        await self.send(text_data=json.dumps({
            "type": "session_ended",
        }))

    async def broadcast_question(self, event):
        await self.send(text_data=json.dumps({
            "type": "new_question",
            "question": event.get("question"),
        }))
    
    async def broadcast_statistics_visibility(self, event):
        await self.send(text_data=json.dumps({
            "type": "statistics_visibility",
            "show": event.get("show", False),
        }))

    async def broadcast_leaderboard(self, event):
        await self.send(text_data=json.dumps({
            "type": "leaderboard",
            "leaderboard": event.get("leaderboard"),
        }))