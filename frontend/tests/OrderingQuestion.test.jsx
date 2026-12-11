import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { OrderingQuestion } from '../src/components/OrderingQuestion';

// Mock dnd-kit
vi.mock('@dnd-kit/sortable', () => ({
    SortableContext: ({ children }) => <div>{children}</div>,
    verticalListSortingStrategy: vi.fn(),
    useSortable: () => ({
        attributes: {},
        listeners: {},
        setNodeRef: () => {},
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

describe('OrderingQuestion', () => {
    const mockItems = [
        { id: '1', title: 'First item' },
        { id: '2', title: 'Second item' },
    ];

    test('renders all sortable items', () => {
        render(
        <OrderingQuestion
            sortableItems={mockItems}
            onRemove={vi.fn()}
            onChange={vi.fn()}
        />
        );

        const inputs = screen.getAllByRole('textbox');
        expect(inputs).toHaveLength(2);
    });

    test('displays correct titles in inputs', () => {
        render(
        <OrderingQuestion
            sortableItems={mockItems}
            onRemove={vi.fn()}
            onChange={vi.fn()}
        />
        );

        expect(screen.getByDisplayValue('First item')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Second item')).toBeInTheDocument();
    });

    test('assigns correct placeholders based on index', () => {
        render(
        <OrderingQuestion
            sortableItems={mockItems}
            onRemove={vi.fn()}
            onChange={vi.fn()}
        />
        );

        expect(screen.getByPlaceholderText('Item 1')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('Item 2')).toBeInTheDocument();
    });

    test('renders nothing when list is empty', () => {
        render(
        <OrderingQuestion
            sortableItems={[]}
            onRemove={vi.fn()}
            onChange={vi.fn()}
        />
        );

        expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    });
});