"use client";

import React, { useState, useEffect, useRef } from "react";
import { SearchBar } from "@/components/SearchBar";
import { SearchResultList } from "@/components/SearchResultList";
import { BottomNav } from "@/components/BottomNav";
import { useDebounce } from "@/hooks/useDebounce";
import { useFavorites } from "@/hooks/useFavorites";
import { SongSearchResult } from "@/types/song";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 300);
  const [songs, setSongs] = useState<SongSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();
  
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const fetchSongs = async () => {
      const trimmed = debouncedQuery.trim();
      if (!trimmed) {
        setSongs([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);

      // Cancel previous request if still running
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        
        if (!response.ok) {
          throw new Error("Failed to fetch songs");
        }

        const data = await response.json();
        setSongs(data.items || []);
      } catch (err: any) {
        if (err.name !== "AbortError") {
          console.error("Fetch error:", err);
          setSongs([]);
        }
      } finally {
        if (controller === abortControllerRef.current) {
          setIsLoading(false);
        }
      }
    };

    fetchSongs();

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [debouncedQuery]);

  return (
    <main className="flex-1 flex flex-col p-4">
      {/* Header section */}
      <header className="py-6 text-center">
        <h1 className="text-2xl font-black tracking-tight text-white flex items-center justify-center gap-2">
          🎙️ TJ <span className="text-amber-400">코인노래방</span> 검색기
        </h1>
        <p className="text-xs text-neutral-500 mt-1">
          제목 또는 가수로 TJ 번호를 검색하세요
        </p>
      </header>

      {/* Search Input */}
      <section className="mb-6 sticky top-0 bg-[#111111]/95 backdrop-blur-md py-2 z-10">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="노래 제목, 가수 입력..."
        />
      </section>

      {/* Search Result List */}
      <section className="flex-1 overflow-y-auto no-scrollbar pb-8">
        <SearchResultList
          songs={songs}
          isLoading={isLoading}
          hasQuery={query.trim().length > 0}
          isFavorite={isFavorite}
          onToggleFavorite={toggleFavorite}
        />
      </section>

      {/* Bottom Nav Bar */}
      <BottomNav activeTab="search" />
    </main>
  );
}
