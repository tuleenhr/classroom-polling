import { vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

/**
    Imitates authenticated user for tests.
 */

export const mockAuthenticatedUser = async () => {
    vi.resetModules();

    vi.doMock('../../src/components/ProtectedRoute', () => ({
        default: ({ redirectTo, reverse, children }) => {
            if (reverse) return <div>Redirected to {redirectTo}</div>;
            return children;
        }
    }));

    vi.doMock('../../src/components/AuthContext', () => ({
        AuthCheck: ({ children }) => children,
        userAuth: () => ({
            isLoggedIn: true,
            isHosting: false,
            currSesh: '',
            login: vi.fn(),
            logout: vi.fn(),
            host: vi.fn(),
            stopHosting: vi.fn(),
            enterSesh: vi.fn(),
            leaveSesh: vi.fn(),
        })
    }));

    const MockedAppRoutes = (await import('../../src/AppRoutes')).default;

    return ({ route }) => (
        <MemoryRouter initialEntries={[route]}>
            <MockedAppRoutes />
        </MemoryRouter>
    );
};