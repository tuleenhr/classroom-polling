import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import LivePollView from './LivePollView'
import { userAuth } from '../components/AuthContext'

const TeacherLiveSession = () => {
  const { roomCode } = useParams()
  const navigate = useNavigate()
  const { leaveSesh } = userAuth()

  useEffect(() => {
    if (!roomCode) {
      navigate('/teacher')
    }
  }, [navigate, roomCode])

  if (!roomCode) {
    return null
  }

  const handleLeave = () => {
    leaveSesh()
    navigate('/teacher')
  }

  return (
    <LivePollView
      roomCode={roomCode}
      participantId={null}
      onLeave={handleLeave}
    />
  )
}

export default TeacherLiveSession
