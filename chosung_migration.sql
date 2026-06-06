-- 1. 초성 추출 함수 생성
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

-- 2. songs 테이블에 초성 컬럼 추가 (생성형 저장 컬럼)
alter table public.songs add column if not exists chosung_title text generated always as (public.get_chosung(title)) stored;
alter table public.songs add column if not exists chosung_artist text generated always as (public.get_chosung(artist)) stored;

-- 3. 초성 검색 성능 향상을 위한 인덱스 생성
create index if not exists songs_chosung_title_trgm_idx on public.songs using gin (chosung_title gin_trgm_ops);
create index if not exists songs_chosung_artist_trgm_idx on public.songs using gin (chosung_artist gin_trgm_ops);

-- 4. 입력값이 초성으로만 이루어져 있는지 판별하는 함수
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
        -- 초성 문자가 아닌 한글이나 알파벳 등이 포함되어 있다면 false
        if char_val !~ '^[ㄱ-ㅎ]$' then
            return false;
        end if;
    END LOOP;
    return true;
end;
$$;

-- 5. 초성 검색을 지원하는 고성능 검색 RPC 함수로 업그레이드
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
