import React, { useState } from 'react';
import type { Message, Role } from '../types';
import { MarkdownMessage } from './MarkdownMessage';
import { PlainTextMessage } from './PlainTextMessage';
import { detectMarkdownContent } from '../utils/markdownDetection';
import { Copy, Check, RotateCcw } from 'lucide-react';
import { deleteMessage, updateSession } from '../lib/api';
import { useStore } from '../store/useStore';

interface MessageBubbleProps {
    message: Message;
    role?: Role;
    isStreaming?: boolean;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
    message,
    role,
    isStreaming = false
}) => {
    const [copied, setCopied] = useState(false);
    const [showActions, setShowActions] = useState(false);
    const { refreshCurrentSession } = useStore();
    
    // For AI messages, always use Markdown rendering to handle formatting and line breaks
    // For user messages, detect markdown patterns
    const shouldUseMarkdown = message.type === 'ai' 
        ? detectMarkdownContent(message.content)  // Changed: also detect markdown for AI messages
        : detectMarkdownContent(message.content);
    
    // Suppress unused parameter warnings for now - these will be used in future enhancements
    void role;
    void isStreaming;
    
    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(message.content || '');
            setCopied(true);
            setTimeout(() => setCopied(false), 2000); // Reset after 2 seconds
        } catch (error) {
            console.error('Failed to copy message:', error);
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = message.content || '';
            textArea.style.position = 'fixed';
            textArea.style.opacity = '0';
            document.body.appendChild(textArea);
            textArea.select();
            try {
                document.execCommand('copy');
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            } catch (err) {
                console.error('Fallback copy failed:', err);
            }
            document.body.removeChild(textArea);
        }
    };

    const handleRegenerate = async () => {
        if (!message.role_id || !message.session_id) return;
        
        try {
            // Delete the current message
            await deleteMessage(message.id);
            
            // Set session status to active to trigger regeneration
            await updateSession(message.session_id, { status: 'active' });
            
            // Refresh session data
            await refreshCurrentSession();
        } catch (error) {
            console.error('Failed to regenerate message:', error);
        }
    };
    
    return (
        <div 
            style={{ position: 'relative' }}
            onMouseEnter={() => setShowActions(true)}
            onMouseLeave={() => setShowActions(false)}
        >
            <div 
                className="message-bubble" 
                style={{ 
                    userSelect: 'text',
                    WebkitUserSelect: 'text',
                    MozUserSelect: 'text',
                    msUserSelect: 'text',
                    position: 'relative'
                }}
            >
                {/* 移除重复的锚点标记，由 ChatArea 统一处理 */}
                
                {shouldUseMarkdown ? (
                    <MarkdownMessage content={message.content} />
                ) : (
                    <PlainTextMessage content={message.content} />
                )}
            </div>

            {/* AI Message Action Buttons */}
            {message.type === 'ai' && showActions && (
                <div style={{
                    position: 'absolute',
                    bottom: '8px',
                    right: '8px',
                    display: 'flex',
                    gap: '4px',
                    background: 'white',
                    borderRadius: '6px',
                    padding: '4px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                    zIndex: 20
                }}>
                    <button
                        onClick={handleCopy}
                        title={copied ? '已复制' : '复制'}
                        style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            border: 'none',
                            background: copied ? '#34c759' : 'transparent',
                            color: copied ? 'white' : 'var(--text-secondary)',
                            cursor: 'pointer',
                            fontSize: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            transition: 'all 0.2s'
                        }}
                    >
                        {copied ? <Check size={12} /> : <Copy size={12} />}
                        {copied ? '已复制' : '复制'}
                    </button>
                    <button
                        onClick={handleRegenerate}
                        title="重新生成"
                        style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            border: 'none',
                            background: 'transparent',
                            color: 'var(--text-secondary)',
                            cursor: 'pointer',
                            fontSize: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--bg-tertiary)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                        }}
                    >
                        <RotateCcw size={12} />
                        重试
                    </button>
                </div>
            )}

            {/* Copy Button for all messages (keeping existing functionality) */}
            <button
                onClick={handleCopy}
                style={{
                    marginTop: '8px',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-secondary)',
                    color: copied ? 'var(--accent-color)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '12px',
                    transition: 'all 0.2s',
                    opacity: 0.7
                }}
                onMouseEnter={(e) => {
                    e.currentTarget.style.opacity = '1';
                    e.currentTarget.style.background = 'var(--bg-tertiary)';
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.opacity = '0.7';
                    e.currentTarget.style.background = 'var(--bg-secondary)';
                }}
                title={copied ? '已复制' : '复制消息'}
            >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? '已复制' : '复制'}</span>
            </button>
        </div>
    );
};