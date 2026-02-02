import React, { useState } from 'react';

interface TooltipProps {
    content: string;
    children: React.ReactNode;
    position?: 'top' | 'bottom' | 'left' | 'right';
}

export const Tooltip: React.FC<TooltipProps> = ({ content, children, position = 'top' }) => {
    const [isVisible, setIsVisible] = useState(false);

    return (
        <div
            style={{ position: 'relative', display: 'inline-flex' }}
            onMouseEnter={() => setIsVisible(true)}
            onMouseLeave={() => setIsVisible(false)}
        >
            {children}
            {isVisible && (
                <div style={{
                    position: 'absolute',
                    zIndex: 1000,
                    padding: '6px 10px',
                    fontSize: '12px',
                    borderRadius: '4px',
                    background: '#333',
                    color: 'white',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                    ...getPositionStyle(position),
                    boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
                }}>
                    {content}
                    <div style={{
                        position: 'absolute',
                        width: 0, height: 0,
                        border: '5px solid transparent',
                        ...getArrowStyle(position)
                    }} />
                </div>
            )}
        </div>
    );
};

const getPositionStyle = (pos: string): React.CSSProperties => {
    switch (pos) {
        case 'top': return { bottom: '100%', left: '50%', transform: 'translateX(-50%) marginBottom: 8px' };
        case 'bottom': return { top: '100%', left: '50%', transform: 'translateX(-50%) marginTop: 8px' };
        case 'left': return { right: '100%', top: '50%', transform: 'translateY(-50%) marginRight: 8px' };
        case 'right': return { left: '100%', top: '50%', transform: 'translateY(-50%) marginLeft: 8px' };
        default: return {};
    }
};

const getArrowStyle = (pos: string): React.CSSProperties => {
    switch (pos) {
        case 'top': return { top: '100%', left: '50%', transform: 'translateX(-50%)', borderTopColor: '#333' };
        case 'bottom': return { bottom: '100%', left: '50%', transform: 'translateX(-50%)', borderBottomColor: '#333' };
        case 'left': return { left: '100%', top: '50%', transform: 'translateY(-50%)', borderLeftColor: '#333' };
        case 'right': return { right: '100%', top: '50%', transform: 'translateY(-50%)', borderRightColor: '#333' };
        default: return {};
    }
};
