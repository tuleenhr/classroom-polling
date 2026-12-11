import { userAuth } from '../AuthContext'
import { useNavigate } from 'react-router-dom'

function ParticipantListCard({ participants, participantId, participantsError }) {
    const { leaveSesh, currSesh } = userAuth();
    const navigate = useNavigate();


    const handleForcedExit = () => {
        if (currSesh && participantsError === "Invalid or inactive room code") {
            sessionStorage.removeItem('participantId')
            sessionStorage.removeItem('participantRoomCode')
            leaveSesh()
            navigate('/join', { replace: true })
            return
        }
        return <p className="error-text">{participantsError}</p>
    }

  return (
    <div className="participant-list">
      <h4>People in room</h4>
      {participants.length ? (
        <ul>
          {participants.map((person) => (
            <li key={person.id}>
              {person.name} {person.role === 'teacher' ? '(Teacher)' : null}
              {person.id === participantId ? ' (You)' : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">No one has joined yet.</p>
      )}
      {participantsError ? handleForcedExit() : null}
    </div>
  )
}

export default ParticipantListCard
