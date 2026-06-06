import React from "react";
import { Star } from "lucide-react";
import { MatchType } from "@/types/song";

interface SongCardProps {
  id: string;
  tjNumber: string;
  title: string;
  artist: string;
  matchType?: MatchType;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

export function SongCard({
  tjNumber,
  title,
  artist,
  matchType,
  isFavorite,
  onToggleFavorite,
}: SongCardProps) {
  return (
    <div className="relative overflow-hidden bg-neutral-900 border border-neutral-800 rounded-2xl p-4 flex items-center justify-between gap-4 transition-all duration-200 hover:border-neutral-700 active:scale-[0.98] shadow-md group">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
          <span className="text-xl font-black text-amber-400 tracking-wider">
            TJ {tjNumber}
          </span>
          {matchType && (
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              matchType === "title" 
                ? "bg-amber-400/10 text-amber-400 border border-amber-400/20" 
                : "bg-neutral-800 text-neutral-400 border border-neutral-700"
            }`}>
              {matchType === "title" ? "제목 일치" : "가수 일치"}
            </span>
          )}
        </div>
        
        <h4 className="text-base font-bold text-white mb-0.5 truncate leading-tight">
          {title}
        </h4>
        <p className="text-sm text-neutral-400 truncate leading-tight">
          {artist}
        </p>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite();
        }}
        className={`flex-shrink-0 p-3 rounded-xl transition-all duration-200 ${
          isFavorite
            ? "bg-amber-400/10 text-amber-400"
            : "bg-neutral-800 text-neutral-500 hover:text-neutral-300"
        }`}
        aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
      >
        <Star className={`w-5 h-5 ${isFavorite ? "fill-amber-400" : ""}`} />
      </button>
    </div>
  );
}
