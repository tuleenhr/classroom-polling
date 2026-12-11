import { useState } from 'react'

import { registerUser } from '../services/api'

const AuthRegister = ({ onSuccess }) => {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    confirmPassword: ''
  })
  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('')

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleRegister = async () => {
    setStatus('loading')
    setMessage('')
    if (formData.password.length < 9) {
      setStatus('error')
      setMessage('Password must be at least 9 characters.')
      return
    }
    if (
      formData.username &&
      formData.password.toLowerCase().includes(formData.username.toLowerCase())
    ) {
      setStatus('error')
      setMessage('Password cannot contain the username.')
      return
    }
    try {
      await registerUser(formData)
      setStatus('success')
      setMessage('Account created. You can log in now.')
      onSuccess()
    } catch (error) {
      setStatus('error')
      setMessage(error.message)
    }
  }

  return (
    <section className="login-page">
      <h2 className="login-title">Register</h2>

      <div className="form-group">
        <label className="form-label">Username</label>
        <input
          name="username"
          value={formData.username}
          onChange={handleChange}
          className="form-input"
        />
      </div>

      <div className="form-group">
        <label className="form-label">Password</label>
        <input
          type="password"
          name="password"
          value={formData.password}
          onChange={handleChange}
          className="form-input"
        />
      </div>

      <div className="form-group">
        <label className="form-label">Re-enter password</label>
        <input
          type="password"
          name="confirmPassword"
          value={formData.confirmPassword}
          onChange={handleChange}
          className="form-input"
        />
      </div>

      <button type="button" className="btn-primary auth-submit-button" onClick={handleRegister} disabled={status === 'loading'}>
        Sign up
      </button>

      <div className="create-account-link">
        <button type="button" className="btn-secondary" onClick={onSuccess} disabled={status === 'loading'}>
          Log in
        </button>
      </div>

      {message ? <p className="status status-error">{message}</p> : null}
    </section>
  )
}

export default AuthRegister
