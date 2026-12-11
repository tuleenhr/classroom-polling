import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { deleteActivity, createActivity, fetchCategory, fetchCategorisedActivities, fetchUncategorisedActivities } from '../services/api'

const Category = ({ categoryId, onBack }) => {
    const navigate = useNavigate()
    const [activities, setActivities] = useState([])
    const [error, setError] = useState('')
    const [selectedActivityId, setSelectedActivityId] = useState('')
    const [categoryName, setCategoryName] = useState("")

  
    async function loadCategoryTitle() {
        if (categoryId == 'uncategorised') {
            setCategoryName("Uncategorized Activities")
            return
        }
        try {
            const data = await fetchCategory(categoryId)
            setCategoryName(data.name || "")
        } catch (err) {
            console.error('Error loading category name', err)
            setError(err.message || 'Failed to load category name')
        }
    }
    

  async function loadActivities() {
    if (categoryId == 'uncategorised') {
        try {
            const data = await fetchUncategorisedActivities(categoryId)
            setActivities(data.activities || [])
        } catch (err) { 
            console.error('Failed to load activities', err); 
        }
    } else {
        try {
            const data = await fetchCategorisedActivities(categoryId)
            setActivities(data.activities || [])
        } catch (err) { 
            console.error('Failed to load activities', err); 
        }
    }
  }

    useEffect(() => {
        const timeoutId = window.setTimeout(() => {
            loadCategoryTitle() 
            loadActivities() 
        }, 0)

        return () => window.clearTimeout(timeoutId)
    }, [categoryId])


    const handleCreateActivity = async () => {
        try {
            const payload = categoryId === 'uncategorised' ? {} : { category: categoryId }
            const data = await createActivity(payload)
            navigate(`/teacher/activity/${data.id}`, { state: { fromCategoryId: categoryId } })
        } catch (err) {
            console.error('Failed to create activity:', err)
            alert('Failed to create activity. Please try again.')
        }
    }



    const handleDeleteActivity = async (activityId) => {
        if (!confirm('Are you sure you want to delete this activity?')) return
        try {
        await deleteActivity(activityId)
        // Clear selected activity if it was the one deleted
        if (selectedActivityId === String(activityId)) {
            setSelectedActivityId('')
        }
        await loadActivities() 
        } catch (err) {
        console.error('Failed to delete activity', err);
        setError(err?.message || 'Failed to delete activity. Please try again.')
        }
    }

    return (
        <section className="dashboard-section mt-lg">
        <h2 className="mb-md">{categoryName}</h2>
        <div className="flex-row gap-sm mb-lg category-actions">
            <button type="button" className="btn-primary" onClick={handleCreateActivity}>Create an activity</button>
            <button type="button" className="btn-secondary" onClick={onBack}>Back to Dashboard</button>
        </div>

        <h3 className="mb-sm">Activities</h3>
        {activities.length === 0 ? <p className="text-muted">No activities yet.</p> : (
            <ul className="flex-col gap-sm category-list">
            {activities.map((activity) => (
                <li key={activity.id} className="activity-item">
                    <div className="activity-item-inner">

                    <div className="teacher-dashboard-activity-summary">
                        <strong
                        className="activity-item-title"
                        onClick={() =>
                            navigate(`/teacher/activity/${activity.id}`, {
                            state: { fromCategoryId: categoryId }
                            })
                        }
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
                        <button
                        className="btn-secondary"
                        type="button"
                        onClick={() => navigate(`/teacher/activity/${activity.id}`)}
                        >
                        {activity.can_edit ? 'Open' : 'View'}
                        </button>

                        <button
                        className="btn-danger"
                        type="button"
                        onClick={() => handleDeleteActivity(activity.id)}
                        >
                        Delete
                        </button>
                    </div>

                    </div>
                </li>
            ))}
            </ul>
        )}
        {error && <p className="error-text mt-sm">{error}</p>}
        </section>
    )
    }

    export default Category
