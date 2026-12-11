import CodeQuestion from '../CodeQuestion'
import Latex from '../Latex'
import StatisticsDistribution from './StatisticsDistribution'
import StudentAnswerInput from './StudentAnswerInput'
import { useEffect } from 'react'

const StatisticsCard = ({ currentQuestion, statistics, total }) => (
  <div className="mt-md dashboard-card live-poll-stats-card">
    <h4 className="mb-sm text-center live-poll-stats-title">Answer Distribution</h4>
    <StatisticsDistribution question={currentQuestion} stats={statistics} total={total} />
  </div>
)

function LiveQuestionCard({
  currentQuestion,
  questions,
  isTeacher,
  responseCount,
  showStatistics,
  statistics,
  handlePreviousQuestion,
  handleNextQuestion,
  isStartingQuestion,
  questionHistory,
  currentQuestionIndex,
  handleToggleStatistics,
  teacherError,
  answer,
  setAnswer,
  hasSubmitted,
  isSubmitting,
  isTimeUp,
  handleSubmitAnswer,
  submitMessage,
  orderingItems,
  setOrderingItems
}) {
  if (!currentQuestion) {
    return null
  }

  const questionNumber = questions.findIndex((question) => question.id === currentQuestion.id) + 1
  return (
    <div className="question-card">
      <div className="question-counter">
        {isTeacher ? (
        <p>
          Question {questionNumber} of {questions.length}
        </p>) : (
        <p>
          Question {currentQuestion.id}
        </p>)}
      </div>

      <h4><Latex>{currentQuestion.text}</Latex></h4>

      {currentQuestion.code_snippet ? <CodeQuestion question={currentQuestion} /> : null}

      {isTeacher ? (
        <div className="teacher-controls">
          <p className="response-counter">
            Responses: {responseCount.answered} / {responseCount.total}
          </p>

          {showStatistics && statistics ? (
            statistics.total_responses > 0 ? (
              <StatisticsCard currentQuestion={currentQuestion} statistics={statistics} total={responseCount.total} />
            ) : (
              <div className="mt-md mb-md dashboard-card text-center live-poll-stats-card">
                <p className="text-muted">No responses yet</p>
              </div>
            )
          ) : null}

          <div className="flex-row gap-md justify-center flex-wrap">
            <button
              type="button"
              onClick={handlePreviousQuestion}
              disabled={isStartingQuestion || questionHistory.length <= 1}
              className="btn-secondary btn-lg"
            >
              Previous Question
            </button>
            <button
              type="button"
              onClick={handleNextQuestion}
              disabled={isStartingQuestion}
              className="btn-success btn-lg"
            >
              {isStartingQuestion ? 'Starting...' : currentQuestionIndex >= questions.length ? 'All Questions Done' : 'Next Question'}
            </button>
            <button
              type="button"
              onClick={handleToggleStatistics}
              disabled={!currentQuestion}
              className={`btn-lg ${showStatistics ? 'btn-secondary' : 'btn-primary'}`}
            >
              {showStatistics ? 'Hide Responses' : 'Show Responses'}
            </button>
          </div>

          {teacherError ? <p className="error-text">{teacherError}</p> : null}
        </div>
      ) : (
        <>
          <StudentAnswerInput
            currentQuestion={currentQuestion}
            answer={answer}
            setAnswer={setAnswer}
            hasSubmitted={hasSubmitted}
            orderingItems={orderingItems}
            setOrderingItems={setOrderingItems}
            isTimeUp={isTimeUp}
          />

          <button
            type="button"
            onClick={handleSubmitAnswer}
            disabled={isSubmitting || hasSubmitted || isTimeUp}
            className={`mt-md btn-lg live-poll-submit-button ${hasSubmitted ? 'btn-success' : 'btn-primary'}`}
          >
            {hasSubmitted ? 'Submitted' : isTimeUp ? 'Time Expired' : 'Submit Answer'}
          </button>

          {showStatistics && statistics ? (
            statistics.total_responses > 0 ? (
              <StatisticsCard currentQuestion={currentQuestion} statistics={statistics} total={statistics.total_responses} />
            ) : (
              <div className="mt-md dashboard-card text-center live-poll-stats-card">
                <p className="text-muted">No responses yet</p>
              </div>
            )
          ) : null}

          {submitMessage ? (
            <p className={`mt-sm live-poll-submit-message ${hasSubmitted ? 'live-poll-submit-message-success' : 'text-danger'}`}>
              {submitMessage}
            </p>
          ) : null}
        </>
      )}
    </div>
  )
}

export default LiveQuestionCard
