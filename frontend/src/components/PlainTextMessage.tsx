import React from 'react';

interface PlainTextMessageProps {
    content: string;
}

export const PlainTextMessage: React.FC<PlainTextMessageProps> = ({ content }) => {
    // Ensure content is always displayed, even if empty
    const displayContent = content || '';
    
    return (
        <div 
            className="plain-text-content" 
            style={{
                padding: '10px 14px',
                userSelect: 'text',
                WebkitUserSelect: 'text',
                MozUserSelect: 'text',
                msUserSelect: 'text',
                cursor: 'text',
                whiteSpace: 'pre-wrap', // Preserves line breaks and spaces
                lineHeight: '1.6',
                wordWrap: 'break-word', // Handles long words gracefully
                fontFamily: 'inherit',
                minHeight: '20px' // Ensure minimum height
            }}
        >
            {displayContent || '\u00A0'} {/* Use non-breaking space if empty to maintain height */}
        </div>
    );
};