# 项目上下文

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4 + Morandi 色系自定义主题
- **AI 集成**: coze-coding-dev-sdk (LLM / ASR / S3Storage)
- **数据库**: Supabase (PostgreSQL, RLS 公开读写)
- **存储**: S3 兼容对象存储 (图片 + 音频)

## 项目概述

Plog（图片日记）制作网站，核心流程：上传多图 → 录音 → AI 语音转文字/润色 → 多风格排版叠加 → 保存下载。

## 目录结构

```
├── public/                    # 静态资源
├── scripts/                   # 构建与启动脚本
├── src/
│   ├── app/
│   │   ├── page.tsx           # 首页（渲染 PlogApp）
│   │   ├── memories/          # 「我的记忆」页面
│   │   │   └── page.tsx       # 卡片式展示已保存 Plog + 音频播放
│   │   ├── layout.tsx         # 全局布局
│   │   ├── globals.css        # Morandi 主题 + 自定义动画
│   │   └── api/
│   │       ├── transcribe/    # ASR 语音转文字（POST base64/URL）
│   │       ├── polish/        # LLM 文本润色（SSE 流式）
│   │       ├── save-plog/     # 图片+音频上传 S3 + 元数据存 Supabase
│   │       └── plogs/         # GET 列表 + DELETE 删除
│   ├── components/
│   │   ├── PlogApp.tsx        # 核心客户端组件（图片/录音/Canvas/风格/导航）
│   │   └── ui/                # Shadcn UI 组件库
│   ├── storage/
│   │   └── database/
│   │       ├── shared/schema.ts  # plogs 表定义 (Drizzle ORM)
│   │       └── supabase-client.ts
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
- **保存下载**: Canvas 导出 PNG → S3 上传(图片+音频) → Supabase 存元数据 → fetch+blob 下载

### 我的记忆页面 (`src/app/memories/page.tsx`)

- **列表展示**: 从 `/api/plogs` 获取已保存 Plog，卡片式布局
- **音频播放**: 点击卡片右下角播放按钮播放录音，带播放状态指示
- **删除**: 支持删除记录（同时删除 S3 文件和数据库记录）
- **导航**: 返回首页按钮，首页 Header 有入口跳转到记忆页

### API 路由

| 路由 | 方法 | 功能 |
|------|------|------|
| `/api/transcribe` | POST | 语音转文字（ASRClient, 支持 base64/URL） |
| `/api/polish` | POST | 文本润色（LLMClient, SSE 流式, 4 种风格 prompt） |
| `/api/save-plog` | POST | 图片+音频上传 S3 + 元数据写入 Supabase |
| `/api/plogs` | GET | 获取已保存 Plog 列表（含签名 URL） |
| `/api/plogs` | DELETE | 删除 Plog 记录 + S3 文件 |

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
