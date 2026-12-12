// ===================== 🕸️ 지식그래프 RAG (공고·기업·역량·문항·내 경험) =====================
// 흐름: ① 추출 — 공고마다 Gemini 1회로 JD 원문(+JD 이미지, 멀티모달)·기업 동향(research)·문항에서
//          개체(회사·직무·역량·인재상·동향·처우·근무조건)와 관계를 JSON 으로 뽑는다. 경험 창고는 한 번에 1회.
//       ② 그래프 — 추출 결과를 코드로 합쳐 노드·간선을 만든다. 역량 이름을 정규화해 같은 역량은 한 노드로
//          모이므로, 여러 공고와 내 경험이 역량 노드를 통해 서로 이어진다.
//       ③ 검색 — 질문에서 시작 노드(seed)를 찾고(이름 일치 + 임베딩 유사도 + 화면에서 고른 노드)
//          2단계 이웃까지 넓혀 부분 그래프를 만든다.
//       ④ 답변 — 부분 그래프를 [N번호] 사실 목록으로 바꿔 Gemini 에 넣고, 답변이 인용한 노드를 그래프에 강조한다.
// 저장: 추출 결과·채팅·노드 위치는 이 브라우저(localStorage)에 두고, 로그인 상태면 Supabase kg_store 에도 올려 기기 간(PC↔휴대폰)에 공유한다.
(function () {
  const CACHE_KEY = 'jasoseo_kg_v1';
  const CHAT_KEY = 'jasoseo_kg_chat_v1';
  const VIS_SRC = 'https://unpkg.com/vis-network@9.1.9/standalone/umd/vis-network.min.js';
  const JD_MAX = 24000;   // 수집 원문은 본문 뒤에 [상세 요강]이 붙어 길다 — 앞부분만 자르면 담당업무·자격요건이 빠진다
  const MAX_CTX_NODES = 70;    // 답변 프롬프트에 넣는 노드 수 상한
  const EMB_TOP = 8;           // 임베딩으로 고르는 시작 노드 수
  const EMB_MIN = 0.45;        // 이 유사도 미만은 시작 노드로 쓰지 않는다
  const CONCURRENCY = 2;

  // 우주(밤하늘) 테마: 모든 노드를 빛나는 점으로 그리고, 종류는 색과 크기로 구분한다
  const GROUPS = {
    job:     { label: '공고',       color: '#818cf8', size: 28 },
    company: { label: '회사',       color: '#f8fafc', size: 24 },
    role:    { label: '직무',       color: '#22d3ee', size: 16 },
    comp:    { label: '역량·기술',  color: '#fbbf24', size: 0 },
    talent:  { label: '인재상',     color: '#f472b6', size: 14 },
    trend:   { label: '기업 동향',  color: '#94a3b8', size: 12 },
    pay:     { label: '처우',       color: '#4ade80', size: 12 },
    cond:    { label: '근무조건',   color: '#7c8aa5', size: 10 },
    question:{ label: '자소서 문항', color: '#c4b5fd', size: 15 },
    exp:     { label: '내 경험',    color: '#34d399', size: 21 },
  };

  let network = null, visData = null;
  let graph = { nodes: new Map(), edges: [] };
  let selectedNodeId = null;
  let highlighted = new Set();
  let busy = false;
  const checked = new Set();   // 추출 대상으로 체크한 공고 id
  let hiddenGroups = new Set();
  let asking = null;           // 답변을 기다리는 대화(그 대화를 보고 있을 때만 '답변 중' 표시)
  let focusJob = '';           // '' 이면 전체

  // ---------- 공용 ----------
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[\s·.,\/\\()\[\]{}'"`~!@#$%^&*+=|:;<>?_-]+/g, ''); }
  function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + '_' + s.length; }
  function $(id) { return document.getElementById(id); }
  function hasKey() { return !!(state.apiKey && state.apiKey.trim().length > 10); }
  function liveJobs() { return (state.jobs || []).filter(j => !isTrashed(j)); }
  // 공고 메뉴의 필터와 같은 조건(검색·상태·기업규모·관심·정렬)으로 목록을 거른다
  function filteredJobs() {
    const kw = ($('kg-search')?.value || '').trim().toLowerCase();
    const st = $('kg-status')?.value || 'ALL';
    const sc = [...document.querySelectorAll('#kg-scale input:checked')].map(i => i.value);
    const fav = !!$('kg-fav')?.checked;
    const mode = $('kg-sort')?.value || 'deadline';
    const list = liveJobs().filter(j =>
      (!fav || (typeof isFav === 'function' && isFav(j))) &&
      (st === 'ALL' || j.status === st) &&
      (!sc.length || sc.includes((typeof companyScale === 'function' && companyScale(j)) || '미상')) &&
      (!kw || ((j.company || '') + ' ' + (j.role || '')).toLowerCase().includes(kw)));
    if (mode === 'default') return list;
    const today = new Date().toISOString().slice(0, 10);
    const ts = (j) => { const t = Date.parse(j.createdAt || ''); return isNaN(t) ? 0 : t; };
    return [...list].sort((a, b) => {
      if (mode === 'recent') return ts(b) - ts(a);
      const rank = (j) => !j.deadline ? 2 : (j.deadline >= today ? 0 : 1);
      const ra = rank(a), rb = rank(b);
      if (ra !== rb) return ra - rb;
      if (ra === 0) return a.deadline.localeCompare(b.deadline);
      if (ra === 1) return b.deadline.localeCompare(a.deadline);
      return ts(b) - ts(a);
    });
  }
  function updateFilterLabel() {
    const bits = [];
    const st = $('kg-status')?.value; if (st && st !== 'ALL') bits.push(st);
    const sc = [...document.querySelectorAll('#kg-scale input:checked')].map(i => i.value === '중견기업' ? '중견' : i.value === '중소기업' ? '중소' : i.value);
    if (sc.length) bits.push(sc.join('·'));
    if ($('kg-fav')?.checked) bits.push('♥관심');
    $('kg-filter-label').textContent = bits.length ? '⚙️ 적용 중: ' + bits.join(' · ') : '⚙️ 필터·정렬';
    $('kg-filter-toggle').classList.toggle('border-indigo-300', bits.length > 0);
    $('kg-filter-arrow').textContent = $('kg-filter-panel').classList.contains('hidden') ? '▾' : '▴';
  }

  function loadCache() {
    try { const c = JSON.parse(localStorage.getItem(CACHE_KEY)); if (c && c.jobs) return c; } catch (e) {}
    return { jobs: {}, exps: null };
  }
  let cache = loadCache();
  function saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); }
    catch (e) { showToast('저장 공간이 부족해 그래프를 이 브라우저에 저장하지 못했어요.', 'error'); }
  }
  // 대화는 공고별로 따로 보관한다. 키 '' 는 [전체 공고] 대화 (예전의 단일 대화는 여기로 옮긴다)
  function loadChats() {
    try {
      const v = JSON.parse(localStorage.getItem(CHAT_KEY));
      if (Array.isArray(v)) return { '': v };
      if (v && typeof v === 'object') return v;
    } catch (e) {}
    return {};
  }
  let chats = loadChats();
  let chat = chats[''] = chats[''] || [];     // 지금 화면에 보이는 대화 (focusJob 에 따라 바뀐다)
  function useChat(key) { chat = chats[key] = chats[key] || []; }
  function saveChat() {
    try {
      const out = {};
      Object.keys(chats).forEach(k => { if (chats[k] && chats[k].length) out[k] = chats[k].slice(-40); });
      localStorage.setItem(CHAT_KEY, JSON.stringify(out));
    } catch (e) {}
  }
  function setFocus(v) { focusJob = v || ''; useChat(focusJob); highlighted = new Set(); }

  // 공고 입력이 바뀌면(JD 수정·RUN 재실행·문항 변경) 다시 추출해야 하므로 입력 지문을 남긴다
  function jobFingerprint(j) {
    const qs = (j.questions || []).map(q => q.question || q.title).join('\n');
    return hash([j.company, j.role, j.deadline, j.jdRaw || '', JSON.stringify(j.research || {}), qs, (j.jdImageData || '').length].join('|'));
  }
  // 경험의 역량 이름은 공고들의 역량 이름에 맞춰 붙이므로, 경험이 바뀌거나 공고(역량)가 늘어나면 다시 뽑아야 한다
  function expFingerprint() {
    const names = [...new Set(Object.values(cache.jobs).flatMap(c => (c.data?.competencies || []).map(x => norm(x && x.name))))].sort().join(',');
    return hash(JSON.stringify((state.experiences || []).map(e => [e.id, e.title, e.s, e.a, e.r])) + '|' + names);
  }
  function hasExpItems() { return (state.experiences || []).some(e => e && (e.title || e.a)); }
  function expStale() { return !cache.exps || cache.exps.fp !== expFingerprint(); }
  function jobStatus(j) {
    const c = cache.jobs[j.id];
    if (!c) return 'none';
    return c.fp === jobFingerprint(j) ? 'ok' : 'stale';
  }

  // ---------- ① 추출 ----------
  function knownCompetencies() {
    const names = new Map();
    Object.values(cache.jobs).forEach(c => (c.data.competencies || []).forEach(x => { if (x && x.name) names.set(norm(x.name), x.name); }));
    return [...names.values()].slice(0, 150);
  }

  // RUN 때 Claude 프롬프트에 넣는 것과 같은 정리된 공고 원문(메뉴 같은 잡음 제거)
  function jdTextFor(j) {
    try { if (typeof getJdDisplayText === 'function') return String(getJdDisplayText(j).text || ''); } catch (e) {}
    return String(j.jdRaw || '');
  }
  function extractCounts(c) {
    const d = (c && c.data) || {};
    return { comp: (d.competencies || []).length, talent: (d.talent || []).length, trend: (d.trends || []).length, duty: (d.duties || []).length };
  }
  async function extractJob(j) {
    const r = j.research || {};
    const qs = (j.questions || []).map((q, i) => ({ idx: i, question: q.question || q.title || '' })).filter(q => q.question);
    const known = knownCompetencies();
    const prompt = `당신은 채용공고를 지식그래프로 정리하는 분석가입니다. 아래 자료에서 개체와 관계를 추출하세요.
${j.jdImageData ? '공고가 이미지로도 첨부되어 있습니다. 이미지 안의 글자·표도 읽어서 함께 반영하세요.\n' : ''}
[기업명 / 직무 / 마감] ${j.company || ''} / ${j.role || ''} / ${j.deadline || ''}
[채용공고 원문]
${jdTextFor(j).slice(0, JD_MAX) || '(원문 없음 — 첨부 이미지 참고)'}

[기업 리서치(웹검색 결과 요약)]
${JSON.stringify({ news: r.news, strategy: r.strategy, talent: r.talent, compensation: r.compensation })}

[자기소개서 문항]
${qs.length ? qs.map(q => `${q.idx}. ${q.question}`).join('\n') : '(없음)'}

규칙:
- competencies: 직무에 필요한 역량·기술·도구·지식·자격증. name 은 2~15자의 짧은 일반 명사로 정규화하세요(예: "SQL", "데이터 분석", "커뮤니케이션", "Figma").
  같은 뜻이면 다음 기존 이름을 그대로 쓰세요: ${known.length ? known.join(', ') : '(아직 없음)'}
  level 은 "필수"(자격요건), "우대"(우대사항), "업무"(담당업무에서 드러남) 중 하나. evidence 는 원문 근거 40자 이내.
- duties: 핵심 담당업무 최대 6개(각 40자 이내).
- talent: 인재상·핵심가치 키워드(각 2~10자) 최대 6개.
- trends: 리서치의 news/strategy 를 최대 6개 사건으로. title 은 20자 이내, summary 는 80자 이내.
- pay: 리서치 처우 중 확인된 값만. 모르면 빈 문자열.
- conditions: 근무지·고용형태·경력·학력 중 원문에서 확인된 것만.
- questions: 문항 번호(idx)마다 그 문항이 평가하려는 역량 이름 1~3개(competencies 의 name 과 같은 이름을 쓰세요).
- 자료에 없는 내용은 만들지 마세요.

JSON 만 출력:
{"company":{"name":"","industry":""},"role":{"name":"","category":""},
 "competencies":[{"name":"","type":"skill|tool|knowledge|soft|certificate","level":"필수|우대|업무","evidence":""}],
 "duties":[""],"talent":[{"name":"","evidence":""}],
 "trends":[{"title":"","summary":"","kind":"news|strategy"}],
 "pay":{"entrySalary":"","avgSalary":"","bonus":"","benefits":""},
 "conditions":{"location":"","employment":"","career":"","education":""},
 "questions":[{"idx":0,"competencies":[""]}]}`;
    let files = null;
    const m = (j.jdImageData || '').match(/^data:(.*?);base64,(.*)$/);
    if (m) files = [{ mime: m[1], data: m[2] }];
    const data = await geminiCall(prompt, { json: true, files, label: '🕸️ 지식그래프 › 공고 개체·관계 추출' + (files ? ' (JD 이미지 포함)' : ''), ctx: (j.company || '') + ' · ' + (j.role || '') });
    cache.jobs[j.id] = { fp: jobFingerprint(j), at: new Date().toISOString(), data };
    const k = extractCounts(cache.jobs[j.id]);
    if (!k.comp) {
      const why = [];
      if (jdTextFor(j).length < 300) why.push(`공고 원문이 짧아요(${jdTextFor(j).length}자)`);
      if (!j.jdImageData) why.push('JD 이미지가 없어요');
      showToast(`${j.company}: 역량을 한 개도 못 뽑았어요.${why.length ? ' ' + why.join(' · ') + '.' : ''} 공고 원문을 확인한 뒤 다시 추출해 보세요.`, 'error');
    }
  }

  async function extractExperiences() {
    const exps = (state.experiences || []).filter(e => e && (e.title || e.a));
    if (!exps.length) { cache.exps = { fp: expFingerprint(), data: { items: [] } }; return; }
    const known = knownCompetencies();
    const data = await geminiCall(`아래는 지원자의 경험(STAR) 목록입니다. 경험마다 그 경험이 보여 주는 역량·기술을 2~6개 뽑으세요.
name 은 2~15자의 짧은 일반 명사로 정규화하고, 같은 뜻이면 다음 채용공고 역량 이름을 그대로 쓰세요: ${known.length ? known.join(', ') : '(없음)'}
evidence 는 경험에서 그 역량이 드러난 부분을 40자 이내로. 경험에 없는 역량은 만들지 마세요.
위 채용공고 역량 목록에 뜻이 맞는 것이 있으면 반드시 그 이름 그대로 쓰고, 목록에 정말 없을 때만 새 이름을 쓰세요.

${JSON.stringify(exps.map(e => ({ id: String(e.id), title: e.title, s: e.s, a: e.a, r: e.r })))}

JSON 만 출력: {"items":[{"id":"경험 id 그대로","summary":"경험 한 줄 요약(50자 이내)","competencies":[{"name":"","evidence":""}]}]}`,
      { json: true, label: '🕸️ 지식그래프 › 경험 창고 역량 추출', ctx: `경험 ${exps.length}개` });
    // AI 가 돌려준 id 가 달라도 경험과 짝지을 수 있게: id → 제목 → 순서 순으로 찾아 id 를 바로잡아 저장한다
    const items = Array.isArray(data.items) ? data.items : [];
    const used = new Set();
    items.forEach((it, i) => {
      let e = exps.find(x => String(x.id) === String(it.id) && !used.has(String(x.id)));
      if (!e && it.title) e = exps.find(x => norm(x.title) === norm(it.title) && !used.has(String(x.id)));
      if (!e && items.length === exps.length && !used.has(String(exps[i].id))) e = exps[i];
      if (e) { it.id = String(e.id); used.add(String(e.id)); } else it.id = '';
    });
    cache.exps = { fp: expFingerprint(), at: new Date().toISOString(), data: { items: items.filter(it => it.id) }, total: exps.length };
  }
  // 경험 창고가 공고 역량과 얼마나 이어졌는지 (화면 표시용)
  function expStat() {
    const items = cache.exps?.data?.items;
    if (!items) return '';
    const total = cache.exps.total ?? items.length;
    const head = `경험 ${total}개 중 ${items.length}개 분석`;
    const hasExp = (cid) => neighbors(cid).some(x => x.id.startsWith('exp:'));
    if (focusJob && graph.nodes.has('job:' + focusJob)) {
      // 고른 공고 기준: 이 공고가 요구하는 역량 중 내 경험과 이어진 것
      const comps = neighbors('job:' + focusJob).filter(x => x.id.startsWith('comp:'));
      const linked = comps.filter(x => hasExp(x.id)).length;
      return `${head} · 이 공고의 역량 ${comps.length}개 중 내 경험과 연결 ${linked}개`;
    }
    const jobComps = [...graph.nodes.values()].filter(n => n.group === 'comp' && neighbors(n.id).some(x => x.id.startsWith('job:')));
    const linked = jobComps.filter(n => hasExp(n.id)).length;
    return `${head} · 공고 역량 ${jobComps.length}개 중 내 경험과 연결 ${linked}개`;
  }

  // ---------- ② 그래프 만들기 (추출 결과 → 노드·간선, API 호출 없음) ----------
  function buildGraph() {
    const nodes = new Map();
    const edges = [];
    const edgeSeen = new Set();
    function node(id, group, label, extra = {}) {
      let n = nodes.get(id);
      if (!n) { n = { id, group, label: String(label || '').slice(0, 60), desc: [], jobs: new Set(), ...extra }; nodes.set(id, n); }
      return n;
    }
    function addDesc(n, text) { const t = String(text || '').trim(); if (t && !n.desc.includes(t) && n.desc.length < 6) n.desc.push(t); }
    function edge(from, to, label, extra = {}) {
      const k = from + '>' + to + '>' + label;
      if (from === to || edgeSeen.has(k)) return;
      edgeSeen.add(k);
      edges.push({ from, to, label, ...extra });
    }

    for (const j of liveJobs()) {
      const c = cache.jobs[j.id];
      if (!c) continue;
      const d = c.data || {};
      const jobId = 'job:' + j.id;
      const jn = node(jobId, 'job', `${j.company || d.company?.name || ''}\n${j.role || d.role?.name || ''}`, { jobRef: j.id });
      jn.jobs.add(j.id);
      addDesc(jn, `상태: ${j.status || ''}${j.deadline ? ' · 마감 ' + j.deadline : ''}`);
      (d.duties || []).forEach(t => addDesc(jn, '담당업무: ' + t));

      const coName = j.company || d.company?.name;
      const coId = 'company:' + norm(coName);
      if (coName) {
        const co = node(coId, 'company', coName);
        co.jobs.add(j.id);
        if (d.company?.industry) addDesc(co, '업종: ' + d.company.industry);
        edge(jobId, coId, '회사');
      }
      const roleName = d.role?.category || d.role?.name || j.role;
      if (roleName) {
        const rid = 'role:' + norm(roleName);
        node(rid, 'role', roleName).jobs.add(j.id);
        edge(jobId, rid, '직무');
      }
      for (const x of (d.competencies || [])) {
        if (!x || !x.name) continue;
        const cid = 'comp:' + norm(x.name);
        const cn = node(cid, 'comp', x.name, { types: new Set() });
        cn.jobs.add(j.id);
        if (x.type) cn.types.add(x.type);
        const lv = ['필수', '우대', '업무'].includes(x.level) ? x.level : '업무';
        edge(jobId, cid, lv, { evidence: x.evidence || '' });
      }
      for (const t of (d.talent || [])) {
        if (!t || !t.name) continue;
        const tid = 'talent:' + norm(t.name);
        const tn = node(tid, 'talent', t.name);
        tn.jobs.add(j.id);
        if (t.evidence) addDesc(tn, `${coName}: ${t.evidence}`);
        edge(coName ? coId : jobId, tid, '인재상');
      }
      (d.trends || []).forEach((t, i) => {
        if (!t || !t.title) return;
        const tid = `trend:${j.id}:${i}`;
        const tn = node(tid, 'trend', t.title);
        tn.jobs.add(j.id);
        addDesc(tn, t.summary);
        edge(coName ? coId : jobId, tid, t.kind === 'strategy' ? '전략' : '동향');
      });
      const pay = d.pay || {};
      const payTxt = [['초봉', pay.entrySalary], ['평균연봉', pay.avgSalary], ['성과급', pay.bonus], ['복지', pay.benefits]]
        .filter(([, v]) => v && !/확인\s*불가/.test(v)).map(([k, v]) => `${k}: ${v}`);
      if (payTxt.length) {
        const pid = 'pay:' + (coName ? norm(coName) : j.id);
        const pn = node(pid, 'pay', `${coName || ''} 처우`);
        pn.jobs.add(j.id);
        payTxt.forEach(t => addDesc(pn, t));
        edge(coName ? coId : jobId, pid, '처우');
      }
      const cond = d.conditions || {};
      [['location', '근무지'], ['employment', '고용형태'], ['career', '경력'], ['education', '학력']].forEach(([k, lab]) => {
        const v = String(cond[k] || '').trim();
        if (!v || v.length > 30) return;
        const id = 'cond:' + k + ':' + norm(v);
        node(id, 'cond', v, { kind: lab }).jobs.add(j.id);
        edge(jobId, id, lab);
      });
      // 문항: 저장된 문항(id 있음)을 기준으로, 추출 결과의 idx 로 평가 역량을 붙인다
      const qComp = new Map((d.questions || []).map(q => [Number(q.idx), q.competencies || []]));
      (j.questions || []).forEach((q, i) => {
        const text = q.question || q.title;
        if (!text) return;
        const qid = 'question:' + (q.id || j.id + ':' + i);
        const qn = node(qid, 'question', `Q${i + 1}. ${String(q.title || text).replace(/^\d+[.)]\s*/, '').slice(0, 24)}`, { jobRef: j.id });
        qn.jobs.add(j.id);
        addDesc(qn, text + (q.limit ? ` (${q.limit}자)` : ''));
        edge(jobId, qid, '문항');
        (qComp.get(i) || []).forEach(name => {
          if (!name) return;
          const cid = 'comp:' + norm(name);
          node(cid, 'comp', name, { types: new Set() }).jobs.add(j.id);
          edge(qid, cid, '평가');
        });
      });
    }

    // 내 경험: 경험 → 역량. 공고에 없는 역량도 노드로 남겨 "내 강점이지만 공고가 안 찾는 것"이 보이게 한다
    const exps = state.experiences || [];
    for (const it of (cache.exps?.data?.items || [])) {
      const e = exps.find(x => String(x.id) === String(it.id));
      if (!e) continue;
      const eid = 'exp:' + e.id;
      const en = node(eid, 'exp', e.title || it.summary || '경험', { expRef: e.id });
      addDesc(en, it.summary);
      if (e.r) addDesc(en, '결과: ' + String(e.r).slice(0, 160));
      for (const x of (it.competencies || [])) {
        if (!x || !x.name) continue;
        const cid = 'comp:' + norm(x.name);
        node(cid, 'comp', x.name, { types: new Set() });
        edge(eid, cid, '보유', { evidence: x.evidence || '' });
      }
    }

    // 역량 노드 설명: 몇 개 공고가 요구하는지, 근거 문구
    for (const e of edges) {
      const to = nodes.get(e.to);
      if (to && to.group === 'comp' && e.evidence) {
        const t = `${nodes.get(e.from)?.label.replace('\n', ' ')}: ${e.evidence}`;
        addDesc(to, t);
        (to.descJob = to.descJob || {})[t] = nodes.get(e.from)?.jobRef || '';   // 어느 공고에서 나온 근거인지
      }
    }
    graph = { nodes, edges };
    return graph;
  }

  function neighbors(id) {
    const out = [];
    for (const e of graph.edges) {
      if (e.from === id) out.push({ id: e.to, e });
      else if (e.to === id) out.push({ id: e.from, e });
    }
    return out;
  }
  function compStats() {
    // 역량별: 요구하는 공고 수, 보유 경험 수
    const rows = [];
    for (const n of graph.nodes.values()) {
      if (n.group !== 'comp') continue;
      let jobs = 0, must = 0, exps = 0;
      for (const { id, e } of neighbors(n.id)) {
        if (id.startsWith('job:')) { jobs++; if (e.label === '필수') must++; }
        if (id.startsWith('exp:')) exps++;
      }
      rows.push({ id: n.id, label: n.label, jobs, must, exps });
    }
    return rows.sort((a, b) => b.jobs - a.jobs || b.must - a.must || b.exps - a.exps);
  }

  // ---------- ③ 검색 (질문 → 부분 그래프) ----------
  function nodeDoc(n) { return `${GROUPS[n.group].label}: ${n.label.replace('\n', ' ')} | ${n.desc.slice(0, 3).join(' / ')}`; }

  async function findSeeds(question) {
    const seeds = new Map(); // id → 점수
    const q = norm(question);
    for (const n of graph.nodes.values()) {
      const parts = n.group === 'job' ? n.label.split('\n') : [n.label];
      for (const p of parts) {
        const k = norm(p);
        if (k.length >= 2 && q.includes(k)) seeds.set(n.id, Math.max(seeds.get(n.id) || 0, 1));
      }
    }
    if (selectedNodeId && graph.nodes.has(selectedNodeId)) seeds.set(selectedNodeId, 1);
    let embNote = '';
    if (window.Match && typeof Match.embed === 'function' && graph.nodes.size) {
      try {
        const list = [...graph.nodes.values()].filter(n => n.group !== 'cond');
        const docs = await Match.embed(list.map(nodeDoc), 'doc', `노드 ${list.length}개`, '🕸️ 지식그래프 › 노드 임베딩 (토큰 추정)');
        const qv = (await Match.embed([question], 'query', question.slice(0, 40), '🕸️ 지식그래프 › 질문 임베딩 (토큰 추정)')).vectors[0];
        const scored = list.map((n, i) => ({ id: n.id, s: Match._cos(qv, docs.vectors[i]) })).sort((a, b) => b.s - a.s);
        scored.slice(0, EMB_TOP).filter(x => x.s >= EMB_MIN).forEach(x => { if (!seeds.has(x.id)) seeds.set(x.id, x.s); });
      } catch (e) { embNote = '임베딩 검색을 건너뛰었어요: ' + e.message; }
    }
    return { seeds, embNote };
  }

  function expand(seeds) {
    // 시작 노드에서 2단계까지 넓히되, 가까운 노드·점수 높은 노드부터 상한까지 담는다
    const dist = new Map();
    let frontier = [...seeds.keys()].sort((a, b) => seeds.get(b) - seeds.get(a));
    frontier.forEach(id => dist.set(id, 0));
    for (let hop = 1; hop <= 2 && dist.size < MAX_CTX_NODES; hop++) {
      const next = [];
      for (const id of frontier) {
        // 2단계에서는 역량 노드를 거쳐 가는 길만 따라간다 (공고 → 역량 → 내 경험·다른 공고)
        if (hop === 2 && !id.startsWith('comp:') && !id.startsWith('question:')) continue;
        for (const { id: nb } of neighbors(id)) {
          if (dist.has(nb)) continue;
          if (hop === 2 && nb.startsWith('trend:')) continue;
          dist.set(nb, hop);
          next.push(nb);
          if (dist.size >= MAX_CTX_NODES) break;
        }
        if (dist.size >= MAX_CTX_NODES) break;
      }
      frontier = next;
    }
    return dist;
  }

  function buildContext(ids, scopeJob) {
    const list = [...ids].map(id => graph.nodes.get(id)).filter(Boolean);
    const num = new Map(list.map((n, i) => [n.id, i + 1]));
    const descOf = (n) => scopeJob && n.descJob ? n.desc.filter(t => !n.descJob[t] || n.descJob[t] === scopeJob) : n.desc;
    const lines = list.map(n => { const d = descOf(n); return `[N${num.get(n.id)}] (${GROUPS[n.group].label}) ${n.label.replace('\n', ' / ')}${d.length ? ' — ' + d.join(' / ') : ''}`; });
    const rel = graph.edges.filter(e => num.has(e.from) && num.has(e.to))
      .map(e => `N${num.get(e.from)} -[${e.label}]-> N${num.get(e.to)}${e.evidence ? ` (근거: ${e.evidence})` : ''}`);
    return { list, num, text: `노드:\n${lines.join('\n')}\n\n관계:\n${rel.join('\n') || '(없음)'}` };
  }

  function globalSummary() {
    const jobs = [...graph.nodes.values()].filter(n => n.group === 'job').map(n => n.label.replace('\n', ' / '));
    const top = compStats().slice(0, 20).map(r => `${r.label}(공고 ${r.jobs}·필수 ${r.must}·내 경험 ${r.exps})`);
    const myOnly = compStats().filter(r => r.jobs === 0 && r.exps > 0).slice(0, 10).map(r => r.label);
    const gaps = compStats().filter(r => r.jobs >= 1 && r.exps === 0).slice(0, 12).map(r => `${r.label}(공고 ${r.jobs})`);
    return `[그래프 전체 요약]
공고 ${jobs.length}건: ${jobs.join(', ')}
많이 요구되는 역량: ${top.join(', ')}
공고는 요구하지만 내 경험과 연결되지 않은 역량: ${gaps.join(', ') || '(없음)'}
내 경험에만 있는 역량: ${myOnly.join(', ') || '(없음)'}`;
  }

  // ---------- ④ 답변 ----------
  async function ask(question) {
    if (!graph.nodes.size) throw new Error('그래프가 비어 있어요. 왼쪽에서 공고를 골라 [그래프 추출]을 먼저 눌러 주세요.');
    const found = await findSeeds(question);
    const embNote = found.embNote;
    let seeds = found.seeds;
    let allowed = null;
    if (focusJob && graph.nodes.has('job:' + focusJob)) {
      // 공고를 골라 둔 대화: 그 공고와 이어진 부분 그래프 안에서만 근거를 찾는다
      // 다른 공고·그 문항·동향 등은 빼고, 역량(공통)과 내 경험만 이 공고 밖에서 가져온다
      allowed = new Set([...expand(new Map([['job:' + focusJob, 1]])).keys()].filter(id => {
        const n = graph.nodes.get(id);
        return n && (n.group === 'comp' || n.group === 'exp' || n.jobs.has(focusJob));
      }));
      seeds = new Map([...seeds].filter(([id]) => allowed.has(id)));
      if (!seeds.has('job:' + focusJob)) seeds.set('job:' + focusJob, 1);
    }
    let dist = expand(seeds);
    if (allowed) dist = new Map([...dist].filter(([id]) => allowed.has(id)));
    const ctx = buildContext(dist.keys(), allowed ? focusJob : '');
    const history = chat.slice(-6).map(m => `${m.role === 'user' ? '사용자' : 'AI'}: ${m.text}`).join('\n');
    const prompt = `당신은 지원자의 취업 준비를 돕는 채용 분석가입니다. 아래 "지식그래프"만 근거로 질문에 답하세요.
- 근거로 쓴 노드는 문장 끝에 [N3]처럼 번호를 붙이세요. 그래프에 없는 내용은 추측하지 말고 "그래프에 없음"이라고 말하세요.
- 공고 간 비교, 공통 역량, 내 경험과 공고 요구 역량의 연결·부족한 부분을 짚어 주면 좋습니다.
- 한국어로, 핵심부터 간결하게. 필요하면 목록을 쓰세요.
- 답변 맨 끝에 새 줄로 ###NEXT### 를 쓰고, 그 뒤에 이어서 물어볼 만한 질문 3개를 JSON 배열로만 쓰세요(각 40자 이내, 이 그래프로 답할 수 있는 질문, 방금 한 질문과 겹치지 않게). 예: ###NEXT### ["질문1","질문2","질문3"]

${focusJob && graph.nodes.has('job:' + focusJob) ? '[대상 공고] ' + graph.nodes.get('job:' + focusJob).label.replace('\n', ' / ') + ' — 이 공고에 대한 질문입니다. 다른 공고 이야기는 비교를 요청받았을 때만 하세요.' : globalSummary()}

[질문과 관련된 부분 그래프]
${seeds.size ? ctx.text : '(질문과 직접 이어지는 노드를 찾지 못했어요. 위 전체 요약을 근거로 답하세요.)'}

${history ? '[이전 대화]\n' + history + '\n' : ''}
[질문] ${question}`;
    const answer = await geminiCall(prompt, { json: false, label: '🕸️ 지식그래프 › 채팅 답변', ctx: question.slice(0, 40) });
    // 답변 끝의 ###NEXT### 뒤 JSON 은 화면 문구에서 떼어 내 '다음 질문 추천'으로 쓴다
    let follow = [];
    const ni = answer.indexOf('###NEXT###');
    let shown = answer;
    if (ni >= 0) {
      shown = answer.slice(0, ni).trim();
      try {
        const arr = JSON.parse(answer.slice(ni + 10).replace(/```json|```/g, '').trim());
        if (Array.isArray(arr)) follow = arr.map(x => String(x || '').trim()).filter(Boolean).slice(0, 3);
      } catch (e) {}
    }
    const cited = [...new Set([...shown.matchAll(/N(\d+)/g)].map(m => Number(m[1])))]
      .map(k => ctx.list[k - 1]?.id).filter(Boolean);
    return { answer: shown, follow, cited, seeds: [...seeds.keys()], ctxIds: [...dist.keys()], embNote };
  }

  // ---------- 화면 ----------
  function loadVis() {
    if (window.vis && window.vis.Network) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = VIS_SRC;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('그래프 라이브러리(vis-network)를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'));
      document.head.appendChild(s);
    });
  }

  function renderJobList() {
    const box = $('kg-job-list');
    if (!box) return;
    const all = liveJobs();
    const jobs = filteredJobs();
    updateFilterLabel();
    if ($('kg-count')) $('kg-count').textContent = `${jobs.length}건` + (jobs.length !== all.length ? ` / 전체 ${all.length}건` : '');
    if (!all.length) { box.innerHTML = '<p class="text-xs text-slate-400">공고가 없어요.</p>'; return; }
    const badge = { ok: '<span class="text-emerald-600">● 추출됨</span>', stale: '<span class="text-amber-600">● 바뀜</span>', none: '<span class="text-slate-400">○ 미추출</span>' };
    if (!jobs.length) box.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">조건에 맞는 공고가 없어요.</p>';
    else box.innerHTML = jobs.map(j => {
      const st = jobStatus(j);
      return `<label class="flex items-start gap-2 p-2 rounded-lg hover:bg-slate-50 cursor-pointer">
        <input type="checkbox" class="mt-0.5" ${checked.has(j.id) ? 'checked' : ''} onchange="KG._toggle('${esc(j.id)}', this.checked)">
        <span class="min-w-0 flex-1">
          <span class="block text-xs font-bold text-slate-800 truncate">${esc(j.company)}</span>
          <span class="block text-[11px] text-slate-500 truncate">${esc(j.role || '')}${j.jdImageData ? ' · 🖼️' : ''}</span>
          <span class="block text-[10px] font-semibold">${badge[st]}${(() => { const c = cache.jobs[j.id]; if (!c) return ''; const k = extractCounts(c); return k.comp ? ` <span class="text-slate-400 font-medium">· 역량 ${k.comp} · 인재상 ${k.talent} · 동향 ${k.trend}</span>` : ' <span class="text-rose-600">· ⚠ 역량 0 (원문 확인)</span>'; })()}</span>
        </span></label>`;
    }).join('');
    // 체크한 공고는 이미 추출됐어도 모두 대상(이미 추출된 공고는 지우고 다시 추출). 보이는 공고 기준
    const sel0 = jobs.filter(j => checked.has(j.id));
    const n = sel0.length;
    const redoN = sel0.filter(j => jobStatus(j) === 'ok').length;
    // 새 공고를 뽑으면 역량 이름이 늘어나므로 경험 연결도 다시 맞춘다. 공고를 뽑지 않을 때는 경험이 바뀐 경우만.
    const expNeed = hasExpItems() && (n > 0 || (Object.keys(cache.jobs).length > 0 && expStale())) ? 1 : 0;
    const btn = $('kg-btn-extract');
    btn.textContent = n + expNeed ? `🕸️ 그래프 추출 (Gemini ${n + expNeed}회)` : '🕸️ 그래프 추출 (변경 없음)';
    btn.title = n + expNeed ? `공고 ${n}회 + 경험 창고 역량 추출 ${expNeed}회` : '';
    const pr = $('kg-plan'); if (pr) pr.textContent = n + expNeed ? `공고 ${n}회${redoN ? `(다시 추출 ${redoN})` : ''} + 경험 창고 ${expNeed}회` : '';
    btn.disabled = busy;
    const mb = $('kg-mbar-extract'); if (mb) { mb.textContent = n ? `🕸️ ${n}개 추출` : '🕸️ 추출'; mb.disabled = busy; }
    const mp = $('kg-mbar-pick'); if (mp) mp.textContent = n ? `📋 공고 선택 (${n})` : '📋 공고 선택';
    const sel = $('kg-focus');
    const cur = sel.value;
    sel.innerHTML = '<option value="">전체 공고</option>' + all.filter(j => cache.jobs[j.id]).map(j => `<option value="${esc(j.id)}">${esc(j.company)} · ${esc(j.role || '')}</option>`).join('');
    sel.value = [...sel.options].some(o => o.value === cur) ? cur : '';
  }

  function renderLegend() {
    const box = $('kg-legend');
    if (!box) return;
    box.innerHTML = Object.entries(GROUPS).map(([g, v]) => `<label class="flex items-center gap-1.5 text-[11px] cursor-pointer">
      <input type="checkbox" ${hiddenGroups.has(g) ? '' : 'checked'} onchange="KG._group('${g}', this.checked)">
      <span class="inline-block w-2.5 h-2.5 rounded-full" style="background:${v.color}"></span>${v.label}</label>`).join('');
  }

  function visibleIds() {
    let ids = [...graph.nodes.keys()];
    if (focusJob) {
      // 고른 공고에서 2단계(역량을 거쳐 내 경험·다른 공고)까지
      const d = expand(new Map([['job:' + focusJob, 1]]));
      ids = [...d.keys()];
    }
    return ids.filter(id => !hiddenGroups.has(graph.nodes.get(id).group));
  }

  // 노드 위치는 한 번 잡아 두고(물리 효과 끔) 저장한다 → 튕기거나 흔들리지 않고, 다시 열어도 같은 모양
  const POS_KEY = 'jasoseo_kg_pos_v1';
  let pos = (() => { try { return JSON.parse(localStorage.getItem(POS_KEY)) || {}; } catch (e) { return {}; } })();
  function savePos() {
    if (!network) return;
    try { Object.assign(pos, network.getPositions()); localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch (e) {}
    rot.theta = 0; rot.lastTheta = 0; rot.base = null;   // 지금 모양을 새 기준으로 삼는다 (튀지 않게)
  }

  // ---------- 생동감: 배경 드래그로 회전(관성), 평소엔 아주 천천히 자동 회전 ----------
  // 노드 위치는 그대로 두고(저장되는 건 기준 위치), 보이는 위치만 중심 둘레로 돌린다.
  const rot = { theta: 0, vel: 0, drag: false, nodeDrag: false, hover: false, auto: true, base: null, cx: 0, cy: 0, raf: 0, lastTheta: 0, stars: 0 };
  const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (REDUCED) rot.auto = false;
  function captureBase() {
    if (!network) return false;
    const p = network.getPositions();
    const ids = Object.keys(p);
    if (!ids.length) return false;
    rot.base = p;
    rot.cx = ids.reduce((a, id) => a + p[id].x, 0) / ids.length;
    rot.cy = ids.reduce((a, id) => a + p[id].y, 0) / ids.length;
    return true;
  }
  function applyRot() {
    if (!network) return;
    if (!rot.base && !captureBase()) return;
    const c = Math.cos(rot.theta), s = Math.sin(rot.theta);
    const bodyNodes = network.body.nodes;
    for (const id in rot.base) {
      const n = bodyNodes[id]; if (!n) continue;
      const dx = rot.base[id].x - rot.cx, dy = rot.base[id].y - rot.cy;
      n.x = rot.cx + dx * c - dy * s; n.y = rot.cy + dx * s + dy * c;
    }
    network.redraw();
    rot.stars += rot.theta - rot.lastTheta;
    const st = $('kg-stars'); if (st) st.style.backgroundPosition = `${(rot.stars * 70).toFixed(1)}px ${(rot.stars * 25).toFixed(1)}px`;
    rot.lastTheta = rot.theta;
  }
  function spinLoop() {
    rot.raf = requestAnimationFrame(spinLoop);
    const el = $('kg-canvas');
    if (!network || !el || !el.offsetParent) return;          // 다른 탭이면 멈춤
    if (rot.drag || rot.nodeDrag) return;
    // 관성(드래그 후 서서히 멈춤) + 아주 느린 자동 회전 (노드에 마우스를 올리거나 노드를 골라 두면 멈춰서 누르기 쉽게)
    rot.theta += rot.vel;
    rot.vel *= 0.94; if (Math.abs(rot.vel) < 1e-5) rot.vel = 0;
    if (rot.auto && !rot.hover && !selectedNodeId && !rot.vel) rot.theta += 0.0007;
    if (rot.theta !== rot.lastTheta) applyRot();
  }
  function setupRotate(el) {
    let sx = 0, sy = 0, mode = '';
    el.addEventListener('pointerdown', (ev) => {
      if (!network || ev.button > 2) return;
      const r = el.getBoundingClientRect();
      const hit = network.getNodeAt({ x: ev.clientX - r.left, y: ev.clientY - r.top });
      if (hit !== undefined) return;                              // 노드를 잡으면 vis 가 노드 이동을 처리
      mode = (ev.shiftKey || ev.button === 2) ? 'pan' : 'rot';
      sx = ev.clientX; sy = ev.clientY; rot.drag = true; rot.vel = 0;
      el.style.cursor = mode === 'pan' ? 'move' : 'grabbing';
      const move = (e) => {
        const dx = e.clientX - sx, dy = e.clientY - sy; sx = e.clientX; sy = e.clientY;
        if (mode === 'rot') {
          // 잡은 지점이 커서를 따라가도록: 회전 중심 기준 각도의 변화량을 그대로 쓴다
          // (위쪽을 오른쪽으로 끌면 시계방향, 아래쪽을 오른쪽으로 끌면 반시계방향)
          const r2 = el.getBoundingClientRect();
          const c = network.canvasToDOM({ x: rot.cx, y: rot.cy });
          const px = e.clientX - r2.left - c.x, py = e.clientY - r2.top - c.y;
          const qx = px - dx, qy = py - dy;                      // 이번 이동 직전의 커서 위치
          let d;
          if (Math.hypot(px, py) < 24 || Math.hypot(qx, qy) < 24) d = dx * 0.006;   // 중심 근처는 각도가 불안정 → 가로 이동량으로
          else { d = Math.atan2(py, px) - Math.atan2(qy, qx); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; }
          rot.theta += d; rot.vel = d; applyRot();
        }
        else { const v = network.getViewPosition(), k = network.getScale(); network.moveTo({ position: { x: v.x - dx / k, y: v.y - dy / k }, animation: false }); }
      };
      const up = () => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
        rot.drag = false; el.style.cursor = '';
        if (mode === 'rot') rot.vel = Math.max(-0.05, Math.min(0.05, rot.vel));
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    if (!rot.raf) spinLoop();
  }
  function edgeStyle(e, i, ids) {
    const sel = selectedNodeId;
    const dim = highlighted.size && !(highlighted.has(e.from) && highlighted.has(e.to));
    const near = sel && (e.from === sel || e.to === sel);
    const hot = highlighted.size && !dim;
    const base = e.label === '필수' ? 'rgba(251,113,133,0.55)' : e.label === '보유' ? 'rgba(52,211,153,0.5)' : 'rgba(165,180,252,0.22)';
    return {
      id: 'e' + i, from: e.from, to: e.to, arrows: '',
      label: (near || hot) ? e.label : '',
      color: { color: dim ? 'rgba(148,163,184,0.06)' : (near || hot) ? 'rgba(226,232,240,0.85)' : base, highlight: 'rgba(255,255,255,0.9)', hover: 'rgba(255,255,255,0.7)' },
      dashes: e.label === '우대', width: (near || hot) ? 1.8 : (e.label === '필수' ? 1.3 : 0.8),
      smooth: { type: 'continuous', roundness: 0.35 },
      font: { size: 10, color: '#e2e8f0', strokeWidth: 3, strokeColor: '#05061a', align: 'middle' },
    };
  }
  function nodeStyle(id, degree) {
    const n = graph.nodes.get(id), g = GROUPS[n.group];
    const hl = highlighted.size === 0 || highlighted.has(id);
    const hot = highlighted.has(id) || id === selectedNodeId;
    const size = n.group === 'comp' ? 12 + Math.min(20, (degree.get(id) || 0) * 3.5) : g.size;
    return {
      id, label: n.label, group: n.group, shape: 'dot', size: hot ? size + 4 : size,
      color: { background: g.color, border: hot ? '#ffffff' : g.color, highlight: { background: g.color, border: '#ffffff' }, hover: { background: g.color, border: '#ffffff' } },
      borderWidth: hot ? 3 : 0,
      shadow: { enabled: hl, color: g.color + (hot ? 'ff' : 'cc'), size: hot ? 46 : 30, x: 0, y: 0 },
      opacity: hl ? 1 : 0.14,
      font: { color: hl ? '#e2e8f0' : 'rgba(226,232,240,0.25)', size: n.group === 'job' || n.group === 'company' ? 16 : 13, face: 'ui-sans-serif, system-ui, "Malgun Gothic", sans-serif', strokeWidth: 3, strokeColor: '#05061a', multi: false },
      title: `${g.label}: ${n.label.replace('\n', ' · ')}`,
      ...(pos[id] ? { x: pos[id].x, y: pos[id].y, fixed: { x: true, y: true } } : {}),
    };
  }
  function renderGraph() {
    const el = $('kg-canvas');
    if (!el || !window.vis) return;
    buildGraph();
    const ids = new Set(visibleIds());
    const degree = new Map();
    graph.edges.forEach(e => { degree.set(e.from, (degree.get(e.from) || 0) + 1); degree.set(e.to, (degree.get(e.to) || 0) + 1); });
    const nodes = [...ids].map(id => nodeStyle(id, degree));
    const edges = graph.edges.filter(e => ids.has(e.from) && ids.has(e.to)).map((e, i) => edgeStyle(e, i, ids));
    $('kg-empty').classList.toggle('hidden', nodes.length > 0);
    if ($('kg-exp-stat')) { const t = expStat(); $('kg-exp-stat').textContent = t ? '🧩 ' + t : ''; }
    $('kg-stats').textContent = `노드 ${nodes.length} · 관계 ${edges.length}` + (graph.nodes.size !== nodes.length ? ` (전체 노드 ${graph.nodes.size})` : '');
    const fresh = nodes.some(n => !pos[n.id]);   // 위치가 아직 없는 노드가 있으면 한 번만 배치한다
    if (!network) {
      visData = { nodes: new vis.DataSet(nodes), edges: new vis.DataSet(edges) };
      network = new vis.Network(el, visData, {
        physics: { enabled: fresh, solver: 'forceAtlas2Based', forceAtlas2Based: { gravitationalConstant: -70, springLength: 120, springConstant: 0.05, damping: 0.6, avoidOverlap: 0.6 }, stabilization: { iterations: 350, updateInterval: 50, fit: true } },
        interaction: { hover: true, tooltipDelay: 120, hideEdgesOnDrag: false, dragNodes: true, dragView: false, zoomView: true },
        nodes: { shape: 'dot' },
        edges: { selectionWidth: 0 },
      });
      network.on('click', p => selectNode(p.nodes[0] || null));
      network.on('dragStart', p => { if (p.nodes && p.nodes.length) { rot.nodeDrag = true; rot.vel = 0; if (rot.theta) { /* 회전 중인 모양을 기준으로 */ rot.base = null; } } });
      network.on('dragEnd', () => { savePos(); rot.nodeDrag = false; });
      network.on('hoverNode', () => { rot.hover = true; });
      network.on('blurNode', () => { rot.hover = false; });
      setupRotate(el);
      network.on('stabilizationIterationsDone', settle);
    } else {
      visData.nodes.clear(); visData.edges.clear();
      visData.nodes.add(nodes); visData.edges.add(edges);
      if (fresh) { network.setOptions({ physics: { enabled: true } }); network.stabilize(300); }
    }
    if (!fresh && network) network.setOptions({ physics: { enabled: false } });
    if (!fresh) { rot.base = null; applyRot(); }
  }
  // 배치가 끝나면 물리 효과를 끄고 위치를 고정·저장한다
  function settle() {
    if (!network || !visData) return;
    network.setOptions({ physics: { enabled: false } });
    savePos();
    visData.nodes.update(visData.nodes.getIds().map(id => ({ id, fixed: false })));
    rot.base = null;
    network.fit({ animation: { duration: 500, easingFunction: 'easeInOutQuad' } });
  }
  function restyle() {
    // 노드를 누르거나 강조가 바뀔 때: 위치는 그대로 두고 색·라벨만 바꾼다
    if (!network || !visData) return;
    const degree = new Map();
    graph.edges.forEach(e => { degree.set(e.from, (degree.get(e.from) || 0) + 1); degree.set(e.to, (degree.get(e.to) || 0) + 1); });
    const ids = new Set(visData.nodes.getIds());
    visData.nodes.update([...ids].filter(id => graph.nodes.has(id)).map(id => { const s = nodeStyle(id, degree); delete s.x; delete s.y; delete s.fixed; return s; }));
    const edges = graph.edges.filter(e => ids.has(e.from) && ids.has(e.to)).map((e, i) => edgeStyle(e, i, ids));
    visData.edges.update(edges);
  }

  function selectNode(id) {
    selectedNodeId = id;
    restyle();
    const box = $('kg-detail');
    if (!id || !graph.nodes.has(id)) { box.innerHTML = '<p class="text-[11px] text-slate-400">그래프에서 노드를 누르면 설명과 연결이 보이고, 채팅 질문의 출발점이 됩니다.</p>'; return; }
    const n = graph.nodes.get(id), g = GROUPS[n.group];
    const nb = neighbors(id).slice(0, 30).map(({ id: o, e }) => {
      const on = graph.nodes.get(o);
      const dir = e.from === id ? '→' : '←';
      return `<button onclick="KG._focusNode('${esc(o)}')" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-200 bg-white text-[10px] hover:bg-slate-50 mr-1 mb-1"><span class="text-slate-400">${dir} ${esc(e.label)}</span> ${esc(on.label.replace('\n', ' '))}</button>`;
    }).join('');
    const open = n.jobRef ? `<button onclick="KG._openJob('${esc(n.jobRef)}')" class="ml-auto text-[10px] font-bold text-indigo-600">공고 열기 →</button>` : '';
    box.innerHTML = `<div class="flex items-center gap-1.5 mb-1"><span class="inline-block w-2.5 h-2.5 rounded-full" style="background:${g.color}"></span>
        <span class="text-[10px] font-bold text-slate-500">${g.label}</span>${open}</div>
      <div class="text-sm font-bold text-slate-900 mb-1">${esc(n.label.replace('\n', ' · '))}</div>
      ${n.desc.length ? `<ul class="text-[11px] text-slate-600 list-disc pl-4 mb-1.5 space-y-0.5">${n.desc.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <div>${nb}</div>`;
  }

  // 처음 대화창에 보여 주는 예시 질문: 지금 보고 있는 범위(전체 / 고른 공고)의 그래프 내용으로 만든다 (Gemini 호출 없음)
  function exampleQuestions() {
    const has = (id) => graph.nodes.has(id);
    const jobIds = [...graph.nodes.values()].filter(n => n.group === 'job');
    const myExp = [...graph.nodes.values()].some(n => n.group === 'exp');
    if (focusJob && has('job:' + focusJob)) {
      const jn = graph.nodes.get('job:' + focusJob);
      const co = jn.label.split('\n')[0] || '이 공고';
      const out = [];
      const comps = neighbors(jn.id).filter(x => x.id.startsWith('comp:')).map(x => ({ n: graph.nodes.get(x.id), lv: x.e.label }));
      const must = comps.filter(c => c.lv === '필수');
      out.push(`${co} 공고에서 필수로 요구하는 역량은 뭐야?`);
      if (myExp) {
        out.push(`${co}가 요구하는 역량 중 내 경험으로 채우지 못한 건?`);
        const hit = comps.map(c => c.n).find(n => neighbors(n.id).some(x => x.id.startsWith('exp:')));
        if (hit) out.push(`${hit.label} 역량을 보여 줄 내 경험은 어떤 거야?`);
      } else if (must[0]) {
        out.push(`${must[0].n.label} 역량은 이 공고에서 어떻게 쓰여?`);
      }
      const qn = neighbors(jn.id).map(x => graph.nodes.get(x.id)).filter(n => n && n.group === 'question')[0];
      if (qn) out.push(`${qn.label.split('.')[0]} 문항에는 어떤 경험과 역량을 쓰면 좋을까?`);
      if (neighbors(jn.id).some(x => x.id.startsWith('company:') && neighbors(x.id).some(y => /^(talent|trend):/.test(y.id)))) out.push(`${co}의 인재상과 최근 동향을 지원동기에 어떻게 녹일까?`);
      return out.slice(0, 4);
    }
    const out = ['공고들에서 가장 많이 요구하는 역량은?'];
    if (myExp) out.push('내 경험으로 채우지 못한 역량은 뭐야?', '내 경험이 가장 잘 맞는 공고는 어디야?');
    if (jobIds.length >= 2) out.push('공고들의 인재상과 최근 동향을 비교해 줘');
    return out;
  }

  function renderChat() {
    const box = $('kg-chat-log');
    if (!box) return;
    const ttl = $('kg-chat-title');
    if (ttl) {
      const jn = focusJob && graph.nodes.get('job:' + focusJob);
      ttl.textContent = jn ? '💬 ' + jn.label.replace('\n', ' · ') + ' 대화' : '💬 전체 공고 대화';
    }
    if (!chat.length) {
      box.innerHTML = `<div class="text-[11px] text-slate-500 space-y-1.5">
        <p class="font-bold text-slate-700">예시 질문</p>
        ${exampleQuestions().map(q => `<button onclick="KG._ask(this.textContent)" class="block w-full text-left px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50">${esc(q)}</button>`).join('')}</div>`;
      return;
    }
    const typing = asking && asking === chat
      ? `<div class="max-w-[95%] px-3 py-2 rounded-2xl rounded-bl-sm bg-white border border-indigo-200 text-xs text-indigo-700 flex items-center gap-2"><span class="inline-flex gap-1"><i class="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce" style="animation-delay:0s"></i><i class="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce" style="animation-delay:.15s"></i><i class="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce" style="animation-delay:.3s"></i></span><span id="kg-typing-t">답변 작성 중…</span></div>` : '';
    box.innerHTML = chat.map((m, i) => {
      if (m.role === 'user') return `<div class="flex justify-end"><div class="max-w-[85%] px-3 py-2 rounded-2xl rounded-br-sm bg-indigo-600 text-white text-xs whitespace-pre-wrap">${esc(m.text)}</div></div>`;
      const body = esc(m.text).replace(/\[((?:N\d+(?:,\s*)?)+)\]/g, (all, inner) =>
        inner.split(/,\s*/).map(t => `<sup class="text-indigo-600 font-bold">${t}</sup>`).join(''));
      const chips = (m.cited || []).filter(id => graph.nodes.has(id)).map(id => `<button onclick="KG._focusNode('${esc(id)}')" class="px-1.5 py-0.5 rounded border border-indigo-200 bg-indigo-50 text-[10px] text-indigo-700 mr-1 mb-1">${esc(graph.nodes.get(id).label.replace('\n', ' '))}</button>`).join('');
      return `<div class="max-w-[95%] px-3 py-2 rounded-2xl rounded-bl-sm bg-white border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap">${body}
        ${chips ? `<div class="mt-2 pt-2 border-t border-slate-100"><span class="text-[10px] text-slate-400 mr-1">근거 노드</span>${chips}<button onclick="KG._highlight(${i})" class="text-[10px] font-bold text-indigo-600">그래프에 표시</button></div>` : ''}
        ${m.note ? `<div class="mt-1 text-[10px] text-amber-600">${esc(m.note)}</div>` : ''}
        ${(i === chat.length - 1 && (m.follow || []).length) ? `<div class="mt-2 pt-2 border-t border-slate-100 space-y-1"><div class="text-[10px] font-bold text-slate-400">이어서 물어볼 만한 질문</div>${m.follow.map(q => `<button onclick="KG._ask(this.textContent)" class="block w-full text-left px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 text-[11px]">${esc(q)}</button>`).join('')}</div>` : ''}</div>`;
    }).join('') + typing;
    box.scrollTop = box.scrollHeight;
  }

  async function extractSelected() {
    if (busy) return;
    if (!hasKey()) { showToast('먼저 🔑 API 연결에서 Gemini 키를 입력해 주세요.', 'error'); openApiKeyModal(); return; }
    let jobs = filteredJobs().filter(j => checked.has(j.id));
    const redo = jobs.filter(j => jobStatus(j) === 'ok');
    if (redo.length) {
      const names = redo.slice(0, 5).map(j => j.company).join(', ') + (redo.length > 5 ? ` 외 ${redo.length - 5}개` : '');
      const yes = confirm(`이미 추출된 공고 ${redo.length}개(${names})의 기존 지식그래프를 지우고 다시 추출할까요?\n\n공고 분석과 경험 창고 분석을 함께 다시 합니다.\n[확인] 다시 추출  /  [취소] 이미 추출된 공고는 건너뜀`);
      if (!yes) jobs = jobs.filter(j => jobStatus(j) !== 'ok');
    }
    const redoGo = jobs.some(j => jobStatus(j) === 'ok');
    if (redoGo && cache.exps) cache.exps.fp = 'redo';   // 경험 창고도 같이 다시 분석 (성공하면 새 결과로 바뀐다)
    const needExp = hasExpItems() && (jobs.length > 0 || (Object.keys(cache.jobs).length > 0 && expStale()));
    if (!jobs.length && !needExp) { showToast(checked.size ? '새로 추출할 공고가 없어요. 그래프를 다시 그렸어요.' : '추출할 공고를 먼저 체크해 주세요.'); renderAll(); return; }
    busy = true;
    const prog = $('kg-progress');
    let done = 0, fail = 0;
    const total = jobs.length + (needExp ? 1 : 0);
    const showBusy = (on, msg) => {
      const o = $('kg-busy'); if (!o) return;
      o.classList.toggle('hidden', !on);
      if (on) { $('kg-busy-text').textContent = msg || ''; $('kg-busy-bar').style.width = Math.max(5, Math.round((done + fail) / Math.max(1, total) * 100)) + '%'; }
    };
    const tick = (msg) => { prog.textContent = `${done + fail}/${total} · ${msg}`; showBusy(true, `${done + fail}/${total} · ${msg}`); };
    renderJobList();
    showBusy(true, '시작하는 중…');
    try {
      const queue = jobs.slice();
      const worker = async () => {
        while (queue.length) {
          const j = queue.shift();
          tick(`${j.company} 추출 중`);
          try { await extractJob(j); done++; saveCache(); }
          catch (e) { fail++; console.warn('KG extract failed', j.company, e); showToast(`${j.company}: ${e.message}`, 'error'); }
          renderJobList();
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, worker));
      // 경험은 공고 역량 이름을 본 뒤에 뽑아야 이름이 맞춰지므로 마지막에
      if (hasExpItems() && expStale()) {
        tick('경험 창고 역량 추출 중');
        try { await extractExperiences(); done++; saveCache(); }
        catch (e) { fail++; showToast('경험 추출 실패: ' + e.message, 'error'); }
      }
      prog.textContent = `완료 ${done}건${fail ? ` · 실패 ${fail}건` : ''}`;
    } finally {
      busy = false;
      showBusy(false);
      renderAll();
    }
  }

  async function onAsk(text) {
    const input = $('kg-chat-input');
    const q = String(text != null ? text : input.value).trim();
    if (!q || busy) return;
    if (!hasKey()) { showToast('먼저 🔑 API 연결에서 Gemini 키를 입력해 주세요.', 'error'); openApiKeyModal(); return; }
    input.value = '';
    const mine = chat;
    mine.push({ role: 'user', text: q });
    asking = mine;
    renderChat();
    busy = true;
    $('kg-chat-send').disabled = true;
    $('kg-chat-send').textContent = '…';
    try {
      const r = await ask(q);
      mine.push({ role: 'ai', text: r.answer, follow: r.follow, cited: r.cited, ctxIds: r.ctxIds, note: r.embNote });
      if (mine === chat) highlighted = new Set(r.cited.length ? r.cited : r.ctxIds);
    } catch (e) {
      mine.push({ role: 'ai', text: '⚠️ ' + e.message });
    } finally {
      busy = false;
      asking = null;
      $('kg-chat-send').disabled = false;
      $('kg-chat-send').textContent = '보내기';
      saveChat();
      renderChat();
      restyle();
    }
  }

  function renderAll() {
    renderJobList();
    renderLegend();
    renderGraph();
    selectNode(selectedNodeId && graph.nodes.has(selectedNodeId) ? selectedNodeId : null);
    renderChat();
  }

  // ---------- 기기 간 동기화 (Supabase kg_store: id = cache / chat / pos) ----------
  // 합치기 규칙: 공고별 추출은 더 최근 것, 경험 분석은 더 최근 것, 대화는 더 긴 쪽, 위치는 없는 것만 채움. 지우는 동작은 동기화하지 않는다(합집합).
  let pushTimer = 0, pulled = false;
  function sbc() { try { return typeof supabaseClient !== 'undefined' ? supabaseClient : null; } catch (e) { return null; } }
  function schedulePush() {
    if (!sbc()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(pushRemote, 1500);
  }
  async function pushRemote() {
    const c = sbc(); if (!c || !pulled) return;          // 아직 받아오기 전이면 올리지 않는다(덮어쓰기 방지)
    try {
      const now = new Date().toISOString();
      const chatOut = {};
      Object.keys(chats).forEach(k => { if (chats[k] && chats[k].length) chatOut[k] = chats[k].slice(-40); });
      await c.from('kg_store').upsert([
        { id: 'cache', data: cache, updated_at: now },
        { id: 'chat', data: chatOut, updated_at: now },
        { id: 'pos', data: pos, updated_at: now },
      ]);
    } catch (e) { console.warn('kg sync push', e); }
  }
  async function pullRemote() {
    const c = sbc(); if (!c || pulled) return false;
    let changed = false;
    try {
      const { data, error } = await c.from('kg_store').select('id,data');
      if (error) throw error;
      const by = {}; (data || []).forEach(r => { by[r.id] = r.data || {}; });
      const rc = by.cache;
      if (rc && rc.jobs) {
        Object.keys(rc.jobs).forEach(id => {
          const a = cache.jobs[id], b = rc.jobs[id];
          if (!a || String(b.at || '') > String(a.at || '')) { cache.jobs[id] = b; changed = true; }
        });
        if (rc.exps && (!cache.exps || String(rc.exps.at || '') > String(cache.exps.at || ''))) { cache.exps = rc.exps; changed = true; }
      }
      if (by.chat) Object.keys(by.chat).forEach(k => {
        const b = by.chat[k]; if (!Array.isArray(b)) return;
        if (!chats[k] || chats[k].length < b.length) { chats[k] = b; changed = true; }
      });
      if (by.pos) Object.keys(by.pos).forEach(id => { if (!pos[id]) { pos[id] = by.pos[id]; changed = true; } });
      if (changed) {
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch (e) {}
        saveChat(); useChat(focusJob); rot.base = null;
      }
      pulled = true;
      schedulePush();                                      // 이 기기에만 있던 것도 올린다
    } catch (e) { console.warn('kg sync pull', e); }
    return changed;
  }
  { const sc = saveCache, sch = saveChat, sp = savePos;
    saveCache = function () { sc(); schedulePush(); };
    saveChat = function () { sch(); schedulePush(); };
    savePos = function () { sp(); schedulePush(); }; }

  async function open() {
    await pullRemote();
    renderJobList();
    renderLegend();
    renderChat();
    try { await loadVis(); } catch (e) { $('kg-empty').textContent = e.message; $('kg-empty').classList.remove('hidden'); return; }
    renderGraph();
    selectNode(selectedNodeId);
    // 탭이 숨겨져 있을 때 만든 캔버스는 크기가 0이라 다시 맞춘다
    setTimeout(() => { if (network) { network.redraw(); network.fit(); } }, 50);
  }

  window.KG = {
    open, extractSelected, ask: onAsk, buildGraph, compStats,
    _ask: onAsk,
    _toggleSpin() { rot.auto = !rot.auto; const b = $('kg-spin'); if (b) b.textContent = rot.auto ? '🌌 자동 회전 켜짐' : '🌌 자동 회전 꺼짐'; },
    _debug() { const c = network && network.canvasToDOM ? network.canvasToDOM({ x: rot.cx, y: rot.cy }) : null; return { theta: rot.theta, vel: rot.vel, auto: rot.auto, cx: c && c.x, cy: c && c.y }; },
    _filter() { renderJobList(); },
    _toggleFilter() { $('kg-filter-panel').classList.toggle('hidden'); updateFilterLabel(); },
    _toggle(id, on) { on ? checked.add(id) : checked.delete(id); renderJobList(); },
    _checkAll(on) { filteredJobs().forEach(j => on ? checked.add(j.id) : checked.delete(j.id)); renderJobList(); },
    _group(g, on) { on ? hiddenGroups.delete(g) : hiddenGroups.add(g); renderGraph(); },
    _focus(v) { setFocus(v); renderGraph(); renderChat(); if (network) network.fit(); },
    _focusNode(id) {
      if (!network || !graph.nodes.has(id)) return;
      if (!visData.nodes.get(id)) { setFocus(''); renderChat(); $('kg-focus').value = ''; hiddenGroups.delete(graph.nodes.get(id).group); renderLegend(); renderGraph(); }
      network.selectNodes([id]); network.focus(id, { scale: 1.2, animation: true }); selectNode(id);
    },
    _highlight(i) { const m = chat[i]; highlighted = new Set((m && (m.cited?.length ? m.cited : m.ctxIds)) || []); restyle(); },
    _clearHighlight() { highlighted = new Set(); restyle(); },
    _openJob(id) { switchMainTab('jobs'); if (typeof openJobFromList === 'function') openJobFromList(id); },
    _clearChat() { chat.length = 0; saveChat(); highlighted = new Set(); renderChat(); renderGraph(); },
    _reset() {
      if (!confirm('이 브라우저에 저장된 지식그래프 추출 결과를 모두 지울까요? (공고·경험 데이터는 그대로예요)')) return;
      cache = { jobs: {}, exps: null }; saveCache(); highlighted = new Set(); renderAll();
    },
  };
})();
