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

  function draftOf(q) { return (q.versions && q.versions.length) ? (q.versions[q.versions.length - 1].text || '') : ''; }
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
    if (locked) h += `<div class="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">🔒 제출본으로 잠겨 있어요 (${esc(job.extra.submitted.at)}). <button onclick="Coach.openTab('sub')" class="ml-2 underline">잠금 해제</button></div>`;
    const cov = keywordCoverage(job, ta.value);
    if (cov.length) {
      const hit = cov.filter(c => c.ok).length;
      h += `<div class="flex flex-wrap items-center gap-1"><span class="text-[10px] font-bold text-slate-500">키워드 ${hit}/${cov.length}</span>${cov.map(c => `<span class="text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${c.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400 line-through'}">${esc(c.k)}</span>`).join('')}</div>`;
    }
    const dups = dupWarnings(job);
    if (dups.length) h += `<div class="text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200">⚠ 같은 경험이 반복돼요<br>${dups.map(esc).join('<br>')}</div>`;
    // 🔁 다시 쓰기·🧭 경험 배정 버튼은 Claude 프롬프트 방식으로 바뀌어 숨김(코치 탭에는 남아 있음)
    if (!locked) h += `<button onclick="Coach.openTab('sub')" class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white text-slate-600 border border-slate-200">📤 제출·결과 기록</button>`;
    if (false && !locked) h += `<button onclick="Coach.openTab('regen')" class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200">🔁 다른 경험으로 다시 쓰기</button> <button onclick="Coach.openTab('plan')" class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white text-slate-600 border border-slate-200">🧭 경험 배정</button>`;
    bar.innerHTML = h;
  }

  // ===================== 2) 오늘 쓸 공고 추천 + 스크리닝 =====================

  // ===================== 3) 갭 분석 탭 =====================

  // ===================== 4) 정밀 점검 =====================

  // ===================== 5) 문항 라이브러리 =====================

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

  // ===================== 내 스펙 =====================

  // ===================== 🧭 경험 배정 (문항 ↔ 경험 벡터 매칭) =====================

  // ===================== 모달 / 탭 =====================
  let coachTab = 'iv';
  const TABS = [['iv', '🎤 경험 인터뷰'], ['sub', '📤 제출·결과']]; // 나머지 코치 탭은 Claude 프롬프트 방식으로 바뀌어 메뉴에서 뺌
  const RENDER = { iv: tabInterview, sub: tabSubmit };
  function renderCoach() {
    const m = $('coach-modal'); if (!m) return;
    $('coach-tabs').innerHTML = TABS.map(([k, l]) => `<button onclick="Coach.tab('${k}')" class="px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${k === coachTab ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}">${l}</button>`).join('');
    const body = $('coach-body'); const keep = body.scrollTop;
    const ti = $('coach-title'); if (ti) ti.textContent = (TABS.find(t => t[0] === coachTab) || TABS[0])[1];
    body.innerHTML = RENDER[coachTab](); body.scrollTop = keep;
  }
  function openCoach(tab) { if (tab) coachTab = tab; $('coach-modal').classList.remove('hidden'); renderCoach(); }
  function closeCoach() { $('coach-modal').classList.add('hidden'); }
  function buildModal() {
    const d = document.createElement('div');
    d.id = 'coach-modal'; d.className = 'hidden fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-3 select-text';
    d.innerHTML = `<div class="bg-slate-50 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
      <div class="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200"><h3 id="coach-title" class="font-extrabold text-base">🎤 경험 인터뷰</h3><div class="flex items-center gap-3"><span id="coach-busy" class="hidden text-xs font-bold text-indigo-600"></span><button onclick="Coach.close()" class="text-slate-400 hover:text-slate-700 text-lg font-bold">✕</button></div></div>
      <div id="coach-tabs" class="hidden"></div>
      <div id="coach-body" class="flex-1 overflow-y-auto p-4"></div></div>`;
    document.body.appendChild(d);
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
    trash: trashJob, autoTrash: autoTrashExpired, _merge: mergeExtra, _adopt: adoptServer, pull: pullExtras, restore: restoreJob, purge: purgeJob, openTrash, openTab: k => openCoach(k), openInterview: () => openCoach('iv'), close: closeCoach, tab: (k) => { coachTab = k; renderCoach(); },
    ivStart, ivSend: () => ivSend(false), ivDone: () => ivSend(true), ivSave, ivAttach, ivUnattach, ivReset: () => { iv = { msgs: [], star: null, seed: '', seedId: '', files: [] }; ivPending = []; renderCoach(); },
    lock: lockJob, unlock: unlockJob, result: setResult, note: setResultNote,
  };

  buildModal();
  try { renderJobList(); refreshEditorBar(); } catch (e) {}
})();
