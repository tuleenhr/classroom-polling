const inferApiBaseUrl = () => {
  const configured = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL
  if (configured) {
    return configured.replace(/\/+$/, '')
  }

  if (typeof window !== 'undefined' && window.location?.hostname) {
    return window.location.origin
  }

  return 'http://127.0.0.1:8000'
}

export const API_BASE_URL = inferApiBaseUrl()

const getCsrfToken = () => {
  const match = document.cookie.match(/csrftoken=([^;]+)/)
  return match ? match[1] : null
}

const getAccessToken = () => {
  try {
    return localStorage.getItem('access')
  } catch {
    return null
  }
}

const ensureCsrfToken = async () => {
  if (getCsrfToken()) {
    return
  }
  await fetch(`${API_BASE_URL}/api/auth/csrf/`, {
    credentials: 'include'
  })
}

// Helper for GET requests
const getJson = async (url) => {
  await ensureCsrfToken()
  const csrfToken = getCsrfToken()
  const accessToken = getAccessToken()
  const headers = {}
  if (csrfToken) headers['X-CSRFToken'] = csrfToken
  if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`
  
  const response = await fetch(url, {
    method: 'GET',
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    credentials: 'include'
  })

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}))
    const message = errorBody.error || errorBody.detail || `Request failed with status ${response.status}`
    throw new Error(message)
  }

  return response.json()
}

// Helper for POST requests with CSRF
const postJson = async (url, payload) => {
  await ensureCsrfToken()
  const csrfToken = getCsrfToken()
  const accessToken = getAccessToken()
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRFToken': csrfToken || '',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    },
    credentials: 'include',
    body: JSON.stringify(payload)
  })

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}))
    const message = errorBody.error || errorBody.detail || `Request failed with status ${response.status}`
    const messageStr = typeof message === 'string' ? message : JSON.stringify(message);

    if (response.status === 401 && (messageStr.includes('token not valid') || messageStr.includes('token is invalid') || messageStr.includes('expired') || messageStr.includes('Authentication credentials were not provided'))) {
      localStorage.removeItem('access')
      localStorage.removeItem('refresh')
      window.location.reload();
    }
    
    console.error('API Error:', { url, status: response.status, body: errorBody })
    throw new Error(messageStr)
  }

  return response.json()
}

const putJson = async (url, payload) => {
  await ensureCsrfToken()
  const csrfToken = getCsrfToken()
  const accessToken = getAccessToken()
  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRFToken': csrfToken || '',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    },
    credentials: 'include',
    body: JSON.stringify(payload)
  })

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}))
    const message = errorBody.error || errorBody.detail || `Request failed with status ${response.status}`
    const messageStr = typeof message === 'string' ? message : JSON.stringify(message);

    if (response.status === 401 && (messageStr.includes('token not valid') || messageStr.includes('token is invalid') || messageStr.includes('expired') || messageStr.includes('Authentication credentials were not provided'))) {
      localStorage.removeItem('access')
      localStorage.removeItem('refresh')
      window.location.reload();
    }
    
    console.error('API Error:', { url, status: response.status, body: errorBody })
    throw new Error(messageStr)
  }

  return response.json()
}

// Helper for DELETE requests
const deleteJson = async (url) => {
  await ensureCsrfToken()
  const csrfToken = getCsrfToken()
  const accessToken = getAccessToken()
  const headers = {}
  if (csrfToken) headers['X-CSRFToken'] = csrfToken
  if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`
  
  const response = await fetch(url, {
    method: 'DELETE',
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    credentials: 'include'
  })

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}))
    const message = errorBody.error || errorBody.detail || `Request failed with status ${response.status}`
    throw new Error(message)
  }

  // Handle empty responses (204 No Content) or JSON responses
  const contentType = response.headers.get('content-type')
  if (contentType && contentType.includes('application/json')) {
    return response.json()
  }
  return { status: 'success' }
}


export const fetchHealth = async () => {
  return getJson(`${API_BASE_URL}/api/health/`)
}

export const loginUser = async ({ username, password }) => {
//  try {
    const response = await postJson(`${API_BASE_URL}/api/token/`, { username, password })
    if (response.access) {
      localStorage.setItem('access', response.access)
      if (response.refresh) {
        localStorage.setItem('refresh', response.refresh)
      }
    }
    return response
//  } catch {
//    return postJson(`${API_BASE_URL}/api/auth/login/`, { username, password })
//  }
}

export const registerUser = async ({ username, password, confirmPassword }) => {
  return postJson(`${API_BASE_URL}/api/auth/register/`, {
    username,
    password,
    confirmPassword
  })
}

export const searchUsers = async (query) => {
  const params = new URLSearchParams({ q: query })
  return getJson(`${API_BASE_URL}/api/auth/users/?${params.toString()}`)
}

export const createActivity = async (input = {}) => {
  if (typeof input === 'string') {
    return postJson(`${API_BASE_URL}/api/activities/create/`, { title: input })
  }
  return postJson(`${API_BASE_URL}/api/activities/create/`, input)
}

export const updateActivityTitle = async (activityId, newTitle) => {
  return putJson(`${API_BASE_URL}/api/activities/${activityId}/update/`, {
    title: newTitle
  });
};

export const updateActivityCategory = async (activityId, categoryName) => {
  return putJson(`${API_BASE_URL}/api/activities/${activityId}/update/`, {
    category: categoryName
  });
};

export const fetchActivity = async (activityId) => {
  return getJson(`${API_BASE_URL}/api/activities/${activityId}/`)
}

export const updateActivity = async (activityId, data) => {
  return putJson(`${API_BASE_URL}/api/activities/${activityId}/update/`, data)
}

export const copyActivity = async (activityId) => {
  return postJson(`${API_BASE_URL}/api/activities/${activityId}/copy/`, {})
}

export const fetchActivities = async (filters = {}) => {
  const params = new URLSearchParams()
  if (filters.publicTitle) {
    params.set('public_title', filters.publicTitle)
  }
  if (filters.publicOwner) {
    params.set('public_owner', filters.publicOwner)
  }

  const queryString = params.toString()
  const url = queryString
    ? `${API_BASE_URL}/api/activities/list/?${queryString}`
    : `${API_BASE_URL}/api/activities/list/`
  return getJson(url)
}

export const fetchCategories = async () => {
  return getJson(`${API_BASE_URL}/api/categories/list/`)
}

export const fetchCategory = async (categoryId) => {
  return getJson(`${API_BASE_URL}/api/categories/${categoryId}/`)
}

export const fetchCategorisedActivities = async (categoryId) => {
  return getJson(`${API_BASE_URL}/api/categories/${categoryId}/activities/`)
}

export const fetchUncategorisedActivities = async () => {
  return getJson(`${API_BASE_URL}/api/categories/uncategorised/activities/`)
}


export const deleteActivity = async (activityId) => {
  return deleteJson(`${API_BASE_URL}/api/activities/${activityId}/delete/`)
}

export const deleteCategory = async (categoryId) => {
  return deleteJson(`${API_BASE_URL}/api/categories/${categoryId}/delete/`)
}

export const listQuestions = async (activityId = null) => {
  const url = activityId 
    ? `${API_BASE_URL}/api/questions/?activity_id=${activityId}`
    : `${API_BASE_URL}/api/questions/`
  return getJson(url)
}

export const getQuestion = async (questionId) => {
  return getJson(`${API_BASE_URL}/api/questions/${questionId}/`)
}

export const createQuestion = async (activityId, questionText, questionType = 'true_false', answer = null, options = null, sortableItems = null, correctAnswerIndex = null, codeSnippet = null, codeLanguage = 'python', correctAnswers = null, timeLimit = null) => {
  return postJson(`${API_BASE_URL}/api/questions/create/`, {
    activity_id: activityId,
    question_text: questionText,
    question_type: questionType,
    answer: answer,
    options: options,
    sortable_items: sortableItems,
    correct_answer_index: correctAnswerIndex,
    code_snippet: codeSnippet,
    code_language: codeLanguage,
    correct_answers: correctAnswers,
    time_limit: timeLimit
  })
}

export const deleteQuestion = async (questionId) => {
  return deleteJson(`${API_BASE_URL}/api/questions/${questionId}/delete/`)
}

export const updateQuestion = async (questionId, data) => {
  return putJson(`${API_BASE_URL}/api/questions/${questionId}/update/`, data)
}

export const reorderQuestions = async (activityId, questionIds) => {
  return postJson(`${API_BASE_URL}/api/questions/reorder/`, {
    activity_id: activityId,
    question_ids: questionIds
  })
}


export const joinSession = async (roomCode, nickname) => {
  const data = await postJson(`${API_BASE_URL}/api/sessions/join/`, { 
    room_code: roomCode, 
    nickname 
  })
  return data
}

export const startSession = async (activityId = null) => {
  return postJson(`${API_BASE_URL}/api/sessions/start/`, {
    ...(activityId ? { activity_id: activityId } : {})
  })
}

export const fetchSessionParticipants = async (roomCode, participantId = null) => {
  const query = new URLSearchParams({ room_code: roomCode })
  if (participantId) {
    query.set('participant_id', participantId)
  }
  return getJson(`${API_BASE_URL}/api/sessions/participants/?${query.toString()}`)
}

export const startQuestion = async (roomCode, questionId) => {
  return postJson(`${API_BASE_URL}/api/sessions/start-question/`, {
    room_code: roomCode,
    question_id: questionId,
  })
}

export const broadcastLeaderboard = async (roomCode, questionId) => {
  return postJson(`${API_BASE_URL}/api/sessions/broadcast-leaderboard/`, {
    room_code: roomCode,
    question_id: questionId,
  })
}

export const submitResponse = async (roomCode, participantId, questionId, answer) => {
  return postJson(`${API_BASE_URL}/api/responses/submit/`, {
    room_code: roomCode,
    participant_id: participantId,
    question_id: questionId,
    answer,
  })
}

export const endSession = async (roomCode) => {
  return postJson(`${API_BASE_URL}/api/sessions/end/`, {
    room_code: roomCode,
  })
}

export const getResponseCount = async (roomCode, questionId) => {
  const query = new URLSearchParams({ 
    room_code: roomCode,
    question_id: questionId
  })
  return getJson(`${API_BASE_URL}/api/responses/count/?${query.toString()}`)
}

export const calculateScore = async (roomCode, participantId) => {
  return postJson(`${API_BASE_URL}/api/responses/calculate-score/`, {
    room_code: roomCode,
    participant_id: participantId
  })
}

export const getResponseStatistics = async (roomCode, questionId) => {
  const query = new URLSearchParams({ 
    room_code: roomCode,
    question_id: questionId
  })
  return getJson(`${API_BASE_URL}/api/responses/statistics/?${query.toString()}`)
}

export const getLeaderboard = async (roomCode, questionId) => {
  const query = new URLSearchParams({
    room_code: roomCode,
    question_id: questionId
  })
  return getJson(`${API_BASE_URL}/api/responses/leaderboard/?${query.toString()}`)
}

export const toggleStatistics = async (roomCode, show) => {
  return postJson(`${API_BASE_URL}/api/sessions/toggle-statistics/`, {
    room_code: roomCode,
    show: show
  })
}

export const fetchMySessions = async (participantIds) => {
  return postJson(`${API_BASE_URL}/api/responses/list-my-sessions/`, {
    participant_ids: participantIds
  })
}
