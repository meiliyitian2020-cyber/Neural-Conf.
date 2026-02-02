import React, { useState } from 'react';
import { useStore } from '../store/useStore';
import { Plus, MessageSquare, Settings as SettingsIcon, Trash2, HelpCircle, PlayCircle } from 'lucide-react';
import { Modal } from './ui/Modal';
import { HelpModal } from './HelpModal';
import clsx from 'clsx';

interface SidebarProps {
    onOpenSettings: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenSettings }) => {
    const { sessions, currentSession, createSession, deleteSession, selectSession } = useStore();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [newSessionName, setNewSessionName] = useState('');
    const [helpOpen, setHelpOpen] = useState(false);

    const handleDemo = async () => {
        await useStore.getState().restartDemo();
    };

    const openCreateModal = () => {
        setNewSessionName('新会话');
        setIsModalOpen(true);
    };

    const handleCreateSession = async () => {
        if (newSessionName.trim()) {
            // Cleanup: Delete "TikTok IAP Demo" session if it exists to keep list clean
            const demoSession = sessions.find(s => s.name === "TikTok IAP Demo");
            if (demoSession) {
                await deleteSession(demoSession.id);
            }

            await createSession(newSessionName);
            setIsModalOpen(false);
        }
    };

    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);

    const handleDeleteSession = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setSessionToDelete(id);
        setDeleteModalOpen(true);
    };

    const confirmDeleteSession = async () => {
        if (sessionToDelete) {
            await deleteSession(sessionToDelete);
            setDeleteModalOpen(false);
            setSessionToDelete(null);
        }
    };

    return (
        <div className="sidebar">
            <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '24px', height: '24px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', borderRadius: '6px' }}></div>
                <h1 style={{ fontSize: '18px', fontWeight: 700, background: 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', margin: 0 }}>
                    Neural Conf.
                </h1>
            </div>

            <div style={{ padding: '15px' }}>
                <button
                    onClick={openCreateModal}
                    style={{
                        width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px',
                        padding: '10px', borderRadius: '8px', background: 'var(--accent-color)', color: 'white',
                        border: 'none', cursor: 'pointer', fontWeight: 500
                    }}
                >
                    <Plus size={16} /> 新建会话
                </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '0 10px' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px', paddingLeft: '10px' }}>
                    近期会话
                </div>
                {sessions.map(session => (
                    <div
                        key={session.id}
                        onClick={() => selectSession(session.id)}
                        className={clsx("nav-item", currentSession?.id === session.id && "active")}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px',
                            cursor: 'pointer', color: currentSession?.id === session.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                            background: currentSession?.id === session.id ? 'var(--bg-primary)' : 'transparent',
                            marginBottom: '4px',
                            justifyContent: 'space-between'
                        }}
                        onMouseEnter={(e) => e.currentTarget.classList.add('hover')}
                        onMouseLeave={(e) => e.currentTarget.classList.remove('hover')}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                            <MessageSquare size={16} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: '14px' }}>{session.name}</span>
                        </div>
                        <button
                            onClick={(e) => handleDeleteSession(e, session.id)}
                            style={{
                                display: 'none',
                                padding: '4px',
                                color: 'var(--text-secondary)',
                                borderRadius: '4px'
                            }}
                            className="delete-btn"
                        >
                            <Trash2 size={14} />
                        </button>
                    </div>
                ))}
            </div>

            <div style={{ padding: '0 15px', marginTop: '10px' }}>
                <button
                    onClick={handleDemo}
                    style={{
                        width: '100%', padding: '10px', borderRadius: '8px',
                        background: 'linear-gradient(90deg, #ff9a9e 0%, #fecfef 99%, #fecfef 100%)',
                        border: 'none',
                        display: 'flex', alignItems: 'center', gap: '10px', color: '#fff',
                        cursor: 'pointer', transition: 'filter 0.2s', justifyContent: 'center', fontSize: '13px', fontWeight: 600,
                        textShadow: '0 1px 2px rgba(0,0,0,0.1)'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.filter = 'brightness(1.1)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.filter = 'brightness(1)'; }}
                >
                    <PlayCircle size={16} />
                    <span>演示模式 (Demo)</span>
                </button>
            </div>

            <div style={{ padding: '0 15px', marginTop: '10px' }}>
                <button
                    onClick={() => setHelpOpen(true)}
                    style={{
                        width: '100%', padding: '10px', borderRadius: '8px',
                        background: 'transparent', border: '1px solid transparent',
                        display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-secondary)',
                        cursor: 'pointer', transition: 'background 0.2s', justifyContent: 'center', fontSize: '13px'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-secondary)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
                >
                    <HelpCircle size={14} />
                    <span>使用指南 & 提示词助手</span>
                </button>
            </div>

            <div style={{ padding: '15px', borderTop: '1px solid var(--border-color)' }}>
                <button
                    onClick={onOpenSettings}
                    style={{
                        width: '100%', padding: '10px', borderRadius: '8px',
                        background: 'var(--bg-primary)', border: '1px solid var(--border-color)',
                        display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-primary)',
                        cursor: 'pointer', transition: 'background 0.2s', justifyContent: 'center'
                    }}
                >
                    <SettingsIcon size={16} />
                    <span>全局设置 & API</span>
                </button>
            </div>

            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title="新建会话"
                width="400px"
                footer={
                    <>
                        <button onClick={() => setIsModalOpen(false)} style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>取消</button>
                        <button onClick={handleCreateSession} style={{ padding: '8px 16px', borderRadius: '6px', background: 'var(--accent-color)', color: 'white' }}>创建</button>
                    </>
                }
            >
                <div>
                    <input
                        value={newSessionName}
                        onChange={(e) => setNewSessionName(e.target.value)}
                        placeholder="输入会话名称..."
                        style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                        autoFocus
                        onKeyDown={(e) => e.key === 'Enter' && handleCreateSession()}
                    />
                </div>
            </Modal>

            <Modal
                isOpen={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                title="删除会话"
                width="400px"
                footer={
                    <>
                        <button onClick={() => setDeleteModalOpen(false)} style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>取消</button>
                        <button onClick={confirmDeleteSession} style={{ padding: '8px 16px', borderRadius: '6px', background: 'var(--danger-color)', color: 'white' }}>确认删除</button>
                    </>
                }
            >
                <div style={{ padding: '10px 0' }}>
                    <p>确定要删除此会话吗？所有记录都将丢失。</p>
                </div>
            </Modal>

            <HelpModal isOpen={helpOpen} onClose={() => setHelpOpen(false)} />

            <div style={{ padding: '5px 15px', fontSize: '10px', color: 'var(--text-disabled)', textAlign: 'center' }}>
                v12.0.2 (Build: {new Date().toLocaleTimeString()})
            </div>
        </div>
    );
};
