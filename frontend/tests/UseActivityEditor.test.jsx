import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

import { useActivityEditor } from '../src/hooks/useActivityEditor'
import * as api from '../src/services/api'

vi.mock('../src/services/api', () => ({
  createQuestion: vi.fn(),
  deleteQuestion: vi.fn(),
  fetchActivity: vi.fn(),
  fetchCategories: vi.fn(),
  reorderQuestions: vi.fn(),
  searchUsers: vi.fn(),
  updateActivity: vi.fn(),
  updateQuestion: vi.fn()
}))

vi.mock('../src/utils/randomId', () => ({
  createClientId: vi.fn(() => 'cid')
}))

describe('useActivityEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
    api.fetchCategories.mockResolvedValue([])
  })

  it('loads activity and exposes permissions/state', async () => {
    api.fetchActivity.mockResolvedValue({
      activity: {
        title: 'Activity A',
        visibility: 'shared',
        can_edit: true,
        can_manage_sharing: true,
        collaborator_usernames: ['alice'],
        category: { name: 'Math' }
      },
      questions: [{ id: 1, question_text: 'Q1' }]
    })

    const { result } = renderHook(() => useActivityEditor('7'))

    await waitFor(() => {
      expect(result.current.activityMeta?.title).toBe('Activity A')
    })
    expect(result.current.canEditActivity).toBe(true)
    expect(result.current.canManageSharing).toBe(true)
    expect(result.current.questions).toHaveLength(1)
  })

  it('searches collaborators and add/remove handlers work', async () => {
    api.fetchActivity.mockResolvedValue({
      activity: {
        title: 'Activity A',
        visibility: 'private',
        can_edit: true,
        can_manage_sharing: true,
        collaborator_usernames: ['alice'],
        category: null
      },
      questions: []
    })
    api.searchUsers.mockResolvedValue({ users: [{ id: 2, username: 'bob' }, { id: 3, username: 'alice' }] })

    const { result } = renderHook(() => useActivityEditor('7'))
    await waitFor(() => expect(result.current.canManageSharing).toBe(true))

    act(() => {
      result.current.actions.setSettingsField('collaboratorQuery', 'bo')
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300))
    })

    await waitFor(() => {
      expect(api.searchUsers).toHaveBeenCalled()
      expect(result.current.settings.collaboratorResults.map((u) => u.username)).toEqual(['bob'])
    })

    act(() => result.current.actions.handleAddCollaborator('bob'))
    expect(result.current.settings.selectedCollaborators).toContain('bob')
    act(() => result.current.actions.handleRemoveCollaborator('alice'))
    expect(result.current.settings.selectedCollaborators).not.toContain('alice')
  })

  it('validates settings save for empty new category and saves otherwise', async () => {
    api.fetchActivity.mockResolvedValue({
      activity: {
        title: 'Activity A',
        visibility: 'private',
        can_edit: true,
        can_manage_sharing: true,
        collaborator_usernames: [],
        category: null
      },
      questions: []
    })
    api.updateActivity.mockResolvedValue({
      title: 'Updated',
      visibility: 'public',
      collaborator_usernames: ['zed'],
      category: { name: 'NewCat' }
    })

    const { result } = renderHook(() => useActivityEditor('7'))
    await waitFor(() => expect(result.current.canManageSharing).toBe(true))

    await act(async () => {
      result.current.actions.setSettingsField('categoryInput', '__new__')
      result.current.actions.setSettingsField('newCategoryInput', '   ')
    })
    await act(async () => {
      await result.current.actions.handleSaveActivitySettings({ preventDefault: vi.fn() })
    })
    expect(result.current.error).toMatch(/Category name cannot be empty/)

    await act(async () => {
      result.current.actions.setSettingsField('newCategoryInput', 'NewCat')
    })
    await act(async () => {
      await result.current.actions.handleSaveActivitySettings({ preventDefault: vi.fn() })
    })
    expect(api.updateActivity).toHaveBeenCalled()
    expect(result.current.settingsMessage).toBe('Activity settings updated')
  })

  it('create/edit/delete/reorder actions enforce permissions and call APIs', async () => {
    api.fetchActivity.mockResolvedValue({
      activity: {
        title: 'Activity A',
        visibility: 'private',
        can_edit: true,
        can_manage_sharing: false,
        collaborator_usernames: [],
        category: null
      },
      questions: [{ id: 1 }, { id: 2 }]
    })
    api.createQuestion.mockResolvedValue({})
    api.updateQuestion.mockResolvedValue({})
    api.deleteQuestion.mockResolvedValue({})
    api.reorderQuestions.mockResolvedValue({})
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    const { result } = renderHook(() => useActivityEditor('7'))
    await waitFor(() => expect(result.current.canEditActivity).toBe(true))

    await act(async () => {
      result.current.actions.setQuestionField('showCreateForm', true)
      result.current.actions.setQuestionField('questionText', 'My Q')
      result.current.actions.setQuestionField('questionType', 'true_false')
      result.current.actions.setQuestionField('answer', 'true')
    })
    await act(async () => {
      await result.current.actions.handleCreate({ preventDefault: vi.fn() })
    })
    expect(api.createQuestion).toHaveBeenCalled()

    await act(async () => {
      result.current.actions.handleEditClick({
        id: 9,
        question_text: 'Edit me',
        question_type: 'true_false',
        answer: true
      })
    })
    expect(result.current.questionForm.editingQuestionId).toBe(9)

    await act(async () => {
      await result.current.actions.handleDelete(1)
    })
    expect(api.deleteQuestion).toHaveBeenCalledWith(1)

    await act(async () => {
      await result.current.actions.handleMoveDown(0)
    })
    expect(api.reorderQuestions).toHaveBeenCalled()
  })
})
