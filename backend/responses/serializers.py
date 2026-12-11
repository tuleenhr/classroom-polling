from rest_list.models import Response
from rest_framework import serializers

class ResponseSummarySerializer(serializers.ModelSerializer):
    # Pulling fields from the related Question model
    question = serializers.CharField(source='question.question_text')
    type = serializers.CharField(source='question.question_type')
    
    # This is the key field for your Review Mode
    correct_answer = serializers.SerializerMethodField()
    your_answer = serializers.CharField(source='answer')

    class Meta:
        model = Response
        fields = ['question', 'type', 'your_answer', 'is_correct', 'correct_answer']

    def get_correct_answer(self, obj):
        # Logic to return the right answer based on question type
        q = obj.question
        if q.question_type == 'multiple_choice':
            return q.options[q.correct_answer_index] if q.options else "N/A"
        elif q.question_type == 'true_false':
            return str(q.answer)
        return q.answer # For open-ended or other types