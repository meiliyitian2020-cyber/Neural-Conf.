import React, { useState, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { X, CheckCircle, Loader2, AlertTriangle, Plus, Trash2, Edit2 } from 'lucide-react';
import { verifyModel, testProxy } from '../lib/api';

import type { Settings, GlobalRole } from '../types';

interface SettingsModalProps {
    onClose: () => void;
}

interface SectionProps {
    title: string;
    children: React.ReactNode;
}

interface InputProps {
    label: string;
    type?: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
}

interface VerifyResult {
    provider: string;
    status: 'success' | 'error';
    msg: string;
    models?: string[];
}

interface VerifyAreaProps {
    verifying: boolean;
    onVerify: () => void;
    result: VerifyResult | null;
}

const Section = ({ title, children }: SectionProps) => (
    <div style={{ padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px', color: 'var(--text-primary)' }}>{title}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>{children}</div>
    </div>
);

const Input = ({ label, type = 'text', value, onChange, placeholder }: InputProps) => (
    <div>
        <label style={{ display: 'block', textTransform: 'none', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>{label}</label>
        <input
            type={type}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={placeholder}
            style={{
                width: '100%', padding: '8px 12px', borderRadius: '6px',
                border: '1px solid var(--border-color)', background: 'var(--bg-primary)',
                color: 'var(--text-primary)', fontSize: '14px'
            }}
        />
    </div>
);

const VerifyArea = ({ verifying, onVerify, result }: VerifyAreaProps) => (
    <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
                onClick={onVerify}
                disabled={verifying}
                style={{
                    fontSize: '12px', padding: '4px 8px', borderRadius: '4px',
                    border: '1px solid var(--accent-color)', color: 'var(--accent-color)', background: 'transparent',
                    display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer'
                }}
            >
                {verifying ? <Loader2 size={12} className="animate-spin" /> : null}
                {verifying ? '验证中...' : '验证 API 连接'}
            </button>
            {result && (
                <span style={{ fontSize: '12px', color: result.status === 'success' ? 'green' : 'red', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    {result.status === 'success' ? <CheckCircle size={12} /> : <AlertTriangle size={12} />}
                    {result.msg}
                </span>
            )}
        </div>

        {/* Model List */}
        {result?.status === 'success' && result.models && (
            <div style={{ marginTop: '8px', maxHeight: '100px', overflowY: 'auto', background: 'rgba(0,0,0,0.05)', padding: '8px', borderRadius: '4px' }}>
                <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>可用模型列表 (已保存):</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {result.models.slice(0, 20).map((m: string) => (
                        <span key={m} style={{ fontSize: '10px', background: 'white', padding: '2px 4px', borderRadius: '2px', border: '1px solid #ddd' }}>{m}</span>
                    ))}
                    {result.models.length > 20 && <span style={{ fontSize: '10px', color: '#666' }}>... (+{result.models.length - 20})</span>}
                </div>
            </div>
        )}
    </div>
);

export const SettingsModal = ({ onClose }: SettingsModalProps) => {
    const { settings, updateSettings, globalRoles, fetchGlobalRoles, createGlobalRole, updateGlobalRole, deleteGlobalRole } = useStore();
    const [localSettings, setLocalSettings] = useState<Partial<Settings>>(settings || {});
    const [activeTab, setActiveTab] = useState<'api' | 'roles'>('api');

    // API Verify State
    const [verifying, setVerifying] = useState<string | null>(null);
    const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);

    // Proxy Test State
    const [isTestingProxy, setIsTestingProxy] = useState(false);
    const [proxyTestResult, setProxyTestResult] = useState<{ status: 'success' | 'error' | null; message: string }>({ status: null, message: '' });

    // Role Edit State
    const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
    const [roleForm, setRoleForm] = useState<Partial<GlobalRole>>({});
    const [isAddingRole, setIsAddingRole] = useState(false);

    useEffect(() => {
        if (settings) setLocalSettings(settings);
        fetchGlobalRoles();
    }, [settings]);

    const handleSave = async () => {
        await updateSettings(localSettings);
        onClose();
    };

    const handleVerify = async (provider: string) => {
        // Save current keys first
        await updateSettings(localSettings);

        setVerifying(provider);
        setVerifyResult(null);
        try {
            const res = await verifyModel(provider);
            const models = res.models;

            setVerifyResult({
                provider,
                status: 'success',
                msg: `验证成功！可用模型: ${models.length} 个`,
                models: models
            });

            // Update available_models in settings
            const currentAvailable = localSettings.available_models || {};
            const newSettings = {
                ...localSettings,
                available_models: {
                    ...currentAvailable,
                    [provider]: models
                }
            };
            setLocalSettings(newSettings);
            await updateSettings(newSettings); // Persist immediately

        } catch (e: any) {
            setVerifyResult({
                provider,
                status: 'error',
                msg: `验证失败: ${e.response?.data?.detail || e.message}`
            });
        } finally {
            setVerifying(null);
        }
    };

    // Role Handlers
    const handleSaveRole = async () => {
        if (editingRoleId) {
            await updateGlobalRole(editingRoleId, roleForm);
            setEditingRoleId(null);
        } else {
            await createGlobalRole({
                name: roleForm.name || 'New Role',
                system_prompt: roleForm.system_prompt || '',
                model_provider: roleForm.model_provider || 'openai',
                model_name: roleForm.model_name || 'gpt-3.5-turbo',
                avatar: roleForm.avatar
            } as any);
            setIsAddingRole(false);
        }
        setRoleForm({});
        fetchGlobalRoles();
    };

    const handleTestProxy = async () => {
        if (!localSettings.proxy_url) {
            setProxyTestResult({ status: 'error', message: '请先填写代理设置' });
            return;
        }
        setIsTestingProxy(true);
        setProxyTestResult({ status: null, message: '' });
        try {
            // Ensure the proxy_url is saved before testing
            await updateSettings(localSettings);
            const res = await testProxy();
            if (res.status === 'ok') {
                setProxyTestResult({ status: 'success', message: '连接成功 (Google)' });
            } else {
                setProxyTestResult({ status: 'error', message: res.message });
            }
        } catch (e: any) {
            setProxyTestResult({ status: 'error', message: e.message || '连接失败' });
        } finally {
            setIsTestingProxy(false);
        }
    };

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
            <div style={{
                background: 'var(--bg-primary)', width: '700px', height: '80vh', maxWidth: '90vw',
                borderRadius: '12px', padding: '24px', display: 'flex', flexDirection: 'column',
                boxShadow: '0 4px 20px rgba(0,0,0,0.2)', overflow: 'hidden'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <div style={{ display: 'flex', gap: '20px', alignItems: 'baseline' }}>
                        <h2 style={{ fontSize: '20px', fontWeight: 600 }}>全局设置</h2>
                        <div style={{ display: 'flex', gap: '10px', fontSize: '14px' }}>
                            <span
                                onClick={() => setActiveTab('api')}
                                style={{
                                    cursor: 'pointer',
                                    color: activeTab === 'api' ? 'var(--accent-color)' : 'var(--text-secondary)',
                                    fontWeight: activeTab === 'api' ? 600 : 400,
                                    borderBottom: activeTab === 'api' ? '2px solid var(--accent-color)' : 'none',
                                    paddingBottom: '2px'
                                }}
                            >
                                API 设置
                            </span>
                            <span
                                onClick={() => setActiveTab('roles')}
                                style={{
                                    cursor: 'pointer',
                                    color: activeTab === 'roles' ? 'var(--accent-color)' : 'var(--text-secondary)',
                                    fontWeight: activeTab === 'roles' ? 600 : 400,
                                    borderBottom: activeTab === 'roles' ? '2px solid var(--accent-color)' : 'none',
                                    paddingBottom: '2px'
                                }}
                            >
                                角色模板 (Global Roles)
                            </span>
                        </div>
                    </div>
                    <button onClick={onClose}><X size={20} /></button>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px', paddingRight: '10px', marginTop: '10px', marginBottom: '10px' }}>

                    {activeTab === 'api' && (
                        <>
                            {/* OpenAI */}
                            <Section title="OpenAI">
                                <Input
                                    label="API Key"
                                    type="password"
                                    value={localSettings.openai_api_key || ''}
                                    onChange={v => setLocalSettings(s => ({ ...s, openai_api_key: v }))}
                                />
                                <Input
                                    label="API Base URL (选填)"
                                    placeholder="https://api.openai.com/v1"
                                    value={localSettings.openai_api_base || ''}
                                    onChange={v => setLocalSettings(s => ({ ...s, openai_api_base: v }))}
                                />
                                <VerifyArea
                                    verifying={verifying === 'openai'}
                                    onVerify={() => handleVerify('openai')}
                                    result={verifyResult?.provider === 'openai' ? verifyResult : null}
                                />
                            </Section>

                            {/* DeepSeek */}
                            <Section title="DeepSeek">
                                <Input
                                    label="API Key"
                                    type="password"
                                    value={localSettings.deepseek_api_key || ''}
                                    onChange={v => setLocalSettings(s => ({ ...s, deepseek_api_key: v }))}
                                />
                                <Input
                                    label="API Base URL (选填)"
                                    placeholder="https://api.deepseek.com"
                                    value={localSettings.deepseek_api_base || ''}
                                    onChange={v => setLocalSettings(s => ({ ...s, deepseek_api_base: v }))}
                                />
                                <VerifyArea
                                    verifying={verifying === 'deepseek'}
                                    onVerify={() => handleVerify('deepseek')}
                                    result={verifyResult?.provider === 'deepseek' ? verifyResult : null}
                                />
                            </Section>

                            {/* OpenRouter */}
                            <Section title="OpenRouter">
                                <Input
                                    label="API Key"
                                    type="password"
                                    value={localSettings.openrouter_api_key || ''}
                                    onChange={v => setLocalSettings(s => ({ ...s, openrouter_api_key: v }))}
                                />
                                <Input
                                    label="API Base URL (选填)"
                                    placeholder="https://openrouter.ai/api/v1"
                                    value={localSettings.openrouter_api_base || ''}
                                    onChange={v => setLocalSettings(s => ({ ...s, openrouter_api_base: v }))}
                                />
                                <VerifyArea
                                    verifying={verifying === 'openrouter'}
                                    onVerify={() => handleVerify('openrouter')}
                                    result={verifyResult?.provider === 'openrouter' ? verifyResult : null}
                                />
                            </Section>

                            {/* Network */}
                            <Section title="网络设置">
                                <Input
                                    label="HTTP 代理 (Proxy URL)"
                                    placeholder="http://127.0.0.1:7890"
                                    value={localSettings.proxy_url || ''}
                                    onChange={v => setLocalSettings(s => ({ ...s, proxy_url: v }))}
                                />
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                                    <button
                                        onClick={handleTestProxy}
                                        disabled={isTestingProxy}
                                        style={{
                                            fontSize: '12px', padding: '4px 8px', borderRadius: '4px',
                                            border: '1px solid var(--accent-color)', color: 'var(--accent-color)', background: 'transparent',
                                            display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer'
                                        }}
                                    >
                                        {isTestingProxy ? <Loader2 size={12} className="animate-spin" /> : null}
                                        {isTestingProxy ? '测试中...' : '测试连接'}
                                    </button>
                                    {proxyTestResult.status && (
                                        <span style={{ fontSize: '12px', color: proxyTestResult.status === 'success' ? 'green' : 'red', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                            {proxyTestResult.status === 'success' ? <CheckCircle size={12} /> : <AlertTriangle size={12} />}
                                            {proxyTestResult.message}
                                        </span>
                                    )}
                                </div>
                            </Section>

                        </>
                    )}

                    {activeTab === 'roles' && (
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '10px' }}>
                                <button
                                    onClick={() => { setIsAddingRole(true); setEditingRoleId(null); setRoleForm({}); }}
                                    style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', padding: '6px 12px', background: 'var(--accent-color)', color: 'white', borderRadius: '4px' }}
                                >
                                    <Plus size={14} /> 新增模板
                                </button>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {(isAddingRole || editingRoleId) && (
                                    <div style={{ padding: '15px', border: '1px solid var(--accent-color)', borderRadius: '8px', background: 'var(--bg-secondary)' }}>
                                        <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                                            <input
                                                placeholder="角色名称"
                                                value={roleForm.name || ''}
                                                onChange={e => setRoleForm(f => ({ ...f, name: e.target.value }))}
                                                style={{ flex: 1, padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)' }}
                                            />
                                            <select
                                                value={roleForm.model_provider || 'openai'}
                                                onChange={e => setRoleForm(f => ({ ...f, model_provider: e.target.value }))}
                                                style={{ padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)' }}
                                            >
                                                <option value="openai">OpenAI</option>
                                                <option value="deepseek">DeepSeek</option>
                                                <option value="openrouter">OpenRouter</option>
                                            </select>
                                            <input
                                                placeholder="模型名称"
                                                value={roleForm.model_name || ''}
                                                onChange={e => setRoleForm(f => ({ ...f, model_name: e.target.value }))}
                                                style={{ flex: 1, padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)' }}
                                            />
                                        </div>
                                        <textarea
                                            placeholder="System Prompt..."
                                            value={roleForm.system_prompt || ''}
                                            onChange={e => setRoleForm(f => ({ ...f, system_prompt: e.target.value }))}
                                            rows={3}
                                            style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)', marginBottom: '10px', resize: 'vertical' }}
                                        />
                                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                                            <button onClick={() => { setIsAddingRole(false); setEditingRoleId(null); }} style={{ padding: '4px 8px', fontSize: '12px' }}>取消</button>
                                            <button onClick={handleSaveRole} style={{ padding: '4px 8px', fontSize: '12px', background: 'var(--accent-color)', color: 'white', borderRadius: '4px' }}>保存</button>
                                        </div>
                                    </div>
                                )}

                                {globalRoles.map(role => (
                                    <div key={role.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '14px' }}>{role.name}</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{role.model_provider} / {role.model_name}</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '300px' }}>
                                                {role.system_prompt}
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button onClick={() => { setEditingRoleId(role.id); setRoleForm(role); setIsAddingRole(false); }}><Edit2 size={14} /></button>
                                            <button onClick={() => deleteGlobalRole(role.id)} style={{ color: 'red' }}><Trash2 size={14} /></button>
                                        </div>
                                    </div>
                                ))}
                                {globalRoles.length === 0 && !isAddingRole && (
                                    <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px', padding: '20px' }}>暂无角色模板</div>
                                )}
                            </div>
                        </div>
                    )}

                </div>

                <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                    <button onClick={onClose} style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>取消</button>
                    {activeTab === 'api' && (
                        <button onClick={handleSave} style={{ padding: '8px 24px', borderRadius: '6px', background: 'var(--accent-color)', color: 'white', fontWeight: 500 }}>保存设置</button>
                    )}
                </div>
            </div>
        </div>
    );
};
