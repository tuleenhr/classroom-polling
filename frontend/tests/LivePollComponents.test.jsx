import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

import LiveLeaderboardCard from '../src/components/live-poll/LiveLeaderboardCard'
import LiveQuestionCard from '../src/components/live-poll/LiveQuestionCard'
import StatisticsDistribution from '../src/components/live-poll/StatisticsDistribution'
import StudentAnswerInput from '../src/components/live-poll/StudentAnswerInput'
import {
  LivePollHeader,
  LivePollLeaveControls,
  LivePollTimer,
  LivePollWaitingState
} from '../src/components/live-poll/LivePollPageSections'

const mockNavigate = vi.fn()

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate
}))

vi.mock('../src/components/CodeQuestion', () => ({
  default: ({ question }) => <div data-testid="code-question">{question?.code_language || 'code'}</div>
}))

vi.mock('../src/components/Latex', () => ({
  default: ({ children }) => <span>{children}</span>
}))

vi.mock('../src/components/SortableItemReadOnly', () => ({
  SortableItemReadOnly: ({ title }) => <div>{title}</div>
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
  arrayMove: (arr) => arr,
  SortableContext: ({ children }) => <div>{children}</div>,
  sortableKeyboardCoordinates: vi.fn(),
  verticalListSortingStrategy: {}
}))

vi.mock('../src/components/CountdownTimer', () => ({
  default: ({ initialSeconds }) => <div>Timer: {initialSeconds}</div>
}))

describe('Live poll components coverage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(window, 'alert').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue('fake-token')
    vi.spyOn(window, 'fetch').mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['csv'], { type: 'text/csv' })
    })
    vi.spyOn(window.URL, 'createObjectURL').mockReturnValue('blob:mock')
    vi.spyOn(window.URL, 'revokeObjectURL').mockImplementation(() => {})
  })

  it('renders leaderboard states and final teacher actions', async () => {
    const onShowNextQuestion = vi.fn()
    const leaderboard = {
      question_text: 'Q1',
      overall_leaderboard: [{ participant_id: '1', name: 'Alice', points: 50 }]
    }

    const { rerender } = render(
      <LiveLeaderboardCard
        leaderboard={leaderboard}
        isTeacher
        isStartingQuestion={false}
        pendingNextQuestionId={123}
        onShowNextQuestion={onShowNextQuestion}
        teacherError=""
        roomCode="ROOM1"
      />
    )

    expect(screen.getByText('Leaderboard')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /show next question/i }))
    expect(onShowNextQuestion).toHaveBeenCalledTimes(1)

    rerender(
      <LiveLeaderboardCard
        leaderboard={leaderboard}
        isTeacher
        isStartingQuestion={false}
        pendingNextQuestionId={null}
        onShowNextQuestion={onShowNextQuestion}
        teacherError=""
        roomCode="ROOM1"
      />
    )

    expect(screen.getByText('Final Leaderboard')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /download leaderboard/i }))
    fireEvent.click(screen.getByRole('button', { name: /return to dashboard/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/teacher')
  })

  it('shows alert when download is attempted without token', () => {
    window.localStorage.getItem.mockReturnValueOnce(null)

    render(
      <LiveLeaderboardCard
        leaderboard={{ question_text: '', overall_leaderboard: [] }}
        isTeacher
        isStartingQuestion={false}
        pendingNextQuestionId={null}
        onShowNextQuestion={() => {}}
        teacherError=""
        roomCode="ROOM1"
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /download leaderboard/i }))
    expect(window.alert).toHaveBeenCalled()
  })

  it('renders question card for teacher and student branches', () => {
    const baseProps = {
      currentQuestion: { id: 2, text: '2+2?', question_type: 'true_false', code_snippet: null },
      questions: [{ id: 1 }, { id: 2 }],
      responseCount: { answered: 1, total: 2 },
      showStatistics: true,
      statistics: { total_responses: 0, distribution: {} },
      handlePreviousQuestion: vi.fn(),
      handleNextQuestion: vi.fn(),
      isStartingQuestion: false,
      questionHistory: [1],
      currentQuestionIndex: 2,
      handleToggleStatistics: vi.fn(),
      teacherError: 'oops',
      answer: '',
      setAnswer: vi.fn(),
      hasSubmitted: false,
      isSubmitting: false,
      isTimeUp: false,
      handleSubmitAnswer: vi.fn(),
      submitMessage: '',
      orderingItems: [],
      setOrderingItems: vi.fn()
    }

    const { rerender } = render(<LiveQuestionCard {...baseProps} isTeacher />)
    expect(screen.getByText(/Question 2 of 2/)).toBeInTheDocument()
    expect(screen.getByText('All Questions Done')).toBeInTheDocument()
    expect(screen.getByText('No responses yet')).toBeInTheDocument()
    expect(screen.getByText('oops')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous question/i })).toBeDisabled()

    rerender(
      <LiveQuestionCard
        {...baseProps}
        isTeacher={false}
        hasSubmitted={false}
        isTimeUp
        submitMessage="failed"
      />
    )
    expect(screen.getByText(/Question 2/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /time expired/i })).toBeDisabled()
    expect(screen.getByText('failed')).toBeInTheDocument()
  })

  it('renders statistics distribution for multiple question types', () => {
    const { rerender } = render(<StatisticsDistribution question={null} stats={null} total={0} />)
    expect(document.body.textContent).not.toContain('Order #')

    rerender(
      <StatisticsDistribution
        question={{ question_type: 'true_false' }}
        stats={{ distribution: { True: 2, False: 1 } }}
        total={0}
      />
    )
    expect(screen.getByText('True')).toBeInTheDocument()

    rerender(
      <StatisticsDistribution
        question={{ question_type: 'mcq', options: ['A', 'B'] }}
        stats={{ distribution: { 0: { count: 1 }, 1: { count: 0 } } }}
        total={4}
      />
    )
    expect(screen.getByText('A')).toBeInTheDocument()

    rerender(
      <StatisticsDistribution
        question={{ question_type: 'text' }}
        stats={{ distribution: { abc: 3, '': 1 } }}
        total={4}
      />
    )
    expect(screen.getByText('(empty)')).toBeInTheDocument()

    rerender(
      <StatisticsDistribution
        question={{ question_type: 'ordering' }}
        stats={{ distribution: [{ count: 2, order: ['x', 'y'] }] }}
        total={2}
      />
    )
    expect(screen.getByText(/Order #1/)).toBeInTheDocument()
    expect(screen.getByText(/2 responses/)).toBeInTheDocument()
  })

  it('renders student answer input variants', () => {
    const setAnswer = vi.fn()
    const setOrderingItems = vi.fn()
    const { rerender } = render(
      <StudentAnswerInput
        currentQuestion={{ question_type: 'mcq', options: ['One'] }}
        answer=""
        setAnswer={setAnswer}
        isTimeUp={false}
        hasSubmitted={false}
        orderingItems={[]}
        setOrderingItems={setOrderingItems}
      />
    )

    fireEvent.click(screen.getByRole('radio'))
    expect(setAnswer).toHaveBeenCalled()

    rerender(
      <StudentAnswerInput
        currentQuestion={{ question_type: 'text' }}
        answer="abc"
        setAnswer={setAnswer}
        isTimeUp
        hasSubmitted={false}
        orderingItems={[]}
        setOrderingItems={setOrderingItems}
      />
    )
    expect(screen.getByText('3/1000 characters')).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/type your answer/i)).toBeDisabled()

    rerender(
      <StudentAnswerInput
        currentQuestion={{ question_type: 'ordering' }}
        answer=""
        setAnswer={setAnswer}
        isTimeUp={false}
        hasSubmitted={false}
        orderingItems={[{ id: '1', title: 'First' }]}
        setOrderingItems={setOrderingItems}
      />
    )
    expect(screen.getByText(/drag and drop/i)).toBeInTheDocument()
    expect(screen.getByText('First')).toBeInTheDocument()
  })

  it('renders page section helpers', () => {
    const onStartFirstQuestion = vi.fn()
    const onEndSession = vi.fn()
    const onLeaveSession = vi.fn()

    const { rerender } = render(<LivePollHeader roomCode="ABCD" status="Connected" />)
    expect(screen.getByText('Room:')).toBeInTheDocument()
    expect(screen.getByText('ABCD')).toBeInTheDocument()
    expect(screen.getByText('Connected')).toBeInTheDocument()

    rerender(<LivePollTimer questionId={1} timeLimit={30} onTimeUp={() => {}} />)
    expect(screen.getByText('Timer: 30')).toBeInTheDocument()

    rerender(
      <LivePollWaitingState
        isTeacher
        activityId={1}
        questions={[{ id: 1 }]}
        isStartingQuestion={false}
        currentQuestionIndex={0}
        teacherError=""
        onStartFirstQuestion={onStartFirstQuestion}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /start first question/i }))
    expect(onStartFirstQuestion).toHaveBeenCalledTimes(1)

    rerender(<LivePollLeaveControls isHosting onEndSession={onEndSession} onLeaveSession={onLeaveSession} />)
    fireEvent.click(screen.getByRole('button', { name: /end session/i }))
    expect(onEndSession).toHaveBeenCalledTimes(1)

    rerender(<LivePollLeaveControls isHosting={false} onEndSession={onEndSession} onLeaveSession={onLeaveSession} />)
    fireEvent.click(screen.getByRole('button', { name: /leave session/i }))
    expect(onLeaveSession).toHaveBeenCalledTimes(1)
  })

  it('covers leaderboard/student/no-data fallback branches', () => {
    const { rerender } = render(
      <LiveLeaderboardCard
        leaderboard={null}
        isTeacher={false}
        isStartingQuestion={false}
        pendingNextQuestionId={null}
        onShowNextQuestion={() => {}}
        teacherError=""
        roomCode="ROOM1"
      />
    )
    expect(document.body.textContent).toBe('')

    rerender(
      <LiveLeaderboardCard
        leaderboard={{ question_text: '', overall_leaderboard: [] }}
        isTeacher={false}
        isStartingQuestion={false}
        pendingNextQuestionId={null}
        onShowNextQuestion={() => {}}
        teacherError=""
        roomCode="ROOM1"
      />
    )
    expect(screen.getByText('Session Complete')).toBeInTheDocument()
    expect(screen.getByText('No scores yet.')).toBeInTheDocument()
    expect(screen.getByText(/Waiting for the next question/i)).toBeInTheDocument()

    rerender(
      <LiveLeaderboardCard
        leaderboard={{ question_text: 'Q', overall_leaderboard: [{ name: 'Bob', points: 2 }] }}
        isTeacher
        isStartingQuestion
        pendingNextQuestionId={22}
        onShowNextQuestion={() => {}}
        teacherError="boom"
        roomCode="ROOM1"
      />
    )
    expect(screen.getByRole('button', { name: /show next question/i })).toBeDisabled()
    expect(screen.getByText('boom')).toBeInTheDocument()
  })

  it('covers question card code/statistics and student submit labels', () => {
    const baseProps = {
      currentQuestion: { id: 1, text: 'Code?', question_type: 'mcq', code_snippet: 'print(1)', code_language: 'python', options: ['A'] },
      questions: [{ id: 1 }],
      responseCount: { answered: 3, total: 5 },
      showStatistics: true,
      statistics: { total_responses: 3, distribution: { 0: { count: 3 } } },
      handlePreviousQuestion: vi.fn(),
      handleNextQuestion: vi.fn(),
      isStartingQuestion: true,
      questionHistory: [1, 2],
      currentQuestionIndex: 0,
      handleToggleStatistics: vi.fn(),
      teacherError: '',
      answer: '',
      setAnswer: vi.fn(),
      hasSubmitted: false,
      isSubmitting: false,
      isTimeUp: false,
      handleSubmitAnswer: vi.fn(),
      submitMessage: '',
      orderingItems: [],
      setOrderingItems: vi.fn()
    }

    const { rerender } = render(<LiveQuestionCard {...baseProps} isTeacher />)
    expect(screen.getByTestId('code-question')).toBeInTheDocument()
    expect(screen.getByText('Answer Distribution')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /starting/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /previous question/i })).toBeDisabled()

    rerender(
      <LiveQuestionCard
        {...baseProps}
        isTeacher={false}
        hasSubmitted
        isTimeUp={false}
      />
    )
    expect(screen.getByRole('button', { name: /^submitted$/i })).toBeDisabled()

    rerender(
      <LiveQuestionCard
        {...baseProps}
        isTeacher={false}
        hasSubmitted={false}
        isTimeUp={false}
      />
    )
    expect(screen.getByRole('button', { name: /^submit answer$/i })).toBeInTheDocument()
  })

  it('covers student answer fallbacks and section waiting/timer branches', () => {
    const setAnswer = vi.fn()
    const setOrderingItems = vi.fn()

    const { rerender } = render(
      <StudentAnswerInput
        currentQuestion={null}
        answer=""
        setAnswer={setAnswer}
        isTimeUp={false}
        hasSubmitted={false}
        orderingItems={[]}
        setOrderingItems={setOrderingItems}
      />
    )
    expect(document.body.textContent).toBe('')

    rerender(
      <StudentAnswerInput
        currentQuestion={{ question_type: 'mcq', options: [] }}
        answer=""
        setAnswer={setAnswer}
        isTimeUp={false}
        hasSubmitted={false}
        orderingItems={[]}
        setOrderingItems={setOrderingItems}
      />
    )
    expect(screen.getByText(/No options provided/i)).toBeInTheDocument()

    rerender(
      <StudentAnswerInput
        currentQuestion={{ question_type: 'true_false' }}
        answer="true"
        setAnswer={setAnswer}
        isTimeUp={false}
        hasSubmitted={false}
        orderingItems={[]}
        setOrderingItems={setOrderingItems}
      />
    )
    expect(screen.getByLabelText('True')).toBeChecked()

    rerender(<LivePollTimer questionId={9} timeLimit={0} onTimeUp={() => {}} />)
    expect(screen.queryByText(/Timer:/)).not.toBeInTheDocument()

    rerender(
      <LivePollWaitingState
        isTeacher
        activityId={null}
        questions={[]}
        isStartingQuestion={false}
        currentQuestionIndex={0}
        teacherError=""
        onStartFirstQuestion={() => {}}
      />
    )
    expect(screen.getByText(/Loading session activity/i)).toBeInTheDocument()

    rerender(
      <LivePollWaitingState
        isTeacher
        activityId={10}
        questions={[]}
        isStartingQuestion={false}
        currentQuestionIndex={0}
        teacherError=""
        onStartFirstQuestion={() => {}}
      />
    )
    expect(screen.getByText(/No questions found in this activity/i)).toBeInTheDocument()

    rerender(
      <LivePollWaitingState
        isTeacher={false}
        activityId={null}
        questions={[]}
        isStartingQuestion={false}
        currentQuestionIndex={0}
        teacherError=""
        onStartFirstQuestion={() => {}}
      />
    )
    expect(screen.getByText(/The session will begin shortly/i)).toBeInTheDocument()
  })

  it('covers statistics unknown/fallback branches', () => {
    const { rerender } = render(
      <StatisticsDistribution
        question={{ question_type: 'ordering' }}
        stats={{ distribution: [] }}
        total={1}
      />
    )
    expect(document.body.textContent).not.toContain('Order #')

    rerender(
      <StatisticsDistribution
        question={{ question_type: 'something_else' }}
        stats={{ distribution: {} }}
        total={1}
      />
    )
    expect(document.body.textContent).toBe('')
  })

  it('covers leaderboard CSV non-ok and fetch error paths', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const getItemSpy = vi.spyOn(window.localStorage, 'getItem').mockReturnValue('fake-token')
    window.fetch.mockResolvedValueOnce({ ok: false, status: 500 })

    const { rerender } = render(
      <LiveLeaderboardCard
        leaderboard={{ question_text: 'Q', overall_leaderboard: [{ name: 'A', points: 1 }] }}
        isTeacher
        isStartingQuestion={false}
        pendingNextQuestionId={null}
        onShowNextQuestion={() => {}}
        teacherError=""
        roomCode="ROOMERR"
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /download leaderboard/i }))
    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith('Failed to download CSV. Check console for details.')
    })

    window.fetch.mockRejectedValueOnce(new Error('network down'))
    rerender(
      <LiveLeaderboardCard
        leaderboard={{ question_text: 'Q', overall_leaderboard: [{ name: 'A', points: 1 }] }}
        isTeacher
        isStartingQuestion={false}
        pendingNextQuestionId={null}
        onShowNextQuestion={() => {}}
        teacherError=""
        roomCode="ROOMERR"
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /download leaderboard/i }))
    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalled()
    })
    getItemSpy.mockRestore()
    errorSpy.mockRestore()
  })

  it('covers live question card null and student statistics branches', () => {
    const { rerender } = render(
      <LiveQuestionCard
        currentQuestion={null}
        questions={[]}
        isTeacher={false}
        responseCount={{ answered: 0, total: 0 }}
        showStatistics={false}
        statistics={null}
        handlePreviousQuestion={() => {}}
        handleNextQuestion={() => {}}
        isStartingQuestion={false}
        questionHistory={[]}
        currentQuestionIndex={0}
        handleToggleStatistics={() => {}}
        teacherError=""
        answer=""
        setAnswer={() => {}}
        hasSubmitted={false}
        isSubmitting={false}
        isTimeUp={false}
        handleSubmitAnswer={() => {}}
        submitMessage=""
        orderingItems={[]}
        setOrderingItems={() => {}}
      />
    )
    expect(document.body.textContent).toBe('')

    rerender(
      <LiveQuestionCard
        currentQuestion={{ id: 1, text: 'T', question_type: 'text' }}
        questions={[{ id: 1 }]}
        isTeacher={false}
        responseCount={{ answered: 0, total: 0 }}
        showStatistics
        statistics={{ total_responses: 2, distribution: { hi: 2 } }}
        handlePreviousQuestion={() => {}}
        handleNextQuestion={() => {}}
        isStartingQuestion={false}
        questionHistory={[]}
        currentQuestionIndex={0}
        handleToggleStatistics={() => {}}
        teacherError=""
        answer="abc"
        setAnswer={() => {}}
        hasSubmitted={false}
        isSubmitting
        isTimeUp={false}
        handleSubmitAnswer={() => {}}
        submitMessage=""
        orderingItems={[]}
        setOrderingItems={() => {}}
      />
    )

    expect(screen.getByRole('button', { name: /submit answer/i })).toBeDisabled()
    expect(screen.getByText('Answer Distribution')).toBeInTheDocument()
  })

  it('covers waiting-state disabled start button branch', () => {
    const onStartFirstQuestion = vi.fn()
    render(
      <LivePollWaitingState
        isTeacher
        activityId={5}
        questions={[{ id: 1 }]}
        isStartingQuestion={false}
        currentQuestionIndex={1}
        teacherError=""
        onStartFirstQuestion={onStartFirstQuestion}
      />
    )

    expect(screen.getByRole('button', { name: /start first question/i })).toBeDisabled()
    expect(onStartFirstQuestion).not.toHaveBeenCalled()
  })
})
