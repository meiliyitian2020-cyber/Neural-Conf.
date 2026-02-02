import { render, screen } from '@testing-library/react';
import { LoopProgress } from '../LoopProgress';
import { Session, Role, Message } from '../../types';

// Helper function to create a test session
const createTestSession = (
    maxLoops: number,
    roles: Partial<Role>[] = [],
    messages: Partial<Message>[] = []
): Session => ({
    id: 'test-session',
    name: 'Test Session',
    max_loops: maxLoops,
    status: 'active',
    created_at: '2024-01-01T00:00:00Z',
    roles: roles.map((role, index) => ({
        id: `role-${index}`,
        session_id: 'test-session',
        name: `Role ${index}`,
        system_prompt: 'Test prompt',
        model_provider: 'openai',
        model_name: 'gpt-3.5-turbo',
        order_index: index,
        is_summarizer: false,
        speak_weight: 1,
        is_private_respondent: false,
        ...role
    })) as Role[],
    messages: messages.map((msg, index) => ({
        id: `msg-${index}`,
        session_id: 'test-session',
        content: `Message ${index}`,
        type: 'ai' as const,
        is_anchor: false,
        created_at: new Date(Date.now() + index * 1000).toISOString(),
        ...msg
    })) as Message[]
});

describe('LoopProgress', () => {
    it('should not render when max_loops is 1', () => {
        const session = createTestSession(1);
        const { container } = render(<LoopProgress session={session} />);
        expect(container.firstChild).toBeNull();
    });

    it('should not render when max_loops is less than 1', () => {
        const session = createTestSession(0);
        const { container } = render(<LoopProgress session={session} />);
        expect(container.firstChild).toBeNull();
    });

    it('should show Loop: 1/3 when no messages exist', () => {
        const session = createTestSession(3, [{ is_summarizer: false }]);
        render(<LoopProgress session={session} />);
        expect(screen.getByText('Loop: 1/3')).toBeInTheDocument();
    });

    it('should show Loop: 1/3 when no anchor message exists', () => {
        const session = createTestSession(3, 
            [{ is_summarizer: false }],
            [{ type: 'ai', is_anchor: false }]
        );
        render(<LoopProgress session={session} />);
        expect(screen.getByText('Loop: 1/3')).toBeInTheDocument();
    });

    it('should calculate current loop correctly with anchor and AI messages', () => {
        const anchorTime = '2024-01-01T00:00:00Z';
        const session = createTestSession(3,
            [
                { is_summarizer: false },
                { is_summarizer: false }
            ],
            [
                { type: 'user', is_anchor: true, created_at: anchorTime },
                { type: 'ai', is_anchor: false, created_at: '2024-01-01T00:01:00Z' },
                { type: 'ai', is_anchor: false, created_at: '2024-01-01T00:02:00Z' }
            ]
        );
        render(<LoopProgress session={session} />);
        expect(screen.getByText('Loop: 2/3')).toBeInTheDocument();
    });

    it('should exclude summarizer roles from calculation', () => {
        const anchorTime = '2024-01-01T00:00:00Z';
        const session = createTestSession(3,
            [
                { is_summarizer: false },
                { is_summarizer: true }, // This should be excluded
                { is_summarizer: false }
            ],
            [
                { type: 'user', is_anchor: true, created_at: anchorTime },
                { type: 'ai', is_anchor: false, created_at: '2024-01-01T00:01:00Z' },
                { type: 'ai', is_anchor: false, created_at: '2024-01-01T00:02:00Z' }
            ]
        );
        render(<LoopProgress session={session} />);
        // 2 AI messages / 2 non-summarizer roles = 1, so loop = 1 + 1 = 2
        expect(screen.getByText('Loop: 2/3')).toBeInTheDocument();
    });

    it('should cap at max_loops', () => {
        const anchorTime = '2024-01-01T00:00:00Z';
        const session = createTestSession(2,
            [{ is_summarizer: false }],
            [
                { type: 'user', is_anchor: true, created_at: anchorTime },
                { type: 'ai', is_anchor: false, created_at: '2024-01-01T00:01:00Z' },
                { type: 'ai', is_anchor: false, created_at: '2024-01-01T00:02:00Z' },
                { type: 'ai', is_anchor: false, created_at: '2024-01-01T00:03:00Z' }
            ]
        );
        render(<LoopProgress session={session} />);
        // Would calculate to loop 4, but should cap at max_loops = 2
        expect(screen.getByText('Loop: 2/2')).toBeInTheDocument();
    });

    it('should only count AI messages after anchor', () => {
        const anchorTime = '2024-01-01T00:02:00Z';
        const session = createTestSession(3,
            [{ is_summarizer: false }],
            [
                { type: 'ai', is_anchor: false, created_at: '2024-01-01T00:01:00Z' }, // Before anchor
                { type: 'user', is_anchor: true, created_at: anchorTime },
                { type: 'ai', is_anchor: false, created_at: '2024-01-01T00:03:00Z' } // After anchor
            ]
        );
        render(<LoopProgress session={session} />);
        // Only 1 AI message after anchor, so loop = 1 + 1 = 2
        expect(screen.getByText('Loop: 2/3')).toBeInTheDocument();
    });

    it('should handle case with no non-summarizer roles', () => {
        const session = createTestSession(3,
            [{ is_summarizer: true }], // All roles are summarizers
            [{ type: 'user', is_anchor: true }]
        );
        render(<LoopProgress session={session} />);
        expect(screen.getByText('Loop: 1/3')).toBeInTheDocument();
    });
});