import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

import Category from '../src/pages/Category'
import {
  deleteActivity,
  createActivity,
  fetchCategory,
  fetchCategorisedActivities,
  fetchUncategorisedActivities
} from '../src/services/api'

const mockNavigate = vi.fn()

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate
}))

vi.mock('../src/services/api', () => ({
  deleteActivity: vi.fn(),
  createActivity: vi.fn(),
  fetchCategory: vi.fn(),
  fetchCategorisedActivities: vi.fn(),
  fetchUncategorisedActivities: vi.fn()
}))

describe('Category page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(window, 'alert').mockImplementation(() => {})
    vi.spyOn(window, 'confirm').mockImplementation(() => true)
  })

  it('loads uncategorised title and activities', async () => {
    fetchUncategorisedActivities.mockResolvedValue({
      activities: [{ id: 1, title: 'A1', owner_username: 'me', visibility: 'private', access_type: 'owner', can_edit: true }]
    })

    render(<Category categoryId="uncategorised" onBack={vi.fn()} />)

    expect(await screen.findByText('Uncategorized Activities')).toBeInTheDocument()
    expect(await screen.findByText('A1')).toBeInTheDocument()
    expect(fetchUncategorisedActivities).toHaveBeenCalled()
  })

  it('loads named category and supports create + open navigation', async () => {
    fetchCategory.mockResolvedValue({ name: 'Science' })
    fetchCategorisedActivities.mockResolvedValue({
      activities: [{ id: 12, title: 'Atoms', owner_username: 'alice', visibility: 'shared', access_type: 'edit', can_edit: true }]
    })
    createActivity.mockResolvedValue({ id: 77 })

    render(<Category categoryId="5" onBack={vi.fn()} />)

    expect(await screen.findByText('Science')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /create an activity/i }))
    await waitFor(() => {
      expect(createActivity).toHaveBeenCalledWith({ category: '5' })
    })
    expect(mockNavigate).toHaveBeenCalledWith('/teacher/activity/77', { state: { fromCategoryId: '5' } })

    fireEvent.click(screen.getByText('Atoms'))
    expect(mockNavigate).toHaveBeenCalledWith('/teacher/activity/12', { state: { fromCategoryId: '5' } })
  })

  it('handles create activity failure with alert', async () => {
    fetchCategory.mockResolvedValue({ name: 'Math' })
    fetchCategorisedActivities.mockResolvedValue({ activities: [] })
    createActivity.mockRejectedValue(new Error('create failed'))

    render(<Category categoryId="2" onBack={vi.fn()} />)
    await screen.findByText('Math')

    fireEvent.click(screen.getByRole('button', { name: /create an activity/i }))
    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith('Failed to create activity. Please try again.')
    })
  })

  it('deletes activity when confirmed and shows error on failure', async () => {
    fetchCategory.mockResolvedValue({ name: 'History' })
    fetchCategorisedActivities.mockResolvedValue({
      activities: [{ id: 4, title: 'WW2', owner_username: 'bob', visibility: 'public', access_type: 'view', can_edit: false }]
    })

    render(<Category categoryId="9" onBack={vi.fn()} />)
    await screen.findByText('WW2')

    window.confirm.mockReturnValueOnce(false)
    fireEvent.click(screen.getByRole('button', { name: /delete/i }))
    expect(deleteActivity).not.toHaveBeenCalled()

    deleteActivity.mockRejectedValueOnce(new Error('delete failed'))
    fireEvent.click(screen.getByRole('button', { name: /delete/i }))
    await waitFor(() => {
      expect(screen.getByText('delete failed')).toBeInTheDocument()
    })
  })
})
