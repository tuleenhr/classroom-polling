import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor, cleanup } from '@testing-library/react'
import { useLivePollSession } from '../src/hooks/useLivePollSession'
import { userAuth } from '../src/components/AuthContext'
import * as helpers from '../src/hooks/livePollSessionHelpers'

class MockWebSocket {
  constructor(url) {
    this.url = url
    this.readyState = 1
    this.send = vi.fn()
    this.close = vi.fn()
    setTimeout(() => { if (this.onopen) this.onopen() }, 0)
  }
}

vi.mock('../src/components/AuthContext', () => ({ userAuth: vi.fn() }))
vi.mock('../src/services/api', () => ({
  broadcastLeaderboard: vi.fn(),
  calculateScore: vi.fn(),
  endSession: vi.fn(),
  getResponseStatistics: vi.fn(),
  startQuestion: vi.fn(),
  submitResponse: vi.fn(),
  toggleStatistics: vi.fn()
}))

vi.mock('../src/hooks/livePollSessionHelpers', () => ({
  buildOptimisticQuestionPayload: vi.fn(q => q),
  buildOrderingItems: vi.fn(() => []),
  buildWsUrl: vi.fn(code => `ws://mock/${code}`),
  loadActivityQuestions: vi.fn(),
  loadTeacherResponseData: vi.fn(),
  syncParticipantsSnapshot: vi.fn(),
  validateAnswerSubmission: vi.fn()
}))

describe('useLivePollSession', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    global.WebSocket = MockWebSocket

    userAuth.mockReturnValue({
      isHosting: true,
      stopHosting: vi.fn(),
      leaveSesh: vi.fn()
    })

    helpers.syncParticipantsSnapshot.mockResolvedValue(undefined)
    helpers.loadActivityQuestions.mockImplementation(async ({ setQuestions, setCurrentQuestionIndex }) => {
      setQuestions([{ id: 1, question_text: 'Q1' }])
      setCurrentQuestionIndex(0)
    })
  })

  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    cleanup()
  })

  it('connects to websocket and initializes state', async () => {
    let result;
    await act(async () => {
      const rendered = renderHook(() => useLivePollSession({ 
        roomCode: 'ROOM1', participantId: null, onLeave: vi.fn() 
      }))
      result = rendered.result
      vi.advanceTimersByTime(100)
    })

    expect(result.current.status).toBeTruthy()
    expect(result.current.isTeacher).toBe(true)
  })

  it('handles the "No more questions" teacher branch', async () => {
    helpers.loadActivityQuestions.mockImplementationOnce(async ({ setQuestions }) => {
      setQuestions([])
    })

    const { result } = renderHook(() => useLivePollSession({ 
      roomCode: 'ROOM1', participantId: null, onLeave: vi.fn() 
    }))

    await act(async () => {
      vi.advanceTimersByTime(100)
    })

    await act(async () => {
      await result.current.handleNextQuestion()
    })

    expect(result.current.teacherError).toBe('No more questions available')
  })

  it('unmounts cleanly', async () => {
    const { unmount } = renderHook(() => useLivePollSession({ 
      roomCode: 'ROOM1', participantId: null, onLeave: vi.fn() 
    }))
    
    act(() => {
      unmount()
    })
    expect(true).toBe(true)
  })
})