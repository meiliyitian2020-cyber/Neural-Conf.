import { create } from 'zustand';
import axios from 'axios';
import { getSessions, getSettings, updateSettings as apiUpdateSettings, createSession as apiCreateSession, deleteSession as apiDeleteSession, getSession as apiGetSession, getGlobalRoles, createGlobalRole as apiCreateGlobalRole, deleteGlobalRole as apiDeleteGlobalRole, updateGlobalRole as apiUpdateGlobalRole, getAvatars } from '../lib/api';
import type { Session, Settings, GlobalRole } from '../types';
import { showToast } from '../utils/toast';

interface AppState {
    settings: Settings | null;
    sessions: Session[];
    globalRoles: GlobalRole[];
    currentSessionId: string | null;
    currentSession: Session | null;
    isLoading: boolean;

    fetchInitialData: () => Promise<void>;
    updateSettings: (settings: Partial<Settings>) => Promise<void>;
    createSession: (name: string) => Promise<void>;
    deleteSession: (id: string) => Promise<void>;
    selectSession: (id: string) => Promise<void>;
    refreshCurrentSession: () => Promise<void>;

    // Global Roles
    fetchGlobalRoles: () => Promise<void>;
    createGlobalRole: (data: Omit<GlobalRole, 'id'>) => Promise<void>;
    updateGlobalRole: (id: string, data: Partial<GlobalRole>) => Promise<void>;
    deleteGlobalRole: (id: string) => Promise<void>;
    // Streaming State
    streamingContent: string;
    isGenerating: boolean;
    streamingRoleName: string | null;
    eventSource: EventSource | null;
    reconnectAttempts: number;
    maxReconnectAttempts: number;
    reconnectInterval: number;
    connectStream: () => void;
    // Avatars
    avatars: string[];
    // Avatars

    // Demo Guide State
    demoGuideStep: number; // 0: None, 1: Check Roles, 2: Start Chat
    setDemoGuideStep: (step: number) => void;
    restartDemo: () => Promise<void>;
    
    // Helper methods
    calculateCurrentLoop: (session: Session) => number;
}

export const useStore = create<AppState>((set, get) => ({
    settings: null,
    sessions: [],
    globalRoles: [],
    currentSessionId: null,
    currentSession: null,
    isLoading: false,

    // Streaming Initial State
    streamingContent: '',
    isGenerating: false,
    streamingRoleName: null,
    eventSource: null,
    reconnectAttempts: 0,
    maxReconnectAttempts: 3,
    reconnectInterval: 3000, // 3 seconds

    // Avatars
    avatars: [],
    // Demo Guide
    demoGuideStep: 0,
    setDemoGuideStep: (step) => set({ demoGuideStep: step }),

    restartDemo: async () => {
        try {
            // 1. Call Demo API (resets/creates session)
            const { data } = await axios.post('/api/demo');
            // 2. Refresh Sessions (to get new name/status in list)
            await get().fetchInitialData();

            // 3. Select the Demo Session (using selectSession ensures full message load)
            if (data.id) {
                await get().selectSession(data.id);
                // 4. Start Guide
                set({ demoGuideStep: 1 });
            }
        } catch (e) {
            console.error("Failed to restart demo", e);
        }
    },

    // Helper function to calculate current loop
    calculateCurrentLoop: (session: Session): number => {
        if (!session || !session.messages || session.max_loops <= 1) {
            return 1;
        }

        // Find anchor message
        const anchor = session.messages.find(m => m.is_anchor);
        if (!anchor) {
            return 1;
        }

        // Count AI messages after anchor
        const aiMessagesAfterAnchor = session.messages.filter(
            m => m.type === 'ai' && new Date(m.created_at) >= new Date(anchor.created_at)
        );

        // Count non-summarizer roles
        const nonSummarizerRoles = session.roles.filter(r => !r.is_summarizer);
        if (nonSummarizerRoles.length === 0) {
            return 1;
        }

        // Calculate current loop (向上取整)
        const currentLoop = Math.floor(aiMessagesAfterAnchor.length / nonSummarizerRoles.length) + 1;
        return Math.min(currentLoop, session.max_loops);
    },

    fetchInitialData: async () => {
        set({ isLoading: true });
        try {
            const [settings, sessions, globalRoles, avatars] = await Promise.all([getSettings(), getSessions(), getGlobalRoles(), getAvatars()]);

            // Restore last session
            let currentSession = null;
            let currentSessionId = null;
            const lastSessionId = localStorage.getItem('lastSessionId');

            if (lastSessionId && sessions.some(s => s.id === lastSessionId)) {
                try {
                    currentSession = await apiGetSession(lastSessionId);
                    currentSessionId = lastSessionId;
                } catch (e) {
                    console.error('Failed to restore last session:', e);
                }
            }

            set({ settings, sessions, globalRoles, avatars, currentSession, currentSessionId });

            // Connect Stream
            get().connectStream();

        } catch (error) {
            console.error('Failed to fetch initial data:', error);
        } finally {
            set({ isLoading: false });
        }
    },



    connectStream: () => {
        console.log('[Store] connectStream called');
        
        // Close existing connection if any
        const currentEventSource = get().eventSource;
        if (currentEventSource) {
            console.log('[Store] Closing existing EventSource');
            currentEventSource.close();
        }

        console.log('[Store] Creating new EventSource connection to /api/events');
        const eventSource = new EventSource('/api/events');
        set({ eventSource });

        eventSource.onopen = () => {
            console.log('[Store] SSE connection opened successfully');
            // Reset reconnect attempts on successful connection
            set({ reconnectAttempts: 0 });
        };

        eventSource.onmessage = (event) => {
            try {
                // Ensure data is valid JSON before parsing
                if (!event.data || event.data.trim() === '') {
                    return;
                }

                const data = JSON.parse(event.data);
                const { type, payload } = data;
                const { currentSessionId } = get();

                console.log('[Store] SSE Event received:', { type, sessionId: payload?.session_id || payload?.id });

                if (type === 'stream_start') {
                    if (currentSessionId === payload.session_id) {
                        console.log('[Store] Stream started for current session');
                        set({
                            isGenerating: true,
                            streamingContent: '',
                            streamingRoleName: payload.role_name
                        });
                    }
                } else if (type === 'stream_chunk') {
                    if (currentSessionId === payload.session_id) {
                        const currentContent = get().streamingContent || '';
                        const newContent = currentContent + payload.chunk;
                        set({
                            streamingContent: newContent
                        });
                        // 移除 SSE 中的自动滚动，让 ChatArea 统一处理
                        // Auto-scroll to bottom when streaming (only during active streaming)
                        // setTimeout(() => {
                        //     const messagesEnd = document.querySelector('[data-messages-end]');
                        //     if (messagesEnd) {
                        //         messagesEnd.scrollIntoView({ behavior: 'smooth', block: 'end' });
                        //     }
                        // }, 50);
                    }
                } else if (type === 'stream_end') {
                    if (currentSessionId === payload.session_id) {
                        console.log('[Store] Stream ended for current session - refreshing messages');
                        set({
                            isGenerating: false,
                            streamingContent: '',
                            streamingRoleName: null
                        });
                        
                        // Immediately refresh message list after stream ends (Requirement 15.1)
                        get().refreshCurrentSession().then(() => {
                            // Check for loop completion after refresh
                            const { currentSession } = get();
                            if (currentSession && currentSession.max_loops > 1) {
                                const currentLoop = get().calculateCurrentLoop(currentSession);
                                if (currentLoop >= currentSession.max_loops) {
                                    showToast('本轮对话循环已圆满结束', 'success');
                                }
                            }
                        });
                    }
                } else if (type === 'status_change') {
                    if (currentSessionId === payload.id) {
                        console.log('[Store] Session status changed to:', payload.status, '- updating session state');
                        // Immediately update session state after status change (Requirement 15.2)
                        get().refreshCurrentSession();
                    }
                }

            } catch (e) {
                console.error('[Store] SSE Parse Error:', e, 'Raw data:', event.data);
            }
        };

        eventSource.onerror = (error) => {
            console.error('[Store] SSE Error:', error);
            console.error('[Store] EventSource readyState:', eventSource.readyState);
            
            const { reconnectAttempts, maxReconnectAttempts, reconnectInterval } = get();
            
            if (eventSource.readyState === EventSource.CLOSED) {
                console.log('[Store] SSE connection closed');
                
                // Implement reconnection logic with max attempts (Requirement 15.3, 15.4)
                if (reconnectAttempts < maxReconnectAttempts) {
                    const nextAttempt = reconnectAttempts + 1;
                    console.log(`[Store] Attempting reconnection ${nextAttempt}/${maxReconnectAttempts} in ${reconnectInterval}ms`);
                    
                    set({ reconnectAttempts: nextAttempt });
                    
                    setTimeout(() => {
                        console.log(`[Store] Reconnection attempt ${nextAttempt} starting`);
                        get().connectStream();
                    }, reconnectInterval);
                } else {
                    console.error('[Store] Max reconnection attempts reached. SSE connection failed permanently.');
                    showToast('连接已断开，请刷新页面重试', 'error');
                    set({ eventSource: null });
                }
            }
        };
    },

    updateSettings: async (newSettings) => {
        try {
            const updated = await apiUpdateSettings(newSettings);
            set({ settings: updated });
        } catch (error) {
            console.error('Failed to update settings:', error);
        }
    },

    createSession: async (name) => {
        try {
            const newSession = await apiCreateSession({ name });
            set((state) => ({ sessions: [...state.sessions, newSession], currentSessionId: newSession.id, currentSession: newSession }));
        } catch (error) {
            console.error('Failed to create session:', error);
        }
    },

    deleteSession: async (id) => {
        try {
            await apiDeleteSession(id);
            set((state) => ({
                sessions: state.sessions.filter(s => s.id !== id),
                currentSessionId: state.currentSessionId === id ? null : state.currentSessionId,
                currentSession: state.currentSessionId === id ? null : state.currentSession
            }));
        } catch (error) {
            console.error('Failed to delete session:', error);
        }
    },

    selectSession: async (id) => {
        localStorage.setItem('lastSessionId', id);
        set({ currentSessionId: id, isLoading: true });
        try {
            const session = await apiGetSession(id);
            console.log('[Store] Session loaded:', {
                sessionId: session.id,
                sessionName: session.name,
                messagesCount: session.messages?.length || 0,
                messages: session.messages?.map(msg => ({
                    id: msg.id,
                    type: msg.type,
                    contentLength: msg.content?.length || 0,
                    contentPreview: msg.content?.substring(0, 100),
                    hasMarkdownHeaders: msg.content?.includes('#') || false
                })) || []
            });
            set({ currentSession: session });
        } catch (error) {
            console.error('Failed to select session:', error);
        } finally {
            set({ isLoading: false });
        }
    },

    refreshCurrentSession: async () => {
        const { currentSessionId } = get();
        if (currentSessionId) {
            try {
                const session = await apiGetSession(currentSessionId);
                console.log('[Store] Session refreshed:', {
                    sessionId: session.id,
                    messagesCount: session.messages?.length || 0,
                    lastMessage: session.messages && session.messages.length > 0 ? {
                        type: session.messages[session.messages.length - 1].type,
                        contentLength: session.messages[session.messages.length - 1].content?.length || 0,
                        contentPreview: session.messages[session.messages.length - 1].content?.substring(0, 150)
                    } : null
                });
                set({ currentSession: session });
            } catch (error) {
                console.error('Failed to refresh session:', error);
            }
        }
    }
    ,

    // Global Roles Actions
    fetchGlobalRoles: async () => {
        try {
            const globalRoles = await getGlobalRoles();
            set({ globalRoles });
        } catch (error) {
            console.error('Failed to fetch global roles:', error);
        }
    },

    createGlobalRole: async (data) => {
        try {
            const newRole = await apiCreateGlobalRole(data);
            set(state => ({ globalRoles: [...state.globalRoles, newRole] }));
        } catch (error) {
            console.error('Failed to create global role:', error);
        }
    },

    updateGlobalRole: async (id, data) => {
        try {
            const updated = await apiUpdateGlobalRole(id, data);
            set(state => ({
                globalRoles: state.globalRoles.map(r => r.id === id ? updated : r)
            }));
        } catch (error) {
            console.error('Failed to update global role:', error);
        }
    },

    deleteGlobalRole: async (id) => {
        try {
            await apiDeleteGlobalRole(id);
            set(state => ({
                globalRoles: state.globalRoles.filter(r => r.id !== id)
            }));
        } catch (error) {
            console.error('Failed to delete global role:', error);
        }
    }
}));
