import { detectMarkdownContent } from '../markdownDetection';
import * as fc from 'fast-check';

describe('markdownDetection', () => {
  describe('Property Tests', () => {
    /**
     * Feature: chat-enhancement, Property 1: Markdown Content Rendering
     * For any markdown formatted content containing headers, lists, code blocks, or emphasis,
     * the MarkdownMessage component should render it with proper HTML elements and styling
     * Validates: Requirements 1.1
     */
    test('should detect markdown content with headers', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 6 }),
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('\n')),
          (level, text) => {
            const headerMarkdown = '#'.repeat(level) + ' ' + text;
            expect(detectMarkdownContent(headerMarkdown)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should detect markdown content with bold text', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('*')),
          (text) => {
            const boldMarkdown = `**${text}**`;
            expect(detectMarkdownContent(boldMarkdown)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should detect markdown content with italic text', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('*')),
          (text) => {
            const italicMarkdown = `*${text}*`;
            expect(detectMarkdownContent(italicMarkdown)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should detect markdown content with code blocks', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => !s.includes('`')),
          (code) => {
            const codeBlockMarkdown = `\`\`\`\n${code}\n\`\`\``;
            expect(detectMarkdownContent(codeBlockMarkdown)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should detect markdown content with inline code', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('`')),
          (code) => {
            const inlineCodeMarkdown = `\`${code}\``;
            expect(detectMarkdownContent(inlineCodeMarkdown)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should detect markdown content with unordered lists', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('-', '*', '+'),
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('\n')),
          (marker, text) => {
            const listMarkdown = `${marker} ${text}`;
            expect(detectMarkdownContent(listMarkdown)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should detect markdown content with ordered lists', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 99 }),
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('\n')),
          (number, text) => {
            const listMarkdown = `${number}. ${text}`;
            expect(detectMarkdownContent(listMarkdown)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should detect markdown content with links', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 30 }).filter(s => !s.includes('[') && !s.includes(']')),
          fc.webUrl(),
          (linkText, url) => {
            const linkMarkdown = `[${linkText}](${url})`;
            expect(detectMarkdownContent(linkMarkdown)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should detect markdown content with blockquotes', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('\n')),
          (text) => {
            const blockquoteMarkdown = `> ${text}`;
            expect(detectMarkdownContent(blockquoteMarkdown)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should detect markdown content with multiple line breaks', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 30 }),
          fc.string({ minLength: 1, maxLength: 30 }),
          (text1, text2) => {
            const paragraphMarkdown = `${text1}\n\n${text2}`;
            expect(detectMarkdownContent(paragraphMarkdown)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('should not detect markdown in plain text', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 100 })
            .filter(s => 
              !s.includes('#') && 
              !s.includes('*') && 
              !s.includes('`') && 
              !s.includes('[') && 
              !s.includes(']') && 
              !s.includes('(') && 
              !s.includes(')') && 
              !s.includes('>') && 
              !s.includes('|') && 
              !s.includes('-') && 
              !s.includes('+') && 
              !s.includes('~') &&
              !/^\s*\d+\.\s+/.test(s) &&
              !s.includes('\n\n')
            ),
          (plainText) => {
            expect(detectMarkdownContent(plainText)).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Unit Tests', () => {
    test('should return false for empty or invalid input', () => {
      expect(detectMarkdownContent('')).toBe(false);
      expect(detectMarkdownContent(null as any)).toBe(false);
      expect(detectMarkdownContent(undefined as any)).toBe(false);
      expect(detectMarkdownContent(123 as any)).toBe(false);
    });

    test('should detect specific markdown patterns', () => {
      // Headers
      expect(detectMarkdownContent('# Header 1')).toBe(true);
      expect(detectMarkdownContent('## Header 2')).toBe(true);
      expect(detectMarkdownContent('### Header 3')).toBe(true);
      
      // Emphasis
      expect(detectMarkdownContent('**bold text**')).toBe(true);
      expect(detectMarkdownContent('*italic text*')).toBe(true);
      expect(detectMarkdownContent('~~strikethrough~~')).toBe(true);
      
      // Code
      expect(detectMarkdownContent('`inline code`')).toBe(true);
      expect(detectMarkdownContent('```\ncode block\n```')).toBe(true);
      
      // Lists
      expect(detectMarkdownContent('- list item')).toBe(true);
      expect(detectMarkdownContent('* list item')).toBe(true);
      expect(detectMarkdownContent('+ list item')).toBe(true);
      expect(detectMarkdownContent('1. numbered item')).toBe(true);
      
      // Links and other elements
      expect(detectMarkdownContent('[link text](http://example.com)')).toBe(true);
      expect(detectMarkdownContent('> blockquote')).toBe(true);
      expect(detectMarkdownContent('| table | cell |')).toBe(true);
      expect(detectMarkdownContent('---')).toBe(true);
      expect(detectMarkdownContent('paragraph 1\n\nparagraph 2')).toBe(true);
    });

    test('should not detect markdown in plain text', () => {
      expect(detectMarkdownContent('This is just plain text')).toBe(false);
      expect(detectMarkdownContent('No special formatting here')).toBe(false);
      expect(detectMarkdownContent('Just a simple sentence.')).toBe(false);
    });
  });
});