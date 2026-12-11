import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import TeacherDashboard from '../src/pages/TeacherDashboard'
import * as api from '../src/services/api'
import * as AuthContext from '../src/components/AuthContext'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async (importOriginal) => {
    const actual = await importOriginal()
    return {
        ...actual,
        useNavigate: () => mockNavigate, // Inject our spy
    }
})

vi.mock('../src/services/api', async (importOriginal) => {
    const actual = await importOriginal()
    return {
        ...actual,
        fetchActivities: vi.fn(),
        fetchCategories: vi.fn(),
        startSession: vi.fn(),
        createActivity: vi.fn(),
        deleteActivity: vi.fn(),
        deleteCategory: vi.fn(),
        copyActivity: vi.fn()
    }
})

vi.mock('qrcode.react', () => ({
    QRCodeCanvas: () => <div data-testid="qr-code">QR Code</div>
}))

vi.mock('../src/components/AuthContext', () => ({
    userAuth: vi.fn()
}))

window.prompt = vi.fn()
window.confirm = vi.fn()

describe('TeacherDashboard Component', () => {
    const mockEnterSesh = vi.fn()
    const mockHost = vi.fn()

    beforeEach(() => {
        vi.clearAllMocks()
        mockNavigate.mockClear()

        AuthContext.userAuth.mockReturnValue({
            isHosting: false,
            currSesh: '',
            host: mockHost,
            enterSesh: mockEnterSesh,
            stopHosting: vi.fn(),
            leaveSesh: vi.fn()
        })
    })

    it('renders empty states when no activities are returned from the API', async () => {
        api.fetchActivities.mockResolvedValue({
            activities: [],
            owned_activities: [],
            shared_activities: [],
            public_activities: []
        })
        api.fetchCategories.mockResolvedValue([])

        render(
            <MemoryRouter>
                <TeacherDashboard />
            </MemoryRouter>
        )

        await waitFor(() => {
            expect(api.fetchActivities).toHaveBeenCalledTimes(1)
        })

        expect(screen.getByText('No activities yet.')).toBeInTheDocument()
        expect(screen.getByText('No shared activities yet.')).toBeInTheDocument()
        expect(screen.getByText('Search by title or owner to view public activities.')).toBeInTheDocument()
        expect(screen.getByText('No owned activities yet.')).toBeInTheDocument()
    })

    it('renders fetched activities in their correct sections', async () => {
        const mockData = {
            activities: [
                { id: 10, title: 'Math Quiz', can_host: true, can_edit: true, access_type: 'owner', owner_username: 'me' },
            ],
            owned_activities: [
                { id: 10, title: 'Math Quiz', can_host: true, can_edit: true, access_type: 'owner', owner_username: 'me' }
            ],
            shared_activities: [
                { id: 11, title: 'Computer Science Exam', can_host: false, can_edit: false, access_type: 'view', owner_username: 'colleague' }
            ],
            public_activities: []
        }
    
        api.fetchActivities.mockResolvedValue(mockData)
        api.fetchCategories.mockResolvedValue([])

        render(
            <MemoryRouter>
                <TeacherDashboard />
            </MemoryRouter>
        )

        await waitFor(() => {
            expect(screen.getByText('Math Quiz')).toBeInTheDocument()
        })

        expect(screen.getByText('Computer Science Exam')).toBeInTheDocument()

        const dropdown = screen.getByRole('combobox')
        expect(dropdown).toHaveTextContent('Math Quiz')
    })

    it('successfully starts a session when a valid activity is selected', async () => {
        api.fetchActivities.mockResolvedValue({
            activities: [{ id: 99, title: 'Valid Quiz', can_host: true }],
            owned_activities: [], shared_activities: [], public_activities: []
        })
        api.fetchCategories.mockResolvedValue([])

        api.startSession.mockResolvedValue({ room_code: 'XYZ123' })

        render(
            <MemoryRouter>
                <TeacherDashboard />
            </MemoryRouter>
        )

        await waitFor(() => expect(screen.getByRole('combobox')).toBeInTheDocument())

        const dropdown = screen.getByRole('combobox')
        fireEvent.change(dropdown, { target: { value: '99' } })

        const startButton = screen.getByRole('button', { name: /Start New Live Session/i })
        fireEvent.click(startButton)

        await waitFor(() => {
            expect(api.startSession).toHaveBeenCalledWith('99')
            expect(mockHost).toHaveBeenCalled()
            expect(mockEnterSesh).toHaveBeenCalledWith('XYZ123')
        })
    })

    it('creates a new activity and navigates to the editor', async () => {
        api.fetchActivities.mockResolvedValue({ activities: [], owned_activities: [], shared_activities: [], public_activities: [] })
        api.fetchCategories.mockResolvedValue([])
        
        // mock the user typing "My New Quiz" into the prompt
        window.prompt.mockReturnValue('My New Quiz')
        // mock the backend returning the new activity ID
        api.createActivity.mockResolvedValue({ id: 555 })

        render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)

        const createBtn = screen.getByRole('button', { name: /Create an Activity/i })
        fireEvent.click(createBtn)

        await waitFor(() => {
            expect(window.prompt).toHaveBeenCalled()
            expect(api.createActivity).toHaveBeenCalledWith('My New Quiz')
            expect(mockNavigate).toHaveBeenCalledWith('/teacher/activity/555')
        })
    })

    it('deletes an activity when confirmed', async () => {
        const mockData = {
            activities: [],
            owned_activities: [{ id: 10, title: 'To Be Deleted', can_host: true, access_type: 'owner', owner_username: 'me' }],
            shared_activities: [], public_activities: []
        }
        api.fetchActivities.mockResolvedValue(mockData)
        api.fetchCategories.mockResolvedValue([])
        
        // user clicks "OK" on the confirm dialog
        window.confirm.mockReturnValue(true)
        api.deleteActivity.mockResolvedValue({})

        render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)

        await waitFor(() => expect(screen.getByText('To Be Deleted')).toBeInTheDocument())

        const deleteBtn = screen.getByRole('button', { name: /Delete/i })
        fireEvent.click(deleteBtn)

        await waitFor(() => {
            expect(window.confirm).toHaveBeenCalled()
            expect(api.deleteActivity).toHaveBeenCalledWith(10)
            // It should reload the lists after deleting. Debounced activity refresh
            // runs on mount, so we may see 3 calls in total.
            expect(api.fetchActivities).toHaveBeenCalledTimes(3)
        })
    })

    it('copies a public activity and navigates to it', async () => {
        const mockData = {
            activities: [], owned_activities: [], shared_activities: [],
            public_activities: [{ id: 42, title: 'Public Template', access_type: 'view' }]
        }
        api.fetchActivities.mockResolvedValue(mockData)
        api.fetchCategories.mockResolvedValue([])
        
        api.copyActivity.mockResolvedValue({ id: 999 })

        render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)

        await waitFor(() => expect(screen.getByText('Public Template')).toBeInTheDocument())

        const copyBtn = screen.getByRole('button', { name: /Add to My Activities/i })
        fireEvent.click(copyBtn)

        await waitFor(() => {
            expect(api.copyActivity).toHaveBeenCalledWith(42)
            expect(mockNavigate).toHaveBeenCalledWith('/teacher/activity/999')
        })
    })

    it('deletes a category when confirmed', async () => {
        const mockData = {
            activities: [], 
            owned_activities: [{ id: 1, title: 'Categorised Quiz', category: { id: 7, name: 'Math' } }], 
            shared_activities: [], public_activities: []
        }
        api.fetchActivities.mockResolvedValue(mockData)
        api.fetchCategories.mockResolvedValue([{ id: 7, name: 'Math' }])
        
        window.confirm.mockReturnValue(true)
        api.deleteCategory.mockResolvedValue({})

        render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)

        await waitFor(() => expect(screen.getByText('Math')).toBeInTheDocument())

        // The delete button is inside the category card
        const deleteCategoryBtn = screen.getAllByRole('button', { name: /Delete/i }).find(btn => btn.closest('.teacher-dashboard-category-card'))
        
        fireEvent.click(deleteCategoryBtn)

        await waitFor(() => {
            expect(window.confirm).toHaveBeenCalled()
            expect(api.deleteCategory).toHaveBeenCalledWith(7)
        })
    })

    it('navigates to the active session view if currSesh exists on mount', async () => {
        api.fetchActivities.mockResolvedValue({ activities: [], owned_activities: [], shared_activities: [], public_activities: [] })
        api.fetchCategories.mockResolvedValue([])
        
        // Mock that the user is already hosting a session called 'ACTIVE123'
        AuthContext.userAuth.mockReturnValue({
            isHosting: true,
            currSesh: 'ACTIVE123',
            host: vi.fn(), enterSesh: vi.fn(), stopHosting: vi.fn(), leaveSesh: vi.fn()
        })

        render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/teacher/session/ACTIVE123', { replace: true })
        })
    })

    it('handles API errors gracefully for all actions', async () => {
        // Force the initial loads to fail
        api.fetchActivities.mockRejectedValueOnce(new Error('Load failed'))
        api.fetchCategories.mockRejectedValueOnce(new Error('Cat load failed'))

        // Use unmount instead of rerender!
        const { unmount } = render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)
        await waitFor(() => expect(screen.getAllByText('Load failed')[0]).toBeInTheDocument())

        unmount() // Destroy the broken dashboard

        // Fix the loads so we can render the buttons
        api.fetchActivities.mockResolvedValue({
            activities: [{ id: 1, title: 'Act', can_host: true, access_type: 'owner' }],
            owned_activities: [{ id: 1, title: 'Act', can_host: true, access_type: 'owner', category: {id: 1, name: 'Math'} }],
            shared_activities: [], public_activities: [{ id: 2, title: 'Pub', access_type: 'view' }]
        })
        api.fetchCategories.mockResolvedValue([{id: 1, name: 'Math'}])
        
        // Render a fresh, new dashboard
        render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)
        
        await waitFor(() => expect(screen.getByText('Act')).toBeInTheDocument())

        // Test Create Error
        window.prompt.mockReturnValue('New Quiz')
        api.createActivity.mockRejectedValueOnce(new Error('Create failed'))
        fireEvent.click(screen.getByRole('button', { name: /Create an Activity/i }))
        await waitFor(() => expect(screen.getAllByText('Create failed')[0]).toBeInTheDocument())

        // Test Delete Error
        window.confirm.mockReturnValue(true)
        api.deleteActivity.mockRejectedValueOnce(new Error('Delete failed'))
        fireEvent.click(screen.getAllByRole('button', { name: /Delete/i })[0]) // Activity delete
        await waitFor(() => expect(screen.getAllByText('Delete failed')[0]).toBeInTheDocument())

        // Test Copy Error
        api.copyActivity.mockRejectedValueOnce(new Error('Copy failed'))
        fireEvent.click(screen.getByRole('button', { name: /Add to My Activities/i }))
        await waitFor(() => expect(screen.getAllByText('Copy failed')[0]).toBeInTheDocument())

        // Test Category Delete Error
        api.deleteCategory.mockRejectedValueOnce(new Error('Cat delete failed'))
        fireEvent.click(screen.getAllByRole('button', { name: /Delete/i })[1]) // Category delete
        await waitFor(() => expect(screen.getAllByText('Cat delete failed')[0]).toBeInTheDocument())
    })

    it('navigates to student session if currSesh exists but not hosting', async () => {
        api.fetchActivities.mockResolvedValue({ activities: [], owned_activities: [], shared_activities: [], public_activities: [] })
        api.fetchCategories.mockResolvedValue([])
        
        AuthContext.userAuth.mockReturnValue({
            isHosting: false, // Student mode
            currSesh: 'STUDENT123',
            host: vi.fn(), enterSesh: vi.fn(), stopHosting: vi.fn(), leaveSesh: vi.fn()
        })

        render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)
        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/session/STUDENT123', { replace: true })
        })
    })

    it('debounces public search filters and triggers api call', async () => {
        api.fetchActivities.mockResolvedValue({ activities: [], owned_activities: [], shared_activities: [], public_activities: [] })
        api.fetchCategories.mockResolvedValue([])

        render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)

        const titleInput = screen.getByPlaceholderText('Search public activity title')
        
        // Clear the initial mount calls
        api.fetchActivities.mockClear() 
        
        fireEvent.change(titleInput, { target: { value: 'Science' } })

        // wait for checks every 50ms up to 1000ms.
        await waitFor(() => {
            expect(api.fetchActivities).toHaveBeenCalledWith({ publicTitle: 'Science', publicOwner: '' })
        })
    })

    it('interacts with all minor UI navigation links and cancel buttons', async () => {
        api.fetchActivities.mockResolvedValue({
            activities: [],
            owned_activities: [{ id: 1, title: 'Uncat Quiz', can_edit: true }],
            shared_activities: [], public_activities: []
        })
        api.fetchCategories.mockResolvedValue([{ id: 7, name: 'Math' }])

        render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)
        await waitFor(() => expect(screen.getByText('Uncat Quiz')).toBeInTheDocument())

        // Click activity title
        fireEvent.click(screen.getByText('Uncat Quiz'))
        expect(mockNavigate).toHaveBeenCalledWith('/teacher/activity/1')

        // Click View Uncategorised
        fireEvent.click(screen.getByText('View uncategorised activities'))
        expect(mockNavigate).toHaveBeenCalledWith('/teacher/category/uncategorised')

        // Click Category Card
        fireEvent.click(screen.getByText('Math'))
        expect(mockNavigate).toHaveBeenCalledWith('/teacher/category/7')

        // Cancel a delete action
        window.confirm.mockReturnValueOnce(false)
        fireEvent.click(screen.getAllByRole('button', { name: /Delete/i })[0])
        expect(api.deleteCategory).not.toHaveBeenCalled()
    })

    it('renders active session UI and handles start session API rejection', async () => {
        api.fetchActivities.mockResolvedValue({
            activities: [{ id: 99, title: 'Valid Quiz', can_host: true }],
            owned_activities: [], shared_activities: [], public_activities: []
        })
        api.fetchCategories.mockResolvedValue([])

        render(<MemoryRouter><TeacherDashboard /></MemoryRouter>)
        await waitFor(() => expect(screen.getByRole('combobox')).toBeInTheDocument())
        
        // start session to fail with "not found"
        api.startSession.mockRejectedValueOnce(new Error('not found'))
        fireEvent.change(screen.getByRole('combobox'), { target: { value: '99' } })
        fireEvent.click(screen.getByRole('button', { name: /Start New Live Session/i }))
        
        // It should reload activities when it hits a "not found" error
        await waitFor(() => expect(api.fetchActivities).toHaveBeenCalled())

        // Now let it succeed
        api.startSession.mockResolvedValueOnce({ room_code: 'NEWROOM' })
        fireEvent.change(screen.getByRole('combobox'), { target: { value: '99' } })
        fireEvent.click(screen.getByRole('button', { name: /Start New Live Session/i }))

        // The dashboard should swap to the Active Session View
        await waitFor(() => expect(screen.getByText('Session Active: NEWROOM')).toBeInTheDocument())

        // Click Go to Session Control Page
        fireEvent.click(screen.getByRole('button', { name: /Go to Session Control Page/i }))
        expect(mockNavigate).toHaveBeenCalledWith('/teacher/session/NEWROOM')
    })
})
