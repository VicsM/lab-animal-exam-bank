/* 在 lac1.jnu.edu.cn 考试页面注入「题库」悬浮窗。
   数据与“问模型”都通过 background.js 转发到本机 DSH 的 exam-bank API。 */
(() => {
  'use strict';
  if (window.top !== window) return;
  if (document.getElementById('exam-bank-floating-root')) return;

  const CSS = `
    .eb-root { font-family: "Segoe UI", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif; font-size: 13px; line-height: 1.5; color: #1f2937; }
    .eb-root *, .eb-root *::before, .eb-root *::after { box-sizing: border-box; }
    .eb-root button, .eb-root input, .eb-root textarea { font: inherit; }
    .eb-fab { display: flex; align-items: center; gap: 7px; height: 38px; padding: 0 11px 0 14px; border-radius: 999px; border: 1px solid #b7cde9; background: #fff; color: #173f78; font-size: 13px; font-weight: 700; cursor: pointer; box-shadow: 0 5px 18px rgba(20, 55, 95, .20); }
    .eb-fab:hover { background: #f3f8ff; border-color: #8eb3e0; }
    .eb-fab-count { background: #e8f1ff; color: #255d9f; border-radius: 999px; padding: 2px 7px; font-size: 12px; }
    .eb-panel { display: none; position: absolute; right: 0; bottom: 48px; width: min(470px, calc(100vw - 24px)); height: min(70vh, 640px); background: #fff; border: 1px solid #bfd2ea; border-radius: 14px; box-shadow: 0 16px 48px rgba(24, 52, 84, .28); overflow: hidden; flex-direction: column; }
    .eb-panel.eb-open { display: flex; }
    .eb-head { display: flex; align-items: center; justify-content: space-between; padding: 11px 12px 5px 14px; }
    .eb-head-title { display: flex; align-items: center; gap: 7px; }
    .eb-logo { display: inline-flex; align-items: center; justify-content: center; width: 21px; height: 21px; border-radius: 6px; background: #1f5fa8; color: #fff; font-size: 12px; font-weight: 700; }
    .eb-h { font-size: 14.5px; color: #173f78; }
    .eb-close { border: 0; background: transparent; color: #8a95a5; font-size: 12px; cursor: pointer; padding: 3px 5px; }
    .eb-sub { padding: 0 14px 8px; color: #667085; font-size: 12px; }
    .eb-searchrow { padding: 0 12px; }
    .eb-search { width: 100%; height: 34px; border: 1px solid #cbd7e5; border-radius: 8px; padding: 0 10px; font-size: 13px; color: #1f2937; background: #fff; outline: none; }
    .eb-search:focus { border-color: #2e66a6; box-shadow: 0 0 0 2px rgba(46, 102, 166, .16); }
    .eb-filters { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; padding: 8px 12px 6px; }
    .eb-fbtn { height: 26px; padding: 0 10px; border: 1px solid #cfdae8; border-radius: 999px; background: #f8fafc; color: #42526b; font-size: 12px; cursor: pointer; }
    .eb-fbtn.eb-active { background: #1f5fa8; border-color: #1f5fa8; color: #fff; }
    .eb-count-line { margin-left: auto; color: #8a95a5; font-size: 11.5px; white-space: nowrap; }
    .eb-list { flex: 1; min-height: 100px; overflow: auto; padding: 0 12px 6px; display: flex; flex-direction: column; gap: 8px; }
    .eb-card { border: 1px solid #e0e8f1; border-radius: 10px; padding: 8px 10px; background: #fff; }
    .eb-card-top { display: flex; align-items: center; gap: 6px; margin-bottom: 2px; }
    .eb-num { color: #7a8699; font-weight: 700; font-size: 12px; }
    .eb-badge { font-size: 10.5px; border-radius: 4px; padding: 1px 6px; font-weight: 600; }
    .eb-b-single { background: #edf4ff; color: #3b6ca8; }
    .eb-b-multiple { background: #fff5e6; color: #a15c00; }
    .eb-b-judgment { background: #edf9f2; color: #18794e; }
    .eb-stem { font-size: 13px; line-height: 1.55; color: #1f2937; margin: 2px 0; }
    .eb-answer-row { display: flex; align-items: baseline; gap: 8px; margin-top: 2px; }
    .eb-answer-label { color: #0a7b3d; font-weight: 700; font-size: 12.5px; }
    .eb-link { border: 0; background: transparent; color: #3773ad; font-size: 12px; padding: 0; cursor: pointer; }
    .eb-options { margin: 5px 0 2px; border-top: 1px dashed #d9e2ef; padding-top: 4px; }
    .eb-option { font-size: 12.5px; color: #314155; padding: 2px 4px; border-radius: 4px; margin: 1px 0; }
    .eb-option.eb-correct { background: #eaf8ee; color: #08733a; font-weight: 700; }
    .eb-msg { font-size: 12px; color: #667085; padding: 8px 4px; line-height: 1.5; }
    .eb-err { color: #b42318; }
    .eb-ask { flex: 0 0 auto; border-top: 1px solid #e1e8f0; padding: 9px 12px 10px; background: #f8fbff; }
    .eb-ask-label { margin-bottom: 4px; color: #42526b; font-size: 12px; font-weight: 600; }
    .eb-ta { display: block; width: 100%; height: 50px; resize: vertical; border: 1px solid #cbd7e5; border-radius: 8px; padding: 6px 8px; font-size: 12.5px; line-height: 1.45; color: #1f2937; background: #fff; outline: none; }
    .eb-ta:focus { border-color: #2e66a6; box-shadow: 0 0 0 2px rgba(46, 102, 166, .14); }
    .eb-ask-row { display: flex; align-items: center; gap: 8px; margin-top: 5px; }
    .eb-primary { height: 28px; border: 0; border-radius: 7px; padding: 0 12px; background: #2b6cb0; color: #fff; cursor: pointer; font-size: 12.5px; font-weight: 700; }
    .eb-primary:disabled { opacity: .45; cursor: default; }
    .eb-faint { margin-left: auto; text-align: right; color: #8a95a5; font-size: 10.5px; line-height: 1.35; }
    .eb-ask-result { margin-top: 6px; }
    .eb-ask-result:empty { display: none; }
    .eb-askmeta { margin-bottom: 2px; color: #7a8699; font-size: 11.5px; }
    .eb-answerbig { color: #0b7a3e; font-size: 15px; font-weight: 800; }
    .eb-explanation { margin-top: 2px; color: #344054; font-size: 12.5px; line-height: 1.55; white-space: pre-wrap; }
    .eb-list::-webkit-scrollbar { width: 8px; }
    .eb-list::-webkit-scrollbar-thumb { background: #c8d4e3; border-radius: 8px; }
    .eb-auto { display: none; width: min(480px, calc(100vw - 24px)); margin-bottom: 8px; padding: 10px 12px; border: 1px solid #b7cde9; border-left: 4px solid #2e66a6; border-radius: 10px; background: #fff; box-shadow: 0 6px 20px rgba(24, 52, 84, .18); }
    .eb-auto.eb-on { display: block; }
    .eb-auto-state { font-size: 12px; color: #667085; margin-bottom: 2px; }
    .eb-auto-answer { font-size: 21px; line-height: 1.4; font-weight: 800; color: #08733a; }
    .eb-auto-detail { font-size: 12.5px; color: #344054; line-height: 1.5; margin-top: 2px; white-space: pre-wrap; }
    .eb-auto { max-height: 78vh; overflow: auto; }
    .eb-auto-question { margin: 5px 0 4px; padding: 7px 8px; background: #f8fafc; border: 1px solid #dbe6f2; border-radius: 8px; font-size: 12.5px; line-height: 1.55; }
    .eb-auto-qhead { font-size: 11.5px; font-weight: 700; color: #173f78; margin-bottom: 2px; }
    .eb-auto-qstem { color: #1f2937; margin-bottom: 3px; }
    .eb-auto-qopt { padding-left: 2px; color: #344054; }
    .eb-auto-qopt.eb-ans-opt { color: #08733a; font-weight: 700; }
    .eb-evidence { margin-top: 7px; border-top: 1px dashed #cbd7e5; padding-top: 6px; }
    .eb-ev-title { font-weight: 700; color: #173f78; font-size: 12px; }
    .eb-ev-block { margin-top: 5px; padding-left: 7px; border-left: 3px solid #c7d7e8; }
    .eb-ev-block.eb-ev-hit { border-left-color: #22a06b; }
    .eb-ev-block.eb-ev-none { border-left-color: #c6ccd5; }
    .eb-ev-head { font-weight: 700; font-size: 12px; color: #344054; }
    .eb-ev-note { color: #667085; font-size: 11.5px; }
    .eb-ev-sim { margin: 3px 0 0; padding-left: 12px; color: #344054; font-size: 12px; white-space: pre-wrap; }
    .eb-ev-src { margin: 4px 0 0; padding-left: 12px; font-size: 11.5px; color: #344054; white-space: pre-wrap; }
    .eb-ev-src a { color: #165f9c; text-decoration: underline; word-break: break-all; }
    .eb-ev-tag { display: inline-block; margin-left: 4px; padding: 0 4px; border-radius: 4px; background: #eef5ff; color: #2f5f9e; font-size: 10.5px; }
    .eb-controls { display: flex; align-items: center; gap: 5px; padding: 5px; border: 1px solid #b7cde9; border-radius: 999px; background: #fff; box-shadow: 0 5px 18px rgba(20, 55, 95, .20); }
    .eb-autotoggle { border: 0; border-radius: 999px; height: 32px; padding: 0 12px; background: #eef3f9; color: #3b4b60; font-size: 13px; font-weight: 700; cursor: pointer; white-space: nowrap; }
    .eb-autotoggle.eb-on { background: #1f5fa8; color: #fff; }
    .eb-nowbtn { border: 0; border-radius: 999px; height: 32px; padding: 0 13px; background: #eaf6ef; color: #08733a; font-size: 13px; font-weight: 700; cursor: pointer; white-space: nowrap; }
    .eb-nowbtn:hover { background: #d4f0df; }
    .eb-autotoggle:hover { filter: brightness(.97); }
    .eb-automode { height: 32px; border: 1px solid #c9d7e8; border-radius: 999px; padding: 0 7px; background: #fff; color: #27445f; font-size: 12.5px; font-weight: 700; cursor: pointer; white-space: nowrap; max-width: 190px; }
    .eb-automode.eb-on { background: #1f5fa8; border-color: #1f5fa8; color: #fff; }
    .eb-typepick { height: 32px; border: 1px solid #c9d7e8; border-radius: 999px; padding: 0 6px; background: #fff; color: #27445f; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .eb-redobtn { border: 0; border-radius: 999px; height: 32px; padding: 0 13px; background: #fff3e6; color: #a25a00; font-size: 13px; font-weight: 700; cursor: pointer; white-space: nowrap; }
    .eb-redobtn:hover { background: #ffe6c7; }
    .eb-settingsbtn { border: 1px solid #c9d7e8; border-radius: 999px; height: 32px; padding: 0 12px; background: #fff; color: #27445f; font-size: 12.5px; font-weight: 700; cursor: pointer; white-space: nowrap; }
    .eb-settingsbtn:hover { background: #eef3f9; }
  `;

  const host = document.createElement('div');
  host.id = 'exam-bank-floating-root';
  host.style.cssText = 'all: initial; position: fixed; right: 18px; bottom: 22px; z-index: 2147483647; display: block;';
  const shadow = host.attachShadow({ mode: 'open' });
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch (e) {
    const style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);
  }

  const mk = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const button = (cls, text) => {
    const b = mk('button', cls, text);
    b.type = 'button';
    return b;
  };

  const root = mk('div', 'eb-root');
  const fab = button('eb-fab', '');
  fab.setAttribute('aria-label', '展开题库搜索');
  fab.setAttribute('aria-expanded', 'false');
  fab.appendChild(mk('span', 'eb-fab-title', '题库'));
  const fabCount = mk('span', 'eb-fab-count', '84');
  fab.appendChild(fabCount);

  const panel = mk('section', 'eb-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', '实验动物学题库');

  const head = mk('div', 'eb-head');
  const headTitle = mk('div', 'eb-head-title');
  headTitle.appendChild(mk('span', 'eb-logo', '题'));
  headTitle.appendChild(mk('strong', 'eb-h', '实验动物学题库'));
  const closeBtn = button('eb-close', '收起');
  closeBtn.setAttribute('aria-label', '收起题库搜索');
  head.appendChild(headTitle);
  head.appendChild(closeBtn);

  const sub = mk('div', 'eb-sub', '共 84 题 · 单选 44 · 多选 16 · 判断 24');
  const searchRow = mk('div', 'eb-searchrow');
  const searchInput = mk('input', 'eb-search');
  searchInput.type = 'search';
  searchInput.placeholder = '输入题号或关键词，如 24 / 血压 / 小鼠';
  searchInput.setAttribute('aria-label', '搜索题目');
  searchRow.appendChild(searchInput);

  const filters = mk('div', 'eb-filters');
  const filterDefs = [['all', '全部'], ['single', '单选题'], ['multiple', '多选题'], ['judgment', '判断题']];
  const filterButtons = [];
  for (const [key, label] of filterDefs) {
    const b = button('eb-fbtn' + (key === 'all' ? ' eb-active' : ''), label);
    b.dataset.type = key;
    filterButtons.push(b);
    filters.appendChild(b);
  }
  const countLine = mk('span', 'eb-count-line', '');
  filters.appendChild(countLine);

  const list = mk('div', 'eb-list');
  list.setAttribute('aria-live', 'polite');

  const askBox = mk('div', 'eb-ask');
  askBox.appendChild(mk('div', 'eb-ask-label', '题库没有？让当前模型答'));
  const askInput = mk('textarea', 'eb-ta');
  askInput.placeholder = '把题干和选项贴在这里，支持单选 / 多选 / 判断题';
  askInput.setAttribute('aria-label', '向当前模型提问');
  const askRow = mk('div', 'eb-ask-row');
  const askBtn = button('eb-primary', '问模型');
  askBtn.disabled = true;
  const disclaimer = mk('span', 'eb-faint', '参考答案来自个人整理，非官方标准答案；模型答案也可能出错。');
  askRow.appendChild(askBtn);
  askRow.appendChild(disclaimer);
  const askResult = mk('div', 'eb-ask-result');
  askBox.appendChild(askInput);
  askBox.appendChild(askRow);
  askBox.appendChild(askResult);

  panel.appendChild(head);
  panel.appendChild(sub);
  panel.appendChild(searchRow);
  panel.appendChild(filters);
  panel.appendChild(list);
  panel.appendChild(askBox);

  const autoBox = mk('div', 'eb-auto');
  autoBox.setAttribute('aria-live', 'polite');
  const autoState = mk('div', 'eb-auto-state', '自动答题：正在识别当前题目…');
  const autoQuestion = mk('div', 'eb-auto-question', '');
  const autoAnswer = mk('div', 'eb-auto-answer', '');
  const autoDetail = mk('div', 'eb-auto-detail', '');
  const autoEvidence = mk('div', 'eb-evidence', '');
  autoBox.appendChild(autoState);
  autoBox.appendChild(autoQuestion);
  autoBox.appendChild(autoAnswer);
  autoBox.appendChild(autoDetail);
  autoBox.appendChild(autoEvidence);

  // 旧的右下角「题库」浮窗不再显示；只保留「自动答题开关 + 识别并作答」控制条。
  const controls = mk('div', 'eb-controls');
  const autoModeSelect = document.createElement('select');
  autoModeSelect.className = 'eb-automode';
  autoModeSelect.setAttribute('aria-label', '自动回答模式');
  for (const [val, label] of [['off', '不自动回答'], ['on', '自动回答'], ['next', '自动回答并且自动下一题']]) {
    const op = document.createElement('option');
    op.value = val;
    op.textContent = label;
    autoModeSelect.appendChild(op);
  }
  const typeSelect = document.createElement('select');
  typeSelect.className = 'eb-typepick';
  typeSelect.setAttribute('aria-label', '手动选择题型');
  for (const [val, label] of [['auto', '题型：自动'], ['single', '单选题'], ['multiple', '多选题'], ['judgment', '判断题']]) {
    const op = document.createElement('option');
    op.value = val;
    op.textContent = label;
    typeSelect.appendChild(op);
  }
  const manualRunBtn = button('eb-nowbtn', '重新识别并出答案');
  manualRunBtn.setAttribute('aria-label', '重新识别当前题目并出答案');
  const redoBtn = button('eb-redobtn', '重做');
  redoBtn.setAttribute('aria-label', '清空当前选择并重做');
  const startTestBtn = button('eb-startbtn', '开始测试');
  startTestBtn.setAttribute('aria-label', '开始测试并记录本场题目');
  startTestBtn.title = '从当前题开始建立新台账（记录题号/题干/选项）';
  startTestBtn.style.cssText = 'border:0;border-radius:999px;padding:6px 12px;background:#eef4ff;color:#1b4f9c;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;';
  const settingsBtn = button('eb-settingsbtn', '⚙ 设置');
  settingsBtn.setAttribute('aria-label', '打开 API 设置');
  settingsBtn.title = '设置 DeepSeek / OpenAI API Key';
  controls.appendChild(autoModeSelect);
  controls.appendChild(typeSelect);
  controls.appendChild(manualRunBtn);
  controls.appendChild(redoBtn);
  controls.appendChild(startTestBtn);
  controls.appendChild(settingsBtn);

  root.appendChild(autoBox);
  root.appendChild(controls);
  shadow.appendChild(root);

  let isOpen = false;
  let query = '';
  let type = 'all';
  let requestSeq = 0;
  let debounce = null;
  let lastItems = [];
  const expanded = new Set();
  let asking = false;
  let autoMode = 'on';
  try {
    const savedMode = localStorage.getItem('examBankAutoMode');
    if (savedMode === 'off' || savedMode === 'on' || savedMode === 'next') autoMode = savedMode;
    else if (localStorage.getItem('examBankAutoEnabled') === '0') autoMode = 'off';
  } catch (e) {}
  let manualType = 'auto';
  let manualTypeKey = '';

  function syncAutoControl() {
    autoModeSelect.value = autoMode;
    autoModeSelect.classList.toggle('eb-on', autoMode !== 'off');
  }
  syncAutoControl();

  autoModeSelect.addEventListener('change', () => {
    autoMode = autoModeSelect.value;
    try { localStorage.setItem('examBankAutoMode', autoMode); } catch (e) {}
    syncAutoControl();
    if (autoMode !== 'off') {
      autoKey = '';
      scheduleAuto(0);
    } else {
      autoSeq++;
      if (autoTimer) clearTimeout(autoTimer);
      autoTimer = null;
    }
  });

  function runManualAgain(clearFirst) {
    if (clearFirst) {
      for (const o of getPageOptions()) if (o.input.checked) o.input.click();
    }
    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = null;
    autoKey = '';
    const qNow = extractQuestionFromText(document.body.innerText || '');
    if (qNow) {
      if (typeSelect.value !== 'auto') { manualType = typeSelect.value; manualTypeKey = autoKeyOf(qNow); }
      else { manualType = 'auto'; manualTypeKey = ''; }
    }
    autoRun(true).catch((e) => {
      autoBox.classList.add('eb-on');
      autoState.textContent = '识别并作答失败：' + (e && e.message ? e.message : e);
    });
  }
  manualRunBtn.addEventListener('click', () => runManualAgain(false));
  redoBtn.addEventListener('click', () => runManualAgain(true));
  startTestBtn.addEventListener('click', async () => {
    if (autoTimer) clearTimeout(autoTimer);
    autoBox.classList.add('eb-on');
    autoState.textContent = '正在开始测试记录…';
    const cur = await ledgerStartNew();
    if (!cur) { autoState.textContent = '开始测试记录失败'; return; }
    autoState.textContent = '已开始测试：从第 ' + (cur.startQuestion || '?') + ' 题开始记录（第 ' + cur.attempt + ' 次）';
    autoDetail.textContent = '已建立新台账 attempt #' + cur.attempt + '：从当前第 ' + cur.startQuestion + ' 题开始；之后切换的题目会自动记入本场。';
  });
  settingsBtn.addEventListener('click', () => {
    try {
      chrome.runtime.sendMessage({ type: 'examBankOpenOptions' }, () => {
        if (chrome.runtime.lastError) window.open(chrome.runtime.getURL('options.html'), '_blank');
      });
    } catch (e) {
      window.open(chrome.runtime.getURL('options.html'), '_blank');
    }
  });
  typeSelect.addEventListener('change', () => {
    manualType = typeSelect.value;
    const qNow = extractQuestionFromText(document.body.innerText || '');
    manualTypeKey = (manualType !== 'auto' && qNow) ? autoKeyOf(qNow) : '';
    runManualAgain(false);
  });

  function setOpen(next) {
    isOpen = next;
    panel.classList.toggle('eb-open', isOpen);
    fab.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    fab.setAttribute('aria-label', isOpen ? '收起题库搜索' : '展开题库搜索');
    if (isOpen) setTimeout(() => searchInput.focus(), 30);
  }

  fab.addEventListener('click', () => setOpen(!isOpen));
  closeBtn.addEventListener('click', () => setOpen(false));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) setOpen(false);
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && document.activeElement === askInput) ask();
  });

  function requestApi(path, options) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(Object.assign({
          type: 'examBankApi',
          path,
          method: 'GET',
          timeout: 85000,
        }, options || {}), (response) => {
          const err = chrome.runtime.lastError;
          if (err) resolve({ ok: false, error: err.message || '扩展后台连接失败' });
          else resolve(response || { ok: false, error: '本机题库服务没有响应' });
        });
      } catch (e) {
        resolve({ ok: false, error: String(e && e.message ? e.message : e) });
      }
    });
  }

  function setSummary(s) {
    if (!s || !s.ok) return;
    const c = s.counts || {};
    fabCount.textContent = String(s.total);
    sub.textContent = `共 ${s.total} 题 · 单选 ${c.single || 0} · 多选 ${c.multiple || 0} · 判断 ${c.judgment || 0}`;
  }

  function makeCard(it) {
    const card = mk('article', 'eb-card');
    const top = mk('div', 'eb-card-top');
    top.appendChild(mk('span', 'eb-num', `${it.number}.`));
    top.appendChild(mk('span', 'eb-badge eb-b-' + it.type, it.typeLabel || it.type));
    card.appendChild(top);
    card.appendChild(mk('div', 'eb-stem', it.stem));
    const ansRow = mk('div', 'eb-answer-row');
    ansRow.appendChild(mk('span', 'eb-answer-label', '答案：' + (it.answerText || (it.answer || []).join(' '))));
    const shown = expanded.has(it.number);
    const expBtn = button('eb-link', shown ? '收起选项' : '查看选项');
    expBtn.addEventListener('click', () => {
      if (expanded.has(it.number)) expanded.delete(it.number);
      else expanded.add(it.number);
      renderItems();
    });
    ansRow.appendChild(expBtn);
    card.appendChild(ansRow);
    if (shown && Array.isArray(it.options)) {
      const wrap = mk('div', 'eb-options');
      for (const o of it.options) {
        const right = Array.isArray(it.answer) && it.answer.includes(o.key);
        wrap.appendChild(mk('div', 'eb-option' + (right ? ' eb-correct' : ''), `${o.key}. ${o.text}`));
      }
      card.appendChild(wrap);
    }
    return card;
  }

  function renderItems() {
    list.replaceChildren();
    if (!lastItems.length) {
      list.appendChild(mk('div', 'eb-msg', '没有找到。可以直接在下面把题目贴给模型。'));
      return;
    }
    for (const it of lastItems) list.appendChild(makeCard(it));
  }

  async function doSearch() {
    const seq = ++requestSeq;
    const params = new URLSearchParams({ q: query, type, limit: '8' });
    const res = await requestApi('/search?' + params.toString());
    if (seq !== requestSeq) return;
    if (!res.ok) {
      countLine.textContent = '';
      lastItems = [];
      list.replaceChildren(mk('div', 'eb-msg eb-err', '题库暂时不可用：' + (res.error || '未知错误')));
      return;
    }
    lastItems = Array.isArray(res.items) ? res.items : [];
    countLine.textContent = `${res.total} 条结果，显示前 ${res.shown} 条`;
    renderItems();
  }

  function scheduleSearch() {
    clearTimeout(debounce);
    debounce = setTimeout(doSearch, 260);
  }

  searchInput.addEventListener('input', () => {
    query = searchInput.value.trim();
    expanded.clear();
    scheduleSearch();
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      clearTimeout(debounce);
      doSearch();
    }
  });

  for (const b of filterButtons) {
    b.addEventListener('click', () => {
      type = b.dataset.type;
      for (const other of filterButtons) other.classList.toggle('eb-active', other === b);
      expanded.clear();
      doSearch();
    });
  }

  function updateAskBtn() {
    askBtn.disabled = asking || !askInput.value.trim();
    askBtn.textContent = asking ? '正在作答…' : '问模型';
  }

  askInput.addEventListener('input', updateAskBtn);

  function renderAskResult(res) {
    askResult.replaceChildren();
    if (!res || !res.ok) {
      askResult.appendChild(mk('div', 'eb-msg eb-err', '作答失败：' + (res && res.error ? res.error : '未知错误')));
      return;
    }
    const metaText = res.source === 'bank'
      ? `来自题库${res.questionNumber ? ' · 第 ' + res.questionNumber + ' 题' : ''}`
      : `当前模型 ${res.model || ''} 作答`;
    askResult.appendChild(mk('div', 'eb-askmeta', metaText));
    const letters = Array.isArray(res.answer) ? res.answer.join('、') : String(res.answer || '');
    let answerLine = '答案：' + letters;
    if (res.answerText && res.answerText !== letters) answerLine += '  ' + res.answerText;
    askResult.appendChild(mk('div', 'eb-answerbig', answerLine));
    if (res.explanation) askResult.appendChild(mk('div', 'eb-explanation', res.explanation));
    if (res.evidence) {
      const ebox = mk('div', 'eb-evidence', '');
      askResult.appendChild(ebox);
      renderEvidence(ebox, res.evidence);
    }
  }

  async function ask() {
    const text = askInput.value.trim();
    if (!text || asking) return;
    asking = true;
    updateAskBtn();
    askResult.replaceChildren(mk('div', 'eb-msg', '正在问当前模型，请稍候…'));
    const res = await requestApi('/ask?question=' + encodeURIComponent(text), { timeout: 90000 });
    asking = false;
    updateAskBtn();
    renderAskResult(res);
  }

  askBtn.addEventListener('click', ask);

  // ---- 自动读题 / 自动作答（仅在 examStart 答题页生效） ----
  const autoSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let autoKey = '';
  let autoSeq = 0;
  let autoTimer = null;

  function autoNorm(s) {
    return String(s || '').normalize('NFKC').toLowerCase()
      .replace(/\s+/g, '')
      .replace(/[，。、；：？！,.;:?!'"“”‘’（）()【】\[\]《》〈〉…—\-]/g, '');
  }

  function extractQuestionFromText(text) {
    if (!text) return null;
    const raw = String(text).replace(/\r/g, '');
    const marker = raw.lastIndexOf('上一题');
    if (marker < 0) return null;
    const m = raw.slice(0, marker).match(/(?:^|\n)\s*(\d{1,3})\s*[.．、]\s*\n([\s\S]*)$/);
    if (!m) return null;
    const num = Number(m[1]);
    if (!(num >= 1 && num <= 200)) return null;
    const opts = [];
    const stemLines = [];
    let pendingKey = '';
    for (const line of m[2].split('\n').map((s) => s.trim()).filter(Boolean)) {
      if (/^[\uFFFC\uFFFD]+$/.test(line)) continue;
      if (pendingKey) { opts.push({ key: pendingKey, text: line }); pendingKey = ''; continue; }
      const onlyKey = line.match(/^([A-H])\s*[.．、]\s*$/);
      if (onlyKey) { pendingKey = onlyKey[1]; continue; }
      const om = line.match(/^([A-H])\s*[.．、]\s*(.+)$/);
      if (om) { opts.push({ key: om[1], text: om[2].trim() }); continue; }
      if (opts.length) opts[opts.length - 1].text += ' ' + line;
      else stemLines.push(line);
    }
    if (pendingKey) opts.push({ key: pendingKey, text: '' });
    if (!stemLines.length || opts.length < 2) return null;
    const stem = stemLines.join(' ').replace(/\s+/g, ' ').trim();
    return { num, stem, options: opts, text: num + '. ' + stem + '\n' + opts.map((o) => o.key + '. ' + o.text).join('\n') };
  }

  function autoKeyOf(q) {
    return q.num + '|' + autoNorm(q.stem) + '|' + q.options.map((o) => o.key + autoNorm(o.text)).join('|');
  }

  function autoQuestionType(q, letters) {
    const texts = q.options.map((o) => autoNorm(o.text));
    const hasTrue = texts.some((x) => x === '正确' || x === '对' || x === '是');
    const hasFalse = texts.some((x) => x === '错误' || x === '错' || x === '否');
    if (q.options.length === 2 && hasTrue && hasFalse) return 'judgment';
    return letters.length > 1 ? 'multiple' : 'single';
  }

  function detectQuestionType(q) {
    const txt = String((document.body && document.body.innerText) || '').replace(/\r/g, '');
    const lines = txt.split('\n').map((s) => s.trim()).filter(Boolean);
    const labelMap = { '单选题': 'single', '单项选择题': 'single', '多选题': 'multiple', '多项选择题': 'multiple', '判断题': 'judgment', '是非题': 'judgment' };
    const numRe = new RegExp('^' + q.num + '\\s*[.．、]\\s*$');
    for (let i = lines.length - 1; i >= 0; i--) {
      if (!numRe.test(lines[i])) continue;
      for (let j = i - 1, k = 0; j >= 0 && k < 4; j--, k++) {
        if (labelMap[lines[j]]) return labelMap[lines[j]];
        if (/^\d+$/.test(lines[j]) || numRe.test(lines[j])) break;
      }
      break;
    }
    return q.num <= 44 ? 'single' : (q.num <= 60 ? 'multiple' : 'judgment');
  }

  async function recordCaptured(q, res, letters) {
    const payload = {
      stem: q.stem,
      type: autoQuestionType(q, letters),
      options: q.options.map((o) => o.key + '. ' + o.text).join('\n'),
      answer: letters.join(''),
      explanation: String(res.explanation || '').slice(0, 500),
      source: 'exam-capture',
    };
    let r;
    try {
      r = await requestApi('/add?payload=' + encodeURIComponent(JSON.stringify(payload)), { timeout: 30000 });
    } catch (e) {
      r = { ok: false, error: String(e && e.message ? e.message : e) };
    }
    if (r && r.ok) {
      if (r.note) return r.note;
      if (r.duplicate) return '题库已有该题（第 ' + r.questionNumber + ' 题）';
      return '已记录到题库（第 ' + r.questionNumber + ' 题，共 ' + r.total + ' 题）';
    }
    return '题库记录失败：' + ((r && r.error) || '未知错误');
  }

  function ledgerSig(x) { return 1 / (1 + Math.exp(-x)); }
  function ledgerLogit(p) { p = Math.min(0.999, Math.max(0.001, p)); return Math.log(p / (1 - p)); }
  async function ledgerLoad() {
    try { const st = await chrome.storage.local.get(['examBankLedger']); const L = st.examBankLedger; if (L && Array.isArray(L.attempts)) return L; } catch (e) {}
    return { schemaVersion: 1, updatedAt: new Date().toISOString(), attempts: [] };
  }

  let ledgerSyncTimer = null, ledgerSyncBusy = false, ledgerSyncQueued = null;
  function ledgerQueueSync(led) {
    try {
      const arr = (led && led.attempts) || [];
      if (!arr.length) return;
      ledgerSyncQueued = JSON.parse(JSON.stringify(arr[arr.length - 1]));
      if (!ledgerSyncTimer && !ledgerSyncBusy) ledgerSyncTimer = setTimeout(ledgerFlushSync, 2000);
    } catch (e) {}
  }
  async function ledgerFlushSync() {
    ledgerSyncTimer = null;
    if (ledgerSyncBusy || !ledgerSyncQueued) return;
    ledgerSyncBusy = true;
    const attempt = ledgerSyncQueued; ledgerSyncQueued = null;
    try {
      const resp = await new Promise(function (resolve) {
        try { chrome.runtime.sendMessage({ type: 'examBankLedgerSync', attempt: attempt }, function (r) { void chrome.runtime.lastError; resolve(r || { ok: false }); }); }
        catch (e) { resolve({ ok: false, error: String(e) }); }
      });
      window.__examBankLastLedgerSync = resp;
    } catch (e) {}
    ledgerSyncBusy = false;
    if (ledgerSyncQueued) ledgerSyncTimer = setTimeout(ledgerFlushSync, 2000);
  }

  async function ledgerEnsureStart() {
    try {
      const led = await ledgerLoad();
      const examId = new URLSearchParams(location.search).get('examId') || '';
      const cur = led.attempts.find(a => a.status === 'in_progress' && String(a.examId) === examId);
      if (!cur) return null;
      cur.lastActiveAt = new Date().toISOString();
      await chrome.storage.local.set({ examBankLedger: led }); ledgerQueueSync(led);
      return cur;
    } catch (e) { return null; }
  }

  let ledgerSeenKey = '';
  async function ledgerStartNew() {
    try {
      const led = await ledgerLoad();
      const examId = new URLSearchParams(location.search).get('examId') || '';
      for (const a of led.attempts) if (a.status === 'in_progress') { a.status = 'superseded'; a.supersededAt = new Date().toISOString(); }
      const q0 = extractQuestionFromText(document.body.innerText || '');
      const now = new Date().toISOString();
      const cur = { id: 'attempt_' + Date.now() + '_' + Math.floor(Math.random() * 1000), attempt: led.attempts.length + 1, examId: examId, url: location.href, startedAt: now, startQuestion: q0 ? q0.num : null, startStem: q0 ? q0.stem : '', status: 'in_progress', events: [{ type: 'manual_start', at: now, num: q0 ? q0.num : null }], questions: [] };
      led.attempts.push(cur); led.updatedAt = now;
      await chrome.storage.local.set({ examBankLedger: led }); ledgerQueueSync(led);
      ledgerSeenKey = '';
      await ledgerCaptureCurrent();
      return cur;
    } catch (e) { return null; }
  }

  async function ledgerCaptureCurrent() {
    try {
      if (!location.pathname.startsWith('/examStart')) return;
      const q = extractQuestionFromText(document.body.innerText || '');
      if (!q) return;
      const k = autoKeyOf(q); if (k === ledgerSeenKey) return; ledgerSeenKey = k;
      const cur0 = await ledgerEnsureStart(); if (!cur0) return;
      const led = await ledgerLoad();
      const cur = led.attempts.find(a => a.id === cur0.id) || cur0;
      let rec = cur.questions.find(x => x.num === q.num);
      if (!rec) { rec = { num: q.num, type: detectQuestionType(q), stem: q.stem, options: q.options, answer: [], source: '', bankNumber: null, support: null, rawConfidence: null, confidence: null, selectedOk: false, seenAt: new Date().toISOString() }; cur.questions.push(rec); }
      else { rec.type = detectQuestionType(q); rec.stem = q.stem; rec.options = q.options; rec.seenAt = rec.seenAt || new Date().toISOString(); }
      cur.questions.sort(function(a,b){ return a.num - b.num; }); cur.lastSeenAt = new Date().toISOString(); led.updatedAt = new Date().toISOString();
      await chrome.storage.local.set({ examBankLedger: led }); ledgerQueueSync(led);
    } catch (e) {}
  }

  async function ledgerRecord(q, letters, res, expectedType, msg) {
    try {
      const led = await ledgerLoad();
      const examId = new URLSearchParams(location.search).get('examId') || '';
      let cur = led.attempts.find(a => a.status === 'in_progress' && String(a.examId) === examId);
      if (!cur) return '';
      const support = res && res.evidence && res.evidence.independent && res.evidence.independent.support ? res.evidence.independent.support : null;
      let conf = null;
      if (support) { const vv = letters.map(l => Number(support[l])).filter(v => isFinite(v)); if (vv.length) conf = Math.min.apply(null, vv); }
      const rec = { num: q.num, type: expectedType || '', stem: q.stem, options: q.options, answer: letters.slice(), source: (res && res.source) || '', bankNumber: (res && res.questionNumber) ? res.questionNumber : null, support: support, rawConfidence: conf, confidence: conf, selectedOk: typeof msg === 'string' && msg.indexOf('已自动选中') === 0, recordedAt: new Date().toISOString() };
      const idx = cur.questions.findIndex(x => x.num === q.num); if (idx >= 0) cur.questions[idx] = rec; else cur.questions.push(rec);
      cur.questions.sort(function(a,b){ return a.num - b.num; }); cur.lastSeenAt = new Date().toISOString(); led.updatedAt = new Date().toISOString();
      await chrome.storage.local.set({ examBankLedger: led }); ledgerQueueSync(led);
      return '已写入本场台账：第 ' + q.num + ' 题（' + cur.questions.length + ' 题）';
    } catch (e) { return ''; }
  }
  async function ledgerEnrichAll(cur, p) {
    try {
      const qs = cur.questions || [];
      if (!qs.length) return;
      let done = 0, okN = 0; const totalQ = qs.length;
      async function one(q) {
        try {
          const txt = (q.stem || '') + '\n' + (q.options || []).map(function (o) { return (o.key || '') + '. ' + (o.text || ''); }).join('\n');
          const r = await requestApi('/ask?question=' + encodeURIComponent(txt) + '&type=' + encodeURIComponent(q.type || 'single'), { timeout: 90000 });
          if (r && r.ok) {
            const ans = (r.answer || []).map(String);
            if (ans.length) q.answer = ans;
            q.source = r.source || q.source || '';
            if (r.questionNumber) q.bankNumber = r.questionNumber;
            if (r.evidence && r.evidence.original && r.evidence.original.number) q.bankNumber = r.evidence.original.number;
            if (r.explanation) q.explanation = r.explanation;
            const sp = r.evidence && r.evidence.independent && r.evidence.independent.support ? r.evidence.independent.support : null;
            q.support = sp;
            if (sp) { const vv = (q.answer || []).map(function (l) { return Number(sp[l]); }).filter(function (v) { return isFinite(v); }); q.rawConfidence = vv.length ? Math.min.apply(null, vv) : null; }
            else q.rawConfidence = null;
            q.reviewedAt = new Date().toISOString(); okN++;
          } else { q.reviewedAt = new Date().toISOString(); }
        } catch (e) {}
        done++;
        try { ebScoreBox.textContent = '成绩已识别 ' + p.score + ' / ' + p.total + ' 分，正在自动复核逐题答案/支持度：' + done + ' / ' + totalQ + ' 题…'; } catch (e) {}
      }
      let next = 0;
      async function worker() { while (next < totalQ) { const q = qs[next++]; await one(q); } }
      await Promise.all([0, 1, 2, 3].map(worker));
      cur.reviewedAt = new Date().toISOString();
      cur.enrichment = { total: totalQ, answered: qs.filter(function (q) { return q.answer && q.answer.length; }).length, withSupport: qs.filter(function (q) { return !!q.support; }).length, reviewer: 'auto-after-score' };
    } catch (e) {}
  }
  async function ledgerFinishScore(p) {
    try {
      const led = await ledgerLoad(); let cur = null;
      for (let i = led.attempts.length - 1; i >= 0; i--) if (led.attempts[i].status === 'in_progress') { cur = led.attempts[i]; break; }
      if (!cur) return '';
      cur.score = p.score; cur.total = p.total; cur.verdict = p.verdict || ''; cur.durationText = p.durationText || ''; cur.takenAt = p.takenAt || ''; cur.status = 'scored'; cur.scoredAt = new Date().toISOString();
      await ledgerEnrichAll(cur, p);
      await chrome.storage.local.set({ examBankLedger: { schemaVersion: 1, updatedAt: new Date().toISOString(), attempts: led.attempts } }); ledgerQueueSync({ schemaVersion: 1, updatedAt: new Date().toISOString(), attempts: led.attempts });
      const qs = cur.questions || []; let totalW = 0;
      const c0 = qs.map(q => { const w = q.type === 'multiple' ? 2 : 1; totalW += w; let cc = (q.rawConfidence === null || q.rawConfidence === undefined) ? 0.75 : Number(q.rawConfidence); if (!isFinite(cc)) cc = 0.75; return Math.min(0.999, Math.max(0.001, cc)); });
      const actual = Math.min(1, Math.max(0, Number(p.score) / (Number(p.total) || 100)));
      let lo = -8, hi = 8;
      for (let it = 0; it < 60; it++) { const mid = (lo + hi) / 2; let sum = 0; for (let i = 0; i < qs.length; i++) sum += (qs[i].type === 'multiple' ? 2 : 1) * ledgerSig(ledgerLogit(c0[i]) + mid); if (sum / (totalW || 1) > actual) hi = mid; else lo = mid; }
      const shift = (lo + hi) / 2;
      for (let i = 0; i < qs.length; i++) qs[i].confidence = Number(ledgerSig(ledgerLogit(c0[i]) + shift).toFixed(3));
      cur.confidenceMean = qs.length ? qs.reduce((s,q)=>s+Number(q.confidence||0),0)/qs.length : null;
      led.updatedAt = new Date().toISOString(); await chrome.storage.local.set({ examBankLedger: led }); ledgerQueueSync(led);
      return '逐题台账已存：' + qs.length + ' 题（题号/答案/置信度，按最终得分 ' + p.score + ' 校准）';
    } catch (e) { return ''; }
  }
  async function ledgerSetBankNumber(qnum, bn) {
    try { const led = await ledgerLoad(); const examId = new URLSearchParams(location.search).get('examId') || ''; const cur = led.attempts.find(a => a.status === 'in_progress' && String(a.examId) === examId); if (!cur) return; const rec = cur.questions.find(x => x.num === qnum); if (!rec) return; rec.bankNumber = bn; await chrome.storage.local.set({ examBankLedger: led }); ledgerQueueSync(led); } catch (e) {}
  }
  function renderAutoQuestion(q, chosen) {
    autoQuestion.replaceChildren();
    autoQuestion.appendChild(mk('div', 'eb-auto-qhead', '【完整题目】第 ' + q.num + ' 题'));
    autoQuestion.appendChild(mk('div', 'eb-auto-qstem', q.stem));
    const picked = new Set((chosen || []).map(String));
    for (const o of q.options) {
      autoQuestion.appendChild(mk('div', 'eb-auto-qopt' + (picked.has(o.key) ? ' eb-ans-opt' : ''), o.key + '. ' + o.text));
    }
  }

  function evBlock(title, hit) {
    const b = mk('div', 'eb-ev-block ' + (hit ? 'eb-ev-hit' : 'eb-ev-none'));
    b.appendChild(mk('div', 'eb-ev-head', title));
    return b;
  }

  function renderEvidence(el, ev) {
    el.replaceChildren();
    if (!ev || ev.error) {
      el.appendChild(mk('div', 'eb-ev-note', '（本次没有返回三级判断依据' + (ev && ev.error ? '：' + ev.error : '') + '）'));
      return;
    }
    el.appendChild(mk('div', 'eb-ev-title', '判断依据（三级）' + (ev.levelLabel ? ' · ' + ev.levelLabel : '')));

    const orig = ev.original || { found: false };
    if (orig.found) {
      const b = evBlock('① 原题：命中 GitHub 题库第 ' + orig.number + ' 题', true);
      b.appendChild(mk('div', 'eb-ev-note', (orig.typeLabel || '') + ' · 答案 ' + (orig.answer || []).join('') + (orig.answerText ? ' · ' + orig.answerText : '')));
      const iv = ev.independent;
      if (iv && iv.support) {
        const ss = Object.keys(iv.support).sort().map((k) => k + ' ' + Math.round(iv.support[k] * 100) + '%').join(' · ');
        b.appendChild(mk('div', 'eb-ev-note', '独立复核支持度：' + ss + '（≥85% 硬选；60–84% 边界加选；<60% 不选）'));
        if (iv.borderline && iv.borderline.length) b.appendChild(mk('div', 'eb-ev-note', '边界加选：' + iv.borderline.join('、') + '（默认已选中，可手动取消）'));
        if (iv.changed) b.appendChild(mk('div', 'eb-ev-note', '独立复核改判为：' + (iv.answer || []).join('')));
      } else if (iv && iv.used && iv.ok === false) {
        b.appendChild(mk('div', 'eb-ev-note', '独立复核失败：' + (iv.error || '未知错误')));
      }
      el.appendChild(b);
    } else {
      const sims = ev.similar || [];
      const b = evBlock('① 原题：未命中 · 相似题：' + (sims.length ? '找到 ' + sims.length + ' 条（仅供参考）' : '未找到'), false);
      if (sims.length) {
        for (const s of sims) {
          b.appendChild(mk('div', 'eb-ev-sim', '· 第 ' + s.questionNumber + ' 题 [' + (s.typeLabel || '') + '] 相似度 ' + Math.round((s.similarity || 0) * 100) + '%\n' + s.stem + '\n  答案：' + (s.answer || []).join('') + (s.answerText ? ' ' + s.answerText : '')));
        }
        b.appendChild(mk('div', 'eb-ev-note', '相似题不是原题；仅当相似度≥62%且答案一致，才按「相似题可参考」落定。'));
      }
      el.appendChild(b);
    }

    const co = ev.course || { hits: [] };
    let c2 = evBlock('② 课程文本：' + (co.hits && co.hits.length ? '找到 ' + co.hits.length + ' 段候选' : '未找到相关段落') + (co.supported ? ' · 与答案匹配' : ''), !!co.supported);
    if (co.hits && co.hits.length) {
      for (const h of co.hits) {
        c2.appendChild(mk('div', 'eb-ev-sim', '· ' + h.id + ' · ' + (h.chapter || '') + ' P' + (h.page == null ? '?' : h.page) + ' · ' + (h.title || '') + '\n  ' + (h.snippet || '')));
      }
      if (!co.supported) c2.appendChild(mk('div', 'eb-ev-note', '有相关段落，但没有达到「与答案匹配」的落定标准。'));
    } else {
      c2.appendChild(mk('div', 'eb-ev-note', '课程文本里没有检索到可供参考的段落。'));
    }
    el.appendChild(c2);

    const web = ev.web || {};
    const hitWeb = ev.level === 'web' && web.sources && web.sources.length;
    const c3 = evBlock('③ 网络可靠信源：' + (web.used ? (web.sources && web.sources.length ? '已查到 ' + web.sources.length + ' 条可靠来源' : '已查询，未找到可靠来源') : '未触发查询'), !!hitWeb);
    c3.appendChild(mk('div', 'eb-ev-note', web.note || (web.used ? '' : '前一级已经能落定（或尚未进入该级），未进行网络搜索。')));
    for (const s of (web.sources || []).slice(0, 4)) {
      const row = mk('div', 'eb-ev-src');
      const a = mk('a', '', s.title || s.site || s.url);
      a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      row.appendChild(a);
      row.appendChild(mk('span', 'eb-ev-tag', s.reliability || '可靠域'));
      row.appendChild(mk('div', 'eb-ev-note', s.url));
      if (s.snippet) row.appendChild(mk('div', 'eb-ev-note', s.snippet));
      c3.appendChild(row);
    }
    el.appendChild(c3);
  }

  function getPageOptions() {
    const out = [];
    const inputs = Array.from(document.querySelectorAll('input[type="checkbox"], input[type="radio"]'));
    for (const input of inputs) {
      let txt = '';
      if (input.labels && input.labels.length) txt = Array.from(input.labels).map((l) => l.innerText || '').join(' ').trim();
      if (!txt && input.getAttribute('aria-label')) txt = input.getAttribute('aria-label');
      if (!txt && input.closest('label')) txt = input.closest('label').innerText || '';
      if (!txt) {
        let p = input.parentElement;
        for (let i = 0; i < 4 && p; i++, p = p.parentElement) {
          const t = (p.innerText || '').trim();
          if (/^[A-H]\s*[.．、:：]/.test(t) && t.length < 300) { txt = t; break; }
        }
      }
      const m = String(txt).normalize('NFKC').match(/^([A-H])\s*[.．、:：]?\s*/);
      if (m) out.push({ key: m[1], input, label: txt });
    }
    return out;
  }

  async function autoSelect(letters) {
    const want = [...new Set(letters.map((x) => String(x).toUpperCase()).filter((x) => /^[A-H]$/.test(x)))].sort();
    if (!want.length) return '答案为空';
    let opts = getPageOptions();
    if (!opts.length) return '没有找到可点击的选项，请手动选择 ' + want.join('');
    const have = opts.filter((o) => o.input.checked).map((o) => o.key).sort().join('');
    if (have === want.join('')) return '已自动选中 ' + want.join('');
    for (const o of opts) if (o.input.checked && !want.includes(o.key)) { o.input.click(); await autoSleep(150); }
    await autoSleep(200);
    opts = getPageOptions();
    for (const o of opts) if (want.includes(o.key) && !o.input.checked) { o.input.click(); await autoSleep(150); }
    await autoSleep(200);
    const after = getPageOptions().filter((o) => o.input.checked).map((o) => o.key).sort().join('');
    return after === want.join('')
      ? '已自动选中 ' + want.join('')
      : '自动选择未确认（应为 ' + want.join('') + '，当前 ' + (after || '未选') + '），请手动确认';
  }

  function findNextQuestionButton() {
    const all = document.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]');
    for (const el of all) {
      const raw = (el.tagName === 'INPUT' ? el.value : (el.innerText || el.textContent || '')) || el.getAttribute('aria-label') || '';
      if (String(raw).replace(/\s+/g, '') !== '下一题') continue;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      return el;
    }
    return null;
  }

  async function maybeAutoNext(key, seq, selectedOk) {
    if (autoMode !== 'next' || !selectedOk || seq !== autoSeq) return;
    await autoSleep(700);
    if (autoMode !== 'next' || seq !== autoSeq) return;
    const now = extractQuestionFromText(document.body.innerText || '');
    if (!now || autoKeyOf(now) !== key) return;
    const btn = findNextQuestionButton();
    if (!btn) { autoDetail.textContent += '\n已到最后一题，没有可点的「下一题」。'; return; }
    autoDetail.textContent += '\n已自动进入下一题';
    btn.click();
  }
  async function autoRun(force) {
    if (autoMode === 'off' && !force) return;
    if (!location.pathname.startsWith('/examStart')) { autoKey = ''; autoBox.classList.remove('eb-on'); return; }
    const q = extractQuestionFromText(document.body.innerText || '');
    if (!q) { autoKey = ''; autoBox.classList.remove('eb-on'); return; }
    const key = autoKeyOf(q);
    if (key === autoKey) return;
    autoKey = key;
    if (manualType !== 'auto' && manualTypeKey !== key) {
      manualType = 'auto';
      manualTypeKey = '';
      typeSelect.value = 'auto';
    }
    const seq = ++autoSeq;
    autoBox.classList.add('eb-on');
    autoState.textContent = '自动答题 · 第 ' + q.num + ' 题 · 正在查题库/问模型…';
    renderAutoQuestion(q);
    autoAnswer.textContent = '…';
    autoDetail.textContent = '';
    autoEvidence.replaceChildren();
    const expectedType = (manualType !== 'auto' && manualTypeKey === key) ? manualType : detectQuestionType(q);
    let res;
    try { res = await requestApi('/ask?question=' + encodeURIComponent(q.text) + '&type=' + expectedType, { timeout: 90000 }); }
    catch (e) { res = { ok: false, error: e && e.message ? e.message : String(e) }; }
    const still = extractQuestionFromText(document.body.innerText || '');
    if (seq !== autoSeq || !still || autoKeyOf(still) !== key) return;
    if (!res || !res.ok) {
      autoState.textContent = '第 ' + q.num + ' 题 · 自动答题失败';
      autoAnswer.textContent = '';
      autoDetail.textContent = (res && res.error) ? res.error : '未知错误';
      return;
    }
    let letters = Array.isArray(res.answer) ? res.answer.map(String) : (String(res.answer || '').toUpperCase().match(/[A-H]/g) || []);
    if (expectedType === 'single' && letters.length > 1) {
      autoDetail.textContent = '⚠ 这是单选题，模型返回了 ' + letters.join('') + '；已只采用首选项 ' + letters[0] + '。';
      letters = [letters[0]];
    }
    if (expectedType === 'multiple' && letters.length < 2) {
      // 多选题至少要有两个选项：不要只弹一条校验错误就停住。
      // 先照样展示解析/依据，再自动让模型重想一次；仍不足才交给人工补选。
      autoState.textContent = '第 ' + q.num + ' 题 · 多选题答案不足，正在重新核对…';
      autoAnswer.textContent = '答案（待复核）：' + letters.join('');
      renderAutoQuestion(q, letters);
      autoDetail.textContent = (res.explanation ? res.explanation + '\n' : '') +
        '第一次只返回 ' + letters.join('') + '，这是多选题；已自动重新核对。';
      renderEvidence(autoEvidence, res.evidence);
      let res2;
      try {
        res2 = await requestApi('/ask?question=' + encodeURIComponent(q.text) + '&type=' + expectedType, { timeout: 90000 });
      } catch (e) { res2 = null; }
      const stillR = extractQuestionFromText(document.body.innerText || '');
      if (seq !== autoSeq || !stillR || autoKeyOf(stillR) !== key) return;
      if (res2 && res2.ok) {
        const l2 = Array.isArray(res2.answer) ? res2.answer.map(String) : (String(res2.answer || '').toUpperCase().match(/[A-H]/g) || []);
        if (l2.length >= 2) { res = res2; letters = l2; }
      }
      if (letters.length < 2) {
        autoState.textContent = '第 ' + q.num + ' 题 · 多选题答案不足（已给出解析）';
        autoAnswer.textContent = '答案：' + letters.join('');
        renderAutoQuestion(q, letters);
        autoDetail.textContent = (res.explanation ? res.explanation + '\n' : '') +
          '重新核对后仍只返回 ' + letters.join('') + '；未自动勾选，请按解析手动补选。';
        renderEvidence(autoEvidence, res.evidence);
        return;
      }
    }
    autoState.textContent = '第 ' + q.num + ' 题 · ' + (res.source === 'bank' ? 'GitHub 题库' : '当前模型 ' + (res.model || ''));
    autoAnswer.textContent = '答案：' + letters.join('');
    renderAutoQuestion(q, letters);
    autoDetail.textContent = (res.answerText || '') + (res.explanation ? (res.answerText ? '\n' : '') + res.explanation : '');
    renderEvidence(autoEvidence, res.evidence);
    let msg;
    try { msg = await autoSelect(letters); } catch (e) { msg = '自动选中有异常：' + (e && e.message ? e.message : e); }
    const still2 = extractQuestionFromText(document.body.innerText || '');
    if (seq !== autoSeq || !still2 || autoKeyOf(still2) !== key) return;
    autoDetail.textContent = (autoDetail.textContent ? autoDetail.textContent + '\n' : '') + msg;
    if (typeof msg === 'string' && msg.indexOf('已自动选中') === 0) {
      const ledgerMsg = await ledgerRecord(q, letters, res, expectedType, msg);
      if (seq !== autoSeq) return;
      if (ledgerMsg) autoDetail.textContent += '\n' + ledgerMsg;
    }
    let note = '';
    try { note = await recordCaptured(q, res, letters); } catch (e) { note = '题库记录失败：' + (e && e.message ? e.message : e); }
    if (typeof note === 'string') { const mbk = note.match(/（第\s*(\d+)\s*题/); if (mbk) await ledgerSetBankNumber(q.num, Number(mbk[1])); }
    if (seq === autoSeq) autoDetail.textContent += (autoDetail.textContent ? '\n' : '') + note;
    if (typeof note === 'string' && note.indexOf('题库记录失败') === 0) return;
    if (seq !== autoSeq) return;
    try { await maybeAutoNext(key, seq, typeof msg === 'string' && msg.indexOf('已自动选中') === 0); } catch (e) {}
  }

  const ebScoreBox = mk('div', 'eb-scorebox');
  ebScoreBox.style.cssText = 'display:none; position:absolute; right:0; bottom:54px; width:min(360px, calc(100vw - 24px)); padding:10px 12px; border:1px solid #b7d9c2; border-radius:10px; background:#f7fff9; color:#173f78; font-size:12.5px; line-height:1.6; white-space:pre-line; box-shadow:0 10px 24px rgba(24,52,84,.18);';
  root.appendChild(ebScoreBox);

  let ebScoreKey = '';
  let ebScoreTimer = null;
  let ebScoreBusy = false;

  function parseScorePage() {
    const t = String((document.body && document.body.innerText) || '').replace(/\u00a0/g, ' ');
    const sm = t.match(/考试得分\s*[:：]\s*(\d+(?:\.\d+)?)\s*分/);
    if (!sm) return null;
    const tm = t.match(/试卷总分\s*[:：]\s*(\d+(?:\.\d+)?)\s*分/);
    const vv = t.match(/考试结果\s*[:：]\s*([^\n]+)/);
    const dd = t.match(/考试用时\s*[:：]\s*([^\n]+)/);
    const am = t.match(/(20\d{2}[-\/]\d{1,2}[-\/]\d{1,2}\s+\d{1,2}:\d{2}(?::\d{2})?)/);
    const durText = dd ? dd[1].trim() : '';
    const hm = durText.match(/(\d+)\s*小时/);
    const mm = durText.match(/(\d+)\s*分/);
    const ss = durText.match(/(\d+)\s*秒/);
    const durSec = dd ? (Number(hm ? hm[1] : 0) * 3600 + Number(mm ? mm[1] : 0) * 60 + Number(ss ? ss[1] : 0)) : null;
    const verdict = vv ? vv[1].trim() : '';
    const passed = verdict ? (verdict.includes('通过') && !verdict.includes('未通过')) : null;
    const score = Number(sm[1]);
    const total = tm ? Number(tm[1]) : 100;
    const takenAt = am ? am[1] : '';
    return { score: score, total: total, verdict: verdict, passed: passed, durationText: durText, durationSeconds: durSec, takenAt: takenAt, url: location.href, key: location.pathname + '|' + score + '|' + total + '|' + takenAt, title: document.title || '', source: 'exam-result-page' };
  }

  async function scoreRun() {
    if (ebScoreBusy) return;
    const p = parseScorePage();
    if (!p) return;
    if (p.key === ebScoreKey) return;
    ebScoreBusy = true;
    ebScoreKey = p.key;
    ebScoreBox.style.display = 'block';
    ebScoreBox.textContent = '正在记录本场成绩：' + p.score + ' / ' + p.total + ' 分…';
    let res;
    try { res = await requestApi('/score?payload=' + encodeURIComponent(JSON.stringify(p)), { timeout: 30000 }); }
    catch (e) { res = { ok: false, error: String(e && e.message ? e.message : e) }; }
    ebScoreBusy = false;
    if (!res || !res.ok) {
      ebScoreKey = '';
      ebScoreBox.textContent = '已识别本场成绩：' + p.score + ' / ' + p.total + ' 分，但记录失败：' + ((res && res.error) || '未知错误') + '（将自动重试）';
      clearTimeout(ebScoreTimer);
      ebScoreTimer = setTimeout(function () { scoreRun(); }, 3000);
      return;
    }
    const rec = res.record || {};
    const line1 = (res.duplicate ? '本场成绩已在记录里：' : '本场成绩已记录：') + p.score + ' / ' + p.total + ' 分';
    const line2 = (rec.id ? '（编号 ' + rec.id + '，第 ' + rec.attempt + ' 条）' : '') + (p.durationText ? ' · 用时 ' + p.durationText : '') + (p.takenAt ? ' · ' + p.takenAt : '');
    let ledgerLine = ''; try { ledgerLine = await ledgerFinishScore(p); } catch (e) {}
    ebScoreBox.textContent = line1 + '\n' + line2 + '\n已保存在本机浏览器' + (ledgerLine ? '\n' + ledgerLine : '');
  }


  function scheduleAuto(delay) {
    if (autoMode === 'off') return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => {
      autoRun().catch((e) => { autoState.textContent = '自动答题异常：' + (e && e.message ? e.message : e); });
    }, delay === undefined ? 350 : delay);
  }

  if (location.pathname.startsWith('/examStart')) {
    ledgerCaptureCurrent().catch(()=>{});
    setInterval(() => { ledgerCaptureCurrent().catch(()=>{}); }, 1500);
    try {
      new MutationObserver(() => { ledgerCaptureCurrent().catch(()=>{}); scheduleAuto(); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
    scheduleAuto(500);
    setInterval(() => scheduleAuto(0), 1500);
  }

  // 成绩页：自动识别「考试得分 / 试卷总分 / 考试用时 / 考试结果」，并保存到本机扩展存储。
  try { new MutationObserver(() => { clearTimeout(ebScoreTimer); ebScoreTimer = setTimeout(() => { scoreRun(); }, 300); }).observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}
  scoreRun();
  setInterval(() => { scoreRun(); }, 2000);

  window.addEventListener('keydown', (e) => {
    if (panel.isConnected && e.altKey && !e.ctrlKey && !e.metaKey && (e.key || '').toLowerCase() === 'q') {
      e.preventDefault();
      setOpen(!isOpen);
    }
  }, true);

  (document.documentElement || document.body).appendChild(host);

  requestApi('/summary').then(setSummary);
  doSearch();
})();
