import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Perception Lab — Computer Use & 空间智能',
  description: 'AI 感知层革命：Computer Use / 空间智能 / 世界模型 / VLA',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
