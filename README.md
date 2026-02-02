# AI队开大会 - Neural Conference

多AI角色循环对话系统

## 功能特点

- 🎭 多角色管理：支持配置多个AI角色，每个角色可设置独立的系统提示词、模型提供商和模型
- 🔄 智能循环对话：角色按设定顺序自动轮流发言，支持设置最大循环轮数
- 🎯 上下文隔离：普通角色只能看到锚点消息及之前的历史，私密响应者可接收用户私密指令
- 📡 实时流式传输：使用SSE技术实现AI回复的实时流式显示
- 🎨 现代化界面：React + TypeScript前端，支持Markdown渲染

## 技术架构

- **后端**: FastAPI + SQLAlchemy + SQLite
- **前端**: React + TypeScript + Vite
- **打包**: PyInstaller（单文件可执行程序）
- **通信**: HTTP API + Server-Sent Events

## 支持的AI服务

- OpenAI (GPT-3.5, GPT-4等)
- DeepSeek (deepseek-chat, deepseek-coder)
- OpenRouter (访问多种开源模型)

## 安装运行

### 开发环境

1. 安装Python依赖：
```bash
cd backend
pip install -r requirements.txt
```

2. 安装前端依赖：
```bash
cd frontend
npm install
```

3. 构建前端：
```bash
npm run build
```

4. 运行程序：
```bash
python run.py
```

### 打包发布

```bash
# 构建前端
cd frontend
npm run build

# 打包后端
python -m PyInstaller AI开大会.spec --clean --noconfirm
```

## 配置说明

程序首次运行时需要配置AI服务的API密钥：

1. 点击设置按钮
2. 填入对应服务的API密钥
3. 可选择配置代理服务器
4. 点击验证按钮测试连接

## 使用方法

1. 创建新会话
2. 配置AI角色（名称、头像、系统提示词、模型等）
3. 设置最大循环轮数
4. 发送消息启动对话
5. AI角色将按顺序自动循环对话

## 开源协议

MIT License

## 技术支持

如有问题请提交Issue或联系开发者。