import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import rehypeRaw from 'rehype-raw';
import { PlainTextMessage } from './PlainTextMessage';

interface MarkdownMessageProps {
    content: string;
}

export const MarkdownMessage: React.FC<MarkdownMessageProps> = ({ content }) => {
    // Handle empty or invalid content
    if (!content || typeof content !== 'string') {
        console.warn('[MarkdownMessage] Invalid content:', { content, type: typeof content });
        return <PlainTextMessage content={content || ''} />;
    }

    // Handle empty string
    if (content.trim() === '') {
        console.warn('[MarkdownMessage] Empty content string');
        return <PlainTextMessage content={content} />;
    }

    // Try to render markdown, fallback to plain text on any error
    try {

        const rendered = (
            <div 
                className="markdown-content" 
                style={{
                    padding: '10px 14px',
                    userSelect: 'text',
                    WebkitUserSelect: 'text',
                    MozUserSelect: 'text',
                    msUserSelect: 'text',
                    cursor: 'text',
                    minHeight: '20px', // Ensure minimum height for streaming content
                    minWidth: '1px', // Ensure minimum width to prevent collapse
                    // 修复行高不一致问题
                    lineHeight: '1.6',
                    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
                    fontSize: '14px',
                    // 确保文本渲染一致性
                    textRendering: 'optimizeLegibility',
                    WebkitFontSmoothing: 'antialiased',
                    MozOsxFontSmoothing: 'grayscale'
                }}
            >
                <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkBreaks]}
                rehypePlugins={[rehypeRaw]}
                // remarkBreaks converts single line breaks to <br> tags
                // This ensures AI output with line breaks is properly formatted
                // For streaming content, ReactMarkdown will re-render as content grows
                components={{
                    // Enhanced components with text selection support
                    p: ({ node, ...props }) => (
                        <p style={{ 
                            margin: '0.5em 0', 
                            lineHeight: '1.6',
                            userSelect: 'text',
                            cursor: 'text',
                            whiteSpace: 'pre-wrap', // Preserve line breaks within paragraphs
                            // 确保段落高度一致
                            minHeight: '1.6em'
                        }} {...props} />
                    ),
                    h1: ({ node, ...props }) => (
                        <h1 style={{ 
                            fontSize: '1.5em', 
                            fontWeight: 'bold', 
                            margin: '0.8em 0 0.4em', 
                            borderBottom: '1px solid #eee', 
                            paddingBottom: '0.3em',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.4'
                        }} {...props} />
                    ),
                    h2: ({ node, ...props }) => (
                        <h2 style={{ 
                            fontSize: '1.3em', 
                            fontWeight: 'bold', 
                            margin: '0.7em 0 0.3em',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.4'
                        }} {...props} />
                    ),
                    h3: ({ node, ...props }) => (
                        <h3 style={{ 
                            fontSize: '1.1em', 
                            fontWeight: 'bold', 
                            margin: '0.6em 0 0.2em',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.4'
                        }} {...props} />
                    ),
                    h4: ({ node, ...props }) => (
                        <h4 style={{ 
                            fontSize: '1.05em', 
                            fontWeight: 'bold', 
                            margin: '0.5em 0 0.2em',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.4'
                        }} {...props} />
                    ),
                    h5: ({ node, ...props }) => (
                        <h5 style={{ 
                            fontSize: '1em', 
                            fontWeight: 'bold', 
                            margin: '0.4em 0 0.2em',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.4'
                        }} {...props} />
                    ),
                    h6: ({ node, ...props }) => (
                        <h6 style={{ 
                            fontSize: '0.95em', 
                            fontWeight: 'bold', 
                            margin: '0.4em 0 0.2em',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.4'
                        }} {...props} />
                    ),
                    ul: ({ node, ...props }) => (
                        <ul style={{ 
                            margin: '0.5em 0', 
                            paddingLeft: '1.5em',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.6'
                        }} {...props} />
                    ),
                    ol: ({ node, ...props }) => (
                        <ol style={{ 
                            margin: '0.5em 0', 
                            paddingLeft: '1.5em',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.6'
                        }} {...props} />
                    ),
                    li: ({ node, ...props }) => (
                        <li style={{ 
                            margin: '0.2em 0',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.6'
                        }} {...props} />
                    ),
                    code: ({ node, inline, ...props }: any) => 
                        inline ? (
                            <code style={{
                                background: 'rgba(0,0,0,0.05)',
                                padding: '2px 6px',
                                borderRadius: '3px',
                                fontSize: '0.9em',
                                fontFamily: 'SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace',
                                userSelect: 'text',
                                cursor: 'text',
                                lineHeight: '1.4'
                            }} {...props} />
                        ) : (
                            <code style={{
                                display: 'block',
                                background: 'rgba(0,0,0,0.05)',
                                padding: '10px',
                                borderRadius: '6px',
                                fontSize: '0.9em',
                                fontFamily: 'SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace',
                                overflowX: 'auto',
                                margin: '0.5em 0',
                                userSelect: 'text',
                                cursor: 'text',
                                lineHeight: '1.4'
                            }} {...props} />
                        ),
                    pre: ({ node, ...props }) => (
                        <pre style={{ 
                            margin: '0.5em 0',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.4'
                        }} {...props} />
                    ),
                    blockquote: ({ node, ...props }) => (
                        <blockquote style={{
                            borderLeft: '4px solid #ddd',
                            paddingLeft: '1em',
                            margin: '0.5em 0',
                            color: '#666',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.6'
                        }} {...props} />
                    ),
                    a: ({ node, ...props }) => (
                        <a style={{ 
                            color: 'var(--accent-color)', 
                            textDecoration: 'underline',
                            userSelect: 'text',
                            cursor: 'pointer' // Links should have pointer cursor
                        }} target="_blank" rel="noopener noreferrer" {...props} />
                    ),
                    table: ({ node, ...props }) => (
                        <table style={{
                            borderCollapse: 'collapse',
                            width: '100%',
                            margin: '0.5em 0',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.4'
                        }} {...props} />
                    ),
                    th: ({ node, ...props }) => (
                        <th style={{
                            border: '1px solid #ddd',
                            padding: '8px',
                            background: 'rgba(0,0,0,0.03)',
                            fontWeight: 'bold',
                            textAlign: 'left',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.4'
                        }} {...props} />
                    ),
                    td: ({ node, ...props }) => (
                        <td style={{
                            border: '1px solid #ddd',
                            padding: '8px',
                            userSelect: 'text',
                            cursor: 'text',
                            lineHeight: '1.4'
                        }} {...props} />
                    ),
                    hr: ({ node, ...props }) => (
                        <hr style={{
                            border: 'none',
                            borderTop: '1px solid #eee',
                            margin: '1em 0',
                            userSelect: 'none' // HR elements shouldn't be selectable
                        }} {...props} />
                    ),
                    // Additional elements for better markdown support
                    strong: ({ node, ...props }) => (
                        <strong style={{
                            userSelect: 'text',
                            cursor: 'text'
                        }} {...props} />
                    ),
                    em: ({ node, ...props }) => (
                        <em style={{
                            userSelect: 'text',
                            cursor: 'text'
                        }} {...props} />
                    ),
                    del: ({ node, ...props }) => (
                        <del style={{
                            userSelect: 'text',
                            cursor: 'text'
                        }} {...props} />
                    ),
                    span: ({ node, ...props }) => (
                        <span style={{
                            userSelect: 'text',
                            cursor: 'text'
                        }} {...props} />
                    )
                }}
            >
                {content}
            </ReactMarkdown>
            </div>
        );

        return rendered;
    } catch (error) {
        // Fallback to plain text rendering on error
        console.error('[MarkdownMessage] Rendering error, falling back to plain text:', error);
        return <PlainTextMessage content={content} />;
    }
};