import { useState } from 'react';
import { Download, X } from 'lucide-react';
import type { Session } from '../types';

interface ExportDialogProps {
    session: Session;
    onClose: () => void;
}

export const ExportDialog: React.FC<ExportDialogProps> = ({ session, onClose }) => {
    const [includeSettings, setIncludeSettings] = useState(true);
    const [includeRoles, setIncludeRoles] = useState(true);

    // Format time in local timezone: YYYY/M/D HH:mm:ss
    // Backend stores UTC time, but may return it without timezone indicator
    // We need to explicitly treat it as UTC if it doesn't have timezone info
    const formatLocalTime = (dateString: string | Date): string => {
        let date: Date;
        if (typeof dateString === 'string') {
            // If the string doesn't end with Z or timezone offset, assume it's UTC
            // FastAPI returns ISO format like "2026-01-09T03:53:36" (no timezone)
            // We need to explicitly append 'Z' to indicate UTC
            const normalizedString = dateString.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(dateString) 
                ? dateString 
                : dateString + 'Z';
            date = new Date(normalizedString);
        } else {
            date = dateString;
        }
        // Now get local time components
        const year = date.getFullYear();
        const month = date.getMonth() + 1;
        const day = date.getDate();
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        const seconds = date.getSeconds().toString().padStart(2, '0');
        return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
    };

    const exportToTxt = () => {
        try {
            // Check if there are messages to export
            if (!session.messages || session.messages.length === 0) {
                alert('暂无对话记录可导出');
                return;
            }

        let content = '';

        // 添加会话信息
        if (includeSettings) {
            content += '='.repeat(60) + '\n';
            content += `会话名称: ${session.name || '(未命名会话)'}\n`;
            content += `创建时间: ${formatLocalTime(session.created_at)}\n`;
            content += `最大循环次数: ${session.max_loops || 1}\n`;
            if (session.master_prompt) {
                content += `\n主提示词:\n${session.master_prompt}\n`;
            }
            content += '='.repeat(60) + '\n\n';
        }

        // 添加角色信息
        if (includeRoles && session.roles.length > 0) {
            content += '角色设定\n';
            content += '-'.repeat(60) + '\n\n';
            
            session.roles.forEach((role, index) => {
                content += `角色 ${index + 1}: ${role.name}\n`;
                content += `模型: ${role.model_provider} / ${role.model_name}\n`;
                content += `提示词:\n${role.system_prompt}\n`;
                content += '\n' + '-'.repeat(60) + '\n\n';
            });
        }

        // 添加对话内容
        content += '对话记录\n';
        content += '='.repeat(60) + '\n\n';

        if (session.messages && session.messages.length > 0) {
            session.messages.forEach((msg, index) => {
                // Convert UTC time to local timezone
                const timestamp = formatLocalTime(msg.created_at);
                
                if (msg.type === 'user') {
                    content += `[${timestamp}] 用户:\n`;
                    content += `${msg.content}\n\n`;
                } else {
                    const role = session.roles.find(r => r.id === msg.role_id);
                    const roleName = role?.name || 'AI';
                    const modelInfo = role ? `${role.model_provider}/${role.model_name}` : '';
                    
                    content += `[${timestamp}] ${roleName}`;
                    if (modelInfo) {
                        content += ` (${modelInfo})`;
                    }
                    content += ':\n';
                    content += `${msg.content}\n\n`;
                }

                // 添加分隔线（每5条消息）
                if ((index + 1) % 5 === 0 && index < session.messages.length - 1) {
                    content += '-'.repeat(60) + '\n\n';
                }
            });
        } else {
            content += '(暂无对话记录)\n\n';
        }

        content += '='.repeat(60) + '\n';
        content += `导出时间: ${formatLocalTime(new Date())}\n`;
        content += `总消息数: ${session.messages?.length || 0}\n`;

        // 创建下载
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
            
            // Sanitize filename to avoid invalid characters
            const sanitizedName = (session.name || '未命名会话')
                .replace(/[<>:"/\\|?*]/g, '_')
                .trim() || '未命名会话';
            link.download = `${sanitizedName}_${new Date().toISOString().slice(0, 10)}.txt`;
            
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        onClose();
        } catch (error) {
            console.error('Export error:', error);
            alert('导出失败，请稍后重试。如果问题持续存在，请联系技术支持。');
        }
    };

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000
        }}>
            <div style={{
                background: 'var(--bg-primary)',
                borderRadius: '12px',
                padding: '24px',
                width: '90%',
                maxWidth: '500px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
            }}>
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '20px'
                }}>
                    <h3 style={{ fontSize: '18px', fontWeight: 600 }}>导出对话</h3>
                    <button onClick={onClose} style={{ padding: '4px', cursor: 'pointer' }}>
                        <X size={20} />
                    </button>
                </div>

                <div style={{ marginBottom: '20px' }}>
                    <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                        将当前会话导出为 TXT 文本文件
                    </p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <label style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            cursor: 'pointer',
                            padding: '10px',
                            borderRadius: '6px',
                            background: 'var(--bg-secondary)',
                            border: '1px solid var(--border-color)'
                        }}>
                            <input
                                type="checkbox"
                                checked={includeSettings}
                                onChange={(e) => setIncludeSettings(e.target.checked)}
                                style={{ cursor: 'pointer' }}
                            />
                            <span style={{ fontSize: '14px' }}>包含会话设置（名称、时间、主提示词）</span>
                        </label>

                        <label style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            cursor: 'pointer',
                            padding: '10px',
                            borderRadius: '6px',
                            background: 'var(--bg-secondary)',
                            border: '1px solid var(--border-color)'
                        }}>
                            <input
                                type="checkbox"
                                checked={includeRoles}
                                onChange={(e) => setIncludeRoles(e.target.checked)}
                                style={{ cursor: 'pointer' }}
                            />
                            <span style={{ fontSize: '14px' }}>包含角色设定（名称、模型、提示词）</span>
                        </label>
                    </div>

                    <div style={{
                        marginTop: '16px',
                        padding: '12px',
                        background: 'rgba(52, 199, 89, 0.1)',
                        borderRadius: '6px',
                        fontSize: '13px',
                        color: 'var(--text-secondary)'
                    }}>
                        <strong>预览信息:</strong>
                        <div style={{ marginTop: '8px' }}>
                            • 会话: {session.name}<br />
                            • 消息数: {session.messages?.length || 0} 条<br />
                            • 角色数: {session.roles?.length || 0} 个
                        </div>
                    </div>
                </div>

                <div style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '12px'
                }}>
                    <button
                        onClick={onClose}
                        style={{
                            padding: '8px 16px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-color)',
                            background: 'transparent',
                            cursor: 'pointer'
                        }}
                    >
                        取消
                    </button>
                    <button
                        onClick={exportToTxt}
                        style={{
                            padding: '8px 24px',
                            borderRadius: '6px',
                            background: 'var(--accent-color)',
                            color: 'white',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontWeight: 500
                        }}
                    >
                        <Download size={16} />
                        导出 TXT
                    </button>
                </div>
            </div>
        </div>
    );
};
