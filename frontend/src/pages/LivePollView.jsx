import {
  LiveLeaderboardCard,
  LiveQuestionCard,
  LiveScoreCard,
  ParticipantListCard
} from '../components/live-poll/LivePollPanels'
import {
  LivePollHeader,
  LivePollLeaveControls,
  LivePollTimer,
  LivePollWaitingState
} from '../components/live-poll/LivePollPageSections'
import { useLivePollSession } from '../hooks/useLivePollSession'
import './styles/LivePollView.css'

const LivePollView = ({ roomCode, participantId, onLeave }) => {
  const {
    isTeacher,
    isHosting,
    currentQuestion,
    status,
    participants,
    participantsError,
    questions,
    currentQuestionIndex,
    questionHistory,
    activityId,
    teacherError,
    isStartingQuestion,
    answer,
    setAnswer,
    submitMessage,
    isSubmitting,
    hasSubmitted,
    responseCount,
    score,
    orderingItems,
    setOrderingItems,
    statistics,
    showStatistics,
    leaderboard,
    showLeaderboard,
    pendingNextQuestionId,
    isTimeUp,
    setIsTimeUp,
    handlePreviousQuestion,
    handleNextQuestion,
    handleSubmitAnswer,
    handleToggleStatistics,
    handleShowNextQuestion,
    handleLeave,
    handleEndSession
  } = useLivePollSession({ roomCode, participantId, onLeave })

  return (
    <div className="live-poll-container">
      <LivePollHeader roomCode={roomCode} status={status} />

      {showLeaderboard && leaderboard ? (
        <LiveLeaderboardCard
          leaderboard={leaderboard}
          isTeacher={isTeacher}
          isStartingQuestion={isStartingQuestion}
          pendingNextQuestionId={pendingNextQuestionId}
          onShowNextQuestion={handleShowNextQuestion}
          teacherError={teacherError}
          roomCode={roomCode}
        />
      ) : null}

      {!showLeaderboard && currentQuestion ? (
        <>
          <LivePollTimer
            questionId={currentQuestion.id}
            timeLimit={currentQuestion.time_limit}
            onTimeUp={() => setIsTimeUp(true)}
          />

          <LiveQuestionCard
            currentQuestion={currentQuestion}
            questions={questions}
            isTeacher={isTeacher}
            responseCount={responseCount}
            showStatistics={showStatistics}
            statistics={statistics}
            handlePreviousQuestion={handlePreviousQuestion}
            handleNextQuestion={handleNextQuestion}
            isStartingQuestion={isStartingQuestion}
            questionHistory={questionHistory}
            currentQuestionIndex={currentQuestionIndex}
            handleToggleStatistics={handleToggleStatistics}
            teacherError={teacherError}
            answer={answer}
            setAnswer={setAnswer}
            hasSubmitted={hasSubmitted}
            isSubmitting={isSubmitting}
            handleSubmitAnswer={handleSubmitAnswer}
            submitMessage={submitMessage}
            orderingItems={orderingItems}
            setOrderingItems={setOrderingItems}
            isTimeUp={isTimeUp}
          />
        </>
      ) : null}

      {!isTeacher && score && <LiveScoreCard score={score} />}

      {!currentQuestion && !score && (
        <LivePollWaitingState
          isTeacher={isTeacher}
          activityId={activityId}
          questions={questions}
          isStartingQuestion={isStartingQuestion}
          currentQuestionIndex={currentQuestionIndex}
          teacherError={teacherError}
          onStartFirstQuestion={handleNextQuestion}
        />
      )}
      <ParticipantListCard
        participants={participants}
        participantId={participantId}
        participantsError={participantsError}
      />
      <LivePollLeaveControls
        isHosting={isHosting}
        onEndSession={handleEndSession}
        onLeaveSession={handleLeave}
      />
    </div>
  )
}

export default LivePollView