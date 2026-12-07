# jasoseo-agent

채용공고 자동 수집 + AI 자소서 작성 워크스페이스.

## 구성
- `index.html` + `config.js` — 웹 화면 (GitHub Pages 로 배포, 이메일 로그인 필요)
- `.github/workflows/daily-crawl.yml` — 매일 09:00 KST 공고 자동 수집 (GitHub Actions)
- `.github/workflows/pages.yml` — 화면 배포
- `crawl_once.py`, `agent.py` — 수집·분석 코드
- `supabase_schema.sql` — DB 스키마와 접근 제한(RLS)
- `start.bat` — (선택) PC에서 로컬 서버로 실행

## 동작
1. 웹의 **🔗 수집 경로** 탭에서 검색 URL(사람인·잡코리아·인크루트)을 등록
2. GitHub Actions 가 매일 그 경로를 열어 새 공고를 수집·분석 → Supabase 에 저장
3. 웹 화면에서 로그인하면 공고 목록·자소서 초안을 확인하고 수정

## 설정
- GitHub Secrets: `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_KEY`(**서버용 service_role 키**), `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID`
- `config.js` 의 `supabaseKey` 는 브라우저용 **publishable 키** (공개돼도 됨. 데이터는 로그인 + RLS 로 보호)
- Settings → Pages → Source: **GitHub Actions**
- Gemini 키(화면에서 자소서 작성용)는 각자 화면의 설정에서 입력하며 브라우저에만 저장됩니다.

> 채용 사이트가 GitHub 서버 IP 를 차단하면 수집이 0건이거나 텔레그램에 "차단 감지" 알림이 옵니다.
