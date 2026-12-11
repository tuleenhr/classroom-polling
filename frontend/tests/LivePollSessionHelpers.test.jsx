import { describe, it, expect, vi, beforeEach } from 'vitest'

import {
  buildOrderingItems,
  buildWsUrl,
  buildOptimisticQuestionPayload,
  validateAnswerSubmission,
  syncParticipantsSnapshot,
  loadActivityQuestions,
  loadTeacherResponseData
} from '../src/hooks/livePollSessionHelpers'
import {
  fetchSessionParticipants,
  getResponseCount,
  getResponseStatistics,
  listQuestions
} from '../src/services/api'

vi.mock('../src/utils/randomId', () => ({
  createClientId: vi.fn(() => 'cid')
}))

vi.mock('../src/services/api', () => ({
  API_BASE_URL: 'http://api.local',
  fetchSessionParticipants: vi.fn(),
  getResponseCount: vi.fn(),
  getResponseStatistics: vi.fn(),
  listQuestions: vi.fn()
}))

describe('livePollSessionHelpers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('builds ordering items and websocket url', () => {
    expect(buildOrderingItems(null)).toEqual([])
    expect(buildOrderingItems({ question_type: 'mcq', sortable_items: ['a'] })).toEqual([])
    expect(buildOrderingItems({ question_type: 'ordering', sortable_items: ['a', 'b'] }))
      .toEqual([{ id: 'cid', title: 'a' }, { id: 'cid', title: 'b' }])
    expect(buildWsUrl('ROOM1')).toBe('ws://api.local/ws/session/ROOM1/')
  })

  it('builds optimistic question payload', () => {
    expect(buildOptimisticQuestionPayload({
      id: 3,
      question_text: 'Q',
      question_type: 'text',
      options: null,
      sortable_items: null,
      code_snippet: null,
      code_language: null,
      time_limit: 20
    })).toEqual({
      id: 3,
      text: 'Q',
      question_type: 'text',
      options: [],
      sortable_items: [],
      code_snippet: null,
      code_language: null,
      time_limit: 20
    })
  })

  it('validates answers for all question types', () => {
    expect(validateAnswerSubmission({ currentQuestion: { question_type: 'text' }, answer: '', orderingItems: [] }).valid).toBe(false)
    expect(validateAnswerSubmission({ currentQuestion: { question_type: 'ordering' }, answer: '', orderingItems: [] }).valid).toBe(false)
    expect(validateAnswerSubmission({
      currentQuestion: { question_type: 'ordering' },
      answer: '',
      orderingItems: [{ title: 'x' }, { title: 'y' }]
    }).answerToSubmit).toBe('["x","y"]')
    expect(validateAnswerSubmission({
      currentQuestion: { question_type: 'mcq', options: ['A'] },
      answer: '0',
      orderingItems: []
    }).valid).toBe(true)
    expect(validateAnswerSubmission({
      currentQuestion: { question_type: 'true_false' },
      answer: 'maybe',
      orderingItems: []
    }).valid).toBe(false)
    expect(validateAnswerSubmission({
      currentQuestion: { question_type: 'true_false' },
      answer: 'true',
      orderingItems: []
    }).valid).toBe(true)
  })

  it('syncs participant snapshot and updates teacher/student state', async () => {
    fetchSessionParticipants.mockResolvedValue({
      participants: [{ id: '1' }],
      activity_id: 10,
      current_question: { id: 99 },
      has_submitted_current_question: true
    })

    const applyLiveQuestion = vi.fn()
    const setParticipantsError = vi.fn()
    const setParticipants = vi.fn()
    const setActivityId = vi.fn()
    const setHasSubmitted = vi.fn()
    const currentQuestionRef = { current: { id: 1 } }

    await syncParticipantsSnapshot({
      roomCode: 'ROOM',
      participantId: 'p1',
      activityId: null,
      isTeacher: false,
      applyLiveQuestion,
      currentQuestionRef,
      setParticipantsError,
      setParticipants,
      setActivityId,
      setHasSubmitted
    })

    expect(fetchSessionParticipants).toHaveBeenCalledWith('ROOM', 'p1')
    expect(setParticipantsError).toHaveBeenCalledWith('')
    expect(setParticipants).toHaveBeenCalledWith([{ id: '1' }])
    expect(setActivityId).toHaveBeenCalledWith(10)
    expect(applyLiveQuestion).toHaveBeenCalledWith({ id: 99 })
    expect(setHasSubmitted).toHaveBeenCalledWith(true)
  })

  it('loads activity questions and teacher response data', async () => {
    listQuestions.mockResolvedValue({ questions: [{ id: 1 }] })
    const setTeacherError = vi.fn()
    const setQuestions = vi.fn()
    const setCurrentQuestionIndex = vi.fn()

    await loadActivityQuestions({
      activityId: 2,
      isTeacher: true,
      currentQuestionIndex: -1,
      setTeacherError,
      setQuestions,
      setCurrentQuestionIndex
    })
    expect(setTeacherError).toHaveBeenCalledWith('')
    expect(setQuestions).toHaveBeenCalledWith([{ id: 1 }])
    expect(setCurrentQuestionIndex).toHaveBeenCalledWith(0)

    getResponseCount.mockResolvedValue({ answered_count: 2, total_participants: 3 })
    getResponseStatistics.mockResolvedValue({ total_responses: 2 })
    const setResponseCount = vi.fn()
    const setStatistics = vi.fn()

    await loadTeacherResponseData({
      roomCode: 'ROOM',
      currentQuestion: { id: 1 },
      setResponseCount,
      setStatistics
    })
    expect(setResponseCount).toHaveBeenCalledWith({ answered: 2, total: 3 })
    expect(setStatistics).toHaveBeenCalledWith({ total_responses: 2 })
  })

  it('loads teacher response data', async () => {
    getResponseCount.mockResolvedValue({ answered_count: 5, total_participants: 10 })
    getResponseStatistics.mockResolvedValue({ stats: 'mock' })

    const setResponseCount = vi.fn()
    const setStatistics = vi.fn()

    await loadTeacherResponseData({
      roomCode: 'ROOM',
      currentQuestion: { id: 1 },
      setResponseCount,
      setStatistics
    })

    expect(getResponseCount).toHaveBeenCalledWith('ROOM', 1)
    expect(getResponseStatistics).toHaveBeenCalledWith('ROOM', 1)
    expect(setResponseCount).toHaveBeenCalledWith({
      answered: 5,
      total: 10
    })
    expect(setStatistics).toHaveBeenCalledWith({ stats: 'mock' })
  })
})
