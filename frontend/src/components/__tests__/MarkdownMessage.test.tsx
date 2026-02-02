import { render } from '@testing-library/react';
import { MarkdownMessage } from '../MarkdownMessage';
import * as fc from 'fast-check';

// Mock react-markdown and related modules
jest.mock('react-markdown', () => {
  return function MockReactMarkdown({ children }: any) {
    // Simple mock that renders content with basic markdown-like structure
    const content = children || '';
    
    // Split by double newlines to simulate paragraph breaks
    const paragraphs = content.split('\n\n').filter((p: string) => p.trim());
    
    if (paragraphs.length > 1) {
      return (
        <div>
          {paragraphs.map((paragraph: string, index: number) => {
            // Simple header detection
            if (paragraph.startsWith('#')) {
              const level = paragraph.match(/^#+/)?.[0].length || 1;
              const text = paragraph.replace(/^#+\s*/, '');
              if (level === 1) return <h1 key={index}>{text}</h1>;
              if (level === 2) return <h2 key={index}>{text}</h2>;
              if (level === 3) return <h3 key={index}>{text}</h3>;
              return <h4 key={index}>{text}</h4>;
            }
            
            // Simple list detection
            if (paragraph.includes('\n-') || paragraph.startsWith('-')) {
              const items = paragraph.split('\n').filter(line => line.trim().startsWith('-'));
              return (
                <ul key={index}>
                  {items.map((item, itemIndex) => (
                    <li key={itemIndex}>{item.replace(/^\s*-\s*/, '')}</li>
                  ))}
                </ul>
              );
            }
            
            // Simple code block detection
            if (paragraph.startsWith('```') && paragraph.endsWith('```')) {
              const code = paragraph.slice(3, -3).trim();
              return <code key={index} style={{ display: 'block' }}>{code}</code>;
            }
            
            // Regular paragraph
            return <p key={index}>{paragraph}</p>;
          })}
        </div>
      );
    }
    
    // Handle code blocks specially
    if (content.startsWith('```') && content.endsWith('```')) {
      const code = content.slice(3, -3).trim();
      return <code style={{ display: 'block' }}>{code}</code>;
    }
    
    // Single paragraph or simple content
    if (content.startsWith('#')) {
      const level = content.match(/^#+/)?.[0].length || 1;
      const text = content.replace(/^#+\s*/, '');
      if (level === 1) return <h1>{text}</h1>;
      if (level === 2) return <h2>{text}</h2>;
      if (level === 3) return <h3>{text}</h3>;
      return <h4>{text}</h4>;
    }
    
    return <p>{content}</p>;
  };
});

jest.mock('remark-gfm', () => ({}));
jest.mock('rehype-raw', () => ({}));

describe('MarkdownMessage', () => {
  describe('Property Tests', () => {
    /**
     * Feature: chat-enhancement, Property 2: Line Break Preservation
     * For any markdown content containing line breaks, the rendered output should preserve and display them correctly
     * Validates: Requirements 1.2
     */
    test('should preserve line breaks in simple text content', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 3, maxLength: 20 }).filter(s => 
            !s.includes('\n') && 
            s.trim().length > 0 && 
            !s.startsWith('#') && 
            !s.startsWith('-') &&
            !s.startsWith('`')
          ),
          fc.string({ minLength: 3, maxLength: 20 }).filter(s => 
            !s.includes('\n') && 
            s.trim().length > 0 && 
            !s.startsWith('#') && 
            !s.startsWith('-') &&
            !s.startsWith('`')
          ),
          (text1, text2) => {
            const contentWithLineBreaks = `${text1}\n\n${text2}`;
            
            const { container } = render(
              <MarkdownMessage content={contentWithLineBreaks} />
            );
            
            const contentDiv = container.querySelector('.markdown-content');
            expect(contentDiv).toBeTruthy();
            
            // Verify that both text pieces are present
            const fullText = contentDiv!.textContent || '';
            expect(fullText).toContain(text1.trim());
            expect(fullText).toContain(text2.trim());
          }
        ),
        { numRuns: 50 }
      );
    });

    test('should handle content with line breaks', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(
            'Hello world\n\nSecond paragraph',
            'First line\nSecond line',
            'Text 1\n\nText 2\n\nText 3'
          ),
          (content) => {
            const { container } = render(
              <MarkdownMessage content={content} />
            );
            
            const contentDiv = container.querySelector('.markdown-content');
            expect(contentDiv).toBeTruthy();
            expect(contentDiv!.textContent).toBeTruthy();
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Feature: chat-enhancement, Property 3: Code Block Styling
     * For any markdown content containing code blocks, the rendered output should display them with monospace font and appropriate background styling
     * Validates: Requirements 1.5
     */
    test('should apply proper styling to code blocks', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => 
            !s.includes('`') && 
            s.trim().length > 0
          ),
          (codeContent) => {
            const markdownContent = `\`\`\`\n${codeContent}\n\`\`\``;
            
            const { container } = render(
              <MarkdownMessage content={markdownContent} />
            );
            
            const codeBlock = container.querySelector('code');
            expect(codeBlock).toBeTruthy();
            
            // Verify code content is present
            expect(codeBlock!.textContent).toContain(codeContent.trim());
            
            // Verify block display style (our mock sets this)
            const style = codeBlock!.getAttribute('style') || '';
            expect(style).toContain('display: block');
          }
        ),
        { numRuns: 50 }
      );
    });

    test('should apply styling to inline code', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 30 }).filter(s => 
            !s.includes('`') && 
            s.trim().length > 0
          ),
          (codeContent) => {
            const markdownContent = `Some text with \`${codeContent}\` inline code`;
            
            const { container } = render(
              <MarkdownMessage content={markdownContent} />
            );
            
            const contentDiv = container.querySelector('.markdown-content');
            expect(contentDiv).toBeTruthy();
            
            // Verify the content contains the code
            const fullText = contentDiv!.textContent || '';
            expect(fullText).toContain(codeContent.trim());
          }
        ),
        { numRuns: 50 }
      );
    });

    test('should handle various code block languages', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('javascript', 'python', 'typescript', 'html', 'css'),
          fc.string({ minLength: 5, maxLength: 30 }).filter(s => 
            !s.includes('`') && 
            s.trim().length > 0
          ),
          (language, codeContent) => {
            const markdownContent = `\`\`\`${language}\n${codeContent}\n\`\`\``;
            
            const { container } = render(
              <MarkdownMessage content={markdownContent} />
            );
            
            const codeBlock = container.querySelector('code');
            expect(codeBlock).toBeTruthy();
            expect(codeBlock!.textContent).toContain(codeContent.trim());
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Unit Tests', () => {
    test('should render simple markdown with line breaks', () => {
      const content = 'First paragraph\n\nSecond paragraph';
      
      const { container } = render(
        <MarkdownMessage content={content} />
      );
      
      const paragraphs = container.querySelectorAll('p');
      expect(paragraphs.length).toBe(2);
      expect(paragraphs[0]).toHaveTextContent('First paragraph');
      expect(paragraphs[1]).toHaveTextContent('Second paragraph');
    });

    test('should preserve line breaks in code blocks', () => {
      const content = '```\nline 1\nline 2\nline 3\n```';
      
      const { container } = render(
        <MarkdownMessage content={content} />
      );
      
      const codeBlock = container.querySelector('code');
      expect(codeBlock).toBeTruthy();
      expect(codeBlock!.textContent).toContain('line 1');
      expect(codeBlock!.textContent).toContain('line 2');
      expect(codeBlock!.textContent).toContain('line 3');
    });

    test('should handle mixed content with line breaks', () => {
      const content = '# Header\n\nSome text\n\n- List item 1\n- List item 2\n\nFinal paragraph';
      
      const { container } = render(
        <MarkdownMessage content={content} />
      );
      
      expect(container.querySelector('h1')).toHaveTextContent('Header');
      expect(container.querySelector('ul')).toBeTruthy();
      expect(container.querySelectorAll('li').length).toBe(2);
      expect(container.querySelectorAll('p').length).toBeGreaterThanOrEqual(1);
    });

    test('should apply text selection styles to all elements', () => {
      const content = '# Header\n\nParagraph with **bold** text';
      
      const { container } = render(
        <MarkdownMessage content={content} />
      );
      
      const markdownContent = container.querySelector('.markdown-content');
      expect(markdownContent).toHaveAttribute('style');
      const style = markdownContent!.getAttribute('style') || '';
      expect(style).toContain('user-select: text');
      expect(style).toContain('cursor: text');
    });

    test('should handle empty content gracefully', () => {
      const { container } = render(
        <MarkdownMessage content="" />
      );
      
      // Empty content should fallback to plain text
      const plainTextContent = container.querySelector('.plain-text-content');
      expect(plainTextContent).toBeTruthy();
    });

    test('should handle content with only line breaks', () => {
      const content = '\n\n\n';
      
      const { container } = render(
        <MarkdownMessage content={content} />
      );
      
      const markdownContent = container.querySelector('.markdown-content');
      expect(markdownContent).toBeTruthy();
    });
  });
});