import Profile from '../components/Profile'
import { useState } from 'react'

const Account = ({ onLogout }) => {
    const [showProfile, setShowProfile] = useState(false);
    const [clear, setClear] = useState(false);

    const handleClick = async () => {
        setShowProfile(!showProfile);
        setClear(!showProfile);
    }

    return (
        <div className="teacher-dashboard">
            <header className="dashboard-header flex-row justify-between items-center">
                <h1 className="dashboard-title">Account Settings</h1>
                <div className="flex-row gap-sm">
                    <button className={`btn-primary ${showProfile ? 'btn-secondary' : ''}`} onClick={handleClick}>
                        {showProfile ? 'Hide Profile' : 'Edit Profile'}
                    </button>
                    <button className="btn-danger" onClick={onLogout}>
                        Sign Out
                    </button>
                </div>
            </header>
            
            <div className="dashboard-content">
                {showProfile ? (
                    <div className="dashboard-card form-container">
                        <Profile clearInput={clear}/>
                    </div>
                ) : (
                    <div className="dashboard-card account-empty-state">
                        <h3 className="text-muted">Select Edit Profile to make changes to your account</h3>
                    </div>
                )}
            </div>
        </div>
    )
}
export default Account