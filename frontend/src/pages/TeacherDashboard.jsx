import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QRCodeCanvas } from 'qrcode.react'
import { userAuth } from '../components/AuthContext'

import {
  copyActivity,
  createActivity,
  deleteActivity,
  deleteCategory,
  fetchActivities,
  fetchCategories,
  startSession
} from '../services/api'

const TeacherDashboard = () => {
  const navigate = useNavigate()
  const { isHosting, host, stopHosting, enterSesh, leaveSesh, currSesh } = userAuth();

  const [activities, setActivities] = useState([])
  const [ownedActivities, setOwnedActivities] = useState([])
  const [sharedActivities, setSharedActivities] = useState([])
  const [publicActivities, setPublicActivities] = useState([])
  const [categories, setCategories] = useState([])
  const [publicTitleFilter, setPublicTitleFilter] = useState('')
  const [publicOwnerFilter, setPublicOwnerFilter] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [isStarting, setIsStarting] = useState(false)
  const [copyingActivityId, setCopyingActivityId] = useState(null)
  const [error, setError] = useState('')
  const [selectedActivityId, setSelectedActivityId] = useState('')

  const publicSearchActive = Boolean(publicTitleFilter.trim() || publicOwnerFilter.trim())
  const hostableActivities = useMemo(
    () => activities.filter((activity) => activity.can_host),
    [activities]
  )

  const loadActivities = async (filters = {}) => {
    try {
      const data = await fetchActivities(filters)
      setActivities(data.activities || [])
      setOwnedActivities(data.owned_activities || [])
      setSharedActivities(data.shared_activities || [])
      setPublicActivities(data.public_activities || [])
    } catch (err) {
      console.error('Failed to load activities', err)
      setError(err.message || 'Failed to load activities')
    }
  }

  const loadCategories = async () => {
    try {
      const data = await fetchCategories()
      setCategories(data || [])
    } catch (err) {
      console.error('Failed to load categories', err)
    }
  }

  useEffect(() => {
    loadActivities()
    loadCategories()
  }, [])

  useEffect(() => {
    if (isHosting && currSesh){
      navigate(`/teacher/session/${currSesh}`, { replace : true })
    }
    else if (currSesh){
      navigate(`/session/${currSesh}`, { replace : true })
    }
  }, [isHosting, currSesh])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      loadActivities({
        publicTitle: publicTitleFilter.trim(),
        publicOwner: publicOwnerFilter.trim()
      })
    }, 250)

    return () => window.clearTimeout(timeoutId)
  }, [publicTitleFilter, publicOwnerFilter])

  const handleStartSession = async () => {
    if (!selectedActivityId) {
      setError('Please select an activity first')
      return
    }

    const activityExists = hostableActivities.some((activity) => String(activity.id) === String(selectedActivityId))
    if (!activityExists) {
      setError('Selected activity no longer exists. Please select a different activity.')
      setSelectedActivityId('')
      await loadActivities()
      return
    }

    setError('')
    setIsStarting(true)
    try {
      const data = await startSession(selectedActivityId)
      host()
      enterSesh(data.room_code || '')
      setRoomCode(data.room_code || '')
    } catch (err) {
      setError(err?.message || 'Unable to start session')
      leaveSesh()
      stopHosting()
      if (err?.message?.includes('not found') || err?.message?.includes('deleted')) {
        setSelectedActivityId('')
        await loadActivities()
      }
    } finally {
      setIsStarting(false)
    }
  }

  const handleCreateActivity = async () => {
    const title = window.prompt('Enter a title for the new activity:', 'Untitled activity')
    if (title === null) return

    try {
      const data = await createActivity(title)
      navigate(`/teacher/activity/${data.id}`)
    } catch (err) {
      console.error('Failed to create activity:', err)
      setError(err?.message || 'Failed to create activity. Please try again.')
    }
  }

  const handleDeleteActivity = async (activityId) => {
    if (!confirm('Are you sure you want to delete this activity?')) return

    try {
      await deleteActivity(activityId)
      if (selectedActivityId === String(activityId)) {
        setSelectedActivityId('')
      }
      await loadActivities({
        publicTitle: publicTitleFilter.trim(),
        publicOwner: publicOwnerFilter.trim()
      })
      await loadCategories()
    } catch (err) {
      console.error('Failed to delete activity', err)
      setError(err?.message || 'Failed to delete activity. Please try again.')
    }
  }

  const handleDeleteCategory = async (categoryId) => {
    if (!window.confirm('Delete this category? Activities will become uncategorised.')) return

    try {
      await deleteCategory(categoryId)
      await loadCategories()
      await loadActivities({
        publicTitle: publicTitleFilter.trim(),
        publicOwner: publicOwnerFilter.trim()
      })
    } catch (err) {
      console.error('Failed to delete category', err)
      setError(err?.message || 'Failed to delete category')
    }
  }

  const handleCopyActivity = async (activityId) => {
    setError('')
    setCopyingActivityId(activityId)
    try {
      const copiedActivity = await copyActivity(activityId)
      navigate(`/teacher/activity/${copiedActivity.id}`)
    } catch (err) {
      console.error('Failed to copy activity', err)
      setError(err?.message || 'Failed to add activity to your activities.')
    } finally {
      setCopyingActivityId(null)
    }
  }

  const joinLink = `${window.location.origin}/join/${roomCode}`
  const uncategorisedCount = ownedActivities.filter((activity) => !activity.category).length

  const renderActivitySection = (heading, activityList, emptyMessage, extraContent = null) => (
    <section className="dashboard-section mt-lg">
      <h3 className="mb-sm">{heading}</h3>
      {extraContent && <div className="mb-md">{extraContent}</div>}
      {activityList.length === 0 ? (
        <p className="text-muted">{emptyMessage}</p>
      ) : (
        <ul className="activity-list">
          {activityList.map((activity) => (
            <li key={activity.id} className="activity-item">
              <div className="activity-item-inner">
                <div className="teacher-dashboard-activity-summary">
                  <strong
                    className="activity-item-title"
                    onClick={() => navigate(`/teacher/activity/${activity.id}`)}
                  >
                    {activity.title || `Activity ${activity.id}`}
                  </strong>
                  <p className="text-muted teacher-dashboard-activity-meta">
                    Owner: {activity.owner_username} | Visibility: {activity.visibility} | Access: {activity.access_type}
                    {activity.category ? ` | Category: ${activity.category.name}` : ''}
                    {activity.can_host && !activity.can_edit ? ' | Hostable' : ''}
                  </p>
                </div>
                <div className="flex-row gap-sm">
                  <button className="btn-secondary" type='button' onClick={() => navigate(`/teacher/activity/${activity.id}`)}>
                    {activity.can_edit ? 'Open' : 'View'}
                  </button>
                  {heading === 'Public Activities' && (
                    <button
                      className="btn-success"
                      type='button'
                      onClick={() => handleCopyActivity(activity.id)}
                      disabled={copyingActivityId === activity.id}
                    >
                      {copyingActivityId === activity.id ? 'Adding...' : 'Add to My Activities'}
                    </button>
                  )}
                  {activity.access_type === 'owner' && (
                    <button className="btn-danger" type='button' onClick={() => handleDeleteActivity(activity.id)}>
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  return (
    <div className="dashboard-container">
      <div className="dashboard-header flex-row justify-between">
        <h2>Teacher Dashboard</h2>
      </div>

      {!roomCode ? (
        <div className="dashboard-content">
          <section className="dashboard-section dashboard-card teacher-dashboard-section">
            <h3 className="mb-md">Start Live Session</h3>
            {hostableActivities.length === 0 ? (
              <p className="text-muted">Create or open a hostable activity before starting a session.</p>
            ) : (
              <div className="flex-col gap-sm">
                <label className="flex-col gap-sm">
                  <span className="text-muted teacher-dashboard-label">Select Activity:</span>
                  <select
                    className="input-field"
                    value={selectedActivityId}
                    onChange={(e) => setSelectedActivityId(e.target.value)}
                  >
                    <option value=''>-- Select an activity --</option>
                    {hostableActivities.map((activity) => (
                      <option key={activity.id} value={activity.id}>
                        {activity.title || `Activity ${activity.id}`} ({activity.access_type})
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type='button'
                  className="btn-primary teacher-dashboard-fit-button"
                  onClick={handleStartSession}
                  disabled={isStarting || !selectedActivityId}
                >
                  {isStarting ? 'Starting...' : 'Start New Live Session'}
                </button>
              </div>
            )}
            {error && <p className="error-message mt-md">{error}</p>}
          </section>

          <div className="flex-row gap-sm mb-lg">
            <button className="btn-primary" type='button' onClick={handleCreateActivity}>Create an Activity</button>
          </div>

          {renderActivitySection('My Activities', ownedActivities, 'No activities yet.')}
          {renderActivitySection('Shared With Me', sharedActivities, 'No shared activities yet.')}
          {renderActivitySection(
              'Public Activities',
              publicActivities,
              publicSearchActive ? 'No public activities found.' : 'Search by title or owner to view public activities.',
              <div className="flex-row gap-sm teacher-dashboard-filter-row">
              <input
                type='text'
                className="input-field teacher-dashboard-filter-input"
                value={publicTitleFilter}
                onChange={(e) => setPublicTitleFilter(e.target.value)}
                placeholder='Search public activity title'
              />
              <input
                type='text'
                className="input-field teacher-dashboard-filter-input"
                value={publicOwnerFilter}
                onChange={(e) => setPublicOwnerFilter(e.target.value)}
                placeholder='Search public activity owner'
              />
            </div>
          )}

          <section className="dashboard-section mt-lg">
            <h3 className="mb-sm">Your Categories</h3>
            {ownedActivities.length === 0 ? (
              <p className="text-muted">No owned activities yet.</p>
            ) : (
              <>
                {uncategorisedCount > 0 && (
                  <div className="flex-row gap-md align-center mb-md">
                    <span className="text-muted">There are {uncategorisedCount} uncategorised activities.</span>
                    <button className="btn-secondary" onClick={() => navigate('/teacher/category/uncategorised')}>
                      View uncategorised activities
                    </button>
                  </div>
                )}

                {categories.length === 0 ? (
                  <p className="text-muted mt-md">No categories yet.</p>
                ) : (
                  <div className="teacher-dashboard-category-grid">
                    {categories.map((category) => {
                      const count = ownedActivities.filter((activity) => activity.category && activity.category.id === category.id).length

                      return (
                        <div
                          key={category.id}
                          className="activity-item teacher-dashboard-category-card"
                          onClick={() => navigate(`/teacher/category/${category.id}`)}
                        >
                          <div className="activity-item-inner teacher-dashboard-category-body">
                            <strong className="activity-item-title">{category.name || `Category ${category.id}`}</strong>
                            <div className="text-muted">{count} activities</div>
                          </div>
                          
                          <div className="teacher-dashboard-category-footer">
                            <button
                              className="btn-danger"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteCategory(category.id)
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      ) : (
        <div className="dashboard-card dashboard-section mb-lg">
          <h3 className="mb-md">Session Active: {roomCode}</h3>
          <div className="flex-row gap-lg align-center teacher-dashboard-session-layout">
            <div className="teacher-dashboard-qr-card">
              <QRCodeCanvas value={joinLink} size={150} />
            </div>
            <div className="flex-col gap-md">
              <p className="text-muted teacher-dashboard-session-note">Students can scan this QR code to join.</p>
              <button
                className="btn-primary"
                onClick={() => navigate(`/teacher/session/${roomCode}`)}
              >
                Go to Session Control Page
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <p className="error-message">{error}</p>}
    </div>
  )
}

export default TeacherDashboard