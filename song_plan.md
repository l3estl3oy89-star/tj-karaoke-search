# TJ 노래방 번호 검색 웹 서비스 세부 구현 계획

## 0. 최종 구조

```text
사용자 모바일 브라우저
        ↓
Vercel 배포 Next.js 웹
        ↓
Next.js API Route /api/search
        ↓
Supabase PostgreSQL
        ↓
songs 테이블 검색
```

즐겨찾기는 서버에 저장하지 않고 브라우저 `LocalStorage`에 저장한다.

```text
검색 데이터: Supabase
즐겨찾기 데이터: LocalStorage
배포: Vercel
프론트/백엔드: Next.js
```

---

# 1. 기술 스택

## Frontend

- Next.js App Router
- TypeScript
- Tailwind CSS
- React Hooks
- LocalStorage

## Backend

- Next.js Route Handler
- Supabase JS Client
- Supabase PostgreSQL

## Deployment

- Vercel

---

# 2. 핵심 기능 범위

## MVP 포함 기능

- TJ 노래방 번호 검색
- 노래 제목 검색
- 가수명 검색
- 가사 내용 검색
- 검색 결과 표시
  - TJ 번호
  - 제목
  - 가수
  - 일치 유형: 제목 / 가수 / 가사
- 즐겨찾기 추가
- 즐겨찾기 삭제
- 즐겨찾기 목록 확인
- 모바일 웹 최적화

## MVP 제외 기능

- 로그인
- KY 번호
- 앱 설치
- 관리자 페이지
- 사용자 제보
- 친구 공유
- 추천 기능
- 오프라인 검색

---

# 3. 프로젝트 생성

## 3.1 Next.js 프로젝트 생성

```bash
npx create-next-app@latest tj-karaoke-search \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir
```

```bash
cd tj-karaoke-search
```

## 3.2 Supabase 패키지 설치

```bash
npm install @supabase/supabase-js
```

선택 사항:

```bash
npm install lucide-react
```

아이콘을 쓰고 싶으면 `lucide-react`를 사용한다.

---

# 4. 폴더 구조

```text
src/
  app/
    page.tsx
    favorites/
      page.tsx
    api/
      search/
        route.ts
    layout.tsx
    globals.css

  components/
    SearchBar.tsx
    SearchResultList.tsx
    SongCard.tsx
    FavoriteButton.tsx
    BottomNav.tsx
    EmptyState.tsx

  hooks/
    useDebounce.ts
    useFavorites.ts

  lib/
    supabaseAdmin.ts
    storage.ts

  types/
    song.ts
```

---

# 5. Supabase 구현 계획

## 5.1 Supabase 프로젝트 생성

1. Supabase 접속
2. 새 프로젝트 생성
3. 프로젝트 리전은 가능하면 한국 사용자와 가까운 지역 선택
4. Database Password 저장
5. Project URL과 Service Role Key 확인

주의:

```text
Service Role Key는 절대 브라우저에 노출하면 안 된다.
NEXT_PUBLIC_ 접두사를 붙이면 안 된다.
```

---

# 6. Supabase DB 스키마

Supabase SQL Editor에서 아래 SQL을 실행한다.

```sql
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create or replace function public.normalize_text(input text)
returns text
language sql
immutable
as $$
  select trim(
    regexp_replace(
      regexp_replace(lower(coalesce(input, '')), '[[:punct:]]+', ' ', 'g'),
      '[[:space:]]+', ' ', 'g'
    )
  );

$$;

create or replace function public.compact_text(input text)
returns text
language sql
immutable
as $$
  select regexp_replace(public.normalize_text(input), '[[:space:]]+', '', 'g');

$$;

create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),

  tj_number text not null unique,
  title text not null,
  artist text not null default '',
  lyrics_search_text text not null default '',

  normalized_title text generated always as (public.normalize_text(title)) stored,
  normalized_artist text generated always as (public.normalize_text(artist)) stored,
  normalized_lyrics text generated always as (public.normalize_text(lyrics_search_text)) stored,

  compact_title text generated always as (public.compact_text(title)) stored,
  compact_artist text generated always as (public.compact_text(artist)) stored,
  compact_lyrics text generated always as (public.compact_text(lyrics_search_text)) stored,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;

$$;

drop trigger if exists trg_songs_updated_at on public.songs;

create trigger trg_songs_updated_at
before update on public.songs
for each row
execute function public.set_updated_at();

create index if not exists songs_normalized_title_trgm_idx
on public.songs using gin (normalized_title gin_trgm_ops);

create index if not exists songs_compact_title_trgm_idx
on public.songs using gin (compact_title gin_trgm_ops);

create index if not exists songs_normalized_artist_trgm_idx
on public.songs using gin (normalized_artist gin_trgm_ops);

create index if not exists songs_compact_artist_trgm_idx
on public.songs using gin (compact_artist gin_trgm_ops);

create index if not exists songs_normalized_lyrics_trgm_idx
on public.songs using gin (normalized_lyrics gin_trgm_ops);

create index if not exists songs_compact_lyrics_trgm_idx
on public.songs using gin (compact_lyrics gin_trgm_ops);
```

---

# 7. 검색 함수 구현

Supabase SQL Editor에서 실행한다.

```sql
create or replace function public.search_songs(
  search_query text,
  max_results integer default 30
)
returns table (
  id uuid,
  tj_number text,
  title text,
  artist text,
  match_type text,
  rank_score real
)
language sql
stable
security invoker
set search_path = public
as $$
  with params as (
    select
      public.normalize_text(search_query) as nq,
      public.compact_text(search_query) as cq,
      least(greatest(coalesce(max_results, 30), 1), 30) as lim
  ),
  scored as (
    select
      s.id,
      s.tj_number,
      s.title,
      s.artist,

      case
        when s.normalized_title = p.nq or s.compact_title = p.cq then 'title'
        when s.normalized_artist = p.nq or s.compact_artist = p.cq then 'artist'
        when s.normalized_title like '%' || p.nq || '%'
          or s.compact_title like '%' || p.cq || '%' then 'title'
        when s.normalized_artist like '%' || p.nq || '%'
          or s.compact_artist like '%' || p.cq || '%' then 'artist'
        when length(p.nq) >= 2 and (
          s.normalized_lyrics like '%' || p.nq || '%'
          or s.compact_lyrics like '%' || p.cq || '%'
        ) then 'lyrics'
        else null
      end as match_type,

      (
        case
          when s.normalized_title = p.nq or s.compact_title = p.cq then 100
          when s.normalized_title like p.nq || '%'
            or s.compact_title like p.cq || '%' then 90
          when s.normalized_title like '%' || p.nq || '%'
            or s.compact_title like '%' || p.cq || '%' then 80
          when s.normalized_artist = p.nq or s.compact_artist = p.cq then 70
          when s.normalized_artist like '%' || p.nq || '%'
            or s.compact_artist like '%' || p.cq || '%' then 60
          when length(p.nq) >= 2 and (
            s.normalized_lyrics like '%' || p.nq || '%'
            or s.compact_lyrics like '%' || p.cq || '%'
          ) then 40
          else 0
        end
        + greatest(
          similarity(s.normalized_title, p.nq),
          similarity(s.compact_title, p.cq)
        ) * 10
        + greatest(
          similarity(s.normalized_artist, p.nq),
          similarity(s.compact_artist, p.cq)
        ) * 5
      )::real as rank_score

    from public.songs s
    cross join params p
    where p.nq <> ''
      and (
        s.normalized_title like '%' || p.nq || '%'
        or s.compact_title like '%' || p.cq || '%'
        or s.normalized_artist like '%' || p.nq || '%'
        or s.compact_artist like '%' || p.cq || '%'
        or (
          length(p.nq) >= 2 and (
            s.normalized_lyrics like '%' || p.nq || '%'
            or s.compact_lyrics like '%' || p.cq || '%'
          )
        )
      )
  )
  select
    id,
    tj_number,
    title,
    artist,
    match_type,
    rank_score
  from scored
  where match_type is not null
  order by
    case match_type
      when 'title' then 1
      when 'artist' then 2
      when 'lyrics' then 3
      else 4
    end,
    rank_score desc,
    title asc
  limit (select lim from params);

$$;
```

---

# 8. Supabase 보안 설정

브라우저에서 Supabase를 직접 호출하지 않고, Vercel의 API Route를 통해서만 검색한다.

```sql
alter table public.songs enable row level security;

revoke all on table public.songs from anon;
revoke all on table public.songs from authenticated;

revoke all on function public.search_songs(text, integer) from public;
revoke all on function public.search_songs(text, integer) from anon;
revoke all on function public.search_songs(text, integer) from authenticated;

grant execute on function public.search_songs(text, integer) to service_role;
```

핵심 원칙:

```text
클라이언트 → Supabase 직접 접근 금지
클라이언트 → Vercel API → Supabase 접근
```

---

# 9. 데이터 준비

## 9.1 CSV 형식

```csv
tj_number,title,artist,lyrics_search_text
12345,노래 제목,가수명,가사 검색용 텍스트
```

중요:

- `tj_number`는 필수
- `title`은 필수
- `artist`는 가능하면 필수
- `lyrics_search_text`는 없어도 됨
- 가사 원문은 화면에 노출하지 않음
- 저작권 문제가 있으므로 가사 데이터는 라이선스 확인 필요

## 9.2 Import 방법

Supabase Dashboard에서:

```text
Table Editor
→ songs 테이블
→ Import data from CSV
→ tj_number, title, artist, lyrics_search_text 매핑
```

주의:

```text
normalized_title
normalized_artist
normalized_lyrics
compact_title
compact_artist
compact_lyrics
```

이 컬럼들은 자동 생성 컬럼이므로 CSV에서 넣지 않는다.

---

# 10. Vercel 환경 변수

로컬 `.env.local` 파일 생성:

```env
SUPABASE_URL=https://프로젝트ID.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

주의:

```text
SUPABASE_SERVICE_ROLE_KEY 앞에 NEXT_PUBLIC_ 붙이지 말 것.
```

Vercel에도 동일하게 등록한다.

```text
Vercel Project
→ Settings
→ Environment Variables
→ SUPABASE_URL
→ SUPABASE_SERVICE_ROLE_KEY
```

---

# 11. Supabase Admin Client 구현

`src/lib/supabaseAdmin.ts`

```ts
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error("Missing SUPABASE_URL");
}

if (!serviceRoleKey) {
  throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
}

export const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
```

---

# 12. 검색 API 구현

`src/app/api/search/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SearchSongRow = {
  id: string;
  tj_number: string;
  title: string;
  artist: string;
  match_type: "title" | "artist" | "lyrics";
  rank_score: number;
};

export async function GET(request: NextRequest) {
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
}
```

API 응답에는 가사 데이터를 절대 포함하지 않는다.

---

# 13. 타입 정의

`src/types/song.ts`

```ts
export type MatchType = "title" | "artist" | "lyrics";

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
```

---

# 14. 즐겨찾기 구현 계획

## 14.1 LocalStorage Key

```ts
const FAVORITES_KEY = "tj-favorites-v1";
```

## 14.2 저장 구조

```json
[
  {
    "id": "uuid",
    "tjNumber": "12345",
    "title": "노래 제목",
    "artist": "가수명",
    "addedAt": "2026-06-06T12:00:00.000Z"
  }
]
```

## 14.3 기능

`useFavorites` hook에서 담당한다.

```text
favorites
addFavorite(song)
removeFavorite(songId)
isFavorite(songId)
toggleFavorite(song)
```

## 14.4 규칙

- 중복 저장 금지
- 최근 추가한 노래가 위로 오도록 정렬
- 새로고침해도 유지
- 다른 기기와 동기화하지 않음

---

# 15. 화면 구현 계획

## 15.1 메인 검색 페이지 `/`

구성:

```text
상단 제목
검색창
검색 결과
하단 네비게이션
```

검색 UX:

```text
입력 후 300ms debounce
검색어 없으면 API 호출 안 함
검색 중 로딩 표시
결과 없으면 빈 상태 표시
검색 결과는 최대 30개
```

검색 결과 카드:

```text
TJ 12345
노래 제목
가수명
제목 일치 / 가수 일치 / 가사 일치
☆ 즐겨찾기
```

## 15.2 즐겨찾기 페이지 `/favorites`

구성:

```text
즐겨찾기 목록
TJ 번호
제목
가수
삭제 버튼
하단 네비게이션
```

빈 상태 문구:

```text
아직 즐겨찾기한 노래가 없어요.
검색해서 자주 부르는 노래를 추가해보세요.
```

---

# 16. 프론트엔드 구현 순서

## 16.1 `useDebounce` 구현

검색어 입력 후 바로 API를 호출하지 않고 300ms 기다린다.

```text
검색어 입력
→ 300ms 대기
→ /api/search?q=검색어 호출
```

## 16.2 검색 요청 구현

메인 페이지에서:

```text
query state
debouncedQuery
loading state
error state
items state
```

흐름:

```text
검색어 입력
→ debouncedQuery 변경
→ fetch /api/search
→ 결과 저장
→ SongCard 목록 렌더링
```

## 16.3 이전 요청 취소

사용자가 빠르게 입력할 때 이전 요청은 `AbortController`로 취소한다.

```text
아이
아이유
아이유 밤
아이유 밤편지
```

이런 식으로 빠르게 입력해도 마지막 검색만 반영되게 한다.

---

# 17. UI 스타일 방향

## 모바일 우선

코인노래방 안에서 쓰는 상황 기준:

```text
검색창 크게
TJ 번호 크게
버튼 크게
다크모드
한 손 조작 가능
```

## 추천 색상

```text
배경: #111111
카드: #1E1E1E
메인 텍스트: #FFFFFF
보조 텍스트: #A3A3A3
포인트 컬러: #FFCC00
삭제 컬러: #FF4D4F
```

## 하단 네비게이션

```text
[검색] [즐겨찾기]
```

---

# 18. Vercel 배포 계획

## 18.1 GitHub 업로드

```bash
git init
git add .
git commit -m "Initial TJ karaoke search MVP"
git branch -M main
git remote add origin https://github.com/계정/tj-karaoke-search.git
git push -u origin main
```

## 18.2 Vercel 프로젝트 연결

1. Vercel 접속
2. Add New Project
3. GitHub 저장소 선택
4. Framework Preset: Next.js
5. Environment Variables 등록
6. Deploy

## 18.3 Vercel 환경 변수

```text
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
```

## 18.4 배포 후 확인

```text
https://배포주소.vercel.app
```

확인할 것:

- 메인 페이지 접속 가능
- 검색 API 정상 동작
- 검색 결과 표시
- 즐겨찾기 저장
- 새로고침 후 즐겨찾기 유지
- 모바일 브라우저에서 UI 정상

---

# 19. 개발 일정 예시

## 1일차: Supabase 세팅

- Supabase 프로젝트 생성
- songs 테이블 생성
- 검색 함수 생성
- 인덱스 생성
- 테스트 CSV import
- SQL에서 search_songs 직접 테스트

완료 기준:

```sql
select * from public.search_songs('아이유', 30);
```

위 쿼리 실행 시 결과가 나와야 한다.

---

## 2일차: Next.js API 구현

- Next.js 프로젝트 생성
- Supabase admin client 구현
- `/api/search` 구현
- API 응답 확인
- 에러 처리 구현

완료 기준:

```text
/api/search?q=아이유
```

호출 시 JSON 결과가 나와야 한다.

---

## 3일차: 검색 UI 구현

- 검색창 구현
- debounce 구현
- 검색 결과 카드 구현
- 로딩 상태 구현
- 결과 없음 상태 구현
- 모바일 UI 정리

완료 기준:

```text
모바일 브라우저에서 검색어 입력 후 TJ 번호 확인 가능
```

---

## 4일차: 즐겨찾기 구현

- useFavorites hook 구현
- 검색 결과에서 즐겨찾기 추가
- 즐겨찾기 페이지 구현
- 삭제 기능 구현
- 새로고침 유지 확인

완료 기준:

```text
검색 → 즐겨찾기 추가 → 즐겨찾기 페이지 확인 → 새로고침 후 유지
```

---

## 5일차: 배포 및 QA

- GitHub push
- Vercel 배포
- 환경 변수 등록
- 모바일 테스트
- 검색 성능 확인
- 가사 미노출 확인

완료 기준:

```text
실제 URL로 접속해서 검색과 즐겨찾기 사용 가능
```

---

# 20. 테스트 체크리스트

## 검색 테스트

- [ ] 제목으로 검색된다.
- [ ] 가수명으로 검색된다.
- [ ] 가사 일부로 검색된다.
- [ ] 공백이 있어도 검색된다.
- [ ] 검색어가 비어 있으면 API 호출하지 않는다.
- [ ] 결과가 없을 때 안내 문구가 나온다.
- [ ] 가사 원문이 응답에 포함되지 않는다.
- [ ] 검색 결과는 최대 30개만 나온다.

## 즐겨찾기 테스트

- [ ] 검색 결과에서 즐겨찾기 추가 가능
- [ ] 중복 추가 방지
- [ ] 즐겨찾기 삭제 가능
- [ ] 새로고침 후 유지
- [ ] 브라우저 LocalStorage에 저장 확인

## 모바일 테스트

- [ ] iPhone Safari 정상
- [ ] Android Chrome 정상
- [ ] 검색창 터치 편함
- [ ] TJ 번호가 크게 보임
- [ ] 버튼 터치 영역 충분함

## 보안 테스트

- [ ] `SUPABASE_SERVICE_ROLE_KEY`가 브라우저 번들에 포함되지 않음
- [ ] API 응답에 `lyrics_search_text` 없음
- [ ] Supabase anon key로 songs 테이블 직접 조회 불가
- [ ] 긴 검색어 입력 시 서버 에러 없음

---

# 21. 운영 시 주의사항

## 가사 데이터

가사 데이터는 저작권 이슈가 크다.

MVP 원칙:

```text
가사 원문 화면 표시 금지
API 응답에 가사 포함 금지
라이선스 없는 가사 데이터 사용 주의
```

가능하면 처음에는 제목/가수 검색 위주로 오픈하고, 가사 검색은 데이터 권리 문제가 정리된 뒤 공개하는 것이 안전하다.

## 검색 품질

한국어 검색은 완벽한 형태소 검색보다 부분 문자열 검색이 MVP에 적합하다.

현재 방식:

```text
normalized_title
normalized_artist
normalized_lyrics
compact_title
compact_artist
compact_lyrics
```

이 구조로 다음 검색을 지원한다.

```text
사건의 지평선
사건의지평선
윤하
가사 일부
```

## 성능

데이터가 많아지면 가사 검색 인덱스가 커질 수 있다.

느려질 경우 개선 방향:

```text
1. 가사 검색 최소 글자 수를 3글자 이상으로 변경
2. 검색 결과 캐싱 시간 증가
3. 가사 검색을 별도 테이블로 분리
4. Meilisearch 또는 Typesense 도입
```

---

# 22. 최종 완료 기준

MVP 완료 조건:

- [ ] Vercel URL로 접속 가능
- [ ] 제목으로 TJ 번호 검색 가능
- [ ] 가수명으로 TJ 번호 검색 가능
- [ ] 가사 내용으로 TJ 번호 검색 가능
- [ ] 검색 결과에서 TJ 번호, 제목, 가수 표시
- [ ] 검색 결과에서 즐겨찾기 추가 가능
- [ ] 즐겨찾기 페이지에서 저장한 곡 확인 가능
- [ ] 즐겨찾기 삭제 가능
- [ ] 새로고침 후 즐겨찾기 유지
- [ ] API 응답에 가사 원문 미포함
- [ ] 모바일에서 사용하기 편함
