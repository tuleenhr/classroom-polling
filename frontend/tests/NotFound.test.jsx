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


describe ('Test Page Not Found for authenticated user', () => {
    const notFound = [
      {description: 'Redirect to Page Not found when redirecting to a non-existent page', route: '/unknown', expectedText: 'Page Not Found 404', },
      {description: 'Does not redirect when valid page is entered', route: '/join', expectedText: /Join a Session/i},
      {description: 'Renders home when no route given', route: '', expectedText: /KCLhoot/i},
    ];

    notFound.forEach(({description, route, expectedText}) => {
        test(description, async () =>{
        const MockedComponent = await mockAuthenticatedUser();
        render(<MockedComponent route={route}/>);
        expect(await screen.findByText(expectedText)).toBeInTheDocument();
        });
    });
});

describe ('Test Page Not Found for unauthenticated user', () => {
    const notFound = [
      {description: 'Redirect to Page Not found when redirecting to a non-existent page', route: '/unknown', expectedText: 'Page Not Found 404', },
      {description: 'Does not redirect when valid page is entered', route: '/join', expectedText: /Join a Session/i},
      {description: 'Renders login when no route given', route: '', expectedText: /Login/i, login: true},
    ];

    notFound.forEach(({description, route, expectedText, login}) => {
        test(description, async () =>{
            renderWithRouter(route);

            if (login) {
                const link = await screen.findByRole('link', {name: expectedText});
                expect(link).toHaveAttribute('href', '/login');
            }
            else {
                expect(await screen.findByText(expectedText)).toBeInTheDocument();
            }
        });
    });
});
