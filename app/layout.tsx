import type { Metadata, Viewport } from "next";
import { Noto_Serif_SC, Geist_Mono } from "next/font/google";
import "./globals.css";

const notoSerifSC = Noto_Serif_SC({
  variable: "--font-noto-serif-sc",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "画境 - 个人创作空间",
  description:
    "收集触动你的图像和文字，整理自己的作品与创作笔记。",
  keywords: ["艺术", "创作", "灵感", "绘画", "油画", "作品集"],
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${notoSerifSC.variable} ${geistMono.variable} h-full antialiased bg-background`}
    >
      <body className="min-h-full flex font-sans">{children}</body>
    </html>
  );
}
