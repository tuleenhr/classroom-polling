import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import CountdownTimer from '../src/components/CountdownTimer';

describe('CountdownTimer', () => {
    beforeEach(() => {
        // Take over the browser clock before each test
        vi.useFakeTimers();
    })

    afterEach(() => {
        // Restore the normal clock after each test
        vi.restoreAllMocks();
    })

    it('renders nothing if initialSeconds is not provided (infinite time)', () => {
        const { container } = render(<CountdownTimer onTimeUp={vi.fn()} />);
        expect(container).toBeEmptyDOMElement();
    })

    it('formats and renders the initial time correctly (e.g., 65s -> 1:05)', () => {
        render(<CountdownTimer initialSeconds={65} onTimeUp={vi.fn()} />);
        expect(screen.getByText('1:05')).toBeInTheDocument();
    })

    it('ticks down by 1 second correctly and pads single digits (e.g. 0:09)', () => {
        render(<CountdownTimer initialSeconds={10} onTimeUp={vi.fn()} />);
        expect(screen.getByText('0:10')).toBeInTheDocument();

        // Fast forward exactly 1 second
        act(() => {
        vi.advanceTimersByTime(1000);
        })

        expect(screen.getByText('0:09')).toBeInTheDocument();
    });

    it('adds the "warning" CSS class when 5 seconds or less remain', () => {
        render(<CountdownTimer initialSeconds={6} onTimeUp={vi.fn()} />);

        // Fast forward 1 second so time drops to 5
        act(() => {
        vi.advanceTimersByTime(1000);
        })

        // Grab the timer div by looking for the closest div around our text
        const timerText = screen.getByText('0:05');
        const timerDiv = timerText.closest('div');
        
        expect(timerDiv).toHaveClass('warning');
    })

    it('calls onTimeUp exactly once when reaching 0 and stops at 0:00', () => {
        const mockOnTimeUp = vi.fn();
        render(<CountdownTimer initialSeconds={3} onTimeUp={mockOnTimeUp} />);

        // Fast-forward 3 seconds to trigger the end
        act(() => {
        vi.advanceTimersByTime(3000);
        })

        expect(screen.getByText('0:00')).toBeInTheDocument();
        expect(mockOnTimeUp).toHaveBeenCalledTimes(1);

        // Fast-forward another 5 seconds to ensure it doesn't keep calling or drop to negative numbers
        act(() => {
        vi.advanceTimersByTime(5000);
        })

        expect(screen.getByText('0:00')).toBeInTheDocument();
        expect(mockOnTimeUp).toHaveBeenCalledTimes(1); // Should still be exactly 1!
    })

    it('resets correctly if the initialSeconds prop changes (like going to the next question)', () => {
        const { rerender } = render(<CountdownTimer initialSeconds={30} onTimeUp={vi.fn()} />);
        expect(screen.getByText('0:30')).toBeInTheDocument();

        // Simulate the teacher clicking "Next Question" passing a new timer limit
        rerender(<CountdownTimer initialSeconds={45} onTimeUp={vi.fn()} />);
        expect(screen.getByText('0:45')).toBeInTheDocument();
    })

})