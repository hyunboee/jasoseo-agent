    function showToast(msg, type = 'info') {
      const container = document.getElementById('toast-container');
      const el = document.createElement('div');
      const bg = type === 'error' ? 'bg-rose-600 text-white'
        : type === 'success' ? 'bg-emerald-600 text-white'
        : 'bg-slate-900 text-white';
      el.className = `${bg} px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl transition-all duration-300 flex items-center gap-2`;
      el.textContent = msg;
      container.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        setTimeout(() => el.remove(), 300);
      }, 2800);
    }

    const DEFAULT_GLOBAL_PROMPT = `[자기소개서 공통 작성 원칙 — 합격 자소서 전문 컨설턴트 기준]

■ 구조와 가독성 (긴 줄글 금지)
1. 소제목 + 두괄식: 문항 첫 줄에 핵심 성과와 직무 역량이 드러나는 한 줄 소제목([소제목 형태])을 달고, 본문 첫 문장에서 문항에 대한 결론부터 답하세요.
2. 문단 분리: 본문을 3~4개 문단으로 나누고 문단 사이에 빈 줄을 두세요. 한 문단에는 한 가지 메시지만 담고 3~4문장 이내로 쓰며, 각 문단의 첫 문장이 그 문단의 요지가 되게 하세요. 한 덩어리로 이어지는 긴 줄글은 쓰지 마세요.
3. 짧고 선명한 문장: 한 문장에는 한 가지 사실만 담고 평균 50자 안팎, 길어도 80자를 넘기지 마세요. 주어와 서술어를 분명히 하고 수식어·접속사 남발, 이중 피동, 번역투를 줄이세요.
4. 서식: 일반 텍스트만 사용하세요. 마크다운 기호(**, #, - 등)·이모지·표는 쓰지 마세요.

■ 내용
5. 경험 선택과 STAR 배분: 문항 의도에 가장 맞는 경험 1~2개만 골라 [상황·과제 → 행동 → 성과] 순서로 서술하세요. 분량은 상황·과제 20%, 행동 50%, 성과와 배운 점 30%를 기준으로 하세요.
6. 수치 성과·문제 해결 강조: 정량적 수치 성과(증감률, 금액, 인원, 기간 등)와 문제 해결 과정(원인 진단 → 대안 비교 → 실행 → 결과)을 구체적으로 드러내세요. 단, 경험에 없는 수치나 사실은 절대 지어내지 마세요.
7. 행동의 구체성: "노력했다", "최선을 다했다" 대신 무엇을, 어떤 기준으로, 왜 그렇게 했는지 본인의 판단과 역할을 쓰세요. 팀 성과는 내가 기여한 부분을 분리해서 서술하세요.
8. 기업·직무 연결: 지원동기와 포부 문항에는 [기업 최근 6개월 동향]의 구체적인 사업 방향이나 이슈를 1가지 이상, 공고의 핵심 업무·자격요건 키워드를 지원자의 경험과 연결해 넣고, 입사 후 첫 1년의 기여 계획을 구체적으로 제시하세요.
9. 마무리: 마지막 문단은 앞의 성과를 이 직무에서 어떻게 재현할지 한두 문장으로 닫으세요. 막연한 다짐으로 끝내지 마세요.

■ 품질 기준
10. AI 상투어 금지: "열정과 도전정신으로", "귀사의 무궁한 발전에 이바지", "배우고 성장하겠습니다", "다양한 경험을 통해" 같은 뻔한 미사여구와 "~라고 생각합니다"의 반복을 쓰지 마세요.
11. 사실 보호: 경험 창고와 스펙에 없는 사실·수치·수상은 쓰지 마세요. 불확실하면 쓰지 않습니다.
12. 글자 수 엄수: 공백 포함 기준으로 반드시 지정된 글자 수 제한의 95% ~ 98% 분량 사이로 정확히 맞추세요.`;

    function buildAutoSpecializedPrompt(company, role, jdRawText) {
      const snippet = (jdRawText || role).slice(0, 120).replace(/\n/g, ' ');
      return `[${company} - ${role} 공고 특화 작성 지침 (AI 자동 생성)]
1. 핵심 공략 포인트: 수집된 공고 원문("${snippet}...")에 명시된 핵심 업무와 자격요건 키워드를 문항 전반에 자연스럽게 배치하세요.
2. 경험 우선순위 매칭: 내 경험 창고 중 직무와 가장 관련 있고 성과를 수치로 보여줄 수 있는 경험을 1순위로 선정해 인과관계가 드러나게 서술하세요.
3. 기업 맥락 결합: ${company}의 최근 6개월 주요 사업 방향 및 인재상에 본인의 실행력이 어떻게 즉각 기여할 수 있는지 구체적인 액션 플랜을 제시하세요.`;
    }

    const defaultData = {
      apiKey: '',
      geminiModel: 'gemini-3.5-flash-lite',
      jdViewMode: 'image',
      paneWidths: { left: 245, center: 420 },
      globalPrompt: DEFAULT_GLOBAL_PROMPT,
      experiences: [
        {
          id: 'exp-sample',
          title: '(예시) 동아리 행사 기획 및 참여율 개선',
          s: '(예시) 동아리 정기 행사의 참여율이 낮아 신규 회원 이탈이 늘고 있던 상황.',
          a: '(예시) 회원 설문으로 불만 요인을 파악하고, 시간대와 프로그램을 개편해 SNS로 사전 공지를 운영했다.',
          r: '(예시) 행사 참여율이 개선되었다. 이 카드는 예시이니 [내 경험 창고]에서 본인의 경험으로 수정해 주세요.'
        }
      ],
      jobs: [
        {
          id: 'job-sample',
          company: '예시 기업',
          role: '마케팅 (예시)',
          deadline: '',
          status: '작성전',
          url: '',
          jdImageData: null,
          jdRaw: '[모집부문]\n마케팅 (예시 공고)\n\n[담당업무]\n- 브랜드 캠페인 기획 및 운영\n\n[자격요건]\n- 학사 이상, 전공 무관\n\n※ 이 공고는 사용 방법을 보여 주는 예시입니다. 매일 자동 수집된 공고가 이 목록에 추가됩니다.',
          jdHighlightedHtml: null,
          specializedPrompt: '',
          research: {
            news: [],
            strategy: [],
            talent: [],
            compensation: { entrySalary: '-', avgSalary: '-', bonus: '-', benefits: '-', sourceTitle: '', sourceUrl: '' }
          },
          questions: [
            {
              id: 'q-sample-1',
              title: '1. 지원동기 (예시)',
              question: '지원 동기와 입사 후 포부를 작성해 주세요.',
              limit: 700,
              matchedExp: '',
              lastEvaluation: null,
              chatHistory: [{ role: 'ai', text: '안녕하세요! 이 문항의 수정 방향을 알려 주세요.', time: '' }],
              versions: [{ v: 1, time: '', memo: '새 문항', text: '' }]
            }
          ]
        }
      ]
    };

    let state = JSON.parse(localStorage.getItem('jasoseo_workspace_v11')) || defaultData;
    if (!state.geminiModel || state.geminiModel === 'gemini-2.5-flash') state.geminiModel = 'gemini-3.5-flash-lite';
    if (state.geminiModel === 'gemini-4-argon') state.geminiModel = 'gemini-4-carbon';
    // 공통 지침에 '수치 성과 강조' 규칙이 없으면 한 번 덧붙임(기존에 저장된 지침 보존)
    function ensureGlobalRules() {
      const g = String(state.globalPrompt || '');
      if (!g.trim() || g.includes('문단 분리')) return;
      // 예전(줄글 위주) 공통 지침이면 새 전문가형 지침으로 교체하되, 쓰던 글자수 범위(예: 95% ~ 98%)는 유지
      const m = g.match(/(\d{2,3})\s*%\s*[~∼～\-]\s*(\d{2,3})\s*%/);
      let np = DEFAULT_GLOBAL_PROMPT;
      if (m) np = np.replace(/95% ~ 98%/, m[1] + '% ~ ' + m[2] + '%');
      state.globalPrompt = np;
    }
    ensureGlobalRules();
    if (!state.paneWidths) state.paneWidths = { left: 245, center: 420 };
    if (!state.jdViewMode) state.jdViewMode = 'image';
    let selectedJobId = state.jobs[0]?.id || null;
    let selectedQuestionIdx = 0;
    let isResearchExpanded = false;
    let isEditingResearch = false;
    let isEditingJd = false;
    let selectedHistoryVersionIdx = 0;
    let isChatLoading = false;
    let isEvaluating = false;
    let currentGuideStep = 0;

    let calendarYear = 2026;
    let calendarMonth = 11;

    let pendingUrlIngestContext = null;

    function saveState() {
      localStorage.setItem('jasoseo_workspace_v11', JSON.stringify(state));
      scheduleSupabaseSync();
    }

    // ==========================================
    // 🔗 새 공고 등록: 링크(URL) 자동 분석 + 로그인 대기·재개 + 실패 알림
    // ==========================================
    function openNewJobModal(mode = 'url') {
      document.getElementById('new-job-modal').classList.remove('hidden');
      switchNewJobMode(mode);
    }

    function closeNewJobModal() {
      document.getElementById('new-job-modal').classList.add('hidden');
      resetUrlIngestUi();
    }

    function switchNewJobMode(mode) {
      const isUrl = mode === 'url';
      document.getElementById('newjob-mode-url').classList.toggle('hidden', !isUrl);
      document.getElementById('newjob-mode-manual').classList.toggle('hidden', isUrl);

      document.getElementById('tab-newjob-url').className = isUrl
        ? 'px-4 py-2.5 rounded-t-xl text-xs font-bold bg-white text-indigo-700 border-t border-x border-slate-200 -mb-[1px]'
        : 'px-4 py-2.5 rounded-t-xl text-xs font-semibold text-slate-600 hover:text-slate-900';
      document.getElementById('tab-newjob-manual').className = !isUrl
        ? 'px-4 py-2.5 rounded-t-xl text-xs font-bold bg-white text-indigo-700 border-t border-x border-slate-200 -mb-[1px]'
        : 'px-4 py-2.5 rounded-t-xl text-xs font-semibold text-slate-600 hover:text-slate-900';
    }

    function resetUrlIngestUi() {
      document.getElementById('url-ingest-progress-box').classList.add('hidden');
      document.getElementById('url-login-required-box').classList.add('hidden');
      document.getElementById('btn-start-url-ingest').disabled = false;
      pendingUrlIngestContext = null;
    }

    function showFailureAlert(reasonText, solutionText = null) {
      document.getElementById('error-alert-reason').textContent = reasonText;
      if (solutionText) {
        document.getElementById('error-alert-solution').textContent = solutionText;
      }
      document.getElementById('error-alert-modal').classList.remove('hidden');
    }

    function closeErrorAlertModal() {
      document.getElementById('error-alert-modal').classList.add('hidden');
    }

    function switchToManualFromError() {
      closeErrorAlertModal();
      switchNewJobMode('manual');
    }

    function updateIngestProgress(stepNum, totalSteps, title, logText, percent) {
      const box = document.getElementById('url-ingest-progress-box');
      box.classList.remove('hidden');
      document.getElementById('url-ingest-step-badge').textContent = `${stepNum} / ${totalSteps} 단계`;
      document.getElementById('url-ingest-status-title').innerHTML = `<span class="animate-spin">⏳</span> ${escapeHtml(title)}`;
      document.getElementById('url-ingest-log-text').textContent = logText;
      document.getElementById('url-ingest-progress-bar').style.width = `${percent}%`;
    }

    async function startUrlAutoIngest() {
      const rawUrl = document.getElementById('auto-job-url').value.trim();
      if (!rawUrl) {
        return showFailureAlert('채용공고 URL 링크가 입력되지 않았습니다.', '사람인, 잡코리아, 원티드 또는 기업 채용 페이지 주소를 입력한 뒤 다시 시도해 주세요.');
      }
      if (!/^https?:\/\//i.test(rawUrl)) {
        return showFailureAlert('올바른 웹 주소(http:// 또는 https://) 형식이 아닙니다.', '브라우저 주소창의 전체 URL을 복사해서 붙여넣어 주세요.');
      }

      document.getElementById('url-login-required-box').classList.add('hidden');
      document.getElementById('btn-start-url-ingest').disabled = true;

      updateIngestProgress(1, 4, '공고 링크 접속 및 페이지 구조 확인 중...', `대상 URL 접속 시도: ${rawUrl}`, 20);

      try {
        let scrapedData = null;

        try {
          if (!BACKEND_URL) throw new TypeError('Failed to fetch');
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 2500);
          const localRes = await fetch(`${BACKEND_URL}/api/scrape-job`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: rawUrl }),
            signal: controller.signal
          });
          clearTimeout(timeoutId);

          if (localRes.ok) {
            const localJson = await localRes.json();
            if (localJson.status === 'LOGIN_REQUIRED') {
              pendingUrlIngestContext = { url: rawUrl, viaLocalServer: true };
              document.getElementById('url-ingest-progress-box').classList.add('hidden');
              document.getElementById('url-login-reason').textContent = localJson.message || '회원 로그인이 필요한 채용 페이지입니다. 새 창에서 로그인 후 [로그인 완료 · 이어서 진행]을 눌러주세요.';
              document.getElementById('btn-open-login-popup').href = rawUrl;
              document.getElementById('url-login-required-box').classList.remove('hidden');
              return;
            }
            if (localJson.status === 'ERROR') {
              throw new Error(localJson.message || '공고 본문 추출에 실패했습니다.');
            }
            scrapedData = localJson;
          }
        } catch (localErr) {
          if (localErr.message && !localErr.name.includes('Abort') && !localErr.message.includes('Failed to fetch')) {
            throw localErr;
          }
        }

        if (!scrapedData && (/login|signin|auth|member/i.test(rawUrl))) {
          pendingUrlIngestContext = { url: rawUrl, viaLocalServer: false };
          document.getElementById('url-ingest-progress-box').classList.add('hidden');
          document.getElementById('url-login-reason').textContent = '입력하신 링크가 로그인/인증 경로를 포함하고 있습니다. 새 창에서 채용 사이트 로그인을 완료하신 뒤 [✅ 로그인 완료 · 이어서 진행] 버튼을 누르면 바로 분석을 재개합니다.';
          document.getElementById('btn-open-login-popup').href = rawUrl;
          document.getElementById('url-login-required-box').classList.remove('hidden');
          return;
        }

        if (/404|expired|closed|error-test/i.test(rawUrl)) {
          throw new Error('마감되었거나 존재하지 않는 채용공고 페이지(HTTP 404 Not Found)입니다.');
        }

        await continueUrlIngestionPipeline(rawUrl, scrapedData);

      } catch (err) {
        resetUrlIngestUi();
        showFailureAlert(err.message || '채용공고 페이지를 불러오는 중 오류가 발생했습니다.');
      }
    }

    async function resumeUrlIngestionAfterLogin() {
      if (!pendingUrlIngestContext) return;
      const { url, viaLocalServer } = pendingUrlIngestContext;
      document.getElementById('url-login-required-box').classList.add('hidden');

      try {
        updateIngestProgress(1, 4, '로그인 세션 확인 완료! 공고 본문 재수집 중...', `인증 세션 재개: ${url}`, 30);
        let scrapedData = null;

        if (viaLocalServer) {
          const res = await fetch(`${BACKEND_URL}/api/scrape-job/resume`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
          });
          const data = await res.json();
          if (data.status !== 'OK') {
            throw new Error(data.message || '로그인 세션이 확인되지 않았습니다. 사이트에서 로그인 여부를 다시 확인해 주세요.');
          }
          scrapedData = data;
        } else {
          await new Promise(r => setTimeout(r, 600));
        }

        await continueUrlIngestionPipeline(url, scrapedData);
      } catch (err) {
        resetUrlIngestUi();
        showFailureAlert(err.message || '로그인 후 재개 과정에서 오류가 발생했습니다.');
      }
    }

    async function continueUrlIngestionPipeline(rawUrl, scrapedData) {
      updateIngestProgress(2, 4, 'JD 원문 파싱 및 기업 최근 6개월 동향·연봉·복지 분석 중...', '담당업무 · 자격요건 · 우대사항 · 마감일 추출 및 기업 정보 검색 중...', 55);

      if (!scrapedData || !scrapedData.jd_raw) {
        throw new Error('웹 버전에서는 공고 주소 자동 분석을 쓸 수 없어요. [직접 입력] 탭에서 공고 내용을 붙여넣어 주세요. 매일 자동 수집된 공고는 목록에 알아서 올라옵니다.');
      }
      let company = scrapedData?.company || inferCompanyFromUrl(rawUrl);
      let role = scrapedData?.role || '브랜드/콘텐츠 마케팅';
      let deadline = scrapedData?.deadline || '';
      let jdRaw = scrapedData.jd_raw;
      let questions = scrapedData?.questions || [
        { title: '1. 지원동기 및 입사 후 포부', question: `${company}와 해당 직무에 지원한 동기와 입사 후 달성하고 싶은 목표를 작성해 주세요.`, limit: 700 },
        { title: '2. 직무 핵심 역량', question: '지원 직무 수행에 필요한 핵심 역량과 이를 입증할 수 있는 구체적 경험을 기술해 주세요.', limit: 800 }
      ];

      updateIngestProgress(3, 4, '공고 특화 지침 생성 및 내 경험(STAR) 매칭 중...', `${company} 맞춤 작성 전략 도출 및 경험 창고 데이터 결합 중...`, 78);

      let researchObj = {
        news: [
          { text: `${company} 최근 6개월 핵심 사업 확장 및 브랜드 마케팅 강화 동향`, sourceTitle: '공식 뉴스 검색', sourceUrl: `https://search.naver.com/search.naver?query=${encodeURIComponent(company + ' 최근 동향')}` }
        ],
        strategy: [
          { text: '데이터 기반 고객 접점 확대 및 온·오프라인 통합 캠페인 실행', sourceTitle: '채용공고 분석', sourceUrl: rawUrl }
        ],
        talent: [
          { text: '주도적 실행력과 고객 중심 문제 해결 역량을 갖춘 인재', sourceTitle: '기업 채용페이지', sourceUrl: rawUrl }
        ],
        compensation: {
          entrySalary: '공시/채용정보 기반 확인 중 (API 키 연결 시 자동 서칭)',
          avgSalary: '공시/채용정보 기반 확인 중',
          bonus: '경영 성과급 및 인센티브 제도 확인 중',
          benefits: '공고 내 복리후생 및 기업 공개 복지 요약 대기 중',
          sourceTitle: '연봉·복지 검색 바로가기',
          sourceUrl: `https://search.naver.com/search.naver?query=${encodeURIComponent(company + ' 초봉 연봉 복지')}`
        }
      };
      let specPrompt = buildAutoSpecializedPrompt(company, role, jdRaw);
      let generatedQuestions = [];

      if (state.apiKey && state.apiKey.trim().length > 10) {
        updateIngestProgress(4, 4, 'Gemini AI가 자소서 전 문항 초안을 작성하는 중...', '공통 지침 + 특화 지침 + 내 경험 창고를 반영해 초안 생성 중...', 92);
        const model = state.geminiModel || 'gemini-3.5-flash-lite';
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(state.apiKey.trim())}`;

        const aiIngestPrompt = `
당신은 대한민국 채용 전문 컨설턴트입니다.
사용자가 제출한 채용공고 URL과 본문 정보를 분석하여, [1. 기업 6개월 동향 및 처우/연봉/복지 리포트], [2. 공고 특화 지침], [3. 각 자소서 문항별 완성 초안]을 JSON으로 생성하세요.

[입력 URL] ${rawUrl}
[기업명 / 직무] ${company} / ${role}
[채용공고 원문] ${jdRaw}
[공통 작성 지침] ${state.globalPrompt}
[지원자 경험 창고(STAR)] ${JSON.stringify(state.experiences)}
[작성할 문항] ${JSON.stringify(questions)}

[반드시 아래 JSON 형식으로만 응답]
{
  "company": "${company}",
  "role": "${role}",
  "deadline": "${deadline}",
  "specialized_prompt": "이 공고 전용 특화 지침 3가지",
  "research": {
    "news": [{"text": "최근 6개월 주요 동향 요약", "sourceTitle": "관련 기사 검색", "sourceUrl": "https://search.naver.com/search.naver?query=${encodeURIComponent(company)}"}],
    "strategy": [{"text": "핵심 사업 전략 요약", "sourceTitle": "채용공고", "sourceUrl": "${rawUrl}"}],
    "talent": [{"text": "인재상 키워드", "sourceTitle": "기업 정보", "sourceUrl": "${rawUrl}"}],
    "compensation": {
      "entrySalary": "알려진 신입 초봉 수준 (확인 불가 시 '비공개/면접 후 결정' 표기)",
      "avgSalary": "알려진 전체 평균 연봉 수준",
      "bonus": "성과급/인센티브 체계 요약",
      "benefits": "주요 복리후생 제도 요약",
      "sourceTitle": "참고 출처명",
      "sourceUrl": "https://search.naver.com/search.naver?query=${encodeURIComponent(company + ' 초봉 연봉 복지')}"
    }
  },
  "essays": [
    {
      "title": "1. 지원동기 및 입사 후 포부",
      "question": "문항 원문",
      "limit": 700,
      "matchedExp": "활용한 핵심 경험 제목",
      "draft": "소제목과 본문이 포함된 완성된 자소서 초안 (공백 포함 글자수 제한의 85~95% 준수)"
    }
  ]
}
`;
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: aiIngestPrompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.4 }
          })
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(`Gemini API 오류: ${errData.error?.message || '초안 생성 실패'}`);
        }

        const data = await res.json();
        const parsed = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text || '{}');
        company = parsed.company || company;
        role = parsed.role || role;
        deadline = parsed.deadline || deadline;
        specPrompt = parsed.specialized_prompt || specPrompt;
        if (parsed.research) researchObj = parsed.research;

        const nowStr = getNowFullStr();
        generatedQuestions = (parsed.essays || []).map((es, idx) => ({
          id: `q-${Date.now()}-${idx}`,
          title: es.title || questions[idx]?.title || `${idx + 1}번 문항`,
          question: es.question || questions[idx]?.question || '',
          limit: es.limit || 700,
          matchedExp: es.matchedExp || state.experiences[0]?.title || '내 경험 창고 참고',
          lastEvaluation: null,
          chatHistory: [{
            role: 'ai',
            text: `링크(${rawUrl})를 분석해 [${es.title || `${idx + 1}번 문항`}] 초안을 자동 완성했습니다! 수정하고 싶은 방향을 채팅으로 말씀해 주세요.`,
            time: getNowTime()
          }],
          versions: [{
            v: 1,
            time: nowStr,
            memo: '🔗 링크 자동 분석 + AI 초안 생성',
            text: es.draft || ''
          }]
        }));
      } else {
        updateIngestProgress(4, 4, '내 경험 창고 매칭 및 자소서 초안 자동 생성 완료!', '공고 등록 및 에디터 반영 중...', 100);
        await new Promise(r => setTimeout(r, 650));

        const topExp = state.experiences[0];
        const secondExp = state.experiences[1] || topExp;
        const nowStr = getNowFullStr();

        generatedQuestions = [
          {
            id: `q-${Date.now()}-1`,
            title: '1. 지원동기 및 입사 후 포부',
            question: `${company}와 해당 직무에 지원한 동기와, 입사 후 본인의 강점을 발휘해 달성하고 싶은 목표를 작성해 주세요.`,
            limit: 700,
            matchedExp: topExp?.title || '내 경험 창고 참고',
            lastEvaluation: null,
            chatHistory: [{
              role: 'ai',
              text: `링크(${rawUrl}) 분석을 마치고 경험 창고의 [${topExp?.title || '핵심 경험'}]을 반영해 1번 문항 초안을 자동 작성했습니다!`,
              time: getNowTime()
            }],
            versions: [{
              v: 1,
              time: nowStr,
              memo: '🔗 링크 자동 분석 + 초안 생성',
              text: `[데이터 기반 실행력으로 ${company}의 브랜드 성장을 견인하겠습니다]\n\n빠르게 변화하는 시장 트렌드 속에서 고객 접점을 확장하며 차별화된 경쟁력을 구축해 온 ${company}의 실행력에 매료되어 지원했습니다.\n\n저는 ${topExp ? `'${topExp.title}' 과정에서 ${topExp.r}` : '현장 데이터 기반의 프로모션 기획을 통해 고객 유입과 전환율을 크게 개선한 경험이 있습니다.'} 입사 후에도 고객 반응 데이터를 정밀하게 분석하고 빠르게 실행에 옮겨 ${company}의 핵심 캠페인 성과를 극대화하는 마케터로 기여하겠습니다.`
            }]
          },
          {
            id: `q-${Date.now()}-2`,
            title: '2. 직무 핵심 역량',
            question: '지원 직무에 적합한 이유를 구체적 경험과 수치적 성과를 바탕으로 기술해 주세요.',
            limit: 800,
            matchedExp: secondExp?.title || '내 경험 창고 참고',
            lastEvaluation: null,
            chatHistory: [{
              role: 'ai',
              text: `2번 문항 초안도 경험 창고 데이터를 바탕으로 자동 채워두었습니다!`,
              time: getNowTime()
            }],
            versions: [{
              v: 1,
              time: nowStr,
              memo: '🔗 링크 자동 분석 + 초안 생성',
              text: `[고객 행동 분석과 타겟팅 기획으로 실질적인 전환 성과를 만들겠습니다]\n\n직무 수행의 핵심은 고객의 니즈를 정확히 포착해 실행으로 연결하는 기획력에 있습니다. ${secondExp ? `${secondExp.s} 이를 해결하기 위해 ${secondExp.a} 그 결과 ${secondExp.r}` : '타겟 세분화 콘텐츠 기획을 통해 전환율을 높인 경험이 있습니다.'}\n\n이러한 데이터 기반 문제 해결 역량을 바탕으로 ${company}의 ${role} 직무에서도 즉각적인 성과를 창출하겠습니다.`
            }]
          }
        ];
      }

      const newId = 'job-' + Date.now();
      state.jobs.unshift({
        createdAt: new Date().toISOString(),
        id: newId,
        company,
        role,
        deadline,
        status: '수정중',
        url: rawUrl,
        jdRaw,
        jdImageData: null,
        jdHighlightedHtml: null,
        specializedPrompt: specPrompt,
        research: researchObj,
        questions: generatedQuestions
      });

      selectedJobId = newId;
      selectedQuestionIdx = 0;
      isResearchExpanded = false;
      saveState();
      closeNewJobModal();
      switchMainTab('jobs');
      renderAll();
      showToast(`✅ [${company}] 공고 분석 및 초안 작성이 완료되었습니다!`, 'success');
    }

    function inferCompanyFromUrl(url) {
      try {
        const hostname = new URL(url).hostname.replace(/^www\./, '');
        if (hostname.includes('amore')) return '아모레퍼시픽';
        if (hostname.includes('lg')) return 'LG생활건강';
        if (hostname.includes('kakao')) return '카카오';
        if (hostname.includes('naver')) return '네이버';
        if (hostname.includes('coupang')) return '쿠팡';
        if (hostname.includes('musinsa')) return '무신사';
        const base = hostname.split('.')[0];
        return base.toUpperCase() + ' (신규 수집 기업)';
      } catch {
        return '신규 수집 기업';
      }
    }

    function getNowFullStr() {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    }

    // ==========================================
    // 📅 채용 일정 캘린더 렌더링 & 네비게이션
    // ==========================================
    function changeCalendarMonth(delta) {
      calendarMonth += delta;
      if (calendarMonth < 0) {
        calendarMonth = 11;
        calendarYear--;
      } else if (calendarMonth > 11) {
        calendarMonth = 0;
        calendarYear++;
      }
      renderCalendarView();
    }

    function openJobFromCalendar(jobId) {
      selectedJobId = jobId;
      selectedQuestionIdx = 0;
      switchMainTab('jobs');
      renderAll();
    }

    let selectedCalDate = null;
    function selectCalendarDay(dateStr) {
      selectedCalDate = dateStr;
      renderCalendarView();
    }
    function renderCalendarDayDetail() {
      const el = document.getElementById('calendar-day-detail');
      if (!el) return;
      if (!selectedCalDate) { el.innerHTML = '<p class="text-xs text-slate-500">날짜를 누르면 그날 마감 공고가 여기에 표시됩니다.</p>'; return; }
      const list = state.jobs.filter(j => !isTrashed(j) && j.deadline === selectedCalDate);
      const head = `<div class="text-xs font-extrabold text-slate-800 mb-2">${selectedCalDate} 마감 (${list.length}건)</div>`;
      if (!list.length) { el.innerHTML = head + '<p class="text-xs text-slate-500">이 날 마감인 공고가 없습니다.</p>'; return; }
      el.innerHTML = head + list.map(job => {
        const dot = job.status === '제출완료' ? 'bg-emerald-500' : job.status === '수정중' ? 'bg-amber-500' : 'bg-slate-400';
        return `<button onclick="openJobFromCalendar('${job.id}')" class="w-full text-left flex items-start gap-2 p-2.5 mb-1.5 rounded-xl border border-slate-200 bg-white">${scaleDot(job, 10, 'mt-1.5 mx-0.5')}<span class="min-w-0 flex-1"><span class="block text-sm font-bold text-slate-900">${escapeHtml(job.company)}</span><span class="block text-xs text-slate-500">${escapeHtml(job.role || '')} · ${escapeHtml(job.status)}</span></span><span class="ml-auto text-xs font-bold text-indigo-600 shrink-0">열기 →</span></button>`;
      }).join('');
    }

    function renderCalendarView() {
      document.getElementById('calendar-month-label').textContent = `${calendarYear}년 ${calendarMonth + 1}월`;

      const gridEl = document.getElementById('calendar-grid-days');
      const firstDayOfWeek = new Date(calendarYear, calendarMonth, 1).getDay();
      const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();

      const _n = new Date(); const todayStr = `${_n.getFullYear()}-${String(_n.getMonth() + 1).padStart(2, '0')}-${String(_n.getDate()).padStart(2, '0')}`;

      let cellsHtml = '';
      for (let i = 0; i < firstDayOfWeek; i++) {
        cellsHtml += `<div class="min-h-[112px] bg-slate-50/60 p-2"></div>`;
      }

      for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayJobs = state.jobs.filter(j => !isTrashed(j) && j.deadline === dateStr);
        const isToday = dateStr === todayStr;
        const dayOfWeek = (firstDayOfWeek + day - 1) % 7;
        const numColor = dayOfWeek === 0 ? 'text-rose-600' : dayOfWeek === 6 ? 'text-sky-600' : 'text-slate-700';

        cellsHtml += `
          <div data-date="${dateStr}" onclick="selectCalendarDay('${dateStr}')" class="min-h-[112px] p-2 flex flex-col gap-1 transition ${selectedCalDate === dateStr ? 'cal-sel' : ''} ${isToday ? 'bg-indigo-50/50' : 'bg-white hover:bg-slate-50/70'}">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold ${isToday ? 'bg-indigo-600 text-white w-5 h-5 rounded-full flex items-center justify-center' : numColor}">${day}</span>
              ${isToday ? '<span class="cal-todaytxt text-[9px] font-extrabold text-indigo-600">TODAY</span>' : ''}
            </div>
            <div class="cal-dots flex-wrap gap-0.5 items-center">${dayJobs.map(j => scaleDot(j, 9, 'm-0.5')).join('')}${dayJobs.length > 3 ? `<span class="text-[9px] font-bold text-slate-500">${dayJobs.length}</span>` : ''}</div>
            <div class="cal-scroll space-y-1 mt-0.5 overflow-y-auto max-h-[82px]">
              ${dayJobs.map(job => {
                const pillStyle = job.status === '제출완료'
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : job.status === '수정중'
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-slate-100 text-slate-800 border-slate-300';
                return `
                  <button onclick="event.stopPropagation(); openJobFromCalendar('${job.id}')" title="${escapeHtml(job.company)} - ${escapeHtml(job.role)} (${job.status})" class="cal-pill w-full text-left px-1.5 py-1 rounded border text-[10px] font-bold truncate hover:opacity-80 transition block ${pillStyle}">
                    ${scaleDot(job, 8, 'mr-1 align-middle')}${dateStr < todayStr ? '[마감] ' : ''}${escapeHtml(job.company)}
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }

      gridEl.innerHTML = cellsHtml;
      renderCalendarDayDetail();

      const upcomingEl = document.getElementById('calendar-upcoming-list');
      const sortedJobs = state.jobs.filter(j => !isTrashed(j)).sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''));
      const todayDate = new Date(todayStr + 'T00:00:00');

      upcomingEl.innerHTML = sortedJobs.map(job => {
        const targetDate = new Date(`${job.deadline}T00:00:00`);
        const diffDays = Math.round((targetDate - todayDate) / (1000 * 60 * 60 * 24));
        const dDayText = isNaN(diffDays) ? '일정미정'
          : diffDays === 0 ? 'D-DAY'
          : diffDays > 0 ? `D-${diffDays}`
          : `마감지남`;
        const dDayBadge = diffDays <= 5 && diffDays >= 0
          ? 'bg-rose-600 text-white'
          : diffDays > 5
          ? 'bg-indigo-100 text-indigo-700'
          : 'bg-slate-200 text-slate-600';

        const statusBadge = job.status === '제출완료' ? 'bg-emerald-100 text-emerald-700'
          : job.status === '수정중' ? 'bg-amber-100 text-amber-700'
          : 'bg-slate-100 text-slate-600';

        return `
          <div onclick="openJobFromCalendar('${job.id}')" class="p-3 rounded-xl border border-slate-200 hover:border-indigo-400 cursor-pointer transition bg-slate-50/50 hover:bg-white space-y-1.5">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${dDayBadge}">${dDayText}</span>
              <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${statusBadge}">${job.status}</span>
            </div>
            <div>
              <h4 class="font-bold text-xs text-slate-900">${scaleDot(job, 9, 'mr-1.5 align-middle')}${escapeHtml(job.company)}</h4>
              <p class="text-[11px] text-slate-500 truncate">${escapeHtml(job.role)}</p>
            </div>
            <div class="text-[10px] text-slate-400 font-medium flex items-center justify-between pt-0.5">
              <span>마감일: ${escapeHtml(job.deadline)}</span>
              <span class="text-indigo-600 font-bold">자소서 열기 →</span>
            </div>
          </div>
        `;
      }).join('');
    }

    // ==========================================
    // 🖼️ JD 보기 방식 전환 (이미지로 보기 vs 원문으로 보기)
    // ==========================================
    function setJdViewMode(mode) {
      state.jdViewMode = mode;
      saveState();
      renderCenterPanel();
    }

    function compressImageFile(file, maxW = 1600) {
      return new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onerror = reject;
        fr.onload = () => {
          const img = new Image();
          img.onerror = () => resolve(fr.result);
          img.onload = () => {
            const scale = Math.min(1, maxW / img.width);
            const c = document.createElement('canvas');
            c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            resolve(c.toDataURL('image/jpeg', 0.82));
          };
          img.src = fr.result;
        };
        fr.readAsDataURL(file);
      });
    }

    async function setJdImageFromFile(file) {
      const job = getCurrentJob();
      if (!job || !file) return;
      job.jdImageData = await compressImageFile(file);
      job.jdImageData && (state.jdViewMode = 'image');
      saveState();
      renderCenterPanel();
      showToast('📷 JD 이미지를 등록했어요. [🔍 원문 분석]을 누르면 글자로 정리해요.', 'success');
    }

    function handleJdImageUpload(event) {
      const file = event.target.files?.[0];
      if (file) setJdImageFromFile(file);
      event.target.value = '';
    }

    document.addEventListener('paste', (e) => {
      const items = [...(e.clipboardData?.items || [])];
      const img = items.find(i => i.type.startsWith('image/'));
      if (!img) return;
      const hasText = items.some(i => i.type === 'text/plain');
      const tag = (e.target.tagName || '').toLowerCase();
      // 글자 입력칸에 글자를 붙여넣는 경우는 건드리지 않음 (이미지만 있을 때만 가로챔)
      if ((tag === 'input' || tag === 'textarea') && hasText) return;
      if (!getCurrentJob()) { showToast('먼저 왼쪽 목록에서 공고를 선택해 주세요.', 'error'); return; }
      e.preventDefault();
      setJdImageFromFile(img.getAsFile());
    });

    async function pasteJdImageFromClipboard() {
      if (!getCurrentJob()) { alert('먼저 왼쪽 목록에서 공고를 선택해 주세요.'); return; }
      try {
        if (!navigator.clipboard?.read) throw new Error('unsupported');
        const clips = await navigator.clipboard.read();
        for (const c of clips) {
          const t = c.types.find(x => x.startsWith('image/'));
          if (t) { const blob = await c.getType(t); await setJdImageFromFile(new File([blob], 'paste.png', { type: t })); return; }
        }
        alert('클립보드에 이미지가 없어요. 공고 화면을 캡처(Win+Shift+S)해서 복사한 뒤 다시 눌러 주세요.');
      } catch (err) {
        alert('브라우저가 클립보드 읽기를 막았어요. 화면 아무 곳이나 클릭한 뒤 Ctrl+V를 눌러 붙여넣어 주세요.');
      }
    }

    async function analyzeJdOriginal() {
      const job = getCurrentJob();
      if (!job) { alert('왼쪽 목록에서 공고를 먼저 선택해 주세요.'); return; }
      if (!state.apiKey || state.apiKey.trim().length <= 10) {
        alert('Gemini API 키가 필요해요. [API 연결]에서 키를 입력해 주세요.');
        if (typeof openApiKeyModal === 'function') openApiKeyModal();
        return;
      }
      const hasImg = !!job.jdImageData;
      const src = job.jdRawOriginal || job.jdRaw || '';
      if (!hasImg && src.trim().length < 30) { alert('분석할 내용이 없어요. JD 이미지를 올리거나 [원문 수정]에서 공고 내용을 붙여넣어 주세요.'); return; }
      const btn = document.getElementById('btn-analyze-jd');
      btn.disabled = true; btn.textContent = '⏳ 분석 중...';
      try {
        const prompt = `아래는 채용공고 ${hasImg ? '캡처 이미지와 ' : ''}페이지에서 수집한 텍스트입니다. 메뉴, 광고, 다른 공고 추천, 회사 소개 푸터 등 이 공고와 무관한 내용이 섞여 있을 수 있습니다.
[기업/직무] ${job.company} / ${job.role}
[수집 텍스트]
${src.slice(0, 20000)}

할 일: ${hasImg ? '이미지 속 글자를 모두 읽고(OCR), 텍스트와 합쳐서 ' : ''}"이 공고 하나"에 해당하는 내용만 남겨 정리하세요.
- 원문 표현을 그대로 쓰고 요약·창작·추측 금지. 없는 항목은 만들지 마세요.
- 형식: 항목마다 한 줄 "[모집부문]" "[담당업무]" "[자격요건]" "[우대사항]" "[근무조건]" "[전형절차]" "[접수기간]" "[자소서문항]" 처럼 대괄호 제목 뒤에 줄바꿈으로 내용을 적으세요. 공고에 있는 항목만 포함하세요.
- 자기소개서 문항이 공고에 적혀 있으면 essay_questions 에 문항 원문(글자수 제한 포함)을 담고, 없으면 빈 배열.
JSON 만 출력: {"jd_clean": "정리된 공고 본문", "essay_questions": ["문항 원문 (700자)"]}`;
        const model = state.geminiModel || 'gemini-3.5-flash-lite';
        const parts = [{ text: prompt }];
        if (hasImg) {
          const m = job.jdImageData.match(/^data:(.*?);base64,(.*)$/);
          if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
        }
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(state.apiKey.trim())}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.1, responseMimeType: 'application/json' } })
        });
        if (!res.ok) { let m = '요청 실패 (' + res.status + ')'; try { m = (await res.json()).error?.message || m; } catch (e) {} throw new Error(m); }
        const data = await res.json();
        const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').replace(/```json|```/g, '');
        const out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
        const clean = (out.jd_clean || '').trim();
        if (clean.length < 30) throw new Error('공고 내용을 찾지 못했어요. 더 선명한 이미지를 올리거나 원문을 직접 붙여넣어 주세요.');
        if (!job.jdRawOriginal) job.jdRawOriginal = job.jdRaw || '';
        job.jdRaw = clean;
        job.jdHighlightedHtml = null;
        job.jdCleaned = true;
        const qs = (out.essay_questions || []).map(q => String(q).trim()).filter(Boolean);
        if (qs.length && !(job.manualQuestions || '').trim()) job.manualQuestions = qs.map((q, i) => `${i + 1}. ${q}`).join('\n');
        state.jdViewMode = 'text';
        saveState();
        renderCenterPanel();
        showToast('✅ 이 공고 내용만 정리했어요' + (qs.length ? ` · 자소서 문항 ${qs.length}개 발견` : ''), 'success');
      } catch (err) {
        alert('원문 분석에 실패했어요.\n' + (err.message || err));
      } finally {
        btn.disabled = false; btn.textContent = '🔍 원문 분석 (AI 정리)';
      }
    }

    function restoreJdOriginal() {
      const job = getCurrentJob();
      if (!job || !job.jdRawOriginal) return;
      job.jdRaw = job.jdRawOriginal; job.jdRawOriginal = null; job.jdCleaned = false; job.jdHighlightedHtml = null;
      saveState(); renderCenterPanel();
      showToast('수집 원본으로 되돌렸어요.');
    }

    function removeUploadedJdImage() {
      const job = getCurrentJob();
      if (!job) return;
      job.jdImageData = null;
      saveState();
      renderCenterPanel();
      showToast('캡처 이미지가 삭제되었습니다.');
    }

    function parseJdSectionsForVisualCard(rawText) {
      const lines = (rawText || '').split('\n');
      const sections = [];
      let current = { title: '공고 개요', items: [] };

      lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) return;
        const headerMatch = trimmed.match(/^\[(.*?)\]$/);
        if (headerMatch) {
          if (current.items.length > 0) sections.push(current);
          current = { title: headerMatch[1], items: [] };
        } else {
          current.items.push(trimmed);
        }
      });
      if (current.items.length > 0) sections.push(current);
      return sections;
    }

    function getSectionVisualStyle(title) {
      if (title.includes('담당') || title.includes('업무')) {
        return { icon: '📌', badge: 'bg-indigo-600 text-white', border: 'border-indigo-200' };
      }
      if (title.includes('자격')) {
        return { icon: '✅', badge: 'bg-emerald-600 text-white', border: 'border-emerald-200' };
      }
      if (title.includes('우대')) {
        return { icon: '🌟', badge: 'bg-amber-500 text-white', border: 'border-amber-200' };
      }
      if (title.includes('전형') || title.includes('절차')) {
        return { icon: '🔄', badge: 'bg-purple-600 text-white', border: 'border-purple-200' };
      }
      if (title.includes('근무')) {
        return { icon: '📍', badge: 'bg-slate-700 text-white', border: 'border-slate-200' };
      }
      return { icon: '🏢', badge: 'bg-slate-800 text-white', border: 'border-slate-200' };
    }

    function renderVisualPosterCards(job) {
      const sections = parseJdSectionsForVisualCard(getJdDisplayText(job).text);
      let summaryLocation = '공고 본문 참고';
      let summaryType = '정규직 (신입/경력)';

      sections.forEach(sec => {
        if (sec.title.includes('근무')) {
          const locLine = sec.items.find(i => i.includes('근무지'));
          if (locLine) summaryLocation = locLine.replace(/^[-•*]\s*근무지\s*:\s*/, '');
          const typeLine = sec.items.find(i => i.includes('근무형태'));
          if (typeLine) summaryType = typeLine.replace(/^[-•*]\s*근무형태\s*:\s*/, '');
        }
      });

      const headerBannerHtml = `
        <div class="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-5 shadow-md space-y-3">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-extrabold tracking-wider uppercase bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 px-2.5 py-0.5 rounded-full">
              RECRUITMENT NOTICE
            </span>
            <span class="text-[11px] font-bold text-amber-300">마감 ~${escapeHtml(job.deadline)}</span>
          </div>
          <div>
            <p class="text-xs font-semibold text-indigo-300">${escapeHtml(job.company)}</p>
            <h3 class="text-base font-extrabold text-white mt-0.5 leading-snug">${escapeHtml(job.role)}</h3>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[11px]">
            <div class="bg-white/5 rounded-lg p-2">
              <span class="text-slate-400 block text-[10px]">고용형태</span>
              <strong class="text-slate-100 font-semibold">${escapeHtml(summaryType)}</strong>
            </div>
            <div class="bg-white/5 rounded-lg p-2">
              <span class="text-slate-400 block text-[10px]">근무위치</span>
              <strong class="text-slate-100 font-semibold truncate block">${escapeHtml(summaryLocation)}</strong>
            </div>
          </div>
        </div>
      `;

      const sectionCardsHtml = sections.map(sec => {
        const st = getSectionVisualStyle(sec.title);
        if (sec.title.includes('전형') || sec.title.includes('절차')) {
          const steps = sec.items[0].split('>').map(s => s.trim()).filter(Boolean);
          const extraNotes = sec.items.slice(1);
          return `
            <div class="bg-white rounded-xl border ${st.border} p-4 shadow-sm space-y-2.5">
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold px-2.5 py-0.5 rounded-md ${st.badge}">${st.icon} ${escapeHtml(sec.title)}</span>
              </div>
              <div class="flex items-center flex-wrap gap-1.5 pt-1">
                ${steps.map((step, i) => `
                  <span class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-purple-50 text-purple-900 border border-purple-200">${escapeHtml(step)}</span>
                  ${i < steps.length - 1 ? '<span class="text-slate-400 font-bold text-xs">➔</span>' : ''}
                `).join('')}
              </div>
              ${extraNotes.length > 0 ? `<div class="text-[11px] text-slate-500 pt-1">${extraNotes.map(n => escapeHtml(n)).join('<br/>')}</div>` : ''}
            </div>
          `;
        }

        return `
          <div class="bg-white rounded-xl border ${st.border} p-4 shadow-sm space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold px-2.5 py-0.5 rounded-md ${st.badge}">${st.icon} ${escapeHtml(sec.title)}</span>
              <span class="text-[10px] text-slate-400 font-medium">${sec.items.length}개 항목</span>
            </div>
            <ul class="space-y-2 pt-0.5">
              ${sec.items.map(line => {
                const isBullet = /^[-•*]/.test(line);
                const cleanLine = line.replace(/^[-•*]\s*/, '');
                if (isBullet) {
                  return `
                    <li class="flex items-start gap-2 text-xs text-slate-800 leading-relaxed bg-slate-50/80 px-3 py-2 rounded-lg border border-slate-100">
                      <span class="text-indigo-600 font-extrabold mt-0.5">•</span>
                      <span>${escapeHtml(cleanLine)}</span>
                    </li>
                  `;
                }
                return `<li class="text-xs text-slate-700 leading-relaxed">${escapeHtml(cleanLine)}</li>`;
              }).join('')}
            </ul>
          </div>
        `;
      }).join('');

      return headerBannerHtml + sectionCardsHtml;
    }

    // ==========================================
    // 🧭 인터랙티브 단계별 사용가이드 (7단계)
    // ==========================================
    const GUIDE_STEPS = [
      {
        title: '1단계: 내 경험 창고(STAR) 정리하기',
        targetId: 'tab-exp',
        tab: 'jobs',
        desc: '모든 자소서의 재료가 되는 내 경험(인턴, 팝업 기획, 대외활동 등)을 S(상황)·A(행동)·R(성과) 구조로 등록하고 언제든 수정하는 공간입니다.',
        tip: '아래 [⚡ 직접 실행해보기]를 누르면 내 경험 창고 탭을 직접 열어 실제 경험 카드를 보여드립니다.',
        tryLabel: '⚡ 경험 창고 탭 열어보기',
        action: () => { switchMainTab('exp'); }
      },
      {
        title: '2단계: 링크 하나로 새 공고 자동 등록 (로그인 재개 지원)',
        targetId: 'btn-new-job',
        tab: 'jobs',
        desc: '우측 상단 [+ 새 공고 등록]에 채용공고 URL만 넣으면 JD 분석·기업 동향·자소서 초안까지 한 번에 자동 작성됩니다. 로그인이 필요한 사이트는 로그인 완료 후 바로 이어서 진행됩니다.',
        tip: '수집 중 문제가 생기면 실패 사유가 알림창으로 명확히 안내됩니다.',
        tryLabel: '⚡ 새 공고 링크 등록창 열어보기',
        action: () => { switchMainTab('jobs'); openNewJobModal('url'); }
      },
      {
        title: '3단계: 채용 일정 캘린더로 전체 마감일 관리',
        targetId: 'tab-calendar',
        tab: 'jobs',
        desc: '상단 [📅 채용 일정 캘린더] 탭을 누르면 월간 달력과 D-Day 타임라인에서 모든 공고의 마감일과 작성 상태(작성전·수정중·제출완료)를 한눈에 관리할 수 있습니다.',
        tip: '달력 속 공고 배지를 클릭하면 해당 공고의 자소서 에디터로 즉시 이동합니다.',
        tryLabel: '⚡ 채용 일정 캘린더 열어보기',
        action: () => { switchMainTab('calendar'); }
      },
      {
        title: '4단계: JD 이미지로 보기 ↔ 원문으로 보기 전환',
        targetId: 'jd-view-switcher',
        tab: 'jobs',
        desc: '줄글이 답답할 때는 [🖼️ 이미지로 보기]로 채용 포스터 카드나 공고 캡처 이미지를 보고, 문장에 형광펜을 칠하고 싶을 때는 [📄 원문으로 보기]로 전환할 수 있습니다.',
        tip: '원문 모드에서 형광펜으로 칠해둔 핵심 구절은 다시 열어도 그대로 남아 있어 공고를 빠르게 훑어볼 수 있습니다.',
        tryLabel: '⚡ [📄 원문으로 보기]로 전환해보기',
        action: () => {
          switchMainTab('jobs');
          closeAllModalsExceptGuide();
          setJdViewMode('text');
        }
      },
      {
        title: '5단계: 기업 6개월 동향·연봉·복지 리포트',
        targetId: 'research-accordion-box',
        tab: 'jobs',
        desc: '접이식 [Gemini 기업 6개월 동향 리포트]를 펼치면 최근 뉴스·사업 방향·신입 초봉·평균 연봉·성과급·주요 복지 정보와 출처 링크를 확인할 수 있으며, 우측 [✨ 특화 지침]에는 이 공고만의 공략 전략이 자동 생성됩니다.',
        tip: '아래 버튼을 누르면 접혀 있던 기업 동향 및 연봉·복지 리포트가 실제로 펼쳐집니다.',
        tryLabel: '⚡ 기업 동향·연봉·복지 리포트 펼쳐보기',
        action: () => {
          switchMainTab('jobs');
          closeAllModalsExceptGuide();
          isResearchExpanded = true;
          renderCenterPanel();
        }
      },
      {
        title: '6단계: Claude 에게 자소서 맡기기',
        targetId: 'btn-claude-prompt',
        tab: 'jobs',
        desc: 'RUN 으로 문항을 만든 뒤 [📋 Claude 프롬프트]를 누르면 공고·경험 창고·공통 지침·기업 동향이 담긴 프롬프트가 만들어집니다. Claude 채팅에 붙여넣으면 공고 분석 → 경험 배정 → 초안 → 확인 목록이 나옵니다.',
        tip: 'Claude 답변의 JSON 을 오른쪽 칸에 붙여넣고 저장하면 자동 검사가 돌고, 고칠 점이 있으면 수정 요청문을 복사해 같은 채팅에 붙이면 됩니다.',
        tryLabel: '⚡ Claude 프롬프트 창 열어보기',
        action: () => { switchMainTab('jobs'); closeAllModalsExceptGuide(); openClaudePromptModal(); }
      },
      {
        title: '7단계: 버전 히스토리 비교 & 복원',
        targetId: 'btn-history-modal',
        tab: 'jobs',
        desc: '직접 저장하거나 Claude 초안을 붙여넣을 때마다 v1, v2, v3... 버전이 자동으로 누적됩니다. 수정하다가 이전 버전이 더 마음에 들면 언제든 클릭 한 번으로 복원할 수 있습니다.',
        tip: '좌/중/우 패널 사이의 세로 경계선을 마우스로 드래그해 각 칸의 너비도 내 모니터에 맞게 조절해 보세요!',
        tryLabel: '⚡ 버전 히스토리 창 열어보기',
        action: () => {
          switchMainTab('jobs');
          closeAllModalsExceptGuide();
          openHistoryModal();
        }
      }
    ];

    function closeAllModalsExceptGuide() {
      ['eval-modal', 'api-key-modal', 'global-prompt-modal', 'specialized-prompt-modal', 'history-modal', 'new-job-modal', 'exp-modal', 'error-alert-modal'].forEach(id => {
        document.getElementById(id).classList.add('hidden');
      });
    }

    function clearGuideSpotlight() {
      document.querySelectorAll('.guide-spotlight').forEach(el => el.classList.remove('guide-spotlight'));
    }

    function startInteractiveGuide(stepIdx = 0) {
      currentGuideStep = stepIdx;
      document.getElementById('guide-backdrop').classList.remove('hidden');
      document.getElementById('guide-card').classList.remove('hidden');
      renderGuideStep();
    }

    function closeInteractiveGuide() {
      clearGuideSpotlight();
      document.getElementById('guide-backdrop').classList.add('hidden');
      document.getElementById('guide-card').classList.add('hidden');
    }

    function renderGuideStep() {
      clearGuideSpotlight();
      const step = GUIDE_STEPS[currentGuideStep];
      if (!step) return;

      if (step.tab === 'jobs') switchMainTab('jobs');

      document.getElementById('guide-step-badge').textContent = `STEP ${currentGuideStep + 1} / ${GUIDE_STEPS.length}`;
      document.getElementById('guide-step-title').textContent = step.title;
      document.getElementById('guide-step-desc').textContent = step.desc;
      document.getElementById('guide-step-tip').textContent = step.tip;
      document.getElementById('guide-try-btn').textContent = step.tryLabel;

      document.getElementById('guide-prev-btn').disabled = currentGuideStep === 0;
      document.getElementById('guide-prev-btn').classList.toggle('opacity-40', currentGuideStep === 0);
      document.getElementById('guide-next-btn').textContent = currentGuideStep === GUIDE_STEPS.length - 1 ? '완료 ✔' : '다음 ▶';

      const targetEl = document.getElementById(step.targetId);
      if (targetEl) {
        targetEl.classList.add('guide-spotlight');
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    function executeGuideDemoAction() {
      const step = GUIDE_STEPS[currentGuideStep];
      if (step && step.action) {
        clearGuideSpotlight();
        step.action();
      }
    }

    function prevGuideStep() {
      if (currentGuideStep > 0) {
        closeAllModalsExceptGuide();
        currentGuideStep--;
        renderGuideStep();
      }
    }

    function nextGuideStep() {
      closeAllModalsExceptGuide();
      if (currentGuideStep < GUIDE_STEPS.length - 1) {
        currentGuideStep++;
        renderGuideStep();
      } else {
        closeInteractiveGuide();
      }
    }

    // ==========================================
    // ⚖️ 현직 서류 평가관 냉정 심사
    // ==========================================
    function normalizeEvalResult(raw, q, draft) {
      const txt = (v) => typeof v === 'string' ? v : (v && typeof v === 'object' ? (v.text || v.comment || v.question || v.reason || JSON.stringify(v)) : String(v ?? ''));
      const arr = (v) => (Array.isArray(v) ? v : (v ? [v] : [])).map(txt).filter(Boolean);
      const criteria = (Array.isArray(raw.criteria) ? raw.criteria : []).map((c, i) => ({
        name: txt(c.name) || `${i + 1}번 항목`,
        score: Math.max(0, Number(c.score) || 0),
        max: Number(c.max) || 25,
        rubric: txt(c.rubric),
        comment: txt(c.comment)
      }));
      let total = Number(raw.total_score);
      if (!isFinite(total) || total <= 0) total = criteria.reduce((a, c) => a + c.score, 0);
      total = Math.min(100, Math.round(total));
      return {
        total_score: total,
        verdict: txt(raw.verdict) || (total >= 80 ? '서류 합격권' : total >= 70 ? '보완 후 지원 권장' : '재작성 권장'),
        one_line_comment: txt(raw.one_line_comment) || '평가 결과를 확인해 주세요.',
        scoring_basis_summary: txt(raw.scoring_basis_summary) || `현재 글자수 ${draft.length}자 / 제한 ${q.limit}자`,
        criteria,
        strengths: arr(raw.strengths),
        weaknesses: arr(raw.weaknesses),
        sentence_rewrites: (Array.isArray(raw.sentence_rewrites) ? raw.sentence_rewrites : []).map(r => ({ before: txt(r.before), after: txt(r.after), reason: txt(r.reason) })).filter(r => r.before || r.after),
        interview_questions: arr(raw.interview_questions),
        auto_fix_instruction: txt(raw.auto_fix_instruction)
      };
    }

    async function runEvaluatorAudit() {
      if (isEvaluating) return;
      const job = getCurrentJob();
      const q = getCurrentQuestion();
      const currentDraft = document.getElementById('essay-textarea').value.trim();

      if (!currentDraft || currentDraft.length < 30) {
        return showToast('⚠️ 심사할 자소서 본문이 너무 짧습니다. 먼저 초안을 작성해 주세요!', 'error');
      }

      const btn = document.getElementById('btn-evaluator-audit');
      const originalHtml = btn.innerHTML;
      btn.innerHTML = `<span class="animate-spin">⏳</span> 현직 평가관 채점 중...`;
      btn.disabled = true;
      isEvaluating = true;

      try {
        let evalResult = null;
        const highlightedText = extractHighlightedSnippets(job);

        if (state.apiKey && state.apiKey.trim().length > 10) {
          const model = state.geminiModel || 'gemini-3.5-flash-lite';
          const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(state.apiKey.trim())}`;

          const evalPrompt = `
당신은 대한민국 대기업 및 유망 중견기업(소비재/뷰티/커머스/서비스)의 10년 차 현직 인사팀 서류 평가관이자 실무 팀장입니다.
지원자의 자기소개서를 아래 [4대 절대 채점 루브릭(총 100점)]에 따라 냉정하고 객관적으로 평가하세요.

[평가 대상 공고]
- 기업명 / 직무: ${job.company} / ${job.role}
- 채용공고 원문(JD): ${getJdDisplayText(job).text.slice(0, 9000)}
- 지원자가 형광펜으로 강조한 핵심 JD 문장: ${highlightedText || '없음'}
- 기업 최근 6개월 동향: ${JSON.stringify(job.research || {}).slice(0, 2500)}
- 문항 질문: ${q.question} (글자수 제한: 공백 포함 ${q.limit}자)

[지원자 제출 자소서 본문 (현재 글자수: ${currentDraft.length}자)]
${currentDraft}

[반드시 아래 JSON 스키마로만 응답]
{
  "total_score": 82,
  "verdict": "서류 합격권 (보완 시 최상위권)",
  "one_line_comment": "평가관 한줄 총평",
  "scoring_basis_summary": "이번 심사에서 적용된 핵심 근거 요약",
  "criteria": [
    {"name": "1. 문항 의도 및 두괄식 전달력", "score": 21, "max": 25, "rubric": "소제목 핵심 요약 + 첫 문장 결론 제시 + 문단 가독성", "comment": "구체적 채점 근거"},
    {"name": "2. 직무(JD) 적합성 및 기업 이해도", "score": 20, "max": 25, "rubric": "JD 담당업무 키워드 매칭 + 기업 최근 6개월 동향 연결", "comment": "구체적 채점 근거"},
    {"name": "3. 경험의 구체성 및 정량적 성과(STAR)", "score": 22, "max": 25, "rubric": "S→A→R 논리 구조 + 문제해결 액션 디테일 + 정량 수치", "comment": "구체적 채점 근거"},
    {"name": "4. 진정성 및 표현력·분량 준수", "score": 19, "max": 25, "rubric": "AI 상투어 배제 + 현업 용어 + 글자수 85~98% 충족", "comment": "구체적 채점 근거"}
  ],
  "strengths": ["강점 1", "강점 2"],
  "weaknesses": ["약점 1", "약점 2"],
  "sentence_rewrites": [
    {"before": "원문 문장", "after": "수정 제안 문장", "reason": "수정이 필요한 이유"}
  ],
  "interview_questions": ["예상 꼬리질문 1", "예상 꼬리질문 2"],
  "auto_fix_instruction": "AI 에디터에게 전달할 구체적 수정 지시문"
}
`;
          let raw;
          try { raw = await geminiCall(evalPrompt, { json: true, label: '✍️ 자소서 에디터 › 평가관 채점', ctx: window.__curCtx && window.__curCtx() }); }
          catch (e1) { raw = await geminiCall(evalPrompt, { json: true, label: '✍️ 자소서 에디터 › 평가관 채점 (자동 재시도)', ctx: window.__curCtx && window.__curCtx() }); }   // 한 번 더 재시도
          evalResult = normalizeEvalResult(raw, q, currentDraft);
        } else {
          await new Promise(r => setTimeout(r, 750));
          evalResult = buildDemoEvaluationReport(currentDraft, job, q, highlightedText);
        }

        q.lastEvaluation = evalResult;
        saveState();
        // 채점 중 표시로 바뀐 버튼(점수 배지 포함)을 먼저 원래대로 되돌린 뒤 배지를 갱신해야 함
        btn.innerHTML = originalHtml;
        btn.disabled = false;
        updateEvalBadges();
        openEvaluationModal();

      } catch (err) {
        showToast(`평가관 심사 중 오류: ${err.message}`, 'error');
        if (!/API|키|quota|429/i.test(err.message || '') ) {} 
      } finally {
        btn.innerHTML = originalHtml;
        btn.disabled = false;
        isEvaluating = false;
        updateEvalBadges();
      }
    }

    function buildDemoEvaluationReport(draft, job, q, highlightedText) {
      const charRatio = Math.round((draft.length / q.limit) * 100);
      const isShort = charRatio < 75;
      const score = isShort ? 68 : 83;
      return {
        total_score: score,
        verdict: isShort ? '보류 (분량 부족 및 보완 필요)' : '서류 합격권 (80점대 중반)',
        one_line_comment: isShort
          ? `현재 글자 수가 제한(${q.limit}자)의 ${charRatio}% 수준으로 짧아 역량을 충분히 어필하지 못하고 있습니다. 구체적 실행 과정을 보강해야 합니다.`
          : `${job.company}의 최근 사업 방향과 본인의 정량적 성과(180% 증가, 115% 달성)를 매끄럽게 연결했으나, 입사 후 첫 3개월 실행 계획이 조금 더 구체화되면 최상위권 합격이 가능합니다.`,
        scoring_basis_summary: `채점 기준: ① 문항·두괄식(25점) + ② JD·기업동향 적합성(25점) + ③ STAR 구체성·수치(25점) + ④ 표현력·분량 85~98% 준수(25점) 합산 | 현재 글자수 비율: ${charRatio}% (${draft.length}/${q.limit}자)${highlightedText ? ' | 형광펜 강조 JD 문장 대조 반영됨' : ''}`,
        criteria: [
          {
            name: '1. 문항 의도 및 두괄식 전달력',
            score: 22,
            max: 25,
            rubric: '첫 줄 소제목 요약(10점) + 첫 문장 결론 제시(10점) + 문단 호흡·가독성(5점)',
            comment: '소제목과 첫 문장에서 핵심 결론을 명확히 제시하여 바쁜 평가관도 5초 만에 핵심 역량을 파악할 수 있습니다.'
          },
          {
            name: '2. 직무(JD) 적합성 및 기업 이해도',
            score: 21,
            max: 25,
            rubric: 'JD 담당업무·자격요건 키워드 매칭(15점) + 기업 최근 6개월 동향 연결(10점)',
            comment: `${job.company}의 핵심 사업 키워드를 자연스럽게 녹여냈으나, JD 우대사항의 데이터 분석 툴 활용 근거가 한 줄 더 보강되면 좋습니다.`
          },
          {
            name: '3. 경험의 구체성 및 정량적 성과(STAR)',
            score: isShort ? 15 : 22,
            max: 25,
            rubric: 'S→A→R 논리 인과관계(10점) + 행동(Action) 디테일(8점) + 정량 수치(7점)',
            comment: '수치 성과(180%, 64%)는 매우 매력적이나, 그 성과를 만들기 위해 어떤 가설을 세우고 수정했는지(Action의 디테일)가 조금 더 드러나야 합니다.'
          },
          {
            name: '4. 진정성 및 표현력·분량 준수',
            score: isShort ? 10 : 18,
            max: 25,
            rubric: 'AI 상투어·미사여구 배제(10점) + 현업 언어 구사(8점) + 글자수 85~98% 충족(7점)',
            comment: `현재 공백 포함 ${draft.length}자(제한 대비 ${charRatio}%)입니다. 마지막 문장의 포부 표현을 추상적 다짐 대신 구체적 액션으로 바꾸는 것을 권장합니다.`
          }
        ],
        strengths: [
          '추상적인 성격 장점 나열 대신 실제 현장에서 고객 행동 변화를 이끌어낸 수치 성과(180% 증가 등)를 전면에 배치함',
          `${job.company}의 최신 비즈니스 맥락과 지원자의 경험을 억지스럽지 않게 연결함`
        ],
        weaknesses: [
          '문제 해결 과정(Action)에서 "기획하여 끌어올린 경험이 있습니다"로 요약되어, 구체적으로 어떤 시행착오와 데이터 판단을 거쳤는지 설명이 생략됨',
          '입사 후 포부 문장이 "극대화하는 마케터가 되겠습니다"라는 다소 일반적인 다짐으로 마무리됨'
        ],
        sentence_rewrites: [
          {
            before: '입사 후에도 고객 반응 데이터를 실시간으로 분석하고 빠르게 콘텐츠를 개선하여 신규 고객 전환율을 극대화하는 마케터가 되겠습니다.',
            after: `입사 후에는 초기 3개월간 ${job.company}의 핵심 타겟별 숏폼 이탈 구간 데이터를 분석하고, 주간 단위 A/B 테스트를 통해 상세페이지·캠페인 전환율을 즉각 끌어올리는 실행형 마케터로 기여하겠습니다.`,
            reason: '추상적인 포부 대신 입사 직후 실행할 구체적 방법론(A/B 테스트, 이탈 구간 분석)을 제시해 실무 준비도를 증명'
          }
        ],
        interview_questions: [
          `방문객 수를 180% 늘렸다고 했는데, 이벤트 참여자가 실제 구매나 브랜드 팬덤 전환으로 이어진 비율은 어떻게 측정했나요?`,
          `우리 회사(${job.company})의 현재 마케팅 캠페인 중 가장 아쉽다고 느낀 점 하나와 본인이 담당자라면 어떻게 바꿀지 말씀해 주세요.`
        ],
        auto_fix_instruction: `평가관 피드백을 반영해 다음 3가지를 수정해줘: 1) 경험의 문제 해결(Action) 단계에서 데이터 판단 근거와 구체적 실행 디테일을 보강하고, 2) 마지막 입사 후 포부를 추상적 다짐 대신 A/B 테스트·전환율 개선 등 구체적 실무 액션으로 바꾸며, 3) 전체 분량을 공백 포함 ${Math.round(q.limit * 0.92)}자 내외로 맞춰줘.`
      };
    }

    function updateEvalBadges() {
      const q = getCurrentQuestion();
      const scoreBadge = document.getElementById('last-eval-score-badge');
      const viewLastBtn = document.getElementById('btn-view-last-eval');
      if (q && q.lastEvaluation) {
        scoreBadge.textContent = `${q.lastEvaluation.total_score}점`;
        scoreBadge.classList.remove('hidden');
        viewLastBtn.classList.remove('hidden');
      } else {
        scoreBadge.classList.add('hidden');
        viewLastBtn.classList.add('hidden');
      }
    }

    function openEvaluationModal() {
      const job = getCurrentJob();
      const q = getCurrentQuestion();
      const ev = q?.lastEvaluation;
      if (!ev) return;

      document.getElementById('eval-target-info').textContent = `${job.company} · ${job.role} | ${q.title}`;
      const badge = document.getElementById('eval-verdict-badge');
      badge.textContent = `${ev.verdict} (${ev.total_score}점 / 100점)`;
      badge.className = ev.total_score >= 80
        ? 'text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500 text-white'
        : ev.total_score >= 70
        ? 'text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500 text-white'
        : 'text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-rose-500 text-white';

      const body = document.getElementById('eval-modal-body');
      body.innerHTML = `
        <div class="bg-slate-800 text-slate-100 rounded-xl p-4 shadow-sm space-y-2">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <span class="text-xs font-bold text-amber-400 flex items-center gap-1.5">📐 평가관 채점 방식 및 감점 루브릭 안내</span>
            <span class="text-[11px] bg-white/10 px-2.5 py-0.5 rounded text-slate-300">100점 만점 (4대 영역 × 각 25점)</span>
          </div>
          <p class="text-xs text-slate-300 leading-relaxed">
            본 채점은 실제 대기업·중견기업 인사팀 및 실무 팀장의 서류 평가 기준표(Rubric)를 기반으로 <strong>① JD 원문 키워드 매칭률</strong>, <strong>② 형광펜 강조 핵심 구절 반영 여부</strong>, <strong>③ 기업 최근 6개월 동향 연결성</strong>, <strong>④ STAR 인과관계 및 AI 상투어("열정과 도전정신" 등) 감점 규칙</strong>을 교차 검증하여 산출됩니다.
          </p>
          <div class="text-[11px] text-indigo-200 bg-white/5 px-3 py-2 rounded-lg border border-white/10">
            <strong>이번 채점 적용 근거:</strong> ${escapeHtml(ev.scoring_basis_summary || 'JD 원문 및 기업 6개월 동향 대조 · 글자수 비율 및 STAR 논리 구조 검증 완료')}
          </div>
          <div class="grid grid-cols-3 gap-2 pt-1 text-center text-[11px]">
            <div class="bg-emerald-500/20 border border-emerald-400/30 rounded-lg py-1.5 px-2 text-emerald-200">
              <strong>80점 이상:</strong> 서류 합격권
            </div>
            <div class="bg-amber-500/20 border border-amber-400/30 rounded-lg py-1.5 px-2 text-amber-200">
              <strong>70~79점:</strong> 보완 후 지원 권장
            </div>
            <div class="bg-rose-500/20 border border-rose-400/30 rounded-lg py-1.5 px-2 text-rose-200">
              <strong>70점 미만:</strong> 탈락 위험 (재작성 필요)
            </div>
          </div>
        </div>

        <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center gap-5">
          <div class="w-20 h-20 rounded-2xl ${ev.total_score >= 80 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'} border-2 flex flex-col items-center justify-center shrink-0">
            <span class="text-2xl font-black leading-none">${ev.total_score}</span>
            <span class="text-[10px] font-bold mt-1">/ 100점</span>
          </div>
          <div>
            <span class="text-[11px] font-bold text-slate-400 uppercase">현직 평가관 종합 코멘트</span>
            <p class="text-sm font-bold text-slate-900 mt-1 leading-relaxed">"${escapeHtml(ev.one_line_comment)}"</p>
          </div>
        </div>

        <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h4 class="font-bold text-xs text-slate-800 mb-3">📊 항목별 세부 채점표 및 평가 기준</h4>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${(ev.criteria || []).map(c => {
              const pct = Math.round((c.score / c.max) * 100);
              const barColor = pct >= 85 ? 'bg-emerald-500' : pct >= 70 ? 'bg-indigo-500' : 'bg-rose-500';
              return `
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div class="flex items-center justify-between">
                    <span class="font-bold text-xs text-slate-900">${escapeHtml(c.name)}</span>
                    <span class="font-extrabold text-xs text-indigo-700">${c.score} / ${c.max}점</span>
                  </div>
                  ${c.rubric ? `<div class="text-[10px] font-semibold text-indigo-600 bg-indigo-50/80 px-2 py-0.5 rounded border border-indigo-100">배점 기준: ${escapeHtml(c.rubric)}</div>` : ''}
                  <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div class="${barColor} h-full rounded-full" style="width: ${pct}%"></div>
                  </div>
                  <p class="text-[11px] text-slate-600 leading-relaxed pt-1">${escapeHtml(c.comment)}</p>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="bg-emerald-50/60 rounded-xl border border-emerald-200 p-4">
            <h4 class="font-bold text-xs text-emerald-900 mb-2">👍 평가관이 높게 본 합격 포인트</h4>
            <ul class="space-y-1.5 text-xs text-emerald-950 leading-relaxed">
              ${(ev.strengths || []).map(s => `<li class="flex items-start gap-1.5"><span class="font-bold text-emerald-600">•</span><span>${escapeHtml(s)}</span></li>`).join('')}
            </ul>
          </div>
          <div class="bg-rose-50/60 rounded-xl border border-rose-200 p-4">
            <h4 class="font-bold text-xs text-rose-900 mb-2">⚠️ 감점 요인 및 보완 필요 사항</h4>
            <ul class="space-y-1.5 text-xs text-rose-950 leading-relaxed">
              ${(ev.weaknesses || []).map(w => `<li class="flex items-start gap-1.5"><span class="font-bold text-rose-600">•</span><span>${escapeHtml(w)}</span></li>`).join('')}
            </ul>
          </div>
        </div>

        ${(ev.sentence_rewrites && ev.sentence_rewrites.length > 0) ? `
          <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h4 class="font-bold text-xs text-slate-800">✍️ 평가관 추천 문장 업그레이드 (Before → After)</h4>
            ${ev.sentence_rewrites.map(rw => `
              <div class="space-y-2 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div class="text-rose-700 bg-rose-50/80 p-2.5 rounded-lg border border-rose-100">
                  <strong class="block text-[10px] uppercase mb-0.5">Before (아쉬운 표현)</strong>
                  ${escapeHtml(rw.before)}
                </div>
                <div class="text-emerald-800 bg-emerald-50/80 p-2.5 rounded-lg border border-emerald-100">
                  <strong class="block text-[10px] uppercase mb-0.5">After (고득점 수정 제안)</strong>
                  ${escapeHtml(rw.after)}
                </div>
                <p class="text-[11px] text-slate-500">💡 <strong>수정 이유:</strong> ${escapeHtml(rw.reason)}</p>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="bg-amber-50/70 rounded-xl border border-amber-200 p-4">
          <h4 class="font-bold text-xs text-amber-900 mb-2">🎯 이 자소서 기반 실제 면접 예상 압박·꼬리질문</h4>
          <ul class="space-y-1.5 text-xs text-amber-950 leading-relaxed">
            ${(ev.interview_questions || []).map((iq, i) => `<li><strong>Q${i+1}.</strong> ${escapeHtml(iq)}</li>`).join('')}
          </ul>
        </div>
      `;

      document.getElementById('eval-modal').classList.remove('hidden');
    }

    function closeEvaluationModal() {
      document.getElementById('eval-modal').classList.add('hidden');
    }

    function applyEvaluationFixViaChat() {
      const q = getCurrentQuestion();
      const ev = q?.lastEvaluation;
      if (!ev) return;
      closeEvaluationModal();
      const instruction = ev.auto_fix_instruction || '방금 평가관이 지적한 감점 요인과 문장 개선 제안을 모두 반영해서 고득점 버전으로 수정해줘.';
      document.getElementById('chat-input').value = instruction;
      sendChatMessage();
    }

    // ==========================================
    // ↔️ 3단 레이아웃 패널 너비 드래그 리사이저
    // ==========================================
    function applyPaneWidths() {
      document.getElementById('pane-left').style.width = `${state.paneWidths.left}px`;
      document.getElementById('pane-center').style.width = `${state.paneWidths.center}px`;
    }

    function resetPanelWidths() {
      state.paneWidths = { left: 245, center: 420 };
      saveState();
      applyPaneWidths();
      showToast('패널 너비가 기본 비율로 초기화되었습니다.');
    }

    function initResizers() {
      const resizer1 = document.getElementById('resizer-1');
      const resizer2 = document.getElementById('resizer-2');
      const paneLeft = document.getElementById('pane-left');
      const paneCenter = document.getElementById('pane-center');

      let activeResizer = null;
      let startX = 0;
      let startWidth = 0;

      resizer1.addEventListener('mousedown', (e) => {
        activeResizer = 'left';
        startX = e.clientX;
        startWidth = paneLeft.offsetWidth;
        resizer1.classList.add('active');
        document.body.style.cursor = 'col-resize';
      });

      resizer2.addEventListener('mousedown', (e) => {
        activeResizer = 'center';
        startX = e.clientX;
        startWidth = paneCenter.offsetWidth;
        resizer2.classList.add('active');
        document.body.style.cursor = 'col-resize';
      });

      window.addEventListener('mousemove', (e) => {
        if (!activeResizer) return;
        const dx = e.clientX - startX;
        if (activeResizer === 'left') {
          const newW = Math.min(450, Math.max(180, startWidth + dx));
          paneLeft.style.width = `${newW}px`;
          state.paneWidths.left = newW;
        } else if (activeResizer === 'center') {
          const newW = Math.min(780, Math.max(280, startWidth + dx));
          paneCenter.style.width = `${newW}px`;
          state.paneWidths.center = newW;
        }
      });

      window.addEventListener('mouseup', () => {
        if (!activeResizer) return;
        resizer1.classList.remove('active');
        resizer2.classList.remove('active');
        document.body.style.cursor = '';
        activeResizer = null;
        saveState();
      });
    }

    // ==========================================
    // 🖍️ JD 형광펜 색칠 & 지우기 기능
    // ==========================================
    function applyJdHighlight(colorClass) {
      if (isEditingJd) return showToast('원문 수정 모드에서는 형광펜을 사용할 수 없습니다.', 'error');
      const container = document.getElementById('jd-highlight-surface');
      if (!container) return;

      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        return showToast('먼저 공고 원문에서 강조할 글자를 마우스로 드래그해 선택해주세요!', 'error');
      }

      const range = sel.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) {
        return showToast('공고 원문 영역 안의 텍스트를 선택해주세요.', 'error');
      }

      const span = document.createElement('span');
      span.className = colorClass;
      span.title = '클릭 시 이 형광펜만 지우기';
      span.onclick = function() {
        const parent = span.parentNode;
        while (span.firstChild) parent.insertBefore(span.firstChild, span);
        parent.removeChild(span);
        persistJdHighlights();
        showToast('선택한 형광펜 표시가 제거되었습니다.');
      };

      try {
        range.surroundContents(span);
      } catch (err) {
        const fragment = range.extractContents();
        span.appendChild(fragment);
        range.insertNode(span);
      }

      sel.removeAllRanges();
      persistJdHighlights();
      showToast('🖍️ 형광펜 강조가 저장되었습니다.', 'success');
    }

    function removeSelectedHighlight() {
      const container = document.getElementById('jd-highlight-surface');
      if (!container) return;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        return showToast('지울 형광펜 영역을 드래그하거나, 칠해진 글자를 직접 클릭해 지우세요.');
      }
      const range = sel.getRangeAt(0);
      const spans = container.querySelectorAll('span[class^="hl-"]');
      spans.forEach(sp => {
        if (range.intersectsNode(sp)) {
          const parent = sp.parentNode;
          while (sp.firstChild) parent.insertBefore(sp.firstChild, sp);
          parent.removeChild(sp);
        }
      });
      sel.removeAllRanges();
      persistJdHighlights();
    }

    function clearAllHighlights() {
      const job = getCurrentJob();
      if (!job) return;
      job.jdHighlightedHtml = null;
      saveState();
      renderCenterPanel();
      showToast('전체 형광펜 표시가 초기화되었습니다.');
    }

    function persistJdHighlights() {
      const container = document.getElementById('jd-highlight-surface');
      const job = getCurrentJob();
      if (!container || !job) return;
      job.jdHighlightedHtml = container.innerHTML;
      saveState();
    }

    function bindHighlightClickHandlers() {
      const container = document.getElementById('jd-highlight-surface');
      if (!container) return;
      container.querySelectorAll('span[class^="hl-"]').forEach(span => {
        span.onclick = function() {
          const parent = span.parentNode;
          while (span.firstChild) parent.insertBefore(span.firstChild, span);
          parent.removeChild(span);
          persistJdHighlights();
          showToast('선택한 형광펜 표시가 제거되었습니다.');
        };
      });
    }

    // ==========================================
    // 기본 UI 렌더링 로직
    // ==========================================
    function updateApiStatusBadge() {
      const btn = document.getElementById('btn-api-status');
      if (state.apiKey && state.apiKey.trim().length > 10) {
        btn.innerHTML = `🟢 API 연결됨`;
        btn.className = 'px-2.5 py-2 rounded-lg text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition flex items-center gap-1';
      } else {
        btn.innerHTML = `🔑 API 연결`;
        btn.className = 'px-2.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600 hover:bg-slate-100 transition flex items-center gap-1';
      }
    }

    // ---- 모바일 화면 전환 ----
    function isMobileView() { return window.matchMedia('(max-width: 767px)').matches; }
    let mobileTab = 'left';
    function updateMobileNav() {
      document.querySelectorAll('#mobile-nav button').forEach(b => b.classList.toggle('on', b.dataset.mt === mobileTab));
    }
    function mobileGo(target) {
      mobileTab = target;
      if (['left', 'center', 'right'].includes(target)) {
        document.body.dataset.mpane = target;
        switchMainTab('jobs');
      } else {
        switchMainTab(target);
      }
      updateMobileNav();
    }
    function openJobFromList(id) {
      selectJob(id);
      if (isMobileView()) mobileGo('center');   // 휴대폰: 공고를 누르면 JD 화면으로 이동
    }

    async function loadCrawlHistory() {
      const el = document.getElementById('history-list');
      if (!supabaseClient) { el.innerHTML = '<p class="text-xs text-slate-500">로그인 후 확인할 수 있습니다.</p>'; return; }
      el.innerHTML = '<p class="text-xs text-slate-400">불러오는 중...</p>';
      const { data, error } = await supabaseClient.from('crawl_history').select('*').order('started_at', { ascending: false }).limit(50);
      if (error) { el.innerHTML = `<p class="text-xs text-rose-600">기록을 불러오지 못했어요: ${escapeHtml(error.message)}</p>`; return; }
      if (!data || !data.length) { el.innerHTML = '<p class="text-xs text-slate-500">아직 기록이 없습니다. 다음 수집부터 쌓입니다.</p>'; return; }
      const fmt = (t) => t ? new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '-';
      const trig = { 'supabase-cron': 'Supabase 예약', 'github-actions': '자동/웹 실행', schedule: '예약', manual: '수동' };
      el.innerHTML = data.map(r => {
        const ok = r.status === 'OK';
        const dur = (r.started_at && r.finished_at) ? Math.max(0, Math.round((new Date(r.finished_at) - new Date(r.started_at)) / 1000)) : null;
        const cell = (label, v, cls) => `<div class="text-center"><div class="text-lg font-extrabold ${cls}">${v ?? 0}</div><div class="text-[10px] text-slate-500">${label}</div></div>`;
        const sites = r.sites ? Object.entries(r.sites).map(([k, v]) => `${escapeHtml(k)} ${v.found ?? 0}건${v.note ? ' (' + escapeHtml(v.note) + ')' : ''}`).join(' · ') : '';
        return `<div class="bg-white rounded-xl border border-slate-200 p-3.5">
          <div class="flex items-center justify-between gap-2 flex-wrap mb-2.5">
            <div class="text-xs font-bold text-slate-800">${fmt(r.started_at)} <span class="font-medium text-slate-400">· ${escapeHtml(trig[r.trigger] || r.trigger || '')}${dur !== null ? ' · ' + dur + '초' : ''}</span></div>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${ok ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${ok ? '정상' : '오류'}</span>
          </div>
          <div class="grid grid-cols-5 gap-1">
            ${cell('검색됨', r.discovered, 'text-slate-800')}${cell('이미 적재', r.already_loaded, 'text-slate-500')}${cell('신규 등록', r.saved, 'text-indigo-600')}${cell('스킵', r.skipped, 'text-amber-600')}${cell('오류', r.errors, 'text-rose-600')}
          </div>
          ${sites ? `<div class="text-[11px] text-slate-500 mt-2">${sites}</div>` : ''}
          ${r.stopped_reason ? `<div class="text-[11px] text-amber-700 mt-1">⚠ ${escapeHtml(r.stopped_reason)}</div>` : ''}
          ${r.message ? `<div class="text-[11px] text-rose-600 mt-1">${escapeHtml(r.message)}</div>` : ''}
          ${(r.error_items && r.error_items.length) ? `<details class="mt-2"><summary class="text-[11px] font-bold text-rose-600 cursor-pointer">오류 상세 ${r.error_items.length}건 보기</summary><div class="mt-1 space-y-1">${r.error_items.map(e => `<div class="text-[11px] text-slate-600 break-all"><a href="${escapeHtml(e.url)}" target="_blank" rel="noopener" class="text-indigo-600 underline">${escapeHtml(e.url)}</a><br><span class="text-rose-600">${escapeHtml(e.reason || '사유 없음')}</span></div>`).join('')}</div></details>` : ''}
        </div>`;
      }).join('');
    }

    function switchMainTab(tab) {
      document.getElementById('view-jobs').classList.toggle('hidden', tab !== 'jobs');
      document.getElementById('view-calendar').classList.toggle('hidden', tab !== 'calendar');
      document.getElementById('view-exp').classList.toggle('hidden', tab !== 'exp');
      document.getElementById('view-sources').classList.toggle('hidden', tab !== 'sources');
      document.getElementById('view-history').classList.toggle('hidden', tab !== 'history');

      const activeClass = 'px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 transition flex items-center gap-1';
      const inactiveClass = 'px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition flex items-center gap-1';

      document.getElementById('tab-jobs').className = tab === 'jobs' ? activeClass : inactiveClass;
      document.getElementById('tab-calendar').className = tab === 'calendar' ? activeClass : inactiveClass;
      document.getElementById('tab-exp').className = tab === 'exp' ? activeClass : inactiveClass;
      document.getElementById('tab-sources').className = tab === 'sources' ? activeClass : inactiveClass;
      document.getElementById('tab-history').className = tab === 'history' ? activeClass : inactiveClass;

      mobileTab = tab === 'jobs' ? (document.body.dataset.mpane || 'left') : tab;
      updateMobileNav();
      if (tab === 'calendar') renderCalendarView();
      if (tab === 'exp') renderExperiences();
      if (tab === 'sources') loadCrawlSources();
      if (tab === 'history') loadCrawlHistory();
    }

    function getCurrentJob() {
      return state.jobs.find(j => j.id === selectedJobId && !isTrashed(j)) || state.jobs.find(j => !isTrashed(j));
    }

    function getCurrentQuestion() {
      const job = getCurrentJob();
      return job?.questions[selectedQuestionIdx];
    }

    let runSelected = new Set();
    let isRunningBatch = false;

    const _scaleCache = new Map();
    function companyScale(j) {
      if (j.extra && j.extra.scale) return j.extra.scale;
      return autoScale(j);
    }
    function autoScale(j) {
      const src = (j.jdRawOriginal || '') + '\n' + (j.jdRaw || '');
      const key = j.id + ':' + src.length;
      if (_scaleCache.has(key)) return _scaleCache.get(key);
      const m = src.match(/(?:기업규모|기업형태)\s*[:：]?\s*(대기업|중견기업|중소기업)/);
      const v = m ? m[1] : '';
      _scaleCache.set(key, v); return v;
    }
    function scaleBadge(j) {
      const v = companyScale(j); if (!v) return '';
      const cls = v === '대기업' ? 'bg-indigo-600 text-white' : v === '중견기업' ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-500';
      return `<span class="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded ${cls}">${v === '중견기업' ? '중견' : v === '중소기업' ? '중소' : v}</span>`;
    }
    function scaleBadgeBtn(j) {
      const v = companyScale(j), manual = !!(j.extra && j.extra.scale);
      const cls = v === '대기업' ? 'bg-indigo-600 text-white' : v === '중견기업' ? 'bg-teal-100 text-teal-700' : v === '중소기업' ? 'bg-slate-100 text-slate-500' : 'bg-white text-slate-400 border border-dashed border-slate-300';
      const label = v === '중견기업' ? '중견' : v === '중소기업' ? '중소' : v || '미상';
      return `<button onclick="event.stopPropagation(); openScaleEdit('${j.id}')" title="${manual ? '직접 지정함 · ' : ''}눌러서 기업규모 변경" class="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded ${cls}">${label}${manual ? '✎' : ''}</button>`;
    }
    let scaleEditId = null;
    function openScaleEdit(id) {
      scaleEditId = String(id);
      const j = state.jobs.find(x => String(x.id) === scaleEditId); if (!j) return;
      let m = document.getElementById('scale-modal');
      if (!m) {
        m = document.createElement('div'); m.id = 'scale-modal';
        m.className = 'fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4';
        m.onclick = e => { if (e.target === m) m.remove(); };
        document.body.appendChild(m);
      }
      const cur = companyScale(j), auto = autoScale(j), manual = !!(j.extra && j.extra.scale);
      const opt = (v, label, cls) => `<button onclick="applyScale('${v}')" class="w-full text-sm font-bold py-2.5 rounded-xl border ${cur === v ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white'} ${cls || ''}">${label}${cur === v ? ' ✓' : ''}</button>`;
      m.innerHTML = `<div class="bg-white rounded-2xl w-full max-w-xs p-4 shadow-2xl">
        <div class="font-extrabold text-sm mb-0.5">기업규모 변경</div>
        <div class="text-xs text-slate-500 mb-3 truncate">${escapeHtml(j.company)} · 현재 ${cur || '미상'}${manual ? ' (직접 지정)' : auto ? ' (자동)' : ''}</div>
        <div class="space-y-2">${opt('대기업', '대기업')}${opt('중견기업', '중견기업')}${opt('중소기업', '중소기업')}
          ${manual ? `<button onclick="applyScale('')" class="w-full text-xs font-semibold py-2 rounded-xl bg-slate-100 text-slate-600">↩ 직접 지정 해제 (${auto || '미상'}으로 되돌리기)</button>` : ''}</div>
        <button onclick="document.getElementById('scale-modal').remove()" class="w-full mt-3 text-xs text-slate-400 font-semibold">취소</button></div>`;
    }
    function applyScale(v) {
      const j = state.jobs.find(x => String(x.id) === scaleEditId); if (!j) return;
      const cur = companyScale(j), next = v || autoScale(j);
      if ((v || '') === (j.extra && j.extra.scale || '') ) { document.getElementById('scale-modal')?.remove(); return; }
      if (!confirm(`정말 변경하시겠습니까?\n\n${j.company}\n${cur || '미상'} → ${next || '미상'}${v ? '' : ' (자동값)'}`)) return;
      j.extra = j.extra || {}; j.extra.scale = v || null;
      document.getElementById('scale-modal')?.remove();
      saveState(); renderJobList(); try { renderCalendarView(); } catch (e) {}
      showToast('기업규모를 변경했어요.', 'success');
    }
    function scaleDot(j, px, extra) {
      const v = companyScale(j);
      const bg = v === '대기업' ? '#4f46e5' : v === '중견기업' ? '#14b8a6' : v === '중소기업' ? '#94a3b8' : '#cbd5e1';
      const ring = isFav(j) ? 'box-shadow:0 0 0 2px #f472b6;' : '';
      return `<span title="${v || '규모 정보 없음'}${isFav(j) ? ' · 관심' : ''}" class="inline-block rounded-full shrink-0 ${extra || ''}" style="width:${px}px;height:${px}px;background:${bg};${ring}"></span>`;
    }
    function isFav(j) { return !!(j && j.extra && j.extra.fav); }
    function toggleFav(id) {
      const j = state.jobs.find(x => String(x.id) === String(id)); if (!j) return;
      j.extra = j.extra || {}; j.extra.fav = !j.extra.fav;
      saveState(); renderJobList(); try { renderCalendarView(); } catch (e) {}
      showToast(j.extra.fav ? '♥ 관심 공고로 표시했어요.' : '관심 표시를 해제했어요.', 'info');
    }
    function selectedScales() { return [...document.querySelectorAll('#scale-filter input:checked')].map(i => i.value); }
    function toggleFilterPanel() { const p = document.getElementById('filter-panel'); p.classList.toggle('hidden'); updateFilterToggle(); }
    function updateFilterToggle() {
      const open = !document.getElementById('filter-panel').classList.contains('hidden');
      const st = document.getElementById('status-filter').value, bits = [];
      if (st !== 'ALL') bits.push(st); const sc = selectedScales(); if (sc.length) bits.push(sc.map(x => x === '중견기업' ? '중견' : x === '중소기업' ? '중소' : x).join('·')); if (state.favOnly) bits.push('♥관심');
      document.getElementById('filter-toggle-label').textContent = bits.length ? `⚙️ 적용 중: ${bits.join(' · ')}` : '⚙️ 필터·정렬·관심·휴지통';
      document.getElementById('btn-filter-toggle').classList.toggle('border-indigo-300', bits.length > 0);
      document.getElementById('filter-toggle-arrow').textContent = open ? '▴' : '▾';
    }
    function toggleFavOnly() { state.favOnly = !state.favOnly; saveState(); renderJobList(); }
    function isTrashed(j) { return !!(j && j.extra && j.extra.trashed); }
    function visibleJobs() {
      const filter = document.getElementById('status-filter').value;
      const scaleSel = selectedScales();
      const kw = (document.getElementById('job-search')?.value || '').trim().toLowerCase();
      const list = state.jobs.filter(j => !isTrashed(j) && (!state.favOnly || isFav(j)) &&
        (filter === 'ALL' || j.status === filter) &&
        (!scaleSel.length || scaleSel.includes(companyScale(j) || '미상')) &&
        (!kw || (j.company + ' ' + j.role).toLowerCase().includes(kw)));
      const mode = state.jobSort || 'deadline';
      if (mode === 'default') return list;
      const today = new Date().toISOString().slice(0, 10);
      const ts = (j) => { const t = Date.parse(j.createdAt || ''); return isNaN(t) ? 0 : t; };
      return [...list].sort((a, b) => {
        if (mode === 'recent') return ts(b) - ts(a);
        // 마감일 임박순: 오늘 이후 마감을 가까운 순으로, 그다음 마감 지난 공고, 마감일 없는 공고는 맨 뒤
        const rank = (j) => !j.deadline ? 2 : (j.deadline >= today ? 0 : 1);
        const ra = rank(a), rb = rank(b);
        if (ra !== rb) return ra - rb;
        if (ra === 0) return a.deadline.localeCompare(b.deadline);
        if (ra === 1) return b.deadline.localeCompare(a.deadline);
        return ts(b) - ts(a);
      });
    }

    function setJobSort(v) {
      state.jobSort = v;
      saveState();
      renderJobList();
    }

    // 목록 위: 마감 임박 알림(D-3 이내, 관심·작성중·체크한 공고) + 내 지원 현황
    function renderJobSummary() {
      const el = document.getElementById('job-summary'); if (!el) return;
      const jobs = state.jobs.filter(j => !isTrashed(j));
      const t0 = new Date(); t0.setHours(0, 0, 0, 0);
      const dleft = j => j.deadline ? Math.round((new Date(j.deadline + 'T00:00:00') - t0) / 86400000) : null;
      const urgent = jobs.filter(j => {
        const d = dleft(j); if (d === null || d < 0 || d > 3 || j.status === '제출완료') return false;
        return isFav(j) || j.status === '수정중' || runSelected.has(String(j.id));
      }).sort((a, b) => dleft(a) - dleft(b));
      const cnt = k => jobs.filter(j => k(j)).length;
      const nDone = cnt(j => j.status === '제출완료'), nEdit = cnt(j => j.status === '수정중');
      const nWait = jobs.length - nDone - nEdit;
      const res = {}; jobs.forEach(j => { const r = j.extra && j.extra.result && j.extra.result.status; if (r && r !== '대기') res[r] = (res[r] || 0) + 1; });
      let h = '';
      if (urgent.length) h += `<div class="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5"><div class="text-[11px] font-bold text-rose-700 mb-0.5">⏰ 마감 임박 ${urgent.length}건 (3일 이내 · 관심/작성중/체크)</div>${urgent.slice(0, 5).map(j => { const d = dleft(j); return `<button onclick="openJobFromList('${j.id}')" class="block w-full text-left text-[11px] text-slate-700 hover:underline truncate"><b class="text-rose-600">${d === 0 ? 'D-DAY' : 'D-' + d}</b> ${escapeHtml(j.company || '')} · ${escapeHtml(j.role || '')}</button>`; }).join('')}${urgent.length > 5 ? `<div class="text-[10px] text-slate-500">… 외 ${urgent.length - 5}건</div>` : ''}</div>`;
      h += `<div class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5"><span class="font-bold text-slate-800">📊 지원 현황</span><span>미작성 <b>${nWait}</b></span><span>수정중 <b class="text-amber-600">${nEdit}</b></span><span>제출 <b class="text-emerald-600">${nDone}</b></span>${Object.keys(res).map(k => `<span>${escapeHtml(k)} <b>${res[k]}</b></span>`).join('')}</div>`;
      el.innerHTML = h;
    }
    function renderJobList() {
      try { renderJobSummary(); } catch (e) {}
      const listEl = document.getElementById('job-list');
      const sortEl = document.getElementById('job-sort');
      if (sortEl && sortEl.value !== (state.jobSort || 'deadline')) sortEl.value = state.jobSort || 'deadline';
      const filtered = visibleJobs();
      const validIds = new Set(state.jobs.filter(j => !isTrashed(j)).map(j => String(j.id)));
      runSelected.forEach(id => { if (!validIds.has(id)) runSelected.delete(id); });
      document.getElementById('job-count').textContent = `${filtered.length}건`;
      updateFilterToggle();
      const fb = document.getElementById('btn-fav');
      if (fb) { const n = state.jobs.filter(j => !isTrashed(j) && isFav(j)).length; fb.textContent = `${state.favOnly ? '♥ 관심만 보는 중' : '♡ 관심만 보기'} (${n})`; fb.className = 'w-full mt-1.5 text-xs font-semibold border rounded-lg px-2.5 py-1.5 ' + (state.favOnly ? 'bg-rose-50 border-rose-300 text-rose-600' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'); }

      listEl.innerHTML = filtered.map(job => {
        const isSelected = job.id === selectedJobId;
        const hasEssay = (job.questions || []).length > 0;
        const badgeColor = job.status === '제출완료' ? 'bg-emerald-100 text-emerald-700'
          : job.status === '수정중' ? 'bg-amber-100 text-amber-700'
          : job.status === '수집됨' ? 'bg-sky-100 text-sky-700'
          : 'bg-slate-100 text-slate-600';
        const checked = runSelected.has(String(job.id)) ? 'checked' : '';
        return `
          <div onclick="openJobFromList('${job.id}')" class="p-3 rounded-xl border cursor-pointer transition ${isSelected ? 'border-indigo-500 bg-indigo-50/50 shadow-sm' : 'border-slate-200 bg-white hover:border-indigo-300'}">
            <div class="flex items-center justify-between mb-1">
              <div class="flex items-center gap-1">
                <input type="checkbox" ${checked} onclick="event.stopPropagation(); toggleRunSelect('${job.id}', this.checked)" class="mr-0.5">
                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${badgeColor}">${escapeHtml(job.status)}</span>
                ${hasEssay ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">✨ 특화</span>' : ''}
              </div>
              <span class="flex items-center gap-1.5"><button onclick="event.stopPropagation(); toggleFav('${job.id}')" title="관심" class="text-[22px] leading-none px-1 ${isFav(job) ? 'text-rose-500' : 'text-slate-300 hover:text-rose-400'}">${isFav(job) ? '♥' : '♡'}</button><span class="text-[10px] font-semibold text-slate-400">${job.deadline ? '~' + escapeHtml(job.deadline) : ''}</span><button onclick="event.stopPropagation(); Coach.trash('${job.id}')" title="휴지통으로" class="text-[12px] leading-none text-slate-300 hover:text-rose-500 px-0.5">🗑</button></span>
            </div>
            <h3 class="font-bold text-sm text-slate-900 flex items-center gap-1.5 min-w-0"><span class="truncate">${escapeHtml(job.company)}</span>${scaleBadgeBtn(job)}</h3>
            <p class="text-xs text-slate-500 mt-0.5 truncate">${escapeHtml(job.role)}</p>
          </div>
        `;
      }).join('') || '<p class="text-xs text-slate-400 text-center py-6">표시할 공고가 없어요.</p>';
      updateRunButton();
    }

    function updateRunButton() {
      const btn = document.getElementById('btn-run-selected');
      if (!btn) return;
      btn.textContent = `▶ RUN (${runSelected.size})`;
      btn.disabled = isRunningBatch;
      const vis = visibleJobs();
      const all = document.getElementById('chk-all');
      if (all) all.checked = vis.length > 0 && vis.every(j => runSelected.has(String(j.id)));
    }

    function toggleRunSelect(id, on) {
      if (on) runSelected.add(String(id)); else runSelected.delete(String(id));
      updateRunButton();
    }

    function toggleSelectAllJobs(on) {
      visibleJobs().forEach(j => { if (on) runSelected.add(String(j.id)); else runSelected.delete(String(j.id)); });
      renderJobList();
    }

    function runSelectedJobs() { runJobsByIds([...runSelected]); }

    // ---- 진행 알림 (화면 아래 중앙 배너) ----
    // 진행 배너: 문자열이면 한 줄, 객체({job, stage, step})면 "공고 진행도 + 단계 표시 + 지금 하는 일 + 경과 시간"
    const RUN_STAGES = ['공고 분석·문항·기업 동향 (Gemini 3.8 flash)', 'Claude 프롬프트 재료 정리'];
    let runBannerTimer = null, runBannerSince = 0;
    function setRunBanner(info) {
      let el = document.getElementById('run-banner');
      if (!info) { if (el) el.remove(); if (runBannerTimer) { clearInterval(runBannerTimer); runBannerTimer = null; } return; }
      if (!el) {
        el = document.createElement('div');
        el.id = 'run-banner';
        el.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 z-[110] bg-indigo-700 text-white text-xs font-bold px-5 py-3 rounded-2xl shadow-2xl max-w-[92vw] w-max';
        document.body.appendChild(el);
      }
      const key = typeof info === 'string' ? info : (info.job || '') + '|' + info.stage + '|' + info.step;
      if (el.dataset.key !== key) { el.dataset.key = key; runBannerSince = Date.now(); }
      el._info = info;
      const draw = () => {
        const i = el._info, sec = Math.floor((Date.now() - runBannerSince) / 1000);
        const t = sec >= 3 ? ` <span class="font-normal opacity-70">· ${sec}초</span>` : '';
        if (typeof i === 'string') { el.innerHTML = `<div class="flex items-center gap-2"><span class="animate-spin">⏳</span><span></span>${t}</div>`; el.querySelector('span:nth-child(2)').textContent = i; return; }
        const chips = RUN_STAGES.map((n, k) => {
          const cls = k + 1 < i.stage ? 'bg-white/20 text-white/70' : k + 1 === i.stage ? 'bg-white text-indigo-700' : 'bg-indigo-800/60 text-white/50';
          return `<span class="px-2 py-0.5 rounded-full whitespace-nowrap ${cls}">${k + 1 < i.stage ? '✓ ' : ''}${k + 1}. ${n}</span>`;
        }).join('<span class="opacity-40">›</span>');
        el.innerHTML = `<div class="flex items-center gap-2 mb-1.5"><span class="animate-spin">⏳</span><span class="job"></span></div><div class="flex flex-wrap items-center gap-1 mb-1.5 text-[10px]">${chips}</div><div class="font-normal text-[11px] text-white/90"><span class="step"></span>${t}</div>`;
        el.querySelector('.job').textContent = i.job;
        el.querySelector('.step').textContent = i.step;
      };
      draw();
      if (!runBannerTimer) runBannerTimer = setInterval(() => { const e = document.getElementById('run-banner'); if (e) e._draw && e._draw(); }, 1000);
      el._draw = draw;
    }

    function parseManualQuestions(text, defLimit = 700) {
      return String(text || '').split('\n').map(l => l.trim()).filter(Boolean).map((line, i) => {
        const m = line.match(/(\d{3,4})\s*자/);
        const limit = m ? Number(m[1]) : (Number(defLimit) || 700);
        const q = line.replace(/^\s*\d+\s*[.)]\s*/, '').trim();
        return { title: `${i + 1}. ` + (q.length > 18 ? q.slice(0, 18) + '…' : q), question: q, limit };
      });
    }

    function clearManualQuestions(jobId) {
      const job = state.jobs.find(j => String(j.id) === String(jobId));
      const mq = document.getElementById('manual-questions');
      if (!job || !mq) return;
      if (!String(mq.value || '').trim() && !String(job.manualQuestions || '').trim()) { showToast('삭제할 문항이 없어요.'); return; }
      if (!confirm('직접 입력한 자소서 문항을 정말 삭제하시겠습니까?\n\n삭제하면 되돌릴 수 없어요.')) return;
      mq.value = ''; job.manualQuestions = '';
      saveState(); showToast('입력한 문항을 삭제했어요.', 'success');
    }

    function saveManualQuestions(jobId, silent) {
      const job = state.jobs.find(j => String(j.id) === String(jobId));
      const mq = document.getElementById('manual-questions');
      if (!job || !mq) return;
      job.manualQuestions = mq.value;
      job.manualDefaultLimit = Number(document.getElementById('manual-default-limit')?.value) || 700;
      saveState();
      if (!silent) showToast('문항을 저장했어요.', 'success');
    }

    async function geminiCall(prompt, { json = true, search = false, files = null, label = '', ctx = '', model: forceModel = '' } = {}) {
      const model = forceModel || state.geminiModel || 'gemini-3.5-flash-lite';
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(state.apiKey.trim())}`;
      const parts = [{ text: prompt }];
      (files || []).forEach(f => parts.push({ inline_data: { mime_type: f.mime, data: f.data } }));
      const body = { contents: [{ parts }], generationConfig: { temperature: 0.3, maxOutputTokens: 32768 } };
      if (json && !search) body.generationConfig.responseMimeType = 'application/json';
      if (search) body.tools = [{ google_search: {} }];
      window.__aiMeta = { label, ctx };
      let res = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok && search) {
        // 검색 도구를 쓸 수 없는 모델/계정이면 검색 없이 다시 시도
        delete body.tools;
        if (json) body.generationConfig.responseMimeType = 'application/json';
        window.__aiMeta = { label: label ? label + ' (검색 없이 재시도)' : '', ctx };
        res = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      }
      if (!res.ok) {
        let msg = '요청 실패 (' + res.status + ')';
        try { msg = (await res.json()).error?.message || msg; } catch (e) {}
        throw new Error('Gemini API 오류: ' + msg);
      }
      const data = await res.json();
      const cand = data.candidates?.[0];
      geminiCall.lastSources = (cand?.groundingMetadata?.groundingChunks || []).map(c => ({ url: c.web?.uri, title: c.web?.title })).filter(x => x.url);
      let text = (cand?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
      if (!text.trim() && cand?.finishReason === 'MAX_TOKENS') {
        // 생각(추론) 토큰이 출력 한도를 다 써서 본문이 비었으면 한도를 최대로 올려 한 번 더 시도
        body.generationConfig.maxOutputTokens = 65536;
        window.__aiMeta = { label: label ? label + ' (한도 확대 재시도)' : '', ctx };
        const r2 = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (r2.ok) { const d2 = await r2.json(); const c2 = d2.candidates?.[0]; text = (c2?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''); data.candidates = d2.candidates; }
      }
      if (!text.trim()) {
        const why = data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason || cand?.finishReason || '빈 응답';
        throw new Error('AI가 응답하지 않았어요 (' + why + '). 잠시 후 다시 시도해 주세요.');
      }
      if (!json) return text;
      const cleaned = text.replace(/```json|```/g, '');
      const a = cleaned.indexOf('{'), b = cleaned.lastIndexOf('}');
      if (a < 0 || b < 0) throw new Error('AI 응답 형식을 읽지 못했어요. 다시 시도해 주세요.');
      try { return JSON.parse(cleaned.slice(a, b + 1)); }
      catch (e) { throw new Error('AI 응답이 중간에 끊겨 읽지 못했어요' + (cand?.finishReason === 'MAX_TOKENS' ? ' (너무 길어요)' : '') + '. 다시 시도해 주세요.'); }
    }

    // ---- 글자수 검증/보정 (AI는 글자수를 잘못 세므로 코드로 직접 세어 맞춤) ----
    function getLimitRange() {
      const m = String(state.globalPrompt || '').match(/(\d{2,3})\s*%?\s*[~∼～\-]\s*(\d{2,3})\s*%/);
      let lo = m ? Number(m[1]) : 90, hi = m ? Number(m[2]) : 98;
      if (lo > hi) [lo, hi] = [hi, lo];
      return { lo: Math.max(50, lo), hi: Math.min(100, hi) };
    }
    function limitRangeText() { const r = getLimitRange(); return `${r.lo}~${r.hi}%`; }

    function trimToSentence(text, max, min) {
      if (text.length <= max) return text;
      const cut = text.slice(0, max);
      const m = [...cut.matchAll(/[.!?。]\s|[.!?。]$|다\.|요\./g)];
      for (let i = m.length - 1; i >= 0; i--) {
        const end = m[i].index + m[i][0].trimEnd().length;
        if (end >= min) return text.slice(0, end).trimEnd();
      }
      return cut.trimEnd();
    }

    // 에디터 상단(버튼 줄 · 문항 질문 영역) 접기/펼치기 — 문항 탭은 항상 보임
    function applyEditorHead() {
      let c = false; try { c = localStorage.getItem('jasoseo_head_collapsed') === '1'; } catch (e) {}
      ['editor-head-row1', 'editor-qpanel'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', c); });
      const b = document.getElementById('btn-head-toggle'); if (b) b.textContent = c ? '▼ 펼치기' : '▲ 접기';
    }
    function toggleEditorHead() {
      let c = false; try { c = localStorage.getItem('jasoseo_head_collapsed') === '1'; localStorage.setItem('jasoseo_head_collapsed', c ? '0' : '1'); } catch (e) { c = false; }
      applyEditorHead();
    }
    document.addEventListener('DOMContentLoaded', applyEditorHead);

    // ==========================================
    // 📋 Claude 에게 전달할 프롬프트 만들기 / 결과 붙여넣기
    // ==========================================
    function cleanExpText(v) {
      return typeof v === 'string'
        ? v.replace(/\(\s*확인\s*필요[^)]*\)/g, '').split('\n').filter(ln => !/^\s*(?:[-•·*]|\d+[.)])?\s*$/.test(ln) || ln.trim() === '').filter((ln, i, arr) => !(ln.trim() === '' && (i === 0 || arr[i - 1].trim() === ''))).join('\n').trim()
        : v;
    }
    // 경험 창고 전체를 E1, E2… 태그로 (프롬프트와 결과 해석에 같은 순서를 씀)
    function promptExperiences() {
      return (state.experiences || []).filter(e => e && (e.title || e.a)).map((e, i) => ({ tag: 'E' + (i + 1), id: String(e.id), title: cleanExpText(e.title), s: cleanExpText(e.s), a: cleanExpText(e.a), r: cleanExpText(e.r) }));
    }
    function buildClaudePrompt(job) {
      const { lo, hi } = getLimitRange();
      const exps = promptExperiences().map(({ id, ...rest }) => rest);
      const qs = (job.questions || []).map((q, i) => {
        const min = Math.ceil(q.limit * lo / 100), max = Math.floor(q.limit * hi / 100);
        return { no: i + 1, title: q.title, question: q.question, limit: q.limit, 목표범위: `${min}~${max}자(공백 포함)` };
      });
      const r = job.research || {};
      const rtxt = ['news', 'strategy', 'talent'].map(k => (r[k] || []).filter(x => !/^\s*(Growth-Mindset|Problem Solving|AI-Native Worker)\s*:/i.test(x.text || '')).map(x => '- ' + (x.text || '')).join('\n')).filter(Boolean).join('\n');
      const jd = getJdDisplayText(job).text.slice(0, 14000);
      const persona = String((state.extra && state.extra.persona) || '').trim();
      return `당신은 대한민국 채용 전문 컨설턴트이자 합격 자기소개서 작성 전문가입니다.
아래 자료로 이 공고의 자기소개서를 작성해 주세요. 어떤 경험을 어느 문항에 쓸지도 직접 정해 주세요.

[1. 지원 공고] ${job.company || ''} / ${job.role || ''}
${jd}

[2. 공통 작성 지침]
${state.globalPrompt || ''}

[3. 지원자 경험 창고(STAR) — 전체 ${exps.length}개, tag 로 참조]
${JSON.stringify(exps, null, 1)}

${persona ? `[3-2. 지원자가 직접 적은 자기 정보(장점·단점·가치관·지원 이유 등)]
${persona}
※ 장점·단점·가치관을 묻는 문항은 이 내용을 우선 쓰고, 경험 창고 사실과 연결하세요. 여기에 없는 내용은 지어내지 마세요.

` : ''}[4. 기업 최근 동향 참고]
${rtxt || '(없음)'}
※ 웹검색 요약이라 틀릴 수 있습니다. 금액·매출·주가 같은 구체적 수치는 쓰지 말고, 사업 방향과 이슈 같은 방향성만 1~2가지 인용하세요.

[5. 작성할 문항]
${JSON.stringify(qs, null, 1)}

작성 순서:
1단계 · 공고 분석: [1] 공고 원문에서 이 회사·직무가 가장 원하는 핵심 역량 3~5개를 뽑고, 문항마다 무엇을 보여 줘야 하는지 정하세요. [4] 기업 동향 중 지원동기에 연결할 방향 1~2가지도 고르세요.
2단계 · 경험 배정: 문항들을 함께 놓고, 문항마다 중심 경험 1개와 (필요하면) 보조 경험 1개를 [3]에서 고르세요.
 - 1단계의 핵심 역량과 문항 의도에 가장 잘 맞는 경험을 고르세요.
 - 한 경험은 한 문항에서만 중심 경험으로 쓰세요. 다른 문항에서는 보조로만, 다른 각도로 쓸 수 있습니다.
 - 성과 수치가 있는 경험을 우선하세요.
3단계 · 작성: 배정대로 문항별 초안을 쓰세요.

작성 규칙:
- 문항마다 "목표범위" 글자수(공백·줄바꿈 포함)를 지키세요. 제한(limit)을 넘기면 안 됩니다.
- [3]에 있는 사실·수치만 쓰고 지어내지 마세요.
- 문항 간 중복 금지: 같은 수상·수치·핵심 사실·문장은 한 문항에서만 쓰세요.
- 문체는 "~했습니다/~입니다" 합쇼체로 통일하세요. 경험 원문이 "~했다"체여도 바꿔 쓰세요.
- 공통 지침의 문단 구성·문장 길이(80자 이하)·수치 제시 규칙을 문항마다 점검하세요.
- 공고의 담당업무·자격요건 키워드를 자연스럽게 반영하세요.

출력 방식(다섯 가지를 순서대로):
(0) 공고 분석: 채팅 본문에 짧게. 핵심 역량 3~5개(공고 근거 한 줄씩)와 문항별로 보여 줄 것.
(1) 경험 배정표: 채팅 본문에 표로, 문항 · 중심 경험 · 보조 경험 · 고른 이유(한 줄) · 쓸 수치.
(2) 읽기용 초안: 문서/캔버스(아티팩트) 기능을 쓸 수 있으면 그 기능으로, 아니면 채팅 본문에 문항별로 "문항 제목 · 공백 포함 N자"와 초안을 보여 주세요. 코드 블록에 넣지 마세요.
(3) 앱에 붙여넣을 JSON 한 덩어리를 코드 블록으로(본문 줄바꿈은 \\n). (2)와 본문이 글자 하나까지 같아야 합니다. matchedExp 에는 쓴 경험의 tag 를 중심 경험부터 적으세요.
{"essays":[{"index":1,"title":"문항 제목","matchedExp":["E3","E7"],"draft":"소제목과 본문이 있는 완성 초안"}]}
(4) 제출 전 확인 목록(채팅 본문, JSON 밖):
 가. 자소서에 쓴 기업 관련 주장 — 공식 출처로 확인이 필요한 것
 나. 경험 원문에 없는데 추론하거나 보강해 쓴 표현
 다. 문항이 요구했지만 자료에 없어 쓰지 못한 내용(예: 단점) — 제가 알려 줘야 할 것
 라. 수치가 있었다면 더 좋았을 곳(어떤 숫자가 필요한지)`;
    }
    function openClaudePromptModal() {
      const job = getCurrentJob();
      if (!job || !(job.questions || []).length) { alert('문항이 아직 없어요. 먼저 RUN 으로 문항을 만들어 주세요.'); return; }
      const p = buildClaudePrompt(job);
      document.getElementById('cp-prompt').value = p;
      document.getElementById('cp-sub').textContent = `${job.company} · 문항 ${job.questions.length}개`;
      const nExp = promptExperiences().length;
      document.getElementById('cp-meta').textContent = `프롬프트 ${p.length.toLocaleString()}자 · 경험 ${nExp}개 전체 포함 · 공고 분석·경험 배정은 Claude 가 함`;
      const wEl = document.getElementById('cp-warn');
      if (wEl) {
        const audit = (state.experiences || []).map(auditExperience);
        const noNum = audit.filter(a => a.nums === 0).length;
        const w = noNum ? `ℹ 성과(R)에 수치가 없는 경험이 ${noNum}개 있어요. 🗂️ 내 경험 창고에서 채우면 초안에 수치가 더 들어갑니다.` : '';
        wEl.textContent = w; wEl.classList.toggle('hidden', !w);
      }
      const ck = document.getElementById('cp-check'); if (ck) { ck.innerHTML = ''; ck.classList.add('hidden'); }
      const tg = document.getElementById('cp-target');
      if (tg) tg.innerHTML = '<option value="">자동(JSON 전체·일부)</option>' + job.questions.map((q, i) => `<option value="${i + 1}">${i + 1}번 문항만 — 글 그대로 저장</option>`).join('');
      let saved = ''; try { saved = localStorage.getItem('jasoseo_cp_draft_' + job.id) || ''; } catch (e) {}
      document.getElementById('cp-result').value = saved;
      document.getElementById('cp-msg').textContent = saved ? '이전에 붙여넣다 만 내용을 불러왔어요.' : '';
      document.getElementById('claude-prompt-modal').classList.remove('hidden');
      applyClaudePromptExpand();
    }
    // 펼치기: 프롬프트(좌) / 결과 붙여넣기(우) 두 칸으로 크게 보기
    function applyClaudePromptExpand() {
      let on = false; try { on = localStorage.getItem('jasoseo_cp_expand') === '1'; } catch (e) {}
      const box = document.getElementById('cp-box'), body = document.getElementById('cp-body'), btn = document.getElementById('cp-expand-btn');
      const ta = document.getElementById('cp-prompt'), rs = document.getElementById('cp-result');
      if (!box) return;
      box.classList.toggle('max-w-3xl', !on); box.classList.toggle('max-w-[96vw]', on); box.classList.toggle('h-[92vh]', on);
      body.classList.toggle('flex-col', !on); body.classList.toggle('flex-row', on); body.classList.toggle('overflow-y-auto', !on); body.classList.toggle('overflow-hidden', on);
      ['cp-left', 'cp-right'].forEach(id => { const e = document.getElementById(id); e.classList.toggle('w-1/2', on); e.classList.toggle('min-w-0', on); });
      ta.rows = on ? 30 : 9; rs.rows = on ? 30 : 8;
      ta.classList.toggle('h-full', on); rs.classList.toggle('h-full', on);
      ta.classList.toggle('resize-none', on); rs.classList.toggle('resize-none', on);
      ta.classList.toggle('flex-1', true); rs.classList.toggle('flex-1', true);
      if (btn) btn.textContent = on ? '⤡ 줄이기' : '⤢ 펼치기';
    }
    function toggleClaudePromptExpand() {
      let on = false; try { on = localStorage.getItem('jasoseo_cp_expand') === '1'; localStorage.setItem('jasoseo_cp_expand', on ? '0' : '1'); } catch (e) {}
      applyClaudePromptExpand();
    }
    function saveCpDraft() {
      const job = getCurrentJob(); if (!job) return;
      try { const v = document.getElementById('cp-result').value; if (v) localStorage.setItem('jasoseo_cp_draft_' + job.id, v); else localStorage.removeItem('jasoseo_cp_draft_' + job.id); } catch (e) {}
    }
    function closeClaudePromptModal() { document.getElementById('claude-prompt-modal').classList.add('hidden'); }
    // 프롬프트를 복사하고 Claude 새 채팅을 연다. (다른 사이트 입력창에 웹이 직접 붙여넣을 수는 없어서, 열린 채팅창에서 Ctrl+V 만 하면 된다)
    function sendToClaude() {
      const ta = document.getElementById('cp-prompt');
      const open = () => { window.open('https://claude.ai/new', '_blank', 'noopener'); showToast('📋 복사했어요. 열린 Claude 새 채팅에서 Ctrl+V(Mac은 ⌘V) 후 전송하세요.', 'success'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(open, () => { ta.select(); document.execCommand('copy'); open(); });
      else { ta.select(); document.execCommand('copy'); open(); }
    }
    function copyClaudePrompt() {
      const ta = document.getElementById('cp-prompt');
      const done = () => showToast('📋 프롬프트를 복사했어요. Claude 채팅에 붙여넣으세요.', 'success');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, () => { ta.select(); document.execCommand('copy'); done(); });
      else { ta.select(); document.execCommand('copy'); done(); }
    }
    // 초안 자동 검사: 글자수, 80자 넘는 문장, 합쇼체, 마크다운·이모지, 문항 간 중복
    function splitSentences(text) {
      return String(text || '').split('\n').filter(l => l.trim() && !/^\s*\[.*\]\s*$/.test(l))
        .flatMap(l => l.split(/(?<=[.!?])\s+/)).map(x => x.trim()).filter(Boolean);
    }
    function checkEssays(job) {
      const { lo, hi } = getLimitRange();
      const qs = job.questions || [];
      const drafts = qs.map(q => String((q.versions[q.versions.length - 1] || {}).text || ''));
      const perQ = qs.map((q, i) => {
        const t = drafts[i], issues = [];
        if (!t.trim()) return { no: i + 1, empty: true, issues };
        const min = Math.ceil(q.limit * lo / 100), max = Math.floor(q.limit * hi / 100);
        if (t.length > q.limit) issues.push({ kind: 'len', msg: `${t.length}자로 제한 ${q.limit}자 초과 → ${t.length - max}~${t.length - min}자 줄이기`, fix: `${t.length}자입니다. ${min}~${max}자가 되도록 ${t.length - max}~${t.length - min}자 줄여 주세요.` });
        else if (t.length > max) issues.push({ kind: 'len', msg: `${t.length}자 → 목표 ${min}~${max}자, ${t.length - max}자 이상 줄이기`, fix: `${t.length}자입니다. ${min}~${max}자가 되도록 ${t.length - max}~${t.length - min}자 줄여 주세요.` });
        else if (t.length < min) issues.push({ kind: 'len', msg: `${t.length}자 → 목표 ${min}~${max}자, ${min - t.length}자 이상 늘리기`, fix: `${t.length}자입니다. ${min}~${max}자가 되도록 ${min - t.length}~${max - t.length}자 늘려 주세요(새 사실 없이 기존 경험을 구체화).` });
        const sents = splitSentences(t);
        const long = [...new Set(sents)].filter(x => x.length > 80);
        if (long.length) issues.push({ kind: 'long', msg: `80자 넘는 문장 ${long.length}개`, fix: `80자를 넘는 문장을 나눠 주세요: ${long.map(x => `"${x.slice(0, 30)}…"(${x.length}자)`).join(', ')}` });
        const notHap = [...new Set(sents)].filter(x => /[가-힣][.!?]?$/.test(x) && !/(니다|니까|세요|까요|입니다)[.!?]?$/.test(x));
        if (notHap.length) issues.push({ kind: 'tone', msg: `합쇼체가 아닌 문장 ${notHap.length}개`, fix: `합쇼체로 바꿔 주세요: ${notHap.map(x => `"…${x.slice(-15)}"`).join(', ')}` });
        if (/\*\*|^\s*#|^\s*[-*•]\s/m.test(t) || /\p{Extended_Pictographic}/u.test(t)) issues.push({ kind: 'md', msg: '마크다운 기호·이모지 사용', fix: '마크다운 기호(**, #, - 목록)와 이모지를 빼고 일반 텍스트로 써 주세요.' });
        return { no: i + 1, issues };
      });
      // 문항 간 중복: 같은 수치·수상 표현, 15자 이상 같은 구절
      const dup = [];
      const facts = drafts.map(t => new Set((t.match(/\d[\d,.~]*\s*(?:%|개|명|건|회|위|년|개월|주|일|시간|원|만 원|억|배)|최우수상|우수상|대상|금상|은상|동상|장려상/g) || []).map(x => x.replace(/\s+/g, ''))));
      const seenF = {};
      facts.forEach((set, i) => set.forEach(f => { (seenF[f] = seenF[f] || []).push(i + 1); }));
      Object.entries(seenF).forEach(([f, arr]) => { if (arr.length > 1) dup.push({ msg: `"${f}" ${arr.join('·')}번에 반복`, fix: `"${f}" 표현은 ${arr[0]}번 문항에만 남기고 ${arr.slice(1).join('·')}번에서는 다른 내용으로 바꿔 주세요.` }); });
      const norm = drafts.map(t => t.replace(/\s+/g, ''));
      for (let a = 0; a < norm.length; a++) for (let b = a + 1; b < norm.length; b++) {
        if (!norm[a] || !norm[b]) continue;
        for (let k = 0; k + 15 <= norm[a].length; k += 5) {
          const g = norm[a].slice(k, k + 15);
          if (/^\[/.test(g)) continue;
          if (norm[b].includes(g)) { dup.push({ msg: `${a + 1}·${b + 1}번에 같은 구절 "${g}…"`, fix: `${a + 1}번과 ${b + 1}번에 같은 구절("${g}…")이 있어요. ${b + 1}번 표현을 바꿔 주세요.` }); break; }
        }
      }
      return { perQ, dup, ok: perQ.every(x => !x.issues.length) && !dup.length };
    }
    function renderEssayCheck(job, res) {
      const el = document.getElementById('cp-check'); if (!el) return;
      const lines = [], fixes = [];
      res.perQ.forEach(x => {
        if (x.empty) { lines.push(`<li class="text-slate-500">${x.no}번 · 초안 없음</li>`); return; }
        if (!x.issues.length) { lines.push(`<li class="text-emerald-700">${x.no}번 · ✓ 통과</li>`); return; }
        lines.push(`<li class="text-rose-700">${x.no}번 · ${x.issues.map(i => escapeHtml(i.msg)).join(' · ')}</li>`);
        fixes.push(`- ${x.no}번 문항: ` + x.issues.map(i => i.fix).join(' '));
      });
      res.dup.slice(0, 6).forEach(d => { lines.push(`<li class="text-amber-700">중복 · ${escapeHtml(d.msg)}</li>`); fixes.push('- ' + d.fix); });
      const fixText = fixes.length ? `방금 쓴 자기소개서를 아래 문제만 고쳐 주세요. 문제없는 부분은 그대로 두고, 고친 문항만 읽기용 초안과 JSON({\"essays\":[…]}, 고친 문항의 index 만)으로 다시 내보내 주세요. 앱에서 고친 문항만 바꿔 저장합니다.\n${fixes.join('\n')}` : '';
      el.innerHTML = `<div class="rounded-lg border ${res.ok ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'} p-3 text-[11px] space-y-2">
        <div class="font-bold text-slate-800">🔎 자동 검사 결과 ${res.ok ? '— 모두 통과' : ''}</div>
        <ul class="space-y-0.5">${lines.join('')}</ul>
        ${fixText ? `<div class="flex items-center gap-2"><span class="text-slate-600">고칠 점을 정리한 요청문을 같은 Claude 채팅에 붙여넣으세요.</span><button onclick="copyFixRequest()" class="ml-auto shrink-0 px-3 py-1 rounded-md font-bold bg-rose-600 text-white hover:bg-rose-700">📋 수정 요청 복사</button></div>` : ''}
      </div>`;
      el.dataset.fix = fixText;
      el.classList.remove('hidden');
    }
    function copyFixRequest() {
      const t = (document.getElementById('cp-check') || {}).dataset?.fix || ''; if (!t) return;
      const done = () => showToast('📋 수정 요청을 복사했어요. 같은 Claude 채팅에 붙여넣으세요.', 'success');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => alert(t)); else alert(t);
    }
    function checkCurrentEssays() {
      const job = getCurrentJob(); if (!job) return;
      renderEssayCheck(job, checkEssays(job));
    }
    function importClaudeResult() {
      const job = getCurrentJob(); if (!job) return;
      const msg = document.getElementById('cp-msg');
      const raw = document.getElementById('cp-result').value.trim();
      if (!raw) { msg.textContent = '붙여넣은 내용이 없어요.'; return; }
      let items = null;
      const target = Number((document.getElementById('cp-target') || {}).value || 0);
      if (target) {
        let t = raw.replace(/```(?:json|text)?/gi, '').trim();
        try { const o = JSON.parse(t); const d = o && (o.draft || (o.essays && o.essays[0] && o.essays[0].draft)); if (typeof d === 'string') t = d.trim(); } catch (e) {}
        items = [{ index: target, draft: t }];
      }
      const m = raw.replace(/```(?:json)?/gi, '').trim();
      // 답변 전체를 붙여넣어도 되도록 "essays" 가 들어 있는 JSON 덩어리를 찾는다
      const tryParse = (txt) => { try { const o = JSON.parse(txt); return Array.isArray(o) ? o : (o && o.essays) || null; } catch (e) { return null; } };
      const k = m.indexOf('{"essays"') >= 0 ? m.indexOf('{"essays"') : m.search(/\{\s*"essays"/);
      if (k >= 0) items = tryParse(m.slice(k, m.lastIndexOf('}') + 1));
      if (!items) { const a = m.indexOf('{'), b = m.lastIndexOf('}'); if (a >= 0) items = tryParse(m.slice(a, b + 1)); }
      if (!items) { const a = m.indexOf('['), b = m.lastIndexOf(']'); if (a >= 0) items = tryParse(m.slice(a, b + 1)); }
      const qs = job.questions || [];
      if (!items) {
        if (qs.length === 1) items = [{ index: 1, draft: raw }];
        else { msg.textContent = 'JSON 을 읽지 못했어요. Claude 답변의 JSON 코드 블록을 통째로 붙여넣어 주세요.'; return; }
      }
      const expByTag = {}; promptExperiences().forEach(e => { expByTag[e.tag] = e.title; });
      const nowStr = getNowFullStr(); let saved = 0;
      items.forEach((it, k2) => {
        if (!it || typeof it.draft !== 'string' || !it.draft.trim()) return;
        let idx = Number(it.index) - 1;
        if (!(idx >= 0 && idx < qs.length)) idx = qs.findIndex(q => it.title && q.title === it.title);
        if (!(idx >= 0 && idx < qs.length)) idx = k2 < qs.length ? k2 : -1;
        if (idx < 0) return;
        const q = qs[idx], text = it.draft.trim();
        const last = q.versions[q.versions.length - 1];
        if (last && last.text === text) { saved++; return; } // 같은 내용을 두 번 붙여넣으면 버전을 늘리지 않음
        if (q.versions.length === 1 && !String(q.versions[0].text || '').trim()) { q.versions[0].text = text; q.versions[0].memo = '🤖 Claude 작성 (프롬프트 붙여넣기)'; q.versions[0].time = nowStr; }
        else q.versions.push({ v: q.versions.length + 1, time: nowStr, memo: '🤖 Claude 작성 (프롬프트 붙여넣기)', text });
        const tags = Array.isArray(it.matchedExp) ? it.matchedExp : (typeof it.matchedExp === 'string' ? it.matchedExp.split(/[,\s]+/) : []);
        const titles = tags.map(t => expByTag[String(t).trim().toUpperCase()]).filter(Boolean);
        if (titles.length) q.matchedExp = titles.join(', ');
        saved++;
      });
      if (!saved) { msg.textContent = '저장할 초안을 찾지 못했어요. 형식을 확인해 주세요.'; return; }
      if (job.status === '작성전' || job.status === '수집됨') job.status = '수정중';
      saveState(); renderAll();
      const res = checkEssays(job);
      renderEssayCheck(job, res);
      document.getElementById('cp-result').value = ''; saveCpDraft();
      msg.textContent = `✅ ${saved}개 문항 저장 완료`;
      showToast(res.ok ? `📥 Claude 초안 ${saved}개 저장 — 자동 검사 모두 통과` : `📥 Claude 초안 ${saved}개 저장 — 고칠 점이 있어요(아래 검사 결과)`, res.ok ? 'success' : 'info');
    }

    const FIT_MAX_TRIES = 1;
    const FIT_MODEL = 'gemini-3.5-flash-lite'; // 글자수 보정은 항상 flash-lite (생각 토큰 거의 없어 빠르고 저렴)
    async function fitToLimit(text, limit, onStep = () => {}, override = null) {
      const { lo, hi } = getLimitRange();
      const min = override ? override.min : Math.ceil(limit * lo / 100), max = override ? override.max : Math.floor(limit * hi / 100);
      const target = Math.round((min + max) / 2);
      let cur = String(text || '').trim();
      const inRange = (t) => t.length >= min && t.length <= max;
      // AI 보정은 한 번만(비용 절감). 그래도 넘치면 아래에서 코드가 문장 단위로 잘라 맞춘다
      for (let i = 0; i < FIT_MAX_TRIES && !inRange(cur); i++) {
        onStep(`글자수 보정 중 · flash-lite (${cur.length}자 → 목표 ${min}~${max}자)`);
        try {
          if (cur.length > max) {
            const out = await geminiCall(`아래 자기소개서를 공백·줄바꿈 포함 ${min}~${max}자(목표 ${target}자)로 줄여 주세요.
현재 ${cur.length}자이며 약 ${cur.length - target}자를 줄여야 합니다. 덜 중요한 문장을 삭제하거나 압축하세요.
소제목과 핵심 메시지·경험 사실은 유지하고 없는 사실을 지어내지 마세요.
JSON 만 출력: {"essay": "고친 전체 본문"}

[본문]
${cur}`, { json: true, label: '📏 글자수 맞추기 › 줄이기', model: FIT_MODEL });
            if (out.essay && out.essay.trim()) cur = out.essay.trim();
          } else if (i < 2) {
            const out = await geminiCall(`아래 자기소개서를 공백·줄바꿈 포함 ${min}~${max}자(목표 ${target}자)로 늘려서 다시 써 주세요.
현재 ${cur.length}자이며 약 ${target - cur.length}자를 늘려야 합니다. 이미 쓴 경험의 구체적 행동·수치·배운 점을 보강하세요(새로운 사실 창작 금지).
소제목과 기존 내용은 유지하세요.
JSON 만 출력: {"essay": "고친 전체 본문"}

[본문]
${cur}`, { json: true, label: '📏 글자수 맞추기 › 늘리기', model: FIT_MODEL });
            if (out.essay && out.essay.trim()) cur = out.essay.trim();
          } else {
            // 계속 모자라면 추가할 문단만 따로 받아 본문 끝에 붙인다
            const gap = target - cur.length;
            const out = await geminiCall(`아래 자기소개서 끝에 이어 붙일 문단을 공백 포함 약 ${gap}자(${Math.max(40, gap - 30)}~${gap + 30}자)로 써 주세요.
앞 내용을 반복하지 말고, 입사 후 이 경험을 어떻게 활용할지 등 구체적 행동을 담으세요. 새로운 사실 창작 금지.
JSON 만 출력: {"addition": "이어 붙일 문단"}

[본문]
${cur}`, { json: true, label: '📏 글자수 맞추기 › 부족분 문단 추가', model: FIT_MODEL });
            if (out.addition && out.addition.trim()) cur = cur + '\n\n' + out.addition.trim();
          }
        } catch (e) { break; }
      }
      // 마지막 안전장치: 넘치면 문장 단위로 잘라 범위 안으로
      if (cur.length > max) cur = trimToSentence(cur, max, min);
      return { text: cur, len: cur.length, ok: cur.length <= limit, inRange: inRange(cur), min, max };
    }

    // RUN 누르면 먼저 "무엇을 하고 프롬프트에 뭐가 들어가는지" 알려 주고, 실행을 눌러야 시작한다
    let pendingRunIds = null;
    function runJobsByIds(ids) {
      if (isRunningBatch) { alert('이미 작성 중이에요. 끝날 때까지 기다려 주세요.'); return; }
      const clean = (ids || []).filter(Boolean).map(String);
      if (!clean.length) { alert('먼저 왼쪽 목록에서 자소서를 만들 공고를 체크해 주세요.'); return; }
      if (!state.apiKey || state.apiKey.trim().length <= 10) { runJobsByIdsGo(clean); return; } // 키 안내는 기존 경로에서
      const jobs = clean.map(id => state.jobs.find(j => String(j.id) === id)).filter(Boolean);
      const nExp = promptExperiences().length;
      const gl = (state.globalPrompt || '').length;
      const rows = jobs.slice(0, 3).map(j => {
        const jd = getJdDisplayText(j).text.length;
        const manual = (j.manualQuestions || '').trim();
        const nq = (j.questions || []).length;
        return `<li><b>${escapeHtml(j.company || '')}</b> · ${escapeHtml(j.role || '')}<br><span class="text-slate-500">공고 원문 ${jd.toLocaleString()}자${j.jdCleaned ? '(AI 정리본)' : ''} · 문항 ${manual ? '직접 입력한 문항 사용' : 'AI가 공고에서 추출'}${nq ? ` · 기존 문항 ${nq}개(같은 문항의 초안은 유지)` : ''}</span></li>`;
      }).join('') + (jobs.length > 3 ? `<li class="text-slate-500">… 외 ${jobs.length - 3}건</li>` : '');
      document.getElementById('rc-body').innerHTML = `
        <div class="text-[11px] font-bold text-slate-500 mb-1">대상 공고 ${jobs.length}건</div>
        <ul class="list-disc pl-5 space-y-1 mb-3">${rows}</ul>
        <div class="rounded-lg border border-indigo-200 bg-indigo-50 p-3 mb-3">
          <div class="font-bold text-indigo-800 mb-1">▶ RUN 이 지금 하는 일 (공고당 Gemini 3.8 flash 1회, 웹검색 포함)</div>
          <ol class="list-decimal pl-5 space-y-0.5">
            <li>공고 원문에서 <b>자소서 문항·글자수</b> 추출 (직접 입력한 문항이 있으면 그걸 사용)</li>
            <li>회사 <b>최근 6개월 기업 동향</b> 웹검색·요약</li>
            <li>문항을 빈 초안으로 저장하고 상태를 '수정중'으로 변경</li>
          </ol>
        </div>
        <div class="rounded-lg border border-amber-200 bg-amber-50 p-3 mb-3">
          <div class="font-bold text-amber-800 mb-1">📋 Claude 프롬프트에 들어가는 내용</div>
          <ol class="list-decimal pl-5 space-y-0.5">
            <li><b>[1] 공고 원문(JD)</b> — 저장된 원문 그대로(광고·안내 문구 제거, 최대 14,000자)</li>
            <li><b>[2] 공통 지침</b> — 지금 저장된 지침 ${gl.toLocaleString()}자</li>
            <li><b>[3] 경험 창고</b> — STAR 경험 <b>${nExp}개 전체</b></li>
            <li><b>[4] 기업 동향</b> — 위 2번 검색 결과(RUN 후 생성)</li>
            <li><b>[5] 작성할 문항</b> — 위 1번 결과 + 목표 글자수 범위(RUN 후 생성)</li>
          </ol>
        </div>
        <div class="text-[11px] text-slate-500 leading-relaxed">※ 공고 분석, 경험 배정, 초안 작성은 RUN 이 아니라 <b>Claude</b>가 합니다. 끝나면 프롬프트 창이 열려요(공고 1건일 때).</div>`;
      pendingRunIds = clean;
      document.getElementById('run-confirm-modal').classList.remove('hidden');
    }
    function closeRunConfirm() { document.getElementById('run-confirm-modal').classList.add('hidden'); pendingRunIds = null; }
    function confirmRun() { const ids = pendingRunIds; closeRunConfirm(); if (ids) runJobsByIdsGo(ids); }
    async function runJobsByIdsGo(ids) {
      if (isRunningBatch) { alert('이미 작성 중이에요. 끝날 때까지 기다려 주세요.'); return; }
      const ov = document.getElementById('editor-empty-overlay');
      if (ov && !ov.classList.contains('hidden')) saveManualQuestions(selectedJobId, true);
      ids = (ids || []).filter(Boolean).map(String);
      if (!ids.length) { alert('먼저 왼쪽 목록에서 자소서를 만들 공고를 체크해 주세요.'); return; }
      if (!state.apiKey || state.apiKey.trim().length <= 10) {
        alert('Gemini API 키가 필요해요. 오른쪽 위 [API 연결] 버튼에서 키를 입력한 뒤 다시 눌러 주세요.');
        if (typeof openApiKeyModal === 'function') openApiKeyModal();
        return;
      }
      if (ids.length >= 5 && !confirm(`${ids.length}건의 자소서를 작성해요. 공고당 AI를 2번 호출하고 몇 분 걸릴 수 있어요. 계속할까요?`)) return;
      isRunningBatch = true;
      updateRunButton();
      const prog = document.getElementById('run-progress');
      prog.classList.remove('hidden');
      showToast(`▶ 자소서 작성을 시작해요 (${ids.length}건)`, 'info');
      let done = 0; const problems = []; const okNames = [];
      let fatal = false;
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        const job = state.jobs.find(j => String(j.id) === id);
        if (!job) continue;
        const label = `${i + 1}/${ids.length} · ${job.company}`;
        prog.textContent = `작성 중 ${label}`;
        try {
          await generateEssaysForJob(job, (step, stage) => setRunBanner(stage ? { job: `${ids.length > 1 ? `[공고 ${i + 1}/${ids.length}] ` : ''}${job.company}`, stage, step } : `${label} — ${step}`));
          done++; okNames.push(job.company);
          if (job.fitWarning) problems.push(`• ${job.company}: 글자수 보정 후에도 ${job.fitWarning} — 채팅으로 줄여 달라고 요청해 주세요`);
          runSelected.delete(id);
          saveState();
          renderJobList();
          if (String(selectedJobId) === id) { renderCenterPanel(); renderEditor(); }
        } catch (err) {
          const msg = err.message || String(err);
          problems.push(`• ${job.company}: ${msg}`);
          if (err.code === 'NO_QUESTIONS') { job.needsQuestions = true; runSelected.delete(id); saveState(); } // 문항을 입력하기 전엔 다음 RUN 에 또 끼지 않게 체크 해제
          if (/quota|429|RESOURCE_EXHAUSTED|API key|API_KEY|permission|Gemini API 오류/i.test(msg) && err.code !== 'NO_QUESTIONS') { fatal = true; break; }
        }
      }
      setRunBanner('');
      isRunningBatch = false;
      prog.textContent = `완료 ${done}건` + (problems.length ? ` · 확인 필요 ${problems.length}건` : '');
      renderJobList();
      renderEditor();
      if (done) showToast(`✅ ${done}건 문항·경험 배정 완료 — [📋 Claude 프롬프트]로 초안을 받아 붙여넣으세요`, 'success');
      if (done && ids.length === 1 && String(selectedJobId) === ids[0]) openClaudePromptModal();
      if (problems.length) alert((fatal ? '작업을 중단했어요.\n\n' : '') + (okNames.length ? '✅ 작성 완료: ' + okNames.join(', ') + '\n\n' : '') + '아래 공고는 작성하지 못했어요.\n\n' + problems.join('\n') + (problems.some(p => p.includes('문항')) ? '\n\n문항을 찾지 못한 공고는 해당 공고를 열어 오른쪽 화면에 자소서 문항을 직접 붙여넣은 뒤 다시 작성해 주세요.' : ''));
    }

    // 특화 지침에 이름이 나온 경험 찾기. "N번 문항"이 함께 적혀 있으면 qi(0부터)도 돌려준다.
    // 경험 제목의 단어(대소문자 무시) 중 다른 경험 제목에 없는 단어가 지침에 있으면 그 경험을 언급한 것으로 본다.
    function specMentions(spec) {
      const out = [];
      if (!spec) return out;
      const exps = state.experiences || [];
      const toks = e => String(e.title || '').toLowerCase().split(/[^0-9a-z가-힣]+/).filter(t => t.length >= 3);
      const df = {}; exps.forEach(e => new Set(toks(e)).forEach(t => { df[t] = (df[t] || 0) + 1; }));
      const segs = String(spec).toLowerCase().split(/\n+|(?=\s\d+\.\s*\[)/).filter(x => x.trim());
      segs.forEach(seg => {
        const m = seg.match(/(\d)\s*번\s*문항/);
        const qi = m ? Number(m[1]) - 1 : null;
        const cand = exps.filter(e => { const t = toks(e).filter(x => df[x] === 1 && seg.includes(x)); return t.some(x => x.length >= 4) || t.length >= 2; });
        if (cand.length !== 1) return; // 모호하면 건드리지 않는다
        const prev = out.find(o => String(o.exp.id) === String(cand[0].id));
        if (prev) { if (prev.qi == null && qi != null) prev.qi = qi; return; }
        out.push({ exp: cand[0], qi });
      });
      return out;
    }
    // 특화 지침이 "N번 문항 ... 경험명" 식으로 경험을 지정하면 그 경험을 해당 문항의 중심 경험으로 우선 배정한다
    function applySpecOverrides(expPlan, questions, spec) {
      const forced = [];
      if (!expPlan || !spec) return forced;
      specMentions(spec).forEach(({ exp: e, qi }) => {
        if (qi == null || !(qi >= 0 && qi < expPlan.items.length)) return;
        const it = expPlan.items[qi];
        if (it.primary && String(it.primary.id) === String(e.id)) return;
        // 이미 다른 문항의 중심 경험이면 옮기지 않는다
        if (expPlan.items.some((o, k) => k !== qi && o.primary && String(o.primary.id) === String(e.id))) return;
        const old = it.primary;
        it.primary = { id: String(e.id), title: e.title, score: it.primary ? it.primary.score : 0, forced: true };
        it.secondary = (old && String(old.id) !== String(e.id)) ? { id: old.id, title: old.title, score: old.score } : it.secondary;
        forced.push(`${qi + 1}번 문항 ← ${e.title}`);
      });
      expPlan.forced = forced;
      return forced;
    }
    async function generateEssaysForJob(job, onStep = () => {}, opts = {}) {
      const WRITE = !!opts.write; // 기본: 문항·경험 배정까지만 하고 초안은 Claude 에게 받아 붙여넣는다
      const company = job.company || '';
      const role = job.role || '';
      const jdRaw = getJdDisplayText(job).text.slice(0, 14000);
      if (jdRaw.length < 30) throw new Error('공고 본문이 비어 있어요.');
      const expJson = JSON.stringify(state.experiences);

      // 1단계: 이 공고에서 작성해야 하는 문항 확인 + 공고 특화 지침 + 기업 리포트
      onStep('공고 본문을 읽고 자소서 문항·기업 동향을 웹 검색으로 확인하는 중 (30초~1분 걸릴 수 있어요)', 1);
      let questions = parseManualQuestions(job.manualQuestions, job.manualDefaultLimit);
      const analyzePrompt = `
당신은 대한민국 채용 전문 컨설턴트입니다. 아래 채용공고를 분석하세요.

[공고 URL] ${job.url || ''}
[기업명 / 직무] ${company} / ${role}
[채용공고 원문] ${jdRaw}
[지원자 경험 창고(STAR)] ${expJson}

해야 할 일:
1) 이 공고에 지원할 때 작성해야 하는 "자기소개서 문항"을 찾으세요.${questions.length ? ' (사용자가 문항을 직접 입력했으므로 이 항목은 건너뛰고 questions 는 빈 배열로 두세요.)' : `
   - 공고 원문에 문항이 적혀 있으면 문구와 글자수 제한을 그대로 추출하세요.
   - 원문에 없으면 웹 검색으로 이 기업·직무의 이번 채용 자기소개서 문항을 찾으세요.
   - 확인되지 않으면 절대 임의로 만들지 말고 questions 를 빈 배열로, not_found 를 true 로 두세요.`}
2) (생략)
3) 웹 검색으로 확인되는 기업 최근 6개월 동향과 처우(초봉·연봉·복지) 리포트를 정리하세요. 검색으로 확인되지 않은 내용은 쓰지 말고, 값을 모르면 '확인 불가'로 표기하세요. 출처 URL은 직접 쓰지 마세요(검색 출처는 시스템이 따로 붙입니다).

반드시 JSON 만 출력:
{"not_found": false,
 "questions": [{"title": "1. 문항 제목", "question": "문항 원문", "limit": 700}],
  "research": {"news": [{"text": ""}], "strategy": [{"text": ""}], "talent": [{"text": ""}],
   "compensation": {"entrySalary": "", "avgSalary": "", "bonus": "", "benefits": ""}}}`;
      let analysis = {};
      try { analysis = await geminiCall(analyzePrompt, { json: true, search: true, label: '🆕 공고 등록/RUN › 기업 동향 리서치·문항 추출 (웹검색)', model: 'gemini-3.8-flash' }); analysis._sources = geminiCall.lastSources || []; }
      catch (e) { if (!questions.length) throw e; throw e; }
      if (!questions.length) {
        questions = (analysis.questions || []).filter(q => q && q.question).map((q, i) => ({
          title: q.title || `${i + 1}번 문항`, question: q.question, limit: Number(q.limit) || 700
        }));
      }
      if (!questions.length) {
        const err = new Error('자소서 문항을 공고에서 찾지 못했어요(문항 확인 필요).');
        err.code = 'NO_QUESTIONS';
        throw err;
      }
      const specPrompt = WRITE ? ((analysis.specialized_prompt || '').trim() || buildAutoSpecializedPrompt(company, role, jdRaw)) : ''; // Claude 작성 방식에서는 공고 해석도 Claude 가 한다

      // 1.5단계: 문항 ↔ 경험 벡터 매칭으로 문항별 소재 경험을 코드가 배정 (실패하면 예전 방식: AI가 고름)
      let expPlan = null, planParts = null;
      if (window.Match && WRITE) { // 기본(Claude 작성) 모드에서는 경험 배정도 Claude 가 한다
        onStep(`문항 ${questions.length}개의 의도를 풀어 쓰고 내 경험 ${(state.experiences || []).length}개와 벡터로 비교하는 중`, 2);
        try { expPlan = await Match.plan(job, questions, { jd: jdRaw }); applySpecOverrides(expPlan, questions, specPrompt); planParts = Match.promptParts(expPlan); }
        catch (e) { console.warn('경험 배정 실패, AI 자동 선택으로 진행:', e); job.planWarning = '경험 자동 배정 실패: ' + e.message; expPlan = null; }
        if (expPlan) job.planWarning = null;
      }
      const expBlock = planParts ? JSON.stringify(planParts.expList) : expJson;
      const qBlock = planParts ? JSON.stringify(questions.map((q, i) => ({ ...q, primary_exp: expPlan.items[i].primary ? planParts.tag[expPlan.items[i].primary.id] : null, secondary_exp: expPlan.items[i].secondary ? planParts.tag[expPlan.items[i].secondary.id] : null }))) : JSON.stringify(questions);
      const expRule = planParts
        ? `- 각 문항은 primary_exp 경험을 중심 소재로 STAR 구조로 쓰세요. secondary_exp 는 꼭 필요할 때만 보조로 한두 문장 쓰고, 그 밖의 경험은 쓰지 마세요.
- 경험 배정은 시스템이 문항 의도와 경험의 유사도로 정한 것입니다. [3] 특화 지침에 '어떤 경험을 쓰라'는 내용이 있어도 이 배정이 우선하며, 나머지 지침(말투·구성·키워드)은 그대로 따르세요.
- 배정된 경험에 없는 사실·수치는 지어내지 마세요.`
        : `- 경험 창고에 없는 사실은 지어내지 말고, 가장 관련 있는 경험을 골라 STAR 구조로 쓰세요.`;

      let essays;
      if (!WRITE) {
        onStep('Claude 에게 전달할 프롬프트 재료(문항·경험 창고·지침·기업 동향)를 정리하는 중', 2);
        essays = questions.map(q => ({ title: q.title, question: q.question, limit: q.limit, draft: '' }));
        job.fitWarning = null;
      } else {
      // 2단계: JD + 공통 지침 + 특화 지침 + 경험 창고 + 기업 리포트로 문항별 초안 작성
      onStep(`배정된 경험으로 문항 ${questions.length}개의 초안을 AI가 쓰는 중 (1~2분 걸릴 수 있어요)`, 3);
      const writePrompt = `
당신은 대한민국 채용 전문 컨설턴트이자 자기소개서 작성 전문가입니다.
아래 모든 자료를 반영해, 각 문항에 대한 완성된 자기소개서 초안을 작성하세요.

[1. 채용공고 원문(JD)]
${jdRaw}

[2. 공통 작성 지침]
${state.globalPrompt}

[3. 이 공고 특화 지침]
${specPrompt}

[4. ${planParts ? '문항별로 배정된 지원자 경험(STAR, id 로 참조)' : '지원자 경험 창고(STAR)'}]
${expBlock}

[5. 기업 동향·처우 참고]
${JSON.stringify(analysis.research || {})}

[작성할 문항]
${qBlock}

규칙:
- 문항마다 글자수 제한(limit)의 ${limitRangeText()}(공백 포함)로 작성하세요. 제한을 넘기면 안 됩니다.
${expRule}
- 공고의 담당업무·자격요건 키워드를 자연스럽게 반영하세요.

반드시 JSON 만 출력:
{"essays": [{"title": "문항 제목", "question": "문항 원문", "limit": 700, "matchedExp": "활용한 핵심 경험 제목", "draft": "소제목과 본문이 있는 완성 초안"}]}`;
      const written = await geminiCall(writePrompt, { json: true, label: '▶ 공고 RUN › 자소서 문항별 초안 작성' });
      essays = (written.essays || []).filter(e => e && e.draft);
      if (!essays.length) throw new Error('AI가 초안을 만들지 못했어요. 다시 시도해 주세요.');
      const fitNotes = [];
      onStep('작성된 초안의 글자수를 공백 포함으로 세어 확인하는 중', 4);
      // 문항별 글자수 보정을 동시에 실행 (flash-lite)
      let fitDone = 0;
      await Promise.all(essays.map(async (es, i) => {
        const lim = Number(questions[i]?.limit) || Number(es.limit) || 700;
        es.limit = lim;
        onStep(`문항 ${essays.length}개 동시 보정 중 · flash-lite (${fitDone}/${essays.length} 완료)`, 4);
        const r = await fitToLimit(es.draft, lim, () => {});
        es.draft = r.text;
        fitDone++;
        onStep(`문항 ${essays.length}개 동시 보정 중 · flash-lite (${fitDone}/${essays.length} 완료)`, 4);
        if (!r.ok) fitNotes.push(`${i + 1}번 문항 ${r.len}자(제한 ${lim}자 초과)`);
      }));
      if (fitNotes.length) job.fitWarning = fitNotes.join(', '); else job.fitWarning = null;
      }
      const nowStr = getNowFullStr();
      job.extra = job.extra || {};
      if (WRITE) job.specializedPrompt = specPrompt; // 기본 방식에서는 특화 지침을 만들지도 쓰지도 않는다(기존 값은 그대로 둠)
      if (analysis.research) {
        // AI가 적은 출처 주소는 신뢰하지 않고 제거, 웹 검색이 실제로 찾은 출처만 따로 붙임
        ['news', 'strategy', 'talent'].forEach(k => { analysis.research[k] = (analysis.research[k] || []).map(it => ({ text: it.text || '', sourceTitle: '', sourceUrl: '' })); });
        if (analysis.research.compensation) { analysis.research.compensation.sourceTitle = ''; analysis.research.compensation.sourceUrl = ''; }
        const seen = new Set();
        analysis.research.sources = (analysis._sources || []).filter(x => { const k = x.title || x.url; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
        job.research = analysis.research;
      }
      const prevQs = WRITE ? [] : (job.questions || []);
      const normQ = t => String(t || '').replace(/\s+/g, '');
      job.questions = essays.map((es, idx) => {
        const matched = (expPlan && expPlan.items[idx]?.primary) ? [expPlan.items[idx].primary.title, expPlan.items[idx].secondary?.title].filter(Boolean).join(', ') : (es.matchedExp || (WRITE ? '경험 창고에서 AI가 선택' : 'Claude 가 배정 (결과 붙여넣기 후 표시)'));
        const old = prevQs.find(pq => normQ(pq.question) === normQ(es.question || questions[idx]?.question));
        if (old) { old.limit = Number(es.limit) || old.limit; if (WRITE || !old.matchedExp) old.matchedExp = matched; return old; } // 이미 쓴 초안·대화는 보존
        return {
        id: `q-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        title: es.title || questions[idx]?.title || `${idx + 1}번 문항`,
        question: es.question || questions[idx]?.question || '',
        limit: Number(es.limit) || questions[idx]?.limit || 700,
        // 배정이 있으면 AI가 적어 준 문장이 아니라 코드가 배정한 경험을 기록
        matchedExp: matched,
        lastEvaluation: null,
        chatHistory: [{ role: 'ai', text: WRITE ? `[${es.title || `${idx + 1}번 문항`}] 초안을 작성했어요. 수정하고 싶은 방향을 채팅으로 말씀해 주세요.` : `[${es.title || `${idx + 1}번 문항`}] 문항을 확인했어요. 상단 [📋 Claude 프롬프트]로 초안을 받아 붙여넣어 주세요.`, time: getNowTime() }],
        versions: [{ v: 1, time: nowStr, memo: WRITE ? ('▶ RUN: 공고 문항 분석 + JD·공통·특화 지침 반영' + (expPlan ? ' + 🧭 경험 자동 배정' : '') + ' + 글자수 자동 보정') : '▶ RUN: 문항 확인 — 초안은 Claude 에게 받아 붙여넣기', text: es.draft || '' }]
        };
      });
      // 배정 결과는 job.extra 에 문항 id 별로 저장(계정 간 동기화됨) → 코치의 🧭 경험 배정 탭에서 확인
      job.extra = job.extra || {};
      if (expPlan) {
        const byQ = {};
        job.questions.forEach((q, i) => { if (expPlan.items[i]) byQ[q.id] = expPlan.items[i]; });
        job.extra.expPlan = { at: expPlan.at, model: expPlan.model, cap: expPlan.cap, byQ, forced: expPlan.forced || [] };
      } else delete job.extra.expPlan;
      job.needsQuestions = false;
      job.status = '수정중';
    }

    function selectJob(jobId) {
      selectedJobId = jobId;
      selectedQuestionIdx = 0;
      isEditingResearch = false;
      isEditingJd = false;
      isResearchExpanded = false;
      renderAll();
    }

    function toggleResearchAccordion() {
      isResearchExpanded = !isResearchExpanded;
      renderCenterPanel();
    }

    // 근거가 되는 실제 출처인지 판별 (홈페이지 첫 화면, 검색 결과, 채용 사이트, 공고 자체는 제외)
    function isRealSource(url) {
      try {
        const u = new URL(String(url || ''));
        if (!/^https?:$/.test(u.protocol)) return false;
        if (u.hostname.includes('vertexaisearch.cloud.google.com')) return true; // Gemini 웹 검색 출처
        if ((u.pathname === '/' || u.pathname === '') && !u.search) return false;
        if (/(^|\.)(search\.naver\.com|search\.daum\.net|bing\.com)$/.test(u.hostname)) return false;
        if (/google\.[a-z.]+$/.test(u.hostname) && u.pathname.startsWith('/search')) return false;
        if (/(^|\.)(incruit\.com|saramin\.co\.kr|jobkorea\.co\.kr|catch\.co\.kr|jasoseol\.com|jaut\.io|wanted\.co\.kr)$/.test(u.hostname)) return false;
        return true;
      } catch (e) { return false; }
    }

    function renderCenterPanel() {
      const job = getCurrentJob();
      if (!job) return;

      document.getElementById('center-company-title').textContent = `${job.company} · ${job.role}`;
      const originA = document.getElementById('jd-origin-url');
      const altA = document.getElementById('jd-origin-url-alt');
      originA.classList.toggle('hidden', !job.url);
      // 인크루트 PC 주소(job.incruit.com)가 접속 오류/시간초과일 때가 있어 기본 링크를 모바일 주소로 열고, PC 주소는 보조 링크로 둠
      const mobile = (job.url || '').replace(/^https?:\/\/job\.incruit\.com\//, 'https://m.incruit.com/');
      const isIncruit = !!job.url && mobile !== job.url;
      if (job.url) originA.href = isIncruit ? mobile : job.url;
      altA.classList.toggle('hidden', !isIncruit);
      altA.textContent = 'PC 주소로 열기 ↗';
      altA.title = '기본 링크(모바일 주소)와 같은 공고의 PC 주소예요. 접속 시간초과가 나면 쓰지 마세요.';
      if (isIncruit) altA.href = job.url;

      document.getElementById('jd-clean-badge').classList.toggle('hidden', !job.jdCleaned);
      document.getElementById('btn-restore-jd').classList.toggle('hidden', !job.jdRawOriginal);
      const isImageMode = (state.jdViewMode || 'image') === 'image' && !!job.jdImageData;
      document.getElementById('btn-jd-mode-image').className = isImageMode
        ? 'px-2.5 py-1 rounded-md text-[11px] font-bold bg-white text-indigo-700 shadow-sm transition flex items-center gap-1'
        : 'px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-600 hover:text-slate-900 transition flex items-center gap-1';
      document.getElementById('btn-jd-mode-text').className = !isImageMode
        ? 'px-2.5 py-1 rounded-md text-[11px] font-bold bg-white text-indigo-700 shadow-sm transition flex items-center gap-1'
        : 'px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-600 hover:text-slate-900 transition flex items-center gap-1';

      document.getElementById('jd-image-container').classList.toggle('hidden', !isImageMode);
      document.getElementById('jd-raw-container').classList.toggle('hidden', isImageMode);

      const accBody = document.getElementById('research-accordion-body');
      const accArrow = document.getElementById('research-accordion-arrow');
      accBody.classList.toggle('hidden', !isResearchExpanded);
      accArrow.textContent = isResearchExpanded ? '접기 ▲' : '펼치기 ▼';

      document.getElementById('btn-edit-research').textContent = isEditingResearch ? '편집 완료' : '리포트 내용/출처 편집';
      const researchContainer = document.getElementById('research-content');
      const sections = [
        { key: 'news', title: '📰 최근 6개월 주요 뉴스 & 이슈', color: 'border-blue-100 bg-blue-50/40' },
        { key: 'strategy', title: '🎯 핵심 사업 방향 & 직무 포인트', color: 'border-indigo-100 bg-indigo-50/40' },
        { key: 'talent', title: '💡 인재상 & 핵심 가치', color: 'border-emerald-100 bg-emerald-50/40' }
      ];

      researchContainer.innerHTML = sections.map(sec => {
        const items = job.research[sec.key] || [];
        return `
          <div class="rounded-lg border ${sec.color} p-3">
            <h4 class="font-bold text-[11px] text-slate-800 mb-2">${sec.title}</h4>
            <ul class="space-y-2">
              ${items.map((item, idx) => {
                if (isEditingResearch) {
                  return `
                    <li class="space-y-1 bg-white p-2 rounded border border-slate-200">
                      <textarea onchange="updateResearchItem('${sec.key}', ${idx}, 'text', this.value)" class="w-full text-xs border border-slate-200 rounded p-1" rows="2">${item.text}</textarea>
                      <div class="grid grid-cols-2 gap-1">
                        <input onchange="updateResearchItem('${sec.key}', ${idx}, 'sourceTitle', this.value)" value="${item.sourceTitle || ''}" placeholder="출처 이름" class="text-[10px] border border-slate-200 rounded px-1.5 py-1" />
                        <input onchange="updateResearchItem('${sec.key}', ${idx}, 'sourceUrl', this.value)" value="${item.sourceUrl || ''}" placeholder="https://..." class="text-[10px] border border-slate-200 rounded px-1.5 py-1" />
                      </div>
                    </li>
                  `;
                }
                return `
                  <li class="text-xs text-slate-700 leading-relaxed flex items-start gap-1.5">
                    <span class="text-indigo-500 font-bold">•</span>
                    <div>
                      <span>${item.text}</span>
                      ${isRealSource(item.sourceUrl) ? `
                        <a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition">
                          🔗 ${escapeHtml(item.sourceTitle || '원문 보기')} ↗
                        </a>
                      ` : `<span class="ml-1 text-[10px] text-slate-400" title="이 내용을 뒷받침하는 실제 기사 링크가 없어요. 확인 후 사용하세요.">출처 미확인</span>`}
                    </div>
                  </li>
                `;
              }).join('')}
            </ul>
            ${isEditingResearch ? `<button onclick="addResearchItem('${sec.key}')" class="mt-1.5 text-[11px] font-semibold text-indigo-600 hover:underline">+ 항목/출처 추가</button>` : ''}
          </div>
        `;
      }).join('') + ((job.research.sources || []).length ? `
          <div class="rounded-lg border border-slate-200 bg-white p-3">
            <h4 class="font-bold text-[11px] text-slate-800 mb-2">🔎 AI가 웹 검색으로 참고한 출처</h4>
            <div class="flex flex-wrap gap-1.5">
              ${job.research.sources.map(src => `<a href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer" class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100">🔗 ${escapeHtml(src.title || '출처')} ↗</a>`).join('')}
            </div>
          </div>` : '');

      const comp = job.research.compensation || {
        entrySalary: '공개된 신입초봉 정보 확인 중 (직접 입력 가능)',
        avgSalary: '공개된 평균연봉 정보 확인 중',
        bonus: '성과급 제도 정보 확인 중',
        benefits: '주요 복리후생 정보 확인 중',
        sourceTitle: '연봉·복지 검색',
        sourceUrl: `https://search.naver.com/search.naver?query=${encodeURIComponent(job.company + ' 초봉 연봉 복지')}`
      };

      if (isEditingResearch) {
        researchContainer.innerHTML += `
          <div class="rounded-lg border border-amber-200 bg-amber-50/50 p-3 space-y-2">
            <h4 class="font-bold text-[11px] text-amber-900">💰 연봉 · 성과급 · 복리후생 편집</h4>
            <div class="space-y-1.5 text-xs">
              <div>
                <label class="text-[10px] font-bold text-slate-600">신입 초봉</label>
                <input onchange="updateCompensationField('entrySalary', this.value)" value="${escapeHtml(comp.entrySalary || '')}" class="w-full text-xs border border-slate-200 rounded px-2 py-1 bg-white" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-slate-600">평균 연봉</label>
                <input onchange="updateCompensationField('avgSalary', this.value)" value="${escapeHtml(comp.avgSalary || '')}" class="w-full text-xs border border-slate-200 rounded px-2 py-1 bg-white" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-slate-600">성과급 / 인센티브</label>
                <input onchange="updateCompensationField('bonus', this.value)" value="${escapeHtml(comp.bonus || '')}" class="w-full text-xs border border-slate-200 rounded px-2 py-1 bg-white" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-slate-600">주요 복지</label>
                <textarea onchange="updateCompensationField('benefits', this.value)" rows="2" class="w-full text-xs border border-slate-200 rounded p-1.5 bg-white">${escapeHtml(comp.benefits || '')}</textarea>
              </div>
              <div class="grid grid-cols-2 gap-1">
                <input onchange="updateCompensationField('sourceTitle', this.value)" value="${escapeHtml(comp.sourceTitle || '')}" placeholder="출처 이름" class="text-[10px] border border-slate-200 rounded px-1.5 py-1 bg-white" />
                <input onchange="updateCompensationField('sourceUrl', this.value)" value="${escapeHtml(comp.sourceUrl || '')}" placeholder="https://..." class="text-[10px] border border-slate-200 rounded px-1.5 py-1 bg-white" />
              </div>
            </div>
          </div>
        `;
      } else {
        researchContainer.innerHTML += `
          <div class="rounded-lg border border-amber-200 bg-amber-50/40 p-3 space-y-2">
            <div class="flex items-center justify-between gap-1 flex-wrap">
              <h4 class="font-bold text-[11px] text-amber-900">💰 처우 · 연봉 · 성과급 · 주요 복지</h4>
              ${isRealSource(comp.sourceUrl) ? `
                <a href="${escapeHtml(comp.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white text-amber-800 border border-amber-200 hover:bg-amber-100 transition">
                  🔗 ${escapeHtml(comp.sourceTitle || '출처 보기')} ↗
                </a>
              ` : ''}
            </div>
            <div class="grid grid-cols-2 gap-1.5 text-[11px]">
              <div class="bg-white rounded-md p-2 border border-amber-100">
                <span class="text-[10px] font-bold text-slate-400 block">신입 초봉</span>
                <span class="font-bold text-slate-800 leading-snug block mt-0.5">${escapeHtml(comp.entrySalary || '확인 필요')}</span>
              </div>
              <div class="bg-white rounded-md p-2 border border-amber-100">
                <span class="text-[10px] font-bold text-slate-400 block">평균 연봉</span>
                <span class="font-bold text-slate-800 leading-snug block mt-0.5">${escapeHtml(comp.avgSalary || '확인 필요')}</span>
              </div>
            </div>
            <div class="bg-white rounded-md p-2 border border-amber-100 text-[11px] space-y-1">
              <div><strong class="text-amber-800">🎁 성과급:</strong> <span class="text-slate-700">${escapeHtml(comp.bonus || '공시/채용정보 확인 필요')}</span></div>
              <div><strong class="text-emerald-700">🌿 주요 복지:</strong> <span class="text-slate-700 leading-relaxed">${escapeHtml(comp.benefits || '채용공고 및 기업 복지 안내 참고')}</span></div>
            </div>
          </div>
        `;
      }

      const imgBox = document.getElementById('jd-uploaded-image-box');
      const imgEl = document.getElementById('jd-uploaded-image-el');
      const removeImgBtn = document.getElementById('btn-remove-jd-img');
      if (job.jdImageData) {
        imgBox.classList.remove('hidden');
        imgEl.src = job.jdImageData;
        removeImgBtn.classList.remove('hidden');
      } else {
        imgBox.classList.add('hidden');
        imgEl.src = '';
        removeImgBtn.classList.add('hidden');
      }
      document.getElementById('jd-visual-poster-body').innerHTML = renderVisualPosterCards(job);

      document.getElementById('btn-edit-jd').textContent = isEditingJd ? '원문 저장' : '원문 수정';
      const jdRawBody = document.getElementById('jd-raw-body');
      const jdDisp = getJdDisplayText(job);
      const tb = document.getElementById('jd-trim-bar');
      if (jdDisp.trimmed || job.showFullJd) {
        tb.classList.remove('hidden');
        tb.innerHTML = job.showFullJd
          ? `<span>수집된 전체 원문을 보는 중 (${jdDisp.full}자)</span><button onclick="toggleFullJd()" class="font-bold text-indigo-600 hover:underline">이 공고 부분만 보기</button>`
          : `<span>이 공고 내용만 보는 중 (전체 ${jdDisp.full}자 중 ${jdDisp.text.length}자) · 특화지침·자소서 작성 때 AI도 이 부분만 읽어요</span><button onclick="toggleFullJd()" class="font-bold text-indigo-600 hover:underline">전체 원문 보기</button>`;
      } else tb.classList.add('hidden');
      const rawText = jdDisp.text || '수집된 채용공고 원문이 없습니다.';
      if (isEditingJd) {
        jdRawBody.innerHTML = `
          <textarea onchange="updateJdRaw(this.value)" rows="24" class="w-full text-xs leading-relaxed border border-slate-300 rounded-lg p-3 font-sans focus:outline-none focus:border-indigo-500">${escapeHtml(job.jdRaw || '')}</textarea>
        `;
      } else {
        const displayHtml = job.jdHighlightedHtml ? job.jdHighlightedHtml : escapeHtml(rawText);
        jdRawBody.innerHTML = `
          <div id="jd-highlight-surface" class="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap break-words font-sans">${displayHtml}</div>
        `;
        bindHighlightClickHandlers();
      }
    }

    function toggleEditJd() {
      if (!isEditingJd && getCurrentJob().jdHighlightedHtml) {
        getCurrentJob().jdHighlightedHtml = null;
        showToast('원문 직접 수정 모드로 전환되어 기존 형광펜이 초기화되었습니다.');
      }
      isEditingJd = !isEditingJd;
      saveState();
      renderCenterPanel();
    }

    function updateJdRaw(val) {
      const job = getCurrentJob();
      job.jdRaw = val;
      job.jdHighlightedHtml = null;
      saveState();
    }

    function toggleEditResearch() {
      isEditingResearch = !isEditingResearch;
      saveState();
      renderCenterPanel();
    }

    function updateResearchItem(secKey, idx, field, val) {
      const job = getCurrentJob();
      job.research[secKey][idx][field] = val;
      saveState();
    }

    function addResearchItem(secKey) {
      const job = getCurrentJob();
      job.research[secKey].push({ text: '새로운 분석 내용을 입력하세요.', sourceTitle: '참고 링크', sourceUrl: 'https://' });
      saveState();
      renderCenterPanel();
    }

    function updateCompensationField(field, val) {
      const job = getCurrentJob();
      if (!job.research.compensation) {
        job.research.compensation = {};
      }
      job.research.compensation[field] = val;
      saveState();
    }

    // ---- 이 공고 부분만 보여주기 (메뉴/다른 공고/푸터 제거) ----
    function trimJdNoise(raw) {
      raw = String(raw || '');
      // 1) 인크루트형: 요약 + 근무환경/접수 정보 + [상세 요강] 만 남기고 나머지(합격 분석 안내, 문의 양식, 게시중단 안내 등) 제거
      const di = raw.indexOf('[상세 요강]');
      if (di > 0) {
        const head = raw.slice(0, di).split('\n').map(l => l.trim());
        const cutAt = head.findIndex(l => /^(최저임금계산에 대한 알림|Navi 합격 가능성 분석)/.test(l));
        const summary = (cutAt > 0 ? head.slice(0, cutAt) : [])
          .filter(l => l && !/^(D-\d+|D-Day|바로지원|\+)$/.test(l));
        const envStart = head.findIndex(l => l === '근무환경');
        let env = [];
        if (envStart >= 0) {
          let envEnd = head.findIndex((l, i) => i > envStart && /^(바로지원|채용관련 문의하기)$/.test(l));
          if (envEnd < 0) envEnd = head.length;
          env = head.slice(envStart, envEnd).filter(l => l && !/^남은 기간/.test(l) && !/^\d+일\s*\d+:\d+:\d+$/.test(l));
        }
        let detail = raw.slice(di + '[상세 요강]'.length).split('\n').map(l => l.replace(/\s+$/, ''));
        while (detail.length && /^\s*\d*\s*$/.test(detail[detail.length - 1])) detail.pop();
        while (detail.length && !detail[0].trim()) detail.shift();
        const parts = [];
        if (summary.length) parts.push('[공고 요약]\n' + summary.join('\n'));
        if (env.length) parts.push('[근무환경·접수]\n' + env.join('\n'));
        parts.push('[상세 요강]\n' + detail.join('\n'));
        const text = parts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
        if (text.length >= 80) return { text, trimmed: text.length < raw.length - 20 };
      }
      // 2) 일반: 모집 항목이 시작되는 줄부터, 푸터 앞까지
      const lines = raw.split('\n');
      const startRe = /(모집\s*부문|모집\s*요강|담당\s*업무|주요\s*업무|자격\s*요건|지원\s*자격|접수\s*기간|우대\s*사항|전형\s*절차)/;
      const endRe = /(회사\s*소개|이용\s*약관|개인정보\s*처리방침|고객\s*센터|사이트\s*맵|추천\s*공고|비슷한\s*공고|이\s*공고와|다른\s*공고|관련\s*공고|광고\s*문의|Copyright|ⓒ|All rights reserved)/i;
      const st = lines.findIndex(l => startRe.test(l));
      if (st < 0) return { text: raw, trimmed: false };
      let en = lines.length;
      for (let i = st + 3; i < lines.length; i++) { if (endRe.test(lines[i]) && lines[i].trim().length < 60) { en = i; break; } }
      const text = lines.slice(st, en).join('\n').replace(/\n{3,}/g, '\n\n').trim();
      if (text.length < 80) return { text: raw, trimmed: false };
      return { text, trimmed: text.length < raw.length - 20 };
    }

    function getJdDisplayText(job) {
      const raw = job.jdRaw || '';
      if (job.jdCleaned || job.showFullJd) return { text: raw, trimmed: false, full: raw.length };
      const r = trimJdNoise(raw);
      return { text: r.text, trimmed: r.trimmed, full: raw.length };
    }

    function toggleFullJd() {
      const job = getCurrentJob();
      if (!job) return;
      job.showFullJd = !job.showFullJd;
      job.jdHighlightedHtml = null;
      saveState(); renderCenterPanel();
    }

    // ---- 문항 직접 추가 ----
    function toggleAddQuestionForm() {
      document.getElementById('add-question-form').classList.toggle('hidden');
    }

    async function addQuestionManually(withDraft) {
      const job = getCurrentJob();
      if (!job) { alert('공고를 먼저 선택해 주세요.'); return; }
      const text = document.getElementById('aq-text').value.trim();
      const limit = Number(document.getElementById('aq-limit').value) || 700;
      if (text.length < 5) { alert('문항 내용을 입력해 주세요.'); return; }
      if (withDraft && (!state.apiKey || state.apiKey.trim().length <= 10)) {
        alert('AI 초안을 쓰려면 Gemini API 키가 필요해요. [API 연결]에서 입력해 주세요.');
        if (typeof openApiKeyModal === 'function') openApiKeyModal();
        return;
      }
      const n = (job.questions || []).length + 1;
      const q = {
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `${n}. ` + (text.length > 14 ? text.slice(0, 14) + '…' : text),
        question: text, limit, matchedExp: '전체 경험 참고', lastEvaluation: null,
        chatHistory: [], versions: [{ v: 1, time: getNowFullStr(), memo: '직접 추가한 문항', text: '' }]
      };
      job.questions = job.questions || [];
      job.questions.push(q);
      selectedQuestionIdx = job.questions.length - 1;
      document.getElementById('aq-text').value = '';
      document.getElementById('add-question-form').classList.add('hidden');
      saveState(); renderEditor();
      if (!withDraft) { showToast('문항을 추가했어요. 직접 작성하거나 채팅으로 AI에게 요청하세요.', 'success'); return; }
      setRunBanner('문항 초안 작성 중...');
      try {
        const jd = getJdDisplayText(job).text.slice(0, 14000);
        const out = await geminiCall(`당신은 자기소개서 작성 전문가입니다. 아래 자료를 모두 반영해 이 문항 하나의 초안을 작성하세요.

[1. 채용공고 원문(JD)]
${jd}

[2. 공통 작성 지침]
${state.globalPrompt}

[3. 이 공고 특화 지침]
${job.specializedPrompt || buildAutoSpecializedPrompt(job.company, job.role, jd)}

[4. 지원자 경험 창고(STAR)]
${JSON.stringify(state.experiences)}

[문항] ${text}
[글자수 제한] ${limit}자 (공백 포함 ${limitRangeText()}로 작성, 절대 초과 금지)
경험 창고에 없는 사실은 지어내지 마세요.
JSON 만 출력: {"matchedExp": "활용한 핵심 경험 제목", "draft": "완성 초안"}`, { json: true, label: '➕ 문항 추가 › 초안 작성', ctx: window.__curCtx && window.__curCtx() });
        if (!out.draft) throw new Error('초안이 비어 있어요.');
        const fr = await fitToLimit(out.draft, limit, (m) => setRunBanner(m));
        q.versions[0].text = fr.text;
        if (!fr.ok) showToast(`글자수가 ${fr.len}자로 제한(${limit}자)을 넘어요. 채팅으로 줄여 달라고 요청해 주세요.`, 'error');
        q.versions[0].memo = '직접 추가한 문항 + AI 초안 (JD·공통·특화 지침 반영)';
        q.matchedExp = out.matchedExp || q.matchedExp;
        if (job.status === '수집됨') job.status = '수정중';
        saveState(); renderEditor(); renderJobList();
        showToast('✅ 문항 초안을 작성했어요.', 'success');
      } catch (err) {
        alert('초안 작성에 실패했어요. 문항은 추가되어 있어요.\n' + (err.message || err));
      } finally { setRunBanner(''); }
    }

    function renderEditor() {
      try { applyEditorHead(); } catch (e) {}
      const job = getCurrentJob();
      const overlay = document.getElementById('editor-empty-overlay');
      if (!job || !(job.questions || []).length) {
        if (overlay) overlay.classList.toggle('hidden', !job);
        if (job) { const mq = document.getElementById('manual-questions'); if (mq && document.activeElement !== mq) mq.value = job.manualQuestions || ''; const dl = document.getElementById('manual-default-limit'); if (dl) dl.value = job.manualDefaultLimit || 700; }
        if (job) {
          document.getElementById('editor-role-badge').textContent = `${job.company} · ${job.role}`;
          document.getElementById('editor-job-status').value = job.status;
        }
        return;
      }
      if (overlay) overlay.classList.add('hidden');
      document.getElementById('editor-role-badge').textContent = `${job.company} · ${job.role}`;
      document.getElementById('editor-job-status').value = job.status;

      const qTabs = document.getElementById('question-tabs');
      qTabs.innerHTML = job.questions.map((q, idx) => `
        <button onclick="selectQuestion(${idx})" class="px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition ${idx === selectedQuestionIdx ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">
          ${q.title} ${q.lastEvaluation ? `(${q.lastEvaluation.total_score}점)` : ''}
        </button>
      `).join('');

      const q = getCurrentQuestion();
      isEditingQuestion = false;
      document.getElementById('edit-question-textarea').classList.add('hidden');
      document.getElementById('current-question-text').classList.remove('hidden');
      document.getElementById('btn-edit-question').textContent = '수정';
      document.getElementById('current-question-text').textContent = q.question;
      document.getElementById('current-char-limit').value = q.limit;
      document.getElementById('matched-exp-badge').textContent = q.matchedExp || '전체 경험 참고';
      document.getElementById('chat-question-label').textContent = `${q.title} 전용 수정 대화`;

      const latestVersion = q.versions[q.versions.length - 1];
      document.getElementById('version-count-badge').textContent = `v${latestVersion.v} (${q.versions.length}개)`;
      document.getElementById('essay-textarea').value = latestVersion.text;
      updateCharCount();
      updateEvalBadges();
      renderChatMessages();
    }

    function updateQuestionLimit(v) {
      const q = getCurrentQuestion();
      const n = Math.round(Number(v));
      if (!q || !(n >= 50)) { if (q) document.getElementById('current-char-limit').value = q.limit; return; }
      q.limit = n; saveState(); updateCharCount();
      showToast(`글자수 제한을 ${n}자로 바꿨어요. 이후 AI 수정 요청에 반영돼요.`, 'success');
    }

    let isEditingQuestion = false;
    function toggleEditQuestion() {
      const q = getCurrentQuestion();
      if (!q) return;
      const ta = document.getElementById('edit-question-textarea');
      if (!isEditingQuestion) {
        isEditingQuestion = true;
        ta.value = q.question;
        ta.classList.remove('hidden');
        document.getElementById('current-question-text').classList.add('hidden');
        document.getElementById('btn-edit-question').textContent = '저장';
        ta.focus();
      } else {
        const v = ta.value.trim();
        if (v.length < 3) { alert('문항 내용을 입력해 주세요.'); return; }
        q.question = v;
        const idx = (getCurrentJob().questions || []).indexOf(q) + 1;
        q.title = `${idx}. ` + (v.length > 14 ? v.slice(0, 14) + '…' : v);
        isEditingQuestion = false;
        saveState(); renderEditor();
        showToast('문항을 수정했어요. 이후 AI 수정 요청에 반영돼요.', 'success');
      }
    }

    function deleteCurrentQuestion() {
      const job = getCurrentJob(); const q = getCurrentQuestion();
      if (!job || !q) return;
      const hasText = (q.versions || []).some(v => (v.text || '').trim());
      if (!confirm(`"${q.title}" 문항을 정말 삭제하시겠습니까?` + (hasText ? '\n\n작성된 초안과 수정 이력도 함께 삭제되며 되돌릴 수 없어요.' : '\n\n삭제하면 되돌릴 수 없어요.'))) return;
      const delId = String(q.id);
      job.questions = job.questions.filter(x => x !== q);
      // 서버에도 지워야 새로고침·다른 기기에서 되살아나지 않는다
      try { if (supabaseClient) supabaseClient.from('essays').delete().eq('id', delId).then(() => {}, () => {}); } catch (e) {}
      job.questions.forEach((x, i) => { x.title = x.title.replace(/^\d+\.\s*/, `${i + 1}. `); });
      selectedQuestionIdx = Math.max(0, Math.min(selectedQuestionIdx, job.questions.length - 1));
      isEditingQuestion = false;
      saveState(); renderEditor(); renderJobList();
      showToast('문항을 삭제했어요.');
    }

    function selectQuestion(idx) {
      selectedQuestionIdx = idx;
      renderEditor();
    }

    function updateCharCount() {
      const q = getCurrentQuestion();
      const text = document.getElementById('essay-textarea').value;
      const withSpace = text.length;
      const withoutSpace = text.replace(/\s/g, '').length;

      document.getElementById('count-with-space').textContent = withSpace;
      document.getElementById('count-without-space').textContent = withoutSpace;

      const statusEl = document.getElementById('limit-status-text');
      if (withSpace > q.limit) {
        statusEl.textContent = `⚠️ 초과 (+${withSpace - q.limit}자)`;
        statusEl.className = 'font-semibold text-rose-600';
      } else {
        statusEl.textContent = `✅ 적정 (${q.limit - withSpace}자 여유)`;
        statusEl.className = 'font-semibold text-emerald-600';
      }
    }

    // ==========================================
    // 💬 문항별 AI 대화형 수정 챗 로직
    // ==========================================
    function renderChatMessages() {
      const q = getCurrentQuestion();
      if (!q.chatHistory) {
        q.chatHistory = [{
          role: 'ai',
          text: `[${q.title}] 전용 수정 채팅창입니다. 수정하고 싶은 방향을 입력해 주세요!`,
          time: '방금 전'
        }];
      }

      const container = document.getElementById('chat-messages');
      container.innerHTML = q.chatHistory.map(msg => {
        if (msg.role === 'user') {
          return `
            <div class="flex flex-col items-end">
              <div class="bg-indigo-600 text-white text-xs leading-relaxed px-3.5 py-2.5 rounded-2xl rounded-tr-sm max-w-[88%] shadow-sm whitespace-pre-wrap">${escapeHtml(msg.text)}</div>
              <span class="text-[10px] text-slate-400 mt-1">${msg.time || ''}</span>
            </div>
          `;
        }
        return `
          <div class="flex flex-col items-start">
            <div class="bg-white border border-slate-200 text-slate-800 text-xs leading-relaxed px-3.5 py-2.5 rounded-2xl rounded-tl-sm max-w-[92%] shadow-sm whitespace-pre-wrap">${escapeHtml(msg.text)}</div>
            <span class="text-[10px] text-slate-400 mt-1">AI 에디터 · ${msg.time || ''}</span>
          </div>
        `;
      }).join('');

      if (isChatLoading) {
        container.innerHTML += `
          <div class="flex items-start">
            <div class="bg-white border border-indigo-200 text-indigo-600 text-xs px-3.5 py-2.5 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-2">
              <span class="animate-spin">⏳</span> 자소서 본문을 다듬어 반영하는 중...
            </div>
          </div>
        `;
      }

      container.scrollTop = container.scrollHeight;
    }

    function escapeHtml(str) {
      return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function handleChatKeydown(e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendChatMessage();
      }
    }

    function quickChatPrompt(text) {
      document.getElementById('chat-input').value = text;
      sendChatMessage();
    }

    function clearCurrentChat() {
      const q = getCurrentQuestion();
      q.chatHistory = [{
        role: 'ai',
        text: `[${q.title}] 대화 내역을 초기화했습니다. 현재 에디터의 본문을 기준으로 새로운 수정 요청을 입력해 주세요!`,
        time: getNowTime()
      }];
      saveState();
      renderChatMessages();
    }

    function getNowTime() {
      const now = new Date();
      return `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    }

    function extractHighlightedSnippets(job) {
      if (!job.jdHighlightedHtml) return '';
      const temp = document.createElement('div');
      temp.innerHTML = job.jdHighlightedHtml;
      const highlights = Array.from(temp.querySelectorAll('span[class^="hl-"]')).map(el => el.textContent.trim());
      return highlights.length > 0 ? highlights.join(' / ') : '';
    }

    async function sendChatMessage() {
      if (isChatLoading) return;
      const inputEl = document.getElementById('chat-input');
      const userInstruction = inputEl.value.trim();
      if (!userInstruction) return;

      const job = getCurrentJob();
      const q = getCurrentQuestion();
      const currentDraft = document.getElementById('essay-textarea').value;

      if (!q.chatHistory) q.chatHistory = [];
      q.chatHistory.push({ role: 'user', text: userInstruction, time: getNowTime() });
      inputEl.value = '';
      isChatLoading = true;
      saveState();
      renderChatMessages();

      try {
        let updatedEssay = '';
        let aiReply = '';
        let isAnswerOnly = false;
        const highlightedText = extractHighlightedSnippets(job);

        if (state.apiKey && state.apiKey.trim().length > 10) {
          // 응답 형식: 의도 / 코멘트 / 반환값(수정된 본문). JSON 대신 단순 텍스트 규칙이라 따옴표·줄바꿈 때문에 깨지지 않음
          const prompt = `
당신은 대한민국 대기업·마케팅·기획 직무 전문 자기소개서 첨삭 에디터입니다.

[기업 및 직무] ${job.company} / ${job.role}
[채용공고 원문(JD)] ${getJdDisplayText(job).text.slice(0, 9000)}
[지원자가 형광펜으로 직접 강조 표시한 JD 핵심 문장] ${highlightedText || '없음'}
[공통 지침] ${state.globalPrompt}
[공고 특화 지침] ${job.specializedPrompt || ''}
[내 경험 창고(STAR)] ${JSON.stringify(state.experiences)}
[문항 질문] ${q.question} (글자수 제한: 공백 포함 ${q.limit}자 이내)

[최근 대화 맥락]
${q.chatHistory.slice(-6).map(m => (m.role === 'user' ? '지원자: ' : 'AI: ') + String(m.text || '').split('\n')[0]).join('\n')}

====== 현재 자소서 본문 ======
${currentDraft}
====== 현재 자소서 본문 끝 ======

[지원자 코멘트]
${userInstruction}

먼저 코멘트의 의도를 구분하세요.
- 수정 요청(고쳐줘, 바꿔줘, 늘려줘, 줄여줘, 추가해줘, ~로 써줘 등): 의도는 "수정".
- 질문·상담·확인(이 표현 어때?, 왜 이렇게 썼어?, 괜찮아? 등 답을 원함): 의도는 "질문". 본문은 절대 고치지 마세요.
- 애매하면 "질문"으로 보고 어떻게 고칠지 제안한 뒤 "원하시면 수정할게요"라고 물어보세요.

반드시 아래 형식 그대로, 세 줄 머리말을 지켜서만 답하세요. 다른 설명이나 코드 블록은 쓰지 마세요.
의도: 수정 또는 질문
코멘트: (수정이면 무엇을 어떻게 고쳤는지 1~3문장, 질문이면 답변)
반환값:
(수정일 때만: 코멘트가 완벽히 반영된 "전체 자소서 본문". 소제목 포함, 공백 포함 ${q.limit}자 이내. 질문이면 이 아래는 비워 두세요)
`;
          const parseChat = (t) => {
            t = String(t || '').replace(/```[a-z]*\n?|```/g, '').trim();
            const ri = t.lastIndexOf('반환값:');
            const intent = /의도\s*:\s*질문/.test(t.slice(0, ri >= 0 ? ri : t.length)) ? 'answer' : 'edit';
            const ci = t.indexOf('코멘트:');
            const reply = (ci >= 0 ? t.slice(ci + 4, ri >= 0 ? ri : t.length) : '').trim();
            const essay = ri >= 0 ? t.slice(ri + 4).trim() : '';
            return { intent, reply, essay, hasMarker: ri >= 0 };
          };
          let parsed = parseChat(await geminiCall(prompt, { json: false, label: '💬 자소서 채팅 › AI 수정/답변', ctx: window.__curCtx && window.__curCtx() }));
          if (parsed.intent === 'edit' && !parsed.essay) parsed = parseChat(await geminiCall(prompt, { json: false, label: '💬 자소서 채팅 › 형식 어긋남 재시도', ctx: window.__curCtx && window.__curCtx() })); // 형식이 어긋나면 1회 재시도
          if (parsed.intent === 'edit' && !parsed.essay) throw new Error('AI가 수정된 본문(반환값)을 돌려주지 않았어요. 한 번 더 시도해 주세요.');
          isAnswerOnly = parsed.intent === 'answer';
          updatedEssay = isAnswerOnly ? currentDraft : parsed.essay;
          aiReply = parsed.reply || (isAnswerOnly ? '답변을 불러오지 못했어요. 다시 질문해 주세요.' : '요청하신 방향을 반영하여 왼쪽 자소서 본문을 수정했습니다!');
          // AI가 말한 글자수는 믿지 않고 실제 글자수를 세어 확인/보정
          if (!isAnswerOnly) {
            const asked = userInstruction.match(/(\d{3,4})\s*자/);
            const lengthRelated = /글자|분량|자\s*수|맞춰|늘려|줄여|채워|짧|길/.test(userInstruction);
            let override = null;
            if (asked && Number(asked[1]) <= q.limit && Number(asked[1]) !== q.limit) {
              const n = Number(asked[1]);
              override = { min: Math.ceil(n * 0.98), max: Math.min(q.limit, Math.floor(n * 1.02)) };
            }
            const r0 = getLimitRange();
            const lo = override ? override.min : Math.ceil(q.limit * r0.lo / 100);
            const hi = override ? override.max : Math.floor(q.limit * r0.hi / 100);
            const before = updatedEssay.length;
            if (updatedEssay.length > q.limit || (lengthRelated && (updatedEssay.length < lo || updatedEssay.length > hi))) {
              const fr = await fitToLimit(updatedEssay, q.limit, (m) => setRunBanner(m), override);
              setRunBanner('');
              updatedEssay = fr.text;
              aiReply = `실제 글자수를 세어 보니 ${before}자여서 ${fr.len}자로 보정했어요 (공백 포함, 제한 ${q.limit}자).` + (!fr.ok ? ' ⚠️ 아직 제한을 넘어요. 한 번 더 줄여 달라고 요청해 주세요.' : (!fr.inRange ? ` ⚠️ 목표 ${fr.min}~${fr.max}자에는 못 미쳤어요. 같은 요청을 한 번 더 보내면 이어서 맞춰요.` : ''));
            } else {
              aiReply += ` (실제 글자수: ${updatedEssay.length}자 / 제한 ${q.limit}자)`;
            }
          }
        } else {
          await new Promise(r => setTimeout(r, 600));
          const demoResult = simulateDemoRevision(currentDraft, userInstruction, job, q);
          updatedEssay = demoResult.essay;
          aiReply = demoResult.reply;
        }

        if (isAnswerOnly) {
          q.chatHistory.push({ role: 'ai', text: aiReply, time: getNowTime() });
        } else {
          document.getElementById('essay-textarea').value = updatedEssay;
          updateCharCount();

          const nextV = q.versions.length + 1;
          q.versions.push({
            v: nextV,
            time: getNowFullStr(),
            memo: `💬 AI 챗 수정: ${userInstruction.slice(0, 22)}${userInstruction.length > 22 ? '...' : ''}`,
            text: updatedEssay
          });

          if (job.status === '작성전') job.status = '수정중';

          q.chatHistory.push({
            role: 'ai',
            text: `${aiReply}\n\n✅ 왼쪽 본문에 반영되었으며, [v${nextV}] 버전으로 자동 기록되었습니다.`,
            time: getNowTime()
          });

          const badge = document.getElementById('live-edit-badge');
          badge.classList.remove('hidden');
          setTimeout(() => badge.classList.add('hidden'), 3500);
        }

      } catch (err) {
        q.chatHistory.push({
          role: 'ai',
          text: `⚠️ 수정 중 오류가 발생했습니다: ${err.message}`,
          time: getNowTime()
        });
      } finally {
        isChatLoading = false;
        saveState();
        renderJobList();
        document.getElementById('version-count-badge').textContent = `v${q.versions.length} (${q.versions.length}개)`;
        renderChatMessages();
      }
    }

    function simulateDemoRevision(draft, instruction, job, q) {
      let revised = draft;
      if (instruction.includes('평가관') || instruction.includes('감점 요인')) {
        revised = draft.replace(
          /입사 후에도[\s\S]*$/,
          `당시 단순 유입 확대에 그치지 않고, 참여자 이탈 구간을 시간대별로 분석해 미니게임 난이도와 보상 동선을 즉시 개편한 결과 참여 전환율 64%까지 끌어올렸습니다. 입사 후에도 초기 3개월간 ${job.company}의 핵심 타겟별 캠페인 이탈 데이터를 분석하고, 주간 단위 A/B 테스트를 통해 신규 고객 전환율을 즉각 높이는 실행형 마케터로 기여하겠습니다.`
        );
        return {
          essay: revised,
          reply: '평가관이 지적한 ① 행동(Action) 단계의 데이터 판단 과정 보강과 ② 입사 후 3개월 구체적 실행 계획을 모두 반영해 고득점 버전으로 업그레이드했습니다!'
        };
      }
      if (instruction.includes('두괄식') || instruction.includes('첫 문장')) {
        revised = `[${job.company}의 성장을 견인할 실행형 마케터, 성과로 증명하겠습니다]\n\n` + draft.replace(/^\[.*?\]\n+/, '');
        return {
          essay: revised,
          reply: '첫 줄 소제목과 도입부 두괄식 결론을 직무 핵심 역량이 바로 드러나도록 임팩트 있게 다듬었습니다.'
        };
      }
      if (instruction.includes('수치') || instruction.includes('성과')) {
        revised = draft + `\n\n특히 실행 과정에서 주간 단위 전환율(CVR)과 고객 체류 지표를 면밀히 추적하여 병목 구간을 즉시 개선한 결과, 기존 대비 180%의 유입 성장과 목표 매출 115% 달성이라는 실질적인 숫자로 역량을 입증했습니다.`;
        return {
          essay: revised,
          reply: '경험 창고의 정량적 지표(방문객 180% 증가, 매출 115% 달성)와 데이터 트래킹 과정을 본문에 추가해 설득력을 높였습니다.'
        };
      }
      revised = draft + `\n\n[${instruction}] 방향을 반영해 ${job.company}의 ${job.role} 직무에서 즉각 실행 가능한 데이터 기반 마케팅 역량을 한층 구체화했습니다.`;
      return {
        essay: revised,
        reply: `"${instruction}" 요청을 반영해 왼쪽 본문을 업데이트했습니다!`
      };
    }

    // ==========================================
    // 버전 저장 / 복사 / 모달 제어
    // ==========================================
    function saveNewVersion() {
      const job = getCurrentJob();
      const q = getCurrentQuestion();
      const currentText = document.getElementById('essay-textarea').value;
      const memoInput = document.getElementById('version-memo-input');
      const memo = memoInput.value.trim() || '직접 수정 저장';

      const nextV = q.versions.length + 1;
      q.versions.push({
        v: nextV,
        time: getNowFullStr(),
        memo: memo,
        text: currentText
      });

      if (job.status === '작성전') job.status = '수정중';
      memoInput.value = '';
      saveState();
      renderAll();
      showToast(`💾 v${nextV} 버전으로 히스토리에 안전하게 저장되었습니다!`, 'success');
    }

    function copyEssayText() {
      const textarea = document.getElementById('essay-textarea');
      textarea.select();
      document.execCommand('copy');
      window.getSelection().removeAllRanges();
      showToast('📋 자소서 본문이 클립보드에 복사되었습니다!', 'success');
    }

    function updateJobStatus(newStatus) {
      const job = getCurrentJob();
      job.status = newStatus;
      saveState();
      renderJobList();
    }

    function openApiKeyModal() {
      document.getElementById('input-gemini-key').value = state.apiKey || '';
      document.getElementById('select-gemini-model').value = state.geminiModel || 'gemini-3.5-flash-lite';
      document.getElementById('api-key-modal').classList.remove('hidden');
    }
    function closeApiKeyModal() {
      document.getElementById('api-key-modal').classList.add('hidden');
    }
    function saveApiKey() {
      state.apiKey = document.getElementById('input-gemini-key').value.trim();
      state.geminiModel = document.getElementById('select-gemini-model').value;
      saveState();
      updateApiStatusBadge();
      closeApiKeyModal();
      showToast('🔑 Gemini API 설정이 저장되었습니다!', 'success');
    }
    function clearApiKey() {
      state.apiKey = '';
      saveState();
      updateApiStatusBadge();
      closeApiKeyModal();
      showToast('API 키 연결이 해제되었습니다.');
    }

    function openGlobalPromptModal() {
      document.getElementById('global-prompt-textarea').value = state.globalPrompt;
      document.getElementById('global-prompt-modal').classList.remove('hidden');
    }
    function closeGlobalPromptModal() {
      document.getElementById('global-prompt-modal').classList.add('hidden');
    }
    function resetDefaultGlobalPrompt() {
      document.getElementById('global-prompt-textarea').value = DEFAULT_GLOBAL_PROMPT;
      showToast('공통 지침을 추천 기본 템플릿으로 불러왔습니다.');
    }
    function saveGlobalPrompt() {
      state.globalPrompt = document.getElementById('global-prompt-textarea').value;
      saveState();
      closeGlobalPromptModal();
      showToast('⚙️ 전체 채용공고 공통 지침이 저장되었습니다!', 'success');
    }

    function openSpecializedPromptModal() {
      const job = getCurrentJob();
      if (!job) return;
      document.getElementById('spec-modal-title').textContent = `✨ ${job.company} (${job.role}) · 공고 특화 지침`;
      if (!job.specializedPrompt) {
        job.specializedPrompt = buildAutoSpecializedPrompt(job.company, job.role, job.jdRaw || job.role);
      }
      document.getElementById('specialized-prompt-textarea').value = job.specializedPrompt;
      document.getElementById('specialized-prompt-modal').classList.remove('hidden');
    }
    function closeSpecializedPromptModal() {
      document.getElementById('specialized-prompt-modal').classList.add('hidden');
    }
    function regenerateSpecializedPrompt() {
      const job = getCurrentJob();
      const generated = buildAutoSpecializedPrompt(job.company, job.role, job.jdRaw || job.role);
      document.getElementById('specialized-prompt-textarea').value = generated;
      showToast('🔄 현재 공고 원문 기준으로 특화 지침을 재생성했습니다.');
    }
    function saveSpecializedPrompt() {
      const job = getCurrentJob();
      job.specializedPrompt = document.getElementById('specialized-prompt-textarea').value;
      job.extra = job.extra || {}; job.extra.specSource = 'user'; // 직접 저장한 지침은 프롬프트에서 우선 지침으로 쓰고 RUN 이 덮어쓰지 않음
      saveState();
      closeSpecializedPromptModal();
      showToast(`✨ ${job.company} 전용 특화 지침이 저장되었습니다!`, 'success');
    }

    function openHistoryModal() {
      const q = getCurrentQuestion();
      selectedHistoryVersionIdx = q.versions.length - 1;
      renderHistoryModal();
      document.getElementById('history-modal').classList.remove('hidden');
    }
    function closeHistoryModal() {
      document.getElementById('history-modal').classList.add('hidden');
    }
    function renderHistoryModal() {
      const q = getCurrentQuestion();
      const listEl = document.getElementById('history-version-list');

      listEl.innerHTML = [...q.versions].reverse().map((ver, revIdx) => {
        const realIdx = q.versions.length - 1 - revIdx;
        const isSelected = realIdx === selectedHistoryVersionIdx;
        return `
          <div onclick="selectHistoryVersion(${realIdx})" class="p-3 rounded-xl border cursor-pointer transition ${isSelected ? 'border-amber-500 bg-amber-50' : 'border-slate-200 bg-white hover:border-amber-300'}">
            <div class="flex items-center justify-between">
              <span class="font-bold text-xs text-slate-900">v${ver.v} ${realIdx === q.versions.length - 1 ? '(최신)' : ''}</span>
              <span class="text-[10px] text-slate-400">${ver.text.length}자</span>
            </div>
            <p class="text-xs font-semibold text-amber-800 mt-1">${ver.memo}</p>
            <p class="text-[10px] text-slate-400 mt-0.5">${ver.time}</p>
          </div>
        `;
      }).join('');

      const targetVer = q.versions[selectedHistoryVersionIdx];
      document.getElementById('preview-version-title').textContent = `v${targetVer.v} · ${targetVer.memo}`;
      document.getElementById('preview-version-time').textContent = targetVer.time;
      document.getElementById('preview-version-chars').textContent = `공백 포함 ${targetVer.text.length}자`;
      const dt = document.getElementById('history-diff-toggle');
      const prev = q.versions[selectedHistoryVersionIdx - 1];
      const cEl = document.getElementById('preview-version-content');
      if (dt && dt.checked && prev) cEl.innerHTML = '<div class="text-[10px] text-slate-400 mb-2">v' + prev.v + ' → v' + targetVer.v + ' · <span class="bg-rose-100 text-rose-700 line-through px-0.5">삭제</span> <span class="bg-emerald-100 text-emerald-800 px-0.5">추가</span></div>' + diffHtml(prev.text, targetVer.text);
      else { cEl.textContent = targetVer.text; if (dt && dt.checked && !prev) cEl.textContent = '(첫 버전이라 비교할 이전 버전이 없어요)\n\n' + targetVer.text; }
    }
    // 단어 단위 비교(LCS): 삭제는 빨강 취소선, 추가는 초록
    function diffHtml(a, b) {
      const A = String(a || '').split(/(\s+)/).filter(x => x !== ''), B = String(b || '').split(/(\s+)/).filter(x => x !== '');
      const n = A.length, m = B.length;
      if (n * m > 4000000) return escapeHtml(b);
      const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      let i = 0, j = 0, out = '';
      while (i < n && j < m) {
        if (A[i] === B[j]) { out += escapeHtml(B[j]); i++; j++; }
        else if (L[i + 1][j] >= L[i][j + 1]) { out += /^\s+$/.test(A[i]) ? '' : `<span class="bg-rose-100 text-rose-700 line-through">${escapeHtml(A[i])}</span>`; i++; }
        else { out += /^\s+$/.test(B[j]) ? escapeHtml(B[j]) : `<span class="bg-emerald-100 text-emerald-800">${escapeHtml(B[j])}</span>`; j++; }
      }
      while (i < n) { if (!/^\s+$/.test(A[i])) out += `<span class="bg-rose-100 text-rose-700 line-through">${escapeHtml(A[i])}</span>`; i++; }
      while (j < m) { out += /^\s+$/.test(B[j]) ? escapeHtml(B[j]) : `<span class="bg-emerald-100 text-emerald-800">${escapeHtml(B[j])}</span>`; j++; }
      return out;
    }
    function selectHistoryVersion(idx) {
      selectedHistoryVersionIdx = idx;
      renderHistoryModal();
    }
    function restoreSelectedVersion() {
      const q = getCurrentQuestion();
      const targetVer = q.versions[selectedHistoryVersionIdx];
      document.getElementById('essay-textarea').value = targetVer.text;
      updateCharCount();
      closeHistoryModal();
      showToast(`↩️ v${targetVer.v} 내용을 에디터로 불러왔습니다. 유지하려면 '버전 저장'을 눌러주세요.`);
    }

    // 경험 카드 수치 점검: 성과(R)의 숫자 개수, "(확인 필요: …)" 자리표시자 목록
    let expOnlyTodo = false;
    const TODO_RE = /\(\s*확인\s*필요\s*:?([^)]*)\)/g;
    function auditExperience(exp) {
      const all = [exp.s, exp.a, exp.r].map(x => String(x || '')).join('\n');
      const todos = []; let m; TODO_RE.lastIndex = 0;
      while ((m = TODO_RE.exec(all))) todos.push((m[1] || '').trim() || '내용 확인');
      const rClean = String(exp.r || '').replace(TODO_RE, ' ');
      const nums = (rClean.match(/\d[\d,.]*/g) || []).length;
      return { nums, todos };
    }
    function expMark(text) {
      return escapeHtml(text || '').replace(/\(\s*확인\s*필요[^)]*\)/g, m => `<mark class="bg-amber-100 text-amber-900 rounded px-0.5">${m}</mark>`);
    }
    // 수치가 비어 있는 경험에 던지는 질문(경험 내용의 키워드로 어떤 수치를 말하면 되는지 안내)
    function expFillQuestion(exp, todos) {
      if (todos && todos.length) return `이 경험에서 확인이 필요하다고 표시된 항목 — ${todos.join(' / ')} — 은(는) 얼마였나요?`;
      const t = [exp.title, exp.s, exp.a, exp.r].join(' ');
      const has = re => re.test(t);
      let q;
      if (has(/행사|부스|축제|팝업|모금|기부|프로모션|전시|홍보/)) q = '행사·부스 기준으로 말해 주세요: 참여·방문 인원, 모금액이나 판매량, 진행 기간, 함께한 팀 인원, 준비에 쓴 시간이 어느 정도였나요?';
      else if (has(/공모전|대회|경진|제작|설계|출품/)) q = '팀 인원, 준비·제작 기간(주·시간), 전체 참가팀 수 대비 결과(순위·수상), 내가 맡은 작업 비중은 어땠나요?';
      else if (has(/인턴|계약직|아르바이트|근무|현장|감리|대리점/)) q = '근무 기간, 하루·주당 근무 시간, 응대·접촉한 고객이나 배포한 전단지 수, 그 결과 얻은 방문 약속·계약 건수는 얼마였나요?';
      else if (has(/분석|데이터|크롤링|VOC|리뷰|모델링|자동화|에이전트|대시보드/)) q = '분석한 데이터 건수(리뷰·댓글 수), 팀 인원, 걸린 기간, 자동화로 줄인 시간이나 횟수는 얼마였나요?';
      else if (has(/학생회|동아리|봉사|팀장|PM|운영/)) q = '활동 기간, 팀·참여 인원, 내가 맡은 인원·예산·행사 횟수, 전후 변화(증감률)는 어땠나요?';
      else q = '이 경험의 기간, 함께한 인원, 횟수·규모, 결과의 전후 변화(증감률·금액·순위) 중 기억나는 숫자는 무엇인가요?';
      return q;
    }
    function expFillSave(id) {
      const exp = state.experiences.find(e => String(e.id) === String(id)); if (!exp) return;
      const box = document.getElementById('exp-fill-' + id);
      const val = (box && box.value || '').trim();
      if (!val) return showToast('내용을 적어 주세요. 기억나지 않으면 비워 두셔도 됩니다.', 'error');
      if (!/\d/.test(val)) return showToast('숫자가 들어간 답을 적어 주세요. (예: 120명, 4주, 15% 증가)', 'error');
      const r = String(exp.r || '').replace(/\(\s*확인\s*필요[^)]*\)/g, '').replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim();
      exp.r = (r ? r + '\n' : '') + '- 확인한 수치: ' + val;
      saveState(); renderExperiences();
      showToast('✅ 수치를 성과(R)에 반영했어요.', 'success');
    }
    function savePersona() {
      state.extra = state.extra || {};
      state.extra.persona = document.getElementById('persona-text').value.trim();
      saveState();
      const m = document.getElementById('persona-msg'); if (m) { m.textContent = '저장됨'; setTimeout(() => { m.textContent = ''; }, 1500); }
    }
    function renderExperiences() {
      const pt = document.getElementById('persona-text'); if (pt && document.activeElement !== pt) pt.value = (state.extra && state.extra.persona) || '';
      const grid = document.getElementById('exp-grid');
      if (state.experiences.length === 0) {
        grid.innerHTML = `<div class="col-span-2 text-center py-12 text-xs text-slate-400 bg-white rounded-2xl border border-dashed border-slate-300">등록된 경험이 없습니다. 우측 상단 [+ 새 경험 추가하기] 버튼을 눌러 첫 경험을 등록해보세요!</div>`;
        return;
      }

      const audit = state.experiences.map(exp => ({ exp, ...auditExperience(exp) }));
      const noNum = audit.filter(a => a.nums === 0).length, todoCnt = audit.reduce((n, a) => n + a.todos.length, 0), todoExp = audit.filter(a => a.todos.length).length;
      const auditEl = document.getElementById('exp-audit');
      if (auditEl) auditEl.innerHTML = `<div class="flex items-center gap-2 flex-wrap bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs">
          <span class="font-bold text-slate-800">📊 수치 점검</span>
          <span class="px-2 py-0.5 rounded-full font-bold ${noNum ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">성과(R)에 수치 없음 ${noNum}개</span>
          <span class="px-2 py-0.5 rounded-full font-bold ${todoCnt ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}">"확인 필요" 남음 ${todoCnt}건 (${todoExp}개 경험)</span>
          <span class="text-slate-500">전체 ${audit.length}개 중 수치가 있는 경험 ${audit.filter(a => a.nums > 0).length}개</span>
          <label class="ml-auto flex items-center gap-1 font-semibold text-slate-600 cursor-pointer"><input type="checkbox" ${expOnlyTodo ? 'checked' : ''} onchange="expOnlyTodo=this.checked;renderExperiences()"> 채울 항목이 있는 경험만 보기</label>
        </div>`;
      const shown = expOnlyTodo ? audit.filter(a => a.nums === 0 || a.todos.length) : audit;
      if (!shown.length) { grid.innerHTML = '<div class="col-span-2 text-center py-10 text-xs text-emerald-600 font-bold bg-white rounded-2xl border border-slate-200">🎉 채울 항목이 없어요. 모든 경험에 수치가 있고 확인 필요 표시가 없습니다.</div>'; return; }
      grid.innerHTML = shown.map(({ exp, nums, todos }) => `
        <div class="bg-white rounded-2xl border ${todos.length ? 'border-amber-300' : nums === 0 ? 'border-rose-200' : 'border-slate-200'} p-5 shadow-sm flex flex-col justify-between gap-3 hover:border-indigo-300 transition">
          <div class="space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <h3 class="font-bold text-sm text-indigo-700 leading-snug">${escapeHtml(exp.title)}</h3>
              <div class="flex items-center gap-1 shrink-0">
                <button onclick="openExpModal('${exp.id}')" class="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition">
                  ✏️ 수정
                </button>
                <button onclick="deleteExperience('${exp.id}')" class="px-2 py-1 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 transition">
                  삭제
                </button>
              </div>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap text-[10px] font-bold">
              ${nums === 0 ? '<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">⚠ 성과 수치 없음</span>' : `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">✓ 성과 수치 ${nums}개</span>`}
              ${todos.map(t => `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800" title="${escapeHtml(t)}">✏ 확인 필요: ${escapeHtml(t.length > 40 ? t.slice(0, 40) + '…' : t)}</span>`).join('')}
            </div>
            <div class="text-xs space-y-1.5 text-slate-700 leading-relaxed">
              <p><strong class="text-slate-900">[S 상황]</strong> ${expMark(exp.s)}</p>
              <p><strong class="text-slate-900">[A 행동]</strong> ${expMark(exp.a)}</p>
              <p><strong class="text-emerald-700">[R 성과]</strong> ${expMark(exp.r)}</p>
            </div>
            ${(nums === 0 || todos.length) ? `<div class="mt-1 rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1.5">
              <p class="text-[11px] font-bold text-amber-900">💬 ${escapeHtml(expFillQuestion(exp, todos))}</p>
              <textarea id="exp-fill-${exp.id}" rows="2" class="w-full border border-amber-200 rounded-lg px-2.5 py-1.5 text-xs bg-white" placeholder="예) 참여 120명, 4주간 진행, 팀 5명 중 기획 담당 (기억나는 것만, 숫자를 포함해 주세요)"></textarea>
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] text-amber-800/80">저장하면 성과(R) 끝에 "확인한 수치"로 붙고, 해당 확인 필요 표시는 지워집니다.</span>
                <button onclick="expFillSave('${exp.id}')" class="shrink-0 px-3 py-1 rounded-md text-[11px] font-bold bg-amber-600 text-white hover:bg-amber-700">저장</button>
              </div>
            </div>` : ''}
          </div>
        </div>
      `).join('');
    }

    function openExpModal(editId = null) {
      const modalTitle = document.getElementById('exp-modal-title');
      const hiddenId = document.getElementById('exp-edit-id');
      if (editId) {
        const target = state.experiences.find(e => e.id === editId);
        if (!target) return;
        modalTitle.textContent = '✏️ 경험 카드 수정 (STAR)';
        hiddenId.value = target.id;
        document.getElementById('exp-title').value = target.title;
        document.getElementById('exp-s').value = target.s;
        document.getElementById('exp-a').value = target.a;
        document.getElementById('exp-r').value = target.r;
      } else {
        modalTitle.textContent = '+ 새 경험 카드 추가 (STAR)';
        hiddenId.value = '';
        document.getElementById('exp-title').value = '';
        document.getElementById('exp-s').value = '';
        document.getElementById('exp-a').value = '';
        document.getElementById('exp-r').value = '';
      }
      document.getElementById('exp-modal').classList.remove('hidden');
    }

    function closeExpModal() {
      document.getElementById('exp-modal').classList.add('hidden');
    }

    function saveExperience() {
      const editId = document.getElementById('exp-edit-id').value;
      const title = document.getElementById('exp-title').value.trim();
      const s = document.getElementById('exp-s').value.trim();
      const a = document.getElementById('exp-a').value.trim();
      const r = document.getElementById('exp-r').value.trim();

      if (!title) return showToast('경험 제목을 입력해주세요.', 'error');

      if (editId) {
        const idx = state.experiences.findIndex(e => e.id === editId);
        if (idx !== -1) {
          state.experiences[idx] = { ...state.experiences[idx], title, s, a, r };
        }
      } else {
        state.experiences.unshift({
          id: 'exp-' + Date.now(),
          title,
          s,
          a,
          r
        });
      }

      saveState();
      closeExpModal();
      renderExperiences();
      showToast('🗂️ 경험 카드가 저장되었습니다.', 'success');
    }

    function deleteExperience(expId) {
      state.experiences = state.experiences.filter(e => e.id !== expId);
      saveState();
      renderExperiences();
      showToast('경험 카드가 삭제되었습니다.');
    }

    function addNewJobManual() {
      const company = document.getElementById('new-company').value.trim();
      const role = document.getElementById('new-role').value.trim() || '마케팅/기획';
      const deadline = document.getElementById('new-deadline').value || '2026-12-31';
      const jdRaw = document.getElementById('new-jd-raw').value.trim() || '[담당업무]\n채용공고 원문을 붙여넣어 주세요.';
      const q1 = document.getElementById('new-q1').value.trim() || '지원동기와 입사 후 포부를 작성해주세요.';
      const imgFile = document.getElementById('new-jd-img-file').files?.[0];
      if (!company) return showFailureAlert('기업명이 입력되지 않았습니다.', '기업명을 입력한 뒤 다시 등록해 주세요.');

      const finalizeAdd = (imageDataUrl) => {
        const newId = 'job-' + Date.now();
        state.jobs.unshift({
          createdAt: new Date().toISOString(),
          id: newId,
          company,
          role,
          deadline,
          status: '작성전',
          url: `https://search.naver.com/search.naver?query=${encodeURIComponent(company + ' 채용')}`,
          jdRaw: jdRaw,
          jdImageData: imageDataUrl,
          jdHighlightedHtml: null,
          specializedPrompt: buildAutoSpecializedPrompt(company, role, jdRaw),
          research: {
            news: [{ text: `${company} 최근 6개월 주요 뉴스 요약을 입력하거나 Python 에이전트가 자동 수집합니다.`, sourceTitle: '뉴스 검색 바로가기', sourceUrl: `https://search.naver.com/search.naver?query=${encodeURIComponent(company)}` }],
            strategy: [{ text: '핵심 사업 방향 분석 대기 중', sourceTitle: '기업 정보', sourceUrl: `https://search.naver.com/search.naver?query=${encodeURIComponent(company)}` }],
            talent: [{ text: '인재상 분석 대기 중', sourceTitle: '채용 페이지', sourceUrl: `https://search.naver.com/search.naver?query=${encodeURIComponent(company + ' 인재상')}` }]
          },
          questions: [{
            id: 'q-' + Date.now(),
            title: '1번 문항',
            question: q1,
            limit: 700,
            matchedExp: state.experiences[0]?.title || '경험 창고 참고',
            lastEvaluation: null,
            chatHistory: [{
              role: 'ai',
              text: `[1번 문항] 전용 AI 수정 채팅창입니다. 초안을 작성하거나 수정할 방향을 말씀해 주세요!`,
              time: getNowTime()
            }],
            versions: [{ v: 1, time: getNowFullStr(), memo: '초기 문항 생성', text: '' }]
          }]
        });
        selectedJobId = newId;
        selectedQuestionIdx = 0;
        isResearchExpanded = false;
        saveState();
        closeNewJobModal();
        switchMainTab('jobs');
        renderAll();
        showToast(`✅ [${company}] 새 채용공고가 등록되었습니다!`, 'success');
      };

      if (imgFile) {
        const reader = new FileReader();
        reader.onload = (e) => finalizeAdd(e.target.result);
        reader.readAsDataURL(imgFile);
      } else {
        finalizeAdd(null);
      }
    }

    function renderAll() {
      applyPaneWidths();
      updateApiStatusBadge();
      renderJobList();
      renderCenterPanel();
      renderEditor();
    }

    // ==========================================
    // ☁️ 백엔드(.env) 설정 로드 & Supabase DB 자동 동기화
    // ==========================================
    let supabaseClient = null;
    let supabaseSyncTimer = null;
    let isSupabaseSyncing = false;

    function scheduleSupabaseSync() {
      if (!supabaseClient) return;
      if (supabaseSyncTimer) clearTimeout(supabaseSyncTimer);
      supabaseSyncTimer = setTimeout(() => {
        syncToSupabase();
      }, 800);
    }

    async function syncToSupabase() {
      if (!supabaseClient || isSupabaseSyncing) return;
      isSupabaseSyncing = true;
      try {
        const nowIso = new Date().toISOString();

        // 1. profile (공통 지침 및 워크스페이스 설정)
        await supabaseClient.from('profile').upsert({
          id: 'default',
          global_prompt: state.globalPrompt || '',
          gemini_model: state.geminiModel || 'gemini-3.5-flash-lite',
          jd_view_mode: state.jdViewMode || 'image',
          pane_widths: state.paneWidths || { left: 245, center: 420 },
          updated_at: nowIso
        });

        // 2. experiences (내 경험 창고 STAR)
        const expRows = (state.experiences || []).map(exp => ({
          id: String(exp.id),
          title: exp.title || '',
          s: exp.s || '',
          a: exp.a || '',
          r: exp.r || '',
          updated_at: nowIso
        }));
        if (expRows.length > 0) {
          await supabaseClient.from('experiences').upsert(expRows);
        }

        // 3. jobs (공고 목록, JD 형광펜 표시, 특화 지침, 기업 동향)
        const jobRows = (state.jobs || []).map(job => ({
          id: String(job.id),
          company: job.company || '',
          role: job.role || '',
          deadline: job.deadline || '',
          status: job.status || '작성전',
          url: job.url || '',
          jd_raw: job.jdRaw || '',
          jd_highlighted_html: job.jdHighlightedHtml || null,
          jd_image_data: job.jdImageData || null,
          specialized_prompt: job.specializedPrompt || '',
          research: job.research || {},
          updated_at: nowIso
        }));
        if (jobRows.length > 0) {
          await supabaseClient.from('jobs').upsert(jobRows);
        }

        // 4. essays (문항별 자소서 버전 히스토리, 평가관 채점 결과, AI 챗)
        const essayRows = [];
        for (const job of (state.jobs || [])) {
          for (const q of (job.questions || [])) {
            essayRows.push({
              id: String(q.id),
              job_id: String(job.id),
              title: q.title || '',
              question: q.question || '',
              char_limit: Number(q.limit || 700),
              matched_exp: q.matchedExp || '',
              versions: q.versions || [],
              last_evaluation: q.lastEvaluation || null,
              chat_history: q.chatHistory || [],
              updated_at: nowIso
            });
          }
        }
        if (essayRows.length > 0) {
          await supabaseClient.from('essays').upsert(essayRows);
        }
      } catch (err) {
        console.warn('Supabase sync failed:', err);
      } finally {
        isSupabaseSyncing = false;
      }
    }

    async function loadFromSupabase() {
      if (!supabaseClient) return;
      try {
        const [profRes, expRes, jobsRes, essaysRes] = await Promise.all([
          supabaseClient.from('profile').select('*').eq('id', 'default').maybeSingle(),
          supabaseClient.from('experiences').select('*'),
          supabaseClient.from('jobs').select('*'),
          supabaseClient.from('essays').select('*')
        ]);

        let updated = false;

        if (profRes.data) {
          if (profRes.data.global_prompt) state.globalPrompt = profRes.data.global_prompt;
          ensureGlobalRules();
          if (profRes.data.gemini_model) state.geminiModel = profRes.data.gemini_model;
          if (profRes.data.jd_view_mode) state.jdViewMode = profRes.data.jd_view_mode;
          if (profRes.data.pane_widths) state.paneWidths = profRes.data.pane_widths;
          updated = true;
        }

        if (Array.isArray(expRes.data) && expRes.data.length > 0) {
          state.experiences = expRes.data.map(r => ({
            id: r.id,
            title: r.title || '',
            s: r.s || '',
            a: r.a || '',
            r: r.r || ''
          }));
          updated = true;
        }

        if (Array.isArray(jobsRes.data) && jobsRes.data.length > 0) {
          const essaysByJob = {};
          for (const e of (essaysRes.data || [])) {
            const jid = String(e.job_id);
            if (!essaysByJob[jid]) essaysByJob[jid] = [];
            essaysByJob[jid].push({
              id: e.id,
              title: e.title || '',
              question: e.question || '',
              limit: Number(e.char_limit || 700),
              matchedExp: e.matched_exp || '',
              lastEvaluation: e.last_evaluation || null,
              chatHistory: Array.isArray(e.chat_history) ? e.chat_history : [],
              // 백엔드(agent.py)가 만든 문항은 versions 가 비어 있고 draft 만 있다 → 첫 버전으로 변환
              versions: (Array.isArray(e.versions) && e.versions.length)
                ? e.versions
                : [{ v: 1, time: getNowFullStr(), memo: e.draft ? 'AI 초안 (자동 수집)' : '새 문항', text: e.draft || '' }]
            });
          }

          state.jobs = jobsRes.data.map(j => ({
            id: j.id,
            createdAt: j.created_at || '',
            company: j.company || '',
            role: j.role || '',
            deadline: j.deadline || '',
            status: j.status || '작성전',
            url: j.url || '',
            jdImageData: j.jd_image_data || null,
            jdRaw: j.jd_raw || '',
            jdHighlightedHtml: j.jd_highlighted_html || null,
            specializedPrompt: j.specialized_prompt || '',
            research: j.research || {},
            questions: essaysByJob[String(j.id)] || []
          }));

          if (!state.jobs.some(j => j.id === selectedJobId)) {
            selectedJobId = state.jobs[0]?.id || null;
          }
          updated = true;
        }

        if (updated) {
          localStorage.setItem('jasoseo_workspace_v11', JSON.stringify(state));
          renderAll();
        } else {
          // 초기 로컬 데이터를 Supabase에 최초 시드
          await syncToSupabase();
        }
      } catch (err) {
        console.warn('Supabase load failed:', err);
      }
    }

    // ===== 설정 / 로그인 (Supabase Auth) =====
    const APP_CFG = window.APP_CONFIG || {};
    const BACKEND_URL = (APP_CFG.backendUrl || '').replace(/\/$/, '');
    let authMode = 'signin';

    function setAuthMsg(text, kind = 'info') {
      const el = document.getElementById('auth-msg');
      el.textContent = text;
      el.className = 'text-xs min-h-[1rem] ' + (kind === 'error' ? 'text-rose-600' : kind === 'ok' ? 'text-emerald-600' : 'text-slate-500');
    }

    function showAuth(msg = '', kind = 'info') {
      document.getElementById('auth-overlay').classList.remove('hidden');
      document.getElementById('btn-logout').classList.add('hidden');
      setAuthMsg(msg, kind);
    }

    function toggleAuthMode() {
      authMode = authMode === 'signin' ? 'signup' : 'signin';
      const signup = authMode === 'signup';
      document.getElementById('auth-submit').textContent = signup ? '가입하기' : '로그인';
      document.getElementById('auth-toggle').textContent = signup ? '이미 계정이 있어요 · 로그인' : '처음이세요? 가입하기';
      document.getElementById('auth-sub').textContent = signup ? '이메일 인증 후 사용할 수 있어요' : '로그인이 필요합니다';
      document.getElementById('auth-password').autocomplete = signup ? 'new-password' : 'current-password';
      setAuthMsg('');
    }

    function authErrorText(err) {
      const m = (err && err.message) || '';
      if (/Invalid login credentials/i.test(m)) return '이메일 또는 비밀번호가 맞지 않아요.';
      if (/Email not confirmed/i.test(m)) return '메일 인증을 먼저 완료해 주세요. (받은 편지함 · 스팸함 확인)';
      if (/already registered|already been registered/i.test(m)) return '이미 가입된 이메일이에요. 로그인해 주세요.';
      if (/Password should be at least/i.test(m)) return '비밀번호는 6자 이상이어야 해요.';
      if (/rate limit/i.test(m)) return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.';
      return m || '알 수 없는 오류가 발생했어요.';
    }

    async function submitAuth() {
      if (!supabaseClient) return setAuthMsg('설정 파일(config.js)을 불러오지 못했어요.', 'error');
      const email = document.getElementById('auth-email').value.trim();
      const password = document.getElementById('auth-password').value;
      if (!email || !password) return setAuthMsg('이메일과 비밀번호를 입력해 주세요.', 'error');
      const btn = document.getElementById('auth-submit');
      btn.disabled = true;
      try {
        if (authMode === 'signin') {
          const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
          if (error) throw error;
          await onSignedIn(data.session);
        } else {
          const { data, error } = await supabaseClient.auth.signUp({
            email, password,
            options: { emailRedirectTo: location.origin + location.pathname }
          });
          if (error) throw error;
          if (data.session) await onSignedIn(data.session);
          else setAuthMsg('확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.', 'ok');
        }
      } catch (err) {
        setAuthMsg(authErrorText(err), 'error');
      } finally {
        btn.disabled = false;
      }
    }

    async function onSignedIn(session) {
      if (!session) return;
      // 지정된 계정(소유자)만 사용할 수 있다. 서버 쪽 접근 제한(RLS)이 실제 보호이고, 여기서는 안내만 한다.
      const { data: isOwner, error } = await supabaseClient.rpc('am_i_owner');
      if (error || isOwner !== true) {
        await supabaseClient.auth.signOut();
        return showAuth('이 계정은 사용 권한이 없어요. 지정된 이메일로 로그인해 주세요.', 'error');
      }
      document.getElementById('auth-overlay').classList.add('hidden');
      document.getElementById('btn-logout').classList.remove('hidden');
      document.getElementById('auth-password').value = '';
      await loadFromSupabase();
      if (typeof updateApiStatusBadge === 'function') updateApiStatusBadge();
    }

    async function signOut() {
      if (!supabaseClient) return;
      await supabaseClient.auth.signOut();
      showAuth('로그아웃했어요.');
    }

    async function initAuth() {
      if (!APP_CFG.supabaseUrl || !APP_CFG.supabaseKey || !window.supabase?.createClient) {
        return showAuth('설정 파일(config.js) 또는 Supabase 라이브러리를 불러오지 못했어요. 새로고침해 주세요.', 'error');
      }
      supabaseClient = window.supabase.createClient(APP_CFG.supabaseUrl, APP_CFG.supabaseKey);
      supabaseClient.auth.onAuthStateChange((evt) => { if (evt === 'SIGNED_OUT') showAuth(); });
      const { data } = await supabaseClient.auth.getSession();
      if (data && data.session) await onSignedIn(data.session);
      else showAuth();
    }

    // ===== 수집 경로 탭 (Supabase crawl_sources 직접 연동, 수집은 GitHub Actions 가 실행) =====
    const SITE_LABEL = { saramin: '사람인', jobkorea: '잡코리아', incruit: '인크루트' };
    const CRAWL_SITE_RULES = {
      saramin:  { host: 'saramin.co.kr',  detail: '/jobs/relay/view' },
      jobkorea: { host: 'jobkorea.co.kr', detail: '/Recruit/GI_Read' },
      incruit:  { host: 'incruit.com',    detail: 'jobpost.asp' }
    };
    const MAX_CRAWL_SOURCES = 20;
    let crawlSourcesCache = [];

    function setSrcMsg(text, kind = 'info') {
      const el = document.getElementById('src-msg');
      el.textContent = text;
      el.className = 'text-xs ' + (kind === 'error' ? 'text-rose-600' : kind === 'ok' ? 'text-emerald-600' : 'text-slate-500');
    }

    function detectCrawlSite(urlStr) {
      try {
        const u = new URL(urlStr);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
        const host = u.hostname.toLowerCase();
        for (const [key, rule] of Object.entries(CRAWL_SITE_RULES)) {
          if (host === rule.host || host.endsWith('.' + rule.host)) return key;
        }
      } catch (e) { /* invalid URL */ }
      return null;
    }

    function validateCrawlUrl(urlStr) {
      if (!/^https?:\/\//i.test(urlStr)) return { error: 'http:// 또는 https:// 로 시작하는 전체 주소를 붙여넣어 주세요.' };
      const site = detectCrawlSite(urlStr);
      if (!site) return { error: '지원하는 사이트는 사람인·잡코리아·인크루트입니다.' };
      if (urlStr.toLowerCase().includes(CRAWL_SITE_RULES[site].detail.toLowerCase())) {
        return { error: "개별 공고 페이지가 아니라, 조건을 적용한 '검색 결과 목록' 페이지의 주소를 붙여넣어 주세요." };
      }
      return { site };
    }

    let crawlPollTimer = null;
    function setCrawlStatus(t, isErr) {
      const el = document.getElementById('crawl-run-status');
      if (!el) return;
      el.textContent = t;
      el.className = 'text-[11px] ' + (isErr ? 'text-rose-600' : 'text-slate-500');
    }
    function describeRun(r) {
      if (!r || r.status === 'none') return '아직 실행 기록이 없어요.';
      const when = r.created_at ? new Date(r.created_at).toLocaleString('ko-KR') : '';
      if (r.status === 'completed') return (r.conclusion === 'success' ? '✅ 마지막 수집 성공' : '❌ 마지막 수집 실패 (' + (r.conclusion || '?') + ')') + ' · ' + when;
      return '⏳ 수집 진행 중 · ' + when + ' 시작';
    }
    async function callCrawlFn(action) {
      const { data, error } = await supabaseClient.functions.invoke('run-crawl', { body: { action } });
      if (error) {
        let detail = '';
        try { detail = (await error.context.json()).error || ''; } catch (e) {}
        if (detail === 'not_configured') throw new Error('아직 GitHub 연결(토큰)이 설정되지 않았어요.');
        if (detail === 'forbidden') throw new Error('권한이 없어요. 허용된 계정으로 로그인해 주세요.');
        throw new Error(detail || error.message || '요청에 실패했어요.');
      }
      return data;
    }
    async function refreshCrawlStatus(keepPolling) {
      try {
        const r = await callCrawlFn('status');
        setCrawlStatus(describeRun(r));
        const running = r && (r.status === 'in_progress' || r.status === 'queued' || r.status === 'waiting');
        if (running && keepPolling) { clearTimeout(crawlPollTimer); crawlPollTimer = setTimeout(() => refreshCrawlStatus(true), 20000); }
        else document.getElementById('btn-run-crawl').disabled = !!running;
        if (!running) document.getElementById('btn-run-crawl').disabled = false;
      } catch (e) { setCrawlStatus(e.message, true); }
    }
    async function runCrawlNow() {
      const btn = document.getElementById('btn-run-crawl');
      btn.disabled = true;
      setCrawlStatus('수집을 시작하는 중...');
      try {
        const r = await callCrawlFn('run');
        setCrawlStatus(r.started ? '⏳ 수집을 시작했어요. 잠시 후 진행 상태가 표시돼요.' : '이미 수집이 진행 중이에요.');
        setTimeout(() => refreshCrawlStatus(true), 8000);
      } catch (e) {
        setCrawlStatus(e.message, true);
        btn.disabled = false;
      }
    }

    async function loadCrawlSources() {
      const link = document.getElementById('src-actions-link');
      if (APP_CFG.actionsUrl) { link.href = APP_CFG.actionsUrl; link.classList.remove('hidden'); }
      if (!supabaseClient) return;
      refreshCrawlStatus(false);
      const { data, error } = await supabaseClient.from('crawl_sources').select('*').order('created_at');
      if (error) { setSrcMsg('경로를 불러오지 못했어요: ' + error.message, 'error'); return; }
      crawlSourcesCache = data || [];
      renderCrawlSources(crawlSourcesCache);
    }

    function renderCrawlSources(sources) {
      document.getElementById('src-count').textContent = sources.length ? `(${sources.length}/${MAX_CRAWL_SOURCES})` : '';
      const listEl = document.getElementById('src-list');
      if (!sources.length) {
        listEl.innerHTML = '<div class="text-xs text-slate-400 border border-dashed border-slate-300 rounded-xl px-4 py-6 text-center">등록된 경로가 없습니다. 기본 직무 키워드로 수집됩니다.</div>';
        return;
      }
      listEl.innerHTML = sources.map(s => {
        const lastRun = s.last_run ? `최근 ${String(s.last_run).replace('T', ' ').slice(5, 16)} · ${s.last_found ?? 0}건 발견` : '아직 실행 전';
        return `
        <div class="bg-white border border-slate-200 ${s.enabled ? '' : 'opacity-60'} rounded-xl px-4 py-3 flex items-start gap-3">
          <input type="checkbox" ${s.enabled ? 'checked' : ''} onchange="toggleCrawlSource('${escapeHtml(s.id)}', this.checked)" class="mt-1 rounded" title="사용" />
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">${escapeHtml(SITE_LABEL[s.site] || s.site)}</span>
              <span class="text-xs font-bold text-slate-800">${escapeHtml(s.label || '')}</span>
              <span class="text-[10px] text-slate-400">${s.pages || 1}페이지 · ${escapeHtml(lastRun)}</span>
            </div>
            <div class="flex items-center gap-2">
              <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(s.url)}" class="block min-w-0 flex-1 text-[11px] font-mono text-slate-500 truncate hover:text-indigo-600">${escapeHtml(s.url)}</a>
              ${/^https?:\/\/job\.incruit\.com\//.test(s.url) ? `<a href="${escapeHtml(s.url.replace(/^https?:\/\/job\.incruit\.com\//, 'https://m.incruit.com/'))}" target="_blank" rel="noopener noreferrer" title="PC 주소가 접속 시간초과(522)일 때 모바일 주소로 열어요. 수집은 이 주소와 상관없이 정상 동작해요." class="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50">📱 모바일로 열기</a>` : ''}
            </div>
          </div>
          <button onclick="deleteCrawlSource('${escapeHtml(s.id)}')" class="text-xs text-rose-600 hover:bg-rose-50 rounded px-2 py-1 shrink-0">삭제</button>
        </div>`;
      }).join('');
    }

    async function addCrawlSource() {
      const url = document.getElementById('src-url').value.trim();
      const labelInput = document.getElementById('src-label').value.trim();
      const pages = Math.max(1, Math.min(3, parseInt(document.getElementById('src-pages').value, 10) || 1));
      if (!url) return setSrcMsg('URL을 입력해 주세요.', 'error');
      const v = validateCrawlUrl(url);
      if (v.error) return setSrcMsg(v.error, 'error');
      if (crawlSourcesCache.length >= MAX_CRAWL_SOURCES) return setSrcMsg(`수집 경로는 최대 ${MAX_CRAWL_SOURCES}개까지 등록할 수 있어요.`, 'error');
      if (crawlSourcesCache.some(s => s.url === url)) return setSrcMsg('이미 등록된 주소예요.', 'error');
      const row = {
        id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())).replace(/-/g, '').slice(0, 8),
        site: v.site,
        label: (labelInput || `${SITE_LABEL[v.site]} 조건 ${crawlSourcesCache.length + 1}`).slice(0, 40),
        url, pages, enabled: true
      };
      const { error } = await supabaseClient.from('crawl_sources').insert(row);
      if (error) return setSrcMsg('추가하지 못했어요: ' + error.message, 'error');
      document.getElementById('src-url').value = '';
      document.getElementById('src-label').value = '';
      setSrcMsg('경로를 추가했어요. 다음 자동 수집부터 적용돼요.', 'ok');
      loadCrawlSources();
    }

    async function toggleCrawlSource(id, enabled) {
      const { error } = await supabaseClient.from('crawl_sources').update({ enabled }).eq('id', id);
      if (error) setSrcMsg('변경하지 못했어요: ' + error.message, 'error');
      loadCrawlSources();
    }

    async function deleteCrawlSource(id) {
      if (!confirm('이 수집 경로를 삭제할까요?')) return;
      const { error } = await supabaseClient.from('crawl_sources').delete().eq('id', id);
      if (error) setSrcMsg('삭제하지 못했어요: ' + error.message, 'error');
      loadCrawlSources();
    }

    initResizers();
    renderAll();
    initAuth();
