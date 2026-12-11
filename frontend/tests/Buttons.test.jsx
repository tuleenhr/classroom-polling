import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AppRoutes from '../src/AppRoutes';
import userEvent from '@testing-library/user-event';
import { mockAuthenticatedUser } from './utils/mockAuthenticatedUser';
import { renderWithRouter } from './utils/renderWithRouter';
import { vi, beforeEach, describe, test, expect } from 'vitest';
import { AuthCheck } from '../src/components/AuthContext';
import AuthChoice from '../src/pages/AuthChoice';
import '@testing-library/jest-dom';

//mock localStorage if clear is not available

vi.mock('jwt-decode', () => ({
    jwtDecode: vi.fn(() => ({ username: 'TestUser' }))
}));

vi.mock('../src/constants', () => ({
    ACCESS_TOKEN: 'access',
    REFRESH_TOKEN: 'refresh'
}));

vi.mock('../src/services/api', async (importOriginal) => {
    const actual = await importOriginal();

    return {
        ...actual,
        fetchHealth: vi.fn(() => Promise.resolve({ status: 'online' })),
        loginUser: vi.fn(() => Promise.resolve({ access: 'access', refresh: 'refresh' })),
        registerUser: vi.fn(() => Promise.resolve({}))
    };
});

beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    localStorage.clear();
});

describe('Main Page Buttons', () => {
    const mainButtons = [
        {description: 'calls onJoin when the "Join a session" button is clicked', buttonName: /Join a session/i, expectedText:/Join a Session/i},
        {description: 'calls onMake when the "Host a session" button is clicked', buttonName: /Host a session/i, expectedText:/response/i},
    ];

    mainButtons.forEach(({description, buttonName, expectedText}) => {
        test(description, async () => {
            const MockedComponent = await mockAuthenticatedUser();
            render(<MockedComponent route={'/'}/>)
            const user = userEvent.setup();
            await user.click(screen.getByRole('button', { name: buttonName}));
            expect(await screen.findByText(expectedText)).toBeInTheDocument();
        });
    });
});

describe('Account page buttons', () => {
    const buttons = [
    {buttonName: /Sign Out/i, expectedText: /join a session/i, description: 'Logs user out when sign-out pressed'},
    {buttonName: /profile/i, expectedText: /profile details/i, description: 'Profile information available when profile clicked'},
    {buttonName: /edit profile/i, expectedText: /profile details/i, description: 'profile section toggles off when Profile clicked again', toggle: true},
    ];

    buttons.forEach(({ buttonName, expectedText, description, toggle }) => {
        test(description, async () =>{
            const MockedComponent = await mockAuthenticatedUser();
            render(<MockedComponent route={'/account'} />);

            const user = userEvent.setup();
            await user.click(screen.getByRole('button', {name: buttonName }));
            expect(await screen.findByText(expectedText)).toBeInTheDocument();
            if (toggle) {
                await user.click(screen.getByRole('button', { name: /Hide Profile/i }));
                expect(screen.queryByText(/profile details/i)).not.toBeInTheDocument();
            }
         });
    });
});

describe('Login Page Buttons', () => {
    test('Create account button navigates to /register', async () => {
        const user = userEvent.setup();
        renderWithRouter('/login');
        
        const createAccountButton = await screen.findByRole('button', { name: /Create account/i });
        
        await user.click(createAccountButton);
        
        expect(await screen.findByRole('heading', { name: /Register/i })).toBeInTheDocument();
    });

    test('Log-in button submits form and navigates to /teacher on success', async () => {
        const user = userEvent.setup();
        renderWithRouter('/login');
        
        //was easier to find them by the placeholder text
        const usernameInput = screen.getByPlaceholderText('teacher01 / you@example.co');
        const passwordInput = screen.getByPlaceholderText('••••••••');
        const loginButton = screen.getByRole('button', { name: /Log in/i });
        
        await user.type(usernameInput, 'testuser');
        await user.type(passwordInput, 'password');
        await user.click(loginButton);
        
        expect(await screen.findByText(/Dashboard/i)).toBeInTheDocument(); 
    });
});

describe('Register Page Buttons', () => {
    test('Login button (bottom) navigates to /login', async () => {
        const user = userEvent.setup();
        renderWithRouter('/register');
        
        const loginLinkButton = await screen.findByRole('button', { name: /Log in/i });
        
        await user.click(loginLinkButton);
        
        expect(await screen.findByRole('heading', { name: /Log-In/i })).toBeInTheDocument();
    });

    test('Sign-up button submits form and navigates to /login on success', async () => {
        const user = userEvent.setup();
        const { container } = renderWithRouter('/register');
        
        //select by name attribute since labels/placeholders are missing
        const usernameInput = container.querySelector('input[name="username"]');
        const passwordInput = container.querySelector('input[name="password"]');
        const confirmPasswordInput = container.querySelector('input[name="confirmPassword"]');
        
        const signupButton = screen.getByRole('button', { name: /Sign up/i });
        
        await user.type(usernameInput, 'newuser');
        await user.type(passwordInput, 'securePassword123');
        await user.type(confirmPasswordInput, 'securePassword123');
        
        await user.click(signupButton);
        
        expect(await screen.findByRole('heading', { name: /Log-In/i })).toBeInTheDocument();
    });
});
