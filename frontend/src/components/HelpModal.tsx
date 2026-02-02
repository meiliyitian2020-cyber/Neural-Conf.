import React, { useState } from 'react';
import { Modal } from './ui/Modal';
import { Copy, Check, BookOpen, MessageSquare } from 'lucide-react';

interface HelpModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
    const [copied, setCopied] = useState(false);

    const metaPrompt = `我正在使用一个名为 "Neural Conf" 的多智能体协作系统。
请帮我设计一套【这里填写你的任务，例如：TikTok广告文案生成 / Python代码审查 / 雅思口语陪练】的配置方案。

请严格按照以下 3 点逻辑进行设计，并以清晰的列表格式输出：

1. **会议总纲 (Master Prompt)**
   - 设定共同的目标、语言规则（如：中文讨论，英文输出）和核心原则。

2. **角色配置 (建议 2-3 个角色，必须有严格的顺序)**
   - **Order 1 (策略/引导者):** 负责分析需求，制定方向。
     - *System Prompt:* 详细描述其思考逻辑。
   - **Order 2 (执行者/创作者):** 负责根据 Order 1 的指示进行具体产出。
     - *System Prompt:* 描述其技能特点（如：擅长俚语、擅长代码优化）。
   - **Order 3 (审核者/优化者):** 负责检查 Order 2 的产出并给出最终稿。
     - *System Prompt:* 描述其审核标准（如：安全红线、运行效率）。

3. **推荐模型**
   - 为每个角色推荐适合的模型（如 DeepSeek 适合逻辑，Claude 适合写作）。

请直接给出可以复制的内容。`;

    const handleCopy = () => {
        navigator.clipboard.writeText(metaPrompt);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="使用指南 & 提示词助手"
            width="700px"
            footer={<button onClick={onClose} style={{ padding: '8px 16px', borderRadius: '6px', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}>关闭指南</button>}
        >
            <div style={{ maxHeight: '60vh', overflowY: 'auto', paddingRight: '10px' }}>

                {/* Section 1: Quick Start */}
                <div style={{ marginBottom: '25px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                        <BookOpen size={18} color="var(--accent-color)" /> 核心概念
                    </h3>
                    <div style={{ background: 'var(--bg-secondary)', padding: '15px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <ul style={{ margin: 0, paddingLeft: '20px', lineHeight: '1.6', fontSize: '14px', color: 'var(--text-primary)' }}>
                            <li style={{ marginBottom: '8px' }}>
                                <strong>自动循环 (Auto Loop)</strong>:
                                点击“开始循环”后，系统会严格按照角色设定的 <strong>顺序 (Order)</strong> 依次让 AI 发言。
                                <br /><span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>顺序 1 → 顺序 2 → 顺序 3 → 顺序 1 ... 直到达到最大轮次。</span>
                            </li>
                            <li style={{ marginBottom: '8px' }}>
                                <strong>上下文记忆 (Context)</strong>:
                                每个角色在发言时，都能看到<strong>之前所有的历史聊天记录</strong>。
                                <br /><span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Order 2 的角色会自动根据 Order 1 的发言进行配合，无需手动复制粘贴。</span>
                            </li>
                            <li style={{ marginBottom: '8px' }}>
                                <strong>会议总纲 (Master Prompt)</strong>:
                                这是最高的指令。无论角色人设如何，都必须遵守总纲的规则（如“全程使用法语”）。
                            </li>
                        </ul>
                    </div>
                </div>

                {/* Section 2: AI Assistant */}
                <div>
                    <h3 style={{ fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                        <MessageSquare size={18} color="var(--accent-color)" /> 让 AI 帮你写设定 (Meta-Prompt)
                    </h3>
                    <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                        不知道怎么写？直接把下面这段话复制发给 <strong>DeepSeek / ChatGPT / Claude</strong>，让它们帮你完成设定！
                    </p>

                    <div style={{ position: 'relative', background: '#1e1e1e', color: '#d4d4d4', padding: '15px', borderRadius: '8px', fontFamily: 'monospace', fontSize: '13px', border: '1px solid #333' }}>
                        <button
                            onClick={handleCopy}
                            style={{
                                position: 'absolute', top: '10px', right: '10px',
                                display: 'flex', alignItems: 'center', gap: '6px',
                                background: copied ? 'var(--success-color)' : 'rgba(255,255,255,0.1)',
                                color: 'white', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', transition: 'all 0.2s'
                            }}
                        >
                            {copied ? <Check size={14} /> : <Copy size={14} />}
                            {copied ? '已复制' : '复制提示词'}
                        </button>
                        <pre style={{ whiteSpace: 'pre-wrap', margin: 0, fontFamily: 'inherit' }}>
                            {metaPrompt}
                        </pre>
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                        * 记得把【】里的内容替换成你想要的主题。
                    </p>
                </div>

            </div>
        </Modal>
    );
};
