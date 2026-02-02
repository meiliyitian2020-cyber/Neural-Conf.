import { useState, useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';
import { createMessage, clearMessages } from '../lib/api';
import { Send, Play, Square, Bot, AlertCircle, Trash2, Download } from 'lucide-react';
import clsx from 'clsx';
import { updateSession } from '../lib/api';
import { Modal } from './ui/Modal';
import { ExportDialog } from './ExportDialog';
import { MessageBubble } from './MessageBubble';
import { LoopProgress } from './LoopProgress';

export const ChatArea: React.FC = () => {
    const { currentSession, refreshCurrentSession, isGenerating, streamingContent, streamingRoleName } = useStore();
    const [input, setInput] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);

    // Track previous message count to only scroll when new messages are added
    const prevMessageCountRef = useRef(0);
    
    // Track user scrolling state with more precise detection
    const [isUserScrolling, setIsUserScrolling] = useState(false);
    const scrollTimeoutRef = useRef<number | null>(null);
    
    // 改进的滚动检测逻辑
    const handleScroll = () => {
        if (!messagesContainerRef.current) return;
        
        const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
        const isAtBottom = scrollHeight - scrollTop - clientHeight < 100; // 增加容差到 100px
        
        // 如果用户向上滚动，立即设置为用户滚动状态
        if (!isAtBottom) {
            setIsUserScrolling(true);
            
            // 清除之前的定时器
            if (scrollTimeoutRef.current) {
                clearTimeout(scrollTimeoutRef.current);
            }
            
            // 设置定时器，如果用户停止滚动 3 秒后重新启用自动滚动
            scrollTimeoutRef.current = setTimeout(() => {
                const { scrollTop: newScrollTop, scrollHeight: newScrollHeight, clientHeight: newClientHeight } = messagesContainerRef.current!;
                const stillAtBottom = newScrollHeight - newScrollTop - newClientHeight < 100;
                if (stillAtBottom) {
                    setIsUserScrolling(false);
                }
            }, 3000);
        } else {
            // 用户滚动到底部，立即启用自动滚动
            setIsUserScrolling(false);
            if (scrollTimeoutRef.current) {
                clearTimeout(scrollTimeoutRef.current);
                scrollTimeoutRef.current = null;
            }
        }
    };
    
    // 清理定时器
    useEffect(() => {
        return () => {
            if (scrollTimeoutRef.current) {
                clearTimeout(scrollTimeoutRef.current);
            }
        };
    }, []);
    
    useEffect(() => {
        const currentCount = currentSession?.messages?.length || 0;
        const prevCount = prevMessageCountRef.current;
        
        // Only scroll if a new message was added (not removed or updated) AND user is not scrolling
        if (currentCount > prevCount && !isUserScrolling) {
            // Use setTimeout to ensure DOM is updated
            setTimeout(() => {
                if (messagesEndRef.current && !isUserScrolling) {
                    messagesEndRef.current.scrollIntoView({ 
                        behavior: 'smooth',
                        block: 'end',
                        inline: 'nearest'
                    });
                }
            }, 100);
        }
        
        prevMessageCountRef.current = currentCount;
    }, [currentSession?.messages?.length, isUserScrolling]);

    // Auto-scroll for streaming content updates with throttling
    const streamingScrollTimeoutRef = useRef<number | null>(null);
    useEffect(() => {
        if (isGenerating && streamingContent && !isUserScrolling) {
            // 节流滚动，避免过于频繁的滚动
            if (streamingScrollTimeoutRef.current) {
                clearTimeout(streamingScrollTimeoutRef.current);
            }
            
            streamingScrollTimeoutRef.current = setTimeout(() => {
                if (messagesEndRef.current && !isUserScrolling) {
                    messagesEndRef.current.scrollIntoView({ 
                        behavior: 'smooth',
                        block: 'end',
                        inline: 'nearest'
                    });
                }
            }, 200); // 增加延迟到 200ms，减少滚动频率
        }
        
        return () => {
            if (streamingScrollTimeoutRef.current) {
                clearTimeout(streamingScrollTimeoutRef.current);
            }
        };
    }, [streamingContent, isGenerating, isUserScrolling]);

    // Demo Guide Logic
    const { demoGuideStep, setDemoGuideStep } = useStore();
    useEffect(() => {
        if (currentSession?.is_demo && demoGuideStep === 1) {
            setDemoGuideStep(2);
        }
        if (currentSession?.is_demo && demoGuideStep === 2 && currentSession.status === 'stopped' && input === '') {
            setInput('请分析一下“鲁迅”和“周树人”的关系，他们是朋友吗？');
        }
    }, [currentSession, demoGuideStep]);

    // Polling for new messages if active (simple approach for now)
    useEffect(() => {
        let interval: any;
        if (currentSession?.status === 'active') {
            interval = setInterval(refreshCurrentSession, 3000);
        }
        return () => clearInterval(interval);
    }, [currentSession?.status, refreshCurrentSession]);

    if (!currentSession) return null;

    // Safety check for messages array
    const messages = currentSession.messages || [];

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim()) return;

        try {
            // 发送即打断逻辑：如果正在生成，立即重置流式状态
            if (isGenerating) {
                console.log('[ChatArea] Interrupting ongoing generation - isGenerating was true');
                console.log('[ChatArea] Previous streaming state:', {
                    streamingContent: streamingContent?.substring(0, 100) + '...',
                    streamingRoleName,
                    contentLength: streamingContent?.length || 0
                });
                
                // 立即重置流式状态
                useStore.setState({
                    isGenerating: false,
                    streamingContent: '',
                    streamingRoleName: null
                });
                
                console.log('[ChatArea] Streaming state reset - user message will now be processed');
            }

            // 用户发送消息时强制滚动到底部并重置滚动状态
            setIsUserScrolling(false);
            if (scrollTimeoutRef.current) {
                clearTimeout(scrollTimeoutRef.current);
                scrollTimeoutRef.current = null;
            }

            // If session is stopped (completed or interrupted) and has messages,
            // update anchor message instead of clearing history
            const shouldUpdateAnchor = currentSession.status === 'stopped' && currentSession.messages.length > 0;
            
            if (shouldUpdateAnchor) {
                console.log('[ChatArea] Restarting conversation: updating anchor message');
                const oldAnchor = currentSession.messages.find(msg => msg.is_anchor);
                if (oldAnchor) {
                    try {
                        await fetch(`/api/messages/${oldAnchor.id}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ is_anchor: false })
                        });
                    } catch (error) {
                        console.error('[ChatArea] Failed to update old anchor:', error);
                    }
                }
            }

            // Create User Message (Injection)
            const isFirstMessage = shouldUpdateAnchor || currentSession.messages.length === 0;
            console.log('[ChatArea] Creating user message, is_anchor:', isFirstMessage);
            const newMessage = await createMessage(currentSession.id, {
                content: input,
                type: 'user',
                is_anchor: isFirstMessage
            });
            console.log('[ChatArea] User message created with ID:', newMessage.id);
            setInput('');

            // Auto-start loop if not active
            const needsToStart = currentSession.status !== 'active';
            if (needsToStart) {
                console.log('[ChatArea] Starting new conversation loop');
                const updatedSession = await updateSession(currentSession.id, { status: 'active' });
                console.log('[ChatArea] Session status updated to:', updatedSession?.status);
                if (currentSession.is_demo) setDemoGuideStep(0);
            }

            // Refresh session to get updated state
            await refreshCurrentSession();
            
            // 立即滚动到底部
            setTimeout(() => {
                messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
            }, 100);
        } catch (error) {
            console.error('Failed to send message', error);
        }
    };

    const toggleLoop = async () => {
        const newStatus = currentSession.status === 'active' ? 'stopped' : 'active';
        await updateSession(currentSession.id, { status: newStatus });
        if (newStatus === 'active' && currentSession.is_demo) setDemoGuideStep(0); // Clear guide
        await refreshCurrentSession();
    };

    const handleForceEnd = async () => {
        if (!currentSession) return;
        
        try {
            // 立即重置前端流式状态
            useStore.setState({
                isGenerating: false,
                streamingContent: '',
                streamingRoleName: null
            });
            
            // 调用 API 更新会话状态为 stopped
            await updateSession(currentSession.id, { status: 'stopped' });
            
            // 刷新会话数据
            await refreshCurrentSession();
        } catch (error) {
            console.error('Failed to force end session:', error);
        }
    };

    const [isClearModalOpen, setIsClearModalOpen] = useState(false);
    const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);

    const handleClearHistory = () => {
        setIsClearModalOpen(true);
    };

    const confirmClearHistory = async () => {
        try {
            await clearMessages(currentSession.id);
            await refreshCurrentSession();
            setIsClearModalOpen(false);
        } catch (e) {
            console.error(e);
            // alert('清空失败'); // Removed for cleaner UI, maybe verify errors silently or add toast later
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Header controls */}
            <div style={{ padding: '10px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-primary)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        循环状态: <span style={{ color: currentSession.status === 'active' ? 'green' : 'orange', fontWeight: 600 }}>{currentSession.status === 'active' ? '运行中' : '已停止'}</span>
                    </div>
                    <LoopProgress session={currentSession} />
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                        onClick={() => setIsExportDialogOpen(true)}
                        disabled={messages.length === 0}
                        title="导出对话"
                        style={{
                            display: 'flex', alignItems: 'center', gap: '6px',
                            fontSize: '13px',
                            color: messages.length === 0 ? 'var(--text-tertiary)' : 'var(--accent-color)',
                            borderColor: messages.length === 0 ? 'transparent' : 'var(--accent-color)',
                            padding: '6px 14px',
                            borderRadius: '6px',
                            borderWidth: '1px',
                            borderStyle: 'solid',
                            background: 'transparent',
                            cursor: messages.length === 0 ? 'not-allowed' : 'pointer',
                            opacity: messages.length === 0 ? 0.5 : 1,
                            transition: 'all 0.2s'
                        }}
                    >
                        <Download size={16} /> 导出对话
                    </button>
                    <button
                        onClick={handleClearHistory}
                        disabled={messages.length === 0}
                        title="清空记录"
                        style={{
                            display: 'flex', alignItems: 'center', gap: '6px',
                            fontSize: '13px',
                            color: messages.length === 0 ? 'var(--text-tertiary)' : '#ff3b30',
                            borderColor: messages.length === 0 ? 'transparent' : '#ff3b30',
                            padding: '6px 14px',
                            borderRadius: '6px',
                            borderWidth: '1px',
                            borderStyle: 'solid',
                            background: 'transparent',
                            cursor: messages.length === 0 ? 'not-allowed' : 'pointer',
                            opacity: messages.length === 0 ? 0.5 : 1,
                            transition: 'all 0.2s'
                        }}
                    >
                        <Trash2 size={16} /> 清空历史
                    </button>
                    {currentSession.status === 'active' && (
                        <button
                            onClick={handleForceEnd}
                            title="强制结束"
                            style={{
                                display: 'flex', alignItems: 'center', gap: '6px',
                                padding: '6px 14px', borderRadius: '6px',
                                background: '#ff3b30',
                                color: 'white',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: '13px',
                                fontWeight: 500
                            }}
                        >
                            <Square size={16} fill="currentColor" /> 强制结束
                        </button>
                    )}
                    <button
                        onClick={toggleLoop}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '6px',
                            padding: '6px 14px', borderRadius: '6px',
                            background: currentSession.status === 'active' ? '#ff3b30' : '#34c759',
                            color: 'white',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '13px',
                            fontWeight: 500
                        }}
                    >
                        {currentSession.status === 'active' ? <><Square size={16} fill="currentColor" /> 停止循环</> : <><Play size={16} fill="currentColor" /> 开始循环</>}
                    </button>
                </div>
            </div>

            {/* Demo Guide Overlay - Step 2 */}
            {demoGuideStep === 2 && currentSession.is_demo && currentSession.status === 'stopped' && (
                <div style={{
                    margin: '10px 20px 0', padding: '15px', background: 'linear-gradient(90deg, #ff9a9e 0%, #fecfef 99%)',
                    borderRadius: '8px', color: '#333', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    boxShadow: '0 4px 15px rgba(255, 154, 158, 0.4)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '30px', height: '30px', background: 'rgba(255,255,255,0.5)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>2</div>
                        <div>
                            <div style={{ fontWeight: 600 }}>准备就绪 (2/2)</div>
                            <div style={{ fontSize: '13px', opacity: 0.9 }}>点击下方的 <strong style={{ color: '#d93025' }}>发送按钮</strong> 或顶部的 <strong style={{ color: '#34c759' }}>开始循环</strong> 即可观看 AI 互研讨。</div>
                        </div>
                    </div>
                </div>
            )}

            {/* Restart Demo Button (End of Demo) */}
            {currentSession.is_demo && currentSession.status === 'stopped' && messages.length > 0 && (
                <div style={{ margin: '10px 20px 0', display: 'flex', justifyContent: 'center' }}>
                    <button
                        onClick={() => useStore.getState().restartDemo()}
                        style={{
                            background: 'white', border: '1px solid var(--border-color)', padding: '8px 16px', borderRadius: '20px',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', gap: '6px',
                            color: 'var(--accent-color)', fontWeight: 600, fontSize: '13px', cursor: 'pointer',
                            transition: 'all 0.2s'
                        }}
                        onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                        onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                    >
                        <Play size={14} fill="currentColor" /> 再次演示 (Restart Demo)
                    </button>
                </div>
            )}

            {/* Messages */}
            <div 
                ref={messagesContainerRef}
                onScroll={handleScroll}
                className="messages-container"
                style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '15px' }}
            >
                {messages.length === 0 ? (
                    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: 'var(--text-secondary)', opacity: 0.5 }}>
                        <Bot size={48} strokeWidth={1} style={{ marginBottom: '10px' }} />
                        <p>暂无消息，发送第一条内容开始循环</p>
                    </div>
                ) : (
                    messages.map(msg => {
                        return (
                        <div key={msg.id} className={clsx('message', msg.type === 'user' ? 'msg-user' : 'msg-ai')}
                            style={{
                                alignSelf: msg.type === 'user' ? 'flex-end' : 'flex-start',
                                maxWidth: '80%',
                                display: 'flex', gap: '10px', flexDirection: msg.type === 'user' ? 'row-reverse' : 'row'
                            }}
                        >
                            <div style={{ marginTop: '5px', flexShrink: 0 }}>
                                {msg.type === 'user' ?
                                    <div style={{ width: 32, height: 32, borderRadius: '50%', overflow: 'hidden' }}>
                                        <img src="/avatars/user.png" alt="User" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    </div>
                                    :
                                    (() => {
                                        const role = currentSession.roles.find(r => r.id === msg.role_id);
                                        const avatarSrc = role?.avatar;
                                        return (
                                            <div style={{ width: 32, height: 32, borderRadius: '50%', overflow: 'hidden', background: '#eee', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                {avatarSrc ? (
                                                    <img src={avatarSrc} alt={role?.name || 'AI'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                ) : (
                                                    <Bot size={18} />
                                                )}
                                            </div>
                                        );
                                    })()
                                }
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: msg.type === 'user' ? 'flex-end' : 'flex-start' }}>
                                {msg.type === 'ai' && (
                                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px', marginLeft: '2px' }}>
                                        {currentSession.roles.find(r => r.id === msg.role_id)?.name || 'Unknown Role'} • {currentSession.roles.find(r => r.id === msg.role_id)?.model_name}
                                    </span>
                                )}

                                <div style={{
                                    borderRadius: '12px',
                                    background: msg.type === 'user' ? 'var(--bubble-user)' :
                                        (currentSession.roles.find(r => r.id === msg.role_id)?.name.includes('鉴谎官') || currentSession.roles.find(r => r.id === msg.role_id)?.name.includes('Fact Checker')) ? '#fff1f0' : 'var(--bubble-ai)',
                                    border: (currentSession.roles.find(r => r.id === msg.role_id)?.name.includes('鉴谎官') || currentSession.roles.find(r => r.id === msg.role_id)?.name.includes('Fact Checker')) ? '1px solid #ffccc7' : '1px solid var(--border-color)',
                                    boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                                    position: 'relative',
                                    overflow: 'visible' // 改为 visible 以确保锚点标签完全显示
                                }}>
                                    {/* 改进锚点标签的显示 */}
                                    {msg.is_anchor && (
                                        <div
                                            className="anchor-marker"
                                            style={{
                                                position: 'absolute',
                                                top: '-12px',
                                                right: '-12px',
                                                background: 'var(--accent-color, #007aff)',
                                                color: 'white',
                                                padding: '4px 8px',
                                                borderRadius: '12px',
                                                fontSize: '10px',
                                                fontWeight: 600,
                                                boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                                zIndex: 100, // 提高 z-index
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                whiteSpace: 'nowrap',
                                                border: '2px solid white' // 添加白色边框增加对比度
                                            }}
                                            title="这是一个新的对话起点"
                                        >
                                            <AlertCircle size={10} />
                                            新起点
                                        </div>
                                    )}
                                    <MessageBubble 
                                        message={msg} 
                                        role={currentSession.roles.find(r => r.id === msg.role_id)} 
                                    />
                                </div>
                            </div>
                        </div>
                        );
                    })
                )}
                {/* Phantom Message for Streaming */}
                {(() => {
                    console.log('[ChatArea] Checking streaming state:', {
                        isGenerating,
                        hasStreamingContent: !!streamingContent,
                        streamingContentLength: streamingContent?.length || 0,
                        streamingRoleName
                    });
                    return null;
                })()}
                {isGenerating && streamingContent && (
                    <div className="message msg-ai"
                        style={{
                            alignSelf: 'flex-start',
                            maxWidth: '80%',
                            display: 'flex', gap: '10px', flexDirection: 'row'
                        }}
                    >
                        <div style={{ marginTop: '5px', flexShrink: 0 }}>
                            {(() => {
                                // Try to find role by name if ID matches, but we only have name in streaming
                                // Actually we have streamingRoleName. We should try to find avatar by name from currentSession.roles
                                const role = currentSession.roles.find(r => r.name === streamingRoleName);
                                const avatarSrc = role?.avatar;
                                return (
                                    <div style={{ width: 32, height: 32, background: '#eee', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                                        {avatarSrc ? <img src={avatarSrc} alt="AI" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Bot size={18} />}
                                    </div>
                                );
                            })()}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px', marginLeft: '2px' }}>
                                {streamingRoleName || 'Generating...'} • Streaming
                            </span>

                            <div style={{
                                borderRadius: '12px',
                                background: 'var(--bubble-ai)',
                                border: '1px solid var(--border-color)',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                                position: 'relative',
                                overflow: 'hidden'
                            }}>
                                <MessageBubble 
                                    message={{ 
                                        id: 'streaming', 
                                        session_id: currentSession.id, 
                                        content: streamingContent, 
                                        type: 'ai', 
                                        is_anchor: false, 
                                        created_at: new Date().toISOString(),
                                        role_id: currentSession.roles.find(r => r.name === streamingRoleName)?.id
                                    }} 
                                    role={currentSession.roles.find(r => r.name === streamingRoleName)}
                                    isStreaming={true}
                                />
                                <span className="animate-pulse" style={{ 
                                    display: 'inline-block', 
                                    width: '4px', 
                                    height: '14px', 
                                    background: 'var(--accent-color)', 
                                    marginLeft: '8px', 
                                    verticalAlign: 'middle',
                                    position: 'absolute',
                                    bottom: '10px',
                                    right: '10px'
                                }}></span>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} data-messages-end />
            </div>

            {/* Input */}
            <div style={{ padding: '20px', background: 'var(--bg-primary)', borderTop: '1px solid var(--border-color)' }}>
                <form onSubmit={handleSend} style={{ display: 'flex', gap: '10px', alignItems: 'flex-end' }}>
                    <textarea
                        value={input}
                        onChange={e => {
                            setInput(e.target.value);
                            e.target.style.height = 'auto'; // Reset to recalculate
                            e.target.style.height = `${Math.min(e.target.scrollHeight, 400)}px`; // Grow up to 400px
                        }}
                        onKeyDown={e => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSend(e);
                            }
                        }}
                        placeholder={currentSession.status === 'active' ? "输入内容以插入指令 (User Injection)..." : "发送消息将自动开始循环..."}
                        style={{
                            flex: 1,
                            padding: '12px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-secondary)',
                            outline: 'none',
                            resize: 'none',
                            minHeight: '44px',
                            maxHeight: '400px', // Approx 20 lines
                            overflowY: 'auto',
                            fontFamily: 'inherit',
                            lineHeight: '1.5'
                        }}
                        rows={1}
                    />
                    <button type="submit" style={{ height: '44px', padding: '0 15px', borderRadius: '8px', background: 'var(--accent-color)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Send size={18} />
                    </button>
                </form>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '6px', textAlign: 'center' }}>
                    {currentSession.status === 'active' ? "系统将在下一轮对话中无缝插入您的指令。" : "Enter 发送，Shift + Enter 换行"}
                </div>
            </div>


            <Modal
                isOpen={isClearModalOpen}
                onClose={() => setIsClearModalOpen(false)}
                title="清空历史记录"
                footer={
                    <>
                        <button onClick={() => setIsClearModalOpen(false)} style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>取消</button>
                        <button onClick={confirmClearHistory} style={{ padding: '8px 16px', borderRadius: '6px', background: 'var(--danger-color)', color: 'white' }}>确认清空</button>
                    </>
                }
            >
                <div>
                    <p>确定要清空所有对话记录吗？</p>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px' }}>这不会删除角色设定，只会清空当次会话的消息历史。</p>
                </div>
            </Modal>

            {isExportDialogOpen && (
                <ExportDialog 
                    session={currentSession} 
                    onClose={() => setIsExportDialogOpen(false)} 
                />
            )}
        </div>
    );
};
