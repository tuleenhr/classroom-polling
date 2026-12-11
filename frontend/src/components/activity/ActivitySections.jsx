import { closestCorners, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'

import CodeQuestion from '../CodeQuestion'
import Latex from '../Latex'
import { OrderingQuestion } from '../OrderingQuestion'
import { useEffect, useRef} from 'react'


const getQuestionTypeLabel = (questionType) => {
  if (questionType === 'mcq') return 'Multiple Choice'
  if (questionType === 'true_false') return 'True/False'
  if (questionType === 'text') return 'Text Response'
  return 'Ordering'
}

function ActivityMetaHeader({ activityId, activityMeta, onBack }) {
  return (
    <div className="activity-header mb-lg">
      <div>
        <h2>{activityMeta?.title || `Activity #${activityId}`}</h2>
        {activityMeta && (
          <div className="activity-meta text-muted mt-sm">
            <p>
              Owner: <span className="activity-meta-value">{activityMeta.owner_username}</span> |
              {' '}Visibility: <span className="activity-meta-value">{activityMeta.visibility}</span> |
              {' '}Access: <span className="activity-meta-value">{activityMeta.access_type}</span>
            </p>
            <p className="activity-meta-secondary">
              Category: <span className="activity-meta-value">{activityMeta.category?.name || 'Uncategorised'}</span>
            </p>
          </div>
        )}
      </div>
      <button className="btn-secondary" type="button" onClick={onBack}>
        Back to Dashboard
      </button>
    </div>
  )
}

function ActivitySettingsSection({
  activityTitle,
  setActivityTitle,
  visibility,
  setVisibility,
  selectedCollaborators,
  handleRemoveCollaborator,
  collaboratorQuery,
  setCollaboratorQuery,
  searchingCollaborators,
  collaboratorResults,
  handleAddCollaborator,
  categoryInput,
  setCategoryInput,
  allCategories,
  newCategoryInput,
  setNewCategoryInput,
  savingSettings,
  settingsMessage,
  handleSaveActivitySettings
}) {
  return (
    <section className="dashboard-card activity-section mb-lg">
      <h3 className="mb-md">Activity Settings</h3>
      <form onSubmit={handleSaveActivitySettings} className="flex-col gap-md">
        <div>
          <label className="form-label activity-field-label">Title</label>
          <input
            type="text"
            className="input-field"
            value={activityTitle}
            onChange={(event) => setActivityTitle(event.target.value)}
          />
        </div>

        <div>
          <label className="form-label activity-field-label">Visibility</label>
          <select
            className="input-field"
            value={visibility}
            onChange={(event) => setVisibility(event.target.value)}
          >
            <option value="private">Private</option>
            <option value="shared">Shared</option>
            <option value="public">Public</option>
          </select>
        </div>

        <div>
          <label className="form-label activity-field-label">Collaborators</label>
          <div className="activity-collaborators mb-sm">
            {selectedCollaborators.length === 0 ? (
              <span className="activity-small-text text-muted">No collaborators selected yet.</span>
            ) : (
              selectedCollaborators.map((username) => (
                <span key={username} className="activity-collaborator-pill">
                  {username}
                  <button
                    type="button"
                    className="activity-collaborator-remove"
                    onClick={() => handleRemoveCollaborator(username)}
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>

          <input
            type="text"
            className="input-field"
            value={collaboratorQuery}
            onChange={(event) => setCollaboratorQuery(event.target.value)}
            placeholder="Search usernames"
          />

          {searchingCollaborators && (
            <p className="activity-small-text text-muted mt-sm">
              Searching users...
            </p>
          )}

          {!searchingCollaborators && collaboratorQuery.trim() && collaboratorResults.length > 0 && (
            <div className="activity-search-results">
              {collaboratorResults.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  className="activity-search-result"
                  onClick={() => handleAddCollaborator(user.username)}
                >
                  {user.username}
                </button>
              ))}
            </div>
          )}

          {!searchingCollaborators && collaboratorQuery.trim() && collaboratorResults.length === 0 && (
            <p className="activity-small-text text-muted mt-sm">
              No matching users found.
            </p>
          )}
        </div>

        <div>
          <label className="form-label activity-field-label">Category</label>
          <select
            className="input-field"
            value={categoryInput}
            onChange={(event) => setCategoryInput(event.target.value)}
          >
            <option value="">-- Select a category --</option>
            {allCategories.map((category) => (
              <option key={category.id} value={category.name}>
                {category.name}
              </option>
            ))}
            <option value="__new__">Create new category...</option>
            <option value="__none__">Remove category</option>
          </select>

          {categoryInput === '__new__' && (
            <input
              type="text"
              className="input-field mt-sm"
              value={newCategoryInput}
              onChange={(event) => setNewCategoryInput(event.target.value)}
              placeholder="Enter new category"
            />
          )}
        </div>

        <button className="btn-primary activity-fit-button" type="submit" disabled={savingSettings}>
          {savingSettings ? 'Saving...' : 'Save Activity Settings'}
        </button>

        {settingsMessage && <p className="activity-success-message">{settingsMessage}</p>}
      </form>
    </section>
  )
}

function ActivityQuestionFormSection({
  editingQuestionId,
  questionType,
  onQuestionTypeChange,
  questionText,
  setQuestionText,
  timeLimit,
  setTimeLimit,
  showCodeInput,
  onToggleCodeInput,
  codeLanguage,
  setCodeLanguage,
  codeSnippet,
  setCodeSnippet,
  answer,
  setAnswer,
  options,
  handleOptionChange,
  correctAnswerIndex,
  setCorrectAnswerIndex,
  handleRemoveOption,
  handleAddOption,
  correctAnswers,
  handleCorrectAnswerChange,
  handleRemoveCorrectAnswer,
  handleAddCorrectAnswer,
  sortableItems,
  handleDragEnd,
  handleRemoveSortableItem,
  handleSortableItemChange,
  handleAddSortableItem,
  error,
  creating,
  handleCreate,
  onCancel
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const editQuestionRef = useRef(null); 

  useEffect(() => {
    if (editingQuestionId && editQuestionRef.current) {
      editQuestionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  }, [editingQuestionId]);

  return (
    <section className="dashboard-card activity-section activity-section-primary mb-lg" ref={editQuestionRef}> 
      <h3 className="mb-md">{editingQuestionId ? 'Edit Question' : 'Create New Question'}</h3>
      <form onSubmit={handleCreate} className="flex-col gap-md">
        <div>
          <label className="form-label activity-field-label">Question Type</label>
          <select
            className="input-field"
            value={questionType}
            onChange={(event) => onQuestionTypeChange(event.target.value)}
          >
            <option value="true_false">True/False</option>
            <option value="mcq">Multiple Choice</option>
            <option value="text">Text Response</option>
            <option value="ordering">Ordering</option>
          </select>
        </div>

        <div>
          <label className="form-label activity-field-label">Question Text</label>
          <textarea
            className="input-field"
            value={questionText}
            onChange={(event) => setQuestionText(event.target.value)}
            placeholder="Enter your question. Use $x^2$ for inline math, and $$x=\frac{1}{2}$$ for block math."
            required
            rows="4"
          />
        </div>

        <div>
          <label className="form-label activity-field-label">
            Time Limit (Seconds) - Optional
          </label>
          <input
            type="number"
            className="input-field"
            value={timeLimit}
            onChange={(event) => setTimeLimit(event.target.value)}
            placeholder="e.g. 30 (Leave blank for no limit)"
            min="5"
          />
        </div>

        <div className="flex-col gap-sm">
          <button
            type="button"
            className="btn-secondary activity-fit-button"
            onClick={onToggleCodeInput}
          >
            {showCodeInput ? '− Remove Code Snippet' : '+ Attach Code Snippet'}
          </button>

          {showCodeInput && (
            <div className="activity-subsection mt-sm">
              <div className="mb-sm">
                <label className="form-label activity-field-label">Code Language (Optional)</label>
                <select
                  className="input-field"
                  value={codeLanguage}
                  onChange={(event) => setCodeLanguage(event.target.value)}
                >
                  <option value="python">Python</option>
                  <option value="javascript">JavaScript</option>
                  <option value="java">Java</option>
                  <option value="sql">SQL</option>
                  <option value="cpp">C++</option>
                </select>
              </div>

              <div>
                <label className="form-label activity-field-label">Code Snippet</label>
                <textarea
                  className="input-field activity-code-textarea"
                  value={codeSnippet}
                  onChange={(event) => setCodeSnippet(event.target.value)}
                  placeholder="Paste your code here..."
                />
              </div>
            </div>
          )}
        </div>

        {questionType === 'true_false' ? (
          <div>
            <label className="form-label activity-field-label">Answer (True/False)</label>
            <select
              className="input-field"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
            >
              <option value="">Select answer...</option>
              <option value="true">True</option>
              <option value="false">False</option>
            </select>
          </div>
        ) : questionType === 'mcq' ? (
          <div>
            <label className="form-label activity-field-label">Options (at least 2 required)</label>
            <div className="flex-col gap-sm">
              {options.map((option, index) => (
                <div key={index} className="activity-option-row">
                  <input
                    type="text"
                    className="input-field activity-option-input"
                    value={option}
                    onChange={(event) => handleOptionChange(index, event.target.value)}
                    placeholder={`Option ${index + 1}`}
                  />
                  <label className="activity-option-choice">
                    <input
                      type="radio"
                      name="correctAnswer"
                      checked={correctAnswerIndex === index}
                      onChange={() => setCorrectAnswerIndex(index)}
                      disabled={option.trim() === ''}
                    />
                    <span className="activity-small-text">Correct</span>
                  </label>
                  {options.length > 2 && (
                    <button
                      type="button"
                      className="btn-danger activity-compact-button"
                      onClick={() => handleRemoveOption(index)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn-secondary mt-sm activity-fit-button"
              onClick={handleAddOption}
            >
              Add Option
            </button>
          </div>
        ) : questionType === 'text' ? (
          <div>
            <label className="form-label activity-field-label">Acceptable Answers (Optional)</label>
            <p className="activity-caption text-muted mb-sm">
              Max 10 accepted answers. Answers match case-insensitively. 500 characters max per answer.
            </p>
            <div className="flex-col gap-sm">
              {correctAnswers.map((item, index) => (
                <div key={index} className="activity-option-row">
                  <input
                    type="text"
                    className="input-field activity-option-input"
                    value={item}
                    onChange={(event) => handleCorrectAnswerChange(index, event.target.value)}
                    placeholder={`Acceptable answer ${index + 1}`}
                    maxLength={500}
                  />
                  {correctAnswers.length > 1 && (
                    <button
                      type="button"
                      className="btn-danger activity-compact-button"
                      onClick={() => handleRemoveCorrectAnswer(index)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
            {correctAnswers.length < 10 && (
              <button
                type="button"
                className="btn-secondary mt-sm activity-fit-button"
                onClick={handleAddCorrectAnswer}
              >
                Add Answer
              </button>
            )}
          </div>
        ) : (
          <div>
            <label className="form-label activity-field-label">
              Drag and drop the options into the correct order (at least two required)
            </label>
            <div className="activity-subsection mt-sm">
              <DndContext sensors={sensors} onDragEnd={handleDragEnd} collisionDetection={closestCorners}>
                <OrderingQuestion
                  sortableItems={sortableItems}
                  onRemove={handleRemoveSortableItem}
                  onChange={handleSortableItemChange}
                />
              </DndContext>
            </div>
            <button
              type="button"
              className="btn-secondary mt-sm activity-fit-button"
              onClick={handleAddSortableItem}
            >
              Add Option
            </button>
          </div>
        )}

        <div className="activity-form-actions mt-md">
          {error && <div className="activity-error-message activity-form-error">{error}</div>}
          <button type="submit" className="btn-primary" disabled={creating}>
            {creating ? 'Saving...' : editingQuestionId ? 'Save Changes' : 'Create Question'}
          </button>
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}

function ActivityQuestionsSection({
  questions,
  loadActivity,
  loading,
  canEditActivity,
  handleMoveUp,
  handleMoveDown,
  handleEditClick,
  handleDelete
}) {
  return (
    <section className="dashboard-section mt-lg">
      <div className="activity-questions-header mb-md">
        <h3>Questions in this Activity ({questions.length})</h3>
        <button className="btn-secondary" onClick={loadActivity} disabled={loading}>
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {loading && questions.length === 0 ? (
        <p className="text-muted">Loading questions...</p>
      ) : questions.length === 0 ? (
        <p className="text-muted">No questions yet. Create your first question above!</p>
      ) : (
        <div className="flex-col gap-md">
          {questions.map((question, index) => (
            <div key={question.id} className="dashboard-card activity-question-card">
              <div className="activity-question-layout">
                <div className="activity-question-content">
                  <p className="activity-question-title">
                    <Latex>{question.question_text}</Latex>
                  </p>

                  <CodeQuestion question={question} />

                  <p className="activity-question-meta text-muted">
                    Type: {getQuestionTypeLabel(question.question_type)} | Question ID: {question.id}
                  </p>

                  {question.question_type === 'true_false' && question.answer !== null && question.answer !== undefined && (
                    <p className="activity-question-answer text-success">
                      Answer: {question.answer ? 'True' : 'False'}
                    </p>
                  )}

                  {question.question_type === 'text' && (
                    <div className="mt-sm">
                      <p className="activity-question-label">Acceptable Answers:</p>
                      {question.correct_answers && question.correct_answers.length > 0 ? (
                        <ul className="activity-question-list">
                          {question.correct_answers.map((item, answerIndex) => (
                            <li key={answerIndex}>
                              <Latex>{item}</Latex>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="activity-question-meta text-muted">
                          No correct answers set - manual grading required
                        </p>
                      )}
                    </div>
                  )}

                  {question.question_type === 'mcq' && question.options && question.options.length > 0 && (
                    <div className="mt-sm">
                      <p className="activity-question-label">Options:</p>
                      <ul className="activity-question-list">
                        {question.options.map((option, optionIndex) => (
                          <li
                            key={optionIndex}
                            className={optionIndex === question.correct_answer_index ? 'activity-question-correct-option' : ''}
                          >
                            <Latex>{option}</Latex> {optionIndex === question.correct_answer_index && '✓ (Correct)'}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {question.question_type === 'ordering' && (
                    <div className="mt-sm">
                      <p className="activity-question-label text-success">Items in correct order:</p>
                      <ul className="activity-question-list">
                        {(question.sortable_items || []).map((item, itemIndex) => (
                          <li key={`${item}-${itemIndex}`}>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {canEditActivity && (
                  <div className="activity-question-actions">
                    <div className="flex-row gap-sm">
                      <button
                        type="button"
                        className="btn-secondary activity-icon-button"
                        onClick={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                          if (index !== 0) handleMoveUp(index)
                        }}
                        disabled={index === 0}
                        title="Move up"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn-secondary activity-icon-button"
                        onClick={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                          if (index !== questions.length - 1) handleMoveDown(index)
                        }}
                        disabled={index === questions.length - 1}
                        title="Move down"
                      >
                        ↓
                      </button>
                    </div>

                    <button className="btn-success activity-action-button" onClick={() => handleEditClick(question)}>
                      Edit
                    </button>
                    <button className="btn-danger activity-action-button" onClick={() => handleDelete(question.id)}>
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export {
  ActivityMetaHeader,
  ActivityQuestionFormSection,
  ActivityQuestionsSection,
  ActivitySettingsSection
}