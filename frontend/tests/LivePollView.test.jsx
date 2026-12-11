import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import LivePollView from '../src/pages/LivePollView'
import { useLivePollSession } from '../src/hooks/useLivePollSession'

vi.mock('../src/hooks/useLivePollSession', () => ({
  useLivePollSession: vi.fn()
}))

vi.mock('../src/components/live-poll/LivePollPanels', () => ({
  LiveLeaderboardCard: ({ onShowNextQuestion }) => (
    <div data-testid="leaderboard-card">
      <button type="button" onClick={onShowNextQuestion}>Show next</button>
    </div>
  ),
  LiveQuestionCard: ({
    setAnswer,
    setOrderingItems,
    handlePreviousQuestion,
    handleNextQuestion,
    handleToggleStatistics,
    handleSubmitAnswer
  }) => (
    <div data-testid="question-card">
      <button type="button" onClick={() => setAnswer('A')}>Set answer</button>
      <button type="button" onClick={() => setOrderingItems([{ id: '1', title: 'First' }])}>Set ordering</button>
      <button type="button" onClick={handlePreviousQuestion}>Previous</button>
      <button type="button" onClick={handleNextQuestion}>Next</button>
      <button type="button" onClick={handleToggleStatistics}>Toggle stats</button>
      <button type="button" onClick={handleSubmitAnswer}>Submit</button>
    </div>
  ),
  LiveScoreCard: ({ score }) => <div data-testid="score-card">{score.points}</div>,
  ParticipantListCard: () => <div data-testid="participants-card">Participants</div>
}))

vi.mock('../src/components/live-poll/LivePollPageSections', () => ({
  LivePollHeader: ({ roomCode, status }) => <div>{roomCode} - {status}</div>,
  LivePollLeaveControls: ({ isHosting, onEndSession, onLeaveSession }) => (
    <div data-testid="leave-controls">
      {isHosting ? (
        <button type="button" onClick={onEndSession}>End Session</button>
      ) : (
        <button type="button" onClick={onLeaveSession}>Leave Session</button>
      )}
    </div>
  ),
  LivePollTimer: ({ onTimeUp }) => (
    <div data-testid="timer">
      <button type="button" onClick={onTimeUp}>Time up</button>
    </div>
  ),
  LivePollWaitingState: ({ onStartFirstQuestion }) => (
    <div data-testid="waiting-state">
      <button type="button" onClick={onStartFirstQuestion}>Start first</button>
    </div>
  )
}))

const makeSessionState = (overrides = {}) => ({
  isTeacher: true,
  isHosting: true,
  currentQuestion: null,
  status: 'Connected',
  participants: [{ id: '1', name: 'Alex' }],
  participantsError: '',
  questions: [{ id: 1 }],
  currentQuestionIndex: 0,
  questionHistory: [],
  activityId: 10,
  teacherError: '',
  isStartingQuestion: false,
  answer: '',
  setAnswer: vi.fn(),
  submitMessage: '',
  isSubmitting: false,
  hasSubmitted: false,
  responseCount: { answered: 0, total: 0 },
  score: null,
  orderingItems: [],
  setOrderingItems: vi.fn(),
  statistics: null,
  showStatistics: false,
  leaderboard: null,
  showLeaderboard: false,
  pendingNextQuestionId: null,
  isTimeUp: false,
  setIsTimeUp: vi.fn(),
  handlePreviousQuestion: vi.fn(),
  handleNextQuestion: vi.fn(),
  handleSubmitAnswer: vi.fn(),
  handleToggleStatistics: vi.fn(),
  handleShowNextQuestion: vi.fn(),
  handleLeave: vi.fn(),
  handleEndSession: vi.fn(),
  ...overrides
})

describe('LivePollView page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders leaderboard state', () => {
    const state = makeSessionState({
      showLeaderboard: true,
      leaderboard: { overall_leaderboard: [] },
      currentQuestion: { id: 2, time_limit: 30 }
    })
    useLivePollSession.mockReturnValue(state)
    render(<LivePollView roomCode="ROOM1" participantId="P1" onLeave={vi.fn()} />)
    expect(useLivePollSession).toHaveBeenCalledWith({
      roomCode: 'ROOM1',
      participantId: 'P1',
      onLeave: expect.any(Function)
    })
    expect(screen.getByTestId('leaderboard-card')).toBeInTheDocument()
    expect(screen.queryByTestId('question-card')).not.toBeInTheDocument()
    expect(screen.queryByTestId('waiting-state')).not.toBeInTheDocument()
    expect(screen.getByTestId('participants-card')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Show next'))
    fireEvent.click(screen.getByText('End Session'))
    expect(state.handleShowNextQuestion).toHaveBeenCalledTimes(1)
    expect(state.handleEndSession).toHaveBeenCalledTimes(1)
  })

  it('renders current question state for students', () => {
    const state = makeSessionState({
      isTeacher: false,
      isHosting: false,
      currentQuestion: { id: 5, time_limit: 30 },
      score: { points: 25 }
    })
    useLivePollSession.mockReturnValue(state)
    render(<LivePollView roomCode="ROOM2" participantId="P2" onLeave={vi.fn()} />)
    expect(screen.getByTestId('timer')).toBeInTheDocument()
    expect(screen.getByTestId('question-card')).toBeInTheDocument()
    expect(screen.getByTestId('score-card')).toBeInTheDocument()
    expect(screen.queryByTestId('waiting-state')).not.toBeInTheDocument()
    fireEvent.click(screen.getByText('Time up'))
    fireEvent.click(screen.getByText('Set answer'))
    fireEvent.click(screen.getByText('Set ordering'))
    fireEvent.click(screen.getByText('Previous'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.click(screen.getByText('Toggle stats'))
    fireEvent.click(screen.getByText('Submit'))
    fireEvent.click(screen.getByText('Leave Session'))
    expect(state.setIsTimeUp).toHaveBeenCalledWith(true)
    expect(state.setAnswer).toHaveBeenCalledWith('A')
    expect(state.setOrderingItems).toHaveBeenCalledWith([{ id: '1', title: 'First' }])
    expect(state.handlePreviousQuestion).toHaveBeenCalledTimes(1)
    expect(state.handleNextQuestion).toHaveBeenCalledTimes(1)
    expect(state.handleToggleStatistics).toHaveBeenCalledTimes(1)
    expect(state.handleSubmitAnswer).toHaveBeenCalledTimes(1)
    expect(state.handleLeave).toHaveBeenCalledTimes(1)
  })

  it('renders waiting state when there is no question and no score', () => {
    const state = makeSessionState({
      currentQuestion: null,
      score: null,
      showLeaderboard: false
    })
    useLivePollSession.mockReturnValue(state)
    render(<LivePollView roomCode="ROOM3" participantId="P3" onLeave={vi.fn()} />)
    expect(screen.getByTestId('waiting-state')).toBeInTheDocument()
    expect(screen.queryByTestId('question-card')).not.toBeInTheDocument()
    expect(screen.queryByTestId('leaderboard-card')).not.toBeInTheDocument()
    expect(screen.queryByTestId('score-card')).not.toBeInTheDocument()
    fireEvent.click(screen.getByText('Start first'))
    expect(state.handleNextQuestion).toHaveBeenCalledTimes(1)
  })
})
