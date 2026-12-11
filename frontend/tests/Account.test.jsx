import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppRoutes from '../src/AppRoutes';
import userEvent from '@testing-library/user-event';
import { mockAuthenticatedUser } from './utils/mockAuthenticatedUser';
import { vi, beforeEach, test, expect, describe } from 'vitest';
import '@testing-library/jest-dom';

vi.mock('../src/activities', () => ({
    default: {
        put: vi.fn((url) => {
            if (url === '/users/profile/') {
                return Promise.resolve({ data: { message: 'Successfully updated!' } });
            }
            return Promise.resolve({ data: { access: 'fake.jwt.token', refresh: 'fake' } });
        })
    }
}));

vi.mock('jwt-decode', () => ({
    jwtDecode: vi.fn(() => ({
        exp: 9999999999,
        username: 'JohnD',
        first_name: 'John',
        last_name: 'Doe',
        email: 'abc@email.com',
    })),
}));

beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    vi.clearAllMocks();
});

const revealPasswordFields = async (user) => {
    await user.click(screen.getByRole('button', { name: /Change password/i }));
    expect(await screen.findByLabelText(/Current password/i)).toBeInTheDocument();
};

/**
    Collection of tests related to altering the account password
*/

describe('Password change', () => {
    const details = [
        { description: 'successfully changes password with valid matching passwords', currentPW: 'OldPassword1!', newPW: 'NewPassword1!', confirmPW: 'NewPassword1!', expectedText: /Successfully updated!/i },
        { description: 'shows error when new passwords do not match', currentPW: 'OldPassword1!', newPW: 'NewPassword1!', confirmPW: 'DifferentPassword1!', expectedText: /Passwords must match/i },
        { description: 'shows error when current password field is empty', currentPW: '', newPW: 'NewPassword1!', confirmPW: 'NewPassword1!', expectedText: /current password|invalid|required/i },
        { description: 'shows error when new password is too short', currentPW: 'OldPassword1!', newPW: 'short', confirmPW: 'short', expectedText: /at least 9 characters/i },
    ];

    details.forEach(({ description, currentPW, newPW, confirmPW, expectedText }) => {
        test(description, async () => {
            const MockedComponent = await mockAuthenticatedUser();
            render(<MockedComponent route={'/account'} />);

            const user = userEvent.setup();

            const editBtn = await screen.findByRole('button', { name: /Edit Profile|Profile/i });
            await user.click(editBtn);

            await screen.findByText(/Profile details/i);

            const passBtn = screen.getByRole('button', { name: /Change password/i });
            await user.click(passBtn);

            const currentInput = await screen.findByLabelText(/Current password/i);
            const newInput = screen.getByLabelText(/^New Password$/i);
            const confirmInput = screen.getByLabelText(/Confirm New Password/i);

            if (currentPW) await user.type(currentInput, currentPW);
            await user.type(newInput, newPW);
            await user.type(confirmInput, confirmPW);

            const submitBtn = screen.getAllByRole('button', { name: /Change password/i }).pop();
            await user.click(submitBtn);

            expect(await screen.findByText(expectedText)).toBeInTheDocument();
        }, 20000);
    });
});

/**
    Collection of base tests to ensure valid detail changes yield expected results
 */

describe('Valid user detail changes', () => {
    const details = [
    {label: 'Email', newInfo: '1234@email.com', description: 'Change user email'},
    {label: 'Username', newInfo: 'Shami', description: 'Change username'},
    {label: 'Name', newInfo: 'Mani', description: 'Change first name'},
    {label: 'Surname', newInfo: 'Doe', description: 'Change last name'},
    ];

    details.forEach(({ label, newInfo, description }) => {
        test(description, async () => {
            const MockedComponent = await mockAuthenticatedUser();
            render(<MockedComponent route={'/account'} />);
            const user = userEvent.setup();

            const profileBtn = await screen.findByRole('button', { name: /Profile|Edit Profile/i });
            await user.click(profileBtn);

            const input = await screen.findByLabelText(label);
            await user.clear(input);
            await user.type(input, newInfo);

            const updateBtn = screen.getByRole('button', { name: /Update details/i });
            await user.click(updateBtn);

            expect(await screen.findByText('Successfully updated!')).toBeInTheDocument();
        });
    });
});

/**
    Collection of tests to ensure empty changes are handled appropriately
*/

describe('Empty user detail changes', () => {
    const details = [
    {label: 'Email', newInfo: '  ', description: 'Space user email'},
    {label: 'Username', newInfo: '  ', description: 'Space username'},
    {label: 'Name', newInfo: '  ', description: 'Space first name'},
    {label: 'Surname', newInfo: '  ', description: 'Space last name'},
    {label: 'Email', description: 'Empty user email'},
    {label: 'Username', description: 'Empty username'},
    {label: 'Name', description: 'Empty first name'},
    {label: 'Surname', description: 'Empty last name'},
    ];

    details.forEach(({ label, newInfo, description }) => {
        test(description, async () => {
            const MockedComponent = await mockAuthenticatedUser();
            render(<MockedComponent route={'/account'} />);

            const user = userEvent.setup();

            const profileBtn = await screen.findByRole('button', { name: /Profile|Edit Profile/i });
            await user.click(profileBtn);

            await user.clear(screen.getByLabelText(label));
            if (newInfo) await user.type(screen.getByLabelText(label), newInfo);
            await user.click(screen.getByRole('button', {name: /Update details/i }));

            // Empty fields should not prevent submission from taking place. They are silently handled by replacing them with previous information
            expect(await screen.findByText('Successfully updated!')).toBeInTheDocument();
        });
    });
});

/**
    Collection of tests to ensure invalid email edits are handled appropriately
 */

describe('Invalid user email detail changes', () => {
    const details = [
    {newInfo: '1236', description: 'Invalid user email with no full domain name'},
    {newInfo: 'abcd@email', description: 'Invalid user email with no domain'},
    {newInfo: 'abc.com', description: 'Invalid user email with no mail server'},
    {newInfo: '@email.com', description: 'Invalid user email with no ID'}
    ];

    details.forEach(({ newInfo, description }) => {
        test(description, async () => {
            const MockedComponent = await mockAuthenticatedUser();
            render(<MockedComponent route={'/account'} />);

            const user = userEvent.setup();
            await user.click(screen.getByRole('button', {name: /Profile/i}));
            await user.clear(screen.getByLabelText('Email'));
            await user.type(screen.getByLabelText('Email'), newInfo);

            //Trigger handleBlur within profile page
            await user.tab();

            expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
        });
    });
});
