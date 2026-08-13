# DESIGN.md - Multimemo 梦核风格

## 品牌与视觉方向
- 风格：梦核（Dreamcore），柔和蓝调，毛玻璃质感，轻盈梦幻
- 氛围：治愈、温柔、安静、回忆感

## Design Tokens

### 色彩
- 主色：#5C93D8（柔和蓝）
- 深色：#33507A（深蓝文字/图标激活态）
- 辅助蓝：#8FB3E6, #4F86CC, #A9C8F2, #7FAEE0, #B9D1F0
- 页面背景渐变：radial-gradient(circle at 20% 10%, #eaf3ff, transparent 55%), radial-gradient(circle at 85% 85%, #cfe3fb, transparent 50%), linear-gradient(160deg, #dbe8fb, #c9deff 45%, #a9c8f2 75%, #8fb3e6)
- 卡片背景：rgba(255, 255, 255, 0.6) 毛玻璃
- CTA按钮渐变：linear-gradient(120deg, #5C93D8, #33507A)
- 分割线：#DCE8F5
- 文字色：#33507A（深）/ #4A72AB（中）/ rgba(51,80,122,0.4)（浅/禁用）

### 圆角
- 卡片：20px
- 按钮：14px（胶囊形）
- 小标签：100px（胶囊形）
- 上传区：24px

### 阴影
- 卡片：0 8px 20px rgba(90, 130, 180, 0.14)
- 毛玻璃：backdrop-filter: blur(18px) saturate(160%)
- 云朵顶篷：0 14px 34px rgba(90, 130, 190, 0.35)

### 字体
- 主字体：Noto Serif SC（思源宋体），SimSun fallback
- 标题：19px bold
- Tab 标签：10px

### 动效
- 星光闪烁：sparkleTwinkle 2.4-3.6s ease-in-out
- 风铃飘浮：chimeFloat 5s ease-in-out
- 浮窗滑入：sheetUp 0.3s ease-out

## 布局与响应式
- 底部三Tab导航：记忆上传（Upload）/ 记忆风铃（Wind）/ 时光轴（Clock）
- 毛玻璃Header：rgba(255,255,255,0.55) + blur(18px)
- 时光轴：垂直时间线（渐变色圆点），按日分组，日标题含星期+日期
- 记忆风铃：云朵顶篷 + 吊线 + 装饰物件（emoji气泡 + 实体名 + 数量）

## 组件规范
- 情绪标签：10px，圆角胶囊，rgba(143,179,230,0.3) 背景，#2f5f9e 文字
- 实体卡片：50px 圆形气泡，半透明背景 + 白色边框，蓝色阴影
- 上传入口卡片：52px 圆角图标 + 渐变背景
- 上传区域：220px 高，虚线边框（2px dashed rgba(92,147,216,0.35)）
- 记忆风铃浮窗：rgba(245,249,255,0.94) + blur(24px)，圆角28px
- CTA按钮：✦ 珍藏记忆，渐变背景，Noto Serif SC 字体