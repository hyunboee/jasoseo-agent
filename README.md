# jasoseo-agent

채용공고 자동 수집 + AI 자소서 작성 워크스페이스.

## 구성
- `index.html` + `config.js` — 웹 화면 (GitHub Pages 로 배포, 이메일 로그인 필요)
- `.github/workflows/daily-crawl.yml` — 매일 1시간마다 정각(Supabase pg_cron → scheduled-crawl 함수 → GitHub 실행) 공고 자동 수집 (GitHub Actions)
- `.github/workflows/pages.yml` — 화면 배포
- `crawl_once.py`, `agent.py` — 수집·분석 코드
- `supabase_schema.sql` — DB 스키마와 접근 제한(RLS)
- `start.bat` — (선택) PC에서 로컬 서버로 실행

## 동작
1. 웹의 **🔗 수집 경로** 탭에서 검색 URL(사람인·잡코리아·인크루트)을 등록
2. GitHub Actions 가 매일 그 경로를 열어 새 공고를 수집·분석 → Supabase 에 저장
3. 웹 화면에서 로그인하면 공고 목록·자소서 초안을 확인하고 수정

## 설정
- GitHub Secrets: `SUPABASE_URL`, `SUPABASE_KEY`(**서버용 service_role 키**), (선택) `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID`
  - Gemini 키는 Secrets에 넣을 필요가 없습니다. 자소서 작성(RUN)은 웹 화면에 입력한 본인 키로 브라우저에서 실행됩니다. (`CRAWL_MODE=full` 로 서버 분석을 쓸 때만 `GEMINI_API_KEY` 필요)
- `config.js` 의 `supabaseKey` 는 브라우저용 **publishable 키** (공개돼도 됨. 데이터는 로그인 + RLS 로 보호)
- Settings → Pages → Source: **GitHub Actions**
- Gemini 키(화면에서 자소서 작성용)는 각자 화면의 설정에서 입력하며 브라우저에만 저장됩니다.

> 채용 사이트가 GitHub 서버 IP 를 차단하면 수집이 0건이거나 텔레그램에 "차단 감지" 알림이 옵니다.


## 사용 흐름 (수집 → JD 확인 → 선택 RUN)

1. 매일 GitHub Actions가 등록된 경로에서 **공고 본문(JD)만** 수집해 `수집됨` 상태로 저장합니다. (AI 호출 없음)
2. 웹 목록에서 공고를 눌러 JD를 읽고, 마음에 드는 공고만 체크합니다.
3. `▶ RUN`을 누르면 체크한 공고에만 AI가 자소서 초안을 작성합니다. (브라우저에서 본인 Gemini 키로 실행)

환경변수: `CRAWL_MAX_DETAIL`(한 번에 수집할 최대 공고 수, 기본 60), `CRAWL_MODE`(`jd` 기본 / `full`=수집 즉시 AI 분석까지).
