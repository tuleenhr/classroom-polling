import {
  API_BASE_URL,
  fetchSessionParticipants,
  getResponseCount,
  getResponseStatistics,
  listQuestions
} from '../services/api'
import { createClientId } from '../utils/randomId'

export const buildOrderingItems = (question) => {
  if (!question || question.question_type !== 'ordering' || !question.sortable_items) {
    return []
  }

  return question.sortable_items.map((item) => ({
    id: createClientId(),
    title: item
  }))
}

export const buildWsUrl = (roomCode) => {
  const wsBase = API_BASE_URL.replace(/^http/, 'ws')
  return `${wsBase}/ws/session/${roomCode}/`
}

export const buildOptimisticQuestionPayload = (question) => ({
  id: question.id,
  text: question.question_text,
  question_type: question.question_type,
  options: question.options || [],
  sortable_items: question.sortable_items || [],
  code_snippet: question.code_snippet || null,
  code_language: question.code_language || null,
  time_limit: question.time_limit
})

export const validateAnswerSubmission = ({ currentQuestion, answer, orderingItems }) => {
  if (currentQuestion.question_type === 'text') {
    if (!answer || answer.trim() === '') {
      return { valid: false, message: 'Please enter an answer.' }
    }
    if (answer.length > 1000) {
      return { valid: false, message: 'Answer is too long. Maximum 1000 characters.' }
    }
    if (answer.trim().length === 0) {
      return { valid: false, message: 'Answer cannot be only whitespace.' }
    }
    return { valid: true, answerToSubmit: answer }
  }

  if (currentQuestion.question_type === 'ordering') {
    if (!orderingItems || orderingItems.length === 0) {
      return { valid: false, message: 'Please arrange the items in order.' }
    }
    return {
      valid: true,
      answerToSubmit: JSON.stringify(orderingItems.map((item) => item.title))
    }
  }

  if (currentQuestion.question_type === 'mcq') {
    if (answer === '' || answer === null || answer === undefined) {
      return { valid: false, message: 'Please select an answer.' }
    }

    const selectedIndex = parseInt(answer, 10)
    if (Number.isNaN(selectedIndex)) {
      return { valid: false, message: 'Invalid answer selection.' }
    }

    const options = currentQuestion.options || []
    if (!Array.isArray(options) || options.length === 0) {
      return { valid: false, message: 'No options available for this question.' }
    }

    if (selectedIndex < 0 || selectedIndex >= options.length) {
      return { valid: false, message: 'Selected answer is out of range.' }
    }

    return { valid: true, answerToSubmit: answer }
  }

  if (answer === '' || answer === null || answer === undefined) {
    return { valid: false, message: 'Please select an answer.' }
  }

  if (answer !== 'true' && answer !== 'false') {
    return { valid: false, message: 'Invalid answer. Please select True or False.' }
  }

  return { valid: true, answerToSubmit: answer }
}

export const syncParticipantsSnapshot = async ({
  roomCode,
  participantId,
  activityId,
  isTeacher,
  applyLiveQuestion,
  currentQuestionRef,
  setParticipantsError,
  setParticipants,
  setActivityId,
  setHasSubmitted
}) => {
  if (!roomCode) return

  setParticipantsError('')
  const data = await fetchSessionParticipants(roomCode, participantId)
  setParticipants(data.participants || [])

  if (data.activity_id && !activityId) {
    setActivityId(data.activity_id)
  }

  const sessionQuestion = data.current_question || null
  const activeQuestionId = currentQuestionRef.current?.id
  if (sessionQuestion && sessionQuestion.id !== activeQuestionId) {
    applyLiveQuestion(sessionQuestion)
  }

  if (!isTeacher) {
    setHasSubmitted(Boolean(data.has_submitted_current_question))
  }
}

export const loadActivityQuestions = async ({
  activityId,
  isTeacher,
  currentQuestionIndex,
  setTeacherError,
  setQuestions,
  setCurrentQuestionIndex
}) => {
  if (!activityId) return

  if (isTeacher) {
    setTeacherError('')
  }

  const data = await listQuestions(activityId)
  const questionList = data.questions || []
  setQuestions(questionList)

  if (isTeacher && questionList.length > 0 && currentQuestionIndex < 0) {
    setCurrentQuestionIndex(0)
  }
}

export const loadTeacherResponseData = async ({
  roomCode,
  currentQuestion,
  setResponseCount,
  setStatistics
}) => {
  const [countData, statsData] = await Promise.all([
    getResponseCount(roomCode, currentQuestion.id),
    getResponseStatistics(roomCode, currentQuestion.id)
  ])

  setResponseCount({
    answered: countData.answered_count || 0,
    total: countData.total_participants || 0
  })
  setStatistics(statsData)
}
