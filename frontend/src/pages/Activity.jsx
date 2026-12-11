import { ActivityMetaHeader, ActivityQuestionFormSection, ActivityQuestionsSection, ActivitySettingsSection } from '../components/activity/ActivitySections'
import { useActivityEditor } from '../hooks/useActivityEditor'
import './styles/Activity.css'

const Activity = ({ activityId, onBack }) => {
  const {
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
  } = useActivityEditor(activityId)

  return (
    <div className="activity-container">
      <ActivityMetaHeader activityId={activityId} activityMeta={activityMeta} onBack={onBack} />

      {canManageSharing && (
        <ActivitySettingsSection
          activityTitle={settings.activityTitle}
          setActivityTitle={(value) => actions.setSettingsField('activityTitle', value)}
          visibility={settings.visibility}
          setVisibility={(value) => actions.setSettingsField('visibility', value)}
          selectedCollaborators={settings.selectedCollaborators}
          handleRemoveCollaborator={actions.handleRemoveCollaborator}
          collaboratorQuery={settings.collaboratorQuery}
          setCollaboratorQuery={(value) => actions.setSettingsField('collaboratorQuery', value)}
          searchingCollaborators={settings.searchingCollaborators}
          collaboratorResults={settings.collaboratorResults}
          handleAddCollaborator={actions.handleAddCollaborator}
          categoryInput={settings.categoryInput}
          setCategoryInput={(value) => actions.setSettingsField('categoryInput', value)}
          allCategories={settings.allCategories}
          newCategoryInput={settings.newCategoryInput}
          setNewCategoryInput={(value) => actions.setSettingsField('newCategoryInput', value)}
          savingSettings={savingSettings}
          settingsMessage={settingsMessage}
          handleSaveActivitySettings={actions.handleSaveActivitySettings}
        />
      )}

      {!canEditActivity && activityMeta && (
        <div className="dashboard-card activity-section activity-info-card">
          <p className="text-muted">
            You can browse this question set. Only the owner or collaborators can edit it, but public activities can be hosted by any signed-in user.
          </p>
        </div>
      )}

      {error && <div className="activity-error-message activity-page-error">{error}</div>}

      <div className="activity-identifier text-muted mb-lg">
        Activity ID: #{activityId}
      </div>

      {canEditActivity && !questionForm.showCreateForm ? (
        <button
          type='button'
          className="btn-primary mb-lg"
          onClick={actions.showCreateForm}
        >
          + Create a Question
        </button>
      ) : canEditActivity ? (
        <ActivityQuestionFormSection
          editingQuestionId={questionForm.editingQuestionId}
          questionType={questionForm.questionType}
          onQuestionTypeChange={actions.handleQuestionTypeChange}
          questionText={questionForm.questionText}
          setQuestionText={(value) => actions.setQuestionField('questionText', value)}
          timeLimit={questionForm.timeLimit}
          setTimeLimit={(value) => actions.setQuestionField('timeLimit', value)}
          showCodeInput={questionForm.showCodeInput}
          onToggleCodeInput={actions.toggleCodeInput}
          codeLanguage={questionForm.codeLanguage}
          setCodeLanguage={(value) => actions.setQuestionField('codeLanguage', value)}
          codeSnippet={questionForm.codeSnippet}
          setCodeSnippet={(value) => actions.setQuestionField('codeSnippet', value)}
          answer={questionForm.answer}
          setAnswer={(value) => actions.setQuestionField('answer', value)}
          options={questionForm.options}
          handleOptionChange={actions.handleOptionChange}
          correctAnswerIndex={questionForm.correctAnswerIndex}
          setCorrectAnswerIndex={(value) => actions.setQuestionField('correctAnswerIndex', value)}
          handleRemoveOption={actions.handleRemoveOption}
          handleAddOption={actions.handleAddOption}
          correctAnswers={questionForm.correctAnswers}
          handleCorrectAnswerChange={actions.handleCorrectAnswerChange}
          handleRemoveCorrectAnswer={actions.handleRemoveCorrectAnswer}
          handleAddCorrectAnswer={actions.handleAddCorrectAnswer}
          sortableItems={questionForm.sortableItems}
          handleDragEnd={actions.handleDragEnd}
          handleRemoveSortableItem={actions.handleRemoveSortableItem}
          handleSortableItemChange={actions.handleSortableItemChange}
          handleAddSortableItem={actions.handleAddSortableItem}
          error={error}
          creating={questionForm.creating}
          handleCreate={actions.handleCreate}
          onCancel={actions.hideQuestionForm}
        />
      ) : null}

      <ActivityQuestionsSection
        questions={questions}
        loadActivity={actions.loadActivity}
        loading={loading}
        canEditActivity={canEditActivity}
        handleMoveUp={actions.handleMoveUp}
        handleMoveDown={actions.handleMoveDown}
        handleEditClick={actions.handleEditClick}
        handleDelete={actions.handleDelete}
      />
    </div>
  )
}

export default Activity
