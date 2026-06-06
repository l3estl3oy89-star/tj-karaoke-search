# TJ 코인노래방 번호 검색 웹 MVP 개발 명세서

## 1. 프로젝트 개요

### 프로젝트 목적

코인노래방에서 사용자가 웹에 바로 접속해 **TJ 노래방 번호**를 빠르게 검색하고, 자주 부를 노래를 **즐겨찾기**에 저장할 수 있는 모바일 중심 웹 서비스를 만든다.

### 핵심 방향

- 앱 설치 없이 웹 URL로 바로 접속
- TJ 노래방 번호만 지원
- 검색 기준은 다음 3가지
  - 노래 제목
  - 가수명
  - 가사 내용
- 검색 결과에서 원하는 노래를 즐겨찾기에 추가
- 로그인 없이 브라우저에 즐겨찾기 저장

---

## 2. MVP 범위

### 포함 기능

| 기능 | 설명 |
|---|---|
| TJ 번호 검색 | 노래 제목, 가수명, 가사 내용으로 검색 |
| 검색 결과 표시 | TJ 번호, 노래 제목, 가수명 표시 |
| 즐겨찾기 추가 | 검색 결과에서 즐겨찾기 등록 |
| 즐겨찾기 목록 | 저장한 노래 목록 확인 |
| 즐겨찾기 삭제 | 저장한 노래 제거 |
| 모바일 최적화 | 코인노래방에서 한 손으로 쓰기 편한 UI |
| 웹 배포 | Vercel, Netlify, Cloudflare Pages 등으로 배포 |

### 제외 기능

MVP에서는 아래 기능을 만들지 않는다.

- KY 번호 지원
- 로그인/회원가입
- 친구 공유
- 노래 추천
- 주변 코인노래방 찾기
- 사용자 제보
- 관리자 페이지
- 앱스토어/플레이스토어 앱 배포
- 오프라인 전체 검색

---

## 3. 권장 기술 스택

### Frontend

- Next.js
- TypeScript
- Tailwind CSS
- React Hooks
- LocalStorage

### Backend / Database

- Supabase PostgreSQL
- Vercel Serverless API 또는 Next.js Route Handler

### 배포

1순위 추천:

- Vercel + Supabase

대안:

- Netlify + Supabase
- Cloudflare Pages + Supabase

### 선택 이유

- 앱 설치 없이 웹 배포 가능
- 모바일 웹 최적화 쉬움
- Supabase로 DB와 검색 API 구성 가능
- 즐겨찾기는 로그인 없이 LocalStorage로 처리 가능
- 나중에 로그인, 제보, 관리자 페이지 확장 가능

---

## 4. 기본 사용자 흐름

```mermaid
flowchart TD
    A[사용자가 웹 접속] --> B[검색창에 제목/가수/가사 입력]
    B --> C[검색 결과 표시]
    C --> D[사용자가 TJ 번호 확인]
    D --> E[즐겨찾기 버튼 클릭]
    E --> F[브라우저 LocalStorage에 저장]
    F --> G[즐겨찾기 화면에서 다시 확인]
```

---

## 5. 화면 구성

## 5.1 검색 화면

### 목적

사용자가 가장 빠르게 노래를 검색하고 TJ 번호를 확인하는 화면.

### 구성 요소

- 상단 서비스명
- 검색창
- 검색 결과 리스트
- 하단 네비게이션
  - 검색
  - 즐겨찾기

### 검색창 Placeholder

```text
노래 제목, 가수, 가사로 검색
```

### 검색 결과 카드 표시 정보

```text
[TJ 12345]
노래 제목
가수명

[☆ 즐겨찾기]
```

### 검색 상태

#### 검색 전

```text
노래 제목, 가수, 가사 일부를 입력해보세요.
```

#### 검색 중

```text
검색 중...
```

#### 검색 결과 없음

```text
검색 결과가 없어요.
다른 단어로 검색해보세요.
```

---

## 5.2 즐겨찾기 화면

### 목적

사용자가 저장한 TJ 번호를 빠르게 확인한다.

### 구성 요소

- 즐겨찾기 목록
- TJ 번호
- 노래 제목
- 가수명
- 삭제 버튼

### 즐겨찾기 비어있을 때

```text
아직 즐겨찾기한 노래가 없어요.
검색해서 자주 부르는 노래를 추가해보세요.
```

---

## 6. 데이터 모델

## 6.1 songs 테이블

TJ 노래 정보를 저장한다.

| 컬럼명 | 타입 | 설명 |
|---|---|---|
| id | uuid | 고유 ID |
| tj_number | text | TJ 노래방 번호 |
| title | text | 노래 제목 |
| artist | text | 가수명 |
| lyrics_search_text | text | 가사 검색용 텍스트 |
| normalized_title | text | 검색 최적화용 제목 |
| normalized_artist | text | 검색 최적화용 가수명 |
| normalized_lyrics | text | 검색 최적화용 가사 |
| created_at | timestamp | 생성일 |
| updated_at | timestamp | 수정일 |

### 중요

`lyrics_search_text`와 `normalized_lyrics`는 클라이언트에 직접 내려주지 않는다.

검색 결과에는 아래 정보만 내려준다.

- id
- tj_number
- title
- artist
- match_type

---

## 6.2 검색 결과 타입

```ts
type SongSearchResult = {
  id: string;
  tjNumber: string;
  title: string;
  artist: string;
  matchType: "title" | "artist" | "lyrics";
};
```

---

## 6.3 즐겨찾기 LocalStorage 구조

로그인 없이 브라우저에 저장한다.

LocalStorage key:

```text
tj-favorites-v1
```

저장 형식:

```ts
type FavoriteSong = {
  id: string;
  tjNumber: string;
  title: string;
  artist: string;
  addedAt: string;
};
```

예시:

```json
[
  {
    "id": "song_uuid",
    "tjNumber": "12345",
    "title": "노래 제목",
    "artist": "가수명",
    "addedAt": "2026-06-06T12:00:00.000Z"
  }
]
```

---

## 7. 검색 기능 상세

## 7.1 검색 대상

사용자의 검색어는 아래 필드와 비교한다.

1. 노래 제목
2. 가수명
3. 가사 내용

### 검색 예시

| 사용자 입력 | 기대 결과 |
|---|---|
| 밤편지 | 제목에 밤편지가 포함된 노래 |
| 아이유 | 가수가 아이유인 노래 |
| 이 밤 그날의 반딧불을 | 해당 가사가 포함된 노래 |

---

## 7.2 검색 우선순위

검색 결과는 아래 순서로 우선 노출한다.

1. 제목 정확도 높은 결과
2. 가수명 정확도 높은 결과
3. 가사 내용 일치 결과

### 정렬 기준

```text
제목 일치 > 가수명 일치 > 가사 일치
```

같은 그룹 안에서는 관련도 높은 순으로 정렬한다.

---

## 7.3 검색 입력 조건

| 조건 | 처리 |
|---|---|
| 검색어 없음 | 검색하지 않음 |
| 검색어 1글자 | 제목/가수 위주 검색 |
| 검색어 2글자 이상 | 제목/가수/가사 검색 |
| 공백 포함 | 공백 제거 버전도 함께 검색 |
| 대소문자 | 구분하지 않음 |

---

## 7.4 검색 UX

- 입력 후 300ms debounce 적용
- 검색 결과 최대 30개 표시
- 모바일에서 검색창 자동 포커스는 적용하지 않음
  - 페이지 진입 시 키보드가 바로 올라오는 것을 방지
- 검색 결과 클릭 시 별도 상세 페이지로 이동하지 않음
- 결과 카드 안에서 바로 즐겨찾기 추가/해제

---

## 8. API 설계

## 8.1 검색 API

### Endpoint

```http
GET /api/search?q={query}
```

### Request 예시

```http
GET /api/search?q=아이유
```

### Response 예시

```json
{
  "items": [
    {
      "id": "uuid",
      "tjNumber": "12345",
      "title": "밤편지",
      "artist": "아이유",
      "matchType": "title"
    }
  ]
}
```

### 에러 Response

```json
{
  "message": "검색 중 문제가 발생했습니다."
}
```

---

## 8.2 API 처리 규칙

- query가 비어 있으면 빈 배열 반환
- query 앞뒤 공백 제거
- 너무 긴 query는 100자까지만 허용
- 검색 결과는 최대 30개만 반환
- 가사 원문은 절대 반환하지 않음
- 서버 에러 시 프론트에서는 사용자 친화적인 메시지 표시

---

## 9. 검색 구현 방식

## 9.1 MVP 추천 방식

Supabase PostgreSQL에서 검색한다.

권장 방식:

- 제목/가수는 부분 검색
- 가사는 서버에서만 검색
- 검색 결과에는 가사 원문 미포함

### PostgreSQL 확장

가능하면 아래 확장을 사용한다.

```sql
create extension if not exists pg_trgm;
```

### 인덱스 전략

```sql
create index songs_title_trgm_idx
on songs using gin (normalized_title gin_trgm_ops);

create index songs_artist_trgm_idx
on songs using gin (normalized_artist gin_trgm_ops);

create index songs_lyrics_trgm_idx
on songs using gin (normalized_lyrics gin_trgm_ops);
```

---

## 9.2 정규화 규칙

검색 정확도를 위해 저장 시점에 문자열을 정규화한다.

### 정규화 처리

- 소문자 변환
- 앞뒤 공백 제거
- 특수문자 제거
- 연속 공백 하나로 변환
- 공백 제거 버전도 검색에 활용

예시:

```text
Love wins all → love wins all
사건의 지평선 → 사건의지평선
```

---

## 10. 즐겨찾기 기능 상세

## 10.1 추가

검색 결과 카드에서 즐겨찾기 버튼 클릭 시 저장한다.

### 규칙

- 이미 저장된 노래는 중복 저장하지 않는다.
- 저장 후 버튼 상태를 변경한다.

```text
☆ 즐겨찾기
```

에서

```text
★ 저장됨
```

으로 변경한다.

---

## 10.2 삭제

즐겨찾기 화면에서 삭제 버튼 클릭 시 LocalStorage에서 제거한다.

---

## 10.3 유지

브라우저 새로고침 후에도 즐겨찾기가 유지되어야 한다.

단, 아래 경우에는 삭제될 수 있다.

- 사용자가 브라우저 데이터를 직접 삭제
- 시크릿 모드 사용
- 다른 기기에서 접속

MVP에서는 계정 동기화를 제공하지 않는다.

---

## 11. 프론트엔드 컴포넌트 구조

```text
src/
  app/
    page.tsx
    favorites/
      page.tsx
    api/
      search/
        route.ts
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
    api.ts
    normalize.ts
    storage.ts
  types/
    song.ts
```

---

## 12. 페이지별 요구사항

## 12.1 `/`

검색 메인 페이지.

### 요구사항

- 검색창 표시
- 검색어 입력 시 `/api/search` 호출
- 검색 결과 리스트 표시
- 각 결과에 즐겨찾기 버튼 표시
- 즐겨찾기 상태는 LocalStorage 기준으로 표시
- 하단 네비게이션에서 검색 탭 활성화

---

## 12.2 `/favorites`

즐겨찾기 페이지.

### 요구사항

- LocalStorage에서 즐겨찾기 목록 불러오기
- 최근 추가한 순서로 표시
- 삭제 가능
- 하단 네비게이션에서 즐겨찾기 탭 활성화

---

## 13. UI 원칙

## 13.1 모바일 우선

코인노래방 안에서 빠르게 쓰는 상황을 기준으로 한다.

### 기준

- 검색창은 화면 상단에 크게 배치
- TJ 번호는 가장 눈에 잘 띄게 표시
- 버튼은 엄지로 누르기 쉽게 크게 배치
- 결과 카드 간 간격 충분히 확보
- 다크모드 기반 UI 추천

---

## 13.2 추천 스타일

### 색상

```text
배경: #111111
카드: #1E1E1E
메인 텍스트: #FFFFFF
보조 텍스트: #A3A3A3
포인트 컬러: #FFCC00
위험/삭제: #FF4D4F
```

### TJ 번호 강조

```text
TJ 12345
```

- 굵게
- 크게
- 포인트 컬러 사용

---

## 14. 배포 방식

## 14.1 추천 배포 구조

```text
Frontend + API: Vercel
Database: Supabase
```

### 환경 변수

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

### 주의

`SUPABASE_SERVICE_ROLE_KEY`는 절대 브라우저에 노출하지 않는다.

검색 API는 서버에서 Supabase에 접근하고, 클라이언트에는 검색 결과만 반환한다.

---

## 14.2 배포 단계

1. GitHub 저장소 생성
2. Next.js 프로젝트 업로드
3. Supabase 프로젝트 생성
4. songs 테이블 생성
5. CSV 데이터 import
6. Vercel 프로젝트 연결
7. 환경 변수 등록
8. 배포 URL 확인
9. 모바일 브라우저에서 테스트

---

## 15. 데이터 준비

## 15.1 CSV 형식

초기 데이터는 CSV로 준비한다.

```csv
tj_number,title,artist,lyrics_search_text
12345,노래 제목,가수명,가사 검색용 텍스트
```

---

## 15.2 데이터 검증 규칙

- `tj_number`는 필수
- `title`은 필수
- `artist`는 가능하면 필수
- 같은 TJ 번호가 중복되면 안 됨
- 가사 검색 데이터가 없는 경우에도 제목/가수 검색은 가능해야 함

---

## 16. 법적/데이터 주의사항

### TJ 번호 데이터

TJ 번호 데이터는 공식 출처, 사용 허용된 데이터, 직접 확보한 데이터 등을 사용한다.

무단 크롤링 데이터로 상업 서비스를 운영하는 것은 위험할 수 있으므로 이용약관과 권리 문제를 확인한다.

### 가사 데이터

가사는 저작권 이슈가 크므로 특히 주의한다.

MVP에서는 다음 원칙을 지킨다.

- 가사 원문을 화면에 표시하지 않는다.
- 검색 결과에 가사 구절을 노출하지 않는다.
- 가사 데이터는 서버에서만 검색에 사용한다.
- 가능한 경우 라이선스가 있는 데이터만 사용한다.
- 라이선스가 불확실하면 가사 검색 기능은 비공개 테스트에서만 사용한다.

---

## 17. 테스트 체크리스트

## 17.1 검색 테스트

- [ ] 제목으로 검색했을 때 결과가 나온다.
- [ ] 가수명으로 검색했을 때 결과가 나온다.
- [ ] 가사 일부로 검색했을 때 결과가 나온다.
- [ ] 공백이 포함된 검색어도 동작한다.
- [ ] 검색 결과가 없을 때 빈 상태 메시지가 나온다.
- [ ] 너무 긴 검색어 입력 시 에러 없이 처리된다.
- [ ] 검색 결과에 가사 원문이 표시되지 않는다.

---

## 17.2 즐겨찾기 테스트

- [ ] 검색 결과에서 즐겨찾기 추가가 가능하다.
- [ ] 이미 추가한 노래는 중복 저장되지 않는다.
- [ ] 즐겨찾기 화면에서 목록이 보인다.
- [ ] 즐겨찾기 삭제가 가능하다.
- [ ] 새로고침 후에도 즐겨찾기가 유지된다.

---

## 17.3 모바일 테스트

- [ ] iPhone Safari에서 정상 동작한다.
- [ ] Android Chrome에서 정상 동작한다.
- [ ] 검색창 입력이 불편하지 않다.
- [ ] TJ 번호가 한눈에 보인다.
- [ ] 버튼 터치 영역이 충분하다.

---

## 18. 성능 기준

MVP 기준 목표:

| 항목 | 기준 |
|---|---|
| 첫 화면 로딩 | 3초 이내 |
| 검색 응답 | 1초 이내 |
| 검색 결과 수 | 최대 30개 |
| 모바일 사용성 | 한 손 조작 가능 |
| 즐겨찾기 저장 | 즉시 반영 |

---

## 19. 개발 순서

## 1단계: 프로젝트 세팅

- Next.js 프로젝트 생성
- TypeScript 설정
- Tailwind CSS 설정
- 기본 레이아웃 생성
- 모바일 기준 UI 설정

## 2단계: Supabase 세팅

- Supabase 프로젝트 생성
- songs 테이블 생성
- 검색용 인덱스 생성
- 테스트 데이터 import

## 3단계: 검색 API 구현

- `/api/search` 생성
- query validation
- Supabase 검색 쿼리 작성
- 검색 결과 포맷 정리
- 가사 원문 미노출 확인

## 4단계: 검색 화면 구현

- 검색창 구현
- debounce 적용
- 검색 결과 리스트 구현
- 로딩/빈 상태 처리

## 5단계: 즐겨찾기 구현

- `useFavorites` hook 구현
- LocalStorage 저장/삭제
- 검색 결과 카드와 연동
- 즐겨찾기 페이지 구현

## 6단계: 배포

- GitHub 업로드
- Vercel 연결
- 환경 변수 등록
- Supabase 연결 확인
- 모바일 테스트

---

## 20. 완료 기준

아래 조건을 만족하면 MVP 완료로 본다.

- 사용자가 웹 URL로 접속할 수 있다.
- 노래 제목으로 TJ 번호를 찾을 수 있다.
- 가수명으로 TJ 번호를 찾을 수 있다.
- 가사 내용으로 TJ 번호를 찾을 수 있다.
- 검색 결과에서 TJ 번호, 제목, 가수명이 보인다.
- 검색 결과에서 즐겨찾기를 추가할 수 있다.
- 즐겨찾기 목록에서 저장한 노래를 확인할 수 있다.
- 즐겨찾기는 새로고침 후에도 유지된다.
- 가사 원문은 사용자에게 노출되지 않는다.
- 모바일 브라우저에서 사용하기 불편하지 않다.

---

## 21. 추후 확장 후보

MVP 이후 고려한다.

- 초성 검색
- 최근 검색어
- 인기 검색어
- TJ 신곡 업데이트
- 사용자 제보
- 관리자 페이지
- 로그인 후 즐겨찾기 동기화
- 친구와 리스트 공유
- PWA 홈 화면 추가
- KY 번호 추가
