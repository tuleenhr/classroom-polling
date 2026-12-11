import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { userAuth } from '../components/AuthContext'
import {
  broadcastLeaderboard,
  calculateScore,
  endSession,
  getResponseStatistics,
  startQuestion,
  submitResponse,
  toggleStatistics
} from '../services/api'
import {
  buildOptimisticQuestionPayload,
  buildOrderingItems,
  buildWsUrl,
  loadActivityQuestions,
  loadTeacherResponseData,
  syncParticipantsSnapshot,
  validateAnswerSubmission
} from './livePollSessionHelpers'

export const useLivePollSession = ({ roomCode, participantId, onLeave }) => {
  const isTeacher = !participantId
  const { isHosting, stopHosting, leaveSesh } = userAuth()
  const [currentQuestion, setCurrentQuestion] = useState(null)
  const [status, setStatus] = useState('Connecting to live session...')
  const [participants, setParticipants] = useState([])
  const [participantsError, setParticipantsError] = useState('')
  const [questions, setQuestions] = useState([])
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(-1)
  const [questionHistory, setQuestionHistory] = useState([])
  const [activityId, setActivityId] = useState(null)
  const [teacherError, setTeacherError] = useState('')
  const [isStartingQuestion, setIsStartingQuestion] = useState(false)
  const [answer, setAnswer] = useState('')
  const [submitMessage, setSubmitMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [responseCount, setResponseCount] = useState({ answered: 0, total: 0 })
  const [score, setScore] = useState(null)
  const [orderingItems, setOrderingItems] = useState([])
  const [statistics, setStatistics] = useState(null)
  const [showStatistics, setShowStatistics] = useState(false)
  const [leaderboard, setLeaderboard] = useState(null)
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [pendingNextQuestionId, setPendingNextQuestionId] = useState(null)
  const [isTimeUp, setIsTimeUp] = useState(false)

  const currentQuestionRef = useRef(null)
  const questionsRef = useRef([])

  useEffect(() => {
    currentQuestionRef.current = currentQuestion
  }, [currentQuestion])

  useEffect(() => {
    questionsRef.current = questions
  }, [questions])

  const applyLiveQuestion = useCallback((receivedQuestion) => {
    setCurrentQuestion(receivedQuestion)
    setShowLeaderboard(false)
    setLeaderboard(null)
    setPendingNextQuestionId(null)
    setShowStatistics(false)
    setStatistics(null)
    setAnswer('')
    setSubmitMessage('')
    setHasSubmitted(false)
    setIsTimeUp(false)
    setOrderingItems(buildOrderingItems(receivedQuestion))

    if (receivedQuestion) {
      setStatus(isTeacher ? 'A question is live.' : 'A question is live. Please answer now.')
    }
  }, [isTeacher])

  const wsUrl = useMemo(() => buildWsUrl(roomCode), [roomCode])

  useEffect(() => {
    const socket = new WebSocket(wsUrl)

    socket.onopen = () => {
      setStatus('Connected. Waiting for teacher to start...')
    }

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data)

      if (data.type === 'new_question') {
        const receivedQuestion = data.question || null
        const currentQuestions = questionsRef.current
        applyLiveQuestion(receivedQuestion)

        if (isTeacher && receivedQuestion) {
          const questionIndex = currentQuestions.findIndex((question) => question.id === receivedQuestion.id)
          if (questionIndex >= 0) {
            setQuestionHistory((previous) => (
              previous.includes(receivedQuestion.id)
                ? previous
                : [...previous, receivedQuestion.id]
            ))
            setCurrentQuestionIndex(
              questionIndex < currentQuestions.length - 1 ? questionIndex + 1 : currentQuestions.length
            )
          }
        }
      }

      if (data.type === 'statistics_visibility') {
        const shouldShow = data.show === true
        setShowStatistics(shouldShow)
        const latestQuestion = currentQuestionRef.current
        if (shouldShow && latestQuestion) {
          getResponseStatistics(roomCode, latestQuestion.id)
            .then((statsData) => setStatistics(statsData))
            .catch((err) => console.error('Error fetching statistics:', err))
        } else {
          setStatistics(null)
        }
      }

      if (data.type === 'leaderboard') {
        setLeaderboard(data.leaderboard || null)
        setShowLeaderboard(true)
        setShowStatistics(false)
        setStatistics(null)
        setStatus('Leaderboard')
      }
    }

    socket.onclose = () => {
      setStatus('Disconnected from session.')
    }

    return () => socket.close()
  }, [applyLiveQuestion, isTeacher, roomCode, wsUrl])

  useEffect(() => {
    let intervalId

    if (roomCode) {
      const loadParticipants = async () => {
        try {
          await syncParticipantsSnapshot({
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
          })
        } catch (err) {
          setParticipantsError(err?.message || 'Unable to load participants')
        }
      }

      loadParticipants()
      intervalId = window.setInterval(loadParticipants, 5000)
    } else {
      setParticipants([])
    }

    return () => {
      if (intervalId) {
        window.clearInterval(intervalId)
      }
    }
  }, [activityId, applyLiveQuestion, isTeacher, participantId, roomCode])

  useEffect(() => {
    if (!isTeacher || !currentQuestion || questions.length === 0) {
      return
    }

    const questionIndex = questions.findIndex((question) => question.id === currentQuestion.id)
    if (questionIndex < 0) {
      return
    }

    setQuestionHistory((previous) => (
      previous.includes(currentQuestion.id) ? previous : [...previous, currentQuestion.id]
    ))
    setCurrentQuestionIndex(questionIndex < questions.length - 1 ? questionIndex + 1 : questions.length)
  }, [currentQuestion, isTeacher, questions])

  useEffect(() => {
    const loadQuestions = async () => {
      try {
        await loadActivityQuestions({
          activityId,
          isTeacher,
          currentQuestionIndex,
          setTeacherError,
          setQuestions,
          setCurrentQuestionIndex
        })
      } catch (err) {
        if (isTeacher) {
          setTeacherError(err?.message || 'Unable to load questions')
        }
      }
    }

    loadQuestions()
  }, [activityId, currentQuestionIndex, isTeacher])

  useEffect(() => {
    if (!isTeacher || !currentQuestion || !roomCode) {
      setResponseCount({ answered: 0, total: 0 })
      setStatistics(null)
      return
    }

    const fetchData = async () => {
      try {
        await loadTeacherResponseData({
          roomCode,
          currentQuestion,
          setResponseCount,
          setStatistics
        })
      } catch (err) {
        console.error('Error fetching response data:', err)
      }
    }

    fetchData()
    const intervalId = window.setInterval(fetchData, 2500)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [currentQuestion, isTeacher, roomCode])

  const handlePreviousQuestion = async () => {
    if (questionHistory.length <= 1) {
      return
    }

    const previousQuestionId = questionHistory[questionHistory.length - 2]
    const previousQuestion = questions.find((question) => question.id === previousQuestionId)
    if (!previousQuestion) {
      setTeacherError('Previous question not found')
      return
    }

    const previousIndex = questions.findIndex((question) => question.id === previousQuestionId)
    if (previousIndex < 0) {
      setTeacherError('Previous question index not found')
      return
    }

    setTeacherError('')
    setIsStartingQuestion(true)

    try {
      await startQuestion(roomCode, previousQuestion.id)
      setQuestionHistory((previous) => previous.slice(0, -1))
      setCurrentQuestionIndex(previousIndex)
      setCurrentQuestion(buildOptimisticQuestionPayload(previousQuestion))
    } catch (err) {
      setTeacherError(err?.message || 'Failed to go to previous question')
    } finally {
      setIsStartingQuestion(false)
    }
  }

  const handleLeave = async () => {
    if (isHosting) {
      await endSession(roomCode)
      stopHosting()
    }

    leaveSesh()
    onLeave()
  }

  const handleNextQuestion = async () => {
    if (questions.length === 0) {
      setTeacherError('No more questions available')
      return
    }

    if (currentQuestionIndex >= questions.length) {
      setTeacherError('')
      setIsStartingQuestion(true)
      try {
        const lastQuestionId = currentQuestion?.id || questionHistory[questionHistory.length - 1]
        if (!lastQuestionId) {
          setTeacherError('No question available to show leaderboard')
          return
        }
        await broadcastLeaderboard(roomCode, lastQuestionId)
        setShowLeaderboard(true)
        setStatus('Leaderboard')
      } catch (err) {
        setTeacherError(err?.message || 'Unable to show leaderboard')
      } finally {
        setIsStartingQuestion(false)
      }
      return
    }

    const question = questions[currentQuestionIndex]
    if (!question) {
      setTeacherError('Question not found')
      return
    }

    setTeacherError('')
    setIsStartingQuestion(true)

    try {
      if (currentQuestion && currentQuestion.id) {
        setPendingNextQuestionId(question.id)
        await broadcastLeaderboard(roomCode, currentQuestion.id)
        setShowLeaderboard(true)
        return
      }

      await startQuestion(roomCode, question.id)
      setCurrentQuestion(buildOptimisticQuestionPayload(question))
      setShowStatistics(false)
      setStatistics(null)
      setStatus(`Question ${currentQuestionIndex + 1} of ${questions.length} started.`)
    } catch (err) {
      setTeacherError(err?.message || 'Unable to start question')
    } finally {
      setIsStartingQuestion(false)
    }
  }

  const handleSubmitAnswer = async () => {
    if (!currentQuestion || !participantId || hasSubmitted) {
      return
    }

    const validation = validateAnswerSubmission({
      currentQuestion,
      answer,
      orderingItems
    })
    if (!validation.valid) {
      setSubmitMessage(validation.message)
      return
    }

    setIsSubmitting(true)
    setSubmitMessage('')

    try {
      const questionId = typeof currentQuestion.id === 'number'
        ? currentQuestion.id
        : parseInt(currentQuestion.id, 10)
      if (Number.isNaN(questionId)) {
        throw new Error('Invalid question ID')
      }

      await submitResponse(roomCode, participantId, questionId, validation.answerToSubmit)
      setHasSubmitted(true)

      const currentIndex = questions.findIndex((question) => question.id === currentQuestion.id)
      if (!isTeacher && currentIndex === questions.length - 1) {
        try {
          const scoreData = await calculateScore(roomCode, participantId)
          setScore(scoreData)
        } catch (err) {
          console.error('Error calculating score:', err)
        }
      }
    } catch (err) {
      console.error('Submit answer error:', err)
      setSubmitMessage(err?.message || 'Failed to submit answer.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleToggleStatistics = async () => {
    try {
      await toggleStatistics(roomCode, !showStatistics)
    } catch (err) {
      console.error('Error toggling statistics:', err)
    }
  }

  const handleShowNextQuestion = async () => {
    if (!pendingNextQuestionId) return

    setIsStartingQuestion(true)
    try {
      await startQuestion(roomCode, pendingNextQuestionId)
      setShowLeaderboard(false)
      setLeaderboard(null)
      setPendingNextQuestionId(null)
    } catch (err) {
      setTeacherError(err?.message || 'Unable to start question')
    } finally {
      setIsStartingQuestion(false)
    }
  }

  const handleEndSession = async () => {
    if (!window.confirm('Are you sure you want to end this session? All participants will be disconnected.')) {
      return
    }

    try {
      await handleLeave()
    } catch (err) {
      window.alert(err?.message || 'Failed to end session')
    }
  }

  return {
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
  }
}
