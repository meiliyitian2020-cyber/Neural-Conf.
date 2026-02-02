import { render, fireEvent, waitFor } from '@testing-library/react';
import { MessageBubble } from '../MessageBubble';
import type { Message, Role } from '../../types';
import * as fc from 'fast-check';

// Mock the MarkdownMessage and PlainTextMessage components
jest.mock('../MarkdownMessage', () => ({
  MarkdownMessage: ({ content }: { content: string }) => (
    <div data-testid="markdown-message">{content}</div>
  ),
}));

jest.mock('../PlainTextMessage', () => ({
  PlainTextMessage: ({ content }: { content: string }) => (
    <div data-testid="plain-text-message">{content}</div>
  ),
}));

// Mock the API functions
jest.mock('../../lib/api', () => ({
  deleteMessage: jest.fn(),
  updateSession: jest.fn(),
}));

// Mock the store
jest.mock('../../store/useStore', () => ({
  useStore: () => ({
    refreshCurrentSession: jest.fn(),
  }),
}));

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn(),
  },
});

describe('MessageBubble', () => {
  const createMockMessage = (content: string, type: 'user' | 'ai' | 'system_injection' = 'ai'): Message => ({
    id: '1',
    session_id: 'session-1',
    role_id: 'role-1',
    content,
    type,
    is_anchor: false,
    created_at: new Date().toISOString(),
  });

  const createMockRole = (): Role => ({
    id: 'role-1',
    session_id: 'session-1',
    name: 'Test Role',
    system_prompt: 'Test prompt',
    model_provider: 'openai',
    model_name: 'gpt-4',
    order_index: 0,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Property Tests', () => {
    /**
     * Feature: chat-enhancement, Property 4: Text Selection CSS Properties
     * For any message bubble component, the userSelect CSS properties should be set to 'text' to enable text selection
     * Validates: Requirements 2.4
     */
    test('should always apply text selection CSS properties', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 200 }),
          (content) => {
            const message = createMockMessage(content);
            const role = createMockRole();
            
            const { container } = render(
              <MessageBubble message={message} role={role} />
            );
            
            const messageBubble = container.querySelector('.message-bubble');
            expect(messageBubble).toBeTruthy();
            
            // Check that text selection CSS properties are set as inline styles
            expect(messageBubble).toHaveAttribute('style');
            const style = messageBubble!.getAttribute('style') || '';
            expect(style).toContain('user-select: text');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should apply text selection properties regardless of content type', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            // Plain text content
            fc.string({ minLength: 1, maxLength: 100 }).filter(s => 
              !s.includes('#') && !s.includes('*') && !s.includes('`')
            ),
            // Markdown content
            fc.oneof(
              fc.string({ minLength: 1, maxLength: 50 }).map(s => `# ${s}`),
              fc.string({ minLength: 1, maxLength: 50 }).map(s => `**${s}**`),
              fc.string({ minLength: 1, maxLength: 50 }).map(s => `\`${s}\``)
            )
          ),
          (content) => {
            const message = createMockMessage(content);
            const role = createMockRole();
            
            const { container } = render(
              <MessageBubble message={message} role={role} />
            );
            
            const messageBubble = container.querySelector('.message-bubble');
            expect(messageBubble).toBeTruthy();
            
            // Verify text selection properties are always applied
            expect(messageBubble).toHaveAttribute('style');
            const style = messageBubble!.getAttribute('style') || '';
            expect(style).toContain('user-select: text');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should apply text selection properties with different message types', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('user', 'ai', 'system_injection'),
          fc.string({ minLength: 1, maxLength: 100 }),
          (messageType, content) => {
            const message: Message = {
              ...createMockMessage(content),
              type: messageType as 'user' | 'ai' | 'system_injection'
            };
            const role = createMockRole();
            
            const { container } = render(
              <MessageBubble message={message} role={role} />
            );
            
            const messageBubble = container.querySelector('.message-bubble');
            expect(messageBubble).toBeTruthy();
            
            // Text selection should work regardless of message type
            expect(messageBubble).toHaveAttribute('style');
            const style = messageBubble!.getAttribute('style') || '';
            expect(style).toContain('user-select: text');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should apply text selection properties when streaming', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.boolean(),
          (content, isStreaming) => {
            const message = createMockMessage(content);
            const role = createMockRole();
            
            const { container } = render(
              <MessageBubble message={message} role={role} isStreaming={isStreaming} />
            );
            
            const messageBubble = container.querySelector('.message-bubble');
            expect(messageBubble).toBeTruthy();
            
            // Text selection should work regardless of streaming state
            expect(messageBubble).toHaveAttribute('style');
            const style = messageBubble!.getAttribute('style') || '';
            expect(style).toContain('user-select: text');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Unit Tests', () => {
    test('should render with text selection CSS properties', () => {
      const message = createMockMessage('Test message');
      const role = createMockRole();
      
      const { container } = render(
        <MessageBubble message={message} role={role} />
      );
      
      const messageBubble = container.querySelector('.message-bubble');
      expect(messageBubble).toBeTruthy();
      expect(messageBubble).toHaveAttribute('style');
      const style = messageBubble!.getAttribute('style') || '';
      expect(style).toContain('user-select: text');
    });

    test('should render markdown content when detected', () => {
      const message = createMockMessage('# Header content');
      const role = createMockRole();
      
      const { getByTestId } = render(
        <MessageBubble message={message} role={role} />
      );
      
      expect(getByTestId('markdown-message')).toBeInTheDocument();
      expect(getByTestId('markdown-message')).toHaveTextContent('# Header content');
    });

    test('should render plain text content when no markdown detected', () => {
      const message = createMockMessage('Plain text content');
      const role = createMockRole();
      
      const { getByTestId } = render(
        <MessageBubble message={message} role={role} />
      );
      
      expect(getByTestId('plain-text-message')).toBeInTheDocument();
      expect(getByTestId('plain-text-message')).toHaveTextContent('Plain text content');
    });

    test('should work without role prop', () => {
      const message = createMockMessage('Test message');
      
      const { container } = render(
        <MessageBubble message={message} />
      );
      
      const messageBubble = container.querySelector('.message-bubble');
      expect(messageBubble).toBeTruthy();
      expect(messageBubble).toHaveAttribute('style');
      const style = messageBubble!.getAttribute('style') || '';
      expect(style).toContain('user-select: text');
    });

    test('should handle streaming state', () => {
      const message = createMockMessage('Streaming message');
      const role = createMockRole();
      
      const { container } = render(
        <MessageBubble message={message} role={role} isStreaming={true} />
      );
      
      const messageBubble = container.querySelector('.message-bubble');
      expect(messageBubble).toBeTruthy();
      expect(messageBubble).toHaveAttribute('style');
      const style = messageBubble!.getAttribute('style') || '';
      expect(style).toContain('user-select: text');
    });

    test('should show action buttons on hover for AI messages', () => {
      const message = createMockMessage('AI message', 'ai');
      const role = createMockRole();
      
      const { container } = render(
        <MessageBubble message={message} role={role} />
      );
      
      const messageContainer = container.firstChild as HTMLElement;
      
      // Initially, action buttons should not be visible
      expect(container.querySelector('button[title="复制"]')).toBeNull();
      expect(container.querySelector('button[title="重新生成"]')).toBeNull();
      
      // Hover over the message
      fireEvent.mouseEnter(messageContainer);
      
      // Action buttons should now be visible
      expect(container.querySelector('button[title="复制"]')).toBeInTheDocument();
      expect(container.querySelector('button[title="重新生成"]')).toBeInTheDocument();
    });

    test('should not show action buttons for user messages', () => {
      const message = createMockMessage('User message', 'user');
      const role = createMockRole();
      
      const { container } = render(
        <MessageBubble message={message} role={role} />
      );
      
      const messageContainer = container.firstChild as HTMLElement;
      
      // Hover over the message
      fireEvent.mouseEnter(messageContainer);
      
      // Action buttons should not be visible for user messages
      expect(container.querySelector('button[title="复制"]')).toBeNull();
      expect(container.querySelector('button[title="重新生成"]')).toBeNull();
    });

    test('should copy message content when copy button is clicked', async () => {
      const message = createMockMessage('Test content', 'ai');
      const role = createMockRole();
      
      const { container } = render(
        <MessageBubble message={message} role={role} />
      );
      
      const messageContainer = container.firstChild as HTMLElement;
      fireEvent.mouseEnter(messageContainer);
      
      const copyButton = container.querySelector('button[title="复制"]') as HTMLElement;
      fireEvent.click(copyButton);
      
      await waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Test content');
      });
    });

    test('should show anchor marker for anchor messages', () => {
      const message = createMockMessage('Anchor message');
      message.is_anchor = true;
      const role = createMockRole();
      
      const { container } = render(
        <MessageBubble message={message} role={role} />
      );
      
      expect(container.querySelector('[title="这是一个新的对话起点"]')).toBeInTheDocument();
      expect(container.textContent).toContain('新起点');
    });
  });
});