import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import '@testing-library/jest-dom';
import StudentJoin from '../src/pages/StudentJoin';

vi.mock('../src/components/AuthContext', () => ({
  AuthCheck: ({ children }) => children,
  userAuth: () => ({
    enterSesh: vi.fn(),
    leaveSesh: vi.fn(),
    isLoggedIn: false,
    isHosting: false,
    currSesh: '',
  }),
}));

const renderJoin = async (route = '/join') => {
  render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path="/join" element={<StudentJoin onJoinSuccess={() => {}} />} />
        <Route path="/join/:roomCode" element={<StudentJoin onJoinSuccess={() => {}} />} />
      </Routes>
    </MemoryRouter>
  );

  const roomInput = screen.queryByPlaceholderText(/e.g. ABC123/i);
  if (roomInput) {
    const user = userEvent.setup();
    await user.type(roomInput, 'TEST01');
    await user.click(screen.getByRole('button', { name: /Next/i }));
  }
};

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('StudentJoin guest name generation', () => {
  test('generates a guest name for logged out users', async () => {
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);
    await renderJoin();
    expect(await screen.findByDisplayValue('Brave Falcon')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Regenerate Name/i })).toBeInTheDocument();
  });

  test('regenerates a guest name when clicking the button', async () => {
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.1)
      .mockReturnValueOnce(0.1);
    await renderJoin();
    expect(await screen.findByDisplayValue('Brave Falcon')).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Regenerate Name/i }));
    expect(await screen.findByDisplayValue('Calm Panda')).toBeInTheDocument();
  });

  test('generates and shows regenerate button for any user', async () => {
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);
    await renderJoin();
    const nicknameInput = await screen.findByPlaceholderText('Enter your nickname');
    expect(nicknameInput).toHaveValue('Brave Falcon');
    expect(screen.getByRole('button', { name: /Regenerate Name/i })).toBeInTheDocument();
  });

  test('pre-fills room code and skips to nickname step when URL contains room code', async () => {
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);
    await renderJoin('/join/ABC123');
    expect(await screen.findByText(/Joining Room:/i)).toBeInTheDocument();
    expect(screen.getByText('ABC123')).toBeInTheDocument();
    expect(await screen.findByDisplayValue('Brave Falcon')).toBeInTheDocument();
  });

  test('shows error when submitting with empty nickname', async () => {
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);
    await renderJoin();
    await screen.findByDisplayValue('Brave Falcon');
    const user = userEvent.setup();
    await user.clear(screen.getByPlaceholderText('Enter your nickname'));
    await user.click(screen.getByRole('button', { name: /Join Now/i }));
    expect(await screen.findByText(/Please enter a nickname/i)).toBeInTheDocument();
  });

  test('navigates back to CODE step from NICKNAME step', async () => {
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);
    await renderJoin();
    await screen.findByDisplayValue('Brave Falcon');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Change Room/i }));
    expect(await screen.findByPlaceholderText(/e.g. ABC123/i)).toBeInTheDocument();
  });
});
