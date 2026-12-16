(function () {
  'use strict';
  const all = (window.EXAM_BANK && window.EXAM_BANK.questions) || [];
  const modeParam = new URLSearchParams(location.search).get('mode') || 'quick';
  const isFull = modeParam === 'full';
  const isUnseen = modeParam === 'unseen';
  const labels = { single: '单选题', multiple: '多选题', judgment: '判断题' };
  const types = ['single', 'multiple', 'judgment'];
  let list;
  if (isUnseen) {
    list = (window.EXAM_UNSEEN || []).slice(0, 10);
  } else if (isFull) {
    list = all.slice(0, 84);
  } else {
    list = [];
    types.forEach(function (t) { all.filter(function (q) { return q.type === t; }).slice(0, 4).forEach(function (q) { list.push(q); }); });
  }
  window.EXAM_DEMO = { list: list, mode: isUnseen ? 'unseen' : (isFull ? 'full' : 'quick') };
  const answers = list.map(function () { return []; });
  let current = 0;
  let submitted = false;
  const startedAt = Date.now();
  const totalSec = isFull ? 60 * 60 : (isUnseen ? 20 * 60 : 10 * 60);
  const endAt = startedAt + totalSec * 1000;
  const $ = function (id) { return document.getElementById(id); };
  const qType = $('qType'), qNumber = $('qNumber'), qStem = $('qStem'), qOptions = $('qOptions');
  const sheet = $('sheet'), saveStatus = $('saveStatus'), modeLabel = $('modeLabel'), countdown = $('countdown');
  const prevBtn = $('prevBtn'), nextBtn = $('nextBtn'), overlay = $('overlay');
  const modalTitle = $('modalTitle'), modalText = $('modalText'), modalActions = $('modalActions');

  function updateStatus() {
    const a = answers[current] || [];
    saveStatus.textContent = '答案已保存在本机演示页 · 当前：' + (a.length ? a.join('、') : '未作答');
  }
  function refreshSheet() {
    Array.from(sheet.querySelectorAll('button[data-idx]')).forEach(function (b) {
      const i = Number(b.dataset.idx);
      b.classList.toggle('answered', answers[i].length > 0);
      b.classList.toggle('current', i === current);
      b.title = answers[i].length ? '已选 ' + answers[i].join('') : '未作答';
    });
  }
  function buildSheet() {
    sheet.textContent = '';
    types.forEach(function (t) {
      const inds = [];
      list.forEach(function (q, i) { if (q.type === t) inds.push(i); });
      if (!inds.length) return;
      const sec = document.createElement('div'); sec.className = 'sheet-section';
      const h = document.createElement('h3'); h.textContent = labels[t]; sec.appendChild(h);
      const g = document.createElement('div'); g.className = 'sheet-grid';
      inds.forEach(function (i) {
        const b = document.createElement('button'); b.type = 'button'; b.dataset.idx = String(i); b.textContent = String(i + 1);
        b.addEventListener('click', function () { if (submitted) return; current = i; renderQuestion(); refreshSheet(); });
        g.appendChild(b);
      });
      sec.appendChild(g); sheet.appendChild(sec);
    });
  }
  function renderQuestion() {
    const q = list[current];
    if (!q) return;
    qType.textContent = q.typeLabel || labels[q.type] || '';
    qType.className = 'q-type q-' + q.type;
    qNumber.textContent = String(current + 1) + '.';
    qStem.textContent = q.stem;
    qOptions.textContent = '';
    const isMulti = q.type === 'multiple';
    (q.options || []).forEach(function (o) {
      const lab = document.createElement('label'); lab.className = 'opt';
      const inp = document.createElement('input');
      inp.type = isMulti ? 'checkbox' : 'radio';
      inp.name = 'qopt';
      inp.value = o.key;
      inp.checked = answers[current].indexOf(o.key) >= 0;
      inp.addEventListener('change', function () {
        if (submitted) return;
        if (isMulti) {
          answers[current] = Array.from(qOptions.querySelectorAll('input:checked')).map(function (x) { return x.value; }).sort();
        } else {
          answers[current] = [o.key];
        }
        refreshSheet(); updateStatus();
      });
      const txt = document.createElement('span'); txt.className = 'opt-text'; txt.textContent = o.key + '. ' + o.text;
      lab.appendChild(inp); lab.appendChild(txt); qOptions.appendChild(lab);
    });
    prevBtn.disabled = current === 0;
    nextBtn.disabled = current === list.length - 1;
    updateStatus(); refreshSheet();
  }
  function updateTimer() {
    const left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
    const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
    countdown.textContent = h + '小时' + String(m).padStart(2, '0') + '分钟' + String(s).padStart(2, '0') + '秒';
    if (left <= 0 && !submitted) { finish(true); }
  }
  function hideModal() { overlay.hidden = true; modalActions.textContent = ''; }
  function showModal(title, text, actions) {
    modalTitle.textContent = title; modalText.textContent = text; modalActions.textContent = '';
    actions.forEach(function (a) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = a[0]; b.className = a[2] || 'modal-btn';
      b.addEventListener('click', a[1]); modalActions.appendChild(b);
    });
    overlay.hidden = false;
  }
  function askSubmit() {
    if (submitted) return;
    showModal('交卷确认', '确认交卷？交卷后不能再修改答案。', [
      ['取消', hideModal, 'modal-btn cancel'],
      ['确定', function () { hideModal(); finish(false); }, 'modal-btn primary']
    ]);
  }
  function finish(force) {
    if (submitted) return;
    submitted = true;
    let correct = 0;
    list.forEach(function (q, i) {
      const want = (q.answer || []).map(String).sort().join('');
      if (answers[i].slice().sort().join('') === want) correct++;
    });
    const score = Math.round(correct / list.length * 100);
    const used = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    const text = (force ? '时间到，已自动交卷。' : '') + '答对 ' + correct + ' / ' + list.length + ' 题，得分 ' + score + ' 分。做题用时 ' + Math.floor(used / 60) + ' 分 ' + (used % 60) + ' 秒。';
    showModal('交卷完成', text, [
      ['重新演示', function () { location.reload(); }, 'modal-btn primary'],
      ['返回首页', function () { location.href = 'index.html'; }, 'modal-btn']
    ]);
  }
  prevBtn.addEventListener('click', function () { if (submitted || current === 0) return; current--; renderQuestion(); refreshSheet(); });
  nextBtn.addEventListener('click', function () { if (submitted || current === list.length - 1) return; current++; renderQuestion(); refreshSheet(); });
  $('submitBtn').addEventListener('click', askSubmit);
  modeLabel.textContent = isUnseen ? '新题挑战 · 10 题（非题库）' : (isFull ? '全真模拟 · 84 题' : '快速演示 · 12 题');
  buildSheet(); renderQuestion(); updateTimer(); setInterval(updateTimer, 1000);
})();
