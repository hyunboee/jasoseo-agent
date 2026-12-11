// ===================== 🧭 문항 ↔ 경험 벡터 매칭 (임베딩 + 배정) =====================
// 흐름: ① 문항을 "이 문항이 실제로 보려는 역량" 문장으로 풀어 씀(쿼리 재작성, flash-lite)
//       ② 경험과 풀어 쓴 문장을 Gemini 임베딩으로 벡터화(경험 벡터는 브라우저에 캐시)
//       ③ 문항 × 경험 코사인 유사도 표 → ④ 한 공고 안에서 같은 경험을 몰아 쓰지 않도록 코드가 배정
(function () {
  const EMB_MODELS = ['gemini-embedding-2', 'gemini-embedding-001'];
  const DIM = 768;
  const JD_W = 0.3; // 문항 의도 유사도에 더하는 공고(JD) 유사도 가중치
  const CACHE_KEY = 'jasoseo_emb_v1';
  const CACHE_MAX = 200;
  const REWRITE_MODEL = 'gemini-3.5-flash-lite';
  let workingModel = null; // 이 키로 실제 동작이 확인된 임베딩 모델

  // ---------- 캐시 (Float32 → base64) ----------
  let cache = null;
  function loadCache() {
    if (cache) return cache;
    try { cache = JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch (e) { cache = {}; }
    if (!cache.order) cache.order = [];
    if (!cache.v) cache.v = {};
    return cache;
  }
  function saveCache() {
    const c = loadCache();
    while (c.order.length > CACHE_MAX) delete c.v[c.order.shift()];
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch (e) { /* 저장 공간이 모자라면 메모리에만 둔다 */ }
  }
  function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + '_' + s.length; }
  function enc(vec) { const b = new Uint8Array(new Float32Array(vec).buffer); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function dec(str) { const s = atob(str); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return Array.from(new Float32Array(b.buffer)); }

  function normalize(v) { let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1; return v.map(x => x / n); }
  function cos(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }

  // ---------- 임베딩 호출 ----------
  // gemini-embedding-2 는 task_type 대신 텍스트 앞에 과제 문구를 붙이고, 001 은 taskType 필드를 쓴다
  function reqFor(model, text, kind) {
    const r = { model: 'models/' + model, output_dimensionality: DIM };
    if (model === 'gemini-embedding-2') {
      r.content = { parts: [{ text: kind === 'query' ? 'task: search result | query: ' + text : text }] };
    } else {
      r.content = { parts: [{ text }] };
      r.taskType = kind === 'query' ? 'RETRIEVAL_QUERY' : 'RETRIEVAL_DOCUMENT';
    }
    return r;
  }
  async function callEmbed(model, texts, kind) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents?key=${encodeURIComponent(state.apiKey.trim())}`;
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requests: texts.map(t => reqFor(model, t, kind)) }) });
    if (!res.ok) {
      let msg = '요청 실패 (' + res.status + ')';
      try { msg = (await res.json()).error?.message || msg; } catch (e) {}
      const err = new Error(msg); err.status = res.status; throw err;
    }
    const data = await res.json();
    const out = (data.embeddings || []).map(e => normalize(e.values || []));
    if (out.length !== texts.length || out.some(v => !v.length)) throw new Error('임베딩 응답 형식이 올바르지 않아요.');
    return out;
  }
  function logEmbed(model, texts, ctx, label) {
    try {
      const log = state.extra.usageLog = state.extra.usageLog || [];
      const chars = texts.reduce((a, t) => a + t.length, 0);
      log.push({ t: new Date().toISOString(), m: model, i: Math.ceil(chars / 1.5), o: 0, th: 0, p: label || '🧭 경험 배정 › 문항·경험 임베딩(벡터화) (토큰 추정)', c: String(ctx || '').slice(0, 60) });
      if (log.length > 600) log.splice(0, log.length - 600);
    } catch (e) {}
  }

  // 여러 문장 → 벡터. 캐시에 있으면 재사용, 없는 것만 묶어서 호출
  async function embed(texts, kind, ctx, label) {
    const c = loadCache();
    const models = workingModel ? [workingModel] : EMB_MODELS;
    let lastErr = null;
    for (const model of models) {
      const keys = texts.map(t => hash(model + '|' + kind + '|' + t));
      const missing = [];
      texts.forEach((t, i) => { if (!c.v[keys[i]]) missing.push(i); });
      try {
        for (let s = 0; s < missing.length; s += 90) {
          const part = missing.slice(s, s + 90);
          const vecs = await callEmbed(model, part.map(i => texts[i]), kind);
          logEmbed(model, part.map(i => texts[i]), ctx, label);
          part.forEach((i, j) => { c.v[keys[i]] = enc(vecs[j]); c.order.push(keys[i]); });
        }
        workingModel = model;
        if (missing.length) saveCache();
        return { model, vectors: keys.map(k => dec(c.v[k])) };
      } catch (e) {
        lastErr = e;
        // 모델이 없거나 이 키에 열려 있지 않으면(400/403/404) 다음 모델로, 그 밖의 오류는 바로 중단
        if (!(e.status === 400 || e.status === 403 || e.status === 404)) break;
      }
    }
    throw new Error('임베딩 실패: ' + (lastErr ? lastErr.message : '알 수 없는 오류'));
  }

  function expDoc(e) { return `title: ${e.title || ''} | text: 상황·과제: ${e.s || ''}\n행동: ${e.a || ''}\n결과: ${e.r || ''}`; }

  // ---------- ① 쿼리 재작성 ----------
  async function rewrite(job, questions, jd) {
    const out = await geminiCall(`당신은 채용 담당자입니다. 아래 공고의 자기소개서 문항마다, 그 문항이 지원자의 "어떤 경험·역량"을 확인하려는지 한 문장(80자 이내)으로 풀어 쓰고 핵심 키워드 3~5개를 붙이세요.
"지원동기"처럼 막연한 문항도 이 공고의 직무·담당업무 기준으로 어떤 경험이 근거가 되어야 하는지 구체적으로 쓰세요. 지원자 정보는 추측하지 마세요.

[기업 / 직무] ${job.company || ''} / ${job.role || ''}
[공고 요약] ${String(jd || '').slice(0, 5000)}
[문항]
${questions.map((q, i) => `${i + 1}. ${q.question || q.title}`).join('\n')}

JSON 만 출력: {"intents": [{"intent": "이 문항이 보려는 경험·역량 한 문장", "keywords": ["키워드"]}]}  (문항 순서·개수 그대로)`,
      { json: true, model: REWRITE_MODEL, label: '🧭 경험 배정 › 문항 의도 풀어쓰기(쿼리 재작성)', ctx: (job.company || '') + ' · ' + (job.role || '') });
    const list = Array.isArray(out.intents) ? out.intents : [];
    return questions.map((q, i) => {
      const it = list[i] || {};
      const intent = String(it.intent || '').trim();
      const kw = (Array.isArray(it.keywords) ? it.keywords : []).join(', ');
      return { intent: intent || String(q.question || q.title || ''), text: `${q.question || q.title}\n문항 의도: ${intent}\n키워드: ${kw}` };
    });
  }

  // ---------- ④ 배정 ----------
  // 점수가 높은 (문항, 경험) 쌍부터 채우되, 한 경험은 공고 안에서 cap 번까지만 주 경험으로 쓴다.
  function assign(matrix, nExp) {
    const nQ = matrix.length;
    const cap = nQ <= nExp ? 1 : Math.ceil(nQ / Math.max(1, nExp));
    const pairs = [];
    matrix.forEach((row, qi) => row.forEach((s, ei) => pairs.push([s, qi, ei])));
    pairs.sort((a, b) => b[0] - a[0]);
    const primary = new Array(nQ).fill(-1), used = new Array(nExp).fill(0);
    for (const [, qi, ei] of pairs) {
      if (primary[qi] !== -1 || used[ei] >= cap) continue;
      primary[qi] = ei; used[ei]++;
    }
    // 보조 경험: 주 경험과 점수 차이가 작을 때만(SECONDARY_GAP 이내) 붙인다.
    // 다른 문항의 주 경험이나 이미 다른 문항의 보조로 쓴 경험은 쓰지 않아, 보조 자리에서 몰아쓰기가 생기지 않게 한다.
    const SECONDARY_GAP = 0.04;
    const taken = new Set(primary);
    const secondary = new Array(nQ).fill(-1);
    const order2 = primary.map((ei, qi) => [qi, ei < 0 ? -1 : matrix[qi][ei]]).sort((a, b) => b[1] - a[1]);
    for (const [qi, pScore] of order2) {
      if (pScore < 0) continue;
      const cand = matrix[qi].map((s, ei) => [s, ei]).filter(([s, ei]) => !taken.has(ei) && s >= pScore - SECONDARY_GAP).sort((a, b) => b[0] - a[0])[0];
      if (cand) { secondary[qi] = cand[1]; taken.add(cand[1]); }
    }
    return { primary, secondary, cap };
  }

  // 공고 + 문항 → 배정 결과
  async function plan(job, questions, { jd } = {}) {
    const exps = (state.experiences || []).filter(e => e && (e.title || e.a));
    if (exps.length < 2) throw new Error('경험이 2개 이상 있어야 배정할 수 있어요.');
    if (!questions || !questions.length) throw new Error('문항이 없어요.');
    const ctx = (job.company || '') + ' · ' + (job.role || '');
    const jdText = jd || (typeof getJdDisplayText === 'function' ? getJdDisplayText(job).text : (job.jdRaw || ''));
    const intents = await rewrite(job, questions, jdText);
    const ev = await embed(exps.map(expDoc), 'doc', ctx);
    // 문항 의도와 경험의 유사도는 점수 차이가 작아(0.62~0.71) 변별이 약하므로, 공고(JD) 자체와의 유사도를 가중(JD_W)해 직무 관련 경험이 앞서게 한다
    const qv = await embed(intents.map(x => x.text).concat([String(jdText || '').slice(0, 2000)]), 'query', ctx);
    const jdVec = qv.vectors[qv.vectors.length - 1];
    const jdScore = ev.vectors.map(e => cos(jdVec, e));
    const matrix = qv.vectors.slice(0, intents.length).map(q => ev.vectors.map((e, ei) => cos(q, e) + JD_W * jdScore[ei]));
    const { primary, secondary, cap } = assign(matrix, exps.length);
    const pick = (ei, qi) => ei < 0 ? null : { id: String(exps[ei].id), title: exps[ei].title, score: Math.round(matrix[qi][ei] * 1000) / 1000 };
    const items = questions.map((q, qi) => ({
      intent: intents[qi].intent,
      primary: pick(primary[qi], qi),
      secondary: pick(secondary[qi], qi),
      alts: matrix[qi].map((s, ei) => [s, ei]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, ei]) => pick(ei, qi))
    }));
    return { at: new Date().toISOString(), model: ev.model, cap, items };
  }

  // 경험끼리 서로 비슷한 쌍(중복 후보) 상위 n개
  async function similarExps(n = 6) {
    const exps = (state.experiences || []).filter(e => e && (e.title || e.a));
    if (exps.length < 2) return [];
    const ev = await embed(exps.map(expDoc), 'doc', '경험 중복 점검');
    const pairs = [];
    for (let i = 0; i < exps.length; i++) for (let j = i + 1; j < exps.length; j++) pairs.push({ a: exps[i].title, b: exps[j].title, score: Math.round(cos(ev.vectors[i], ev.vectors[j]) * 1000) / 1000 });
    return pairs.sort((x, y) => y.score - x.score).slice(0, n);
  }

  // RUN 프롬프트에 넣을 [경험 배정] 블록과 실제로 보낼 경험 목록
  function promptParts(planRes) {
    const exps = state.experiences || [];
    const ids = [];
    planRes.items.forEach(it => [it.primary, it.secondary].forEach(p => { if (p && !ids.includes(p.id)) ids.push(p.id); }));
    const tag = {}; ids.forEach((id, i) => { tag[id] = 'E' + (i + 1); });
    const expList = ids.map(id => { const e = exps.find(x => String(x.id) === id) || {}; return { id: tag[id], title: e.title, s: e.s, a: e.a, r: e.r }; });
    return { tag, expList };
  }

  window.Match = { plan, similarExps, promptParts, embed, _assign: assign, _cos: cos };
})();
