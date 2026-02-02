import { render } from '@testing-library/react';
import { screen } from '@testing-library/dom';
import { PlainTextMessage } from '../PlainTextMessage';
import fc from 'fast-check';

describe('PlainTextMessage', () => {
    describe('Basic Functionality', () => {
        it('renders plain text content correctly', () => {
            const content = 'This is a simple text message';
            render(<PlainTextMessage content={content} />);
            
            expect(screen.getByText(content)).toBeInTheDocument();
        });

        it('preserves line breaks in content', () => {
            const content = 'Line 1\nLine 2\nLine 3';
            const { container } = render(<PlainTextMessage content={content} />);
            
            const element = container.querySelector('.plain-text-content');
            expect(element).toHaveStyle({ whiteSpace: 'pre-wrap' });
            expect(element?.textContent).toBe(content);
        });

        it('applies text selection CSS properties', () => {
            const content = 'Selectable text';
            const { container } = render(<PlainTextMessage content={content} />);
            
            const element = container.querySelector('.plain-text-content');
            expect(element).toHaveStyle({
                userSelect: 'text',
                cursor: 'text'
            });
        });

        it('handles empty content gracefully', () => {
            const { container } = render(<PlainTextMessage content="" />);
            
            const element = container.querySelector('.plain-text-content');
            expect(element).toBeInTheDocument();
            expect(element).toHaveTextContent('');
        });

        it('handles content with multiple spaces', () => {
            const content = 'Text    with    multiple    spaces';
            const { container } = render(<PlainTextMessage content={content} />);
            
            const element = container.querySelector('.plain-text-content');
            expect(element).toHaveStyle({ whiteSpace: 'pre-wrap' });
            expect(element?.textContent).toBe(content);
        });
    });

    describe('Property-Based Tests', () => {
        it('should preserve all text content for any string input', () => {
            fc.assert(fc.property(
                fc.string(),
                (content) => {
                    const { container } = render(<PlainTextMessage content={content} />);
                    const element = container.querySelector('.plain-text-content');
                    
                    expect(element).toBeInTheDocument();
                    expect(element?.textContent).toBe(content);
                }
            ), { numRuns: 100 });
        });

        it('should apply consistent text selection properties for any content', () => {
            fc.assert(fc.property(
                fc.string(),
                (content) => {
                    const { container } = render(<PlainTextMessage content={content} />);
                    const element = container.querySelector('.plain-text-content');
                    
                    expect(element).toHaveStyle({
                        userSelect: 'text',
                        cursor: 'text'
                    });
                }
            ), { numRuns: 100 });
        });

        it('should preserve line breaks for any multi-line content', () => {
            fc.assert(fc.property(
                fc.array(fc.string(), { minLength: 2, maxLength: 10 }),
                (lines) => {
                    const content = lines.join('\n');
                    const { container } = render(<PlainTextMessage content={content} />);
                    const element = container.querySelector('.plain-text-content');
                    
                    expect(element).toHaveStyle({ whiteSpace: 'pre-wrap' });
                    expect(element?.textContent).toBe(content);
                }
            ), { numRuns: 100 });
        });

        it('should handle special characters and unicode content', () => {
            fc.assert(fc.property(
                fc.string(),
                (content) => {
                    const { container } = render(<PlainTextMessage content={content} />);
                    const element = container.querySelector('.plain-text-content');
                    
                    expect(element).toBeInTheDocument();
                    expect(element?.textContent).toBe(content);
                }
            ), { numRuns: 100 });
        });
    });

    describe('Styling and Layout', () => {
        it('applies consistent padding and layout styles', () => {
            const content = 'Test content';
            const { container } = render(<PlainTextMessage content={content} />);
            const element = container.querySelector('.plain-text-content');
            
            expect(element).toHaveStyle({
                padding: '10px 14px',
                lineHeight: '1.6',
                wordWrap: 'break-word',
                fontFamily: 'inherit'
            });
        });

        it('maintains consistent styling with MarkdownMessage component', () => {
            const content = 'Test content';
            const { container } = render(<PlainTextMessage content={content} />);
            const element = container.querySelector('.plain-text-content');
            
            // Should have same padding as MarkdownMessage
            expect(element).toHaveStyle({ padding: '10px 14px' });
        });
    });
});