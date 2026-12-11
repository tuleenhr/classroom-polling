import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppRoutes from '../src/AppRoutes';
import userEvent from '@testing-library/user-event';
import { mockAuthenticatedUser } from './utils/mockAuthenticatedUser';
import { renderWithRouter } from './utils/renderWithRouter';
import { vi, beforeEach, test, expect, describe } from 'vitest';
import { AuthCheck } from '../src/components/AuthContext';
import '@testing-library/jest-dom';

vi.mock('jwt-decode', () => ({
    jwtDecode: vi.fn(() => ({
        username: 'TestUser',
        email: 'test@test.com',
        first_name: 'Test',
        last_name: 'User',
        exp: 9999999999,
    }))
}));

beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    vi.clearAllMocks();
});

describe('Unauthenticated routing', () => {
    const routeTests = [
        { route: '/', expectedRole: 'heading', expectedName: /Log-In/i, description: '/ redirects to login page when logged out' },
        { route: '/join', expectedText: /Join a Session/i, description: 'renders join page' },
        { route: '/teacher', expectedRole: 'heading', expectedName: /Log-In/i, description: 'teacher redirects to /login' },
        { route: '/my-responses', expectedRole: 'heading', expectedName: /Log-In/i, description: 'responses redirects to /login' },
        { route: '/logout', expectedName: /Join a Session/i, description: 'logout redirects to /join' },
    ];

    routeTests.forEach(({ route, expectedText, expectedRole, expectedName, description }) => {
        test(description, async () => {
            renderWithRouter(route);

            if (expectedText) {
                expect(await screen.findByText(expectedText)).toBeInTheDocument();
            } else if (expectedRole && expectedName) {
                expect(await screen.findByRole(expectedRole, { name: expectedName })).toBeInTheDocument();
            }
        });
    });
});

describe('Authenticated routing', () => {
    const authenticatedRouteTests = [
        { route: '/teacher', expectedText: /response/i, description: 'renders /teacher when logged in' },
        { route: '/logout', expectedText: /Join Session/i, description: 'logout redirects to join when logged in' },
        { route: '/my-responses', expectedText: /Response History/i, description: 'renders responses when logged in' },
        { route: '/join', expectedText: /Join a Session/i, description: 'renders join when logged in' },
        { route: '/login', expectedText: /Redirected to/i, description: '/login redirects to /teacher when logged in' },
        { route: '/', expectedText: /Welcome to/i, description: '/ renders when logged in with offline status', systemStatus: /System Status: offline/i },
    ];

    authenticatedRouteTests.forEach(({ route, expectedText, description, systemStatus }) => {
        test(description, async () => {
            const MockedComponent = await mockAuthenticatedUser();
            render(<MockedComponent route={route} />);
            expect(await screen.findByText(expectedText)).toBeInTheDocument();
            if (systemStatus) {
                expect(await screen.findByText(systemStatus)).toBeInTheDocument();
            }
        });
    });
});

describe('NavBar navigation unauthenticated', () => {
    const NavBarLinkTests = [
        { route: '/login', expectedName: /Login/i, hidden: false, description: 'Login link renders /login when logged out' },
        { route: '/logout', expectedName: /logout/i, hidden: true, description: 'Logout link hidden, renders /login' },
        { route: '/teacher', expectedName: /Dashboard/i, hidden: true, description: 'Dashboard link hidden, renders /login' },
        { route: '/join', expectedName: /Join session/i, hidden: false, description: 'Join link renders /join when logged out' },
        { route: '/my-responses', expectedName: /Responses/i, hidden: true, description: 'Responses link hidden, renders /login' },
    ];

    NavBarLinkTests.forEach(({ route, expectedName, description, hidden }) => {
        test(description, async () => {
            renderWithRouter(route);
            if (!hidden){
                const link = await screen.findByRole('link', {name: expectedName});
                expect(link).toHaveAttribute('href', route);
            }
            else {
                expect(screen.queryByRole('link', {name: expectedName})).not.toBeInTheDocument();
            }
        });
    })
});

describe('NavBar navigation authenticated', () => {
    const NavBarLinkTests = [
        { route: '/login', expectedName: /Login/i, hidden: true, description: 'Login link hidden, renders /teacher' },
        { route: '/teacher', expectedName: /Dashboard/i, hidden: false, description: 'Dashboard renders /teacher when logged in' },
        { route: '/join', expectedName: /Join session/i, hidden: false, description: 'Join renders /join when logged out' },
        { route: '/my-responses', expectedName: /Responses/i, hidden: false, description: 'Responses renders /my-responses when logged in' },
    ];

    NavBarLinkTests.forEach(({ route, expectedName, description, hidden }) => {
        test(description, async () => {
            const MockedComponent = await mockAuthenticatedUser();
            render(<MockedComponent route={route} />);
            if (!hidden){
                const link = await screen.findByRole('link', {name: expectedName});
                expect(link).toHaveAttribute('href', route);
            }
            else {
                expect(screen.queryByRole('link', {name: expectedName})).not.toBeInTheDocument();
            }
        });
    })
});
