import { useState } from 'react'

import { loginUser } from '../services/api'
import {ACCESS_TOKEN, REFRESH_TOKEN} from '../constants';

const AuthLogin = ({ onSuccess, onRegister }) => {
  const [formData, setFormData] = useState({ username: '', password: '' })
  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('')

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleLogin = async () => {
    setStatus('loading')
    setMessage('')
    try {
      const res = await loginUser(formData)
      const { access, refresh } = res.data ?? res
      if (!access || !refresh) {
        throw new Error('Login did not return tokens')
      }

      localStorage.setItem(ACCESS_TOKEN, access);
      localStorage.setItem(REFRESH_TOKEN, refresh);
      setStatus('success')
      onSuccess()
    } catch (error) {
      setStatus('error')
      setMessage(error.message)
    }
  }

  return (
    <section className="login-page">
      <h2 className="login-title">Log-In</h2>

      <div className="form-group">
        <label className="form-label">Username / email</label>
        <input
          name="username"
          value={formData.username}
          onChange={handleChange}
          className="form-input"
          placeholder="teacher01 / you@example.co"
        />
      </div>

      <div className="form-group">
        <label className="form-label">Password</label>
        <input
          type="password"
          name="password"
          value={formData.password}
          onChange={handleChange}
          placeholder="••••••••"
          className="form-input"
        />
      </div>

      <button type="button" className="btn-primary auth-submit-button" onClick={handleLogin} disabled={status === 'loading'}>
        Log in
      </button>

      <div className="create-account-link">
        <button type="button" className="btn-secondary" onClick={onRegister} disabled={status === 'loading'}>
          Create account
        </button>
      </div>

      {message ? <p className="status status-error">{message}</p> : null}
    </section>
  )
}

export default AuthLogin
