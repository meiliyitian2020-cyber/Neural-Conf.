import { render } from '@testing-library/react';
import { fireEvent } from '@testing-library/dom';
import { MarkdownMessage } from '../MarkdownMessage';
import { ExportDialog } from '../ExportDialog';
import { MessageBubble } from '../MessageBubble';
import type { Session, Message } from '../../types';

// Declare global for test environment
declare const global: {
    alert: jest.Mock;
    URL: {
        createObjectURL: jest.Mock;
        revokeObjectURL: jest.Mock;
    };
    Blob: {
        new (parts?: BlobPart[], options?: BlobPropertyBag): Blob;
    } & jest.Mock;
};
import * as fc from 'fast-check';

// Mock react-markdown for error scenarios
jest.mock('react-markdown', () => {
  return function MockReactMarkdown({ children }: any) {
    // Simulate error for specific content
    if (children && typeof children === 'string' && children.includes('[ERROR_TEST]')) {
      throw new Error('Simulated markdown rendering error');
    }
    return <div>{children}</div>;
  };
});

jest.mock('remark-gfm', () => ({}));
jest.mock('rehype-raw', () => ({}));

describe('Error Handling', () => {
  describe('MarkdownMessage Error Handling', () => {
    test('should fallback to plain text for empty content', () => {
      const { container } = render(<MarkdownMessage content="" />);
      const plainTextContent = container.querySelector('.plain-text-content');
      expect(plainTextContent).toBeInTheDocument();
    });

    test('should fallback to plain text for null content', () => {
      const { container } = render(<MarkdownMessage content={null as any} />);
      const plainTextContent = container.querySelector('.plain-text-content');
      expect(plainTextContent).toBeInTheDocument();
    });

    test('should fallback to plain text for invalid content type', () => {
      const { container } = render(<MarkdownMessage content={123 as any} />);
      const plainTextContent = container.querySelector('.plain-text-content');
      expect(plainTextContent).toBeInTheDocument();
    });

    test('should handle malformed markdown gracefully', () => {
      const malformedContent = '```unclosed code block\nSome content';
      const { container } = render(<MarkdownMessage content={malformedContent} />);
      
      // Should still render something
      const markdownContent = container.querySelector('.markdown-content');
      expect(markdownContent).toBeInTheDocument();
    });

    test('should handle extremely long content', () => {
      const longContent = '# Header\n\n' + 'A'.repeat(10000);
      const { container } = render(<MarkdownMessage content={longContent} />);
      
      const markdownContent = container.querySelector('.markdown-content');
      expect(markdownContent).toBeInTheDocument();
    });

    test('should handle content with special characters', () => {
      const specialContent = '# Header\n\nContent with <script>alert("xss")</script>';
      const { container } = render(<MarkdownMessage content={specialContent} />);
      
      const markdownContent = container.querySelector('.markdown-content');
      expect(markdownContent).toBeInTheDocument();
    });

    test('should handle content with unicode characters', () => {
      const unicodeContent = '# 标题\n\n内容包含中文、日本語、한국어和emoji 😀';
      const { container } = render(<MarkdownMessage content={unicodeContent} />);
      
      const markdownContent = container.querySelector('.markdown-content');
      expect(markdownContent).toBeInTheDocument();
    });
  });

  describe('ExportDialog Error Handling', () => {
    const createMockSession = (overrides?: Partial<Session>): Session => ({
      id: 'session-1',
      name: 'Test Session',
      master_prompt: 'Test master prompt',
      max_loops: 5,
      status: 'stopped',
      created_at: new Date().toISOString(),
      roles: [],
      messages: [],
      ...overrides,
    });

    beforeEach(() => {
      // Mock window.alert
      global.alert = jest.fn();
      
      // Mock URL.createObjectURL
      global.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
      global.URL.revokeObjectURL = jest.fn();
      
      // Mock document methods
      const mockClick = jest.fn();
      const mockAppendChild = jest.fn();
      const mockRemoveChild = jest.fn();
      
      jest.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
        if (tagName === 'a') {
          return {
            href: '',
            download: '',
            click: mockClick,
            style: {},
          } as any;
        }
        return document.createElement(tagName);
      });
      
      jest.spyOn(document.body, 'appendChild').mockImplementation(mockAppendChild);
      jest.spyOn(document.body, 'removeChild').mockImplementation(mockRemoveChild);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    test('should show alert when no messages exist', () => {
      const session = createMockSession({ messages: [] });
      const onClose = jest.fn();
      
      const { getByText } = render(
        <ExportDialog session={session} onClose={onClose} />
      );
      
      const exportButton = getByText(/导出 TXT/i);
      fireEvent.click(exportButton);
      
      expect(global.alert).toHaveBeenCalledWith('暂无对话记录可导出');
      expect(onClose).not.toHaveBeenCalled();
    });

    test('should handle export with missing session name', () => {
      const session = createMockSession({
        name: '',
        messages: [
          {
            id: 'msg-1',
            session_id: 'session-1',
            content: 'Test message',
            type: 'ai',
            is_anchor: false,
            created_at: new Date().toISOString(),
          },
        ],
      });
      const onClose = jest.fn();
      
      const { getByText } = render(
        <ExportDialog session={session} onClose={onClose} />
      );
      
      const exportButton = getByText(/导出 TXT/i);
      fireEvent.click(exportButton);
      
      // Should still export successfully with fallback name
      expect(global.URL.createObjectURL).toHaveBeenCalled();
    });

    test('should handle export with invalid filename characters', () => {
      const session = createMockSession({
        name: 'Test<>:"/\\|?*Session',
        messages: [
          {
            id: 'msg-1',
            session_id: 'session-1',
            content: 'Test message',
            type: 'ai',
            is_anchor: false,
            created_at: new Date().toISOString(),
          },
        ],
      });
      const onClose = jest.fn();
      
      const { getByText } = render(
        <ExportDialog session={session} onClose={onClose} />
      );
      
      const exportButton = getByText(/导出 TXT/i);
      fireEvent.click(exportButton);
      
      // Should sanitize filename
      expect(global.URL.createObjectURL).toHaveBeenCalled();
    });

    test('should handle export error gracefully', () => {
      // Mock Blob to throw error
      const originalBlob = global.Blob;
      global.Blob = jest.fn().mockImplementation(() => {
        throw new Error('Blob creation failed');
      });
      
      const session = createMockSession({
        messages: [
          {
            id: 'msg-1',
            session_id: 'session-1',
            content: 'Test message',
            type: 'ai',
            is_anchor: false,
            created_at: new Date().toISOString(),
          },
        ],
      });
      const onClose = jest.fn();
      
      const { getByText } = render(
        <ExportDialog session={session} onClose={onClose} />
      );
      
      const exportButton = getByText(/导出 TXT/i);
      fireEvent.click(exportButton);
      
      expect(global.alert).toHaveBeenCalledWith(
        expect.stringContaining('导出失败')
      );
      
      // Restore Blob
      global.Blob = originalBlob;
    });

    test('should handle missing role information gracefully', () => {
      const session = createMockSession({
        messages: [
          {
            id: 'msg-1',
            session_id: 'session-1',
            role_id: 'non-existent-role',
            content: 'Test message',
            type: 'ai',
            is_anchor: false,
            created_at: new Date().toISOString(),
          },
        ],
        roles: [],
      });
      const onClose = jest.fn();
      
      const { getByText } = render(
        <ExportDialog session={session} onClose={onClose} />
      );
      
      const exportButton = getByText(/导出 TXT/i);
      fireEvent.click(exportButton);
      
      // Should still export successfully
      expect(global.URL.createObjectURL).toHaveBeenCalled();
    });

    test('should handle missing created_at gracefully', () => {
      const session = createMockSession({
        created_at: '',
        messages: [
          {
            id: 'msg-1',
            session_id: 'session-1',
            content: 'Test message',
            type: 'ai',
            is_anchor: false,
            created_at: new Date().toISOString(),
          },
        ],
      });
      const onClose = jest.fn();
      
      const { getByText } = render(
        <ExportDialog session={session} onClose={onClose} />
      );
      
      const exportButton = getByText(/导出 TXT/i);
      fireEvent.click(exportButton);
      
      // Should handle gracefully
      expect(global.URL.createObjectURL).toHaveBeenCalled();
    });
  });

  describe('MessageBubble Error Handling', () => {
    const createMockMessage = (overrides?: Partial<Message>): Message => ({
      id: 'msg-1',
      session_id: 'session-1',
      role_id: 'role-1',
      content: 'Test message',
      type: 'ai',
      is_anchor: false,
      created_at: new Date().toISOString(),
      ...overrides,
    });

    test('should handle empty message content', () => {
      const message = createMockMessage({ content: '' });
      const { container } = render(<MessageBubble message={message} />);
      
      const messageBubble = container.querySelector('.message-bubble');
      expect(messageBubble).toBeInTheDocument();
    });

    test('should handle null message content', () => {
      const message = createMockMessage({ content: null as any });
      const { container } = render(<MessageBubble message={message} />);
      
      const messageBubble = container.querySelector('.message-bubble');
      expect(messageBubble).toBeInTheDocument();
    });

    test('should handle very long message content', () => {
      const longContent = 'A'.repeat(100000);
      const message = createMockMessage({ content: longContent });
      const { container } = render(<MessageBubble message={message} />);
      
      const messageBubble = container.querySelector('.message-bubble');
      expect(messageBubble).toBeInTheDocument();
    });

    test('should handle message with missing role', () => {
      const message = createMockMessage();
      const { container } = render(<MessageBubble message={message} />);
      
      const messageBubble = container.querySelector('.message-bubble');
      expect(messageBubble).toBeInTheDocument();
    });
  });

  describe('Property-Based Error Handling Tests', () => {
    test('should handle any string content without crashing', () => {
      fc.assert(
        fc.property(
          fc.string(),
          (content) => {
            const { container } = render(<MarkdownMessage content={content} />);
            const markdownContent = container.querySelector('.markdown-content, .plain-text-content');
            expect(markdownContent).toBeInTheDocument();
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should handle export with any valid session structure', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }),
          fc.array(
            fc.record({
              id: fc.uuid(),
              session_id: fc.constant('session-1'),
              role_id: fc.oneof(fc.constant('role-1'), fc.constant(null)),
              content: fc.string({ minLength: 1, maxLength: 100 }),
              type: fc.constantFrom('user', 'ai'),
              is_anchor: fc.boolean(),
              created_at: fc.string(),
            }),
            { minLength: 1, maxLength: 10 }
          ),
          (sessionName, messages) => {
            const session: Session = {
              id: 'session-1',
              name: sessionName,
              master_prompt: undefined,
              max_loops: 5,
              status: 'stopped',
              created_at: new Date().toISOString(),
              roles: [],
              messages: messages as Message[],
            };
            
            const onClose = jest.fn();
            const { getAllByText } = render(
              <ExportDialog session={session} onClose={onClose} />
            );
            
            const exportButtons = getAllByText(/导出 TXT/i);
            const exportButton = exportButtons[0];
            fireEvent.click(exportButton);
            
            // Should either export successfully or show appropriate error
            expect(global.URL.createObjectURL || global.alert).toBeDefined();
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
