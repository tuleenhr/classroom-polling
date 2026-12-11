import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import AnswerItem from '../src/components/AnswerItem'

describe('AnswerItem Component', () => {
	it('renders the answer text correctly', () => {
		render(<AnswerItem text="Paris" index={0} selected={false} onAnswerSelected={() => {}} />)
		expect(screen.getByText('Paris')).toBeInTheDocument()
	})

	it('marks the radio button as checked when selected is true', () => {
		render(<AnswerItem text="London" index={1} selected={true} onAnswerSelected={() => {}} />)
		const radioBtn = screen.getByRole('radio')
		expect(radioBtn).toBeChecked()
	})

	it('calls onAnswerSelected with the correct index when clicked', () => {
		const mockOnAnswerSelected = vi.fn()
		render(<AnswerItem text="Berlin" index={2} selected={false} onAnswerSelected={mockOnAnswerSelected} />)
		
		const radioBtn = screen.getByRole('radio')
		fireEvent.click(radioBtn)
		
		expect(mockOnAnswerSelected).toHaveBeenCalledTimes(1)
		expect(mockOnAnswerSelected).toHaveBeenCalledWith(2)
	})
})