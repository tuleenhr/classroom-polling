import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { SortableItem } from '../src/components/SortableItem';

vi.mock('@dnd-kit/sortable', () => ({
    useSortable: () => ({
        attributes: {},
        listeners: {},
        setNodeRef: vi.fn(),
        transform: null,
        transition: null,
    }),
}));

vi.mock('@dnd-kit/utilities', () => ({
    CSS: {
        Transform: {
        toString: () => '',
        },
    },
}));

describe('SortableItem', () => {
    const defaultProps = { id: '1', title: 'Test Item', placeholder: 'Item 1', onRemove: vi.fn(), onChange: vi.fn()};

    test('renders input with correct value and placeholder', () => {
        render(<SortableItem {...defaultProps} />);

        const input = screen.getByDisplayValue('Test Item');
        expect(input).toBeInTheDocument();
        expect(input).toHaveAttribute('placeholder', 'Item 1');
    });

    test('renders remove button', () => {
        render(<SortableItem {...defaultProps} />);

        expect(
        screen.getByRole('button', { name: /remove/i })
        ).toBeInTheDocument();
    });

    test('calls onChange when typing in input', () => {
        const onChange = vi.fn();

        render(
        <SortableItem {...defaultProps} onChange={onChange} />
        );

        const input = screen.getByDisplayValue('Test Item');

        fireEvent.change(input, { target: { value: 'Updated Item' } });

        expect(onChange).toHaveBeenLastCalledWith('1', 'Updated Item');
    });

    test('calls onRemove when remove button is clicked', async () => {
        const user = userEvent.setup();
        const onRemove = vi.fn();

        render(
        <SortableItem {...defaultProps} onRemove={onRemove} />
        );


        const button = screen.getByRole('button', { name: /remove/i });
        await user.click(button);

        expect(onRemove).toHaveBeenCalledWith('1');
    });

    test('handles focus and blur without errors', async () => {
        const user = userEvent.setup();
        render(<SortableItem {...defaultProps} />);

        const input = screen.getByDisplayValue('Test Item');

        await user.click(input);
        await user.tab();  


    });
});