# 项目上下文

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4 + Morandi 色系自定义主题
- **AI 集成**: coze-coding-dev-sdk (LLM / ASR / S3Storage)

## 项目概述

Plog（图片日记）制作网站，核心流程：上传多图 → 录音 → AI 语音转文字/润色 → 多风格排版叠加 → 保存下载。

## 目录结构

```
├── public/                    # 静态资源
├── scripts/                   # 构建与启动脚本
├── src/
│   ├── app/
│   │   ├── page.tsx           # 首页（渲染 PlogApp）
│   │   ├── layout.tsx         # 全局布局
│   │   ├── globals.css        # Morandi 主题 + 自定义动画
│   │   └── api/
│   │       ├── transcribe/    # ASR 语音转文字（POST base64/URL）
│   │       ├── polish/        # LLM 文本润色（SSE 流式）
│   │       └── save-plog/     # 图片上传 S3 + 签名 URL 下载
│   ├── components/
│   │   ├── PlogApp.tsx        # 核心客户端组件（图片/录音/Canvas/风格）
│   │   └── ui/                # Shadcn UI 组件库
│   ├── hooks/
│   ├── lib/
│   │   └── utils.ts
│   └── server.ts
├── next.config.ts
├── package.json
└── tsconfig.json
```

## 核心功能模块

### PlogApp 组件 (`src/components/PlogApp.tsx`)

- **图片管理**: 多图上传、缩略图切换、删除、导航
- **录音**: MediaRecorder API → WAV 格式转换 → ASR 转文字
- **AI 润色**: LLM SSE 流式输出，4 种风格（童趣手写/文艺清新/简约现代/复古胶片）
- **Canvas 渲染**: 图片 + 文字叠加，支持 Google Fonts（ZCOOL KuaiLe / Noto Serif SC 等）
- **保存下载**: Canvas 导出 PNG → S3 上传 → fetch+blob 下载

### API 路由

| 路由 | 方法 | 功能 |
|------|------|------|
| `/api/transcribe` | POST | 语音转文字（ASRClient, 支持 base64/URL） |
| `/api/polish` | POST | 文本润色（LLMClient, SSE 流式, 4 种风格 prompt） |
| `/api/save-plog` | POST | 图片上传 S3 + 生成签名下载 URL |

### UI 主题

- 莫兰迪色系（低饱和暖色调）
- 4 种文字风格对应不同字体/颜色/背景渐变
- 圆角、阴影、毛玻璃等极简设计元素

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。

## 开发规范

### 编码规范

- 默认按 TypeScript `strict` 心智写代码；禁止隐式 `any` 和 `as any`
- 函数参数、返回值、事件对象使用前应有明确类型
- 清理未使用的变量和导入

### next.config 配置规范

- 配置的路径不要写死绝对路径，必须使用动态拼接

### Hydration 问题防范

1. 严禁在 JSX 渲染逻辑中直接使用 typeof window、Date.now()、Math.random()
2. 必须使用 'use client' + useEffect + useState 确保动态内容仅在客户端渲染
3. 禁止使用 head 标签，优先使用 metadata
4. 三方 CSS/字体通过 globals.css @import 引入

### 录音格式注意

- MediaRecorder 输出 webm/opus，ASR 只支持 WAV/MP3/OGG/M4A
- 必须在客户端将录音转为 WAV 格式再发送到 /api/transcribe

### Canvas 字体加载

- Google Fonts 通过 globals.css @import 加载（使用 .cn 域名）
- Canvas 渲染前需等待 `document.fonts.ready`
