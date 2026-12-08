import asyncio
import hashlib
import json
import logging
import os
import random
import re
import uuid
from datetime import date, datetime, timezone, timedelta
from typing import Any, Dict, List, Optional
from urllib.parse import parse_qsl, quote, urlencode, urlparse, urlunparse

import requests
import uvicorn
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from playwright.async_api import BrowserContext, Page, TimeoutError as PlaywrightTimeoutError, async_playwright
from pydantic import BaseModel
from supabase import Client, create_client

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("jasoseo-agent")

# ---------------------------------------------------------------------------
# Environment Configuration
# ---------------------------------------------------------------------------
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "").strip()
TELEGRAM_TOKEN = os.getenv("TELEGRAM_TOKEN", "").strip()
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID", "").strip()

TARGET_ROLES = [r.strip() for r in (os.getenv("TARGET_ROLES") or "마케팅,기획,인사,HR").split(",") if r.strip()]
EXCLUDE_KEYWORDS = [k.strip() for k in (os.getenv("EXCLUDE_KEYWORDS") or "팀장,경력 3년,계약직,인턴,텔레마케팅").split(",") if k.strip()]
DAILY_MAX_JOBS = int(os.getenv("DAILY_MAX_JOBS") or "5")
BROWSER_HEADLESS = (os.getenv("BROWSER_HEADLESS") or "").strip().lower() in ("1", "true", "yes")
CHROME_PROFILE_DIR = os.path.abspath("./chrome_profile")
GEMINI_MODEL = "gemini-3.5-flash-lite"

KST = timezone(timedelta(hours=9))

# ---------------------------------------------------------------------------
# External Clients (lazy / optional when keys are empty)
# ---------------------------------------------------------------------------
gemini_client: Optional[genai.Client] = None
if GEMINI_API_KEY:
    gemini_client = genai.Client(api_key=GEMINI_API_KEY)

supabase_client: Optional[Client] = None
if SUPABASE_URL and SUPABASE_KEY:
    try:
        supabase_client = create_client(SUPABASE_URL, SUPABASE_KEY)
    except Exception as exc:
        logger.warning("Supabase client init failed: %s", exc)

# ---------------------------------------------------------------------------
# FastAPI App & CORS
# ---------------------------------------------------------------------------
app = FastAPI(title="Jasoseo AI Agent Backend", version="1.0.0")

# 로컬 전용 도구: 허용 Origin을 제한한다. file:// 로 연 index.html 은 Origin 이 "null" 로 전송된다.
# 다른 주소에서 index.html 을 서빙한다면 .env 의 CORS_ORIGINS 에 쉼표로 추가할 것.
DEFAULT_CORS_ORIGINS = "null,http://localhost:8000,http://127.0.0.1:8000,http://localhost:5500,http://127.0.0.1:5500"
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS).split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)


class ScrapeRequest(BaseModel):
    url: str
    run_pipeline: bool = True


# ---------------------------------------------------------------------------
# Persistent Playwright Browser State
# ---------------------------------------------------------------------------
class BrowserSessionManager:
    def __init__(self) -> None:
        self._playwright = None
        self._context: Optional[BrowserContext] = None
        self._pending_pages: Dict[str, Page] = {}
        self._lock = asyncio.Lock()

    async def get_context(self) -> BrowserContext:
        if self._playwright is None:
            self._playwright = await async_playwright().start()
        if self._context is None:
            os.makedirs(CHROME_PROFILE_DIR, exist_ok=True)
            self._context = await self._playwright.chromium.launch_persistent_context(
                CHROME_PROFILE_DIR,
                headless=BROWSER_HEADLESS,
                viewport={"width": 1280, "height": 900},
                locale="ko-KR",
                timezone_id="Asia/Seoul",
                args=["--disable-blink-features=AutomationControlled"],
            )
        return self._context

    async def get_or_create_page(self, url: str) -> Page:
        ctx = await self.get_context()
        norm = normalize_url(url)
        page = self._pending_pages.get(norm)
        if page and not page.is_closed():
            return page
        page = await ctx.new_page()
        self._pending_pages[norm] = page
        return page

    def get_pending_page(self, url: str) -> Optional[Page]:
        norm = normalize_url(url)
        page = self._pending_pages.get(norm)
        if page and not page.is_closed():
            return page
        # Fallback: return any open page in context
        if self._context and self._context.pages:
            for p in reversed(self._context.pages):
                if not p.is_closed():
                    return p
        return None

    async def close_pending_page(self, url: str) -> None:
        norm = normalize_url(url)
        page = self._pending_pages.pop(norm, None)
        if page and not page.is_closed():
            try:
                await page.close()
            except Exception:
                pass

    def acquire_cb(self):
        """락을 한 번만 해제하는 멱등 release 함수를 만든다 (호출 전 _lock.acquire() 필요)."""
        released = False

        def release() -> None:
            nonlocal released
            if not released:
                released = True
                self._lock.release()

        return release

    async def shutdown(self) -> None:
        if self._context:
            try:
                await self._context.close()
            except Exception:
                pass
            self._context = None
        if self._playwright:
            try:
                await self._playwright.stop()
            except Exception:
                pass
            self._playwright = None


browser_manager = BrowserSessionManager()


@app.on_event("shutdown")
async def on_shutdown() -> None:
    if _scheduler_task:
        _scheduler_task.cancel()
    await browser_manager.shutdown()


# ---------------------------------------------------------------------------
# Deduplication & Daily Limit State
# ---------------------------------------------------------------------------
TRACKING_PARAMS = {
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "fbclid", "gclid", "igshid", "ref", "referrer", "source", "from",
}

_local_seen_urls: set[str] = set()
_local_seen_keys: set[str] = set()
_local_seen_hashes: set[str] = set()
_local_daily_counts: Dict[str, int] = {}


def normalize_url(raw_url: str) -> str:
    parsed = urlparse(raw_url.strip())
    scheme = (parsed.scheme or "https").lower()
    netloc = parsed.netloc.lower()
    path = parsed.path.rstrip("/") or "/"
    filtered_qs = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=False)
        if k.lower() not in TRACKING_PARAMS
    ]
    filtered_qs.sort()
    query = urlencode(filtered_qs)
    return urlunparse((scheme, netloc, path, "", query, ""))


def make_dedup_key(company: str, role: str, deadline: str) -> str:
    c = re.sub(r"\s+", "", company or "").lower()
    r = re.sub(r"\s+", "", role or "").lower()
    d = (deadline or "").strip().lower()
    return f"{c}|{r}|{d}"


def make_jd_hash(jd_raw: str) -> str:
    normalized = re.sub(r"\s+", " ", jd_raw or "").strip()
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def today_kst_str() -> str:
    return datetime.now(KST).strftime("%Y-%m-%d")


def get_today_saved_count() -> int:
    today = today_kst_str()
    if supabase_client:
        try:
            start_iso = f"{today}T00:00:00+09:00"
            res = (
                supabase_client.table("jobs")
                .select("id", count="exact")
                .gte("created_at", start_iso)
                .execute()
            )
            if res.count is not None:
                return int(res.count)
        except Exception as exc:
            logger.warning("Failed to query daily count from Supabase: %s", exc)
    return _local_daily_counts.get(today, 0)


def increment_local_daily_count() -> None:
    today = today_kst_str()
    _local_daily_counts[today] = _local_daily_counts.get(today, 0) + 1


def check_duplicate(norm_url: str, dedup_key: str, jd_hash: str) -> Optional[str]:
    """3중 중복 차단: 1) 정규화 URL, 2) 기업명+직무+마감일 키, 3) JD SHA-256 해시."""
    if norm_url in _local_seen_urls:
        return "이미 수집된 URL입니다 (로컬 캐시)."
    if dedup_key in _local_seen_keys:
        return "동일한 기업명+직무+마감일 공고가 이미 존재합니다 (로컬 캐시)."
    if jd_hash in _local_seen_hashes:
        return "동일한 JD 본문 해시가 이미 존재합니다 (로컬 캐시)."

    if supabase_client:
        try:
            r1 = supabase_client.table("seen_urls").select("id").eq("normalized_url", norm_url).limit(1).execute()
            if r1.data:
                return "이미 수집된 URL입니다 (Supabase seen_urls)."
            r2 = supabase_client.table("seen_urls").select("id").eq("dedup_key", dedup_key).limit(1).execute()
            if r2.data:
                return "동일한 기업명+직무+마감일 공고가 이미 존재합니다 (Supabase seen_urls)."
            r3 = supabase_client.table("seen_urls").select("id").eq("jd_hash", jd_hash).limit(1).execute()
            if r3.data:
                return "동일한 JD 본문 해시가 이미 존재합니다 (Supabase seen_urls)."
        except Exception as exc:
            logger.warning("Supabase dedup check error: %s", exc)

    return None


def record_seen(norm_url: str, dedup_key: str, jd_hash: str) -> None:
    _local_seen_urls.add(norm_url)
    _local_seen_keys.add(dedup_key)
    _local_seen_hashes.add(jd_hash)


# ---------------------------------------------------------------------------
# Scraping & Login Detection Helpers
# ---------------------------------------------------------------------------
LOGIN_URL_PATTERNS = re.compile(
    r"(login|signin|sign-in|auth|sso|oauth|nid\.naver\.com|kauth\.kakao|cert|verify)",
    re.IGNORECASE,
)

LOGIN_TEXT_KEYWORDS = [
    "로그인이 필요합니다",
    "로그인 후 이용",
    "회원 로그인",
    "본인인증",
    "휴대폰 인증",
    "간편로그인",
    "아이디 로그인",
]

BLOCK_TEXT_KEYWORDS = [
    "access denied",
    "403 forbidden",
    "cloudflare",
    "captcha",
    "자동화된 접근",
    "비정상적인 접근",
    "차단되었습니다",
]


async def detect_page_state(page: Page, html: str, text: str) -> Optional[str]:
    """Return 'LOGIN_REQUIRED', 'BLOCKED', or None."""
    current_url = page.url or ""
    lower_text = text.lower()

    # Check WAF / anti-bot blocks first
    if any(kw in lower_text for kw in BLOCK_TEXT_KEYWORDS) and len(text.strip()) < 1500:
        return "BLOCKED"

    # Check password field visibility
    try:
        pw_count = await page.locator("input[type='password']:visible").count()
        if pw_count > 0:
            return "LOGIN_REQUIRED"
    except Exception:
        pass

    # Check login URL redirect or prominent login text on short pages
    if LOGIN_URL_PATTERNS.search(current_url):
        return "LOGIN_REQUIRED"

    if len(text.strip()) < 1200 and any(kw in text for kw in LOGIN_TEXT_KEYWORDS):
        return "LOGIN_REQUIRED"

    return None


def infer_md_deadline(month: int, day: int) -> str:
    """연도 없는 월/일을 올해 또는 내년으로 추정한다 (이미 30일 넘게 지난 날짜면 내년)."""
    today = datetime.now(KST).date()
    try:
        cand = date(today.year, month, day)
    except ValueError:
        return ""
    if cand < today - timedelta(days=30):
        try:
            cand = date(today.year + 1, month, day)
        except ValueError:
            return ""
    return cand.strftime("%Y-%m-%d")


def extract_basic_fields_from_html(url: str, title: str, html: str, text: str) -> Dict[str, Any]:
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg"]):
        tag.decompose()

    # 메뉴·푸터 같은 공통 영역은 본문이 아니므로 제거
    for tag in soup(["header", "nav", "footer", "aside"]):
        tag.decompose()
    # Extract clean JD text
    main_el = soup.find("main") or soup.find("article") or soup.body
    raw_lines = [line.strip() for line in (main_el.get_text("\n") if main_el else text).splitlines()]
    raw_lines = [line for line in raw_lines if line]
    # 그래도 앞쪽에 짧은 메뉴 문구가 길게 이어지면, 공고 핵심 항목이 처음 나오는 곳부터 사용한다.
    label_re = re.compile(r"(모집부문|모집분야|근무지|근무부서|접수기간|담당업무|주요업무|자격요건|지원자격)")
    first_label = next((i for i, ln in enumerate(raw_lines[:300]) if label_re.search(ln)), None)
    if first_label is not None and first_label > 40:
        raw_lines = raw_lines[max(0, first_label - 6):]
    jd_raw = "\n".join(raw_lines)
    if len(jd_raw) > 15000:
        jd_raw = jd_raw[:15000]

    # Heuristic company & role from title / meta
    og_title = ""
    meta_title = soup.find("meta", property="og:title")
    if meta_title and meta_title.get("content"):
        og_title = str(meta_title["content"]).strip()

    page_title = og_title or title or ""
    # 사이트명 꼬리표 제거: "... : 인크루트 채용", "... | 잡코리아" 등
    page_title = re.sub(r"\s*[:|\-–]\s*(인크루트|잡코리아|사람인)[^\n]*$", "", page_title).strip()
    company = "기업명 미확인"
    role = "채용 직무"

    # Common Korean job board patterns: "[기업명] 직무명" or "기업명 - 직무명"
    bracket_match = re.match(r"^\[([^\]]+)\]\s*(.+)$", page_title)
    if bracket_match:
        company = bracket_match.group(1).strip()
        role = bracket_match.group(2).strip()
    elif " - " in page_title:
        parts = [p.strip() for p in page_title.split(" - ") if p.strip()]
        if len(parts) >= 2:
            company = parts[0]
            role = parts[1]
    elif " | " in page_title:
        parts = [p.strip() for p in page_title.split(" | ") if p.strip()]
        if len(parts) >= 2:
            role = parts[0]
            company = parts[1]
    elif "incruit" in url and "," in page_title and len(page_title.split(",", 1)[0].strip()) <= 30:
        # 인크루트 제목 형식: "회사명,공고 제목"
        company, role = [p.strip() for p in page_title.split(",", 1)]
    elif page_title:
        role = page_title[:80]

    # Heuristic deadline extraction (YYYY-MM-DD or YYYY.MM.DD)
    deadline = ""
    deadline_reliable = False
    # 본문의 첫 날짜는 보통 '접수 시작일' 이므로, 마감 시각(23:59) 날짜 → 시작~마감 범위의 뒤쪽 날짜 순으로 고른다.
    head = jd_raw[:6000]
    found = []
    for mt in re.finditer(r"(202[5-9])[.\-/](\d{1,2})[.\-/](\d{1,2})", head):
        tail = head[mt.end():mt.end() + 14].split("\n")[0]
        found.append((mt.group(1), mt.group(2), mt.group(3), tail))
    date_match = None
    if found:
        end_like = [f for f in found if "23:59" in f[3] or "24:00" in f[3]]
        if end_like:
            pick, deadline_reliable = end_like[0], True
        elif len(found) >= 2:
            pick = max(found[:2], key=lambda f: (int(f[0]), int(f[1]), int(f[2])))
            deadline_reliable = True
        else:
            pick = found[0]
        date_match = pick
    if date_match:
        y, m, d = date_match[0], date_match[1], date_match[2]
        deadline = f"{y}-{int(m):02d}-{int(d):02d}"
    else:
        # 연도가 없는 "~12.15", "마감 12/17" 형식 (사람인·잡코리아·인크루트 목록/상세에 흔함)
        md = re.search(r"(?:~|마감)\s*(\d{1,2})[./](\d{1,2})", jd_raw)
        if md:
            deadline = infer_md_deadline(int(md.group(1)), int(md.group(2)))
    # 마감일을 못 찾으면 임의 날짜를 만들지 않고 빈 값으로 둔다 (중복 키 불안정 방지).

    return {
        "company": company,
        "role": role,
        "deadline": deadline,
        "deadline_reliable": deadline_reliable,
        "jd_raw": jd_raw,
        "url": url,
    }


# ---------------------------------------------------------------------------
# Gemini 2.5 Flash + Google Search Grounding
# ---------------------------------------------------------------------------
def _extract_json_from_text(text: str) -> Dict[str, Any]:
    cleaned = text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        cleaned = cleaned[start : end + 1]
    return json.loads(cleaned)


async def evaluate_job_fit(company: str, role: str, jd_raw: str) -> Dict[str, Any]:
    """1단계: 직무 적합도 점수(0~100점) 산출."""
    # Pre-check exclude keywords
    combined = f"{role}\n{jd_raw[:3000]}"
    matched_excludes = [kw for kw in EXCLUDE_KEYWORDS if kw.lower() in combined.lower()]

    if not gemini_client:
        # Fallback heuristic when GEMINI_API_KEY is not set
        score = 40 if matched_excludes else 80
        return {
            "fit_score": score,
            "reason": f"제외 키워드 감지: {matched_excludes}" if matched_excludes else "GEMINI_API_KEY 미설정 (기본 통과)",
        }

    prompt = f"""
당신은 취업 지원 전략가입니다. 아래 채용공고가 지원자의 희망 직무 및 제외 조건에 얼마나 부합하는지 0~100점으로 평가하세요.

[희망 직무]
{", ".join(TARGET_ROLES)}

[제외 키워드]
{", ".join(EXCLUDE_KEYWORDS)}
(참고: 공고 내 감지된 제외 키워드 후보: {matched_excludes})

[채용공고 정보]
- 기업명: {company}
- 직무명: {role}
- 공고 본문(일부):
{jd_raw[:4000]}

반드시 아래 JSON 형식으로만 응답하세요:
{{
  "company": "정확한 기업명",
  "role": "정확한 직무명",
  "deadline": "YYYY-MM-DD 형식의 마감일 (공고에 없으면 빈 문자열)",
  "fit_score": 85,
  "reason": "적합도 산출 근거 1~2문장",
  "questions": [
    {{"title": "1. 문항 제목", "question": "자소서 문항 내용", "limit": 700}}
  ]
}}
"""
    try:
        response = await gemini_client.aio.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(temperature=0.2),
        )
        data = _extract_json_from_text(response.text or "{}")
        return data
    except Exception as exc:
        logger.warning("Gemini fit evaluation failed: %s", exc)
        return {"fit_score": 80 if not matched_excludes else 40, "reason": f"평가 오류 fallback: {exc}"}


async def generate_full_analysis_and_drafts(
    company: str,
    role: str,
    deadline: str,
    jd_raw: str,
    questions: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """2단계: 75점 이상 공고에 대해 Google Search Grounding 기반 기업 동향, 처우, 특화 지침, 자소서 초안 생성."""
    if not gemini_client:
        return {
            "research": {
                "news": [{"text": f"{company} 최근 동향 (GEMINI_API_KEY 설정 후 자동 검색)", "sourceTitle": "미설정", "sourceUrl": ""}],
                "strategy": [{"text": "채용공고 기반 핵심 사업 방향 분석 대기", "sourceTitle": "채용공고", "sourceUrl": ""}],
                "talent": [{"text": "직무 역량 및 문제 해결 중심 인재상", "sourceTitle": "채용공고", "sourceUrl": ""}],
                "compensation": {
                    "entrySalary": "확인 필요",
                    "avgSalary": "확인 필요",
                    "bonus": "확인 필요",
                    "benefits": "공고 내 복리후생 참고",
                    "sourceTitle": "검색 대기",
                    "sourceUrl": "",
                },
            },
            "specialized_prompt": f"[{company} - {role}] JD 핵심 키워드 중심의 STAR 경험 매칭 지침",
            "essays": [
                {
                    "title": q.get("title", f"문항 {i+1}"),
                    "question": q.get("question", ""),
                    "limit": int(q.get("limit", 700)),
                    "draft": "",
                }
                for i, q in enumerate(questions)
            ],
        }

    q_text = json.dumps(questions, ensure_ascii=False)
    prompt = f"""
Google 검색을 활용해 아래 기업의 최근 6개월 동향과 처우 정보를 조사하고, 공고 특화 작성 지침 및 문항별 자기소개서 초안을 JSON으로 작성해 주세요.

[공고 정보]
- 기업명: {company}
- 직무명: {role}
- 마감일: {deadline}
- 자소서 문항: {q_text}
- 공고 본문:
{jd_raw[:6000]}

반드시 아래 JSON 스키마를 정확히 지켜 응답하세요 (마크다운 설명 없이 JSON만 출력):
{{
  "research": {{
    "news": [
      {{"text": "최근 6개월 주요 뉴스 요약", "sourceTitle": "언론사/출처명", "sourceUrl": "https://..."}}
    ],
    "strategy": [
      {{"text": "핵심 사업 방향 및 전략", "sourceTitle": "출처명", "sourceUrl": "https://..."}}
    ],
    "talent": [
      {{"text": "기업 인재상 및 핵심가치", "sourceTitle": "출처명", "sourceUrl": "https://..."}}
    ],
    "compensation": {{
      "entrySalary": "신입 초봉 수준",
      "avgSalary": "평균 연봉 수준",
      "bonus": "성과급/인센티브 정보",
      "benefits": "주요 복리후생 요약",
      "sourceTitle": "출처명",
      "sourceUrl": "https://..."
    }}
  }},
  "specialized_prompt": "이 공고 합격률을 높이기 위한 공고 특화 자소서 작성 지침 (핵심 역량, 강조 포인트, 주의사항)",
  "essays": [
    {{
      "title": "문항 제목",
      "question": "문항 원문",
      "limit": 700,
      "draft": "지원 기업 동향과 JD 요구 역량을 반영한 완성도 높은 자소서 초안"
    }}
  ]
}}
"""
    try:
        response = await gemini_client.aio.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                tools=[types.Tool(google_search=types.GoogleSearch())],
                temperature=0.4,
            ),
        )
        return _extract_json_from_text(response.text or "{}")
    except Exception as exc:
        logger.error("Gemini full analysis failed: %s", exc)
        return {"error": str(exc), "essays": []}


# ---------------------------------------------------------------------------
# Supabase Persistence & Telegram Notification
# ---------------------------------------------------------------------------
def save_to_supabase(
    norm_url: str,
    dedup_key: str,
    jd_hash: str,
    payload: Dict[str, Any],
) -> Optional[Any]:
    if not supabase_client:
        return None
    now_iso = datetime.now(KST).isoformat()
    job_id = None
    try:
        supabase_client.table("seen_urls").insert(
            {
                "normalized_url": norm_url,
                "dedup_key": dedup_key,
                "jd_hash": jd_hash,
                "created_at": now_iso,
            }
        ).execute()
    except Exception as exc:
        logger.warning("Supabase seen_urls insert warning: %s", exc)

    try:
        job_res = supabase_client.table("jobs").insert(
            {
                "company": payload["company"],
                "role": payload["role"],
                "deadline": payload["deadline"],
                "url": payload["url"],
                "normalized_url": norm_url,
                "dedup_key": dedup_key,
                "jd_hash": jd_hash,
                "jd_raw": payload["jd_raw"],
                "fit_score": payload.get("fit_score"),
                "research": payload.get("research", {}),
                "specialized_prompt": payload.get("specialized_prompt", ""),
                "status": payload.get("status", "작성전"),
                "created_at": now_iso,
            }
        ).execute()
        if job_res.data:
            job_id = job_res.data[0].get("id")
    except Exception as exc:
        logger.warning("Supabase jobs insert warning: %s", exc)

    essays = payload.get("essays") or []
    if job_id and essays:
        try:
            rows = [
                {
                    "job_id": job_id,
                    "title": e.get("title", ""),
                    "question": e.get("question", ""),
                    "char_limit": int(e.get("limit", 700)),
                    "draft": e.get("draft", ""),
                    "created_at": now_iso,
                }
                for e in essays
            ]
            supabase_client.table("essays").insert(rows).execute()
        except Exception as exc:
            logger.warning("Supabase essays insert warning: %s", exc)

    return job_id


def send_telegram_notification(payload: Dict[str, Any]) -> bool:
    if not TELEGRAM_TOKEN or not TELEGRAM_CHAT_ID:
        return False
    text = (
        f"📌 [새 채용공고 분석 완료]\n"
        f"• 기업: {payload['company']}\n"
        f"• 직무: {payload['role']}\n"
        f"• 마감일: {payload['deadline']}\n"
        f"• 직무 적합도: {payload.get('fit_score', '-')}점\n"
        f"• 링크: {payload['url']}"
    )
    try:
        resp = requests.post(
            f"https://api.telegram.org/bot{TELEGRAM_TOKEN}/sendMessage",
            json={"chat_id": TELEGRAM_CHAT_ID, "text": text},
            timeout=10,
        )
        return resp.ok
    except Exception as exc:
        logger.warning("Telegram notification failed: %s", exc)
        return False


# ---------------------------------------------------------------------------
# Core Scrape + Pipeline Execution
# ---------------------------------------------------------------------------
async def extract_and_process_page(
    page: Page, raw_url: str, run_pipeline: bool, release_lock=lambda: None
) -> Dict[str, Any]:
    title = await page.title()
    html = await page.content()
    text = await page.inner_text("body") if await page.locator("body").count() > 0 else ""

    state = await detect_page_state(page, html, text)
    if state == "LOGIN_REQUIRED":
        return {
            "status": "LOGIN_REQUIRED",
            "message": "채용 사이트 로그인 후 [로그인 완료 · 이어서 진행]을 눌러주세요.",
        }
    if state == "BLOCKED":
        await browser_manager.close_pending_page(raw_url)
        return {
            "status": "ERROR",
            "message": "사이트 보안 정책(WAF/CAPTCHA 등)에 의해 크롤링이 차단되었습니다.",
        }

    basic = extract_basic_fields_from_html(raw_url, title, html, text)
    # 상세 요강(담당업무·자격요건)이 안쪽 프레임(iframe)에 들어 있는 사이트가 많다 → 프레임 본문도 함께 담는다.
    frame_chunks: List[str] = []
    try:
        for fr in page.frames:
            if fr == page.main_frame:
                continue
            try:
                ft = (await fr.inner_text("body", timeout=3000)).strip()
            except Exception:
                continue
            ft = "\n".join(ln.strip() for ln in ft.splitlines() if ln.strip())
            if len(ft) >= 200:
                frame_chunks.append(ft[:12000])
    except Exception:
        pass
    if frame_chunks:
        basic["jd_raw"] = (basic["jd_raw"] + "\n\n[상세 요강]\n" + "\n\n".join(frame_chunks))[:20000]
        basic["has_frame_body"] = True
    if len(basic["jd_raw"]) < 50:
        await browser_manager.close_pending_page(raw_url)
        return {
            "status": "ERROR",
            "message": "채용공고 본문(JD)을 충분히 추출하지 못했습니다. 페이지 구조를 확인해 주세요.",
        }

    company = basic["company"]
    role = basic["role"]
    deadline = basic["deadline"]
    jd_raw = basic["jd_raw"]

    default_questions = [
        {
            "title": "1. 지원동기 및 입사 후 포부",
            "question": f"{company}와 해당 직무에 지원한 동기와 입사 후 달성하고 싶은 목표를 작성해 주세요.",
            "limit": 700,
        },
        {
            "title": "2. 직무 핵심 역량",
            "question": "지원 직무 수행에 필요한 핵심 역량과 이를 입증할 수 있는 구체적 경험을 기술해 주세요.",
            "limit": 800,
        },
    ]

    # 페이지 조작은 끝났으므로 브라우저 락과 탭을 먼저 풀어, 느린 AI 호출 동안 다른 요청이 막히지 않게 한다.
    await browser_manager.close_pending_page(raw_url)
    release_lock()

    result: Dict[str, Any] = {
        "status": "OK",
        "company": company,
        "role": role,
        "deadline": deadline,
        "deadline_reliable": basic.get("deadline_reliable", False),
        "jd_raw": jd_raw,
        "questions": default_questions,
        "url": raw_url,
    }

    if run_pipeline:
        # 1) 일일 최대 상한선 확인
        today_count = await asyncio.to_thread(get_today_saved_count)
        if today_count >= DAILY_MAX_JOBS:
            result["pipeline_skipped"] = True
            result["skip_reason"] = f"일일 최대 수집 상한선({DAILY_MAX_JOBS}건)에 도달했습니다."
            return result

        # 2) 직무 적합도 산출 (75점 미만 스킵)
        fit_eval = await evaluate_job_fit(company, role, jd_raw)
        company = fit_eval.get("company") or company
        role = fit_eval.get("role") or role
        deadline = fit_eval.get("deadline") or deadline
        questions = fit_eval.get("questions") or default_questions
        fit_score = int(fit_eval.get("fit_score", 0))

        result.update(
            {
                "company": company,
                "role": role,
                "deadline": deadline,
                "questions": questions,
                "fit_score": fit_score,
                "fit_reason": fit_eval.get("reason", ""),
            }
        )

        if fit_score < 75:
            result["pipeline_skipped"] = True
            result["skip_reason"] = f"직무 적합도 {fit_score}점으로 75점 미만이어서 자동 분석을 스킵했습니다."
            return result

        # 3) 3중 중복 차단
        norm_url = normalize_url(raw_url)
        dedup_key = make_dedup_key(company, role, deadline)
        jd_hash = make_jd_hash(jd_raw)
        dup_reason = await asyncio.to_thread(check_duplicate, norm_url, dedup_key, jd_hash)
        if dup_reason:
            result["pipeline_skipped"] = True
            result["skip_reason"] = dup_reason
            return result

        # 4) 75점 이상 공고: Google Search Grounding 기업 동향 + 처우 + 특화 지침 + 초안 생성
        analysis = await generate_full_analysis_and_drafts(company, role, deadline, jd_raw, questions)
        result["research"] = analysis.get("research", {})
        result["specialized_prompt"] = analysis.get("specialized_prompt", "")
        result["essays"] = analysis.get("essays", [])

        # 5) Supabase 저장 + 텔레그램 알림
        record_seen(norm_url, dedup_key, jd_hash)
        increment_local_daily_count()
        job_id = await asyncio.to_thread(save_to_supabase, norm_url, dedup_key, jd_hash, result)
        if job_id is not None:
            result["job_id"] = job_id
        result["telegram_sent"] = await asyncio.to_thread(send_telegram_notification, result)

    return result


# ---------------------------------------------------------------------------
# API Endpoints
# ---------------------------------------------------------------------------
@app.get("/health")
async def health_check() -> Dict[str, Any]:
    return {
        "status": "OK",
        "gemini_configured": bool(gemini_client),
        "supabase_configured": bool(supabase_client),
        "telegram_configured": bool(TELEGRAM_TOKEN and TELEGRAM_CHAT_ID),
        "daily_max_jobs": DAILY_MAX_JOBS,
        "today_saved_count": get_today_saved_count(),
    }


@app.get("/api/config")
async def get_config(request: Request) -> Dict[str, Any]:
    client_host = request.client.host if request.client else ""
    if client_host not in ("127.0.0.1", "::1", "localhost"):
        raise HTTPException(status_code=403, detail="로컬에서만 접근할 수 있습니다.")
    return {
        "gemini_api_key": GEMINI_API_KEY,
        "supabase_url": SUPABASE_URL,
        "supabase_key": SUPABASE_KEY,
    }


@app.post("/api/scrape-job")
async def scrape_job(req: ScrapeRequest) -> Dict[str, Any]:
    raw_url = req.url.strip()
    if not raw_url.startswith(("http://", "https://")):
        return {"status": "ERROR", "message": "유효한 http:// 또는 https:// URL을 입력해 주세요."}

    release = browser_manager.acquire_cb()
    await browser_manager._lock.acquire()
    try:
        try:
            page = await browser_manager.get_or_create_page(raw_url)
            response = await page.goto(raw_url, wait_until="domcontentloaded", timeout=20000)
            if response and response.status >= 400:
                await browser_manager.close_pending_page(raw_url)
                return {
                    "status": "ERROR",
                    "message": f"페이지 접속 실패 (HTTP {response.status}). 마감되었거나 접근할 수 없는 공고입니다.",
                }
            await page.wait_for_timeout(1200)
            return await extract_and_process_page(page, raw_url, req.run_pipeline, release)
        except PlaywrightTimeoutError:
            await browser_manager.close_pending_page(raw_url)
            return {"status": "ERROR", "message": "페이지 응답 시간이 초과되었습니다(Timeout)."}
        except Exception as exc:
            await browser_manager.close_pending_page(raw_url)
            return {"status": "ERROR", "message": f"공고 수집 중 오류가 발생했습니다: {exc}"}
    finally:
        release()


@app.post("/api/scrape-job/resume")
async def scrape_job_resume(req: ScrapeRequest) -> Dict[str, Any]:
    raw_url = req.url.strip()
    release = browser_manager.acquire_cb()
    await browser_manager._lock.acquire()
    try:
        page = browser_manager.get_pending_page(raw_url)
        if not page:
            return {
                "status": "ERROR",
                "message": "열려 있는 브라우저 세션을 찾을 수 없습니다. 공고 수집을 처음부터 다시 시도해 주세요.",
            }
        try:
            await page.wait_for_load_state("domcontentloaded", timeout=15000)
            await page.wait_for_timeout(1000)
            return await extract_and_process_page(page, raw_url, req.run_pipeline, release)
        except PlaywrightTimeoutError:
            return {"status": "ERROR", "message": "로그인 세션 확인 중 응답 시간이 초과되었습니다."}
        except Exception as exc:
            return {"status": "ERROR", "message": f"로그인 후 이어서 진행 중 오류가 발생했습니다: {exc}"}
    finally:
        release()


# ---------------------------------------------------------------------------
# Daily Job Crawler (사람인 / 잡코리아 / 인크루트)
# ---------------------------------------------------------------------------
# 목록 페이지에서 "상세 링크 패턴"만 수집한 뒤, 기존 /api/scrape-job 파이프라인으로 넘긴다.
# CSS 클래스 대신 href 패턴을 쓰므로 사이트 마크업이 바뀌어도 잘 깨지지 않는다.
# 사이트 약관·robots 를 존중해 저빈도(하루 1회, 소량)로만 동작하며, CAPTCHA/차단이 감지되면
# 우회하지 않고 해당 사이트를 즉시 중단한다.
CRAWL_ENABLED = os.getenv("CRAWL_ENABLED", "false").strip().lower() in ("1", "true", "yes")
CRAWL_TIME = (os.getenv("CRAWL_TIME") or "09:00").strip()
CRAWL_SITES = [x.strip().lower() for x in os.getenv("CRAWL_SITES", "saramin,jobkorea,incruit").split(",") if x.strip()]
CRAWL_KEYWORDS = [x.strip() for x in os.getenv("CRAWL_KEYWORDS", "").split(",") if x.strip()] or TARGET_ROLES
CRAWL_PAGES = max(1, int(os.getenv("CRAWL_PAGES") or "1"))
CRAWL_MAX_DETAIL = max(1, int(os.getenv("CRAWL_MAX_DETAIL") or "60"))
# jd(기본): 공고 본문만 수집 / full: 수집 즉시 AI 분석·초안까지 (일일 상한·적합도 필터 적용)
CRAWL_MODE = (os.getenv("CRAWL_MODE") or "jd").strip().lower()
CRAWL_STATE_PATH = os.path.abspath("./crawl_state.json")

SITE_CONFIGS: Dict[str, Dict[str, str]] = {
    "saramin": {
        "name": "사람인",
        "list_url": "https://www.saramin.co.kr/zf_user/search/recruit?searchword={kw}&recruitPage={page}",
        "href_re": r"rec_idx=(\d+)",
        "detail_url": "https://www.saramin.co.kr/zf_user/jobs/relay/view?rec_idx={id}",
    },
    "jobkorea": {
        "name": "잡코리아",
        "list_url": "https://www.jobkorea.co.kr/Search/?stext={kw}&Page_No={page}",
        "href_re": r"/Recruit/GI_Read/(\d+)",
        "detail_url": "https://www.jobkorea.co.kr/Recruit/GI_Read/{id}",
    },
    "incruit": {
        "name": "인크루트",
        "list_url": "https://search.incruit.com/list/search.asp?col=job&kw={kw}&startno={offset}",
        "href_re": r"jobpost\.asp\?job=(\d+)",
        "detail_url": "https://job.incruit.com/jobdb_info/jobpost.asp?job={id}",
    },
}

_crawl_running = False
_last_crawl: Dict[str, Any] = {}
_scheduler_task: Optional["asyncio.Task[None]"] = None


def load_crawl_state() -> Dict[str, Any]:
    try:
        with open(CRAWL_STATE_PATH, "r", encoding="utf-8") as f:
            state = json.load(f)
            if isinstance(state, dict) and isinstance(state.get("done"), dict):
                return state
    except FileNotFoundError:
        pass
    except Exception as exc:
        logger.warning("crawl_state.json read failed: %s", exc)
    return {"done": {}}


def save_crawl_state(state: Dict[str, Any]) -> None:
    # 60일 지난 기록은 정리
    cutoff = (datetime.now(KST) - timedelta(days=60)).strftime("%Y-%m-%d")
    state["done"] = {u: v for u, v in state["done"].items() if v.get("date", "") >= cutoff}
    tmp = CRAWL_STATE_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=1)
    os.replace(tmp, CRAWL_STATE_PATH)


def extract_detail_urls(site_key: str, hrefs: List[str]) -> List[str]:
    """목록 페이지의 모든 href 에서 공고 상세 URL 을 순서 유지·중복 제거하여 정규화한다."""
    cfg = SITE_CONFIGS[site_key]
    pattern = re.compile(cfg["href_re"])
    seen: set[str] = set()
    out: List[str] = []
    for h in hrefs:
        m = pattern.search(h or "")
        if not m or m.group(1) in seen:
            continue
        seen.add(m.group(1))
        out.append(cfg["detail_url"].format(id=m.group(1)))
    return out


CRAWL_SOURCES_PATH = os.path.abspath("./crawl_sources.json")
MAX_SOURCES = 20
ALLOWED_HOSTS = {"saramin": "saramin.co.kr", "jobkorea": "jobkorea.co.kr", "incruit": "incruit.com"}
DETAIL_PAGE_HINTS = {
    "saramin": "/jobs/relay/view",
    "jobkorea": "/Recruit/GI_Read",
    "incruit": "jobpost.asp",
}


def detect_site(url: str) -> Optional[str]:
    host = (urlparse(url).hostname or "").lower()
    for key, dom in ALLOWED_HOSTS.items():
        if host == dom or host.endswith("." + dom):
            return key
    return None


def validate_source_url(url: str) -> tuple[Optional[str], str]:
    """(site_key, error). 검색 결과 '목록' URL 만 허용한다."""
    u = (url or "").strip()
    if not u.startswith(("http://", "https://")):
        return None, "http:// 또는 https:// 로 시작하는 전체 주소를 붙여넣어 주세요."
    site = detect_site(u)
    if not site:
        return None, "지원하는 사이트는 사람인·잡코리아·인크루트입니다."
    if DETAIL_PAGE_HINTS[site].lower() in u.lower():
        return None, "개별 공고 페이지가 아니라, 조건을 적용한 '검색 결과 목록' 페이지의 주소를 붙여넣어 주세요."
    return site, ""


def with_page(site_key: str, url: str, page_no: int) -> str:
    """목록 URL 의 페이지 파라미터를 page_no 로 바꾼다 (1페이지는 원본 그대로)."""
    if page_no <= 1:
        return url
    parsed = urlparse(url)
    qs = dict(parse_qsl(parsed.query, keep_blank_values=True))
    if site_key == "saramin":
        qs["recruitPage"] = str(page_no)
    elif site_key == "jobkorea":
        qs["Page_No"] = str(page_no)
    elif site_key == "incruit":
        qs["page"] = str(page_no)   # job.incruit.com 목록은 page=N (한 페이지 60건)
    return urlunparse(parsed._replace(query=urlencode(qs)))


def _default_sources_file() -> Dict[str, Any]:
    return {
        "settings": {"enabled": CRAWL_ENABLED, "time": CRAWL_TIME if re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", CRAWL_TIME) else "09:00"},
        "sources": [],
        "last_scheduled_date": "",
    }


def load_sources_file() -> Dict[str, Any]:
    data = _default_sources_file()
    try:
        with open(CRAWL_SOURCES_PATH, "r", encoding="utf-8") as f:
            raw = json.load(f)
        if isinstance(raw, dict):
            if isinstance(raw.get("settings"), dict):
                data["settings"].update({k: raw["settings"][k] for k in ("enabled", "time") if k in raw["settings"]})
            if isinstance(raw.get("sources"), list):
                data["sources"] = [x for x in raw["sources"] if isinstance(x, dict) and x.get("url")]
            data["last_scheduled_date"] = str(raw.get("last_scheduled_date", ""))
    except FileNotFoundError:
        pass
    except Exception as exc:
        logger.warning("crawl_sources.json read failed: %s", exc)
    return data


def save_sources_file(data: Dict[str, Any]) -> None:
    tmp = CRAWL_SOURCES_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(tmp, CRAWL_SOURCES_PATH)


async def discover_list_url(site_key: str, url: str) -> tuple[List[str], Optional[str]]:
    """목록 URL 1페이지를 열어 상세 URL 목록을 반환. 차단 감지 시 (빈 목록, 'BLOCKED')."""
    async with browser_manager._lock:
        ctx = await browser_manager.get_context()
        page = await ctx.new_page()
        try:
            resp = await page.goto(url, wait_until="domcontentloaded", timeout=25000)
            await page.wait_for_timeout(2000)
            text = await page.inner_text("body") if await page.locator("body").count() > 0 else ""
            lower = text.lower()
            if (resp and resp.status in (403, 429)) or (
                any(k in lower for k in BLOCK_TEXT_KEYWORDS) and len(text.strip()) < 1500
            ):
                return [], "BLOCKED"
            hrefs = await page.eval_on_selector_all("a[href]", "els => els.map(e => e.href)")
        except Exception as exc:
            logger.warning("[crawl] %s list load failed (%s): %s", site_key, url[:80], exc)
            return [], "ERROR"
        finally:
            try:
                await page.close()
            except Exception:
                pass
    return extract_detail_urls(site_key, hrefs), None


_sources_remote_ok = True


def sources_backend() -> str:
    return "supabase" if (supabase_client and _sources_remote_ok) else "local"


def _remote_failed(exc: Exception) -> None:
    global _sources_remote_ok
    _sources_remote_ok = False
    logger.warning("Supabase crawl_sources 사용 불가 (supabase_schema.sql 실행 여부 확인) → 로컬 파일로 대체: %s", exc)


def sources_load() -> List[Dict[str, Any]]:
    if sources_backend() == "supabase":
        try:
            r = supabase_client.table("crawl_sources").select("*").order("created_at").execute()
            return [x for x in (r.data or []) if isinstance(x, dict) and x.get("url")]
        except Exception as exc:
            _remote_failed(exc)
    return load_sources_file()["sources"]


def sources_insert(item: Dict[str, Any]) -> None:
    if sources_backend() == "supabase":
        try:
            supabase_client.table("crawl_sources").insert(item).execute()
            return
        except Exception as exc:
            _remote_failed(exc)
    data = load_sources_file()
    data["sources"].append(item)
    save_sources_file(data)


def sources_update(source_id: str, patch: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    if sources_backend() == "supabase":
        try:
            r = supabase_client.table("crawl_sources").update(patch).eq("id", source_id).execute()
            return r.data[0] if r.data else None
        except Exception as exc:
            _remote_failed(exc)
    data = load_sources_file()
    for x in data["sources"]:
        if x.get("id") == source_id:
            x.update(patch)
            save_sources_file(data)
            return x
    return None


def sources_delete(source_id: str) -> bool:
    if sources_backend() == "supabase":
        try:
            r = supabase_client.table("crawl_sources").delete().eq("id", source_id).execute()
            return bool(r.data)
        except Exception as exc:
            _remote_failed(exc)
    data = load_sources_file()
    before = len(data["sources"])
    data["sources"] = [x for x in data["sources"] if x.get("id") != source_id]
    if len(data["sources"]) == before:
        return False
    save_sources_file(data)
    return True


def build_scan_targets() -> List[tuple]:
    """(site_key, label, base_url, pages, source_id). 저장된 경로가 있으면 그것만, 없으면 키워드 모드."""
    saved = [x for x in sources_load() if x.get("enabled", True)]
    targets: List[tuple] = []
    if saved:
        for x in saved:
            site = detect_site(x["url"])
            if site:
                targets.append((site, x.get("label") or x["url"][:40], x["url"], max(1, min(5, int(x.get("pages") or 1))), x.get("id")))
        return targets
    for site_key in CRAWL_SITES:
        cfg = SITE_CONFIGS.get(site_key)
        if not cfg:
            logger.warning("[crawl] unknown site '%s' ignored", site_key)
            continue
        for kw in CRAWL_KEYWORDS:
            targets.append((site_key, kw, cfg["list_url"].format(kw=quote(kw), page=1, offset=0), CRAWL_PAGES, None))
    return targets


def update_source_stats(found_by_id: Dict[str, int]) -> None:
    now_iso = datetime.now(KST).isoformat()
    for sid, found in found_by_id.items():
        try:
            sources_update(sid, {"last_run": now_iso, "last_found": found})
        except Exception as exc:
            logger.warning("source stats update failed: %s", exc)


def remember_skip_remote(norm_url: str) -> None:
    """저장하지 않고 건너뛴 공고도 seen_urls 에 남겨, 매일 같은 공고를 다시 분석하지 않게 한다."""
    if not supabase_client:
        return
    try:
        supabase_client.table("seen_urls").insert(
            {
                "normalized_url": norm_url,
                "dedup_key": f"skip|{norm_url}",
                "jd_hash": f"skip|{norm_url}",
                "created_at": datetime.now(KST).isoformat(),
            }
        ).execute()
    except Exception as exc:
        logger.warning("skip marker insert failed: %s", exc)


def send_telegram_text(text: str) -> bool:
    if not TELEGRAM_TOKEN or not TELEGRAM_CHAT_ID:
        return False
    try:
        return requests.post(
            f"https://api.telegram.org/bot{TELEGRAM_TOKEN}/sendMessage",
            json={"chat_id": TELEGRAM_CHAT_ID, "text": text},
            timeout=10,
        ).ok
    except Exception as exc:
        logger.warning("Telegram text failed: %s", exc)
        return False


async def collect_job_only(url: str) -> Dict[str, Any]:
    """공고 본문(JD)만 수집해 '수집됨' 상태로 저장한다. AI 호출 없음 (자소서는 웹에서 선택 후 RUN)."""
    res = await scrape_job(ScrapeRequest(url=url, run_pipeline=False))
    if res.get("status") != "OK":
        return res
    # 마감이 확실히 지난 공고는 저장하지 않는다 (다시 열지 않도록 건너뜀 기록은 호출부가 남김)
    if res.get("deadline_reliable") and res.get("deadline") and res["deadline"] < today_kst_str():
        res["pipeline_skipped"] = True
        res["skip_reason"] = f"마감 지난 공고({res['deadline']})"
        return res
    norm_url = normalize_url(url)
    dedup_key = make_dedup_key(res["company"], res["role"], res["deadline"])
    jd_hash = make_jd_hash(res["jd_raw"])
    dup_reason = await asyncio.to_thread(check_duplicate, norm_url, dedup_key, jd_hash)
    if dup_reason:
        res["pipeline_skipped"] = True
        res["skip_reason"] = dup_reason
        return res
    record_seen(norm_url, dedup_key, jd_hash)
    res["status_label"] = "수집됨"
    job_id = await asyncio.to_thread(
        save_to_supabase, norm_url, dedup_key, jd_hash,
        {**res, "status": "수집됨", "fit_score": None, "research": {}, "specialized_prompt": "", "essays": []},
    )
    if job_id is not None:
        res["job_id"] = job_id
    elif supabase_client:
        # DB 에 저장되지 않았는데 '저장됨'으로 세지 않도록 오류로 돌려준다 (권한/키 문제 가능)
        return {
            "status": "ERROR",
            "message": "DB 저장에 실패했습니다. SUPABASE_KEY 가 서버용(service_role/secret) 키인지 확인하세요.",
        }
    return res


def save_crawl_history(summary: Dict[str, Any]) -> None:
    """수집 1회 결과(검색됨/이미 적재/신규/스킵/오류)를 Supabase crawl_history 에 기록한다."""
    if not supabase_client:
        return
    try:
        discovered = int(summary.get("discovered", 0))
        new = int(summary.get("new", 0))
        supabase_client.table("crawl_history").insert({
            "trigger": summary.get("trigger"),
            "status": summary.get("status"),
            "started_at": summary.get("started_at"),
            "finished_at": summary.get("finished_at"),
            "discovered": discovered,
            "already_loaded": max(0, discovered - new),
            "new_found": new,
            "saved": int(summary.get("saved", 0)),
            "skipped": int(summary.get("skipped", 0)),
            "errors": int(summary.get("errors", 0)),
            "sites": summary.get("sites"),
            "stopped_reason": summary.get("stopped_reason") or None,
            "message": summary.get("message"),
            "error_items": summary.get("error_items") or None,
        }).execute()
    except Exception as exc:
        logger.warning("crawl_history 기록 실패 (supabase_schema.sql 의 crawl_history 생성 여부 확인): %s", exc)


async def run_crawl(trigger: str = "manual") -> Dict[str, Any]:
    """사이트·키워드별 목록 수집 → 신규 URL 필터 → 기존 파이프라인 실행."""
    global _crawl_running, _last_crawl
    if _crawl_running:
        return {"status": "BUSY", "message": "이미 수집이 진행 중입니다."}
    _crawl_running = True
    started = datetime.now(KST)
    summary: Dict[str, Any] = {
        "status": "RUNNING", "trigger": trigger, "started_at": started.isoformat(),
        "sites": {}, "discovered": 0, "new": 0, "saved": 0, "skipped": 0, "errors": 0, "stopped_reason": "", "error_items": [],
    }
    _last_crawl = summary
    try:
        state = load_crawl_state()
        candidates: List[str] = []
        site_stats: Dict[str, Dict[str, Any]] = {}
        source_found: Dict[str, int] = {}
        blocked_sites: set[str] = set()
        load_failures: Dict[str, int] = {}
        for site_key, label, base_url, pages, source_id in build_scan_targets():
            st = site_stats.setdefault(site_key, {"found": 0, "note": ""})
            if site_key in blocked_sites:
                continue
            found = 0
            for page_no in range(1, pages + 1):
                list_url = with_page(site_key, base_url, page_no)
                urls, err = await discover_list_url(site_key, list_url)
                if err == "ERROR":   # 일시적 타임아웃 대비 한 번 재시도
                    await asyncio.sleep(5)
                    urls, err = await discover_list_url(site_key, list_url)
                if err == "BLOCKED":
                    blocked_sites.add(site_key)
                    st["note"] = "BLOCKED (차단 감지, 이 사이트는 오늘 중단)"
                    break
                if err == "ERROR":
                    load_failures[site_key] = load_failures.get(site_key, 0) + 1
                    st["note"] = f"목록 {page_no}페이지 접속 실패(재시도 포함, 타임아웃 등)"
                    summary["errors"] += 1
                    summary["error_items"].append({"url": list_url, "reason": "목록 페이지 로드 실패(타임아웃/접속 불가)"})
                    if load_failures[site_key] >= 2:
                        blocked_sites.add(site_key)
                        st["note"] = "BLOCKED (접속 불가: 이 서버에서 연결이 계속 실패해 이번 실행에서 중단)"
                    break
                new_on_page = [u for u in urls if u not in candidates]
                found += len(new_on_page)
                candidates.extend(new_on_page)
                await asyncio.sleep(random.uniform(2, 4))
                if page_no > 1 and not new_on_page:
                    break   # 다음 페이지에 새 공고가 없으면 더 넘기지 않음
            st["found"] += found
            if source_id:
                source_found[source_id] = found
            logger.info("[crawl] %s / %s: %d links %s", SITE_CONFIGS[site_key]["name"], label, found, st["note"])
        summary["sites"] = site_stats
        if not site_stats:
            summary["stopped_reason"] = "수집 경로가 없습니다. [수집 경로] 탭에서 검색 URL을 추가하세요."
        update_source_stats(source_found)

        # 중복 제거(입력 순서 유지) + 이미 처리한 URL 제외
        unique = list(dict.fromkeys(candidates))
        summary["discovered"] = len(unique)
        fresh = [u for u in unique if normalize_url(u) not in state["done"] and normalize_url(u) not in _local_seen_urls]
        # DB 에 이미 있는 URL 제외 (재시작·다른 PC 대비)
        if supabase_client and fresh:
            def _filter_seen(urls: List[str]) -> List[str]:
                keep = []
                for u in urls:
                    try:
                        r = supabase_client.table("seen_urls").select("id").eq("normalized_url", normalize_url(u)).limit(1).execute()
                        if not r.data:
                            keep.append(u)
                    except Exception:
                        keep.append(u)
                return keep
            fresh = await asyncio.to_thread(_filter_seen, fresh)
        summary["new"] = len(fresh)
        batch = fresh[:CRAWL_MAX_DETAIL]

        consecutive_errors = 0
        for url in batch:
            norm = normalize_url(url)
            if CRAWL_MODE == "full":
                res = await scrape_job(ScrapeRequest(url=url, run_pipeline=True))
            else:
                res = await collect_job_only(url)
            status = res.get("status")
            if status == "LOGIN_REQUIRED":
                await browser_manager.close_pending_page(url)
                state["done"][norm] = {"date": today_kst_str(), "status": "login_required"}
                await asyncio.to_thread(remember_skip_remote, norm)
                summary["skipped"] += 1
            elif status == "ERROR":
                summary["errors"] += 1
                summary["error_items"].append({"url": url, "reason": str(res.get("message", ""))[:200]})
                consecutive_errors += 1
                if consecutive_errors >= 3:
                    summary["stopped_reason"] = "연속 오류 3회로 중단 (" + str(res.get("message", "차단 또는 네트워크 문제 가능"))[:120] + ")"
                    break
                await asyncio.sleep(random.uniform(2, 4))
                continue  # 오류는 기록하지 않아 다음 실행에서 재시도
            else:
                consecutive_errors = 0
                reason = res.get("skip_reason", "")
                if res.get("pipeline_skipped"):
                    if "일일 최대" in reason:
                        summary["stopped_reason"] = reason
                        break
                    state["done"][norm] = {"date": today_kst_str(), "status": "skipped", "reason": reason[:80]}
                    await asyncio.to_thread(remember_skip_remote, norm)
                    summary["skipped"] += 1
                else:
                    state["done"][norm] = {"date": today_kst_str(), "status": "saved"}
                    summary["saved"] += 1
            save_crawl_state(state)
            await asyncio.sleep(random.uniform(2, 4))
        save_crawl_state(state)
        summary["status"] = "OK"
    except Exception as exc:
        logger.exception("[crawl] failed")
        summary["status"] = "ERROR"
        summary["message"] = f"{type(exc).__name__}: {exc}"[:500]
    finally:
        summary["finished_at"] = datetime.now(KST).isoformat()
        _crawl_running = False
        logger.info("[crawl] done: %s", {k: v for k, v in summary.items() if k != "sites"})
        await asyncio.to_thread(save_crawl_history, summary)
    return summary


async def crawl_scheduler() -> None:
    """30초마다 설정을 확인해, 설정 시각이 지났고 오늘 아직 실행 전이면 수집을 돌린다.
    (PC 가 설정 시각에 꺼져 있었더라도 켜지면 그날 한 번 실행한다.)"""
    while True:
        try:
            data = load_sources_file()
            st = data["settings"]
            today = today_kst_str()
            if (
                st.get("enabled")
                and not _crawl_running
                and data.get("last_scheduled_date") != today
                and datetime.now(KST).strftime("%H:%M") >= str(st.get("time", "09:00"))
            ):
                data["last_scheduled_date"] = today
                save_sources_file(data)
                await run_crawl("schedule")
        except Exception:
            logger.exception("[crawl] scheduler loop error")
        await asyncio.sleep(30)


@app.on_event("startup")
async def on_startup() -> None:
    global _scheduler_task
    _scheduler_task = asyncio.create_task(crawl_scheduler())
    st = load_sources_file()["settings"]
    logger.info("[crawl] scheduler %s (%s KST)", "ON" if st.get("enabled") else "OFF", st.get("time"))


def _require_local(request: Request) -> None:
    host = request.client.host if request.client else ""
    if host not in ("127.0.0.1", "::1", "localhost"):
        raise HTTPException(status_code=403, detail="로컬에서만 접근할 수 있습니다.")


class SourceIn(BaseModel):
    url: str
    label: str = ""
    pages: int = 1


class SourcePatch(BaseModel):
    enabled: Optional[bool] = None
    label: Optional[str] = None
    pages: Optional[int] = None


class SettingsIn(BaseModel):
    enabled: bool
    time: str


class TestIn(BaseModel):
    url: str


@app.get("/api/crawl/sources")
async def crawl_sources_list(request: Request) -> Dict[str, Any]:
    _require_local(request)
    data = load_sources_file()
    sources = sources_load()
    return {
        "settings": data["settings"],
        "sources": sources,
        "sources_backend": sources_backend(),
        "running": _crawl_running,
        "last": _last_crawl,
        "fallback_keywords": CRAWL_KEYWORDS if not sources else [],
    }


@app.post("/api/crawl/sources")
async def crawl_sources_add(body: SourceIn, request: Request) -> Dict[str, Any]:
    _require_local(request)
    url = body.url.strip()
    site, err = validate_source_url(url)
    if err:
        raise HTTPException(status_code=400, detail=err)
    existing = sources_load()
    if len(existing) >= MAX_SOURCES:
        raise HTTPException(status_code=400, detail=f"수집 경로는 최대 {MAX_SOURCES}개까지 등록할 수 있습니다.")
    if any(x["url"] == url for x in existing):
        raise HTTPException(status_code=409, detail="이미 등록된 주소입니다.")
    item = {
        "id": uuid.uuid4().hex[:8],
        "site": site,
        "label": body.label.strip()[:40] or f"{SITE_CONFIGS[site]['name']} 조건 {len(existing) + 1}",
        "url": url,
        "pages": max(1, min(3, body.pages)),
        "enabled": True,
        "created_at": datetime.now(KST).isoformat(),
    }
    sources_insert(item)
    return item


@app.patch("/api/crawl/sources/{source_id}")
async def crawl_sources_patch(source_id: str, body: SourcePatch, request: Request) -> Dict[str, Any]:
    _require_local(request)
    patch: Dict[str, Any] = {}
    if body.enabled is not None:
        patch["enabled"] = body.enabled
    if body.label is not None and body.label.strip():
        patch["label"] = body.label.strip()[:40]
    if body.pages is not None:
        patch["pages"] = max(1, min(3, body.pages))
    if not patch:
        raise HTTPException(status_code=400, detail="변경할 내용이 없습니다.")
    updated = sources_update(source_id, patch)
    if not updated:
        raise HTTPException(status_code=404, detail="경로를 찾을 수 없습니다.")
    return updated


@app.delete("/api/crawl/sources/{source_id}")
async def crawl_sources_delete(source_id: str, request: Request) -> Dict[str, Any]:
    _require_local(request)
    if not sources_delete(source_id):
        raise HTTPException(status_code=404, detail="경로를 찾을 수 없습니다.")
    return {"status": "OK"}


@app.put("/api/crawl/settings")
async def crawl_settings_put(body: SettingsIn, request: Request) -> Dict[str, Any]:
    _require_local(request)
    if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", body.time.strip()):
        raise HTTPException(status_code=400, detail="시간은 HH:MM 형식이어야 합니다 (예: 09:00).")
    data = load_sources_file()
    data["settings"] = {"enabled": body.enabled, "time": body.time.strip()}
    save_sources_file(data)
    return data["settings"]


@app.post("/api/crawl/test")
async def crawl_test(body: TestIn, request: Request) -> Dict[str, Any]:
    """붙여넣은 목록 URL 이 실제로 공고 링크를 몇 개 내는지 확인만 한다 (분석·저장 없음)."""
    _require_local(request)
    url = body.url.strip()
    site, err = validate_source_url(url)
    if err:
        return {"status": "ERROR", "message": err}
    if _crawl_running:
        return {"status": "BUSY", "message": "수집이 진행 중입니다. 끝난 뒤 다시 시도해 주세요."}
    urls, derr = await discover_list_url(site, url)
    if derr == "BLOCKED":
        return {"status": "ERROR", "site": site, "message": "사이트 차단/CAPTCHA 가 감지되었습니다. 열린 Chrome 창에서 직접 확인해 주세요."}
    if derr:
        return {"status": "ERROR", "site": site, "message": "페이지를 열지 못했습니다. 주소와 네트워크를 확인해 주세요."}
    return {
        "status": "OK",
        "site": site,
        "site_name": SITE_CONFIGS[site]["name"],
        "count": len(urls),
        "sample": urls[:3],
        "message": f"공고 링크 {len(urls)}개를 찾았습니다." if urls else "공고 링크를 찾지 못했습니다. 검색 결과 목록 페이지 주소가 맞는지 확인해 주세요.",
    }


@app.post("/api/crawl/run")
async def crawl_run(request: Request) -> Dict[str, Any]:
    _require_local(request)
    if _crawl_running:
        return {"status": "BUSY", "message": "이미 수집이 진행 중입니다."}
    asyncio.create_task(run_crawl("manual"))
    return {"status": "STARTED", "message": "백그라운드에서 수집을 시작했습니다."}


@app.get("/api/crawl/status")
async def crawl_status() -> Dict[str, Any]:
    st = load_sources_file()["settings"]
    return {
        "enabled": bool(st.get("enabled")),
        "running": _crawl_running,
        "schedule": f"{st.get('time')} KST" if st.get("enabled") else None,
        "last": _last_crawl,
    }


if __name__ == "__main__":
    uvicorn.run("agent:app", host="127.0.0.1", port=8000, reload=False)
