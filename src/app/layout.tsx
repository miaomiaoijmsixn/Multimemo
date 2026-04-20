import type { Metadata } from 'next';
import './globals.css';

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
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
