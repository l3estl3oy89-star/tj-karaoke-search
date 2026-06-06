"use client";

import React from "react";
import { BottomNav } from "@/components/BottomNav";
import { SongCard } from "@/components/SongCard";
import { EmptyState } from "@/components/EmptyState";
import { useFavorites } from "@/hooks/useFavorites";

export default function FavoritesPage() {
  const { favorites, isLoaded, toggleFavorite } = useFavorites();

  return (
    <main className="flex-1 flex flex-col p-4">
      {/* Header section */}
      <header className="py-6 text-center">
        <h1 className="text-2xl font-black tracking-tight text-white flex items-center justify-center gap-2">
          ⭐ 나의 <span className="text-amber-400">즐겨찾기</span>
        </h1>
        <p className="text-xs text-neutral-500 mt-1">
          자주 부르는 노래 목록
        </p>
      </header>

      {/* List items */}
      <section className="flex-1 overflow-y-auto no-scrollbar pb-8">
        {!isLoaded ? (
          <div className="space-y-3 w-full max-w-md mx-auto">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="bg-neutral-900/50 border border-neutral-800/80 rounded-2xl p-4 flex items-center justify-between animate-pulse"
              >
                <div className="flex-1 space-y-2">
                  <div className="h-5 bg-neutral-800 rounded w-24"></div>
                  <div className="h-4 bg-neutral-800 rounded w-48"></div>
                </div>
                <div className="w-10 h-10 bg-neutral-800 rounded-xl"></div>
              </div>
            ))}
          </div>
        ) : favorites.length === 0 ? (
          <EmptyState type="no-favorites" />
        ) : (
          <div className="space-y-3 w-full max-w-md mx-auto">
            {favorites.map((song) => (
              <SongCard
                key={song.id}
                id={song.id}
                tjNumber={song.tjNumber}
                title={song.title}
                artist={song.artist}
                isFavorite={true}
                onToggleFavorite={() => toggleFavorite(song)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Bottom Nav Bar */}
      <BottomNav activeTab="favorites" />
    </main>
  );
}
