import { QRCodeSVG } from 'qrcode.react'
import CountdownTimer from '../CountdownTimer'

function LivePollHeader({ roomCode, status }) {
  const joinUrl = `${window.location.origin}/join/${roomCode}`

  return (
    <div className="live-poll-header-container">
      <div className="header-info-group">
        <h3>Room: <span className="highlight">{roomCode}</span></h3>
        <p className="status-badge">{status}</p>
      </div>

      <div className="qr-section">
        <QRCodeSVG 
          value={joinUrl} 
          size={80} 
          level="H"
          includeMargin={false} 
        />
        <small>Scan to Join</small>
      </div>
    </div>
  )
}

function LivePollTimer({ questionId, timeLimit, onTimeUp }) {
  if (!timeLimit) {
    return null
  }

  return (
    <div className="live-poll-timer-wrapper" style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
      <CountdownTimer
        key={`${questionId}-${timeLimit}`}
        initialSeconds={timeLimit}
        onTimeUp={onTimeUp}
      />
    </div>
  )
}

function LivePollWaitingState({
  isTeacher,
  activityId,
  questions,
  isStartingQuestion,
  currentQuestionIndex,
  teacherError,
  onStartFirstQuestion
}) {
  return (
    <div className="loader">
      {isTeacher ? (
        <>
          {!activityId ? (
            <p>Loading session activity...</p>
          ) : questions.length > 0 ? (
            <>
              <p>Participants are joining. Click &quot;Start First Question&quot; to begin the quiz.</p>
              <button
                type="button"
                onClick={onStartFirstQuestion}
                disabled={isStartingQuestion || currentQuestionIndex >= questions.length}
                className="btn-success btn-lg mt-md"
              >
                {isStartingQuestion ? 'Starting...' : 'Start First Question'}
              </button>
              {teacherError ? <p className="error-text">{teacherError}</p> : null}
            </>
          ) : (
            <p>No questions found in this activity. Create questions in Activity first.</p>
          )}
        </>
      ) : (
        <p>The session will begin shortly. Stay tuned!</p>
      )}
    </div>
  )
}

function LivePollLeaveControls({ isHosting, onEndSession, onLeaveSession }) {
  return (
    <div className="flex-row gap-md mt-lg" style={{ justifyContent: 'center' }}>
      {isHosting ? (
        <button
          className="btn-danger btn-lg"
          onClick={onEndSession}
        >
          End Session
        </button>
      ) : (
        <button
          onClick={onLeaveSession}
          className="btn-secondary btn-lg"
        >
          Leave Session
        </button>
      )}
    </div>
  )
}

export {
  LivePollHeader,
  LivePollLeaveControls,
  LivePollTimer,
  LivePollWaitingState
}