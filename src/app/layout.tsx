import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TJ 노래방 번호 검색기",
  description: "코인노래방에서 한 손으로 빠르게 찾고 저장하는 TJ 노래 번호 검색 서비스",
  keywords: ["TJ노래방", "노래방번호", "코인노래방", "노래검색", "즐겨찾기"],
  authors: [{ name: "Antigravity" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
  }: Readonly<{
    children: React.ReactNode;
  }>) {
  return (
    <html lang="ko" className="h-full scroll-smooth">
      <body className="h-full bg-neutral-950 flex justify-center overflow-x-hidden">
        {/* Mobile viewport wrapper container */}
        <div className="w-full max-w-md min-h-full bg-[#111111] text-white flex flex-col relative shadow-2xl border-x border-neutral-900 pb-20">
          {children}
        </div>
      </body>
    </html>
  );
}
