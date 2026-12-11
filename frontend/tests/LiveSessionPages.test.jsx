import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

import StudentLiveSession from '../src/pages/StudentLiveSession'
import TeacherLiveSession from '../src/pages/TeacherLiveSession'
import { userAuth } from '../src/components/AuthContext'

const mockNavigate = vi.fn()
const mockUseParams = vi.fn()
const mockUseLocation = vi.fn()
const mockLeaveSesh = vi.fn()

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useParams: () => mockUseParams(),
  useLocation: () => mockUseLocation()
}))

vi.mock('../src/components/AuthContext', () => ({
  userAuth: vi.fn()
}))

vi.mock('../src/pages/LivePollView', () => ({
  default: ({ roomCode, participantId, onLeave }) => (
    <div>
      <p data-testid="room">{roomCode}</p>
      <p data-testid="participant">{participantId === null ? 'null' : String(participantId)}</p>
      <button type="button" onClick={onLeave}>Leave</button>
    </div>
  )
}))

describe('Live session pages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    localStorage.clear()
    userAuth.mockReturnValue({ leaveSesh: mockLeaveSesh })
    mockUseLocation.mockReturnValue({ state: undefined })
  })

  it('student page redirects when room code is missing', () => {
    mockUseParams.mockReturnValue({})
    render(<StudentLiveSession />)

    expect(mockNavigate).toHaveBeenCalledWith('/join', { replace: true })
    expect(screen.queryByTestId('room')).not.toBeInTheDocument()
  })

  it('student page reads participant from route state and persists it', () => {
    mockUseParams.mockReturnValue({ roomCode: 'ROOM1' })
    mockUseLocation.mockReturnValue({ state: { participantId: 'p-123' } })

    render(<StudentLiveSession />)

    expect(screen.getByTestId('room')).toHaveTextContent('ROOM1')
    expect(screen.getByTestId('participant')).toHaveTextContent('p-123')
    expect(sessionStorage.getItem('participantId')).toBe('p-123')
    expect(sessionStorage.getItem('participantRoomCode')).toBe('ROOM1')
  })

  it('student page loads participant from storage for same room', () => {
    sessionStorage.setItem('participantId', 'stored-id')
    sessionStorage.setItem('participantRoomCode', 'ROOM1')
    mockUseParams.mockReturnValue({ roomCode: 'ROOM1' })

    render(<StudentLiveSession />)
    expect(screen.getByTestId('participant')).toHaveTextContent('stored-id')
  })

  it('student page ignores stored participant for different room', () => {
    sessionStorage.setItem('participantId', 'stored-id')
    sessionStorage.setItem('participantRoomCode', 'ROOM_X')
    mockUseParams.mockReturnValue({ roomCode: 'ROOM1' })

    render(<StudentLiveSession />)
    expect(screen.getByTestId('participant')).toHaveTextContent('null')
  })

  it('student leave clears storage and navigates', () => {
    sessionStorage.setItem('participantId', 'p1')
    sessionStorage.setItem('participantRoomCode', 'ROOM1')
    mockUseParams.mockReturnValue({ roomCode: 'ROOM1' })

    render(<StudentLiveSession />)
    fireEvent.click(screen.getByRole('button', { name: /leave/i }))

    expect(sessionStorage.getItem('participantId')).toBeNull()
    expect(sessionStorage.getItem('participantRoomCode')).toBeNull()
    expect(mockLeaveSesh).toHaveBeenCalled()
    expect(mockNavigate).toHaveBeenCalledWith('/join', { replace: true })
  })

  it('teacher page redirects when room code is missing', () => {
    mockUseParams.mockReturnValue({})
    render(<TeacherLiveSession />)

    expect(mockNavigate).toHaveBeenCalledWith('/teacher')
    expect(screen.queryByTestId('room')).not.toBeInTheDocument()
  })

  it('teacher page renders room and leaves to dashboard', () => {
    mockUseParams.mockReturnValue({ roomCode: 'ABC123' })
    render(<TeacherLiveSession />)

    expect(screen.getByTestId('room')).toHaveTextContent('ABC123')
    expect(screen.getByTestId('participant')).toHaveTextContent('null')

    fireEvent.click(screen.getByRole('button', { name: /leave/i }))
    expect(mockLeaveSesh).toHaveBeenCalled()
    expect(mockNavigate).toHaveBeenCalledWith('/teacher')
  })
})
