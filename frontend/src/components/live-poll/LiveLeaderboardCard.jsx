import { useNavigate } from 'react-router-dom'

import { ACCESS_TOKEN } from '../../constants.js'
import { API_BASE_URL } from '../../services/api'

const downloadLeaderboardCsv = async (roomCode) => {
  const token = window.localStorage.getItem(ACCESS_TOKEN)
  if (!token) {
    window.alert('Session expired. Please log in again.')
    return
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/responses/export-leaderboard/${roomCode}/`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'text/csv'
      }
    })

    if (!response.ok) {
      console.error('Download failed with status:', response.status)
      window.alert('Failed to download CSV. Check console for details.')
      return
    }

    const blob = await response.blob()
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `Leaderboard_${roomCode}.csv`
    document.body.appendChild(link)
    link.click()
    window.URL.revokeObjectURL(url)
    link.remove()
  } catch (err) {
    console.error('Network error:', err)
  }
}

function LiveLeaderboardCard({
  leaderboard,
  isTeacher,
  isStartingQuestion,
  pendingNextQuestionId,
  onShowNextQuestion,
  teacherError,
  roomCode
}) {
  const navigate = useNavigate()

  if (!leaderboard) {
    return null
  }

  const isFinalLeaderboard = isTeacher && !pendingNextQuestionId

  return (
    <div className="question-card">
      <h3 className="mb-md live-poll-centered-title">
        {isFinalLeaderboard ? 'Final Leaderboard' : 'Leaderboard'}
      </h3>
      <p className="text-muted live-poll-centered-subtitle">
        {leaderboard.question_text || 'Session Complete'}
      </p>

      <div className="dashboard-card live-poll-dashboard-card">
        <h4 className="mb-sm">Overall (Top 10)</h4>
        {Array.isArray(leaderboard.overall_leaderboard) && leaderboard.overall_leaderboard.length > 0 ? (
          <ol className="live-poll-ranking-list">
            {leaderboard.overall_leaderboard.map((row, index) => (
              <li key={row.participant_id || index} className="live-poll-ranking-row">
                <span><strong>{row.name}</strong></span>
                <span className="live-poll-stat-count">{row.points}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted">No scores yet.</p>
        )}
      </div>

      {isTeacher && (
        <div className="flex-col gap-md justify-center mt-md">
          {pendingNextQuestionId ? (
            <button
              type="button"
              className="btn-success btn-lg"
              disabled={isStartingQuestion}
              onClick={onShowNextQuestion}
            >
              Show Next Question
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => downloadLeaderboardCsv(roomCode)}
                className="btn-success btn-lg live-poll-download-button"
              >
                Download Leaderboard (CSV)
              </button>
              <button
                type="button"
                onClick={() => navigate('/teacher')}
                className="btn-secondary btn-lg"
              >
                Return to Dashboard
              </button>
            </>
          )}
        </div>
      )}

      {!isTeacher && (
        <p className="text-muted mt-md live-poll-centered-text">
          Waiting for the next question...
        </p>
      )}

      {teacherError ? <p className="error-text">{teacherError}</p> : null}
    </div>
  )
}

export default LiveLeaderboardCard
