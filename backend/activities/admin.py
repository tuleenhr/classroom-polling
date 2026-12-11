from django.contrib import admin
from .models import Activity, Question


@admin.register(Activity)
class ActivityAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'created_by', 'visibility', 'created_at')
    list_filter = ('visibility', 'created_at')
    search_fields = ('title',)
    filter_horizontal = ('collaborators',)


@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ('id', 'question_text', 'activity', 'question_type', 'code_language')
    list_filter = ('activity', 'question_type', 'code_language', 'answer')
    search_fields = ('question_text',)
    fieldsets = (
        (None, {
            'fields': ('activity', 'question_text', 'question_type')
        }),
        ('True/False & MCQ Options', {
            'classes': ('collapse',),
            'fields': ('answer', 'options')
        }),
        ('Code Snippet', {
            'classes': ('collapse',),
            'fields': ('code_language', 'code_snippet')
        }),
    )
