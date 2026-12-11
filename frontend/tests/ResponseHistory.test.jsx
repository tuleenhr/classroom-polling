import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

import ResponseHistory from '../src/pages/ResponseHistory'
import * as api from '../src/services/api'

vi.mock('../src/services/api', () => ({
  API_BASE_URL: 'http://test.local',
  fetchMySessions: vi.fn()
}))

vi.mock('../src/components/ResponseItem.jsx', () => ({
  default: ({ question, answer, isCorrect }) => (
    <div data-testid="response-item">
      {question} | {answer} | {isCorrect ? 'Correct' : 'Incorrect'}
    </div>
  )
}))

describe('ResponseHistory page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(global, 'fetch')
  })

  it('shows empty-state when no local participant history exists', async () => {
    api.fetchMySessions.mockResolvedValue({ sessions: [] })

    render(<ResponseHistory />)
    expect(await screen.findByText(/No session history found on this device/i)).toBeInTheDocument()
  })

  it('loads sessions and renders response items for selected session', async () => {
    localStorage.setItem('participantHistory', JSON.stringify(['p1']))
    api.fetchMySessions.mockResolvedValue({
      sessions: [{ participant_id: 'p1', room_code: 'RM1', date: '2026-01-01' }]
    })
    fetch.mockResolvedValue({
      json: async () => ({
        answers: [
          { question: 'Q1', your_answer: 'A', is_correct: true, type: 'text', correct_answer: 'A' },
          { question: 'Q2', your_answer: 'B', is_correct: false, type: 'mcq', correct_answer: 'C' }
        ]
      })
    })

    render(<ResponseHistory />)

    expect(await screen.findByText(/Response History/i)).toBeInTheDocument()
    await waitFor(() => {
      expect(api.fetchMySessions).toHaveBeenCalledWith(['p1'])
    })
    expect(await screen.findAllByTestId('response-item')).toHaveLength(2)
    expect(screen.getByText(/Accuracy:/)).toBeInTheDocument()
    expect(screen.getByText(/50%/)).toBeInTheDocument()
  })

  it('downloads CSV for loaded responses', async () => {
    localStorage.setItem('participantHistory', JSON.stringify(['p2']))
    api.fetchMySessions.mockResolvedValue({
      sessions: [{ participant_id: 'p2', room_code: 'RM2', date: '2026-01-02' }]
    })
    fetch.mockResolvedValue({
      json: async () => ({
        answers: [{ question: 'Q1', your_answer: 'A', is_correct: true, type: 'text', correct_answer: 'A' }]
      })
    })

    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const appendSpy = vi.spyOn(document.body, 'appendChild')
    const removeSpy = vi.spyOn(document.body, 'removeChild')

    render(<ResponseHistory />)
    await screen.findByTestId('response-item')

    fireEvent.click(screen.getByRole('button', { name: /csv/i }))
    expect(createObjectURL).toHaveBeenCalled()
    expect(appendSpy).toHaveBeenCalled()
    expect(removeSpy).toHaveBeenCalled()
    expect(revokeObjectURL).toHaveBeenCalled()
  })

  it('deletes selected session from local history when confirmed', async () => {
    localStorage.setItem('participantHistory', JSON.stringify(['p1', 'p2']))
    api.fetchMySessions
      .mockResolvedValueOnce({
        sessions: [{ participant_id: 'p1', room_code: 'RM1', date: '2026-01-01' }]
      })
      .mockResolvedValueOnce({
        sessions: []
      })
    fetch.mockResolvedValue({
      json: async () => ({ answers: [{ question: 'Q1', your_answer: 'A', is_correct: true, type: 'text', correct_answer: 'A' }] })
    })

    render(<ResponseHistory />)
    await screen.findByRole('button', { name: /🗑️/i })
    fireEvent.click(screen.getByRole('button', { name: /🗑️/i }))

    await waitFor(() => {
      expect(window.confirm).toHaveBeenCalled()
    })
    expect(localStorage.getItem('participantHistory')).toBe(JSON.stringify(['p2']))
  })
})
