import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, beforeEach, test, expect, describe } from 'vitest';
import '@testing-library/jest-dom';

const mockLeaveSesh = vi.fn();
const mockNavigate = vi.fn();

vi.mock('../src/components/AuthContext', () => ({
    AuthCheck: ({ children }) => children,
    userAuth: () => ({
        isLoggedIn: true,
        currSesh: 'ABC123',
        leaveSesh: mockLeaveSesh,
    }),
}));

vi.mock('react-router-dom', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

import ParticipantListCard from '../src/components/live-poll/ParticipantListCard';

const renderCard = (props) =>
    render(
        <MemoryRouter>
            <ParticipantListCard {...props} />
        </MemoryRouter>
    );

const sampleParticipants = [
    { id: 1, name: 'Alice', role: 'teacher' },
    { id: 2, name: 'Bob', role: 'student' },
    { id: 3, name: 'Charlie', role: 'student' },
];

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
});

describe('ParticipantListCard — participant list rendering', () => {
    const renderTests = [
        {
            description: 'renders "People in room" heading',
            participants: [],
            participantId: null,
            participantsError: null,
            expectedText: /People in room/i,
            expectedRole: 'heading',
        },
        {
            description: 'renders fallback text when no participants',
            participants: [],
            participantId: null,
            participantsError: null,
            expectedText: /No one has joined yet/i,
        },
        {
            description: 'renders all participant names',
            participants: sampleParticipants,
            participantId: null,
            participantsError: null,
            expectedTexts: ['Alice', 'Bob', 'Charlie'],
        },
        {
            description: 'renders (Teacher) label for teacher role',
            participants: sampleParticipants,
            participantId: null,
            participantsError: null,
            expectedText: /\(Teacher\)/i,
        },
        {
            description: 'renders (You) label for the current participant',
            participants: sampleParticipants,
            participantId: 2,
            participantsError: null,
            expectedText: /\(You\)/i,
        },
        {
            description: 'does not render (Teacher) label for student-only list',
            participants: [{ id: 2, name: 'Bob', role: 'student' }],
            participantId: null,
            participantsError: null,
            absentText: /\(Teacher\)/i,
        },
        {
            description: 'does not render (You) when participantId does not match any participant',
            participants: sampleParticipants,
            participantId: 99,
            participantsError: null,
            absentText: /\(You\)/i,
        },
    ];

    renderTests.forEach(({ description, participants, participantId, participantsError, expectedText, expectedRole, expectedTexts, absentText }) => {
        test(description, async () => {
            renderCard({ participants, participantId, participantsError });
            if (expectedTexts) {
                for (const text of expectedTexts) {
                    expect(await screen.findByText(new RegExp(text, 'i'))).toBeInTheDocument();
                }
            } else if (expectedRole) {
                expect(await screen.findByRole(expectedRole, { name: expectedText })).toBeInTheDocument();
            } else if (expectedText) {
                expect(await screen.findByText(expectedText)).toBeInTheDocument();
            } else if (absentText) {
                expect(screen.queryByText(absentText)).not.toBeInTheDocument();
            }
        });
    });
});

describe('ParticipantListCard — error handling', () => {
    const errorTests = [
        {
            description: 'calls leaveSesh and navigates to /join on invalid room code',
            participantsError: 'Invalid or inactive room code',
            expectNavigation: true,
            expectLeaveSesh: true,
            expectedNavigatePath: '/join',
        },
        {
            description: 'clears sessionStorage on invalid room code error',
            participantsError: 'Invalid or inactive room code',
            sessionStorageBefore: { participantId: '42', participantRoomCode: 'ABC123' },
            expectSessionCleared: true,
        },
        {
            description: 'does not call leaveSesh or navigate for an unrelated error',
            participantsError: 'Some other error',
            expectNavigation: false,
            expectLeaveSesh: false,
        },
        {
            description: 'renders no error UI when participantsError is null',
            participantsError: null,
            absentText: /Invalid or inactive room code/i,
        },
    ];

    errorTests.forEach(({ description, participantsError, expectNavigation, expectLeaveSesh, expectedNavigatePath, sessionStorageBefore, expectSessionCleared, absentText }) => {
        test(description, () => {
            if (sessionStorageBefore) {
                Object.entries(sessionStorageBefore).forEach(([key, value]) => sessionStorage.setItem(key, value));
            }

            renderCard({ participants: [], participantId: null, participantsError });

            if (expectLeaveSesh) {
                expect(mockLeaveSesh).toHaveBeenCalledTimes(1);
            } else if (expectLeaveSesh === false) {
                expect(mockLeaveSesh).not.toHaveBeenCalled();
            }

            if (expectNavigation) {
                expect(mockNavigate).toHaveBeenCalledWith(expectedNavigatePath, { replace: true });
            } else if (expectNavigation === false) {
                expect(mockNavigate).not.toHaveBeenCalled();
            }

            if (expectSessionCleared) {
                expect(sessionStorage.getItem('participantId')).toBeNull();
                expect(sessionStorage.getItem('participantRoomCode')).toBeNull();
            }

            if (absentText) {
                expect(screen.queryByText(absentText)).not.toBeInTheDocument();
            }
        });
    });
});