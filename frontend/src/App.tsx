import { useEffect, useState } from 'react';
import { useStore } from './store/useStore';
import { Sidebar } from './components/Sidebar';
import { SettingsModal } from './components/SettingsModal';
import { RoleConfig } from './components/RoleConfig';
import { ChatArea } from './components/ChatArea';
import { MessageSquare, Users } from 'lucide-react';

function App() {
  // TEST MARKER: If you see this in console, App component is loading
  console.log('📱📱📱 APP COMPONENT LOADED 📱📱📱');
  
  const { fetchInitialData, isLoading, currentSession } = useStore();
  const [showSettings, setShowSettings] = useState(false);
  const [viewMode, setViewMode] = useState<'chat' | 'config'>('config');

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  // Switch to chat if loop becomes active
  useEffect(() => {
    if (currentSession?.status === 'active') {
      setViewMode('chat');
    }
  }, [currentSession?.status]);

  if (isLoading && !currentSession) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--bg-primary)', color: 'var(--text-secondary)' }}>Loading...</div>;
  }

  return (
    <div className="layout-container">
      <Sidebar onOpenSettings={() => setShowSettings(true)} />
      <div className="main-content">
        {currentSession ? (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Header */}
            <header style={{
              height: '60px',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 24px',
              background: 'var(--bg-primary)',
              flexShrink: 0
            }}>
              <h1 style={{ fontSize: '18px', fontWeight: 600 }}>{currentSession.name}</h1>

              {/* View Switcher (Tabs) */}
              <div style={{
                display: 'flex',
                background: 'var(--bg-secondary)',
                padding: '4px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)'
              }}>
                <button
                  onClick={() => setViewMode('config')}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: 500,
                    display: 'flex', alignItems: 'center', gap: '8px',
                    background: viewMode === 'config' ? 'var(--bg-primary)' : 'transparent',
                    boxShadow: viewMode === 'config' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
                    color: viewMode === 'config' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <Users size={16} /> 角色配置
                </button>
                <button
                  onClick={() => setViewMode('chat')}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: 500,
                    display: 'flex', alignItems: 'center', gap: '8px',
                    background: viewMode === 'chat' ? 'var(--bg-primary)' : 'transparent',
                    boxShadow: viewMode === 'chat' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
                    color: viewMode === 'chat' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <MessageSquare size={16} /> 对话
                </button>
              </div>

              <div style={{ width: '20px' }}></div> {/* Spacer to balance layout */}
            </header>

            <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
              {viewMode === 'config' ? <RoleConfig /> : <ChatArea />}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', color: 'var(--text-secondary)', flexDirection: 'column', gap: '16px' }}>
            <div style={{ width: '60px', height: '60px', background: 'var(--bg-secondary)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MessageSquare size={24} style={{ opacity: 0.5 }} />
            </div>
            <p>请选择一个会话开始</p>
          </div>
        )}
      </div>

      {showSettings && (
        <SettingsModal onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
}

export default App;
