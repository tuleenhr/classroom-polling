import { createClientId } from '../utils/randomId'

export const emptySortableItems = () => [{ id: createClientId(), title: '' }, { id: createClientId(), title: '' }]

export const createEmptyQuestionForm = () => ({
  questionText: '',
  questionType: 'true_false',
  answer: '',
  options: ['', ''],
  correctAnswerIndex: 0,
  creating: false,
  showCreateForm: false,
  codeSnippet: '',
  codeLanguage: 'python',
  showCodeInput: false,
  editingQuestionId: null,
  sortableItems: emptySortableItems(),
  correctAnswers: [''],
  timeLimit: ''
})

export const createInitialSettings = () => ({
  activityTitle: '',
  visibility: 'private',
  selectedCollaborators: [],
  collaboratorQuery: '',
  collaboratorResults: [],
  searchingCollaborators: false,
  categoryInput: '',
  newCategoryInput: '',
  allCategories: []
})

export const buildQuestionPayload = (form) => {
  let answerValue = null
  if (form.questionType === 'true_false') {
    if (form.answer === 'true') answerValue = true
    if (form.answer === 'false') answerValue = false
  }

  let optionsValue = null
  let correctIndex = null
  if (form.questionType === 'mcq') {
    const validOptions = []
    const indexMap = {}
    let nextIndex = 0

    form.options.forEach((option, originalIndex) => {
      if (option.trim() !== '') {
        validOptions.push(option.trim())
        indexMap[originalIndex] = nextIndex
        nextIndex += 1
      }
    })

    optionsValue = validOptions
    correctIndex = indexMap[form.correctAnswerIndex] !== undefined ? indexMap[form.correctAnswerIndex] : 0
  }

  let sortableItemsValue = null
  if (form.questionType === 'ordering') {
    sortableItemsValue = form.sortableItems
      .filter((item) => item.title.trim() !== '')
      .map((item) => item.title.trim())
  }

  let correctAnswersValue = null
  if (form.questionType === 'text') {
    correctAnswersValue = form.correctAnswers
      .filter((item) => item.trim() !== '')
      .map((item) => item.trim())
    if (correctAnswersValue.length === 0) {
      correctAnswersValue = null
    }
  }

  return {
    question_text: form.questionText.trim(),
    question_type: form.questionType,
    answer: answerValue,
    options: optionsValue,
    sortable_items: sortableItemsValue,
    correct_answer_index: correctIndex,
    code_snippet: form.codeSnippet,
    code_language: form.codeLanguage,
    correct_answers: correctAnswersValue,
    time_limit: form.timeLimit ? parseInt(form.timeLimit, 10) : null
  }
}

export const hydrateQuestionForm = (question) => {
  const baseForm = createEmptyQuestionForm()
  const nextForm = {
    ...baseForm,
    editingQuestionId: question.id,
    showCreateForm: true,
    questionText: question.question_text,
    questionType: question.question_type,
    codeSnippet: question.code_snippet || '',
    codeLanguage: question.code_language || 'python',
    showCodeInput: Boolean(question.code_snippet),
    timeLimit: question.time_limit || ''
  }

  if (question.question_type === 'true_false') {
    nextForm.answer = question.answer === true ? 'true' : question.answer === false ? 'false' : ''
    return nextForm
  }

  if (question.question_type === 'mcq') {
    nextForm.options = question.options && question.options.length > 0 ? question.options : ['', '']
    nextForm.correctAnswerIndex = question.correct_answer_index !== null ? question.correct_answer_index : 0
    return nextForm
  }

  if (question.question_type === 'text') {
    nextForm.correctAnswers = question.correct_answers && question.correct_answers.length > 0
      ? question.correct_answers
      : ['']
    return nextForm
  }

  nextForm.sortableItems = question.sortable_items && question.sortable_items.length > 0
    ? question.sortable_items.map((itemText) => ({ id: createClientId(), title: itemText }))
    : emptySortableItems()
  return nextForm
}

export const validateQuestionForm = (questionForm) => {
  if (!questionForm.questionText.trim()) {
    return 'Question text is required'
  }

  if (questionForm.questionType === 'mcq') {
    const validOptions = questionForm.options.filter((option) => option.trim() !== '')
    if (validOptions.length < 2) {
      return 'MCQ questions require at least 2 options'
    }
    if (questionForm.correctAnswerIndex < 0 || questionForm.correctAnswerIndex >= validOptions.length) {
      return 'Please select a valid correct answer'
    }
  }

  if (questionForm.questionType === 'text') {
    const validAnswers = questionForm.correctAnswers.filter((item) => item.trim() !== '')
    if (validAnswers.length > 10) {
      return 'Maximum 10 acceptable answers allowed'
    }
    for (const item of validAnswers) {
      if (item.length > 500) {
        return 'Each correct answer must be 500 characters or less'
      }
    }
  }

  if (questionForm.questionType === 'ordering') {
    const validSortableItems = questionForm.sortableItems.filter((item) => item.title.trim() !== '')
    if (validSortableItems.length < 2) {
      return 'Ordering questions require at least 2 non-empty options'
    }
  }

  return ''
}
