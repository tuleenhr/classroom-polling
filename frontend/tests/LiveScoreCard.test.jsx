import { render, screen } from '@testing-library/react';
import { vi, beforeEach, test, expect, describe } from 'vitest';
import LiveScoreCard from '../src/components/live-poll/LiveScoreCard';
import '@testing-library/jest-dom';

beforeEach(() => {
    vi.clearAllMocks();
});

describe('LiveScoreCard — null/undefined score', () => {
    const emptyScores = [
        { score: null, description: 'renders nothing when score is null' },
        { score: undefined, description: 'renders nothing when score is undefined' },
    ];

    emptyScores.forEach(({ score, description }) => {
        test(description, () => {
            const { container } = render(<LiveScoreCard score={score} />);
            expect(container).toBeEmptyDOMElement();
        });
    });
});

describe('LiveScoreCard — score display', () => {
    const scoreTests = [
        {
            description: 'renders correct heading, score, percentage and summary for a partial score',
            score: { correct_answers: 4, total_questions: 10, percentage: 40 },
            expectedHeading: /Quiz Complete!/i,
            expectedScore: '4 / 10',
            expectedPercent: '40%',
            expectedSummary: /You got 4 out of 10 questions correct/i,
        },
        {
            description: 'renders correctly for a perfect score',
            score: { correct_answers: 10, total_questions: 10, percentage: 100 },
            expectedHeading: /Quiz Complete!/i,
            expectedScore: '10 / 10',
            expectedPercent: '100%',
            expectedSummary: /You got 10 out of 10 questions correct/i,
        },
        {
            description: 'renders correctly for a zero score',
            score: { correct_answers: 0, total_questions: 5, percentage: 0 },
            expectedHeading: /Quiz Complete!/i,
            expectedScore: '0 / 5',
            expectedPercent: '0%',
            expectedSummary: /You got 0 out of 5 questions correct/i,
        },
    ];

    scoreTests.forEach(({ description, score, expectedHeading, expectedScore, expectedPercent, expectedSummary }) => {
        test(description, () => {
            render(<LiveScoreCard score={score} />);
            expect(screen.getByRole('heading', { name: expectedHeading })).toBeInTheDocument();
            expect(screen.getByText(expectedScore)).toBeInTheDocument();
            expect(screen.getByText(expectedPercent)).toBeInTheDocument();
            expect(screen.getByText(expectedSummary)).toBeInTheDocument();
        });
    });
});