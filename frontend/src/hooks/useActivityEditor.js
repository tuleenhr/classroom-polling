import { useCallback, useEffect, useState } from 'react'
import { arrayMove } from '@dnd-kit/sortable'

import {
  createQuestion,
  deleteQuestion,
  fetchActivity,
  fetchCategories,
  reorderQuestions,
  searchUsers,
  updateActivity,
  updateQuestion
} from '../services/api'
import {
  buildQuestionPayload,
  createEmptyQuestionForm,
  createInitialSettings,
  hydrateQuestionForm,
  validateQuestionForm
} from './activityEditorHelpers'
import { createClientId } from '../utils/randomId'

export const useActivityEditor = (activityId) => {
  const [activityMeta, setActivityMeta] = useState(null)
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [settingsMessage, setSettingsMessage] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)
  const [settings, setSettings] = useState(createInitialSettings)
  const [questionForm, setQuestionForm] = useState(createEmptyQuestionForm)

  const canEditActivity = activityMeta?.can_edit ?? false
  const canManageSharing = activityMeta?.can_manage_sharing ?? false

  const updateSettings = (patch) => {
    setSettings((current) => ({ ...current, ...patch }))
  }

  const updateQuestionForm = (patch) => {
    setQuestionForm((current) => ({ ...current, ...patch }))
  }

  const resetQuestionForm = () => {
    setQuestionForm(createEmptyQuestionForm())
  }

  const loadActivity = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchActivity(activityId)
      const activity = data.activity || null
      setActivityMeta(activity)
      setQuestions(data.questions || [])
      setSettings((current) => ({
        ...current,
        activityTitle: activity?.title || '',
        visibility: activity?.visibility || 'private',
        selectedCollaborators: activity?.collaborator_usernames || [],
        collaboratorQuery: '',
        collaboratorResults: [],
        categoryInput: activity?.category?.name || '',
        newCategoryInput: ''
      }))
    } catch (err) {
      console.error('Error loading activity:', err)
      setError(err.message || 'Failed to load activity')
    } finally {
      setLoading(false)
    }
  }, [activityId])

  const loadCategories = useCallback(async () => {
    try {
      const data = await fetchCategories()
      setSettings((current) => ({ ...current, allCategories: data || [] }))
    } catch (err) {
      console.error('Failed to load categories', err)
    }
  }, [])

  useEffect(() => {
    if (!activityId) return
    loadActivity()
    loadCategories()
  }, [activityId, loadActivity, loadCategories])

  useEffect(() => {
    if (!canManageSharing || !settings.collaboratorQuery.trim()) {
      updateSettings({
        collaboratorResults: [],
        searchingCollaborators: false
      })
      return
    }

    const timeoutId = window.setTimeout(async () => {
      updateSettings({ searchingCollaborators: true })
      try {
        const data = await searchUsers(settings.collaboratorQuery.trim())
        const selectedSet = new Set(settings.selectedCollaborators)
        updateSettings({
          collaboratorResults: (data.users || []).filter((user) => !selectedSet.has(user.username))
        })
      } catch (err) {
        console.error('Failed to search users:', err)
        updateSettings({ collaboratorResults: [] })
      } finally {
        updateSettings({ searchingCollaborators: false })
      }
    }, 250)

    return () => window.clearTimeout(timeoutId)
  }, [canManageSharing, settings.collaboratorQuery, settings.selectedCollaborators])

  const handleSaveActivitySettings = async (event) => {
    event.preventDefault()
    if (!canManageSharing) return

    let categoryToSave = settings.categoryInput
    if (settings.categoryInput === '__new__') {
      if (!settings.newCategoryInput.trim()) {
        setError('Category name cannot be empty')
        return
      }
      categoryToSave = settings.newCategoryInput.trim()
    } else if (settings.categoryInput === '__none__') {
      categoryToSave = ''
    }

    setSavingSettings(true)
    setSettingsMessage('')
    setError('')

    try {
      const updatedActivity = await updateActivity(activityId, {
        title: settings.activityTitle,
        visibility: settings.visibility,
        collaborator_usernames: settings.selectedCollaborators,
        category: categoryToSave
      })

      setActivityMeta(updatedActivity)
      updateSettings({
        activityTitle: updatedActivity.title || '',
        visibility: updatedActivity.visibility || 'private',
        selectedCollaborators: updatedActivity.collaborator_usernames || [],
        collaboratorQuery: '',
        collaboratorResults: [],
        categoryInput: updatedActivity.category?.name || '',
        newCategoryInput: ''
      })
      setSettingsMessage('Activity settings updated')
      await loadCategories()
    } catch (err) {
      setError(err.message || 'Failed to update activity settings')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleAddCollaborator = (username) => {
    if (!username || settings.selectedCollaborators.includes(username)) return
    updateSettings({
      selectedCollaborators: [...settings.selectedCollaborators, username].sort(),
      collaboratorQuery: '',
      collaboratorResults: []
    })
  }

  const handleRemoveCollaborator = (username) => {
    updateSettings({
      selectedCollaborators: settings.selectedCollaborators.filter((item) => item !== username)
    })
  }

  const handleCreate = async (event) => {
    event.preventDefault()
    if (!canEditActivity) {
      setError('You do not have permission to edit this activity')
      return
    }

    const validationError = validateQuestionForm(questionForm)
    if (validationError) {
      setError(validationError)
      return
    }

    updateQuestionForm({ creating: true })
    setError('')

    try {
      const payload = buildQuestionPayload(questionForm)
      if (questionForm.editingQuestionId) {
        await updateQuestion(questionForm.editingQuestionId, payload)
      } else {
        await createQuestion(
          parseInt(activityId, 10),
          payload.question_text,
          payload.question_type,
          payload.answer,
          payload.options,
          payload.sortable_items,
          payload.correct_answer_index,
          payload.code_snippet,
          payload.code_language,
          payload.correct_answers,
          payload.time_limit
        )
      }

      resetQuestionForm()
      await loadActivity()
    } catch (err) {
      console.error('Error saving question:', err)
      setError(err.message || 'Failed to create question')
      updateQuestionForm({ creating: false })
    }
  }

  const handleDelete = async (questionId) => {
    if (!canEditActivity) {
      setError('You do not have permission to edit this activity')
      return
    }
    if (!window.confirm('Are you sure you want to delete this question?')) return

    setError('')
    try {
      await deleteQuestion(questionId)
      await loadActivity()
    } catch (err) {
      setError(err.message || 'Failed to delete question')
    }
  }

  const handleMoveQuestion = async (index, direction) => {
    const targetIndex = index + direction
    if (!canEditActivity || targetIndex < 0 || targetIndex >= questions.length) return

    const nextQuestions = arrayMove(questions, index, targetIndex)
    try {
      await reorderQuestions(parseInt(activityId, 10), nextQuestions.map((question) => question.id))
      setQuestions(nextQuestions)
    } catch (err) {
      console.error('Error reordering questions:', err)
      setError(err.message || 'Failed to reorder questions')
      await loadActivity()
    }
  }

  const handleEditClick = (question) => {
    if (!canEditActivity) {
      setError('You do not have permission to edit this activity')
      return
    }

    setQuestionForm(hydrateQuestionForm(question))
  }

  const actions = {
    loadActivity,
    setError,
    handleSaveActivitySettings,
    handleAddCollaborator,
    handleRemoveCollaborator,
    handleCreate,
    handleDelete,
    handleMoveUp: (index) => handleMoveQuestion(index, -1),
    handleMoveDown: (index) => handleMoveQuestion(index, 1),
    handleEditClick,
    showCreateForm: () => updateQuestionForm({ showCreateForm: true }),
    hideQuestionForm: () => {
      resetQuestionForm()
      setError('')
    },
    toggleCodeInput: () => {
      updateQuestionForm({
        showCodeInput: !questionForm.showCodeInput
      })
    },
    setSettingsField: (field, value) => updateSettings({ [field]: value }),
    setQuestionField: (field, value) => updateQuestionForm({ [field]: value }),
    handleOptionChange: (index, value) => {
      const nextOptions = [...questionForm.options]
      nextOptions[index] = value
      updateQuestionForm({
        options: nextOptions,
        correctAnswerIndex: questionForm.correctAnswerIndex >= nextOptions.filter((option) => option.trim() !== '').length
          ? 0
          : questionForm.correctAnswerIndex
      })
    },
    handleAddOption: () => updateQuestionForm({ options: [...questionForm.options, ''] }),
    handleRemoveOption: (index) => {
      const nextOptions = questionForm.options.filter((_, optionIndex) => optionIndex !== index)
      let nextCorrectAnswerIndex = questionForm.correctAnswerIndex
      if (questionForm.correctAnswerIndex === index) {
        const firstValidIndex = nextOptions.findIndex((option) => option.trim() !== '')
        nextCorrectAnswerIndex = firstValidIndex >= 0 ? firstValidIndex : 0
      } else if (questionForm.correctAnswerIndex > index) {
        nextCorrectAnswerIndex -= 1
      }
      updateQuestionForm({
        options: nextOptions,
        correctAnswerIndex: nextCorrectAnswerIndex
      })
    },
    handleCorrectAnswerChange: (index, value) => {
      const nextAnswers = [...questionForm.correctAnswers]
      nextAnswers[index] = value
      updateQuestionForm({ correctAnswers: nextAnswers })
    },
    handleAddCorrectAnswer: () => {
      if (questionForm.correctAnswers.length >= 10) return
      updateQuestionForm({ correctAnswers: [...questionForm.correctAnswers, ''] })
    },
    handleRemoveCorrectAnswer: (index) => {
      if (questionForm.correctAnswers.length <= 1) return
      updateQuestionForm({
        correctAnswers: questionForm.correctAnswers.filter((_, answerIndex) => answerIndex !== index)
      })
    },
    handleAddSortableItem: () => {
      updateQuestionForm({
        sortableItems: [...questionForm.sortableItems, { id: createClientId(), title: '' }]
      })
    },
    handleSortableItemChange: (id, title) => {
      updateQuestionForm({
        sortableItems: questionForm.sortableItems.map((item) => (item.id === id ? { ...item, title } : item))
      })
    },
    handleRemoveSortableItem: (id) => {
      updateQuestionForm({
        sortableItems: questionForm.sortableItems.filter((item) => item.id !== id)
      })
    },
    handleDragEnd: (event) => {
      const { active, over } = event
      if (!over || active.id === over.id) return

      updateQuestionForm({
        sortableItems: arrayMove(
          questionForm.sortableItems,
          questionForm.sortableItems.findIndex((item) => item.id === active.id),
          questionForm.sortableItems.findIndex((item) => item.id === over.id)
        )
      })
    },
    handleQuestionTypeChange: (nextQuestionType) => {
      updateQuestionForm({
        ...createEmptyQuestionForm(),
        questionType: nextQuestionType,
        showCreateForm: true,
        editingQuestionId: questionForm.editingQuestionId
      })
    }
  }

  return {
    activityMeta,
    questions,
    loading,
    error,
    settingsMessage,
    savingSettings,
    canEditActivity,
    canManageSharing,
    settings,
    questionForm,
    actions
  }
}
