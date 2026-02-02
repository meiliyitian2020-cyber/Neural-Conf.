import React, { useMemo } from 'react';
import { Session } from '../types';

interface LoopProgressProps {
    session: Session;
}

export const LoopProgress: React.FC<LoopProgressProps> = ({ session }) => {
    const currentLoop = useMemo(() => {
        if (!session || session.max_loops <= 1) return 1;
        
        // Find the anchor message
        const anchor = session.messages.find(m => m.is_anchor);
        if (!anchor) {
            return 1;
        }
        
        // Count AI messages after the anchor
        const aiMessagesAfterAnchor = session.messages.filter(
            m => m.type === 'ai' && new Date(m.created_at) >= new Date(anchor.created_at)
        );
        
        // Count non-summarizer roles
        const nonSummarizerRoles = session.roles.filter(r => !r.is_summarizer);
        
        if (nonSummarizerRoles.length === 0) {
            return 1;
        }
        
        // Calculate current loop: (AI messages count / non-summarizer roles count) + 1
        const loop = Math.floor(aiMessagesAfterAnchor.length / nonSummarizerRoles.length) + 1;
        
        // Cap at max_loops
        return Math.min(loop, session.max_loops);
    }, [session.messages, session.roles, session.max_loops]);
    
    // Don't render if max_loops <= 1
    if (session.max_loops <= 1) {
        return null;
    }
    
    return (
        <div style={{
            fontSize: '12px',
            color: 'var(--text-secondary)',
            padding: '4px 8px',
            background: 'var(--bg-tertiary)',
            borderRadius: '4px',
            fontWeight: 600
        }}>
            Loop: {currentLoop}/{session.max_loops}
        </div>
    );
};