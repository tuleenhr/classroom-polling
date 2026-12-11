import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

import {
  ActivityMetaHeader,
  ActivityQuestionFormSection,
  ActivityQuestionsSection,
  ActivitySettingsSection
} from '../src/components/activity/ActivitySections'

vi.mock('../src/components/CodeQuestion', () => ({
  default: ({ question }) => <div data-testid={`code-${question.id}`}>code</div>
}))

vi.mock('../src/components/Latex', () => ({
  default: ({ children }) => <span>{children}</span>
}))

vi.mock('../src/components/OrderingQuestion', () => ({
  OrderingQuestion: ({ sortableItems, onRemove, onChange }) => (
    <div>
      <p>Ordering Mock</p>
      {sortableItems.map((item, i) => (
        <button key={item.id || i} type="button" onClick={() => onChange(i, 'Changed')}>
          {item.title}
        </button>
      ))}
      <button type="button" onClick={() => onRemove(0)}>Remove First Sortable</button>
    </div>
  )
}))

vi.mock('@dnd-kit/core', () => ({
  closestCorners: {},
  DndContext: ({ children }) => <div>{children}</div>,
  KeyboardSensor: function KeyboardSensor() {},
  PointerSensor: function PointerSensor() {},
  TouchSensor: function TouchSensor() {},
  useSensor: () => ({}),
  useSensors: () => []
}))

vi.mock('@dnd-kit/sortable', () => ({
  sortableKeyboardCoordinates: vi.fn()
}))

const baseFormProps = {
  editingQuestionId: null,
  questionType: 'true_false',
  onQuestionTypeChange: vi.fn(),
  questionText: 'Question text',
  setQuestionText: vi.fn(),
  timeLimit: '',
  setTimeLimit: vi.fn(),
  showCodeInput: false,
  onToggleCodeInput: vi.fn(),
  codeLanguage: 'python',
  setCodeLanguage: vi.fn(),
  codeSnippet: '',
  setCodeSnippet: vi.fn(),
  answer: '',
  setAnswer: vi.fn(),
  options: ['A', 'B'],
  handleOptionChange: vi.fn(),
  correctAnswerIndex: 0,
  setCorrectAnswerIndex: vi.fn(),
  handleRemoveOption: vi.fn(),
  handleAddOption: vi.fn(),
  correctAnswers: ['x'],
  handleCorrectAnswerChange: vi.fn(),
  handleRemoveCorrectAnswer: vi.fn(),
  handleAddCorrectAnswer: vi.fn(),
  sortableItems: [{ id: '1', title: 'First' }, { id: '2', title: 'Second' }],
  handleDragEnd: vi.fn(),
  handleRemoveSortableItem: vi.fn(),
  handleSortableItemChange: vi.fn(),
  handleAddSortableItem: vi.fn(),
  error: '',
  creating: false,
  handleCreate: vi.fn((e) => e.preventDefault()),
  onCancel: vi.fn()
}

describe('ActivitySections', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Element.prototype.scrollIntoView = vi.fn()
  })

  it('renders ActivityMetaHeader with fallback and meta details', () => {
    const onBack = vi.fn()
    const { rerender } = render(<ActivityMetaHeader activityId={10} activityMeta={null} onBack={onBack} />)
    expect(screen.getByText('Activity #10')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /back to dashboard/i }))
    expect(onBack).toHaveBeenCalledTimes(1)

    rerender(
      <ActivityMetaHeader
        activityId={10}
        activityMeta={{
          title: 'My Activity',
          owner_username: 'owner',
          visibility: 'shared',
          access_type: 'edit',
          category: { name: 'Math' }
        }}
        onBack={onBack}
      />
    )
    expect(screen.getByText('My Activity')).toBeInTheDocument()
    expect(screen.getByText('owner')).toBeInTheDocument()
    expect(screen.getByText('shared')).toBeInTheDocument()
    expect(screen.getByText('edit')).toBeInTheDocument()
    expect(screen.getByText('Math')).toBeInTheDocument()
  })

  it('renders and interacts with ActivitySettingsSection branches', () => {
    const handlers = {
      setActivityTitle: vi.fn(),
      setVisibility: vi.fn(),
      handleRemoveCollaborator: vi.fn(),
      setCollaboratorQuery: vi.fn(),
      handleAddCollaborator: vi.fn(),
      setCategoryInput: vi.fn(),
      setNewCategoryInput: vi.fn(),
      handleSaveActivitySettings: vi.fn((e) => e.preventDefault())
    }

    const { rerender } = render(
      <ActivitySettingsSection
        activityTitle="Quiz 1"
        setActivityTitle={handlers.setActivityTitle}
        visibility="private"
        setVisibility={handlers.setVisibility}
        selectedCollaborators={[]}
        handleRemoveCollaborator={handlers.handleRemoveCollaborator}
        collaboratorQuery=""
        setCollaboratorQuery={handlers.setCollaboratorQuery}
        searchingCollaborators={false}
        collaboratorResults={[]}
        handleAddCollaborator={handlers.handleAddCollaborator}
        categoryInput=""
        setCategoryInput={handlers.setCategoryInput}
        allCategories={[{ id: 1, name: 'Math' }]}
        newCategoryInput=""
        setNewCategoryInput={handlers.setNewCategoryInput}
        savingSettings={false}
        settingsMessage=""
        handleSaveActivitySettings={handlers.handleSaveActivitySettings}
      />
    )

    expect(screen.getByText(/No collaborators selected yet/i)).toBeInTheDocument()
    const titleInput = screen.getAllByRole('textbox')[0]
    fireEvent.change(titleInput, { target: { value: 'New title' } })
    expect(handlers.setActivityTitle).toHaveBeenCalled()
    fireEvent.submit(screen.getByRole('button', { name: /save activity settings/i }).closest('form'))
    expect(handlers.handleSaveActivitySettings).toHaveBeenCalled()

    rerender(
      <ActivitySettingsSection
        activityTitle="Quiz 1"
        setActivityTitle={handlers.setActivityTitle}
        visibility="shared"
        setVisibility={handlers.setVisibility}
        selectedCollaborators={['alice']}
        handleRemoveCollaborator={handlers.handleRemoveCollaborator}
        collaboratorQuery="al"
        setCollaboratorQuery={handlers.setCollaboratorQuery}
        searchingCollaborators={false}
        collaboratorResults={[{ id: 2, username: 'alex' }]}
        handleAddCollaborator={handlers.handleAddCollaborator}
        categoryInput="__new__"
        setCategoryInput={handlers.setCategoryInput}
        allCategories={[{ id: 1, name: 'Math' }]}
        newCategoryInput="Fresh"
        setNewCategoryInput={handlers.setNewCategoryInput}
        savingSettings={true}
        settingsMessage="Saved"
        handleSaveActivitySettings={handlers.handleSaveActivitySettings}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: '×' }))
    expect(handlers.handleRemoveCollaborator).toHaveBeenCalledWith('alice')
    fireEvent.click(screen.getByRole('button', { name: 'alex' }))
    expect(handlers.handleAddCollaborator).toHaveBeenCalledWith('alex')
    expect(screen.getByPlaceholderText(/Enter new category/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled()
    expect(screen.getByText('Saved')).toBeInTheDocument()

    rerender(
      <ActivitySettingsSection
        activityTitle="Quiz 1"
        setActivityTitle={handlers.setActivityTitle}
        visibility="shared"
        setVisibility={handlers.setVisibility}
        selectedCollaborators={['alice']}
        handleRemoveCollaborator={handlers.handleRemoveCollaborator}
        collaboratorQuery="zz"
        setCollaboratorQuery={handlers.setCollaboratorQuery}
        searchingCollaborators={false}
        collaboratorResults={[]}
        handleAddCollaborator={handlers.handleAddCollaborator}
        categoryInput=""
        setCategoryInput={handlers.setCategoryInput}
        allCategories={[]}
        newCategoryInput=""
        setNewCategoryInput={handlers.setNewCategoryInput}
        savingSettings={false}
        settingsMessage=""
        handleSaveActivitySettings={handlers.handleSaveActivitySettings}
      />
    )
    expect(screen.getByText(/No matching users found/i)).toBeInTheDocument()
  })

  it('renders ActivityQuestionFormSection for each question type and actions', () => {
    const { rerender } = render(<ActivityQuestionFormSection {...baseFormProps} />)
    expect(screen.getByText('Create New Question')).toBeInTheDocument()
    expect(screen.getByText(/Answer \(True\/False\)/i)).toBeInTheDocument()
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'mcq' } })
    expect(baseFormProps.onQuestionTypeChange).toHaveBeenCalledWith('mcq')
    fireEvent.click(screen.getByRole('button', { name: /\+ Attach Code Snippet/i }))
    expect(baseFormProps.onToggleCodeInput).toHaveBeenCalled()

    rerender(
      <ActivityQuestionFormSection
        {...baseFormProps}
        editingQuestionId={4}
        questionType="mcq"
        options={['A', 'B', 'C']}
        showCodeInput
      />
    )
    expect(screen.getByText('Edit Question')).toBeInTheDocument()
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    fireEvent.change(screen.getByPlaceholderText('Option 1'), { target: { value: 'A1' } })
    expect(baseFormProps.handleOptionChange).toHaveBeenCalled()
    fireEvent.click(screen.getAllByText('Remove')[0])
    expect(baseFormProps.handleRemoveOption).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /^Add Option$/i }))
    expect(baseFormProps.handleAddOption).toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('radio')[1])
    expect(baseFormProps.setCorrectAnswerIndex).toHaveBeenCalledWith(1)

    rerender(
      <ActivityQuestionFormSection
        {...baseFormProps}
        questionType="text"
        correctAnswers={['yes', 'sure']}
      />
    )
    fireEvent.change(screen.getByPlaceholderText(/Acceptable answer 1/i), { target: { value: 'maybe' } })
    expect(baseFormProps.handleCorrectAnswerChange).toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('button', { name: /remove/i })[0])
    expect(baseFormProps.handleRemoveCorrectAnswer).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /^Add Answer$/i }))
    expect(baseFormProps.handleAddCorrectAnswer).toHaveBeenCalled()

    rerender(
      <ActivityQuestionFormSection
        {...baseFormProps}
        questionType="ordering"
        error="Bad data"
        creating={true}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /Remove First Sortable/i }))
    expect(baseFormProps.handleRemoveSortableItem).toHaveBeenCalledWith(0)
    fireEvent.click(screen.getByRole('button', { name: /^First$/i }))
    expect(baseFormProps.handleSortableItemChange).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /^Add Option$/i }))
    expect(baseFormProps.handleAddSortableItem).toHaveBeenCalled()
    expect(screen.getByText('Bad data')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Saving.../i })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }))
    expect(baseFormProps.onCancel).toHaveBeenCalled()
  })

  it('renders ActivityQuestionsSection states and edit actions', () => {
    const handlers = {
      loadActivity: vi.fn(),
      handleMoveUp: vi.fn(),
      handleMoveDown: vi.fn(),
      handleEditClick: vi.fn(),
      handleDelete: vi.fn()
    }
    const base = {
      loadActivity: handlers.loadActivity,
      canEditActivity: true,
      handleMoveUp: handlers.handleMoveUp,
      handleMoveDown: handlers.handleMoveDown,
      handleEditClick: handlers.handleEditClick,
      handleDelete: handlers.handleDelete
    }

    const { rerender } = render(
      <ActivityQuestionsSection
        {...base}
        questions={[]}
        loading={true}
      />
    )
    expect(screen.getByText(/Loading questions/i)).toBeInTheDocument()

    rerender(
      <ActivityQuestionsSection
        {...base}
        questions={[]}
        loading={false}
      />
    )
    expect(screen.getByText(/No questions yet/i)).toBeInTheDocument()

    const questions = [
      { id: 1, question_text: 'TF', question_type: 'true_false', answer: true },
      { id: 2, question_text: 'Text Q', question_type: 'text', correct_answers: [] },
      { id: 3, question_text: 'MCQ Q', question_type: 'mcq', options: ['X', 'Y'], correct_answer_index: 1 },
      { id: 4, question_text: 'Order Q', question_type: 'ordering', sortable_items: ['A', 'B'] }
    ]

    rerender(
      <ActivityQuestionsSection
        {...base}
        questions={questions}
        loading={false}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /Refresh/i }))
    expect(handlers.loadActivity).toHaveBeenCalled()
    expect(screen.getByText(/Type: True\/False/i)).toBeInTheDocument()
    expect(screen.getByText(/Type: Text Response/i)).toBeInTheDocument()
    expect(screen.getByText(/Type: Multiple Choice/i)).toBeInTheDocument()
    expect(screen.getByText(/Type: Ordering/i)).toBeInTheDocument()
    expect(screen.getByText(/Answer: True/i)).toBeInTheDocument()
    expect(screen.getByText(/manual grading required/i)).toBeInTheDocument()
    expect(screen.getByText(/✓ \(Correct\)/i)).toBeInTheDocument()

    const upButtons = screen.getAllByRole('button', { name: '↑' })
    const downButtons = screen.getAllByRole('button', { name: '↓' })
    expect(upButtons[0]).toBeDisabled()
    expect(downButtons[questions.length - 1]).toBeDisabled()
    fireEvent.click(upButtons[1])
    expect(handlers.handleMoveUp).toHaveBeenCalledWith(1)
    fireEvent.click(downButtons[1])
    expect(handlers.handleMoveDown).toHaveBeenCalledWith(1)

    const editButtons = screen.getAllByRole('button', { name: /edit/i })
    const deleteButtons = screen.getAllByRole('button', { name: /delete/i })
    fireEvent.click(editButtons[0])
    expect(handlers.handleEditClick).toHaveBeenCalledWith(questions[0])
    fireEvent.click(deleteButtons[0])
    expect(handlers.handleDelete).toHaveBeenCalledWith(1)
  })
})
