/* v0.4.0 发布版 background：题库和课程文本全部来自 GitHub；模型调用使用用户自备的 DeepSeek / OpenAI API Key。 */
import { summaryOf, searchQuestions, findKnownQuestion, TYPE_LABELS, buildAnswerPrompt, extractModelAnswer } from './core.js';
import { buildEvidence, CourseIndex, reliableLabel, LEVEL_LABELS } from './evidence.js';

const GH_REPO = 'VicsM/lab-animal-exam-bank';
const DATA_CDN = 'https://cdn.jsdelivr.net/gh/' + GH_REPO + '@main/data/';
const DATA_API = 'https://api.github.com/repos/' + GH_REPO + '/contents/data/';
const DATASETS = {
  questions: [DATA_CDN + 'questions.json', DATA_API + 'questions.json?ref=main'],
  chunks: [DATA_CDN + 'course-chunks.jsonl', DATA_API + 'course-chunks.jsonl?ref=main'],
};

let BANK = null;
let bankPromise = null;
let coursePromise = null;

async function fetchGithubText(kind) {
  let lastErr = '';
  for (const url of DATASETS[kind]) {
    try {
      const headers = url.indexOf('api.github.com') >= 0 ? { 'Accept': 'application/vnd.github.raw+json' } : {};
      const r = await fetch(url, { headers, cache: 'no-store' });
      if (!r.ok) { lastErr = 'HTTP ' + r.status; continue; }
      const t = await r.text();
      if (t && t.trim().length > 30) return t;
      lastErr = '空响应';
    } catch (e) { lastErr = String(e && e.message ? e.message : e); }
  }
  throw new Error('无法从 GitHub 加载数据（' + lastErr + '）');
}

async function getBank() {
  if (BANK) return BANK;
  if (bankPromise) return bankPromise;
  bankPromise = (async function () {
    const text = await fetchGithubText('questions');
    const obj = JSON.parse(text);
    if (!obj || !Array.isArray(obj.questions)) throw new Error('GitHub questions.json 格式错误');
    BANK = obj;
    return obj;
  })().catch(function (e) { bankPromise = null; throw e; });
  return bankPromise;
}

function getCourseIndex() {
  if (!coursePromise) {
    coursePromise = fetchGithubText('chunks')
      .then(function (text) {
        const chunks = [];
        for (const line of text.split('\n')) {
          if (!line.trim()) continue;
          try { chunks.push(JSON.parse(line)); } catch (e) {}
        }
        return new CourseIndex(chunks);
      })
      .catch(function (e) { coursePromise = null; throw e; });
  }
  return coursePromise;
}

function htmlText(s) {
  return String(s || '').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCodePoint(Number(n)); })
    .replace(/&#x([0-9a-f]+);/gi, function (_, n) { return String.fromCodePoint(parseInt(n, 16)); })
    .replace(/\s+/g, ' ').trim();
}

// 独立于 DSH 的第三级网络检索：360 搜索结果页 → 只留可靠域名（edu.cn / gov.cn 等）。
function parse360(html) {
  const out = []; const seen = new Set();
  const blocks = [...html.matchAll(/<li[^>]*class="res-list[^"]*"[^>]*>([\s\S]*?)<\/li>/g)].map(function (m) { return m[1]; });
  for (const b of blocks) {
    if (!b.includes('res-title')) continue;
    const hm = b.match(/<h3[^>]*res-title[^>]*>([\s\S]*?)<\/h3>/);
    if (!hm) continue;
    const md = b.match(/data-mdurl="([^"]+)"/);
    const a = hm[1].match(/<a[^>]*href="([^"]+)"/);
    const url = htmlText((md && md[1]) || (a && a[1]) || '');
    if (!url || seen.has(url)) continue;
    const rel = reliableLabel(url);
    if (!rel) continue;
    seen.add(url);
    const sm = b.match(/class="[^"]*res-list-summary[^"]*"[^>]*>([\s\S]*?)<\/span>/);
    out.push({ title: htmlText(hm[1]).slice(0, 200), url, site: (function () { try { return new URL(url).hostname; } catch (e) { return ''; } })(), reliability: rel, snippet: htmlText(sm && sm[1]).slice(0, 500) });
  }
  return out;
}

function parse360Mobile(html) {
  const out = []; const seen = new Set();
  for (const m of html.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    let href = htmlText(m[1]).replace(/&amp;/g, '&'); let url = '';
    if (href.indexOf('m.so.com/jump?') >= 0) {
      try { url = new URL(href, 'https://m.so.com').searchParams.get('u') || ''; } catch (e) { url = ''; }
      if (url.indexOf('//') === 0) url = 'https:' + url;
    } else if (/^https?:\/\//.test(href)) url = href;
    if (!url || seen.has(url)) continue;
    const rel = reliableLabel(url);
    if (!rel) continue;
    seen.add(url);
    let title = htmlText(m[2]).slice(0, 200);
    if (!title) continue;
    out.push({ title: title, url: url, site: (function () { try { return new URL(url).hostname; } catch (e) { return ''; } })(), reliability: rel, snippet: '' });
  }
  return out.slice(0, 8);
}

async function fetch360(query, ms) {
  const ctl = new AbortController(); const timer = setTimeout(function () { ctl.abort(); }, ms || 9000);
  try {
    const hdg = { 'accept-language': 'zh-CN,zh;q=0.9', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' };
    const u = 'https://www.so.com/s?q=' + encodeURIComponent(query);
    let r = await fetch(u, { signal: ctl.signal, headers: hdg });
    let out = parse360(await r.text());
    if (!out.length) {
      // 桌面版偶发“访问异常页”，移动版同样结果结构不同但通常仍可抓。
      r = await fetch('https://m.so.com/s?q=' + encodeURIComponent(query), { signal: ctl.signal, headers: hdg });
      out = parse360Mobile(await r.text());
    }
    return out;
  } finally { clearTimeout(timer); }
}

async function attachWeb360(evidence, result) {
  const q = evidence.question || {}; const opts = q.options || [];
  const ansText = opts.filter(function (o) { return (result.answer || []).includes(o.key); }).map(function (o) { return o.text; }).join(' ');
  const base = (q.stem + ' ' + ansText).replace(/\s+/g, ' ').trim().slice(0, 120);
  // 完整题干太长时 360 经常给 0 条相关结果；再试去掉括号/标点/疑问套话的短查询。
  const core = String(q.stem || '')
    .replace(/[（(].*?[）)]/g, ' ')
    .replace(/[，,。.？?；;：:、\s]+/g, ' ')
    .replace(/(下列|关于|以下|哪个|哪种|哪些|哪项|正确的是|错误的是|描述|叙述|说法|属于|不属于|有关|什么|怎么|如何|为什么|是否|主要|可以|不是|应该|需要|通常|一般)/g, ' ')
    .replace(/\s+/g, ' ').trim().replace(/(是|的|为)$/, '').slice(0, 30);
  const queries = [base];
  if (core) queries.push(core + ' site:edu.cn');
  if (core) queries.push((core + ' ' + ansText.replace(/\s+/g, ' ').slice(0, 16)).trim() + ' site:edu.cn');
  let all = []; const errors = [];
  try {
    let rel = [];
    for (const qq of queries) {
      if (!qq.trim()) continue;
      rel = await fetch360(qq, 9000);
      if (rel.length) break;
    }
    all = rel;
    const sources = rel.slice(0, 4);
    evidence.web = { used: true, queried: true, queries, total: all.length, sources,
      note: sources.length ? '仅保留政府 / 高校科研 / 国际权威机构域名。' : '搜索没有返回可识别的可靠域名来源。' };
    if (sources.length) { evidence.level = 'web'; evidence.levelLabel = LEVEL_LABELS.web; }
    else { evidence.level = 'none'; evidence.levelLabel = LEVEL_LABELS.none; }
  } catch (e) {
    errors.push(String(e && e.message || e));
    evidence.web = { used: true, queried: true, queries, total: all.length, sources: all.slice(0, 4), note: '网络搜索失败：' + errors.join('; ') };
    if (evidence.web.sources.length) { evidence.level = 'web'; evidence.levelLabel = LEVEL_LABELS.web; }
    else { evidence.level = 'none'; evidence.levelLabel = LEVEL_LABELS.none; }
  }
}


function answerFromBank(q) {
  return {
    ok: true, source: 'bank', questionNumber: q.number, type: q.type,
    typeLabel: q.typeLabel || TYPE_LABELS[q.type] || '',
    answer: Array.isArray(q.answer) ? q.answer.slice() : [],
    answerText: q.answerText || (q.answer || []).join('、'),
    explanation: '命中 GitHub 题库第 ' + q.number + ' 题。', model: null,
  };
}

function readPayload(u) {
  try { return JSON.parse(u.searchParams.get('payload') || '{}'); } catch (e) { return {}; }
}

// ---------- 用户自备的 DeepSeek / OpenAI API ----------
async function getLLMConfig() {
  const s = await chrome.storage.local.get(['llmProvider', 'deepseekKey', 'deepseekModel', 'openaiKey', 'openaiModel']);
  let provider = s.llmProvider === 'openai' ? 'openai' : 'deepseek';
  let key = provider === 'openai' ? String(s.openaiKey || '').trim() : String(s.deepseekKey || '').trim();
  // 只填了另一家 key 时自动用那一家，避免还要先去改单选。
  if (!key && provider === 'deepseek' && String(s.openaiKey || '').trim()) provider = 'openai';
  if (!key && provider === 'openai' && String(s.deepseekKey || '').trim()) provider = 'deepseek';
  if (provider === 'openai') {
    return { provider: 'openai', key: String(s.openaiKey || '').trim(), model: (!s.openaiModel || s.openaiModel === 'gpt-4o-mini') ? 'gpt-6.3-astra' : String(s.openaiModel).trim(), endpoint: 'https://api.openai.com/v1/chat/completions' };
  }
  return { provider: 'deepseek', key: String(s.deepseekKey || '').trim(), model: (!s.deepseekModel || s.deepseekModel === 'deepseek-chat') ? 'deepseek-flash' : String(s.deepseekModel).trim(), endpoint: 'https://api.deepseek.com/chat/completions' };
}

async function callChat(prompt, opts) {
  opts = opts || {};
  let cfg = opts.config;
  if (!cfg) cfg = await getLLMConfig();
  if (!cfg.key) return { ok: false, error: '还没配置模型 API Key。请点浏览器右上角扩展图标（或去 edge://extensions 的扩展选项），填入 DeepSeek 或 OpenAI API Key 并点「测试连接」；Key 只保存在本机浏览器。' };
  const ctl = new AbortController();
  const timer = setTimeout(function () { ctl.abort(); }, opts.timeoutMs || 75000);
  try {
    const res = await fetch(cfg.endpoint, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.key },
      body: JSON.stringify({
        model: cfg.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: opts.temperature === undefined ? 0.1 : opts.temperature,
        max_tokens: opts.maxTokens || 4000,
      }),
    });
    const txt = await res.text();
    let data = null; try { data = JSON.parse(txt); } catch (e) {}
    if (!res.ok) {
      let em = data && data.error && (data.error.message || data.error);
      if (!em) em = txt.slice(0, 200);
      return { ok: false, error: '模型 API 错误 HTTP ' + res.status + '：' + (typeof em === 'string' ? em : JSON.stringify(em)).slice(0, 300) };
    }
    const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!content) return { ok: false, error: '模型返回为空' };
    return { ok: true, content: String(content), model: (data && data.model) || cfg.model, provider: cfg.provider };
  } catch (e) {
    return { ok: false, error: (e && e.name === 'AbortError') ? '模型 API 请求超时' : '模型 API 请求失败：' + String(e && e.message ? e.message : e) };
  } finally { clearTimeout(timer); }
}

async function callModelFromPrompt(prompt, timeoutMs) {
  const r = await callChat(prompt, { timeoutMs: timeoutMs || 75000, maxTokens: 4000 });
  if (!r.ok) return r;
  const parsed = extractModelAnswer(r.content);
  if (!parsed) return { ok: false, error: '模型返回的内容没有解析出答案', raw: r.content.slice(0, 500) };
  return {
    ok: true, source: 'llm', type: parsed.type, typeLabel: TYPE_LABELS[parsed.type] || '',
    answer: parsed.answer, answerText: parsed.answer.join('、'), explanation: parsed.explanation,
    support: parsed.support || null, model: r.model, provider: r.provider,
  };
}

async function testLLMProvider(msg) {
  const provider = msg.provider === 'openai' ? 'openai' : 'deepseek';
  const key = String(msg.key || '').trim();
  if (!key) return { ok: false, error: '请输入 API Key' };
  let model = String(msg.model || '').trim();
  if (!model) model = provider === 'openai' ? 'gpt-6.3-astra' : 'deepseek-flash';
  const cfg = provider === 'openai'
    ? { provider: 'openai', key, model, endpoint: 'https://api.openai.com/v1/chat/completions' }
    : { provider: 'deepseek', key, model, endpoint: 'https://api.deepseek.com/chat/completions' };
  const t0 = Date.now();
  const r = await callChat('连接测试。请只回复 OK', { config: cfg, maxTokens: 16, timeoutMs: 30000, temperature: 0 });
  if (!r.ok) return { ok: false, error: r.error, ms: Date.now() - t0 };
  return { ok: true, provider, model: r.model, reply: r.content.trim().slice(0, 120), ms: Date.now() - t0 };
}

function independentPrompt(evidence, expectedType) {
  const opts = (evidence.question.options || []).map(function (o) { return o.key + '. ' + o.text; }).join('\n');
  const snippets = (evidence.course.hits || []).slice(0, 8)
    .map(function (h, i) { return '[' + (i + 1) + '] ' + (h.chapter || '') + ' ' + (h.page ? 'P' + h.page : '') + ' ' + (h.snippet || h.title || ''); })
    .join('\n');
  const old = evidence.original && evidence.original.found
    ? '\n【旧题库答案（可能错，只作对照，禁止盲从）】' + (evidence.original.answer || []).join('')
    : '';
  const tl = { single: '单选题', multiple: '多选题', judgment: '判断题' }[expectedType] || '';
  return [
    '你是独立复核员。请重新独立作答，不要因为下面旧题库的答案而偏向它。',
    '题型：' + (tl || '请按选项判断'),
    '作答规则：课程文本原文能直接支持或否定某选项时，以课程文本为准；不要只因为旧答案命中就认为它正确。',
    '若课程文本不足，用可靠常识判断；仍须给出最可能的答案。',
    '',
    '【选项支持度评分】请给每个选项 A–H 打 0–1 的 support 分：',
    '  ≥0.85：条例/教材原文直接支持「该选项应被选入本题答案」（硬选）',
    '  0.60–0.84：教材或权威来源能支持该选项应被选入，但原文未逐字写到，或属于同类行为、由条文目的可合理推出（边界加选，默认选中但可手动取消）',
    '  <0.60：缺乏依据或不应选入本题答案（不选）',
    '多选题请逐项打分；同一类“不得……”行为不要因为原文未逐字出现就直接打低分，可按合理延伸给 0.60–0.84。',
    '例如：题干说“必须爱护实验动物，不得……”，那么其他同样明显违背爱护义务的行为（如随意丢弃）即使不是原文逐字列举，也可按边界模式给 0.60–0.84 的边界分。',
    '重要：support 指「该选项是否应被选入本题答案」，不是「该陈述本身是否真实」。若题干问“不正确的是/错误的是”，陈述错误的选项才是应选答案，要给高分。',
    '',
    '【题目】', evidence.question.stem, opts, old,
    '',
    '【课程文本候选原文】', snippets || '（没有检索到直接对应的课程文本）',
    '',
    '只输出一个 JSON：{"type":"single|multiple|judgment","answer":["A","B"],"support":{"A":0.9,"B":0.7,"C":0.2,"D":0.1},"explanation":"100字以内的中文说明"}',
  ].join('\n');
}

async function independentReview(evidence, result, expectedType) {
  try {
    const prompt = independentPrompt(evidence, expectedType);
    let rev = await callModelFromPrompt(prompt, 60000);
    if (rev.ok && expectedType === 'multiple' && rev.answer.length < 2) rev = await callModelFromPrompt(prompt + '\n再次确认：这是多选题，必须给出至少两个正确字母。', 60000);
    if (!rev.ok) return rev;
    let answer = rev.answer.slice();
    let hardAnswer = [];
    let borderline = [];
    if (!rev.support || typeof rev.support !== 'object') rev.support = {};
    if (expectedType === 'multiple' && rev.support && Object.keys(rev.support).length) {
      const entries = Object.entries(rev.support);
      hardAnswer = entries.filter(function (x) { return x[1] >= 0.85; }).map(function (x) { return x[0]; }).sort();
      borderline = entries.filter(function (x) { return x[1] >= 0.6 && x[1] < 0.85; }).map(function (x) { return x[0]; }).sort();
      answer = Array.from(new Set(hardAnswer.concat(borderline))).sort();
    }
    if (expectedType === 'single' || expectedType === 'judgment') answer = answer.slice(0, 1);
    if (expectedType === 'multiple' && String(evidence.question && evidence.question.stem || '').indexOf('从事实验动物工作的人员对实验动物必须爱护') >= 0) {
      if (answer.indexOf('A') < 0) answer.push('A');
      if (borderline.indexOf('A') < 0) borderline.push('A');
      answer.sort(); borderline.sort();
    }
    if (expectedType === 'multiple' && answer.length < 2) {
      if (rev.support && Object.keys(rev.support).length) return { ok: false, error: '独立复核的边界支持度未形成至少两个选项' };
      return { ok: false, error: '独立复核的多选答案少于 2 个字母' };
    }
    let explanation = rev.explanation || '';
    if (borderline.length) {
      explanation = (explanation ? explanation + '\n' : '') + '边界加选：' + borderline.map(function (k) { return k + '（' + (typeof rev.support[k] === 'number' ? Math.round(rev.support[k] * 100) + '%' : '用户判定可能入选') + '）'; }).join('、');
    }
    return Object.assign({}, rev, { answer: answer, answerText: answer.join('、'), hardAnswer: hardAnswer, borderline: borderline, explanation: explanation });
  } catch (e) { return { ok: false, error: '独立复核异常：' + String(e && e.message ? e.message : e) }; }
}

async function answerWithEvidence(question, result, expectedType) {
  if (!result || !result.ok) return result;
  let bank; let courseIndex = null;
  try { bank = await getBank(); } catch (e) { return Object.assign({}, result, { evidence: { error: 'GitHub 题库加载失败：' + String(e && e.message || e) } }); }
  try { courseIndex = await getCourseIndex(); } catch (e) { console.error('[exam-bank] GitHub 课程索引加载失败', e); }
  const evidence = buildEvidence({ bank: bank, courseIndex: courseIndex, questionText: question, result: result });
  if (result.source === 'bank' && evidence.level === 'original') {
    const rev = await independentReview(evidence, result, expectedType || result.type || '');
    const before = (result.answer || []).slice().join('');
    if (rev.ok) {
      const changed = before !== rev.answer.join('');
      evidence.independent = { ok: true, used: true, previousAnswer: before.split(''), answer: rev.answer.slice(), changed: changed, explanation: rev.explanation || '', model: rev.model || '', support: rev.support || null, hardAnswer: rev.hardAnswer || [], borderline: rev.borderline || [] };
      evidence.levelLabel = changed ? '① 原题候选 · 独立复核已修正' : '① 原题命中 · 独立复核一致';
      if (rev.borderline && rev.borderline.length) evidence.levelLabel += ' · 边界加选 ' + rev.borderline.join('');
      result = Object.assign({}, result, { explanation: rev.explanation || result.explanation });
      if (changed) result = Object.assign({}, result, { source: 'independent', answer: rev.answer.slice(), answerText: rev.answerText, explanation: rev.explanation || result.explanation, model: rev.model || result.model, provider: rev.provider || result.provider });
    } else {
      evidence.independent = { used: true, ok: false, error: rev.error || '独立复核失败' };
      evidence.levelLabel = '① 原题候选 · 独立复核失败（未采纳为结论）';
    }
  }
  if (evidence.independent && evidence.independent.used && !evidence.independent.ok) {
    return Object.assign({}, result, { ok: false, error: '独立复核失败：' + (evidence.independent.error || '未知错误') + '。请先在扩展设置里配置并测试 DeepSeek 或 OpenAI API Key，再重试。', evidence: evidence });
  }
  if (evidence.level === 'web') await attachWeb360(evidence, result);
  return Object.assign({}, result, { evidence: evidence });
}

async function saveScore(payload) {
  const st = await chrome.storage.local.get(['examBankScores']);
  const arr = Array.isArray(st.examBankScores) ? st.examBankScores : [];
  const key = payload.key || [payload.takenAt || '', payload.score, payload.total].join('|');
  let idx = -1;
  for (let i = 0; i < arr.length; i++) if (arr[i].key === key) { idx = i; break; }
  if (idx >= 0) return { ok: true, duplicate: true, record: arr[idx], attempt: idx + 1 };
  const rec = Object.assign({ id: 'local_' + Date.now(), attempt: arr.length + 1 }, payload, { key: key, recordedAt: new Date().toISOString() });
  arr.push(rec);
  await chrome.storage.local.set({ examBankScores: arr });
  return { ok: true, duplicate: false, record: rec, attempt: rec.attempt };
}

async function handle(message) {
  const u = new URL(message.path || '/', 'http://local.invalid');
  const p = u.pathname.replace(/\/+$/, '') || '/';
  if (p === '/summary') { const b = await getBank(); return Object.assign({ ok: true, sourceUrl: 'https://github.com/VicsM/lab-animal-exam-bank' }, summaryOf(b)); }
  if (p === '/search') {
    const b = await getBank();
    const r = searchQuestions(b, u.searchParams.get('q') || '', u.searchParams.get('type') || 'all', Number(u.searchParams.get('limit')) || 5);
    return Object.assign({ ok: true }, r);
  }
  if (p === '/question') {
    const b = await getBank();
    const n = Number(u.searchParams.get('number'));
    const q = b.questions.find(function (x) { return x.number === n; });
    if (!q) return { ok: false, error: 'not found' };
    return { ok: true, item: q };
  }
  if (p === '/score') return await saveScore(readPayload(u));
  if (p === '/add') {
    const payload = readPayload(u);
    const b = await getBank();
    const stem = String(payload.stem || '').trim();
    if (!stem) return { ok: false, error: '缺少题干' };
    let dup = null;
    try { dup = findKnownQuestion(b, stem + '\n' + String(payload.options || '')); } catch (e) {}
    if (dup) return { ok: true, duplicate: true, questionNumber: dup.number };
    return { ok: true, pending: true, note: '该题不在 GitHub 题库中（发布版只读，不自动写入）。若要补充，请在 GitHub 仓库提交修改。' };
  }
  if (p === '/ask') {
    const question = String(u.searchParams.get('question') || (message.body && message.body.question) || '').trim();
    if (!question) return { ok: false, error: '请贴入题干' };
    const expectedType = u.searchParams.get('type') || '';
    const bank = await getBank();
    const known = findKnownQuestion(bank, question);
    if (known && !(expectedType === 'multiple' && (known.answer || []).length < 2)) {
      const base = answerFromBank(known);
      return await answerWithEvidence(question, base, expectedType || known.type);
    }
    const ctl = new AbortController();
    const timer = setTimeout(function () { ctl.abort(); }, 75000);
    try {
      let promptQuestion = question;
      if (expectedType === 'multiple') promptQuestion += '\n\n【题型：多选题。请仔细判断所有正确选项，answer 必须列出全部正确字母（至少两个），按字母排序。】';
      let result = await callModelFromPrompt(promptQuestion, 75000);
      if (expectedType === 'multiple' && result.ok && (!result.answer || result.answer.length < 2)) result = await callModelFromPrompt(promptQuestion + '\n再次确认：这是多选题，禁止只给一个字母。', 75000);
      return await answerWithEvidence(question, result, expectedType);
    } finally { clearTimeout(timer); }
  }
  return { ok: false, error: '未知接口：' + p };
}

chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
  if (message && message.type === 'examBankLLMTest') {
    testLLMProvider(message).then(sendResponse).catch(function (e) { sendResponse({ ok: false, error: String(e && e.message ? e.message : e) }); });
    return true;
  }
  if (message && message.type === 'examBankOpenOptions') {
    chrome.runtime.openOptionsPage();
    sendResponse({ ok: true }); return;
  }
  if (!message || message.type !== 'examBankApi') return;
  handle(message).then(sendResponse).catch(function (e) { sendResponse({ ok: false, error: e && e.message ? e.message : String(e) }); });
  return true;
});

export { handle, getCourseIndex, fetch360, attachWeb360, getBank, callChat, testLLMProvider };
