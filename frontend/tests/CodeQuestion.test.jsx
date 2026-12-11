import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import CodeQuestion from '../src/components/CodeQuestion';

vi.mock('react-syntax-highlighter', () => ({
    Prism: ({children, language}) => (
        <pre data-testid="test-highlighter" data-language={language}>
            {children}
        </pre>
    )
}))

describe('CodeQuestion Component', () => {
    it('renders nothing (null) if there is no code_snippet', () => {
        // question with no code attached
        const fakeQuestion = {code_snippet: ''}

        // render fake question and store container it sits in
        const {container} = render(<CodeQuestion question={fakeQuestion} />)

        // expect the container to be completely empty
        expect(container.firstChild).toBeNull()
    })

    it('renders the code snippet and the specified language', () => {
        const fakeQuestion = {
            code_snippet: 'print("Hello World")',
            code_language: 'python'
        }

        render(<CodeQuestion question = {fakeQuestion} />)

        // checks if the language shows up in the header of the code snippet
        expect(screen.getByText('python')).toBeInTheDocument()

        // checks if the actual code snippet text is on the screen
        expect(screen.getByText('print("Hello World")')).toBeInTheDocument()

        // checks if we passed the correct language down to the SyntaxHighlighter
        const highlighter = screen.getByTestId('test-highlighter')
        expect(highlighter.getAttribute('data-language')).toBe('python')
    })

    it('defaults to "text" header and "javascript" language if none is provided', () => {
        const fakeQuestion = {
            code_snippet: 'const x = 10;'
        };

        render(<CodeQuestion question={fakeQuestion} />)

        // the header should fallback to 'text'
        expect(screen.getByText('text')).toBeInTheDocument()

        // the SyntaxHighlighter should fallback to 'javascript'
        const highlighter = screen.getByTestId('test-highlighter')
        expect(highlighter.getAttribute('data-language')).toBe('javascript')
    })
})