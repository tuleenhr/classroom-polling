import React, {useState, useEffect} from 'react';
import { jwtDecode } from 'jwt-decode';
import activities from '../activities'
import { ACCESS_TOKEN, REFRESH_TOKEN } from '../constants';

const Profile = ({ clearInput = false }) => {

    const token = localStorage.getItem(ACCESS_TOKEN);
    const decoded = jwtDecode(token);

    const [formData, setFormData] = useState({
        username: decoded.username,
        email: decoded.email ?? '',
        first_name: decoded.first_name ?? '',
        last_name: decoded.last_name ?? '',
    });

    const [pwData, setPwData] = useState({
        current_password: '',
        new_password: '',
        confirm_new_password: '',
    });

    const EMAIL_REGEX = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
    const [validEmail, setValidEmail] = useState(true);

    const [status, setStatus] = useState('idle');
    const [message, setMessage] = useState('');
    const [showPw, setShowPw] = useState(false);
    const [userChangesMade, setUserChangesMade] = useState(false);
    const [pwChangesMade, setPwChangesMade] = useState(false);

    const [currentData, setCurrentData] = useState({
      username: decoded.username,
      email: decoded.email ?? '',
      first_name: decoded.first_name ?? '',
      last_name: decoded.last_name ?? '',
    });

    useEffect(() => {
        if(clearInput) {
            setFormData({
              username: decoded.username,
              email: decoded.email ?? '',
              first_name: decoded.first_name ?? '',
              last_name: decoded.last_name ?? '',
            });
            setPwData({ current_password: '', new_password: '', confirm_new_password: '' });
            setShowPw(false);
            setUserChangesMade(false);
            setPwChangesMade(false);
            setMessage('');
            setStatus('idle');
        }
    }, [clearInput]);

    const handleChange = (event) => {
        const { name, value } = event.target
        if (name in formData) {
            setFormData((prev) => ({ ...prev, [name]: value.trim() }));
            setUserChangesMade(true);
        } else if (name in pwData){
            setPwData((prev) => ({ ...prev, [name]: value.trim() }));
            setPwChangesMade(true);
        }
    }

    const handleBlur = () => {
        if(formData.email && !EMAIL_REGEX.test(formData.email)){
            setMessage('Enter a valid email address');
            setValidEmail(false);
        } else {
            setMessage('');
            setValidEmail(true);
        }
    }

    const changePassword = () => {
        if(!showPw){
            setShowPw(true);
        }
        else {
            generateNewJWT();
        }
    }

    const generateNewJWT = async () => {
        setStatus('loading')
        setMessage('')
        try {
            if (validEmail && (userChangesMade || pwChangesMade)) {
                let updated = { ...formData };
                for (const key in updated) {
                    if (updated[key] === ''){
                        updated[key] = (currentData[key] === '') ? '' : currentData[key];
                    }
                }

                if (pwChangesMade && pwData.new_password.length < 9) {
                  setMessage('Password must be at least 9 characters');
                  return;
                }
                if (pwChangesMade && !(pwData.new_password === pwData.confirm_new_password)) {
                  setMessage('Passwords must match');
                  return;
                }

                const res = await activities.put('/api/auth/update/', { ...updated, ...pwData })
                localStorage.setItem(ACCESS_TOKEN, res.data.access)
                localStorage.setItem(REFRESH_TOKEN, res.data.refresh)

                const newDecoded = jwtDecode(res.data.access)
                setCurrentData({
                    username: newDecoded.username,
                    email: newDecoded.email ?? '',
                    first_name: newDecoded.first_name ?? '',
                    last_name: newDecoded.last_name ?? ''
                })
                setFormData(updated);
                setStatus('success');
                setMessage('Successfully updated!');
            } else {
                setMessage('Please edit your details before submitting');
            }
        }catch(error){
            setStatus('error');
            setMessage(error.message);
            setShowPw(false);
        }
    }

    return (
        <section className="settings-page">

            <div className="hidden-user-details">
                <h3>Profile details</h3>
                <div className="form-group">
                    <label className="form-label">
                        Username
                        <input
                            name="username"
                            type="text"
                            value={formData.username}
                            onChange={handleChange}
                            className="form-input"
                            placeholder="new username..."
                        />
                    </label>
                </div>

                <div className="form-group">
                    <label className="form-label">
                        Name
                        <input
                            name="first_name"
                            type="text"
                            value={formData.first_name}
                            onChange={handleChange}
                            className="form-input"
                            placeholder="Jane ..."
                        />
                    </label>
                </div>

                <div className="form-group">
                    <label className="form-label">
                        Surname
                        <input
                            name="last_name"
                            type="text"
                            value={formData.last_name}
                            onChange={handleChange}
                            className="form-input"
                            placeholder="Doe ..."
                        />
                    </label>
                </div>

                <div className="form-group">
                    <label className="form-label">
                        Email
                        <input
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            onBlur={handleBlur}
                            className="form-input"
                            placeholder="example@email.com ..."
                        />
                    </label>
                </div>

                <button type="button" className="btn-primary" onClick={generateNewJWT} disabled={status === 'loading'}>
                    Update details
                </button>
            </div>
            <br/>
            <div className="hidden-user-password">
                <h3>Password</h3>

                <div className="form-group">
                    {showPw && <label htmlFor="current_password" className="form-label">Current password</label>}
                    {showPw && <input
                        type="password"
                        id="current_password"
                        name="current_password"
                        value={pwData.current_password}
                        onChange={handleChange}
                        placeholder="••••••••"
                        className="form-input"
                    />}
                </div>

                <div className="form-group">
                    {showPw && <label htmlFor="new_password" className="form-label">New Password</label>}
                    {showPw && <input
                        type="password"
                        id="new_password"
                        name="new_password"
                        value={pwData.new_password}
                        onChange={handleChange}
                        placeholder="••••••••"
                        className="form-input"
                    />}
                </div>

                <div className="form-group">
                    {showPw && <label htmlFor="confirm_new_password" className="form-label">Confirm New Password</label>}
                    {showPw && <input
                        type="password"
                        id="confirm_new_password"
                        name="confirm_new_password"
                        value={pwData.confirm_new_password}
                        onChange={handleChange}
                        placeholder="••••••••"
                        className="form-input"
                    />}
                </div>
                <button type="button" className="btn-primary profile-password-button" onClick={changePassword} disabled={status === 'loading'}>
                    Change password
                </button>
            </div>
            {message ? <p >{message}</p> : null}
        </section>
    )
}
export default Profile