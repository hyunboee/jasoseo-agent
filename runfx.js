// ✨ RUN 연출: AI 에이전트가 작업하는 화면 (신경망 캔버스 + 회전 오브 + 터미널 로그 + 단계 표시)
// 실제 진행 상황(단계·공고·진행 문구)을 그대로 보여 주고, 끝나면 폭죽으로 마무리한다.
(function () {
  'use strict';
  const CSS = `
#runfx{position:absolute;inset:0;z-index:30;background:radial-gradient(ellipse at 50% 40%,#1b1450 0%,#0a0824 55%,#04030f 100%);color:#e8ecff;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI','Malgun Gothic',sans-serif;overflow:hidden;opacity:0;transition:opacity .5s}
#runfx.on{opacity:1}
#runfx canvas{position:absolute;inset:0;width:100%;height:100%}
#runfx .scan{position:absolute;left:0;right:0;height:140px;background:linear-gradient(to bottom,transparent,rgba(120,140,255,.12),transparent);animation:rfx-scan 4.2s linear infinite;pointer-events:none}
#runfx .grid{position:absolute;inset:0;background-image:linear-gradient(rgba(120,140,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(120,140,255,.07) 1px,transparent 1px);background-size:46px 46px;mask-image:radial-gradient(ellipse at center,#000 30%,transparent 78%);-webkit-mask-image:radial-gradient(ellipse at center,#000 30%,transparent 78%);animation:rfx-grid 9s linear infinite}
#runfx .center{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;text-align:center;width:min(92%,720px)}
#runfx .orb{position:relative;width:210px;height:210px;margin-bottom:22px}
#runfx .orb i{position:absolute;inset:0;border-radius:50%;border:2px solid transparent}
#runfx .orb .r1{border-top-color:#7cf2ff;border-right-color:#7cf2ff55;animation:rfx-spin 2.4s linear infinite;box-shadow:0 0 28px #4de3ff55}
#runfx .orb .r2{inset:16px;border-bottom-color:#c77dff;border-left-color:#c77dff55;animation:rfx-spin 3.4s linear infinite reverse;box-shadow:0 0 28px #b25bff55}
#runfx .orb .r3{inset:34px;border-top-color:#ff7ad9;border-right-color:#ff7ad955;animation:rfx-spin 5s linear infinite}
#runfx .orb .r4{inset:-14px;border:1px dashed #8aa2ff66;animation:rfx-spin 18s linear infinite reverse}
#runfx .orb .core{position:absolute;inset:56px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0%,#9fe9ff 18%,#6a5cff 55%,#2b1a86 100%);box-shadow:0 0 60px #6a5cffcc,0 0 120px #4de3ff88,inset 0 0 26px #ffffff88;animation:rfx-pulse 1.8s ease-in-out infinite;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:30px;letter-spacing:1px;color:#0a0824;text-shadow:0 0 12px #fff}
#runfx .orb b{position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px;border-radius:50%;background:#fff;box-shadow:0 0 14px 4px #7cf2ff}
#runfx .orb .p1{animation:rfx-orbit 2.4s linear infinite}
#runfx .orb .p2{animation:rfx-orbit2 3.4s linear infinite;background:#e0b3ff;box-shadow:0 0 14px 4px #c77dff}
#runfx .orb .p3{animation:rfx-orbit3 5s linear infinite;background:#ffb3ec;box-shadow:0 0 14px 4px #ff7ad9}
#runfx h1{margin:0;font-size:clamp(28px,5vw,46px);font-weight:900;letter-spacing:.18em;background:linear-gradient(90deg,#7cf2ff,#c77dff,#ff7ad9,#7cf2ff);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:rfx-shine 4s linear infinite;filter:drop-shadow(0 0 18px #7c6bff88)}
#runfx .sub{margin-top:6px;font-size:12px;letter-spacing:.35em;color:#9fb0ff;text-transform:uppercase}
#runfx .job{margin-top:18px;font-size:15px;font-weight:700;color:#fff}
#runfx .job small{font-weight:500;color:#9fb0ff;margin-left:6px}
#runfx .step{margin-top:8px;min-height:22px;font-size:13px;color:#cfd8ff;max-width:640px}
#runfx .step::after{content:'▍';margin-left:2px;animation:rfx-blink 1s steps(1) infinite;color:#7cf2ff}
#runfx .stages{margin-top:22px;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap}
#runfx .stg{display:flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;font-size:12px;font-weight:700;border:1px solid #4a56a8;color:#7d89c9;background:#0d0b2e99;backdrop-filter:blur(4px);transition:all .4s}
#runfx .stg .dot{width:8px;height:8px;border-radius:50%;background:#4a56a8}
#runfx .stg.act{color:#fff;border-color:#7cf2ff;background:linear-gradient(90deg,#2c2a8c99,#6a3fb899);box-shadow:0 0 22px #4de3ff55}
#runfx .stg.act .dot{background:#7cf2ff;box-shadow:0 0 12px #7cf2ff;animation:rfx-pulse 1s infinite}
#runfx .stg.done{color:#9dffd2;border-color:#3ddc97}
#runfx .stg.done .dot{background:#3ddc97}
#runfx .bar{margin-top:22px;width:min(80vw,460px);height:6px;border-radius:99px;background:#1a1850;overflow:hidden;box-shadow:0 0 18px #4a56a855}
#runfx .bar i{display:block;height:100%;width:8%;border-radius:99px;background:linear-gradient(90deg,#4de3ff,#9b6bff,#ff7ad9);background-size:200% 100%;animation:rfx-shine 1.6s linear infinite;transition:width .9s cubic-bezier(.2,.8,.2,1);box-shadow:0 0 14px #9b6bff}
#runfx .meta{margin-top:10px;font-size:11px;color:#8d99d6;font-variant-numeric:tabular-nums;letter-spacing:.08em}
#runfx .term{position:absolute;left:18px;bottom:18px;width:min(400px,46%);height:168px;padding:10px 12px;border-radius:12px;border:1px solid #3a46a0;background:#070620cc;backdrop-filter:blur(6px);font:11px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#8ff0c8;overflow:hidden;box-shadow:0 0 30px #2a2f9055}
#runfx .term .hd{color:#7d89c9;margin-bottom:4px;letter-spacing:.1em}
#runfx .term .ln{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;animation:rfx-in .35s ease-out}
#runfx .term .ln.sys{color:#7cf2ff}
#runfx .term .ln.dim{color:#5d6cb0}
#runfx .hex{position:absolute;right:18px;bottom:18px;width:min(280px,34%);font:10px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#5f6fd0;text-align:right;opacity:.75;letter-spacing:.06em;pointer-events:none;white-space:pre}
#runfx .btns{position:absolute;right:14px;top:12px;display:flex;gap:8px}
#runfx .btns button{font-size:12px;font-weight:700;color:#cfd8ff;background:#14124a99;border:1px solid #4a56a8;border-radius:10px;padding:7px 14px;cursor:pointer;backdrop-filter:blur(4px)}
#runfx .btns button:hover{background:#2a2a8099;color:#fff}
#runfx .finale{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%) scale(.6);font-size:clamp(30px,6vw,60px);font-weight:900;letter-spacing:.2em;opacity:0;pointer-events:none;text-align:center;text-shadow:0 0 30px currentColor}
#runfx.fin .center{animation:rfx-out .7s forwards}
#runfx.fin .finale{animation:rfx-pop 1.4s cubic-bezier(.2,1.4,.3,1) forwards}
#runfx.fin.ok .finale{color:#9dffd2}
#runfx.fin.bad .finale{color:#ff9aa8}
@keyframes rfx-spin{to{transform:rotate(360deg)}}
@keyframes rfx-pulse{0%,100%{transform:scale(1);filter:brightness(1)}50%{transform:scale(1.07);filter:brightness(1.25)}}
@keyframes rfx-shine{to{background-position:300% 0}}
@keyframes rfx-blink{50%{opacity:0}}
@keyframes rfx-scan{from{top:-140px}to{top:100%}}
@keyframes rfx-grid{to{background-position:46px 46px}}
@keyframes rfx-in{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:none}}
@keyframes rfx-orbit{from{transform:rotate(0) translateX(105px)}to{transform:rotate(360deg) translateX(105px)}}
@keyframes rfx-orbit2{from{transform:rotate(120deg) translateX(89px)}to{transform:rotate(-240deg) translateX(89px)}}
@keyframes rfx-orbit3{from{transform:rotate(240deg) translateX(71px)}to{transform:rotate(600deg) translateX(71px)}}
@keyframes rfx-out{to{opacity:0;transform:translate(-50%,-50%) scale(.92)}}
@keyframes rfx-pop{0%{opacity:0;transform:translate(-50%,-50%) scale(.6)}25%{opacity:1;transform:translate(-50%,-50%) scale(1.08)}80%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.05)}}
#runfx.sm .term,#runfx.sm .hex{display:none}#runfx.sm .orb{transform:scale(.72);margin:-20px 0 -4px}#runfx.sm .stages{margin-top:14px}#runfx.sm .bar{margin-top:14px}
@media (prefers-reduced-motion:reduce){#runfx *{animation-duration:.01s!important;animation-iteration-count:1!important}}
`;
  const FLAVOR = ['공고 원문 토큰화', '문항 패턴 탐색', '글자수 제한 파싱', '기업 동향 소스 조회', '핵심 키워드 추출', '경험 창고 인덱스 로드', '프롬프트 재료 조립'];
  let el, cv, cx, W = 0, H = 0, raf = 0, nodes = [], pulses = [], sparks = [], t0 = 0, total = 1, cur = { stage: 1, idx: 1 };
  let logBox, stepEl, jobEl, barEl, metaEl, stgEls = [], hexEl, timers = [], lastStep = '', running = false, hidden = false, finishAt = 0, finishOk = true;
  const $ = (s) => el.querySelector(s);

  function build() {
    if (el) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'runfx';
    el.innerHTML = `<div class="grid"></div><canvas></canvas><div class="scan"></div>
      <div class="btns"><button type="button" data-a="hide">백그라운드로 보내기 ✕</button></div>
      <div class="center">
        <div class="orb"><i class="r4"></i><i class="r1"></i><i class="r2"></i><i class="r3"></i><b class="p1"></b><b class="p2"></b><b class="p3"></b><div class="core">AI</div></div>
        <h1>AI AGENT</h1><div class="sub">autonomous job-application engine</div>
        <div class="job"></div><div class="step"></div>
        <div class="stages"></div>
        <div class="bar"><i></i></div><div class="meta"></div>
      </div>
      <div class="term"><div class="hd">● agent.log</div><div class="lines"></div></div>
      <div class="hex"></div><div class="finale"></div>`;
    (document.getElementById('pane-right') || document.body).appendChild(el);
    cv = el.querySelector('canvas'); cx = cv.getContext('2d');
    logBox = $('.lines'); stepEl = $('.step'); jobEl = $('.job'); barEl = $('.bar i'); metaEl = $('.meta'); hexEl = $('.hex');
    el.querySelector('[data-a=hide]').onclick = hide;
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && running && !hidden) hide(); });
    document.addEventListener('click', (e) => { if (running && hidden && e.target.closest && e.target.closest('#run-banner')) show(); });
    window.addEventListener('resize', resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(el);
  }
  function resize() {
    if (!cv) return;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    W = el.clientWidth || innerWidth; H = el.clientHeight || innerHeight; el.classList.toggle('sm', W < 760 || H < 640); cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.round(Math.min(90, Math.max(28, W * H / 12000)));
    nodes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, r: 1 + Math.random() * 1.8, h: [190, 265, 320][Math.floor(Math.random() * 3)] }));
  }
  function addLog(txt, cls) {
    if (!logBox) return;
    const d = document.createElement('div'); d.className = 'ln ' + (cls || ''); d.textContent = txt; logBox.appendChild(d);
    while (logBox.children.length > 8) logBox.removeChild(logBox.firstChild);
  }
  const ts = () => { const s = Math.floor((Date.now() - t0) / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

  function frame() {
    raf = requestAnimationFrame(frame);
    if (hidden || !el || el.style.display === 'none') return;
    cx.clearRect(0, 0, W, H);
    cx.globalCompositeOperation = 'lighter';
    // 노드 이동 + 연결선
    for (const a of nodes) { a.x += a.vx; a.y += a.vy; if (a.x < 0 || a.x > W) a.vx *= -1; if (a.y < 0 || a.y > H) a.vy *= -1; }
    const edges = [];
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
      if (d2 < 22000) { const al = (1 - d2 / 22000) * .32; cx.strokeStyle = `hsla(${(a.h + b.h) / 2},90%,68%,${al})`; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke(); edges.push([a, b]); }
    }
    for (const a of nodes) { cx.fillStyle = `hsla(${a.h},95%,72%,.9)`; cx.beginPath(); cx.arc(a.x, a.y, a.r, 0, 6.283); cx.fill(); }
    // 데이터 펄스
    if (edges.length && pulses.length < 26 && Math.random() < .35) { const e = edges[Math.floor(Math.random() * edges.length)]; pulses.push({ a: e[0], b: e[1], t: 0, v: .012 + Math.random() * .02, h: e[0].h }); }
    pulses = pulses.filter(p => (p.t += p.v) < 1);
    for (const p of pulses) { const x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t; const g = cx.createRadialGradient(x, y, 0, x, y, 12); g.addColorStop(0, `hsla(${p.h},100%,85%,.95)`); g.addColorStop(1, 'transparent'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 12, 0, 6.283); cx.fill(); }
    // 폭죽 입자
    sparks = sparks.filter(s => (s.life -= .012) > 0);
    for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += .06; s.vx *= .992; cx.fillStyle = `hsla(${s.h},100%,70%,${Math.max(0, s.life)})`; cx.beginPath(); cx.arc(s.x, s.y, s.r, 0, 6.283); cx.fill(); }
    cx.globalCompositeOperation = 'source-over';
    // 시간·진행 표시
    if (running) {
      const frac = Math.min(.96, ((cur.idx - 1) + (cur.stage - 1) / 2 + Math.min(.45, (Date.now() - stageAt) / 70000)) / total);
      barEl.style.width = Math.max(8, frac * 100) + '%';
      metaEl.textContent = `ELAPSED ${ts()}  ·  JOB ${cur.idx}/${total}  ·  STAGE ${cur.stage}/${(window.RUN_STAGES || [1, 2]).length}`;
      if ((frame.n = (frame.n || 0) + 1) % 6 === 0) hexEl.textContent = Array.from({ length: 5 }, () => Array.from({ length: 6 }, () => Math.floor(Math.random() * 65535).toString(16).padStart(4, '0')).join(' ')).join('\n');
    }
    if (finishAt && Date.now() > finishAt) teardown();
  }
  let stageAt = 0;
  function burst() {
    for (let k = 0; k < 7; k++) setTimeout(() => {
      const x = W * (.2 + Math.random() * .6), y = H * (.18 + Math.random() * .35), h = Math.floor(Math.random() * 360);
      for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 4.2; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2, r: 1.2 + Math.random() * 2, h: h + Math.random() * 40, life: 1 }); }
    }, k * 170);
  }
  function drawStages() {
    const names = window.RUN_STAGES || ['분석', '정리'];
    const box = $('.stages'); box.innerHTML = '';
    stgEls = names.map((n, k) => { const d = document.createElement('div'); d.className = 'stg'; d.innerHTML = '<span class="dot"></span><span></span>'; d.lastChild.textContent = (k + 1) + '. ' + n; box.appendChild(d); return d; });
  }
  function paintStages() { stgEls.forEach((d, k) => { d.className = 'stg' + (k + 1 < cur.stage ? ' done' : k + 1 === cur.stage ? ' act' : ''); }); }

  function start(n) {
    build(); total = Math.max(1, n || 1); cur = { stage: 1, idx: 1 }; running = true; hidden = false; finishAt = 0; stageAt = Date.now(); t0 = Date.now(); lastStep = '';
    el.classList.remove('fin', 'ok', 'bad'); el.style.display = ''; sparks = []; pulses = [];
    logBox.innerHTML = ''; stepEl.textContent = '에이전트 기동 중'; jobEl.textContent = ''; barEl.style.width = '8%';
    drawStages(); paintStages(); resize();
    requestAnimationFrame(() => el.classList.add('on'));
    addLog('$ agent --run ×' + total, 'sys'); addLog('연결 확인 · 모델 3.8 flash', 'dim');
    timers.forEach(clearInterval); timers = [];
    let fi = 0;
    timers.push(setInterval(() => { if (running) addLog('[' + ts() + '] ' + FLAVOR[fi++ % FLAVOR.length] + ' …', 'dim'); }, 2600));
    if (!raf) frame();
  }
  function update(i) {
    if (!el || !running) return;
    if (i.stage !== cur.stage || i.idx !== cur.idx) stageAt = Date.now();
    cur = { stage: i.stage || 1, idx: i.idx || 1 }; total = i.total || total;
    jobEl.innerHTML = ''; jobEl.appendChild(document.createTextNode(i.job || '')); if (i.role) { const s = document.createElement('small'); s.textContent = i.role; jobEl.appendChild(s); }
    stepEl.textContent = i.step || '';
    if (i.step && i.step !== lastStep) { lastStep = i.step; addLog('[' + ts() + '] ▸ ' + i.step, 'sys'); }
    paintStages();
  }
  function stop(ok, done, all) {
    if (!el || !running) return;
    running = false; timers.forEach(clearInterval); timers = [];
    finishOk = !!ok; el.classList.add('fin', ok ? 'ok' : 'bad');
    $('.finale').textContent = ok ? 'COMPLETE' : 'ABORTED';
    barEl.style.width = '100%'; stgEls.forEach(d => { d.className = 'stg ' + (ok ? 'done' : ''); });
    addLog(ok ? '✔ 완료 ' + done + '/' + all + '건' : '✖ 실패 — 안내창을 확인하세요', 'sys');
    if (hidden) { teardown(); return; }
    if (ok) burst();
    finishAt = Date.now() + 1900;
  }
  function teardown() {
    finishAt = 0; el.classList.remove('on');
    setTimeout(() => { if (!running) { el.style.display = 'none'; } }, 560);
  }
  function hide() { hidden = true; el.classList.remove('on'); setTimeout(() => { if (hidden) el.style.display = 'none'; }, 520); if (window.showToast) showToast('백그라운드에서 계속 진행 중이에요. 아래 진행 바를 누르면 다시 볼 수 있어요.', 'info'); }
  function show() { hidden = false; el.style.display = ''; requestAnimationFrame(() => el.classList.add('on')); }
  window.RunFX = { start, update, stop, show, hide };
})();
