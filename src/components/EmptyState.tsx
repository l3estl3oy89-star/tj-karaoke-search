import React from "react";
import { Music, Search, HeartOff } from "lucide-react";

type EmptyStateType = "welcome" | "no-results" | "no-favorites";

interface EmptyStateProps {
  type: EmptyStateType;
}

export function EmptyState({ type }: EmptyStateProps) {
  if (type === "welcome") {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center px-4">
        <Music className="w-16 h-16 text-neutral-600 mb-4 animate-pulse" />
        <h3 className="text-lg font-semibold text-neutral-200 mb-1">
          TJ 노래방 검색기
        </h3>
        <p className="text-sm text-neutral-400 max-w-xs leading-relaxed">
          노래 제목, 가수 일부를 입력하여 쉽고 빠르게 노래방 번호를 찾아보세요.
        </p>
      </div>
    );
  }

  if (type === "no-results") {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center px-4">
        <Search className="w-16 h-16 text-neutral-600 mb-4" />
        <h3 className="text-lg font-semibold text-neutral-200 mb-1">
          검색 결과가 없어요
        </h3>
        <p className="text-sm text-neutral-400 max-w-xs leading-relaxed">
          철자를 확인하거나 다른 단어로 검색해 보세요.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center px-4">
      <HeartOff className="w-16 h-16 text-neutral-600 mb-4" />
      <h3 className="text-lg font-semibold text-neutral-200 mb-1">
        아직 즐겨찾기한 노래가 없어요
      </h3>
      <p className="text-sm text-neutral-400 max-w-xs leading-relaxed">
        검색창에서 자주 부르는 노래를 찾아 별표(★)를 눌러 추가해 보세요.
      </p>
    </div>
  );
}
