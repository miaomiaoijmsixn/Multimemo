import type { Metadata } from 'next';
import './globals.css';
import { Inspector } from 'react-dev-inspector';

export const metadata: Metadata = {
  title: 'Plog · 图片日记',
  description: '用声音记录每一帧，AI 润色排版，生成你的图片日记',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">
        <Inspector>
          {children}
        </Inspector>
      </body>
    </html>
  );
}
