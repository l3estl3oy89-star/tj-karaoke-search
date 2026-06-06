import React from "react";
import Link from "next/link";
import { Search, Heart } from "lucide-react";

interface BottomNavProps {
  activeTab: "search" | "favorites";
}

export function BottomNav({ activeTab }: BottomNavProps) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-neutral-950/80 backdrop-blur-lg border-t border-neutral-900 px-6 pb-safe-bottom">
      <div className="max-w-md mx-auto h-16 flex items-center justify-around">
        <Link
          href="/"
          className={`flex flex-col items-center justify-center w-20 h-full transition-colors ${
            activeTab === "search"
              ? "text-amber-400 font-semibold"
              : "text-neutral-500 hover:text-neutral-300"
          }`}
        >
          <Search className="w-5 h-5 mb-1" />
          <span className="text-xs">검색</span>
        </Link>
        <Link
          href="/favorites"
          className={`flex flex-col items-center justify-center w-20 h-full transition-colors ${
            activeTab === "favorites"
              ? "text-amber-400 font-semibold"
              : "text-neutral-500 hover:text-neutral-300"
          }`}
        >
          <Heart className="w-5 h-5 mb-1" />
          <span className="text-xs">즐겨찾기</span>
        </Link>
      </div>
    </nav>
  );
}
