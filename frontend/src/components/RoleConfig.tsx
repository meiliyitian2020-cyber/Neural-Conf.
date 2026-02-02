import { useState, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { createRole, updateRole, deleteRole, updateSession } from '../lib/api';
import { Plus, Trash2, Edit2, Save, Settings as SettingsIcon, Upload } from 'lucide-react';
import type { Role } from '../types';
import { Modal } from './ui/Modal';
import { Tooltip } from './ui/Tooltip';
import { SearchableSelect } from './ui/SearchableSelect';

export const RoleConfig: React.FC = () => {
    const { currentSession, refreshCurrentSession, globalRoles, avatars, fetchGlobalRoles, createGlobalRole, settings } = useStore();
    const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [isAvatarSelectorOpen, setIsAvatarSelectorOpen] = useState(false);
    const [editingAvatarRoleId, setEditingAvatarRoleId] = useState<string | null>(null);
    const [msgModalOpen, setMsgModalOpen] = useState(false);
    const [msgModalContent, setMsgModalContent] = useState('');

    // Session Settings Modal State
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [sessionSettings, setSessionSettings] = useState({ master_prompt: '', max_loops: 1 });

    // Sync session settings when session changes
    useEffect(() => {
        if (currentSession) {
            setSessionSettings({
                master_prompt: currentSession.master_prompt || '',
                max_loops: currentSession.max_loops || 1
            });
        }
        fetchGlobalRoles();
    }, [currentSession]);

    const handleSaveSessionSettings = async () => {
        if (!currentSession) return;
        try {
            await updateSession(currentSession.id, sessionSettings);
            await refreshCurrentSession();
            setIsSettingsOpen(false);
        } catch (e) {
            console.error(e);
            setMsgModalContent('保存会话设置失败');
            setMsgModalOpen(true);
        }
    };

    // Form State
    const [formData, setFormData] = useState<Partial<Role>>({
        name: '',
        system_prompt: '',
        model_provider: 'openai',
        model_name: '',
        use_proxy: false, // Default false
        order_index: (currentSession?.roles.length || 0) + 1,
        is_summarizer: false,
        speak_weight: 1,
        is_private_respondent: false
    });

    if (!currentSession) return null;

    const handleSave = async (roleId?: string) => {
        if (!currentSession) return;

        try {
            if (roleId) {
                // Update
                await updateRole(roleId, formData);
                setEditingRoleId(null);
            } else {
                // Create
                await createRole(currentSession.id, {
                    name: formData.name || 'New Role',
                    system_prompt: formData.system_prompt || '',
                    model_provider: formData.model_provider || 'openai',
                    model_name: formData.model_name || '',
                    use_proxy: formData.use_proxy || false,
                    order_index: formData.order_index || 1,
                    avatar: formData.avatar,
                    is_summarizer: formData.is_summarizer || false,
                    speak_weight: formData.speak_weight || 1,
                    is_private_respondent: formData.is_private_respondent || false
                });
                setIsAdding(false);
            }
            await refreshCurrentSession();
            // Reset form
            setFormData({
                name: '',
                system_prompt: '',
                model_provider: 'openai',
                model_name: '',
                use_proxy: false,
                order_index: (currentSession.roles.length || 0) + 2,
                is_summarizer: false,
                speak_weight: 1,
                is_private_respondent: false
            });
        } catch (e) {
            console.error(e);
            setMsgModalContent('保存角色失败');
            setMsgModalOpen(true);
        }
    };



    const handleAvatarClick = (roleId: string) => {
        setEditingAvatarRoleId(roleId);
        setIsAvatarSelectorOpen(true);
    };

    const handleSelectAvatar = async (filename: string) => {
        if (!editingAvatarRoleId || !currentSession) return;
        try {
            await updateRole(editingAvatarRoleId, { avatar: `/avatars/${filename}` });
            await refreshCurrentSession();
            setIsAvatarSelectorOpen(false);
            setEditingAvatarRoleId(null);
        } catch (e) {
            console.error(e);
            setMsgModalContent('更新头像失败');
            setMsgModalOpen(true);
        }
    };

    const startEdit = (role: Role) => {
        setEditingRoleId(role.id);
        setFormData({
            name: role.name,
            system_prompt: role.system_prompt,
            model_provider: role.model_provider,
            model_name: role.model_name,
            use_proxy: role.use_proxy,
            order_index: role.order_index,
            is_summarizer: role.is_summarizer,
            speak_weight: role.speak_weight,
            is_private_respondent: role.is_private_respondent
        });
        setIsAdding(false);
    };

    const [deleteRoleModalOpen, setDeleteRoleModalOpen] = useState(false);
    const [roleToDelete, setRoleToDelete] = useState<string | null>(null);

    const handleDelete = (roleId: string) => {
        setRoleToDelete(roleId);
        setDeleteRoleModalOpen(true);
    };

    const confirmDeleteRole = async () => {
        if (roleToDelete) {
            await deleteRole(roleToDelete);
            await refreshCurrentSession();
            setDeleteRoleModalOpen(false);
            setRoleToDelete(null);
        }
    };

    const [saveTemplateModalOpen, setSaveTemplateModalOpen] = useState(false);
    const [roleToSave, setRoleToSave] = useState<Role | null>(null);

    const saveToGlobal = (role: Role) => {
        setRoleToSave(role);
        setSaveTemplateModalOpen(true);
    };

    const confirmSaveToGlobal = async () => {
        if (roleToSave) {
            await createGlobalRole({
                name: roleToSave.name,
                system_prompt: roleToSave.system_prompt,
                model_provider: roleToSave.model_provider,
                model_name: roleToSave.model_name,
                avatar: roleToSave.avatar
            } as any);
            setSaveTemplateModalOpen(false);
            setRoleToSave(null);
        }
    };

    const importFromGlobal = (templateId: string) => {
        const template = globalRoles.find((r: any) => r.id === templateId);
        if (template) {
            setFormData(prev => ({
                ...prev,
                name: template.name,
                system_prompt: template.system_prompt,
                model_provider: template.model_provider,
                model_name: template.model_name
            }));
        }
    };

    return (
        <div style={{ padding: '20px', overflowY: 'auto', height: '100%' }}>
            {/* ... (Previous Header Code) ... */}
            <div style={{ marginBottom: '30px', background: 'var(--bg-primary)', padding: '20px', borderRadius: '8px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <h2 style={{ fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <SettingsIcon size={16} /> 会议全局设定
                        </h2>
                        <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                            <span style={{ marginRight: '15px' }}>最大轮次: <strong>{currentSession.max_loops}</strong></span>
                            <span>总纲领: {currentSession.master_prompt ? '已设置' : '未设置'}</span>
                        </div>
                    </div>
                    <button onClick={() => setIsSettingsOpen(true)} style={{ fontSize: '13px', padding: '6px 12px', background: 'var(--bg-tertiary)', borderRadius: '6px', color: 'var(--text-primary)' }}>
                        编辑设定
                    </button>
                </div>
            </div>

            {/* Demo Guide Overlay - Step 1 */}
            {useStore.getState().demoGuideStep === 1 && currentSession.is_demo && (
                <div style={{
                    marginBottom: '20px', padding: '15px', background: 'linear-gradient(90deg, #ff9a9e 0%, #fecfef 99%)',
                    borderRadius: '8px', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    boxShadow: '0 4px 15px rgba(255, 154, 158, 0.4)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '30px', height: '30px', background: 'rgba(255,255,255,0.2)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>1</div>
                        <div>
                            <div style={{ fontWeight: 600, color: '#333' }}>实战演示模式已加载 (1/2)</div>
                            <div style={{ fontSize: '13px', opacity: 0.9, color: '#444' }}>这里已为您预设好了 3 位 AI 角色。请点击上方的 <strong style={{ textDecoration: 'underline' }}>对话 (Chat)</strong> 标签页开始演示。</div>
                        </div>
                    </div>
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 600 }}>角色管理</h2>
                <button
                    onClick={() => {
                        setIsAdding(true);
                        setEditingRoleId(null);
                        const randomAvatar = avatars.length > 0 ? `/avatars/${avatars[Math.floor(Math.random() * avatars.length)]}` : '';
                        setFormData({
                            name: '',
                            system_prompt: '',
                            model_provider: 'openai',
                            model_name: '',
                            use_proxy: false,
                            order_index: (currentSession?.roles.length || 0) + 1,
                            avatar: randomAvatar,
                            is_summarizer: false,
                            speak_weight: 1,
                            is_private_respondent: false
                        });
                    }}
                    style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'var(--accent-color)', color: 'white', padding: '6px 12px', borderRadius: '6px' }}
                >
                    <Plus size={16} /> 添加角色
                </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                {currentSession.roles.sort((a, b) => a.order_index - b.order_index).map(role => (
                    <div key={role.id} style={{
                        background: 'var(--bg-primary)',
                        padding: '15px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        boxShadow: 'var(--shadow-sm)'
                    }}>
                        {editingRoleId === role.id ? (
                            <RoleForm
                                data={formData}
                                settings={settings}
                                globalRoles={globalRoles}
                                onImport={importFromGlobal}
                                onChange={setFormData}
                                onSave={() => handleSave(role.id)}
                                onCancel={() => setEditingRoleId(null)}
                            />
                        ) : (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <div
                                            onClick={() => handleAvatarClick(role.id)}
                                            style={{
                                                width: 40, height: 40, background: '#eee', borderRadius: '50%',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                overflow: 'hidden', cursor: 'pointer', position: 'relative', flexShrink: 0
                                            }}
                                            title="点击修改头像"
                                        >
                                            {role.avatar ?
                                                <img src={role.avatar} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span style={{ fontSize: '12px' }}>User</span></div>
                                            }
                                            <div style={{ position: 'absolute', bottom: 0, right: 0, width: '12px', height: '12px', background: 'var(--accent-color)', borderRadius: '50%', border: '2px solid white' }}></div>
                                        </div>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <span style={{ fontWeight: 600, fontSize: '16px' }}>{role.name}</span>
                                                <span style={{ fontSize: '12px', background: '#eee', padding: '2px 6px', borderRadius: '4px', color: '#666' }}>{role.model_provider}/{role.model_name}</span>
                                                {role.use_proxy && (
                                                    <span style={{ fontSize: '10px', background: '#dbeafe', color: '#1e40af', padding: '2px 4px', borderRadius: '4px', border: '1px solid #93c5fd' }}>Proxy</span>
                                                )}
                                                <span style={{ fontSize: '12px', color: '#999' }}>#{role.order_index}</span>
                                            </div>
                                            <p style={{ marginTop: '4px', fontSize: '13px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', lineHeight: '1.4' }}>
                                                {role.system_prompt.slice(0, 100)}{role.system_prompt.length > 100 && '...'}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <Tooltip content="保存为全局模板">
                                        <button onClick={() => saveToGlobal(role)} className="icon-btn" style={{ color: 'var(--accent-color)' }}>
                                            <Upload size={16} />
                                        </button>
                                    </Tooltip>
                                    <Tooltip content="编辑角色">
                                        <button onClick={() => startEdit(role)} className="icon-btn">
                                            <Edit2 size={16} />
                                        </button>
                                    </Tooltip>
                                    <Tooltip content="删除角色">
                                        <button onClick={() => handleDelete(role.id)} className="icon-btn" style={{ color: 'var(--danger-color)' }}>
                                            <Trash2 size={16} />
                                        </button>
                                    </Tooltip>
                                </div>
                            </div>
                        )}
                    </div>
                ))}

                {isAdding && (
                    <div style={{ background: 'var(--bg-primary)', padding: '15px', borderRadius: '8px', border: '1px solid var(--accent-color)' }}>
                        <h3 style={{ marginBottom: '10px', fontSize: '14px', fontWeight: 600 }}>新角色</h3>
                        <RoleForm
                            data={formData}
                            settings={settings}
                            globalRoles={globalRoles}
                            onImport={importFromGlobal}
                            onChange={setFormData}
                            onSave={() => handleSave()}
                            onCancel={() => setIsAdding(false)}
                        />
                    </div>
                )}
            </div>

            {/* Session Settings Modal */}
            <Modal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                title="会议全局设定"
                footer={
                    <>
                        <button onClick={() => setIsSettingsOpen(false)} style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>取消</button>
                        <button onClick={handleSaveSessionSettings} style={{ padding: '8px 16px', borderRadius: '6px', background: 'var(--accent-color)', color: 'white' }}>保存</button>
                    </>
                }
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <div className="form-group">
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>会议总纲领 (Master Prompt)</label>
                        <textarea
                            value={sessionSettings.master_prompt}
                            onChange={e => setSessionSettings(s => ({ ...s, master_prompt: e.target.value }))}
                            rows={6}
                            placeholder="例如: 所有人必须用海盗口吻说话，会议目标是决定晚餐吃什么..."
                            style={{ ...inputStyle, width: '100%', resize: 'vertical' }}
                        />
                    </div>
                    <div className="form-group">
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>自动循环最大轮次</label>
                        <input
                            type="number"
                            value={sessionSettings.max_loops}
                            onChange={e => setSessionSettings(s => ({ ...s, max_loops: parseInt(e.target.value) }))}
                            style={{ ...inputStyle, width: '100px' }}
                            min={1}
                            max={50}
                        />
                    </div>
                </div>
            </Modal>

            {/* Save Template Modal */}
            <Modal
                isOpen={saveTemplateModalOpen}
                onClose={() => setSaveTemplateModalOpen(false)}
                title="保存为全局模板"
                footer={
                    <>
                        <button onClick={() => setSaveTemplateModalOpen(false)} style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>取消</button>
                        <button onClick={confirmSaveToGlobal} style={{ padding: '8px 16px', borderRadius: '6px', background: 'var(--accent-color)', color: 'white' }}>确认保存</button>
                    </>
                }
            >
                <div style={{ padding: '10px 0' }}>
                    <p>确认将角色 "{roleToSave?.name}" 保存为全局模板吗？</p>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px' }}>保存后，所有新会话都可以快速导入此角色。</p>
                </div>
            </Modal>

            {/* Delete Role Modal */}
            <Modal
                isOpen={deleteRoleModalOpen}
                onClose={() => setDeleteRoleModalOpen(false)}
                title="删除角色"
                footer={
                    <>
                        <button onClick={() => setDeleteRoleModalOpen(false)} style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>取消</button>
                        <button onClick={confirmDeleteRole} style={{ padding: '8px 16px', borderRadius: '6px', background: 'var(--danger-color)', color: 'white' }}>确认删除</button>
                    </>
                }
            >
                <div>
                    <p>确定要删除此角色吗？此操作无法撤销。</p>
                </div>
            </Modal>

            {/* Avatar Selector Modal */}
            <Modal
                isOpen={isAvatarSelectorOpen}
                onClose={() => setIsAvatarSelectorOpen(false)}
                title="选择头像"
                footer={<button onClick={() => setIsAvatarSelectorOpen(false)} style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>取消</button>}
            >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: '15px', maxHeight: '400px', overflowY: 'auto', padding: '10px' }}>
                    {avatars.length === 0 ? (
                        <div style={{ gridColumn: '1/-1', textAlign: 'center', color: 'var(--text-secondary)', padding: '20px' }}>
                            没有找到头像文件，请检查 public/avatars 文件夹
                        </div>
                    ) : (
                        avatars.map(file => (
                            <div
                                key={file}
                                onClick={() => handleSelectAvatar(file)}
                                style={{
                                    cursor: 'pointer', borderRadius: '8px', overflow: 'hidden', border: '2px solid transparent',
                                    aspectRatio: '1/1',
                                    transition: 'all 0.2s'
                                }}
                                onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent-color)'}
                                onMouseLeave={e => e.currentTarget.style.borderColor = 'transparent'}
                            >
                                <img src={`/avatars/${file}`} alt={file} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                        ))
                    )}
                </div>
            </Modal>

            {/* Generic Message Modal */}
            <Modal
                isOpen={msgModalOpen}
                onClose={() => setMsgModalOpen(false)}
                title="提示"
                footer={<button onClick={() => setMsgModalOpen(false)} style={{ padding: '8px 16px', borderRadius: '6px', background: 'var(--accent-color)', color: 'white' }}>确定</button>}
            >
                <p>{msgModalContent}</p>
            </Modal>
        </div >
    );
};

const RoleForm = ({ data, onChange, onSave, onCancel, settings, globalRoles, onImport }: any) => {
    const [shake, setShake] = useState(false);
    const [errors, setErrors] = useState<{ [key: string]: boolean }>({});

    const validateAndSave = () => {
        const newErrors: { [key: string]: boolean } = {};
        if (!data.name) newErrors.name = true;
        if (!data.model_name) newErrors.model_name = true;
        if (!data.system_prompt) newErrors.system_prompt = true;
        
        // Validate speak_weight range
        const speakWeight = data.speak_weight || 1;
        if (speakWeight < 1 || speakWeight > 5) {
            newErrors.speak_weight = true;
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            setShake(true);
            setTimeout(() => setShake(false), 500); // Reset shake
        } else {
            setErrors({});
            onSave();
        }
    };

    const handleChange = (e: any) => {
        const { name, value, type, checked } = e.target;
        onChange((prev: any) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : 
                   (name === 'order_index' ? parseInt(value) : 
                   (name === 'speak_weight' ? parseInt(value) : value))
        }));
        // Clear error on change
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: false }));
        }
    };

    const handleModelChange = (value: string) => {
        onChange((prev: any) => ({ ...prev, model_name: value }));
        if (errors.model_name) setErrors(prev => ({ ...prev, model_name: false }));
    };

    const availableModels = settings?.available_models?.[data.model_provider || 'openai'] || [];

    return (
        <div className={shake ? 'shake' : ''} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* Import Template Dropdown */}
            {globalRoles && globalRoles.length > 0 && (
                <div style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>从模板导入:</span>
                    <select
                        onChange={(e) => { if (e.target.value) onImport(e.target.value) }}
                        style={{ ...inputStyle, padding: '4px' }}
                        value=""
                    >
                        <option value="">选择模板...</option>
                        {globalRoles.map((r: any) => (
                            <option key={r.id} value={r.id}>{r.name} ({r.model_name})</option>
                        ))}
                    </select>
                </div>
            )}

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>
                    <input
                        name="name"
                        placeholder="角色名称"
                        value={data.name}
                        onChange={handleChange}
                        style={{ ...inputStyle, borderColor: errors.name ? 'red' : 'var(--border-color)', width: '100%' }}
                    />
                    {errors.name && <span style={{ fontSize: '10px', color: 'red' }}>请输入名称</span>}
                </div>
                <input name="order_index" type="number" placeholder="顺序" value={data.order_index} onChange={handleChange} style={{ ...inputStyle, width: '80px' }} />
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <select name="model_provider" value={data.model_provider} onChange={handleChange} style={{ ...inputStyle, flex: '0 0 120px' }}>
                    <option value="openai">OpenAI</option>
                    <option value="deepseek">DeepSeek</option>
                    <option value="openrouter">OpenRouter</option>
                </select>

                {/* Model Selector */}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    {availableModels.length > 0 ? (
                        <SearchableSelect
                            options={availableModels}
                            value={data.model_name}
                            onChange={handleModelChange}
                            placeholder="选择模型..."
                            style={{ borderColor: errors.model_name ? 'red' : undefined }}
                        />
                    ) : (
                        <input
                            name="model_name"
                            placeholder={availableModels.length === 0 ? "未验证API，请手动输入模型ID" : "模型名称"}
                            value={data.model_name}
                            onChange={handleChange}
                            style={{ ...inputStyle, borderColor: errors.model_name ? 'red' : 'var(--border-color)' }}
                        />
                    )}
                    {errors.model_name && <span style={{ fontSize: '10px', color: 'red' }}>请选择或输入模型</span>}
                </div>
            </div>

            {/* Proxy Checkbox */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 4px' }}>
                <input
                    type="checkbox"
                    id="use_proxy"
                    name="use_proxy"
                    checked={data.use_proxy || false}
                    onChange={handleChange}
                />
                <label htmlFor="use_proxy" style={{ fontSize: '13px', color: 'var(--text-primary)', cursor: 'pointer' }}>使用代理 (Use Proxy)</label>
            </div>

            {/* Summarizer Checkbox */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 4px' }}>
                <input
                    type="checkbox"
                    id="is_summarizer"
                    name="is_summarizer"
                    checked={data.is_summarizer || false}
                    onChange={handleChange}
                />
                <label htmlFor="is_summarizer" style={{ fontSize: '13px', color: 'var(--text-primary)', cursor: 'pointer' }}>
                    总结者角色（仅在最后一轮发言）
                </label>
            </div>

            {/* Speak Weight Slider */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    发言权重: {data.speak_weight || 1}
                </label>
                <input
                    type="range"
                    name="speak_weight"
                    min="1"
                    max="5"
                    value={data.speak_weight || 1}
                    onChange={handleChange}
                    style={{ 
                        width: '100%',
                        accentColor: errors.speak_weight ? 'red' : 'var(--accent-color)'
                    }}
                />
                <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                    权重越高，该角色可连续发言次数越多
                </div>
                {errors.speak_weight && <span style={{ fontSize: '10px', color: 'red' }}>权重必须在1-5之间</span>}
            </div>

            {/* Private Respondent Checkbox */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 4px' }}>
                <input
                    type="checkbox"
                    id="is_private_respondent"
                    name="is_private_respondent"
                    checked={data.is_private_respondent || false}
                    onChange={handleChange}
                />
                <label htmlFor="is_private_respondent" style={{ fontSize: '13px', color: 'var(--text-primary)', cursor: 'pointer' }}>
                    私密响应者（能读取锚点后的用户插话）
                </label>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
                <textarea
                    name="system_prompt"
                    placeholder="角色人设 / System Prompt..."
                    value={data.system_prompt}
                    onChange={handleChange}
                    rows={3}
                    style={{ ...inputStyle, resize: 'vertical', borderColor: errors.system_prompt ? 'red' : 'var(--border-color)' }}
                />
                {errors.system_prompt && <span style={{ fontSize: '10px', color: 'red' }}>请输入提示词</span>}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '5px' }}>
                <button onClick={onCancel} style={{ fontSize: '12px' }}>取消</button>
                <button onClick={validateAndSave} style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'var(--accent-color)', color: 'white', padding: '4px 12px', borderRadius: '4px' }}>
                    <Save size={14} /> 保存
                </button>
            </div>
        </div>
    );
};

const inputStyle = {
    flex: 1,
    padding: '8px',
    borderRadius: '4px',
    border: '1px solid var(--border-color)',
    background: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    fontSize: '13px'
};
