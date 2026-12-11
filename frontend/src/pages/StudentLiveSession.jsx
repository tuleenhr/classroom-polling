import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import LivePollView from './LivePollView'
import { userAuth } from '../components/AuthContext'

const StudentLiveSession = () => {
  const { roomCode } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { leaveSesh } = userAuth()
  
  const [participantId, setParticipantId] = useState(() => {
    const fromState = location.state?.participantId
    if (fromState) {
      return fromState
    }
    const storedRoom = sessionStorage.getItem('participantRoomCode') || localStorage.getItem('participantRoomCode')
    if (storedRoom && roomCode && storedRoom !== roomCode) {
      return null
    }
    return sessionStorage.getItem('participantId') || localStorage.getItem('participantId')
  })

  useEffect(() => {
    if (!roomCode) {
      navigate('/join', { replace: true })
    }
  }, [navigate, roomCode])

  useEffect(() => {
    const fromState = location.state?.participantId
    if (roomCode && fromState) {
      sessionStorage.setItem('participantId', fromState)
      sessionStorage.setItem('participantRoomCode', roomCode)
      setParticipantId(fromState)
    }
  }, [location.state, roomCode])

  const handleLeave = () => {
    sessionStorage.removeItem('participantId')
    sessionStorage.removeItem('participantRoomCode')
    leaveSesh()
    navigate('/join', { replace: true })
  }

  if (!roomCode) {
    return null
  }

  return (
    <LivePollView
      roomCode={roomCode}
      participantId={participantId}
      onLeave={handleLeave}
    />
  )
}

export default StudentLiveSession
