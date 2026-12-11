import { userAuth } from '../components/AuthContext'
import { useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import StudentJoin from './StudentJoin'

const DirectJoin = ({ onJoinSuccess }) => {
    const { isHosting, stopHosting, currSesh, leaveSesh} = userAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (isHosting && currSesh) {
            navigate(`/teacher/session/${currSesh}`, { replace : true })
        } else if (!isHosting && currSesh) {
            navigate(`/session/${currSesh}`, { replace: true })
        }
    }, [isHosting, currSesh, navigate])

    if (currSesh) return null
    return <StudentJoin onJoinSuccess={onJoinSuccess} />
}
export default DirectJoin
