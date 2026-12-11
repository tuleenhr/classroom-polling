import { describe, it, expect, vi, beforeEach } from 'vitest'

import {
  emptySortableItems,
  createEmptyQuestionForm,
  createInitialSettings,
  buildQuestionPayload,
  hydrateQuestionForm,
  validateQuestionForm
} from '../src/hooks/activityEditorHelpers'

vi.mock('../src/utils/randomId', () => ({
  createClientId: vi.fn(() => 'cid')
}))

describe('activityEditorHelpers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('creates initial empty structures', () => {
    const sortable = emptySortableItems()
    expect(sortable).toHaveLength(2)
    expect(sortable[0]).toEqual({ id: 'cid', title: '' })

    const form = createEmptyQuestionForm()
    expect(form.questionType).toBe('true_false')
    expect(form.options).toEqual(['', ''])
    expect(form.correctAnswers).toEqual([''])

    const settings = createInitialSettings()
    expect(settings.visibility).toBe('private')
    expect(settings.selectedCollaborators).toEqual([])
  })

  it('builds payloads for true_false, mcq, text and ordering', () => {
    expect(buildQuestionPayload({
      questionText: ' TF ',
      questionType: 'true_false',
      answer: 'true',
      options: [],
      correctAnswerIndex: 0,
      sortableItems: [],
      codeSnippet: '',
      codeLanguage: 'python',
      correctAnswers: [],
      timeLimit: ''
    }).answer).toBe(true)

    const mcqPayload = buildQuestionPayload({
      questionText: 'mcq',
      questionType: 'mcq',
      answer: '',
      options: [' A ', '', 'C '],
      correctAnswerIndex: 2,
      sortableItems: [],
      codeSnippet: '',
      codeLanguage: 'python',
      correctAnswers: [],
      timeLimit: '30'
    })
    expect(mcqPayload.options).toEqual(['A', 'C'])
    expect(mcqPayload.correct_answer_index).toBe(1)
    expect(mcqPayload.time_limit).toBe(30)

    const orderingPayload = buildQuestionPayload({
      questionText: 'ord',
      questionType: 'ordering',
      answer: '',
      options: [],
      correctAnswerIndex: 0,
      sortableItems: [{ title: ' a ' }, { title: '' }, { title: 'b' }],
      codeSnippet: '',
      codeLanguage: 'python',
      correctAnswers: [],
      timeLimit: ''
    })
    expect(orderingPayload.sortable_items).toEqual(['a', 'b'])

    const textPayload = buildQuestionPayload({
      questionText: 'txt',
      questionType: 'text',
      answer: '',
      options: [],
      correctAnswerIndex: 0,
      sortableItems: [],
      codeSnippet: '',
      codeLanguage: 'python',
      correctAnswers: [' yes ', ''],
      timeLimit: ''
    })
    expect(textPayload.correct_answers).toEqual(['yes'])
  })

  it('hydrates forms for each question type', () => {
    const tf = hydrateQuestionForm({
      id: 1,
      question_text: 'tf',
      question_type: 'true_false',
      answer: false
    })
    expect(tf.answer).toBe('false')
    expect(tf.showCreateForm).toBe(true)

    const mcq = hydrateQuestionForm({
      id: 2,
      question_text: 'mcq',
      question_type: 'mcq',
      options: ['A'],
      correct_answer_index: 0
    })
    expect(mcq.options).toEqual(['A'])

    const text = hydrateQuestionForm({
      id: 3,
      question_text: 'text',
      question_type: 'text',
      correct_answers: []
    })
    expect(text.correctAnswers).toEqual([''])

    const ord = hydrateQuestionForm({
      id: 4,
      question_text: 'ord',
      question_type: 'ordering',
      sortable_items: ['x', 'y']
    })
    expect(ord.sortableItems).toHaveLength(2)
    expect(ord.sortableItems[0].title).toBe('x')
  })

  it('validates question form rules', () => {
    expect(validateQuestionForm({
      questionText: ' ',
      questionType: 'true_false',
      options: ['', ''],
      correctAnswerIndex: 0,
      correctAnswers: [''],
      sortableItems: []
    })).toMatch(/Question text is required/)

    expect(validateQuestionForm({
      questionText: 'mcq',
      questionType: 'mcq',
      options: ['A', ''],
      correctAnswerIndex: 0,
      correctAnswers: [''],
      sortableItems: []
    })).toMatch(/at least 2 options/)

    expect(validateQuestionForm({
      questionText: 'text',
      questionType: 'text',
      options: [],
      correctAnswerIndex: 0,
      correctAnswers: Array.from({ length: 11 }).map(() => 'a'),
      sortableItems: []
    })).toMatch(/Maximum 10/)

    expect(validateQuestionForm({
      questionText: 'ord',
      questionType: 'ordering',
      options: [],
      correctAnswerIndex: 0,
      correctAnswers: [''],
      sortableItems: [{ title: '' }]
    })).toMatch(/at least 2 non-empty options/)

    expect(validateQuestionForm({
      questionText: 'ok',
      questionType: 'true_false',
      options: [],
      correctAnswerIndex: 0,
      correctAnswers: [''],
      sortableItems: []
    })).toBe('')
  })
})
