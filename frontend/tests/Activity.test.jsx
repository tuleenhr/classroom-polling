import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Activity from '../src/pages/Activity'
import { useActivityEditor } from '../src/hooks/useActivityEditor'

vi.mock('../src/hooks/useActivityEditor', () => ({
  useActivityEditor: vi.fn()
}))

vi.mock('../src/components/activity/ActivitySections', () => ({
  ActivityMetaHeader: ({ activityId, activityMeta, onBack }) => (
    <div>
      <p>Header {activityId}</p>
      <p>{activityMeta?.title || 'No title'}</p>
      <button type="button" onClick={onBack}>Back</button>
    </div>
  ),
  ActivitySettingsSection: ({
    setActivityTitle,
    setVisibility,
    setCollaboratorQuery,
    setCategoryInput,
    setNewCategoryInput,
    handleSaveActivitySettings
  }) => (
    <div data-testid="settings-section">
      <button type="button" onClick={() => setActivityTitle('New title')}>Set title</button>
      <button type="button" onClick={() => setVisibility('public')}>Set visibility</button>
      <button type="button" onClick={() => setCollaboratorQuery('ali')}>Set collaborator</button>
      <button type="button" onClick={() => setCategoryInput('Math')}>Set category</button>
      <button type="button" onClick={() => setNewCategoryInput('Fresh')}>Set new category</button>
      <button type="button" onClick={handleSaveActivitySettings}>Save settings</button>
    </div>
  ),
  ActivityQuestionFormSection: ({ handleCreate, onCancel }) => (
    <div data-testid="question-form">
      <button type="button" onClick={handleCreate}>Create now</button>
      <button type="button" onClick={onCancel}>Cancel</button>
    </div>
  ),
  ActivityQuestionsSection: ({
    questions,
    loadActivity,
    handleMoveUp,
    handleMoveDown,
    handleEditClick,
    handleDelete
  }) => (
    <div data-testid="questions-section">
      <p>{questions.length} questions</p>
      <button type="button" onClick={loadActivity}>Refresh</button>
      <button type="button" onClick={() => handleMoveUp(1)}>Move up</button>
      <button type="button" onClick={() => handleMoveDown(1)}>Move down</button>
      <button type="button" onClick={() => handleEditClick(questions[0])}>Edit first</button>
      <button type="button" onClick={() => handleDelete(questions[0]?.id)}>Delete first</button>
    </div>
  )
}))

const makeEditorState = (overrides = {}) => ({
  activityMeta: { title: 'Quiz title' },
  questions: [{ id: 1, question_text: 'Q1' }],
  loading: false,
  error: '',
  settingsMessage: '',
  savingSettings: false,
  canEditActivity: true,
  canManageSharing: true,
  settings: {
    activityTitle: 'Quiz title',
    visibility: 'private',
    selectedCollaborators: [],
    collaboratorQuery: '',
    searchingCollaborators: false,
    collaboratorResults: [],
    categoryInput: '',
    allCategories: [],
    newCategoryInput: ''
  },
  questionForm: {
    showCreateForm: false,
    editingQuestionId: null,
    questionType: 'true_false',
    questionText: '',
    timeLimit: '',
    showCodeInput: false,
    codeLanguage: 'python',
    codeSnippet: '',
    answer: '',
    options: [],
    correctAnswerIndex: null,
    correctAnswers: [],
    sortableItems: [],
    creating: false
  },
  actions: {
    setSettingsField: vi.fn(),
    handleRemoveCollaborator: vi.fn(),
    handleAddCollaborator: vi.fn(),
    handleSaveActivitySettings: vi.fn(),
    showCreateForm: vi.fn(),
    handleQuestionTypeChange: vi.fn(),
    setQuestionField: vi.fn(),
    toggleCodeInput: vi.fn(),
    handleOptionChange: vi.fn(),
    handleRemoveOption: vi.fn(),
    handleAddOption: vi.fn(),
    handleCorrectAnswerChange: vi.fn(),
    handleRemoveCorrectAnswer: vi.fn(),
    handleAddCorrectAnswer: vi.fn(),
    handleDragEnd: vi.fn(),
    handleRemoveSortableItem: vi.fn(),
    handleSortableItemChange: vi.fn(),
    handleAddSortableItem: vi.fn(),
    handleCreate: vi.fn(),
    hideQuestionForm: vi.fn(),
    loadActivity: vi.fn(),
    handleMoveUp: vi.fn(),
    handleMoveDown: vi.fn(),
    handleEditClick: vi.fn(),
    handleDelete: vi.fn()
  },
  ...overrides
})

describe('Activity page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders settings and create button for editable activities', () => {
    const state = makeEditorState()
    const onBack = vi.fn()
    useActivityEditor.mockReturnValue(state)
    render(<Activity activityId={12} onBack={onBack} />)
    expect(screen.getByTestId('settings-section')).toBeInTheDocument()
    expect(screen.getByText(/Activity ID: #12/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /\+ Create a Question/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Back/i }))
    expect(onBack).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByText('Set title'))
    fireEvent.click(screen.getByText('Set visibility'))
    fireEvent.click(screen.getByText('Set collaborator'))
    fireEvent.click(screen.getByText('Set category'))
    fireEvent.click(screen.getByText('Set new category'))
    fireEvent.click(screen.getByText('Save settings'))
    fireEvent.click(screen.getByRole('button', { name: /\+ Create a Question/i }))
    expect(state.actions.setSettingsField).toHaveBeenCalledWith('activityTitle', 'New title')
    expect(state.actions.setSettingsField).toHaveBeenCalledWith('visibility', 'public')
    expect(state.actions.setSettingsField).toHaveBeenCalledWith('collaboratorQuery', 'ali')
    expect(state.actions.setSettingsField).toHaveBeenCalledWith('categoryInput', 'Math')
    expect(state.actions.setSettingsField).toHaveBeenCalledWith('newCategoryInput', 'Fresh')
    expect(state.actions.handleSaveActivitySettings).toHaveBeenCalledTimes(1)
    expect(state.actions.showCreateForm).toHaveBeenCalledTimes(1)
  })

  it('renders the question form when create form is open', () => {
    const state = makeEditorState({
      questionForm: {
        showCreateForm: true,
        editingQuestionId: null,
        questionType: 'true_false',
        questionText: '',
        timeLimit: '',
        showCodeInput: false,
        codeLanguage: 'python',
        codeSnippet: '',
        answer: '',
        options: [],
        correctAnswerIndex: null,
        correctAnswers: [],
        sortableItems: [],
        creating: false
      }
    })
    useActivityEditor.mockReturnValue(state)
    render(<Activity activityId={44} onBack={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /\+ Create a Question/i })).not.toBeInTheDocument()
    expect(screen.getByTestId('question-form')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Create now'))
    fireEvent.click(screen.getByText('Cancel'))
    expect(state.actions.handleCreate).toHaveBeenCalledTimes(1)
    expect(state.actions.hideQuestionForm).toHaveBeenCalledTimes(1)
  })
  it('renders read only info + error + question actions for viewers', () => {
    const state = makeEditorState({
      canEditActivity: false,
      canManageSharing: false,
      error: 'Something went wrong'
    })
    useActivityEditor.mockReturnValue(state)
    render(<Activity activityId={99} onBack={vi.fn()} />)
    expect(screen.queryByTestId('settings-section')).not.toBeInTheDocument()
    expect(screen.getByText(/Only the owner or collaborators can edit it/i)).toBeInTheDocument()
    expect(screen.getByText('Something went wrong')).toBeInTheDocument()
    expect(screen.queryByTestId('question-form')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /\+ Create a Question/i })).not.toBeInTheDocument()
    expect(screen.getByTestId('questions-section')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Refresh'))
    fireEvent.click(screen.getByText('Move up'))
    fireEvent.click(screen.getByText('Move down'))
    fireEvent.click(screen.getByText('Edit first'))
    fireEvent.click(screen.getByText('Delete first'))
    expect(state.actions.loadActivity).toHaveBeenCalledTimes(1)
    expect(state.actions.handleMoveUp).toHaveBeenCalledWith(1)
    expect(state.actions.handleMoveDown).toHaveBeenCalledWith(1)
    expect(state.actions.handleEditClick).toHaveBeenCalledWith(state.questions[0])
    expect(state.actions.handleDelete).toHaveBeenCalledWith(1)
  })
})
