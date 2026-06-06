export type MatchType = "title" | "artist";

export type SongSearchResult = {
  id: string;
  tjNumber: string;
  title: string;
  artist: string;
  matchType: MatchType;
};

export type FavoriteSong = {
  id: string;
  tjNumber: string;
  title: string;
  artist: string;
  addedAt: string;
};
