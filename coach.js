// 🎯 코치: 갭 분석 · 공고 추천 · 경험 인터뷰 · 문항 라이브러리 · 중복 경고 · 정밀 점검 · 문체 학습 · 제출/결과 · 면접 준비
// index.html 의 전역(state, geminiCall, getCurrentJob 등)을 그대로 사용합니다.
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml(String(s ?? ''));
  const hasKey = () => !!(state.apiKey && state.apiKey.trim().length > 10);

  state.extra = state.extra || {};
  function ex(job) { job.extra = job.extra || {}; return job.extra; }

  async function ai(prompt, opts) {
    if (!hasKey()) { showToast('🔑 먼저 [API 연결]에서 Gemini 키를 입력해 주세요.', 'error'); throw new Error('no-key'); }
    return geminiCall(prompt, opts || {});
  }
  function busy(msg) {
    const el = $('coach-busy'); if (el) { el.textContent = msg || ''; el.classList.toggle('hidden', !msg); }
    // 작업 중에는 화면 가운데에 눈에 띄는 로딩 표시를 띄우고 중복 클릭을 막는다
    const m = $('coach-modal'); if (!m) return;
    let ov = $('coach-busy-ov');
    if (!msg) { if (ov) ov.remove(); return; }
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'coach-busy-ov';
      ov.className = 'absolute inset-0 z-[60] flex items-center justify-center bg-slate-900/30';
      ov.innerHTML = '<div class="bg-white rounded-2xl shadow-2xl px-6 py-5 flex flex-col items-center gap-3 max-w-[80%]"><div class="w-9 h-9 rounded-full border-4 border-indigo-200 border-t-indigo-600 animate-spin"></div><div id="coach-busy-ov-t" class="text-sm font-bold text-indigo-700 text-center"></div><div class="text-[11px] text-slate-400">완료될 때까지 잠시만 기다려 주세요</div></div>';
      m.appendChild(ov);
    }
    const t = $('coach-busy-ov-t'); if (t) t.textContent = msg;
  }
  async function guard(msg, fn) {
    busy('⏳ ' + msg);
    try { await fn(); } catch (e) { if (e.message !== 'no-key') showToast('❌ ' + e.message, 'error'); }
    finally { busy(''); }
  }

  function jdText(job) { try { return String(trimJdNoise(job.jdRaw || '')).slice(0, 7000); } catch (e) { return String(job.jdRaw || '').slice(0, 7000); } }
  function expsText() {
    return (state.experiences || []).map(e => `[${e.id}] ${e.title}\n상황:${e.s}\n행동:${e.a}\n결과:${e.r}`).join('\n\n');
  }
  function draftOf(q) { return (q.versions && q.versions.length) ? (q.versions[q.versions.length - 1].text || '') : ''; }
  function daysTo(d) {
    if (!d) return null;
    const t = new Date(d + 'T00:00:00'); if (isNaN(t)) return null;
    const n = new Date(); n.setHours(0, 0, 0, 0);
    return Math.round((t - n) / 864e5);
  }
  const norm = (s) => String(s || '').replace(/\s+/g, '');
  function shingles(s, n = 8) { const t = norm(s); const set = new Set(); for (let i = 0; i + n <= t.length; i++) set.add(t.slice(i, i + n)); return set; }
  function overlap(a, b) {
    if (!a.size || !b.size) return 0;
    let c = 0; const [s, l] = a.size < b.size ? [a, b] : [b, a];
    s.forEach(x => { if (l.has(x)) c++; });
    return c / s.size;
  }
  function isLocked(job) { return !!(job && job.extra && job.extra.submitted); }

  // ===================== 1) 갭 분석 + 키워드 =====================
  function gapPct(gap) {
    if (!gap || !Array.isArray(gap.requirements) || !gap.requirements.length) return null;
    const w = { '상': 3, '중': 2, '하': 1 }, sc = { '충족': 1, '부분': 0.5, '부족': 0 };
    let tot = 0, got = 0;
    gap.requirements.forEach(r => { const x = w[r.importance] || 2; tot += x; got += x * (sc[r.status] ?? 0); });
    return tot ? Math.round(got / tot * 100) : null;
  }
  async function runGap() {
    const job = getCurrentJob(); if (!job) return;
    await guard('JD와 내 경험을 비교하는 중...', async () => {
      const prompt = `너는 채용 컨설턴트다. 아래 채용공고(JD)에서 지원자에게 요구되는 핵심 역량·자격을 6~10개 뽑고, 지원자의 경험창고와 비교해 증거가 있는지 판단하라.
[회사] ${job.company} / [직무] ${job.role}
[JD]
${jdText(job)}
[지원자 스펙 요약]
${state.extra.spec || '(미입력)'}
[경험창고]
${expsText() || '(없음)'}

JSON 으로만 답하라:
{"requirements":[{"item":"요구 역량(짧게)","importance":"상|중|하","status":"충족|부분|부족","expId":"가장 맞는 경험 id 또는 null","evidence":"어떤 경험의 어떤 부분이 근거인지 한 줄(없으면 빈 문자열)","tip":"자소서에서 어떻게 보여줄지/부족하면 무엇을 보완할지 한 줄"}],
"keywords":["JD 핵심 키워드 8~12개(자소서 본문에 자연스럽게 들어가야 할 단어)"],
"summary":"전체 한두 문장 전략"}
없는 경험을 지어내지 말고, 근거가 없으면 status 를 부족으로 하라.`;
      const r = await ai(prompt, { label: '🎯 코치 › 갭 분석 (JD 요건 ↔ 내 경험 매칭)', ctx: job.company + ' · ' + job.role });
      ex(job).gap = { ...r, at: getNowFullStr() };
      saveState(); renderCoach(); refreshEditorBar();
    });
  }
  function applyGapToPrompt() {
    const job = getCurrentJob(); const g = ex(job).gap; if (!g) return;
    const lines = (g.requirements || []).map(r => `- ${r.item}(${r.importance}) → ${r.status}${r.expId ? ' / 추천 경험:' + r.expId : ''}${r.tip ? ' / ' + r.tip : ''}`).join('\n');
    const block = `[갭 분석 전략]\n${g.summary || ''}\n${lines}\n반드시 반영할 키워드: ${(g.keywords || []).join(', ')}\n[/갭 분석 전략]`;
    let sp = job.specializedPrompt || '';
    sp = sp.replace(/\[갭 분석 전략\][\s\S]*?\[\/갭 분석 전략\]/g, '').trim();
    job.specializedPrompt = (sp ? sp + '\n\n' : '') + block;
    saveState(); showToast('✅ 갭 분석 전략을 이 공고의 특화 지침에 넣었어요. 이후 RUN·채팅에 반영됩니다.', 'success');
  }
  function keywordCoverage(job, text) {
    const kws = (job.extra && job.extra.gap && job.extra.gap.keywords) || [];
    const t = norm(text);
    return kws.map(k => ({ k, ok: t.includes(norm(k)) }));
  }

  // ===================== 에디터 바: 키워드·중복·잠금 =====================
  function dupWarnings(job) {
    const qs = (job.questions || []).filter(q => draftOf(q).trim().length > 60);
    const out = [];
    for (let i = 0; i < qs.length; i++) for (let j = i + 1; j < qs.length; j++) {
      const a = qs[i], b = qs[j];
      const o = overlap(shingles(draftOf(a)), shingles(draftOf(b)));
      const same = a.matchedExp && b.matchedExp && a.matchedExp === b.matchedExp;
      if (o > 0.12 || same) out.push(`${a.title} ↔ ${b.title}: ${same ? '같은 경험(' + a.matchedExp + ') 배정' : ''}${same && o > 0.12 ? ' · ' : ''}${o > 0.12 ? '문장 ' + Math.round(o * 100) + '% 겹침' : ''}`);
    }
    return out;
  }
  function refreshEditorBar() {
    const ta = $('essay-textarea'); if (!ta) return;
    let bar = $('coach-editor-bar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'coach-editor-bar'; bar.className = 'mb-2 space-y-1.5'; ta.parentNode.insertBefore(bar, ta); }
    const job = getCurrentJob(); const q = job && getCurrentQuestion && getCurrentQuestion();
    if (!job || !q) { bar.innerHTML = ''; return; }
    const locked = isLocked(job);
    ta.disabled = locked; const ci = $('chat-input'); if (ci) ci.disabled = locked;
    let h = '';
    if (locked) h += `<div class="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">🔒 제출본으로 잠겨 있어요 (${esc(job.extra.submitted.at)}). 고치려면 🎯코치 → 제출·결과에서 잠금을 해제하세요.</div>`;
    const cov = keywordCoverage(job, ta.value);
    if (cov.length) {
      const hit = cov.filter(c => c.ok).length;
      h += `<div class="flex flex-wrap items-center gap-1"><span class="text-[10px] font-bold text-slate-500">키워드 ${hit}/${cov.length}</span>${cov.map(c => `<span class="text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${c.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400 line-through'}">${esc(c.k)}</span>`).join('')}</div>`;
    }
    const dups = dupWarnings(job);
    if (dups.length) h += `<div class="text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200">⚠ 같은 경험이 반복돼요<br>${dups.map(esc).join('<br>')}</div>`;
    // 🔁 다시 쓰기·🧭 경험 배정 버튼은 Claude 프롬프트 방식으로 바뀌어 숨김(코치 탭에는 남아 있음)
    if (false && !locked) h += `<button onclick="Coach.openTab('regen')" class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200">🔁 다른 경험으로 다시 쓰기</button> <button onclick="Coach.openTab('plan')" class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white text-slate-600 border border-slate-200">🧭 경험 배정</button>`;
    bar.innerHTML = h;
  }

  // ===================== 2) 오늘 쓸 공고 추천 + 스크리닝 =====================
  function scoreJob(job) {
    const e = job.extra || {};
    if (job.status === '제출완료' || e.submitted) return { excluded: '제출 완료' };
    const dd = daysTo(job.deadline);
    if (dd !== null && dd < 0) return { excluded: '마감 지남' };
    if (e.screen && e.screen.eligible === false) return { excluded: '자격 미달 의심', note: e.screen.reason };
    let s = 0; const why = [];
    if (dd === null) { s += 5; why.push('마감일 미정'); }
    else if (dd <= 3) { s += 40; why.push(`마감 D-${dd}`); }
    else if (dd <= 7) { s += 30; why.push(`마감 D-${dd}`); }
    else if (dd <= 14) { s += 20; why.push(`마감 D-${dd}`); }
    else { s += 10; why.push(`마감 D-${dd}`); }
    const drafted = (job.questions || []).some(q => draftOf(q).trim().length > 30);
    if (job.status === '수정중') { s += 20; why.push('작성 중이라 마무리하기 좋음'); }
    else if (drafted) { s += 10; why.push('초안 있음'); }
    const gp = gapPct(e.gap);
    if (gp !== null) { s += Math.round(gp * 0.3); why.push(`경험 적합도 ${gp}%`); }
    else why.push('갭 분석 전');
    return { score: s, why };
  }
  async function runScreening() {
    if (!(state.extra.spec || '').trim()) { showToast('먼저 [내 스펙] 탭에 학력·전공·자격증·경력을 적어 주세요.', 'error'); coachTab = 'spec'; renderCoach(); return; }
    const targets = state.jobs.filter(j => !isTrashed(j) && !(j.extra && j.extra.screen) && j.status !== '제출완료' && !(daysTo(j.deadline) !== null && daysTo(j.deadline) < 0) && (j.jdRaw || '').length > 80).slice(0, 40);
    if (!targets.length) { showToast('스크리닝할 새 공고가 없어요.', 'info'); return; }
    await guard(`공고 ${targets.length}건 자격요건 확인 중...`, async () => {
      for (let i = 0; i < targets.length; i += 8) {
        const chunk = targets.slice(i, i + 8);
        const prompt = `지원자 스펙:\n${state.extra.spec}\n\n아래 각 공고의 JD 에 명시된 '필수' 자격요건(학력·전공·경력 연차·필수 자격증·어학·병역 등) 중, 지원자 스펙이 명백히 못 미치는 것이 있을 때만 eligible=false 로 하라. 우대사항이거나 불확실하면 true. 이유는 한 줄.
${chunk.map(j => `### id=${j.id} / ${j.company} / ${j.role}\n${jdText(j).slice(0, 1500)}`).join('\n\n')}
JSON: {"results":[{"id":"...","eligible":true,"reason":"..."}]}`;
        const r = await ai(prompt, { label: `🎯 코치 › 자격요건 스크리닝 (공고 ${chunk.length}건 묶음)`, ctx: chunk.map(j => j.company).slice(0, 3).join(', ') + (chunk.length > 3 ? ' 외' : '') });
        (r.results || []).forEach(x => {
          const job = state.jobs.find(j => String(j.id) === String(x.id));
          if (job) ex(job).screen = { eligible: x.eligible !== false, reason: x.reason || '', at: getNowFullStr() };
        });
        saveState();
      }
      renderJobList(); renderCoach();
    });
  }
  function tabRecommend() {
    const rows = state.jobs.filter(j => !isTrashed(j)).map(j => ({ j, s: scoreJob(j) }));
    const top = rows.filter(r => r.s.score !== undefined).sort((a, b) => b.s.score - a.s.score).slice(0, 5);
    const bad = rows.filter(r => r.s.excluded === '자격 미달 의심');
    const screened = state.jobs.filter(j => !isTrashed(j) && j.extra && j.extra.screen).length;
    return `<div class="flex items-center justify-between gap-2 flex-wrap mb-3">
      <p class="text-xs text-slate-500">마감 임박 · 작성 진행도 · 경험 적합도(갭 분석)를 합쳐 오늘 쓸 공고를 골랐어요.</p>
      <button onclick="Coach.screen()" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-600 text-white">🧪 자격요건 스크리닝 (${screened}/${state.jobs.filter(j => !isTrashed(j)).length})</button></div>
      <h4 class="text-sm font-extrabold mb-2">🔥 오늘 추천</h4>
      ${top.map((r, i) => `<div class="p-3 mb-2 rounded-xl border border-slate-200 bg-white flex items-center gap-3">
        <div class="text-lg font-extrabold text-indigo-600 w-6">${i + 1}</div>
        <div class="min-w-0 flex-1"><div class="text-sm font-bold truncate">${esc(r.j.company)} <span class="font-normal text-slate-500">· ${esc(r.j.role)}</span></div><div class="text-[11px] text-slate-500">${r.s.why.map(esc).join(' · ')}</div></div>
        <button onclick="Coach.open('${esc(r.j.id)}')" class="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-slate-900 text-white shrink-0">열기</button></div>`).join('') || '<p class="text-xs text-slate-400">추천할 공고가 없어요.</p>'}
      ${bad.length ? `<h4 class="text-sm font-extrabold mt-4 mb-2">⚠ 자격 미달 의심 (목록에서 흐리게 표시됨)</h4>${bad.map(r => `<div class="text-xs p-2 mb-1 rounded-lg bg-slate-50 border border-slate-200"><b>${esc(r.j.company)}</b> · ${esc(r.j.role)}<br><span class="text-slate-500">${esc(r.s.note)}</span> <button onclick="Coach.unscreen('${esc(r.j.id)}')" class="text-indigo-600 underline ml-1">그래도 지원</button></div>`).join('')}` : ''}`;
  }

  // ===================== 3) 갭 분석 탭 =====================
  function tabGap() {
    const job = getCurrentJob(); if (!job) return '<p class="text-xs text-slate-400">공고를 먼저 선택하세요.</p>';
    const g = (job.extra || {}).gap;
    const head = `<div class="flex items-center justify-between gap-2 flex-wrap mb-3"><p class="text-xs text-slate-500"><b>${esc(job.company)} · ${esc(job.role)}</b> 의 요구 역량과 내 경험을 비교합니다.</p>
      <button onclick="Coach.gap()" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-600 text-white">${g ? '다시 분석' : '🔍 분석 실행'}</button></div>`;
    if (!g) return head + '<p class="text-xs text-slate-400">아직 분석 전이에요.</p>';
    const pc = gapPct(g); const col = { '충족': 'bg-emerald-100 text-emerald-700', '부분': 'bg-amber-100 text-amber-800', '부족': 'bg-rose-100 text-rose-700' };
    return head + `<div class="p-3 rounded-xl bg-indigo-50 border border-indigo-100 mb-3"><div class="text-sm font-extrabold">경험 적합도 ${pc ?? '-'}%</div><div class="text-xs text-slate-600 mt-1">${esc(g.summary)}</div></div>
      <div class="space-y-1.5">${(g.requirements || []).map(r => `<div class="p-2.5 rounded-xl border border-slate-200 bg-white"><div class="flex items-center gap-2"><span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${col[r.status] || ''}">${esc(r.status)}</span><span class="text-sm font-bold">${esc(r.item)}</span><span class="text-[10px] text-slate-400">중요도 ${esc(r.importance)}</span></div>
        ${r.evidence ? `<div class="text-xs text-slate-600 mt-1">근거: ${esc(r.evidence)}</div>` : ''}<div class="text-xs text-indigo-700 mt-0.5">💡 ${esc(r.tip)}</div></div>`).join('')}</div>
      <div class="mt-3"><div class="text-xs font-bold mb-1">핵심 키워드</div><div class="flex flex-wrap gap-1">${(g.keywords || []).map(k => `<span class="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 font-semibold">${esc(k)}</span>`).join('')}</div>
      <button onclick="Coach.applyGap()" class="mt-3 text-xs font-bold px-3 py-2 rounded-lg bg-slate-900 text-white">이 전략을 특화 지침에 반영</button>
      <p class="text-[11px] text-slate-400 mt-1">자소서 편집 화면 위에 키워드 반영 여부가 칩으로 표시됩니다.</p></div>`;
  }

  // ===================== 4) 정밀 점검 =====================
  const BLIND = [
    [/[가-힣A-Za-z]{1,12}(대학교|대학원|대학|고등학교|고교|중학교)/g, '학교명'],
    [/(아버지|어머니|부모님|아버님|어머님|할아버지|할머니|조부모|가정환경)/g, '가족 언급'],
    [/(서울|부산|대구|인천|광주|대전|울산|경기|강원|충북|충남|전북|전남|경북|경남|제주)\s*(출신|에서 (태어|자랐|성장))/g, '출신지'],
    [/(만\s?)?\d{2}\s?세|여성으로서|남성으로서|나이/g, '나이·성별']
  ];
  function blindHits(text) {
    const out = [];
    BLIND.forEach(([re, label]) => { const m = String(text).match(re); if (m) out.push(`${label}: ${[...new Set(m)].slice(0, 4).join(', ')}`); });
    return out;
  }
  let lastAudit = null;
  async function runAudit() {
    const job = getCurrentJob(), q = getCurrentQuestion && getCurrentQuestion(); if (!job || !q) return;
    const text = $('essay-textarea').value.trim(); if (text.length < 50) { showToast('점검할 본문이 너무 짧아요.', 'error'); return; }
    await guard('인사담당자·팀장 관점으로 점검하는 중...', async () => {
      const prompt = `다음은 ${job.company} ${job.role} 지원 자소서 문항 답변이다.
[문항] ${q.question}
[글자수 제한] ${q.limit}자
[JD 요약] ${jdText(job).slice(0, 2500)}
[답변]
${text}

두 면접관 관점으로 엄격히 평가하고 JSON 으로만 답하라.
{"hr":{"score":0-100,"good":"잘한 점 한 줄","bad":"감점 요인 한 줄","fix":"고칠 방향 한 줄"},
"manager":{"score":0-100,"good":"","bad":"","fix":""},
"ai_like":[{"sentence":"AI가 쓴 듯 상투적이거나 부자연스러운 문장 원문 그대로","why":"이유","rewrite":"사람이 쓴 듯한 대체안"}],
"spelling":[{"wrong":"틀린 표현","right":"올바른 표현","why":"짧은 이유"}]}
hr 은 인성·조직적합·동기 중심, manager 는 직무 전문성·실무 적용 가능성·구체성 중심이다. ai_like 는 최대 5개, spelling 은 최대 8개, 없으면 빈 배열.`;
      lastAudit = await ai(prompt, { label: '🎯 코치 › 정밀 점검 (면접관 2인·AI티·맞춤법)', ctx: job.company + ' · ' + q.title }); lastAudit._blind = blindHits(text); lastAudit._qid = q.id;
      renderCoach();
    });
  }
  function auditToChat() {
    if (!lastAudit) return;
    const a = lastAudit; const parts = [];
    if (a.hr?.fix) parts.push('인사담당자 관점: ' + a.hr.fix);
    if (a.manager?.fix) parts.push('현업 팀장 관점: ' + a.manager.fix);
    (a.ai_like || []).forEach(x => parts.push(`"${x.sentence}" 문장을 자연스럽게 고쳐줘 (예: ${x.rewrite})`));
    (a.spelling || []).forEach(x => parts.push(`"${x.wrong}" → "${x.right}"`));
    (a._blind || []).forEach(x => parts.push('블라인드 위반 제거: ' + x));
    closeCoach();
    quickChatPrompt('정밀 점검 결과를 반영해서 수정해줘. 글자수 제한은 지켜줘.\n' + parts.join('\n'));
  }
  function tabAudit() {
    const job = getCurrentJob(), q = getCurrentQuestion && getCurrentQuestion();
    if (!job || !q) return '<p class="text-xs text-slate-400">문항이 있는 공고를 선택하세요.</p>';
    const head = `<div class="flex items-center justify-between gap-2 flex-wrap mb-3"><p class="text-xs text-slate-500">현재 문항 <b>${esc(q.title)}</b> 을 두 관점 + AI티 + 블라인드 + 맞춤법으로 점검합니다.</p><button onclick="Coach.audit()" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-600 text-white">🔬 정밀 점검</button></div>`;
    const blindNow = blindHits($('essay-textarea').value);
    const blindHtml = `<div class="p-2.5 rounded-xl border ${blindNow.length ? 'border-rose-200 bg-rose-50' : 'border-emerald-200 bg-emerald-50'} text-xs mb-3">${blindNow.length ? '🚫 블라인드 위반 의심<br>' + blindNow.map(esc).join('<br>') : '✅ 블라인드 위반 의심 표현 없음 (학교·가족·출신지·나이)'}</div>`;
    if (!lastAudit || lastAudit._qid !== q.id) return head + blindHtml + '<p class="text-xs text-slate-400">AI 점검은 아직 실행 전이에요.</p>';
    const a = lastAudit;
    const card = (t, o) => `<div class="p-3 rounded-xl border border-slate-200 bg-white"><div class="flex items-center justify-between"><b class="text-sm">${t}</b><span class="text-lg font-extrabold text-indigo-600">${esc(o?.score)}점</span></div><div class="text-xs mt-1">👍 ${esc(o?.good)}</div><div class="text-xs">👎 ${esc(o?.bad)}</div><div class="text-xs text-indigo-700">🔧 ${esc(o?.fix)}</div></div>`;
    return head + blindHtml + `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">${card('👔 인사담당자', a.hr)}${card('🧑‍💼 현업 팀장', a.manager)}</div>
      <h4 class="text-xs font-extrabold mb-1">🤖 AI 티 나는 문장 (${(a.ai_like || []).length})</h4>${(a.ai_like || []).map(x => `<div class="text-xs p-2 mb-1 rounded-lg bg-slate-50 border border-slate-200">"${esc(x.sentence)}"<br><span class="text-slate-500">${esc(x.why)}</span><br><span class="text-emerald-700">→ ${esc(x.rewrite)}</span></div>`).join('') || '<p class="text-xs text-slate-400 mb-1">없음</p>'}
      <h4 class="text-xs font-extrabold mt-3 mb-1">✏️ 맞춤법·표현 (${(a.spelling || []).length})</h4>${(a.spelling || []).map(x => `<div class="text-xs p-2 mb-1 rounded-lg bg-slate-50 border border-slate-200"><s class="text-rose-600">${esc(x.wrong)}</s> → <b class="text-emerald-700">${esc(x.right)}</b> <span class="text-slate-500">${esc(x.why)}</span></div>`).join('') || '<p class="text-xs text-slate-400">없음</p>'}
      <button onclick="Coach.auditChat()" class="mt-3 text-xs font-bold px-3 py-2 rounded-lg bg-slate-900 text-white">이 지적을 반영해 채팅으로 수정 요청</button>`;
  }

  // ===================== 5) 문항 라이브러리 =====================
  let libQuery = '';
  function libEntries() {
    const cur = getCurrentQuestion && getCurrentQuestion(); const curJob = getCurrentJob();
    const out = [];
    state.jobs.forEach(j => (j.questions || []).forEach(q => {
      const t = draftOf(q); if (t.trim().length < 80 || (cur && q.id === cur.id)) return;
      out.push({ j, q, t, sub: !!(j.extra && j.extra.submitted), same: curJob && j.id === curJob.id });
    }));
    const base = cur ? shingles(cur.question, 2) : new Set();
    out.forEach(o => { o.sim = overlap(base, shingles(o.q.question, 2)); });
    return out;
  }
  function tabLibrary() {
    const cur = getCurrentQuestion && getCurrentQuestion();
    let list = libEntries();
    const qy = norm(libQuery);
    if (qy) list = list.filter(o => norm(o.q.question + o.t + o.j.company).includes(qy));
    list.sort((a, b) => b.sim - a.sim || (b.sub - a.sub));
    return `<div class="mb-3 sticky -top-4 z-10 bg-slate-50 pt-1 pb-1"><p class="text-xs text-slate-500 mb-2">이전에 쓴 답변을 찾아 현재 문항(${cur ? esc(cur.title) : '없음'})의 시작점으로 가져옵니다. 비슷한 문항이 위에 나와요.</p>
      <input value="${esc(libQuery)}" oninput="Coach.lib(this.value)" placeholder="검색 (회사, 문항, 내용)" class="w-full text-xs border border-slate-300 rounded-lg px-3 py-2"></div>
      <div id="lib-list">${libList(list)}</div>`;
  }
  function libList(list) {
    return list.slice(0, 20).map((o, i) => `<div class="p-3 mb-2 rounded-xl border border-slate-200 bg-white">
      <div class="flex items-start gap-2">
        <div class="min-w-0 flex-1"><div class="flex items-center gap-1.5 flex-wrap"><b class="text-xs">${esc(o.j.company)}</b><span class="text-[11px] text-slate-500">${esc(o.q.title)}</span>${o.sub ? '<span class="text-[10px] px-1.5 rounded bg-emerald-100 text-emerald-700 font-bold">제출본</span>' : ''}${o.sim > 0.3 ? `<span class="text-[10px] px-1.5 rounded bg-indigo-100 text-indigo-700 font-bold">비슷한 문항 ${Math.round(o.sim * 100)}%</span>` : ''}</div>
        <div class="text-[11px] text-slate-500 mt-0.5 truncate">Q. ${esc(o.q.question)}</div></div>
        <button onclick="Coach.useLib('${esc(o.q.id)}')" class="shrink-0 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-slate-900 text-white whitespace-nowrap">가져오기</button></div>
      <div class="text-xs text-slate-700 mt-1.5 whitespace-pre-wrap" style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(o.t)}</div></div>`).join('') || '<p class="text-xs text-slate-400">쓸 만한 이전 답변이 아직 없어요.</p>';
  }
  function useLib(qid) {
    const job = getCurrentJob(), q = getCurrentQuestion && getCurrentQuestion(); if (!job || !q) return;
    if (isLocked(job)) { showToast('제출본으로 잠긴 공고예요.', 'error'); return; }
    let src = null, sj = null; state.jobs.forEach(j => (j.questions || []).forEach(x => { if (x.id === qid) { src = x; sj = j; } }));
    if (!src) return;
    q.versions.push({ v: q.versions.length + 1, time: getNowFullStr(), memo: `📚 라이브러리: ${sj.company} ${src.title} 불러옴`, text: draftOf(src) });
    saveState(); closeCoach(); renderAll();
    showToast('📚 가져왔어요. 이 회사에 맞게 채팅으로 다듬어 보세요. (히스토리에서 이전 버전 복원 가능)', 'success');
  }

  // ===================== 6) 경험 인터뷰 =====================
  let iv = { msgs: [], star: null, seed: '', seedId: '', files: [] };
  let ivPending = []; // 아직 전송 전인 첨부 {name, mime, data(base64), size}
  const IV_MAX_TOTAL = 14 * 1024 * 1024; // 요청 전체 한도(약 20MB) 안쪽으로
  function fileToB64(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('파일을 읽지 못했어요')); r.readAsDataURL(f); }); }
  async function shrinkImage(f) { // 큰 사진은 긴 변 1600px JPEG 로 줄여 용량 절약
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 600 * 1024) return null;
    try {
      const url = URL.createObjectURL(f); const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const k = Math.min(1, 1600 / Math.max(img.width, img.height)); const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const d = c.toDataURL('image/jpeg', 0.85).split(',')[1]; return { data: d, mime: 'image/jpeg', size: Math.round(d.length * 0.75) };
    } catch (e) { return null; }
  }
  function ivUsedBytes() { return [...iv.files, ...ivPending].reduce((a, f) => a + f.size, 0); }
  async function ivAttach(input) {
    const list = Array.from(input.files || []); input.value = '';
    for (const f of list) {
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      let mime = f.type || ({ pdf: 'application/pdf', txt: 'text/plain', md: 'text/plain', csv: 'text/csv', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic' }[ext] || '');
      const ok = mime === 'application/pdf' || /^image\/(jpeg|png|webp|heic|heif)$/.test(mime) || /^text\//.test(mime);
      if (!ok) { showToast(`'${f.name}'은(는) 지원하지 않는 형식이에요. PDF·사진·텍스트 파일만 가능해요. (워드/한글은 PDF로 저장 후 올려 주세요)`, 'error'); continue; }
      if (f.size > 15 * 1024 * 1024) { showToast(`'${f.name}'은(는) 너무 커요 (15MB 이하).`, 'error'); continue; }
      let data, size = f.size;
      const sh = await shrinkImage(f);
      if (sh) { data = sh.data; mime = sh.mime; size = sh.size; } else data = await fileToB64(f);
      if (ivUsedBytes() + size > IV_MAX_TOTAL) { showToast('첨부 용량이 너무 커요. 일부를 빼고 올려 주세요.', 'error'); continue; }
      ivPending.push({ name: f.name, mime, data, size });
    }
    renderCoach();
  }
  function ivUnattach(i) { ivPending.splice(i, 1); renderCoach(); }
  function ivChips() {
    return ivPending.length ? `<div class="flex flex-wrap gap-1 mb-1.5">${ivPending.map((f, i) => `<span class="inline-flex items-center gap-1 text-[11px] bg-slate-100 border border-slate-200 rounded-full px-2 py-0.5">${f.mime.startsWith('image') ? '🖼️' : '📄'} ${esc(f.name.length > 22 ? f.name.slice(0, 20) + '…' : f.name)}<button onclick="Coach.ivUnattach(${i})" class="text-slate-400 font-bold">×</button></span>`).join('')}</div>` : '';
  }
  function ivAttachBtn() {
    return `<label class="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-slate-100 border border-slate-200 cursor-pointer">📎 파일·사진 첨부<input type="file" multiple accept="application/pdf,image/*,.txt,.md,.csv" class="hidden" onchange="Coach.ivAttach(this)"></label>`;
  }
  async function ivSend(forceDone, auto) {
    const inp = $('iv-input'); const text = inp ? inp.value.trim() : '';
    if (!forceDone && !auto && !text && !ivPending.length) return;
    const newFiles = ivPending; ivPending = [];
    if (newFiles.length) { iv.files.push(...newFiles); }
    const note = newFiles.length ? '\n' + newFiles.map(f => `📎 ${f.name}`).join('\n') : '';
    if (text || newFiles.length) { iv.msgs.push({ r: 'user', t: (text || '(자료를 첨부했어요)') + note, att: newFiles.length }); if (inp) inp.value = ''; }
    renderCoach();
    await guard('질문을 만드는 중...', async () => {
      const log = iv.msgs.map(m => (m.r === 'user' ? '지원자: ' : '인터뷰어: ') + m.t).join('\n');
      const prompt = `너는 자소서용 경험 발굴 인터뷰어다. 지원자의 경험을 STAR(상황·과제·행동·결과)로 구체화한다.
규칙: 한 번에 질문 딱 하나. 숫자·기간·역할·본인이 한 행동·갈등과 해결·결과(수치)·배운 점을 순서대로 파고든다. 이미 답한 건 다시 묻지 않는다. 지원자가 말하지 않은 사실은 절대 지어내지 않는다. 5~7번 질문 후, 또는 ${forceDone ? '지금 즉시' : '정보가 충분하면'} done=true 로 하고 star 를 정리한다.
시작 주제: ${iv.seed || '(자유)'}
${iv.files.length ? `첨부 자료(${iv.files.map(f => f.name).join(', ')})가 함께 제공된다. 자료에 적힌 내용은 지원자가 직접 낸 사실로 보고 활용하되, 자료에 없는 것은 지어내지 말고 빠진 부분(본인 역할·수치·결과)을 질문한다.\n` : ''}지원자 스펙: ${state.extra.spec || '(미입력)'}
대화:
${log || '(시작 전)'}
JSON: {"reply":"다음 질문 또는 마무리 멘트","done":false,"star":null}
done=true 일 때 star: {"title":"한 줄 제목","s":"상황·과제","a":"본인이 한 행동(구체적으로)","r":"결과(수치 포함, 말한 것만)"}`;
      const r = await ai(prompt, { files: iv.files, label: '🎤 코치 › 경험 인터뷰 (' + (iv.msgs.length <= 1 ? '첫 질문' : '다음 질문/정리') + (iv.files.length ? ', 첨부 ' + iv.files.length + '개' : '') + ')', ctx: iv.seed || '자유 주제' });
      iv.msgs.push({ r: 'ai', t: r.reply || '' });
      if (r.done && r.star) iv.star = r.star;
      renderCoach();
    });
  }
  function ivStart() {
    const sel = $('iv-seed'), topic = $('iv-topic');
    let seed = topic.value.trim();
    if (sel.value) { const e = state.experiences.find(x => String(x.id) === sel.value); if (e) seed = `기존 경험 보강: ${e.title}\n상황:${e.s}\n행동:${e.a}\n결과:${e.r}`; }
    const startFiles = ivPending; ivPending = [];
    iv = { msgs: [], star: null, seed, seedId: sel.value || '', files: startFiles };
    iv.msgs.push({ r: 'user', t: (seed ? `이 주제로 경험을 정리하고 싶어요: ${seed}` : '자소서에 쓸 만한 경험을 같이 찾아주세요.') + (startFiles.length ? '\n' + startFiles.map(f => `📎 ${f.name}`).join('\n') : '') });
    renderCoach(); ivSend(false, true);
  }
  function ivSave() {
    if (!iv.star) return;
    const old = iv.seedId && state.experiences.find(x => String(x.id) === String(iv.seedId));
    if (old) { snapshotExp(old, '인터뷰 보강 전'); old.title = iv.star.title || old.title; old.s = iv.star.s || old.s; old.a = iv.star.a || old.a; old.r = iv.star.r || old.r; }
    else state.experiences.push({ id: 'exp-' + Date.now(), title: iv.star.title || '새 경험', s: iv.star.s || '', a: iv.star.a || '', r: iv.star.r || '' });
    saveState(); try { renderExperiences(); } catch (e) {}
    iv = { msgs: [], star: null, seed: '', seedId: '', files: [] }; ivPending = []; renderCoach();
    showToast(old ? '🗂️ 기존 경험을 보강해서 덮어썼어요!' : '🗂️ 경험 창고에 저장했어요!', 'success');
  }
  function tabInterview() {
    if (!iv.msgs.length) return `<p class="text-xs text-slate-500 mb-3">AI가 질문을 하나씩 던져 경험을 구체적으로 끌어냅니다. 답한 내용만 STAR 로 정리해 경험 창고에 저장해요.</p>
      <select id="iv-seed" onchange="document.getElementById('iv-topic').style.display=this.value?'none':''" class="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 mb-2"><option value="">새 경험 발굴 (처음부터)</option>${(state.experiences || []).map(e => `<option value="${esc(e.id)}">기존 보강: ${esc(e.title)}</option>`).join('')}</select>
      <input id="iv-topic" placeholder="떠오르는 주제가 있으면 적기 (예: 인턴 때 SNS 운영, 팀프로젝트 갈등)" class="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 mb-2">
      <div class="mb-2">${ivChips()}${ivAttachBtn()}<span class="text-[11px] text-slate-400 ml-1">활동 정리 PDF, 수상/프로젝트 사진 등 (선택)</span></div>
      <button onclick="Coach.ivStart()" class="text-xs font-bold px-3 py-2 rounded-lg bg-indigo-600 text-white">🎤 인터뷰 시작</button>`;
    return `<div class="space-y-2 mb-3">${iv.msgs.map(m => `<div class="${m.r === 'user' ? 'text-right' : ''}"><span class="inline-block text-xs px-3 py-2 rounded-2xl max-w-[85%] text-left whitespace-pre-wrap ${m.r === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-800'}">${esc(m.t)}</span></div>`).join('')}</div>
      ${iv.star ? `<div class="p-3 rounded-xl border border-emerald-200 bg-emerald-50 mb-3 text-xs space-y-1"><b>${esc(iv.star.title)}</b><div>S: ${esc(iv.star.s)}</div><div>A: ${esc(iv.star.a)}</div><div>R: ${esc(iv.star.r)}</div><button onclick="Coach.ivSave()" class="mt-2 font-bold px-3 py-1.5 rounded-lg bg-emerald-600 text-white">🗂️ ${iv.seedId ? '기존 경험에 덮어쓰기' : '경험 창고에 저장'}</button></div>` :
      `${ivChips()}<div class="mb-1">${ivAttachBtn()}</div><div class="flex gap-2"><textarea id="iv-input" rows="2" placeholder="답변을 입력하세요" class="flex-1 text-xs border border-slate-300 rounded-lg p-2"></textarea><div class="flex flex-col gap-1"><button onclick="Coach.ivSend()" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-600 text-white">전송</button><button onclick="Coach.ivDone()" class="text-[11px] font-bold px-2 py-1 rounded-lg bg-slate-200">지금까지로 정리</button></div></div>`}
      <button onclick="Coach.ivReset()" class="mt-2 text-[11px] text-slate-400 underline">처음부터 다시</button>`;
  }


  // ===================== 6-2) 경험 골라 다시 쓰기 =====================
  let regenSel = null, regenNote = '', regenQid = '';
  function regenInit(q) {
    if (regenQid === q.id && regenSel) return;
    regenQid = q.id; regenNote = '';
    regenSel = new Set((state.experiences || []).filter(e => q.matchedExp && String(q.matchedExp).includes(e.title)).map(e => String(e.id)));
  }
  function tabRegen() {
    const job = getCurrentJob(), q = getCurrentQuestion && getCurrentQuestion();
    if (!job || !q) return '<p class="text-xs text-slate-400">먼저 공고와 문항을 선택해 주세요.</p>';
    regenInit(q);
    const exps = state.experiences || [];
    if (!exps.length) return '<p class="text-xs text-slate-500">경험 창고가 비어 있어요. 🎤 경험 인터뷰로 먼저 경험을 만들어 주세요.</p>';
    return `<p class="text-xs text-slate-500 mb-2">현재 문항 <b>${esc(q.title)}</b>을(를) 내가 고른 경험만 소재로 삼아 새 버전으로 다시 씁니다. 지금 글은 지워지지 않고 히스토리에 남아요.</p>
      <div class="space-y-1.5 mb-3">${exps.map(e => `<label class="flex items-start gap-2 p-2.5 rounded-xl border ${regenSel.has(String(e.id)) ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 bg-white'} cursor-pointer">
        <input type="checkbox" class="mt-0.5" ${regenSel.has(String(e.id)) ? 'checked' : ''} onchange="Coach.regenToggle('${esc(e.id)}')">
        <div class="min-w-0"><div class="text-xs font-bold">${esc(e.title)}</div><div class="text-[11px] text-slate-500" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc((e.a || '') + ' → ' + (e.r || ''))}</div></div></label>`).join('')}</div>
      <textarea id="regen-note" rows="2" oninput="Coach.regenNote(this.value)" placeholder="추가 요청 (선택) 예: 협업 갈등 해결을 중심으로, 수치를 앞에" class="w-full text-xs border border-slate-300 rounded-lg p-2 mb-2">${esc(regenNote)}</textarea>
      <button onclick="Coach.regenRun()" class="text-xs font-bold px-3 py-2 rounded-lg bg-indigo-600 text-white">🔁 선택한 경험으로 새 버전 쓰기</button>`;
  }
  function regenToggle(id) { id = String(id); regenSel.has(id) ? regenSel.delete(id) : regenSel.add(id); renderCoach(); }
  async function regenRun() {
    const job = getCurrentJob(), q = getCurrentQuestion && getCurrentQuestion(); if (!job || !q) return;
    if (isLocked(job)) { showToast('제출본으로 잠긴 공고예요.', 'error'); return; }
    const picked = (state.experiences || []).filter(e => regenSel.has(String(e.id)));
    if (!picked.length) { showToast('경험을 한 개 이상 골라 주세요.', 'error'); return; }
    const limit = q.limit || 700;
    await guard('선택한 경험으로 다시 쓰는 중...', async () => {
      const jd = getJdDisplayText(job).text.slice(0, 14000);
      const out = await ai(`당신은 자기소개서 작성 전문가입니다. 아래 자료를 반영해 이 문항 하나를 새로 작성하세요.

[1. 채용공고 원문(JD)]
${jd}

[2. 공통 작성 지침]
${state.globalPrompt}

[3. 이 공고 특화 지침]
${job.specializedPrompt || buildAutoSpecializedPrompt(job.company, job.role, jd)}

[4. 사용할 경험 — 반드시 이 경험들만 소재로 사용 (STAR)]
※ 우선순위: 위 [2][3] 지침에 '어떤 경험을 쓰라/강조하라'는 내용이 있어도, 이 4번에서 지정한 경험이 항상 우선한다. 지침 중 경험 지정과 충돌하는 부분은 무시하고, 말투·구성·분량·금지어 같은 나머지 지침은 그대로 따른다.
${JSON.stringify(picked.map(e => ({ title: e.title, s: e.s, a: e.a, r: e.r })))}

[문항] ${q.question}
[글자수 제한] ${limit}자 (공백 포함 ${limitRangeText()}로 작성, 절대 초과 금지)
${regenNote.trim() ? '[추가 요청] ' + regenNote.trim() + '\n' : ''}위 경험에 없는 사실·수치는 지어내지 마세요.
JSON 만 출력: {"draft": "완성 초안"}`, { json: true, label: '🔁 코치 › 선택한 경험으로 다시 쓰기', ctx: job.company + ' · ' + q.title });
      if (!out.draft) throw new Error('초안이 비어 있어요.');
      const fr = await fitToLimit(out.draft, limit, m => busy('⏳ ' + m));
      q.versions.push({ v: q.versions.length + 1, time: getNowFullStr(), memo: '🔁 경험 골라 재작성: ' + picked.map(e => e.title).join(', '), text: fr.text });
      q.matchedExp = picked.map(e => e.title).join(', ');
      saveState(); closeCoach(); renderAll();
      showToast(fr.ok ? '🔁 새 버전으로 다시 썼어요. (히스토리에서 이전 글 복원 가능)' : `새 버전은 ${fr.len}자로 제한(${limit}자)을 넘어요. 채팅으로 줄여 달라고 요청해 주세요.`, fr.ok ? 'success' : 'error');
    });
  }


  // ===================== 휴지통 =====================
  function trashedJobs() { return state.jobs.filter(isTrashed); }
  function updateTrashBtn() { const b = $('btn-trash'); if (b) b.textContent = `🗑 휴지통 (${trashedJobs().length})`; }
  function trashJob(id) {
    const job = state.jobs.find(j => String(j.id) === String(id)); if (!job) return;
    if (isLocked(job) && !confirm('제출 완료로 잠긴 공고예요. 그래도 휴지통으로 보낼까요?')) return;
    ex(job).trashed = { at: getNowFullStr() }; ex(job).keep = false;
    runSelected.delete(String(job.id));
    if (selectedJobId === job.id) { const nx = state.jobs.find(j => !isTrashed(j)); selectedJobId = nx ? nx.id : null; selectedQuestionIdx = 0; }
    saveState(); renderAll();
    showToast('🗑 휴지통으로 보냈어요. 수집 때도 다시 들어오지 않아요. (복구: 🗑 휴지통)', 'success');
  }
  function restoreJob(id) {
    const job = state.jobs.find(j => String(j.id) === String(id)); if (!job) return;
    ex(job).trashed = null; ex(job).keep = true; /* 복구한 공고는 자동 정리에서 제외 */ saveState(); renderAll(); renderTrash();
    showToast('♻️ 복구했어요.', 'success');
  }
  async function purgeJob(id) {
    const job = state.jobs.find(j => String(j.id) === String(id)); if (!job) return;
    if (!confirm(`"${job.company}" 공고를 영구 삭제할까요?\n작성한 자소서와 수정 이력도 함께 지워지고 되돌릴 수 없어요.\n(같은 공고가 다시 수집되지는 않아요.)`)) return;
    try {
      if (supabaseClient) {
        await supabaseClient.from('essays').delete().eq('job_id', String(job.id));
        const r = await supabaseClient.from('jobs').delete().eq('id', String(job.id));
        if (r.error) throw new Error(r.error.message);
      }
    } catch (e) { showToast('❌ 영구 삭제 실패: ' + e.message, 'error'); return; }
    state.jobs = state.jobs.filter(j => String(j.id) !== String(id));
    saveState(); renderAll(); renderTrash();
    showToast('영구 삭제했어요.', 'info');
  }
  function renderTrash() {
    let m = $('trash-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'trash-modal';
      m.className = 'hidden fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-3 select-text';
      m.onclick = e => { if (e.target === m) m.classList.add('hidden'); };
      document.body.appendChild(m);
    }
    const list = trashedJobs().sort((a, b) => String(b.extra.trashed.at).localeCompare(String(a.extra.trashed.at)));
    m.innerHTML = `<div class="bg-slate-50 rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
      <div class="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200"><h3 class="font-extrabold text-base">🗑 휴지통 (${list.length})</h3><button onclick="document.getElementById('trash-modal').classList.add('hidden')" class="text-slate-400 hover:text-slate-700 text-lg font-bold">✕</button></div>
      <div class="px-4 pt-3 text-[11px] text-slate-500">마감일이 지난 공고는 자동으로 이곳에 들어와요(제출완료·수정중은 제외). 목록·캘린더·추천에 나오지 않고 다시 수집되지도 않아요.</div>
      <div class="flex-1 overflow-y-auto p-4 space-y-2">${list.map(j => `<div class="p-3 rounded-xl border border-slate-200 bg-white">
        <div class="font-bold text-sm">${esc(j.company)}</div><div class="text-xs text-slate-500 truncate">${esc(j.role)}${j.deadline ? ' · ~' + esc(j.deadline) : ''}</div>
        <div class="text-[10px] text-slate-400 mt-0.5">${j.extra.trashed.auto ? '마감 경과(자동)' : '삭제'}: ${esc(j.extra.trashed.at)}${j.deadline ? ' · 마감 ' + esc(j.deadline) : ''}</div>
        <div class="flex gap-2 mt-2"><button onclick="Coach.restore('${esc(j.id)}')" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600 text-white">♻️ 복구</button><button onclick="Coach.purge('${esc(j.id)}')" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-100 text-rose-600">영구 삭제</button></div></div>`).join('') || '<p class="text-xs text-slate-400 text-center py-8">휴지통이 비어 있어요.</p>'}</div></div>`;
    updateTrashBtn();
  }
  // 마감일이 지난 공고 자동 정리 (제출완료·수정중·직접 복구한 공고는 제외)
  function autoTrashExpired(silent) {
    const n = new Date(), today = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
    let c = 0;
    (state.jobs || []).forEach(j => {
      if (isTrashed(j) || (j.extra && j.extra.keep)) return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(j.deadline || '') || j.deadline >= today) return;
      if (j.status === '제출완료' || j.status === '수정중') return;
      ex(j).trashed = { at: getNowFullStr(), auto: true }; runSelected.delete(String(j.id)); c++;
    });
    if (!c) return 0;
    if (!state.jobs.find(j => j.id === selectedJobId && !isTrashed(j))) { const nx = state.jobs.find(j => !isTrashed(j)); selectedJobId = nx ? nx.id : null; selectedQuestionIdx = 0; }
    saveState(); renderAll();
    if (!silent) showToast(`🗑 마감 지난 공고 ${c}건을 휴지통으로 옮겼어요.`, 'info');
    return c;
  }
  function openTrash() { renderTrash(); $('trash-modal').classList.remove('hidden'); }

  // ===================== 7) 면접 준비 =====================
  async function genInterview() {
    const job = getCurrentJob(); if (!job) return;
    const essays = (job.questions || []).map(q => `[${q.title}] ${q.question}\n${draftOf(q)}`).join('\n\n');
    if (essays.trim().length < 100) { showToast('먼저 자소서를 작성해 주세요.', 'error'); return; }
    await guard('예상 면접 질문을 만드는 중...', async () => {
      const prompt = `${job.company} ${job.role} 면접관이 되어, 아래 지원자의 자소서를 근거로 예상 면접 질문을 만들어라.
[JD] ${jdText(job).slice(0, 3000)}
[자소서]
${essays.slice(0, 7000)}
[기업 동향] ${JSON.stringify(job.research || {}).slice(0, 1500)}
JSON: {"questions":[{"q":"질문","type":"자소서 검증|직무|인성|기업이해|압박","basedOn":"자소서의 어느 문장/경험에서 나왔는지","followups":["꼬리질문1","꼬리질문2"],"hint":"답변 시 포인트 한 줄"}]}
총 10개. 자소서에 적힌 수치·성과·역할의 진위와 깊이를 파고드는 질문을 반드시 포함하라.`;
      const r = await ai(prompt, { label: '🎯 코치 › 면접 예상질문 생성', ctx: job.company + ' · ' + job.role });
      ex(job).interview = { questions: r.questions || [], answers: {}, at: getNowFullStr() };
      saveState(); renderCoach();
    });
  }
  async function feedbackInterview(i) {
    const job = getCurrentJob(); const iv2 = ex(job).interview; const it = iv2.questions[i];
    const el = $('ia-' + i); const ans = el ? el.value.trim() : '';
    if (ans.length < 20) { showToast('답변을 조금 더 적어 주세요.', 'error'); return; }
    await guard('답변을 평가하는 중...', async () => {
      const prompt = `면접관으로서 지원자 답변을 평가하라. 지원 회사: ${job.company} ${job.role}
질문: ${it.q}
답변: ${ans}
JSON: {"score":0-100,"good":"잘한 점","improve":"보완점 (구체적으로)","better":"더 나은 답변 구조 예시 2~3문장 (답변에 없는 사실은 지어내지 말고 [ ] 빈칸으로 표시)"}`;
      const r = await ai(prompt, { label: '🎯 코치 › 면접 답변 피드백', ctx: job.company + ' · ' + String(it.q).slice(0, 30) });
      iv2.answers[i] = { text: ans, fb: r }; saveState(); renderCoach();
    });
  }
  function tabPrep() {
    const job = getCurrentJob(); if (!job) return '<p class="text-xs text-slate-400">공고를 선택하세요.</p>';
    const d = (job.extra || {}).interview;
    const head = `<div class="flex items-center justify-between gap-2 flex-wrap mb-3"><p class="text-xs text-slate-500">제출한 자소서 · JD · 기업 동향으로 예상 질문과 꼬리질문을 만들고, 답변 연습 피드백을 받습니다.</p><button onclick="Coach.genIv()" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-600 text-white">${d ? '질문 다시 만들기' : '🎙 예상 질문 생성'}</button></div>`;
    if (!d) return head + '<p class="text-xs text-slate-400">아직 생성 전이에요.</p>';
    return head + d.questions.map((it, i) => { const a = d.answers[i]; return `<div class="p-3 mb-2 rounded-xl border border-slate-200 bg-white">
      <div class="flex items-center gap-2"><span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-900 text-white">${esc(it.type)}</span><b class="text-sm">${i + 1}. ${esc(it.q)}</b></div>
      <div class="text-[11px] text-slate-500 mt-1">근거: ${esc(it.basedOn)} · 💡 ${esc(it.hint)}</div>
      <div class="text-[11px] text-slate-600 mt-1">꼬리질문: ${(it.followups || []).map(esc).join(' / ')}</div>
      <textarea id="ia-${i}" rows="3" placeholder="내 답변을 적어 보세요" class="w-full mt-2 text-xs border border-slate-300 rounded-lg p-2">${esc(a ? a.text : '')}</textarea>
      <button onclick="Coach.fbIv(${i})" class="mt-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-600 text-white">피드백 받기</button>
      ${a ? `<div class="mt-2 text-xs p-2 rounded-lg bg-indigo-50 border border-indigo-100"><b>${esc(a.fb.score)}점</b><br>👍 ${esc(a.fb.good)}<br>🔧 ${esc(a.fb.improve)}<br><span class="text-slate-600">예시: ${esc(a.fb.better)}</span></div>` : ''}</div>`; }).join('');
  }

  // ===================== 8) 제출·결과 =====================
  const RESULTS = ['대기', '서류합격', '서류불합격', '면접합격', '최종합격', '최종불합격'];
  function lockJob() {
    const job = getCurrentJob(); if (!job) return;
    if (!(job.questions || []).length) { showToast('문항이 없어요.', 'error'); return; }
    const snap = {}; job.questions.forEach(q => { snap[q.id] = { v: q.versions.length, text: draftOf(q), matchedExp: q.matchedExp || '' }; });
    ex(job).submitted = { at: getNowFullStr(), snap };
    job.status = '제출완료'; if (!ex(job).result) ex(job).result = { status: '대기', at: getNowFullStr() };
    saveState(); renderAll(); renderCoach(); showToast('🔒 제출본으로 고정했어요.', 'success');
  }
  function unlockJob() {
    const job = getCurrentJob(); if (!job) return; if (!confirm('잠금을 해제하면 다시 수정할 수 있어요. 해제할까요?')) return;
    delete ex(job).submitted; job.status = '수정중'; saveState(); renderAll(); renderCoach();
  }
  function setResult(v) { const job = getCurrentJob(); ex(job).result = { status: v, at: getNowFullStr(), note: (ex(job).result || {}).note || '' }; saveState(); renderJobList(); renderCoach(); }
  function setResultNote(v) { const job = getCurrentJob(); const r = ex(job).result = ex(job).result || { status: '대기' }; r.note = v; saveState(); }
  function statsHtml() {
    const done = state.jobs.filter(j => !isTrashed(j) && j.extra && j.extra.result && j.extra.result.status !== '대기');
    if (!done.length) return '<p class="text-xs text-slate-400">결과를 기록하면 어떤 경험·방식이 통과했는지 여기에 쌓여요.</p>';
    const pass = (s) => ['서류합격', '면접합격', '최종합격'].includes(s);
    const tally = {}; const lens = { p: [], f: [] };
    done.forEach(j => {
      const p = pass(j.extra.result.status);
      const snap = (j.extra.submitted && j.extra.submitted.snap) || {};
      Object.values(snap).forEach(s => { const k = s.matchedExp || '(경험 미지정)'; tally[k] = tally[k] || { p: 0, f: 0 }; tally[k][p ? 'p' : 'f']++; (p ? lens.p : lens.f).push((s.text || '').length); });
    });
    const avg = (a) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : '-';
    const pc = done.filter(j => pass(j.extra.result.status)).length;
    return `<div class="text-sm font-extrabold mb-2">서류 통과율 ${pc}/${done.length} (${Math.round(pc / done.length * 100)}%)</div>
      <div class="text-xs text-slate-600 mb-2">평균 답변 길이: 통과 ${avg(lens.p)}자 · 탈락 ${avg(lens.f)}자</div>
      <table class="w-full text-xs"><tr class="text-left text-slate-500"><th>경험</th><th>통과</th><th>탈락</th></tr>${Object.entries(tally).map(([k, v]) => `<tr class="border-t border-slate-100"><td class="py-1">${esc(k)}</td><td class="text-emerald-700 font-bold">${v.p}</td><td class="text-rose-600 font-bold">${v.f}</td></tr>`).join('')}</table>
      <p class="text-[11px] text-slate-400 mt-2">표본이 적을 땐 참고만 하세요. 5건 이상부터 경향이 보이기 시작합니다.</p>`;
  }
  function tabSubmit() {
    const job = getCurrentJob(); if (!job) return '<p class="text-xs text-slate-400">공고를 선택하세요.</p>';
    const e = job.extra || {}; const locked = !!e.submitted; const r = e.result || { status: '대기' };
    return `<div class="p-3 rounded-xl border border-slate-200 bg-white mb-3"><b class="text-sm">${esc(job.company)} · ${esc(job.role)}</b>
      <div class="mt-2">${locked ? `<div class="text-xs text-emerald-700 font-bold mb-2">🔒 ${esc(e.submitted.at)} 제출본으로 고정됨</div><button onclick="Coach.unlock()" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-200">잠금 해제</button>` : `<p class="text-xs text-slate-500 mb-2">제출한 버전을 고정합니다. 고정하면 상태가 '제출완료'가 되고, 실수로 수정·재생성되지 않아요.</p><button onclick="Coach.lock()" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600 text-white">🔒 제출본으로 잠그기</button>`}</div>
      <div class="mt-3"><div class="text-xs font-bold mb-1">결과 기록</div><select onchange="Coach.result(this.value)" class="text-xs border border-slate-300 rounded-lg px-2 py-1.5">${RESULTS.map(x => `<option ${x === r.status ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <input value="${esc(r.note || '')}" onchange="Coach.note(this.value)" placeholder="메모 (면접 후기, 탈락 사유 추정 등)" class="w-full mt-2 text-xs border border-slate-300 rounded-lg px-3 py-2"></div></div>
      <h4 class="text-sm font-extrabold mb-2">📊 전체 결과 분석</h4>${statsHtml()}`;
  }

  // ===================== 9) 내 문체 학습 =====================
  function captureEditPair(prev, cur) {
    if (!prev || !cur || prev.length < 80 || cur.length < 80 || prev === cur) return;
    if (overlap(shingles(prev, 6), shingles(cur, 6)) > 0.98) return;
    const arr = state.extra.editPairs = state.extra.editPairs || [];
    arr.push({ before: prev.slice(0, 1500), after: cur.slice(0, 1500), at: getNowFullStr() });
    if (arr.length > 15) arr.shift();
  }
  const STYLE_S = '[내 문체 학습 시작]', STYLE_E = '[내 문체 학습 끝]';
  async function learnStyle() {
    const pairs = state.extra.editPairs || [];
    if (pairs.length < 3) { showToast('직접 고쳐서 버전 저장한 기록이 3건 이상 필요해요. (현재 ' + pairs.length + '건)', 'error'); return; }
    await guard('내가 고친 방식을 분석하는 중...', async () => {
      const prompt = `아래는 AI 초안(before)을 지원자가 직접 고친 결과(after) 쌍이다. 지원자가 반복적으로 지우거나 바꾸는 표현, 선호하는 어투·문장 길이·구조·단어를 찾아 이후 AI 가 이 사람 문체로 쓰도록 하는 규칙을 만들어라.
${pairs.slice(-8).map((p, i) => `#${i + 1}\nbefore: ${p.before}\nafter: ${p.after}`).join('\n\n')}
JSON: {"rules":["구체적 규칙 문장 (예: '~하며'로 이어 쓰기보다 문장을 끊는다)", ...5~8개],"avoid":["자주 지우는 표현 단어/구 5개 이내"]}
퍼센트 숫자는 규칙에 쓰지 마라.`;
      const r = await ai(prompt, { label: '🎯 코치 › 내 문체 분석 (직접 고친 기록)', ctx: '고친 기록 ' + pairs.length + '건' });
      state.extra.styleGuide = { rules: r.rules || [], avoid: r.avoid || [], at: getNowFullStr() };
      saveState(); renderCoach();
    });
  }
  function applyStyle() {
    const g = state.extra.styleGuide; if (!g) return;
    const block = `${STYLE_S}\n${g.rules.map(r => '- ' + r).join('\n')}${g.avoid.length ? '\n- 다음 표현은 피한다: ' + g.avoid.join(', ') : ''}\n${STYLE_E}`;
    let gp = state.globalPrompt || '';
    gp = gp.replace(new RegExp(STYLE_S.replace(/[[\]]/g, '\\$&') + '[\\s\\S]*?' + STYLE_E.replace(/[[\]]/g, '\\$&'), 'g'), '').trim();
    state.globalPrompt = gp + '\n\n' + block;
    saveState(); showToast('✅ 공통 지침에 내 문체를 반영했어요. 이후 모든 생성·수정에 적용됩니다.', 'success');
  }
  function removeStyle() {
    let gp = state.globalPrompt || '';
    gp = gp.replace(new RegExp(STYLE_S.replace(/[[\]]/g, '\\$&') + '[\\s\\S]*?' + STYLE_E.replace(/[[\]]/g, '\\$&'), 'g'), '').trim();
    state.globalPrompt = gp; delete state.extra.styleGuide; saveState(); renderCoach(); showToast('내 문체 지침을 지웠어요.', 'info');
  }
  function tabStyle() {
    const n = (state.extra.editPairs || []).length; const g = state.extra.styleGuide;
    return `<p class="text-xs text-slate-500 mb-3">AI 초안을 직접 고쳐서 <b>버전 저장</b>할 때마다 고친 흔적이 쌓입니다(현재 ${n}건, 최대 15건). 3건 이상이면 내 문체 규칙을 뽑아 공통 지침에 자동 반영할 수 있어요.</p>
      <button onclick="Coach.style()" class="text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-600 text-white">✍️ 문체 분석하기</button>
      ${g ? `<div class="mt-3 p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-1"><b>학습된 규칙 (${esc(g.at)})</b>${g.rules.map(r => `<div>• ${esc(r)}</div>`).join('')}${g.avoid.length ? `<div class="text-rose-600">피할 표현: ${g.avoid.map(esc).join(', ')}</div>` : ''}
        <div class="pt-2 flex gap-2"><button onclick="Coach.applyStyle()" class="font-bold px-3 py-1.5 rounded-lg bg-slate-900 text-white">공통 지침에 반영</button><button onclick="Coach.rmStyle()" class="font-bold px-3 py-1.5 rounded-lg bg-slate-200">지우기</button></div></div>` : ''}`;
  }

  // ===================== 내 스펙 =====================
  function tabSpec() {
    return `<p class="text-xs text-slate-500 mb-2">학력·전공·학점·어학·자격증·경력·병역 등을 적어 두면 자격요건 스크리닝, 갭 분석, 경험 인터뷰에 쓰입니다. (블라인드 기준은 자소서 본문에만 적용돼요.)</p>
      <textarea id="spec-text" rows="8" class="w-full text-xs border border-slate-300 rounded-lg p-3" placeholder="예) 학력: 4년제 졸업 예정 / 전공: 경영 / 어학: 토익 800 / 자격증: 컴활 1급 / 경력: 인턴 6개월 (마케팅)">${esc(state.extra.spec || '')}</textarea>
      <button onclick="Coach.saveSpec()" class="mt-2 text-xs font-bold px-3 py-2 rounded-lg bg-slate-900 text-white">저장</button>`;
  }

  // ===================== 🧭 경험 배정 (문항 ↔ 경험 벡터 매칭) =====================
  let planSim = null;
  function expUseCounts() { // 전체 공고(휴지통 제외)에서 경험별 사용 횟수
    const cnt = {};
    (state.experiences || []).forEach(e => { cnt[e.title] = 0; });
    state.jobs.filter(j => !isTrashed(j)).forEach(j => (j.questions || []).forEach(q => {
      (state.experiences || []).forEach(e => { if (e.title && q.matchedExp && String(q.matchedExp).includes(e.title)) cnt[e.title]++; });
    }));
    return cnt;
  }
  function scoreBar(sc) {
    const pct = Math.max(0, Math.min(100, Math.round((sc || 0) * 100)));
    return `<span class="inline-flex items-center gap-1"><span class="inline-block w-14 h-1.5 bg-slate-200 rounded-full overflow-hidden"><span class="block h-full bg-indigo-500" style="width:${pct}%"></span></span><span class="text-[10px] font-mono text-slate-500">${(sc || 0).toFixed(2)}</span></span>`;
  }
  function tabPlan() {
    const job = getCurrentJob();
    if (!job) return '<p class="text-xs text-slate-400">먼저 공고를 선택해 주세요.</p>';
    const qs = job.questions || [];
    const plan = ex(job).expPlan;
    let h = `<p class="text-xs text-slate-500 mb-2"><b>${esc(job.company)}</b>의 문항마다 "이 문항이 보려는 역량"을 풀어 쓴 뒤, 경험 창고와 벡터 유사도를 비교해 소재 경험을 배정합니다. 한 공고 안에서 같은 경험을 몰아 쓰지 않도록 코드가 나눠 배정해요. RUN 할 때 자동으로 적용되고, 여기서는 결과 확인과 재계산만 합니다(글은 바뀌지 않아요).</p>`;
    if (!qs.length) return h + '<p class="text-xs text-slate-400">이 공고에는 아직 문항이 없어요. RUN 하면 문항 추출과 함께 배정됩니다.</p>';
    h += `<div class="flex flex-wrap gap-1.5 mb-3"><button onclick="Coach.planCompute()" class="text-xs font-bold px-3 py-2 rounded-lg bg-indigo-600 text-white">🧭 ${plan ? '배정 다시 계산' : '배정 계산하기'}</button><button onclick="Coach.planSimilar()" class="text-xs font-bold px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700">🔎 서로 비슷한 경험 찾기</button></div>`;
    if (plan) {
      h += `<p class="text-[10px] text-slate-400 mb-2">계산: ${esc(String(plan.at || '').slice(0, 16).replace('T', ' '))} · ${esc(plan.model || '')} · 한 경험 최대 ${plan.cap || 1}회 주 소재 · 점수는 코사인 유사도(1에 가까울수록 비슷)</p>`;
      h += qs.map((q, qi) => {
        const it = (plan.byQ || {})[q.id];
        if (!it) return `<div class="p-3 mb-2 rounded-xl border border-slate-200 bg-white text-xs"><b>${esc(q.title)}</b><div class="text-slate-400 mt-1">배정 기록이 없어요(문항이 바뀌었으면 다시 계산하세요).</div></div>`;
        const alts = (it.alts || []).filter(Boolean).map(a => `<div class="flex items-center justify-between gap-2 py-0.5"><span class="truncate">${a.id === it.primary?.id ? '⭐ ' : ''}${esc(a.title)}</span><span class="flex items-center gap-1.5 shrink-0">${scoreBar(a.score)}<button onclick="Coach.planUse(${qi},'${esc(a.id)}')" class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">이 경험으로 다시 쓰기</button></span></div>`).join('');
        return `<div class="p-3 mb-2 rounded-xl border border-slate-200 bg-white text-xs">
          <div class="font-bold mb-0.5">${esc(q.title)}</div>
          <div class="text-[11px] text-slate-500 mb-1.5">🎯 문항 의도: ${esc(it.intent || '')}</div>
          <div class="mb-1">주 소재: <b class="text-indigo-700">${esc(it.primary?.title || '-')}</b> ${it.primary ? scoreBar(it.primary.score) : ''}${it.secondary ? ` · 보조: ${esc(it.secondary.title)}` : ''}</div>
          <div class="text-[11px] text-slate-500 mb-1">현재 글에 쓰인 경험: ${esc(q.matchedExp || '-')}</div>
          <details class="text-[11px]"><summary class="cursor-pointer text-slate-500">유사도 상위 경험 보기</summary><div class="mt-1">${alts}</div></details></div>`;
      }).join('');
    }
    if (planSim) h += `<div class="p-3 mb-2 rounded-xl border border-amber-200 bg-amber-50 text-xs"><div class="font-bold mb-1">🔎 서로 비슷한 경험 상위 ${planSim.length}쌍</div><p class="text-[11px] text-amber-800 mb-1">점수가 다른 쌍보다 두드러지게 높으면 같은 활동을 나눠 적은 것일 수 있어요. 합칠지는 직접 판단하세요.</p>${planSim.map(p => `<div class="flex items-center justify-between gap-2 py-0.5"><span class="truncate">${esc(p.a)} ↔ ${esc(p.b)}</span>${scoreBar(p.score)}</div>`).join('')}</div>`;
    const cnt = expUseCounts();
    const rows = Object.entries(cnt).sort((a, b) => b[1] - a[1]);
    h += `<details class="text-xs mt-2"><summary class="cursor-pointer font-bold text-slate-600">📊 전체 공고에서 경험별 사용 횟수</summary><div class="mt-1 space-y-0.5">${rows.map(([t, n]) => `<div class="flex justify-between gap-2"><span class="truncate ${n === 0 ? 'text-slate-400' : ''}">${esc(t)}</span><span class="font-mono ${n >= 5 ? 'text-amber-600 font-bold' : 'text-slate-500'}">${n}회</span></div>`).join('')}</div></details>`;
    return h;
  }
  async function planCompute() {
    const job = getCurrentJob(); if (!job || !(job.questions || []).length) return;
    if (!window.Match) { showToast('배정 모듈을 불러오지 못했어요. 새로고침해 주세요.', 'error'); return; }
    if (!hasKey()) { showToast('🔑 먼저 [API 연결]에서 Gemini 키를 입력해 주세요.', 'error'); return; }
    await guard('문항 의도를 풀어 쓰고 경험과 비교하는 중...', async () => {
      const r = await Match.plan(job, job.questions.map(q => ({ title: q.title, question: q.question, limit: q.limit })));
      const byQ = {}; job.questions.forEach((q, i) => { if (r.items[i]) byQ[q.id] = r.items[i]; });
      ex(job).expPlan = { at: r.at, model: r.model, cap: r.cap, byQ };
      saveState(); renderCoach();
      showToast('🧭 경험 배정을 계산했어요.', 'success');
    });
  }
  async function planSimilarRun() {
    if (!window.Match) return;
    if (!hasKey()) { showToast('🔑 먼저 [API 연결]에서 Gemini 키를 입력해 주세요.', 'error'); return; }
    await guard('경험끼리 비교하는 중...', async () => { planSim = await Match.similarExps(6); renderCoach(); });
  }
  function planUse(qi, expId) { // 해당 문항을 선택하고, 그 경험 하나를 고른 상태로 🔁 다시 쓰기 탭을 연다
    const job = getCurrentJob(); const q = job && (job.questions || [])[qi]; if (!q) return;
    selectedQuestionIdx = qi;
    try { renderAll(); } catch (e) {}
    regenQid = q.id; regenNote = ''; regenSel = new Set([String(expId)]);
    coachTab = 'regen'; openCoach();
  }

  // ===================== 모달 / 탭 =====================
  let coachTab = 'iv';
  const TABS = [['iv', '🎤 경험 인터뷰'], ['rec', '🔥 오늘 추천'], ['gap', '🔍 갭 분석'], ['audit', '🔬 정밀 점검'], ['lib', '📚 문항 라이브러리'], ['regen', '🔁 경험으로 다시 쓰기'], ['plan', '🧭 경험 배정'], ['prep', '🎙 면접 준비'], ['sub', '📤 제출·결과'], ['style', '✍️ 내 문체'], ['spec', '👤 내 스펙']];
  const RENDER = { rec: tabRecommend, gap: tabGap, audit: tabAudit, lib: tabLibrary, regen: tabRegen, plan: tabPlan, iv: tabInterview, prep: tabPrep, sub: tabSubmit, style: tabStyle, spec: tabSpec };
  function renderCoach() {
    const m = $('coach-modal'); if (!m) return;
    $('coach-tabs').innerHTML = TABS.map(([k, l]) => `<button onclick="Coach.tab('${k}')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${k === coachTab ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}">${l}</button>`).join('');
    const body = $('coach-body'); const keep = body.scrollTop;
    const scrollKeep = (document.activeElement && document.activeElement.id === 'lib-q');
    body.innerHTML = RENDER[coachTab](); body.scrollTop = keep;
  }
  function openCoach(tab) { if (tab) coachTab = tab; $('coach-modal').classList.remove('hidden'); renderCoach(); }
  function closeCoach() { $('coach-modal').classList.add('hidden'); }
  function buildModal() {
    const d = document.createElement('div');
    d.id = 'coach-modal'; d.className = 'hidden fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-3 select-text';
    d.innerHTML = `<div class="bg-slate-50 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
      <div class="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200"><h3 class="font-extrabold text-base">🎯 자소서 코치</h3><div class="flex items-center gap-3"><span id="coach-busy" class="hidden text-xs font-bold text-indigo-600"></span><button onclick="Coach.close()" class="text-slate-400 hover:text-slate-700 text-lg font-bold">✕</button></div></div>
      <div id="coach-tabs" class="flex flex-wrap gap-1.5 px-3 py-2 bg-white border-b border-slate-100"></div>
      <div id="coach-body" class="flex-1 overflow-y-auto p-4"></div></div>`;
    document.body.appendChild(d);
    const nb = document.querySelector('button[onclick^="openNewJobModal"]');
    if (nb) {
      const b = document.createElement('button');
      b.id = 'btn-coach'; b.className = 'px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500 text-white hover:bg-amber-600 shadow-sm transition';
      b.textContent = '🎯 코치'; b.onclick = () => openCoach(); nb.parentNode.insertBefore(b, nb);
    }
  }

  // ===================== 기존 함수 연결 (래핑) =====================
  const _renderEditor = renderEditor; renderEditor = function () { _renderEditor.apply(this, arguments); refreshEditorBar(); };
  const _updateCharCount = updateCharCount; updateCharCount = function () { _updateCharCount.apply(this, arguments); refreshEditorBar(); };
  const _renderJobList = renderJobList;
  renderJobList = function () {
    _renderJobList.apply(this, arguments); updateTrashBtn();
    document.querySelectorAll('#job-list > div[onclick^="openJobFromList"]').forEach(el => {
      const id = (el.getAttribute('onclick').match(/'(.*?)'/) || [])[1];
      const job = state.jobs.find(j => String(j.id) === id); if (!job || !job.extra) return;
      const h = el.querySelector('h3'); if (!h) return;
      if (job.extra.screen && job.extra.screen.eligible === false) { el.style.opacity = '.5'; h.insertAdjacentHTML('beforeend', ` <span title="${esc(job.extra.screen.reason)}" class="text-[10px] font-bold text-rose-600">⚠미달?</span>`); }
      if (job.extra.submitted) h.insertAdjacentHTML('beforeend', ' <span class="text-[10px]">🔒</span>');
      const rs = job.extra.result && job.extra.result.status;
      if (rs && rs !== '대기') h.insertAdjacentHTML('beforeend', ` <span class="text-[10px] font-bold ${/합격/.test(rs) && !/불/.test(rs) ? 'text-emerald-600' : 'text-rose-600'}">${esc(rs)}</span>`);
    });
  };
  const _saveNewVersion = saveNewVersion;
  saveNewVersion = function () {
    const job = getCurrentJob(), q = getCurrentQuestion && getCurrentQuestion();
    if (isLocked(job)) { showToast('🔒 제출본으로 잠긴 공고예요.', 'error'); return; }
    if (q) captureEditPair(draftOf(q), $('essay-textarea').value);
    _saveNewVersion.apply(this, arguments);
  };
  const _send = sendChatMessage;
  sendChatMessage = function () { if (isLocked(getCurrentJob())) { showToast('🔒 제출본으로 잠긴 공고예요.', 'error'); return; } return _send.apply(this, arguments); };
  window.__curCtx = () => curCtx();
  const _genBase = generateEssaysForJob;
  generateEssaysForJob = async function (job) { // RUN 은 선택된 공고와 무관한 공고를 처리하므로 기록에 그 공고명을 달아 준다
    const prev = window.__aiCtx; window.__aiCtx = job.company + ' · ' + job.role;
    try { return await _genBase.apply(this, arguments); } finally { window.__aiCtx = prev; }
  };
  const _gen = generateEssaysForJob;
  generateEssaysForJob = function (job) { if (isLocked(job)) { return Promise.reject(new Error('제출본으로 잠긴 공고라 다시 생성하지 않아요.')); } return _gen.apply(this, arguments); };

  // ===================== 동기화 (Supabase) =====================
  // 공고·프로필 extra 동기화: 예전에는 모든 브라우저가 자기 화면의 전체 값을 덮어써서,
  // 오래 열어 둔 다른 기기가 방금 바꾼 값(기업규모·관심·휴지통 등)을 옛 값으로 되돌렸다.
  // 이제는 "내가 바꾼 항목만" 서버 값에 합쳐서 저장하고, 화면으로 돌아올 때 서버의 새 값을 받아 온다.
  const jclone = (o) => JSON.parse(JSON.stringify(o || {}));
  const sameV = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  const extraBase = { jobs: {}, profile: {} };
  function unionLog(a, b) {
    const m = new Map(); (b || []).forEach(e => m.set(e.t + '|' + e.m, e)); (a || []).forEach(e => m.set(e.t + '|' + e.m, e)); // 같은 호출이면 서버 쪽(a) 우선
    return [...m.values()].sort((x, y) => String(x.t).localeCompare(String(y.t))).slice(-600);
  }
  // base: 마지막으로 서버와 맞춘 값, cur: 내 화면 값, srv: 지금 서버 값 → 합친 값
  function mergeExtra(base, cur, srv, opts) {
    base = base || {}; cur = cur || {}; srv = srv || {};
    const merged = jclone(srv), changed = [];
    new Set([...Object.keys(base), ...Object.keys(cur)]).forEach(k => {
      if (sameV(base[k], cur[k])) return;
      changed.push(k);
      if (opts && opts.logKey === k && Array.isArray(cur[k])) {
        const cleared = cur[k].length === 0 && (base[k] || []).length > 0;
        merged[k] = cleared ? [] : unionLog(srv[k], cur[k]);
      } else if (k in cur && cur[k] !== undefined) merged[k] = cur[k]; else delete merged[k];
    });
    return { merged, changed };
  }
  function adoptServer(base, cur, srv) { // 내가 안 건드린 항목은 서버의 새 값으로 갱신
    base = base || {}; cur = cur || {}; srv = srv || {};
    const out = jclone(cur), nb = jclone(base); let any = false;
    new Set([...Object.keys(base), ...Object.keys(cur), ...Object.keys(srv)]).forEach(k => {
      if (!sameV(base[k], cur[k])) return; // 내가 바꾼 항목은 건드리지 않음(다음 저장 때 합쳐짐)
      if (!sameV(cur[k], srv[k])) { if (k in srv) out[k] = srv[k]; else delete out[k]; any = true; }
      if (k in srv) nb[k] = srv[k]; else delete nb[k];
    });
    return { out, nb, any };
  }
  const _sync = syncToSupabase;
  syncToSupabase = async function () {
    await _sync.apply(this, arguments);
    if (!supabaseClient) return;
    try {
      const pr = await supabaseClient.from('profile').select('extra').eq('id', 'default').maybeSingle();
      const pm = mergeExtra(extraBase.profile, state.extra, pr.data && pr.data.extra, { logKey: 'usageLog' });
      if (pm.changed.length) { await supabaseClient.from('profile').update({ extra: pm.merged }).eq('id', 'default'); state.extra = pm.merged; }
      extraBase.profile = jclone(state.extra);
      for (const e of (state.experiences || [])) if (e.history && e.history.length) await supabaseClient.from('experiences').update({ history: e.history }).eq('id', String(e.id));
      for (const j of (state.jobs || [])) {
        const id = String(j.id), cur = j.extra || {}, b = extraBase.jobs[id] || {};
        if (Object.keys(cur).every(k => sameV(cur[k], b[k])) && Object.keys(b).every(k => sameV(cur[k], b[k]))) continue;
        const r = await supabaseClient.from('jobs').select('extra').eq('id', id).maybeSingle();
        const jm = mergeExtra(b, cur, r.data && r.data.extra);
        await supabaseClient.from('jobs').update({ extra: jm.merged }).eq('id', id);
        j.extra = jm.merged; extraBase.jobs[id] = jclone(jm.merged);
      }
    } catch (e) { console.warn('coach sync failed', e); }
  };
  let pulling = false;
  async function pullExtras() { // 다른 기기에서 바뀐 값을 가져온다
    if (!supabaseClient || pulling) return; pulling = true;
    try {
      const [p, js] = await Promise.all([supabaseClient.from('profile').select('extra').eq('id', 'default').maybeSingle(), supabaseClient.from('jobs').select('id,extra')]);
      let any = false;
      (js.data || []).forEach(r => {
        const j = state.jobs.find(x => String(x.id) === String(r.id)); if (!j) return;
        const a = adoptServer(extraBase.jobs[String(r.id)], j.extra, r.extra);
        extraBase.jobs[String(r.id)] = a.nb; if (a.any) { j.extra = a.out; any = true; }
      });
      if (p.data && p.data.extra) {
        const srv = jclone(p.data.extra), cur = state.extra || {};
        const a = adoptServer(extraBase.profile, cur, srv);
        if (a.any) { // 사용 기록은 합집합으로
          if (Array.isArray(srv.usageLog)) a.out.usageLog = unionLog(srv.usageLog, cur.usageLog);
          state.extra = a.out; any = true;
        }
        extraBase.profile = a.nb;
      }
      if (any) { localStorage.setItem('jasoseo_workspace_v11', JSON.stringify(state)); renderAll(); }
    } catch (e) { console.warn('pull failed', e); } finally { pulling = false; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pullExtras(); });
  window.addEventListener('focus', () => pullExtras());
  setInterval(() => { if (!document.hidden) pullExtras(); }, 5 * 60 * 1000);
  const _load = loadFromSupabase;
  loadFromSupabase = async function () {
    await _load.apply(this, arguments);
    if (!supabaseClient) return;
    try {
      const [p, js] = await Promise.all([supabaseClient.from('profile').select('extra').eq('id', 'default').maybeSingle(), supabaseClient.from('jobs').select('id,extra')]);
      const eh = await supabaseClient.from('experiences').select('id,history');
      (eh.data || []).forEach(r => { const e = state.experiences.find(x => String(x.id) === String(r.id)); if (e && Array.isArray(r.history) && r.history.length) e.history = r.history; });
      if (p.data && p.data.extra && Object.keys(p.data.extra).length) state.extra = p.data.extra;
      (js.data || []).forEach(r => { const j = state.jobs.find(x => String(x.id) === String(r.id)); if (j && r.extra && Object.keys(r.extra).length) j.extra = r.extra; });
      state.jobs.forEach(j => { extraBase.jobs[String(j.id)] = jclone((js.data || []).find(r => String(r.id) === String(j.id))?.extra); });
      extraBase.profile = jclone(p.data && p.data.extra);
      localStorage.setItem('jasoseo_workspace_v11', JSON.stringify(state));
      renderAll();
    } catch (e) { console.warn('coach load failed', e); }
    autoTrashExpired();
  };
  setTimeout(() => autoTrashExpired(), 2500);
  setInterval(() => autoTrashExpired(), 60 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) autoTrashExpired(); });


  // ===================== 경험 버전 이력 =====================
  function snapshotExp(exp, memo) {
    exp.history = exp.history || [];
    const last = exp.history[exp.history.length - 1];
    const same = (a, b) => a && a.title === b.title && a.s === b.s && a.a === b.a && a.r === b.r;
    if (same(last, exp)) return;
    exp.history.push({ at: getNowFullStr(), memo, title: exp.title, s: exp.s, a: exp.a, r: exp.r });
    if (exp.history.length > 30) exp.history.shift();
  }
  const _saveExp = saveExperience;
  saveExperience = function () {
    const id = $('exp-edit-id').value;
    if (id) {
      const e = state.experiences.find(x => x.id === id);
      if (e) {
        const n = { title: $('exp-title').value.trim(), s: $('exp-s').value.trim(), a: $('exp-a').value.trim(), r: $('exp-r').value.trim() };
        if (n.title && (n.title !== e.title || n.s !== e.s || n.a !== e.a || n.r !== e.r)) snapshotExp(e, '직접 수정 전');
      }
    }
    return _saveExp.apply(this, arguments);
  };
  const _renderExp = renderExperiences;
  renderExperiences = function () {
    _renderExp.apply(this, arguments);
    document.querySelectorAll('#exp-grid button[onclick^="openExpModal(\'"]').forEach(b => {
      const id = (b.getAttribute('onclick').match(/'(.*?)'/) || [])[1];
      const e = state.experiences.find(x => String(x.id) === id); if (!e) return;
      const h = document.createElement('button');
      h.className = 'px-2 py-1 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 transition';
      h.textContent = `🕒 이력${(e.history || []).length ? ' ' + e.history.length : ''}`;
      h.onclick = () => openExpHist(id);
      b.parentNode.insertBefore(h, b);
    });
  };
  function openExpHist(id) {
    const e = state.experiences.find(x => String(x.id) === String(id)); if (!e) return;
    let m = $('exp-hist-modal');
    if (!m) { m = document.createElement('div'); m.id = 'exp-hist-modal'; m.className = 'hidden fixed inset-0 bg-slate-900/60 z-[60] flex items-center justify-center p-3 select-text'; document.body.appendChild(m); }
    const hist = (e.history || []).slice().reverse();
    m.innerHTML = `<div class="bg-slate-50 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
      <div class="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200"><h3 class="font-extrabold text-sm">🕒 경험 이력 · ${esc(e.title)}</h3><button onclick="document.getElementById('exp-hist-modal').classList.add('hidden')" class="text-slate-400 text-lg font-bold">✕</button></div>
      <div class="p-4 overflow-y-auto space-y-2">
        <div class="p-3 rounded-xl border-2 border-indigo-300 bg-white text-xs"><b class="text-indigo-700">현재 버전</b><div class="mt-1"><b>${esc(e.title)}</b></div><div>S: ${esc(e.s)}</div><div>A: ${esc(e.a)}</div><div>R: ${esc(e.r)}</div></div>
        ${hist.map((h, i) => `<div class="p-3 rounded-xl border border-slate-200 bg-white text-xs"><div class="flex items-center justify-between gap-2"><span><b>${esc(h.at)}</b> <span class="text-slate-400">· ${esc(h.memo)}</span></span><button onclick="Coach.restoreExp('${esc(e.id)}', ${(e.history.length - 1) - i})" class="shrink-0 font-bold px-2.5 py-1 rounded-lg bg-slate-900 text-white">이 버전으로 복원</button></div><div class="mt-1"><b>${esc(h.title)}</b></div><div>S: ${esc(h.s)}</div><div>A: ${esc(h.a)}</div><div>R: ${esc(h.r)}</div></div>`).join('') || '<p class="text-xs text-slate-400">아직 이전 버전이 없어요. 수정하거나 인터뷰로 보강하면 이전 내용이 여기에 쌓입니다.</p>'}
      </div></div>`;
    m.classList.remove('hidden');
  }
  function restoreExp(id, idx) {
    const e = state.experiences.find(x => String(x.id) === String(id)); const h = e && e.history[idx]; if (!h) return;
    snapshotExp(e, '복원 전');
    e.title = h.title; e.s = h.s; e.a = h.a; e.r = h.r;
    saveState(); renderExperiences(); openExpHist(id); showToast('🕒 선택한 버전으로 복원했어요. (복원 전 내용도 이력에 남아 있어요)', 'success');
  }


  // ===================== API 사용량 / 비용 기록 =====================
  const DEFAULT_PRICES = { 'gemini-2.5-pro': [1.25, 10], 'gemini-2.5-flash': [0.30, 2.50], 'gemini-2.5-flash-lite': [0.10, 0.40], 'gemini-3.1-flash-lite': [0.25, 1.50] };
  function priceOf(model) { const u = (state.extra.prices || {})[model]; return u || DEFAULT_PRICES[model] || null; }
  function fxRate() { return Number(state.extra.fx) > 0 ? Number(state.extra.fx) : 1400; }
  function purposeOf(prompt, search) {
    const p = prompt || '';
    const map = [['인터뷰어', '경험 인터뷰'], ['채용 컨설턴트', '갭 분석'], ['두 면접관', '정밀 점검'], ['면접관이 되어', '면접 질문 생성'], ['면접관으로서', '면접 답변 피드백'], ['직접 고친 결과', '문체 분석'], ['수집한 텍스트', '공고 원문 분석'], ['[지원자 코멘트]', '채팅 수정'], ['평가관', '평가관 채점'], ['지원자 스펙:', '자격요건 스크리닝'], ['글자수', '자소서 작성/보정']];
    if (search) return '기업 동향 리서치(검색)';
    for (const [k, v] of map) if (p.includes(k)) return v;
    return '미분류 AI 호출 (이름 없음)';
  }
  function curCtx() { try { const j = getCurrentJob(), q = getCurrentQuestion && getCurrentQuestion(); return j ? j.company + (q ? ' · ' + q.title : '') : ''; } catch (e) { return ''; } }
  function logUsage(url, init, data, meta) {
    const um = data && data.usageMetadata; if (!um) return;
    let model = (url.match(/models\/([^:?]+)/) || [])[1] || '?'; let prompt = '', search = false;
    try { const b = JSON.parse(init.body); prompt = (b.contents || []).map(c => (c.parts || []).map(x => x.text || '').join('')).join('\n'); search = !!(b.tools && b.tools.length); } catch (e) {}
    const log = state.extra.usageLog = state.extra.usageLog || [];
    log.push({ t: new Date().toISOString(), m: model, i: (um.promptTokenCount || 0) + (um.toolUsePromptTokenCount || 0), o: um.candidatesTokenCount || 0, th: um.thoughtsTokenCount || 0, p: (meta && meta.label) || purposeOf(prompt, search), c: String((meta && meta.ctx) || '').slice(0, 60) });
    if (log.length > 600) log.splice(0, log.length - 600);
    saveState();
    const m = $('api-key-modal'); if (m && !m.classList.contains('hidden')) renderUsage();
  }
  const _fetch = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    // 응답은 나중에 도착하므로, 어느 공고의 호출인지는 요청을 보내는 이 시점에 확정해 둔다
    let meta = window.__aiMeta; window.__aiMeta = null;
    if (meta) meta = { label: meta.label, ctx: meta.ctx || window.__aiCtx || (meta.label ? curCtx() : '') };
    const p = _fetch.apply(this, arguments);
    if (/generativelanguage\.googleapis\.com\/.*:generateContent/.test(url)) {
      p.then(res => { if (res.ok) res.clone().json().then(d => logUsage(url, init || {}, d, meta)).catch(() => {}); }).catch(() => {});
    }
    return p;
  };
  function costOf(e) { const pr = priceOf(e.m); if (!pr) return null; return (e.i * pr[0] + (e.o + e.th) * pr[1]) / 1e6; }
  const fmtN = (n) => Number(n || 0).toLocaleString('ko-KR');
  const fmtUsd = (v) => v === null ? '-' : '$' + (v < 0.01 && v > 0 ? v.toFixed(4) : v.toFixed(2));
  const fmtKrw = (v) => v === null ? '-' : '₩' + fmtN(Math.round(v * fxRate()));
  function sumOf(list) {
    let i = 0, o = 0, th = 0, c = 0, unknown = 0;
    list.forEach(e => { i += e.i; o += e.o; th += e.th; const x = costOf(e); if (x === null) unknown++; else c += x; });
    return { n: list.length, i, o, th, cost: c, unknown };
  }
  function renderUsage() {
    const box = $('usage-panel'); if (!box) return;
    const log = state.extra.usageLog || [];
    const now = Date.now(), day = 864e5;
    const kstDay = (t) => new Date(t).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' });
    const today = log.filter(e => kstDay(e.t) === kstDay(now));
    const week = log.filter(e => now - new Date(e.t) < 7 * day);
    const card = (label, list) => { const a = sumOf(list); return `<div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center"><div class="text-[10px] text-slate-500 font-bold">${label}</div><div class="text-sm font-extrabold">${fmtN(a.n)}회</div><div class="text-[11px] text-slate-600">${fmtN(a.i + a.o + a.th)} 토큰</div><div class="text-[11px] font-bold text-indigo-700">${fmtUsd(a.cost)} · ${fmtKrw(a.cost)}${a.unknown ? '<span class="text-amber-600" title="단가 미설정 모델 제외">*</span>' : ''}</div></div>`; };
    const byP = {}; log.forEach(e => { (byP[e.p] = byP[e.p] || []).push(e); });
    const byM = {}; log.forEach(e => { (byM[e.m] = byM[e.m] || []).push(e); });
    const models = [...new Set([...Object.keys(byM), state.geminiModel || 'gemini-3.5-flash-lite'])];
    box.innerHTML = `<div class="mt-5 pt-4 border-t border-slate-200">
      <div class="flex items-center justify-between mb-2"><h4 class="text-sm font-extrabold">📊 API 사용 내역 (토큰 · 예상 금액)</h4><button onclick="Coach.clearUsage()" class="text-[11px] text-slate-400 underline">기록 지우기</button></div>
      <div class="grid grid-cols-3 gap-2 mb-3">${card('오늘', today)}${card('최근 7일', week)}${card('전체', log)}</div>
      <p class="text-[10px] text-slate-400 mb-3">이 브라우저에서 호출한 기록만 집계돼요(최대 600건, 로그인 계정에 동기화). 금액은 Google 공개 단가 기준 추정치이며 생각 토큰은 출력 단가로 계산해요. 검색(그라운딩) 추가 요금은 포함하지 않아요. <b>실제 청구액은 Google AI Studio에서 확인하세요.</b></p>
      <h5 class="text-xs font-bold mb-1">기능별</h5>
      <table class="w-full text-[11px] mb-3"><tr class="text-left text-slate-400"><th>기능</th><th class="text-right">횟수</th><th class="text-right">토큰</th><th class="text-right">예상 금액</th></tr>${Object.entries(byP).sort((a, b) => sumOf(b[1]).i + sumOf(b[1]).o - sumOf(a[1]).i - sumOf(a[1]).o).map(([k, l]) => { const a = sumOf(l); return `<tr class="border-t border-slate-100"><td class="py-1">${esc(k)}</td><td class="text-right">${a.n}</td><td class="text-right">${fmtN(a.i + a.o + a.th)}</td><td class="text-right">${a.unknown === a.n ? '-' : fmtUsd(a.cost)}</td></tr>`; }).join('') || '<tr><td colspan="4" class="text-slate-400 py-2">아직 기록이 없어요. AI 기능을 쓰면 여기에 쌓입니다.</td></tr>'}</table>
      <h5 class="text-xs font-bold mb-1">모델별 단가 (100만 토큰당 USD, 직접 수정 가능)</h5>
      <div class="space-y-1 mb-2">${models.map(m => { const pr = priceOf(m); const a = sumOf(byM[m] || []); return `<div class="flex items-center gap-1.5 text-[11px] flex-wrap"><span class="font-mono font-bold w-44 truncate">${esc(m)}</span>입력 <input id="pi-${esc(m)}" value="${pr ? pr[0] : ''}" placeholder="?" class="w-14 border border-slate-300 rounded px-1 py-0.5 text-center"> 출력 <input id="po-${esc(m)}" value="${pr ? pr[1] : ''}" placeholder="?" class="w-14 border border-slate-300 rounded px-1 py-0.5 text-center"><button onclick="Coach.setPrice('${esc(m)}')" class="px-2 py-0.5 rounded bg-slate-200 font-bold">저장</button><span class="text-slate-400">${a.n}회 · ${fmtN(a.i)}/${fmtN(a.o + a.th)} 토큰</span>${pr ? '' : '<span class="text-amber-600">단가 미설정</span>'}</div>`; }).join('')}</div>
      <div class="flex items-center gap-1.5 text-[11px] mb-3">환율 1달러 = ₩<input id="fx-input" value="${fxRate()}" class="w-16 border border-slate-300 rounded px-1 py-0.5 text-center"><button onclick="Coach.setFx()" class="px-2 py-0.5 rounded bg-slate-200 font-bold">저장</button></div>
      <h5 class="text-xs font-bold mb-1">최근 호출 30건</h5>
      <div class="max-h-48 overflow-y-auto border border-slate-200 rounded-lg"><table class="w-full text-[10px]"><tr class="text-left text-slate-400 sticky top-0 bg-white"><th class="p-1">시각</th><th>기능</th><th>모델</th><th class="text-right">입력</th><th class="text-right">출력</th><th class="text-right pr-1">금액</th></tr>${log.slice(-30).reverse().map(e => `<tr class="border-t border-slate-100"><td class="p-1 whitespace-nowrap">${esc(new Date(e.t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }))}</td><td class="pr-1">${esc(e.p)}${e.c ? `<div class="text-slate-400">${esc(e.c)}</div>` : ''}</td><td class="truncate max-w-[90px]">${esc(e.m)}</td><td class="text-right">${fmtN(e.i)}</td><td class="text-right">${fmtN(e.o + e.th)}</td><td class="text-right pr-1">${fmtUsd(costOf(e))}</td></tr>`).join('') || '<tr><td colspan="6" class="p-2 text-slate-400">기록 없음</td></tr>'}</table></div></div>`;
  }
  const _openApi = openApiKeyModal;
  openApiKeyModal = function () {
    _openApi.apply(this, arguments);
    const inner = $('api-key-modal').firstElementChild; inner.classList.remove('max-w-lg'); inner.classList.add('max-w-2xl', 'max-h-[92vh]', 'overflow-y-auto');
    if (!$('usage-panel')) { const d = document.createElement('div'); d.id = 'usage-panel'; inner.appendChild(d); }
    renderUsage();
  };

  window.Coach = {
    restoreExp,
    clearUsage: () => { if (confirm('사용 기록을 모두 지울까요?')) { state.extra.usageLog = []; saveState(); renderUsage(); } },
    setPrice: (m) => { const a = parseFloat($('pi-' + m).value), b = parseFloat($('po-' + m).value); if (!(a >= 0) || !(b >= 0)) { showToast('숫자로 입력해 주세요.', 'error'); return; } (state.extra.prices = state.extra.prices || {})[m] = [a, b]; saveState(); renderUsage(); },
    setFx: () => { const v = parseFloat($('fx-input').value); if (!(v > 0)) return; state.extra.fx = v; saveState(); renderUsage(); },
    open: (id) => { if (id) { openJobFromList(id); } closeCoach(); },
    trash: trashJob, autoTrash: autoTrashExpired, _merge: mergeExtra, _adopt: adoptServer, pull: pullExtras, restore: restoreJob, purge: purgeJob, openTrash, openTab: k => openCoach(k), close: closeCoach, tab: (k) => { coachTab = k; renderCoach(); },
    screen: runScreening, unscreen: (id) => { const j = state.jobs.find(x => String(x.id) === String(id)); if (j) { ex(j).screen = { eligible: true, reason: '수동 해제' }; saveState(); renderJobList(); renderCoach(); } },
    gap: runGap, applyGap: applyGapToPrompt,
    audit: runAudit, auditChat: auditToChat,
    lib: (v) => { libQuery = v; const l = libEntries(); const qy = norm(v); const f = qy ? l.filter(o => norm(o.q.question + o.t + o.j.company).includes(qy)) : l; f.sort((a, b) => b.sim - a.sim || (b.sub - a.sub)); $('lib-list').innerHTML = libList(f); },
    useLib,
    planCompute, planSimilar: planSimilarRun, planUse,
    ivStart, ivSend: () => ivSend(false), ivDone: () => ivSend(true), ivSave, ivAttach, ivUnattach, regenToggle, regenRun, regenNote: v => { regenNote = v; }, ivReset: () => { iv = { msgs: [], star: null, seed: '', seedId: '', files: [] }; ivPending = []; renderCoach(); },
    genIv: genInterview, fbIv: feedbackInterview,
    lock: lockJob, unlock: unlockJob, result: setResult, note: setResultNote,
    style: learnStyle, applyStyle, rmStyle: removeStyle,
    saveSpec: () => { state.extra.spec = $('spec-text').value; saveState(); showToast('저장했어요.', 'success'); },
    _t: { gapPct, scoreJob, dupWarnings, blindHits, keywordCoverage, overlap, shingles }
  };

  buildModal();
  try { renderJobList(); refreshEditorBar(); } catch (e) {}
})();
