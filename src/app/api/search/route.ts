import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SearchSongRow = {
  id: string;
  tj_number: string;
  title: string;
  artist: string;
  match_type: "title" | "artist";
  rank_score: number;
};

export async function GET(request: NextRequest) {
  try {
    const rawQuery = request.nextUrl.searchParams.get("q") ?? "";
    const query = rawQuery.trim().slice(0, 100);

    if (!query) {
      return NextResponse.json({ items: [] });
    }

    const { data, error } = await supabaseAdmin.rpc("search_songs", {
      search_query: query,
      max_results: 30,
    });

    if (error) {
      console.error("[SEARCH_ERROR]", error);
      return NextResponse.json(
        { message: "검색 중 문제가 발생했습니다." },
        { status: 500 }
      );
    }

    const items = ((data ?? []) as SearchSongRow[]).map((song) => ({
      id: song.id,
      tjNumber: song.tj_number,
      title: song.title,
      artist: song.artist,
      matchType: song.match_type,
    }));

    return NextResponse.json(
      { items },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err: any) {
    console.error("[API_ERROR]", err);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
