import React from "react";
import { SongSearchResult } from "@/types/song";
import { SongCard } from "./SongCard";
import { EmptyState } from "./EmptyState";

interface SearchResultListProps {
  songs: SongSearchResult[];
  isLoading: boolean;
  hasQuery: boolean;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (song: SongSearchResult) => void;
}

export function SearchResultList({
  songs,
  isLoading,
  hasQuery,
  isFavorite,
  onToggleFavorite,
}: SearchResultListProps) {
  if (isLoading) {
    return (
      <div className="space-y-3 w-full max-w-md mx-auto">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="bg-neutral-900/50 border border-neutral-800/80 rounded-2xl p-4 flex items-center justify-between animate-pulse"
          >
            <div className="flex-1 space-y-2">
              <div className="h-5 bg-neutral-800 rounded w-24"></div>
              <div className="h-4 bg-neutral-800 rounded w-48"></div>
              <div className="h-3 bg-neutral-800 rounded w-32"></div>
            </div>
            <div className="w-10 h-10 bg-neutral-800 rounded-xl"></div>
          </div>
        ))}
      </div>
    );
  }

  if (!hasQuery) {
    return <EmptyState type="welcome" />;
  }

  if (songs.length === 0) {
    return <EmptyState type="no-results" />;
  }

  return (
    <div className="space-y-3 w-full max-w-md mx-auto">
      {songs.map((song) => (
        <SongCard
          key={song.id}
          id={song.id}
          tjNumber={song.tjNumber}
          title={song.title}
          artist={song.artist}
          matchType={song.matchType}
          isFavorite={isFavorite(song.id)}
          onToggleFavorite={() => onToggleFavorite(song)}
        />
      ))}
    </div>
  );
}
