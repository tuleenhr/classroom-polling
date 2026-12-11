import { ACCESS_TOKEN } from '../constants';
import { jwtDecode } from 'jwt-decode';

const AuthChoice = ({ onJoin, onMake, health }) => {
    let username = "Guest";
    try {
        const token = localStorage.getItem(ACCESS_TOKEN);
        if (token) {
            const decoded = jwtDecode(token);
            username = decoded.username;
        }
    } catch {
        // Token invalid or doesn't exist
    }

  return (
    <div className="teacher-dashboard">
      <div className="dashboard-content">
        <header className="dashboard-header auth-choice-header">
          <h1>Hello {username}!</h1>
          <p className="text-muted mt-sm">Welcome to KCLHoot!</p>
          <p className={`mt-sm auth-choice-status ${health === 'ok' ? 'auth-choice-status-ok' : 'auth-choice-status-error'}`}>
            System Status: {health}
          </p>
        </header>

        <div className="action-row">
          <button type="button" className="btn-primary btn-lg" onClick={onJoin}>
            Join a session
          </button>
          <button type="button" className="btn-secondary btn-lg" onClick={onMake}>
            Host a session
          </button>
        </div>
      </div>
    </div>
  )
}

export default AuthChoice
