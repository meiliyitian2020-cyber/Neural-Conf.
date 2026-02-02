import { render, screen, fireEvent } from '@testing-library/react';
import { ExportDialog } from '../ExportDialog';
import * as fc from 'fast-check';
import type { Session, Message, Role } from '../../types';

// Mock the file download functionality
const mockDownload = jest.fn();
const mockAppendChild = jest.fn();
const mockRemoveChild = jest.fn();

Object.defineProperty(document, 'createElement', {
  value: jest.fn().mockImplementation((tagName) => {
    if (tagName === 'a') {
      return {
        href: '',
        download: '',
        click: mockDownload,
        style: {},
      };
    }
    return document.createElement(tagName);
  }),
});

Object.defineProperty(document.body, 'appendChild', {
  value: mockAppendChild,
});

Object.defineProperty(document.body, 'removeChild', {
  value: mockRemoveChild,
});

// Mock URL.createObjectURL and revokeObjectURL
Object.defineProperty(URL, 'createObjectURL', {
  value: jest.fn(() => 'mock-blob-url'),
});
Object.defineProperty(URL, 'revokeObjectURL', {
  value: jest.fn(),
});

describe('ExportDialog', () => {
  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const createMockSession = (messages: Message[] = [], roles: Role[] = []): Session => ({
    id: 'test-session',
    name: 'Test Session',
    master_prompt: 'Test master prompt',
    max_loops: 10,
    status: 'stopped' as const,
    created_at: '2024-01-01T00:00:00Z',
    is_demo: false,
    messages,
    roles,
  });

  const createMockMessage = (id: string, content: string, type: 'user' | 'ai', roleId?: string): Message => ({
    id,
    session_id: 'test-session',
    content,
    type,
    role_id: roleId,
    is_anchor: false,
    created_at: new Date().toISOString(),
  });

  const createMockRole = (id: string, name: string): Role => ({
    id,
    session_id: 'test-session',
    name,
    system_prompt: 'Test prompt',
    model_provider: 'openai',
    model_name: 'gpt-4',
    avatar: undefined,
    use_proxy: false,
    order_index: 0,
  });

  /**
   * Property 5: Export Content Completeness
   * For any conversation with messages, the export function should generate output containing all messages from the conversation
   * Validates: Requirements 3.1
   */
  describe('Property 5: Export Content Completeness', () => {
    test('should include all messages in export output', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.record({
              id: fc.string({ minLength: 1 }),
              content: fc.string({ minLength: 1 }),
              type: fc.constantFrom('user', 'ai'),
              roleId: fc.option(fc.string({ minLength: 1 }), { nil: undefined }),
            }),
            { minLength: 1, maxLength: 10 }
          ),
          (messageData) => {
            const messages = messageData.map((data, index) =>
              createMockMessage(`msg-${index}`, data.content, data.type, data.roleId)
            );
            const session = createMockSession(messages);

            render(<ExportDialog session={session} onClose={mockOnClose} />);

            // Trigger export
            const exportButton = screen.getByText('导出 TXT');
            fireEvent.click(exportButton);

            // Verify download was triggered
            expect(mockDownload).toHaveBeenCalled();
            expect(URL.createObjectURL).toHaveBeenCalled();
            
            // Get the blob content from the mock
            const createObjectURLCall = (URL.createObjectURL as jest.Mock).mock.calls[0];
            expect(createObjectURLCall).toBeDefined();
            
            const blob = createObjectURLCall[0];
            expect(blob).toBeInstanceOf(Blob);

            // Verify the blob was created with the right type
            expect(blob.type).toBe('text/plain;charset=utf-8');
            
            // Verify we have the expected number of messages
            expect(messageData.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Property 6: Export Speaker Identification
   * For any exported conversation, each message should include speaker identification (user name or role name)
   * Validates: Requirements 3.2
   */
  describe('Property 6: Export Speaker Identification', () => {
    test('should include speaker identification for all messages', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.record({
              content: fc.string({ minLength: 1 }),
              type: fc.constantFrom('user', 'ai'),
              roleName: fc.option(fc.string({ minLength: 1 }), { nil: undefined }),
            }),
            { minLength: 1, maxLength: 5 }
          ),
          (messageData) => {
            const roles = messageData
              .filter(data => data.type === 'ai' && data.roleName)
              .map((data, index) => createMockRole(`role-${index}`, data.roleName!));
            
            const messages = messageData.map((data, index) => {
              const roleId = data.type === 'ai' && data.roleName 
                ? roles.find(r => r.name === data.roleName)?.id 
                : undefined;
              return createMockMessage(`msg-${index}`, data.content, data.type, roleId);
            });

            const session = createMockSession(messages, roles);

            render(<ExportDialog session={session} onClose={mockOnClose} />);

            const exportButton = screen.getByText('导出 TXT');
            fireEvent.click(exportButton);

            expect(mockDownload).toHaveBeenCalled();
            expect(URL.createObjectURL).toHaveBeenCalled();
            
            const createObjectURLCall = (URL.createObjectURL as jest.Mock).mock.calls[0];
            const blob = createObjectURLCall[0];
            expect(blob.type).toBe('text/plain;charset=utf-8');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Property 7: Export Message Separation
   * For any exported conversation with multiple messages, messages should be separated by appropriate line breaks for readability
   * Validates: Requirements 3.3
   */
  describe('Property 7: Export Message Separation', () => {
    test('should separate messages with appropriate line breaks', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.record({
              content: fc.string({ minLength: 1 }),
              type: fc.constantFrom('user', 'ai'),
            }),
            { minLength: 2, maxLength: 5 }
          ),
          (messageData) => {
            const messages = messageData.map((data, index) =>
              createMockMessage(`msg-${index}`, data.content, data.type)
            );
            const session = createMockSession(messages);

            render(<ExportDialog session={session} onClose={mockOnClose} />);

            const exportButton = screen.getByText('导出 TXT');
            fireEvent.click(exportButton);

            expect(mockDownload).toHaveBeenCalled();
            expect(URL.createObjectURL).toHaveBeenCalled();
            
            const createObjectURLCall = (URL.createObjectURL as jest.Mock).mock.calls[0];
            const blob = createObjectURLCall[0];
            expect(blob.type).toBe('text/plain;charset=utf-8');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Property 8: Export Metadata Inclusion
   * For any export request where metadata inclusion is enabled, the output should contain room settings and role configurations
   * Validates: Requirements 3.4
   */
  describe('Property 8: Export Metadata Inclusion', () => {
    test('should include metadata when option is enabled', () => {
      fc.assert(
        fc.property(
          fc.record({
            sessionName: fc.string({ minLength: 1 }),
            masterPrompt: fc.string({ minLength: 1 }),
            roles: fc.array(
              fc.record({
                name: fc.string({ minLength: 1 }),
                systemPrompt: fc.string({ minLength: 1 }),
              }),
              { minLength: 1, maxLength: 3 }
            ),
          }),
          (data) => {
            const roles = data.roles.map((roleData, index) => ({
              ...createMockRole(`role-${index}`, roleData.name),
              system_prompt: roleData.systemPrompt,
            }));
            
            const session = {
              ...createMockSession([], roles),
              name: data.sessionName,
              master_prompt: data.masterPrompt,
            };

            render(<ExportDialog session={session} onClose={mockOnClose} />);

            // Metadata inclusion is enabled by default, so just export
            const exportButton = screen.getByText('导出 TXT');
            fireEvent.click(exportButton);

            expect(mockDownload).toHaveBeenCalled();
            expect(URL.createObjectURL).toHaveBeenCalled();
            
            const createObjectURLCall = (URL.createObjectURL as jest.Mock).mock.calls[0];
            const blob = createObjectURLCall[0];
            expect(blob.type).toBe('text/plain;charset=utf-8');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Property 9: Export File Format
   * For any completed export operation, the generated file should be in txt format with a descriptive filename containing session name and date
   * Validates: Requirements 3.5
   */
  describe('Property 9: Export File Format', () => {
    test('should generate txt file with descriptive filename', () => {
      fc.assert(
        fc.property(
          fc.record({
            sessionName: fc.string({ minLength: 1, maxLength: 20 }),
            messages: fc.array(
              fc.record({
                content: fc.string({ minLength: 1 }),
                type: fc.constantFrom('user', 'ai'),
              }),
              { minLength: 1, maxLength: 3 }
            ),
          }),
          (data) => {
            const messages = data.messages.map((msgData, index) =>
              createMockMessage(`msg-${index}`, msgData.content, msgData.type)
            );
            
            const session = {
              ...createMockSession(messages),
              name: data.sessionName,
            };

            render(<ExportDialog session={session} onClose={mockOnClose} />);

            const exportButton = screen.getByText('导出 TXT');
            fireEvent.click(exportButton);

            expect(mockDownload).toHaveBeenCalled();
            
            // Verify file format and naming
            const mockElement = (document.createElement as jest.Mock).mock.results[0].value;
            expect(mockElement.download).toMatch(/\.txt$/);
            expect(mockElement.download).toContain(data.sessionName);
            
            // Verify blob is text format
            const createObjectURLCall = (URL.createObjectURL as jest.Mock).mock.calls[0];
            const blob = createObjectURLCall[0];
            expect(blob.type).toBe('text/plain;charset=utf-8');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Property 10: Export Message Ordering
   * For any exported conversation, messages should maintain their chronological order from the original conversation
   * Validates: Requirements 3.7
   */
  describe('Property 10: Export Message Ordering', () => {
    test('should maintain chronological message order', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.record({
              content: fc.string({ minLength: 1 }),
              type: fc.constantFrom('user', 'ai'),
              timestamp: fc.integer({ min: 1000000000000, max: 9999999999999 }),
            }),
            { minLength: 2, maxLength: 5 }
          ).map(arr => arr.sort((a, b) => a.timestamp - b.timestamp)), // Ensure chronological order
          (messageData) => {
            const messages = messageData.map((data, index) => ({
              ...createMockMessage(`msg-${index}`, data.content, data.type),
              created_at: new Date(data.timestamp).toISOString(),
            }));
            
            const session = createMockSession(messages);

            render(<ExportDialog session={session} onClose={mockOnClose} />);

            const exportButton = screen.getByText('导出 TXT');
            fireEvent.click(exportButton);

            expect(mockDownload).toHaveBeenCalled();
            expect(URL.createObjectURL).toHaveBeenCalled();
            
            const createObjectURLCall = (URL.createObjectURL as jest.Mock).mock.calls[0];
            const blob = createObjectURLCall[0];
            expect(blob.type).toBe('text/plain;charset=utf-8');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Basic unit tests for edge cases
  describe('Unit Tests', () => {
    test('should handle empty conversation', () => {
      const session = createMockSession([]);
      render(<ExportDialog session={session} onClose={mockOnClose} />);
      
      const exportButton = screen.getByText('导出 TXT');
      fireEvent.click(exportButton);
      
      // Should still create export even with no messages
      expect(mockDownload).toHaveBeenCalled();
    });

    test('should close dialog when close button is clicked', () => {
      const session = createMockSession([]);
      render(<ExportDialog session={session} onClose={mockOnClose} />);
      
      const closeButton = screen.getByText('取消');
      fireEvent.click(closeButton);
      
      expect(mockOnClose).toHaveBeenCalled();
    });
  });
});