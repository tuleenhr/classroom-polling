import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import Latex from '../src/components/Latex'

vi.mock('katex/dist/contrib/auto-render', () => ({
    default: vi.fn(),
}))

describe('Latex Component', () => {
    it('renders the raw text passed to it into a span', () => {
         // render a fake math equation
        render(<Latex>$$x^2 + y^2 = z^2$$</Latex>)

        // check if math displayed onto the secreen
        const mathDisplay = screen.getByText('$$x^2 + y^2 = z^2$$')
        expect(mathDisplay).toBeInTheDocument()

        // check it is wrapped in a span
        expect(mathDisplay.tagName.toLowerCase()).toBe('span')
    })
})
