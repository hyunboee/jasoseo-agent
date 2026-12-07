"""한 번 실행하고 끝나는 수집 진입점 (GitHub Actions / 작업 스케줄러용).

agent.py 의 run_crawl() 을 그대로 호출한다. 서버(FastAPI)는 띄우지 않는다.
종료 코드: 0 = 정상, 1 = 오류 또는 전 사이트 차단(Actions 실패 메일로 알 수 있게 함).
"""
import asyncio
import json
import sys

import agent


async def main() -> int:
    if not agent.supabase_client:
        print("[warn] SUPABASE_URL/SUPABASE_KEY 가 없어 중복 방지·저장이 이번 실행에만 유효합니다.", file=sys.stderr)
    try:
        summary = await agent.run_crawl("github-actions")
    finally:
        await agent.browser_manager.shutdown()

    print(json.dumps(summary, ensure_ascii=False, indent=2))

    sites = summary.get("sites", {})
    blocked = [k for k, v in sites.items() if "BLOCKED" in (v.get("note") or "")]
    lines = [
        "📊 [자동 수집 완료]",
        f"• 발견 {summary.get('discovered', 0)} · 신규 {summary.get('new', 0)} · 저장 {summary.get('saved', 0)} · 스킵 {summary.get('skipped', 0)} · 오류 {summary.get('errors', 0)}",
    ]
    if blocked:
        lines.append("⚠ 차단 감지: " + ", ".join(agent.SITE_CONFIGS[k]["name"] for k in blocked))
    if summary.get("stopped_reason"):
        lines.append("⚠ " + summary["stopped_reason"])
    if summary.get("status") == "ERROR":
        lines.append("❌ " + str(summary.get("message", "알 수 없는 오류")))
    await asyncio.to_thread(agent.send_telegram_text, "\n".join(lines))

    all_blocked = bool(sites) and len(blocked) == len(sites)
    nothing_saved = summary.get("saved", 0) == 0 and summary.get("errors", 0) > 0
    return 1 if (summary.get("status") == "ERROR" or all_blocked or nothing_saved) else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
