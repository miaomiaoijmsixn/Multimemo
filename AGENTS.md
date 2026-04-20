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
├── public/
│   ├── fonts/                  # 自定义字体 (字制区喜脉喜欢体、今年也要加油鸭)
│   └── diary-icon.png          # 2.5D日记本图标
├── src/
│   ├── app/
│   │   ├── page.tsx            # 首页 - 我的回忆（时间轴+上传入口）
│   │   ├── create/
│   │   │   └── page.tsx        # Plog制作页（渲染 PlogApp）
│   │   ├── layout.tsx          # 全局布局
│   │   ├── globals.css         # Morandi 主题 + 自定义动画 + @font-face
│   │   └── api/
│   │       ├── transcribe/     # ASR 语音转文字（POST base64/URL）
│   │       ├── polish/         # LLM 文本润色（SSE 流式，4种文本风格）
│   │       ├── emotion/        # LLM 情绪标签生成（POST text → emotion）
│   │       ├── save-plog/      # 图片+音频上传 S3 + 元数据存 Supabase
│   │       └── plogs/          # GET 列表 + DELETE 删除
│   ├── components/
│   │   ├── PlogApp.tsx         # 核心客户端组件（图片/录音/Canvas/风格/拖拽）
│   │   └── ui/                 # Shadcn UI 组件库
│   ├── storage/
│   │   └── database/
│   │       ├── shared/schema.ts   # plogs 表定义 (Drizzle ORM)
│   │       └── supabase-client.ts
│   ├── hooks/
│   └── lib/
│       └── utils.ts
├── next.config.ts
├── package.json
└── tsconfig.json
```

## 核心功能模块

### 首页 - 我的回忆 (`src/app/page.tsx`)

- **上传记忆入口**: 顶部2.5D日记本图标按钮，点击上传照片跳转至制作页
- **时间轴展示**: 按日维度纵向排列，每日照片横向轮播
- **年月筛选**: Header 右侧筛选组件，点击跳转到对应月份
- **情绪标签**: 每张卡片左上角显示AI生成的情绪标签（≤5字）
- **音频播放**: 点击卡片播放按钮播放录音
- **删除**: 支持删除记录（同时删除 S3 文件和数据库记录）

### PlogApp 组件 (`src/components/PlogApp.tsx`)

- **图片管理**: 多图上传、缩略图切换、删除、导航
- **录音**: MediaRecorder API → WAV 格式转换 → ASR 转文字
- **文本风格**: 萌萌哒/搞笑女/淡淡的/文艺b（4种润色风格，对应原4种提示词）
- **字体风格**: 文艺(字制区喜脉喜欢体)/可爱(今年也要加油鸭)/古典(宋体)/现代(微软雅黑light)
- **文本编辑**: 用户可在生成文案基础上直接编辑修改
- **文本拖拽**: Canvas上拖拽移动文字位置
- **AI 润色**: LLM SSE 流式输出，修复了双击bug（直接传新style而非依赖stale state）
- **Canvas 渲染**: 图片 + 文字叠加，无背景色，文字阴影保可读
- **保存下载**: Canvas 导出 PNG → S3 上传(图片+音频) → 生成情绪标签 → Supabase 存元数据 → fetch+blob 下载

### API 路由

| 路由 | 方法 | 功能 |
|------|------|------|
| `/api/transcribe` | POST | 语音转文字（ASRClient, 支持 base64/URL） |
| `/api/polish` | POST | 文本润色（LLMClient, SSE 流式, 4种文本风格: cute/funny/light/literary） |
| `/api/emotion` | POST | 情绪标签生成（LLMClient.invoke, 返回≤5字情绪标签） |
| `/api/save-plog` | POST | 图片+音频上传 S3 + 元数据写入 Supabase |
| `/api/plogs` | GET | 获取已保存 Plog 列表（含签名 URL + emotion + fontStyle） |
| `/api/plogs` | DELETE | 删除 Plog 记录 + S3 文件 |

### 数据库字段 (plogs 表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | varchar(36) | UUID 主键 |
| image_key | varchar(512) | S3 图片 key |
| audio_key | varchar(512) | S3 音频 key (可空) |
| raw_text | text | 语音转写原文 |
| polished_text | text | AI 润色后文案 |
| style | varchar(20) | 文本风格 (cute/funny/light/literary) |
| font_style | varchar(20) | 字体风格 (literary/cute/classic/modern) |
| emotion | varchar(20) | 情绪标签 (可空) |
| created_at | timestamp | 创建时间 |

### 自定义字体

- **字制区喜脉喜欢体**: `/public/fonts/ZiZhiQuXiMaiXiHuanTi.ttf` (文艺风格)
- **今年也要加油鸭**: `/public/fonts/JinNianYeYaoJiaYouYa.ttf` (可爱风格)
- 通过 globals.css @font-face 注册，Canvas 通过 font name 引用

### UI 主题

- 莫兰迪色系（低饱和暖色调）
- Canvas 文字：无背景色，50px字号，按字体风格配色+阴影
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
- 自定义字体通过 @font-face 在 globals.css 注册
- Canvas 渲染前需等待 `document.fonts.ready`

### LLMClient 使用注意

- `client.stream()` 返回 AsyncGenerator，用于 SSE 流式输出
- `client.invoke()` 返回 `Promise<LLMResponse>`，用于非流式调用
- 无 `client.chat()` 方法
