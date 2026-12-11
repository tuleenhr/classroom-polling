import { beforeEach, describe, expect, test, vi } from 'vitest';
import * as api from '../src/services/api';

const mockResponse = (data, ok = true, status = 200, contentType = 'application/json') => ({
    ok,
    status,
    json: vi.fn(() => Promise.resolve(data)),
    headers: {
        get: vi.fn(() => contentType),
    },
});

const setAuth = () => {
    document.cookie = 'csrftoken=test-csrf';
    localStorage.setItem('access', 'access-token');
};

beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.cookie = 'csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    global.fetch = vi.fn();
});
describe('GET api calls', () => {
    test('fetchHealth includes auth headers', async () => {
        setAuth();
        fetch.mockResolvedValue(mockResponse({ status: 'ok' }));

        const response = await api.fetchHealth();

        expect(response).toEqual({ status: 'ok' });
        expect(fetch).toHaveBeenCalledWith(`${api.API_BASE_URL}/api/health/`, {
            method: 'GET',
            headers: {
                'X-CSRFToken': 'test-csrf',
                Authorization: 'Bearer access-token',
            },
            credentials: 'include',
        });
    });

    test('searchUsers gets csrf first if it needs to', async () => {
        fetch
            .mockResolvedValueOnce(mockResponse({}))
            .mockResolvedValueOnce(mockResponse({ users: [] }));

        const response = await api.searchUsers('ann');
        expect(response).toEqual({ users: [] });
        expect(fetch).toHaveBeenNthCalledWith(1, `${api.API_BASE_URL}/api/auth/csrf/`, {
            credentials: 'include',
        });
        expect(fetch).toHaveBeenNthCalledWith(2, `${api.API_BASE_URL}/api/auth/users/?q=ann`, {
            method: 'GET',
            headers: undefined,
            credentials: 'include',
        });
    });
    const getTests = [
        { description: 'fetchActivity', call: () => api.fetchActivity(42), url: `${api.API_BASE_URL}/api/activities/42/` },
        { description: 'fetchActivities no filters', call: () => api.fetchActivities(), url: `${api.API_BASE_URL}/api/activities/list/` },
        { description: 'fetchActivities with filters', call: () => api.fetchActivities({ publicTitle: 'Math quiz', publicOwner: 'teacher1' }), url: `${api.API_BASE_URL}/api/activities/list/?public_title=Math+quiz&public_owner=teacher1` },
        { description: 'fetchCategories', call: () => api.fetchCategories(), url: `${api.API_BASE_URL}/api/categories/list/` },
        { description: 'fetchCategory', call: () => api.fetchCategory(3), url: `${api.API_BASE_URL}/api/categories/3/` },
        { description: 'fetchCategorisedActivities', call: () => api.fetchCategorisedActivities(3), url: `${api.API_BASE_URL}/api/categories/3/activities/` },
        { description: 'fetchUncategorisedActivities', call: () => api.fetchUncategorisedActivities(), url: `${api.API_BASE_URL}/api/categories/uncategorised/activities/` },
        { description: 'listQuestions no activity id', call: () => api.listQuestions(), url: `${api.API_BASE_URL}/api/questions/` },
        { description: 'listQuestions with activity id', call: () => api.listQuestions(9), url: `${api.API_BASE_URL}/api/questions/?activity_id=9` },
        { description: 'getQuestion', call: () => api.getQuestion(11), url: `${api.API_BASE_URL}/api/questions/11/` },
        { description: 'fetchSessionParticipants room only', call: () => api.fetchSessionParticipants('ROOM7'), url: `${api.API_BASE_URL}/api/sessions/participants/?room_code=ROOM7` },
        { description: 'fetchSessionParticipants with participant id', call: () => api.fetchSessionParticipants('ROOM7', 'P2'), url: `${api.API_BASE_URL}/api/sessions/participants/?room_code=ROOM7&participant_id=P2` },
        { description: 'getResponseCount', call: () => api.getResponseCount('ROOM7', 13), url: `${api.API_BASE_URL}/api/responses/count/?room_code=ROOM7&question_id=13` },
        { description: 'getResponseStatistics', call: () => api.getResponseStatistics('ROOM7', 13), url: `${api.API_BASE_URL}/api/responses/statistics/?room_code=ROOM7&question_id=13` },
        { description: 'getLeaderboard', call: () => api.getLeaderboard('ROOM7', 13), url: `${api.API_BASE_URL}/api/responses/leaderboard/?room_code=ROOM7&question_id=13` },
    ];

    getTests.forEach(({ description, call, url }) => {
        test(description, async () => {
            setAuth();
            fetch.mockResolvedValue(mockResponse({ ok: true }));

            const response = await call();
            expect(response).toEqual({ ok: true });
            expect(fetch).toHaveBeenCalledWith(url, {
                method: 'GET',
                headers: {
                    'X-CSRFToken': 'test-csrf',
                    Authorization: 'Bearer access-token',
                },
                credentials: 'include',
            });
        });
    });
});

describe('POST and PUT api calls', () => {
    test('loginUser stores tokens', async () => {
        document.cookie = 'csrftoken=test-csrf';
        fetch.mockResolvedValue(mockResponse({ access: 'new-access-token', refresh: 'new-refresh-token' }));
        const response = await api.loginUser({ username: 'alice', password: 'Secret123!' });
        expect(response).toEqual({ access: 'new-access-token', refresh: 'new-refresh-token' });
        expect(fetch).toHaveBeenCalledWith(`${api.API_BASE_URL}/api/token/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': 'test-csrf',
            },
            credentials: 'include',
            body: JSON.stringify({ username: 'alice', password: 'Secret123!' }),
        });
        expect(localStorage.setItem).toHaveBeenCalledWith('access', 'new-access-token');
        expect(localStorage.setItem).toHaveBeenCalledWith('refresh', 'new-refresh-token');
    });

    const writeTests = [
        {
            description: 'registerUser',
            call: () => api.registerUser({ username: 'new-user', password: 'Secret123!', confirmPassword: 'Secret123!' }),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/auth/register/`,
            body: { username: 'new-user', password: 'Secret123!', confirmPassword: 'Secret123!' },
        },{
            description: 'createActivity with string',
            call: () => api.createActivity('Quick quiz'),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/activities/create/`,
            body: { title: 'Quick quiz' },
        },
        {
            description: 'createActivity with object',
            call: () => api.createActivity({ title: 'Quick quiz', category: 'Maths' }),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/activities/create/`,
            body: { title: 'Quick quiz', category: 'Maths' },
        },
        {
            description: 'updateActivityTitle',
            call: () => api.updateActivityTitle(5, 'Renamed'),
            method: 'PUT',
            url: `${api.API_BASE_URL}/api/activities/5/update/`,
            body: { title: 'Renamed' },
        },
        {
            description: 'updateActivityCategory',
            call: () => api.updateActivityCategory(5, 'Maths'),
            method: 'PUT',
            url: `${api.API_BASE_URL}/api/activities/5/update/`,
            body: { category: 'Maths' },
        },
        {
            description: 'updateActivity',
            call: () => api.updateActivity(5, { title: 'Renamed', published: true }),
            method: 'PUT',
            url: `${api.API_BASE_URL}/api/activities/5/update/`,
            body: { title: 'Renamed', published: true },
        },
        {
            description: 'copyActivity',
            call: () => api.copyActivity(7),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/activities/7/copy/`,
            body: {},
        },{
            description: 'createQuestion',
            call: () => api.createQuestion(10, 'What is 2 + 2?', 'multiple_choice', '4', ['3', '4'], ['first', 'second'], 1, 'print(2 + 2)', 'python', ['4'], 30),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/questions/create/`,
            body: {
                activity_id: 10,
                question_text: 'What is 2 + 2?',
                question_type: 'multiple_choice',
                answer: '4',
                options: ['3', '4'],
                sortable_items: ['first', 'second'],
                correct_answer_index: 1,
                code_snippet: 'print(2 + 2)',
                code_language: 'python',
                correct_answers: ['4'],
                time_limit: 30,
            },
        },
        {
            description: 'updateQuestion',
            call: () => api.updateQuestion(12, { question_text: 'Updated' }),
            method: 'PUT',
            url: `${api.API_BASE_URL}/api/questions/12/update/`,
            body: { question_text: 'Updated' },
        },
        {
            description: 'joinSession',
            call: () => api.joinSession('ROOM1', 'Sam'),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/sessions/join/`,
            body: { room_code: 'ROOM1', nickname: 'Sam' },
        },{
            description: 'startSession no activity id',
            call: () => api.startSession(),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/sessions/start/`,
            body: {},
        },
        {
            description: 'startSession with activity id',
            call: () => api.startSession(10),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/sessions/start/`,
            body: { activity_id: 10 },
        },
        {
            description: 'startQuestion',
            call: () => api.startQuestion('ROOM1', 8),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/sessions/start-question/`,
            body: { room_code: 'ROOM1', question_id: 8 },
        },{
            description: 'broadcastLeaderboard',
            call: () => api.broadcastLeaderboard('ROOM1', 8),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/sessions/broadcast-leaderboard/`,
            body: { room_code: 'ROOM1', question_id: 8 },
        },
        {
            description: 'submitResponse',
            call: () => api.submitResponse('ROOM1', 'P1', 8, 'A'),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/responses/submit/`,
            body: { room_code: 'ROOM1', participant_id: 'P1', question_id: 8, answer: 'A' },
        },
        {
            description: 'endSession',
            call: () => api.endSession('ROOM1'),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/sessions/end/`,
            body: { room_code: 'ROOM1' },
        },
        {
            description: 'calculateScore',
            call: () => api.calculateScore('ROOM1', 'P1'),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/responses/calculate-score/`,
            body: { room_code: 'ROOM1', participant_id: 'P1' },
        },
        {
            description: 'toggleStatistics',
            call: () => api.toggleStatistics('ROOM1', true),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/sessions/toggle-statistics/`,
            body: { room_code: 'ROOM1', show: true },
        },
        {
            description: 'fetchMySessions',
            call: () => api.fetchMySessions(['P1', 'P2']),
            method: 'POST',
            url: `${api.API_BASE_URL}/api/responses/list-my-sessions/`,
            body: { participant_ids: ['P1', 'P2'] },
        },
    ];

    writeTests.forEach(({ description, call, method, url, body }) => {
        test(description, async () => {
            setAuth();
            fetch.mockResolvedValue(mockResponse({ ok: true }));
            const response = await call();
            expect(response).toEqual({ ok: true });
            expect(fetch).toHaveBeenCalledWith(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': 'test-csrf',
                    Authorization: 'Bearer access-token',
                },
                credentials: 'include',
                body: JSON.stringify(body),
            });
        });
    });
});

describe('DELETE api calls', () => {
    test('deleteActivity handles empty success response', async () => {
        setAuth();
        fetch.mockResolvedValue(mockResponse(undefined, true, 204, null));
        const response = await api.deleteActivity(21);
        expect(response).toEqual({ status: 'success' });
        expect(fetch).toHaveBeenCalledWith(`${api.API_BASE_URL}/api/activities/21/delete/`, {
            method: 'DELETE',
            headers: {
                'X-CSRFToken': 'test-csrf',
                Authorization: 'Bearer access-token',
            },
            credentials: 'include',
        });
    });

    test('deleteQuestion handles json success response', async () => {
        setAuth();
        fetch.mockResolvedValue(mockResponse({ deleted: true }));
        const response = await api.deleteQuestion(8);
        expect(response).toEqual({ deleted: true });
        expect(fetch).toHaveBeenCalledWith(`${api.API_BASE_URL}/api/questions/8/delete/`, {
            method: 'DELETE',
            headers: {
                'X-CSRFToken': 'test-csrf',
                Authorization: 'Bearer access-token',
            },
            credentials: 'include',
        });
    });
});

describe('api errors', () => {
    test('throws errors from the helpers', async () => {
        setAuth();
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        fetch.mockResolvedValueOnce(mockResponse({ detail: 'Health failed' }, false, 500));
        await expect(api.fetchHealth()).rejects.toThrow('Health failed');
        fetch.mockResolvedValueOnce(mockResponse({ error: 'Create failed' }, false, 400));
        await expect(api.createActivity('Broken quiz')).rejects.toThrow('Create failed');
        fetch.mockResolvedValueOnce(mockResponse({ detail: { message: 'bad update' } }, false, 400));
        await expect(api.updateActivity(5, { title: 'Broken' })).rejects.toThrow('{"message":"bad update"}');
        fetch.mockResolvedValueOnce(mockResponse({ detail: 'Delete failed' }, false, 500));
        await expect(api.deleteCategory(3)).rejects.toThrow('Delete failed');
        expect(errorSpy).toHaveBeenCalledTimes(2);
        errorSpy.mockRestore();
    });
});
