import { useState, useEffect } from "react";
import { FavoriteSong, SongSearchResult } from "@/types/song";

const FAVORITES_KEY = "tj-favorites-v1";

export function useFavorites() {
  const [favorites, setFavorites] = useState<FavoriteSong[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load favorites from LocalStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(FAVORITES_KEY);
      if (stored) {
        setFavorites(JSON.parse(stored));
      }
    } catch (error) {
      console.error("Failed to load favorites from localStorage:", error);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Sync to LocalStorage when favorites state changes
  const saveFavorites = (newFavorites: FavoriteSong[]) => {
    setFavorites(newFavorites);
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(newFavorites));
    } catch (error) {
      console.error("Failed to save favorites to localStorage:", error);
    }
  };

  const addFavorite = (song: Omit<SongSearchResult, "matchType">) => {
    const exists = favorites.some((fav) => fav.id === song.id || fav.tjNumber === song.tjNumber);
    if (exists) return;

    const newFav: FavoriteSong = {
      id: song.id,
      tjNumber: song.tjNumber,
      title: song.title,
      artist: song.artist,
      addedAt: new Date().toISOString(),
    };

    // New favorites added at the top
    saveFavorites([newFav, ...favorites]);
  };

  const removeFavorite = (songId: string) => {
    const updated = favorites.filter((fav) => fav.id !== songId);
    saveFavorites(updated);
  };

  const isFavorite = (songId: string) => {
    return favorites.some((fav) => fav.id === songId);
  };

  const toggleFavorite = (song: Omit<SongSearchResult, "matchType">) => {
    if (isFavorite(song.id)) {
      removeFavorite(song.id);
    } else {
      addFavorite(song);
    }
  };

  return {
    favorites,
    isLoaded,
    addFavorite,
    removeFavorite,
    isFavorite,
    toggleFavorite,
  };
}
