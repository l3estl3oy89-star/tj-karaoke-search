-- 1. pg_trgm 확장 활성화 (유사도 검색 및 부분 검색 성능 향상)
create extension if not exists pg_trgm;
create extension if not exists pgcrypto;

-- 2. 텍스트 정규화 함수 정의 (특수문자 제거, 소문자 변환)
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

-- 3. 텍스트 압축 함수 정의 (모든 공백 제거)
create or replace function public.compact_text(input text)
returns text
language sql
immutable
as $$
  select regexp_replace(public.normalize_text(input), '[[:space:]]+', '', 'g');
$$;

-- 4. 초성 추출 함수 정의
create or replace function public.get_chosung(input_text text)
returns text
language plpgsql
immutable
as $$
declare
    cho text[] := ARRAY['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
    result text := '';
    i integer;
    code integer;
    cho_idx integer;
    char_val text;
    compacted text;
begin
    -- 텍스트 압축 (공백 및 특수문자 제거)
    compacted := public.compact_text(input_text);
    
    FOR i IN 1..length(compacted) LOOP
        char_val := substring(compacted from i for 1);
        code := ascii(char_val) - 44032;
        
        IF code >= 0 AND code <= 11171 THEN
            cho_idx := code / 588;
            result := result || cho[cho_idx + 1];
        ELSE
            result := result || char_val;
        END IF;
    END LOOP;
    RETURN result;
end;
$$;

-- 5. 입력값이 초성으로만 이루어져 있는지 판별하는 함수
create or replace function public.is_chosung_only(input_text text)
returns boolean
language plpgsql
immutable
as $$
declare
    compacted text;
    i integer;
    char_val text;
begin
    compacted := public.compact_text(input_text);
    if compacted = '' then
        return false;
    end if;
    
    FOR i IN 1..length(compacted) LOOP
        char_val := substring(compacted from i for 1);
        if char_val !~ '^[ㄱ-ㅎ]$' then
            return false;
        end if;
    END LOOP;
    return true;
end;
$$;

-- 6. songs 테이블 생성
create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  tj_number text not null unique,
  title text not null,
  artist text not null default '',
  
  -- 생성형 컬럼을 이용해 정규화/압축 텍스트 자동 계산 및 저장
  normalized_title text generated always as (public.normalize_text(title)) stored,
  normalized_artist text generated always as (public.normalize_text(artist)) stored,
  compact_title text generated always as (public.compact_text(title)) stored,
  compact_artist text generated always as (public.compact_text(artist)) stored,
  
  -- 초성 검색용 저장형 컬럼 추가
  chosung_title text generated always as (public.get_chosung(title)) stored,
  chosung_artist text generated always as (public.get_chosung(artist)) stored,
  
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. updated_at 트리거 설정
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

-- 8. 검색 최적화를 위한 GIN Trigram 인덱스 생성
create index if not exists songs_normalized_title_trgm_idx on public.songs using gin (normalized_title gin_trgm_ops);
create index if not exists songs_compact_title_trgm_idx on public.songs using gin (compact_title gin_trgm_ops);
create index if not exists songs_normalized_artist_trgm_idx on public.songs using gin (normalized_artist gin_trgm_ops);
create index if not exists songs_compact_artist_trgm_idx on public.songs using gin (compact_artist gin_trgm_ops);
create index if not exists songs_chosung_title_trgm_idx on public.songs using gin (chosung_title gin_trgm_ops);
create index if not exists songs_chosung_artist_trgm_idx on public.songs using gin (chosung_artist gin_trgm_ops);

-- 9. 고성능 노래 검색 RPC 함수 생성 (일반 검색 + 초성 검색 통합 지원)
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
      public.is_chosung_only(search_query) as is_cho,
      least(greatest(coalesce(max_results, 30), 1), 30) as lim
  ),
  scored as (
    select
      s.id,
      s.tj_number,
      s.title,
      s.artist,

      case
        -- 초성 검색 모드일 때
        when p.is_cho and (s.chosung_title = p.cq or s.chosung_title like p.cq || '%') then 'title'
        when p.is_cho and (s.chosung_artist = p.cq or s.chosung_artist like p.cq || '%') then 'artist'
        when p.is_cho and s.chosung_title like '%' || p.cq || '%' then 'title'
        when p.is_cho and s.chosung_artist like '%' || p.cq || '%' then 'artist'
        
        -- 일반 텍스트 검색 모드일 때
        when not p.is_cho and (s.normalized_title = p.nq or s.compact_title = p.cq) then 'title'
        when not p.is_cho and (s.normalized_artist = p.nq or s.compact_artist = p.cq) then 'artist'
        when not p.is_cho and (s.normalized_title like '%' || p.nq || '%' or s.compact_title like '%' || p.cq || '%') then 'title'
        when not p.is_cho and (s.normalized_artist like '%' || p.nq || '%' or s.compact_artist like '%' || p.cq || '%') then 'artist'
        else null
      end as match_type,

      (
        case
          -- 초성 검색 모드 점수 계산
          when p.is_cho and (s.chosung_title = p.cq) then 100
          when p.is_cho and (s.chosung_title like p.cq || '%') then 90
          when p.is_cho and (s.chosung_title like '%' || p.cq || '%') then 80
          when p.is_cho and (s.chosung_artist = p.cq) then 70
          when p.is_cho and (s.chosung_artist like '%' || p.cq || '%') then 60
          
          -- 일반 검색 모드 점수 계산
          when not p.is_cho and (s.normalized_title = p.nq or s.compact_title = p.cq) then 100
          when not p.is_cho and (s.normalized_title like p.nq || '%' or s.compact_title like p.cq || '%') then 90
          when not p.is_cho and (s.normalized_title like '%' || p.nq || '%' or s.compact_title like '%' || p.cq || '%') then 80
          when not p.is_cho and (s.normalized_artist = p.nq or s.compact_artist = p.cq) then 70
          when not p.is_cho and (s.normalized_artist like '%' || p.nq || '%' or s.compact_artist like '%' || p.cq || '%') then 60
          else 0
        end
        -- 검색 쿼리 유사성 보너스 점수 합산
        + case 
            when p.is_cho then similarity(s.chosung_title, p.cq) * 10
            else similarity(s.normalized_title, p.nq) * 10
          end
      )::real as rank_score

    from public.songs s
    cross join params p
    where p.nq <> ''
      and (
        -- 초성 검색 매칭 조건
        (p.is_cho and (
          s.chosung_title like '%' || p.cq || '%'
          or s.chosung_artist like '%' || p.cq || '%'
        ))
        -- 일반 검색 매칭 조건
        or (not p.is_cho and (
          s.normalized_title like '%' || p.nq || '%'
          or s.compact_title like '%' || p.cq || '%'
          or s.normalized_artist like '%' || p.nq || '%'
          or s.compact_artist like '%' || p.cq || '%'
        ))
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
      else 3
    end,
    rank_score desc,
    title asc
  limit (select lim from params);
$$;

-- 10. 보안 설정 (익명 권한 제한 및 서비스 역할 권한만 부여)
alter table public.songs enable row level security;

revoke all on table public.songs from anon;
revoke all on table public.songs from authenticated;

revoke all on function public.search_songs(text, integer) from public;
revoke all on function public.search_songs(text, integer) from anon;
revoke all on function public.search_songs(text, integer) from authenticated;

grant execute on function public.search_songs(text, integer) to service_role;
grant select on table public.songs to service_role;
grant insert on table public.songs to service_role;
