import { beforeEach, describe, expect, test, vi } from 'vitest';

const { createMock, useMock, instance } = vi.hoisted(() => {
    const useMock = vi.fn();
    const instance = {
        interceptors: {
            request: {
                use: useMock,
            },
        },
    };
    const createMock = vi.fn(() => instance);
    return { createMock, useMock, instance };
});

vi.mock('axios', () => ({
    default: {
        create: createMock,
    },
}));

vi.mock('../src/constants', () => ({
    ACCESS_TOKEN: 'access',
}));

vi.mock('../src/services/api', () => ({
    API_BASE_URL: 'http://test-api',
}));

beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
});

const loadActivities = async () => {
    vi.resetModules();
    return (await import('../src/activities')).default;
};

describe('activities axios instance', () => {
    test('creates the axios instance with the api base url', async () => {
        const activities = await loadActivities();
        expect(activities).toBe(instance);
        expect(createMock).toHaveBeenCalledWith({
            baseURL: 'http://test-api' });
        expect(useMock).toHaveBeenCalledTimes(1);
    });
    test('adds the access token to headers when one exists', async () => {
        await loadActivities();
        localStorage.setItem('access', 'abc123');
        const requestHandler = useMock.mock.calls[0][0];
        const config = { headers: {} };
        const result = requestHandler(config);
        expect(result).toBe(config);
        expect(result.headers.Authorization).toBe('Bearer abc123');
    });

    test('leaves headers alone without a token and rejects errors', async () => {
        await loadActivities();
        const requestHandler = useMock.mock.calls[0][0];
        const errorHandler = useMock.mock.calls[0][1];
        const config = { headers: {} };
        const error = new Error('failed');
        expect(requestHandler(config)).toEqual({ headers: {} });
        await expect(errorHandler(error)).rejects.toBe(error);
    });
});
