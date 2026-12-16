/* 离线版 background：题库直接内置在扩展里，不再依赖本机 DSH 才能搜索。 */
import BANK from './bankmod.js';
import { summaryOf, searchQuestions, findKnownQuestion, TYPE_LABELS } from './core.js';
import { buildEvidence, CourseIndex, reliableLabel, LEVEL_LABELS } from './evidence.js';

const API_BASE = 'http://127.0.0.1:3080/plugins/exam-bank/api';
let offlineSince = 0;
let coursePromise = null;

// 课程文本随扩展一起分发；服务 worker 首次用到时才加载 5346 条块并建 BM25 索引。
function getCourseIndex() {
  if (!coursePromise) {
    coursePromise = fetch(chrome.runtime.getURL('course-chunks.jsonl'))
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (text) {
        const chunks = [];
        for (const line of text.split('\n')) {
          if (!line.trim()) continue;
          try { chunks.push(JSON.parse(line)); } catch (e) { /* skip broken line */ }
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

async function attachLocalEvidence(question, result) {
  if (!result || !result.ok) return result;
  try {
    const courseIndex = await getCourseIndex();
    const evidence = buildEvidence({ bank: BANK, courseIndex, questionText: question, result });
    if (evidence.level === 'web') await attachWeb360(evidence, result);
    return Object.assign({}, result, { evidence });
  } catch (e) {
    return Object.assign({}, result, { evidence: { error: '本地三级依据生成失败：' + String(e && e.message || e) } });
  }
}

function answerFromBank(q) {
  return {
    ok: true, source: 'bank', questionNumber: q.number, type: q.type,
    typeLabel: q.typeLabel || TYPE_LABELS[q.type] || '',
    answer: Array.isArray(q.answer) ? q.answer.slice() : [],
    answerText: q.answerText || (q.answer || []).join('、'),
    explanation: '命中离线题库第 ' + q.number + ' 题。', model: null,
  };
}

function offlineMiss() {
  return { ok: false, offerRemote: true, error: '离线题库（' + BANK.questions.length + ' 题）没有找到这道题。题库外的新题需要连接到运行中的电脑 DSH 服务（127.0.0.1:3080）才能让模型作答。' };
}

async function forwardRemote(message, timeout) {
  const ctl = new AbortController();
  const timer = setTimeout(function () { ctl.abort(); }, Math.max(1000, Math.min(timeout || 60000, 60000)));
  try {
    const init = { method: message.method || 'GET', signal: ctl.signal };
    if (message.body !== undefined) { init.headers = { 'content-type': 'application/json' }; init.body = JSON.stringify(message.body); }
    const res = await fetch(API_BASE + message.path, init);
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { data = { ok: false, error: '题库服务返回异常 (HTTP ' + res.status + ')' }; }
    if (!res.ok && data.ok !== false) data = { ok: false, error: 'HTTP ' + res.status };
    if (data && data.ok) offlineSince = 0; else offlineSince = Date.now();
    return data;
  } catch (e) {
    offlineSince = Date.now();
    const isTimeout = e && e.name === 'AbortError';
    return { ok: false, error: isTimeout ? '请求超时。离线题库没有命中这道题。' : '离线题库没有命中这道题，也连不上本机 DSH 服务。' };
  } finally { clearTimeout(timer); }
}

async function handle(message) {
  const u = new URL(message.path || '/', 'http://local.invalid');
  const p = u.pathname.replace(/\/+$/, '') || '/';
  if (p === '/summary') return Object.assign({ ok: true }, summaryOf(BANK));
  if (p === '/search') {
    const r = searchQuestions(BANK, u.searchParams.get('q') || '', u.searchParams.get('type') || 'all', Number(u.searchParams.get('limit')) || 5);
    return Object.assign({ ok: true }, r);
  }
  if (p === '/question') {
    const n = Number(u.searchParams.get('number'));
    const q = BANK.questions.find(function (x) { return x.number === n; });
    if (!q) return { ok: false, error: 'not found' };
    return { ok: true, item: q };
  }
  if (p === '/score') {
    return await forwardRemote(message, message.timeout || 30000);
  }
  if (p === '/ask') {
    const question = String(u.searchParams.get('question') || (message.body && message.body.question) || '').trim();
    if (!question) return { ok: false, error: '请贴入题干' };
    const known = findKnownQuestion(BANK, question);
    if (known) return await attachLocalEvidence(question, answerFromBank(known));
    if (offlineSince && Date.now() - offlineSince < 30000) {
      return offlineMiss();
    }
    const r = await forwardRemote(message, message.timeout);
    if (r && r.ok) return r;
    return Object.assign({}, offlineMiss(), { remoteError: r && r.error ? r.error : '' });
  }
  if (p === '/add') {
    const r = await forwardRemote(message, message.timeout || 30000);
    if (r && r.ok && r.added && r.item) {
      try {
        if (!BANK.questions.some(function (x) { return x.id === r.item.id; })) BANK.questions.push(r.item);
      } catch (e) {}
    }
    return r;
  }
  return { ok: false, error: '未知接口：' + p };
}

chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
  if (!message || message.type !== 'examBankApi') return;
  handle(message).then(sendResponse).catch(function (e) { sendResponse({ ok: false, error: e && e.message ? e.message : String(e) }); });
  return true;
});

export { handle, getCourseIndex, fetch360, attachWeb360 };
