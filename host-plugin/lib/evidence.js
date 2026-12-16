import { readFileSync } from 'node:fs';
import { normalizeText, findKnownQuestion, TYPE_LABELS } from './core.js';

const STOP_PHRASES = ['下列', '关于', '以下', '哪个', '哪种', '哪些', '哪项', '正确的是', '错误的是', '题目', '选项', '描述', '叙述', '说法', '属于', '不属于', '有关', '什么', '怎么', '如何', '为什么', '是否', '主要', '可以', '不是', '应该', '需要', '通常', '一般'];
const STOP = new Set(STOP_PHRASES);

function simplify(text) {
  let s = normalizeText(text);
  for (const w of STOP_PHRASES) s = s.split(w).join('');
  return s;
}

function bigramArr(value) {
  const s = simplify(value);
  const out = [];
  const re = /[a-z0-9]+|[\u4e00-\u9fff]+/g;
  let m;
  while ((m = re.exec(s))) {
    const t = m[0];
    if (/^[a-z0-9]+$/.test(t)) { out.push(t); continue; }
    if (t.length === 1) { out.push(t); continue; }
    for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2));
  }
  return out;
}

function bigramSet(value) { return new Set(bigramArr(value)); }

export function parseQuestionInput(text) {
  const raw = String(text || '').replace(/\r/g, '').trim();
  const lines = raw.split('\n').map((s) => s.trim()).filter(Boolean);
  const options = [];
  const stemLines = [];
  for (const line of lines) {
    if (/^[\uFFFC\uFFFD]+$/.test(line)) continue;
    const om = line.match(/^([A-H])\s*[.．、:：)）]\s*(.*)$/);
    if (om) { options.push({ key: om[1], text: om[2].trim() }); continue; }
    if (options.length) {
      const last = options[options.length - 1];
      if (last.text) last.text += ' ' + line; else last.text = line;
      continue;
    }
    stemLines.push(line);
  }
  let stem = stemLines.join(' ').replace(/\s+/g, ' ').trim();
  stem = stem.replace(/^(?:第\s*)?\d{1,3}\s*(?:题|[.．、:：)）])\s*/, '').trim();
  return { stem, options };
}

export function similarity(a, b) {
  const A = bigramSet(a); const B = bigramSet(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return (2 * inter) / (A.size + B.size);
}

export function findSimilarQuestions(bank, stem, limit = 3) {
  const target = simplify(stem);
  if (!target) return [];
  const rows = [];
  for (const q of bank.questions || []) {
    if (!q || !q.stem) continue;
    if (normalizeText(q.stem) === normalizeText(stem)) continue;
    const score = similarity(q.stem, stem);
    if (score > 0) rows.push([score, q]);
  }
  rows.sort((a, b) => b[0] - a[0]);
  return rows.slice(0, limit).map(([score, q]) => ({
    questionNumber: q.number, type: q.type, typeLabel: q.typeLabel || TYPE_LABELS[q.type] || '',
    stem: q.stem, answer: Array.isArray(q.answer) ? q.answer.slice() : [], answerText: q.answerText || '',
    similarity: Math.round(score * 100) / 100,
  }));
}

function bm25tokens(value) { return bigramArr(value); }

export class CourseIndex {
  constructor(chunks) {
    this.chunks = (chunks || []).filter((c) => c && c.text && c.retrieval !== false && c.block_type !== 'noise' && c.block_type !== 'excluded');
    this.N = this.chunks.length;
    this.postings = new Map();
    this.df = new Map();
    this.dl = new Int32Array(this.N);
    let total = 0;
    for (let i = 0; i < this.N; i++) {
      const c = this.chunks[i];
      const tf = new Map();
      const add = (txt, w) => { for (const t of bm25tokens(txt)) tf.set(t, (tf.get(t) || 0) + w); };
      add(c.title || '', 3);
      add([].concat(c.keywords || []).join(' '), 3);
      add([].concat(c.aliases || []).join(' '), 3);
      add(c.text || '', 1);
      let len = 0;
      for (const [term, f] of tf) {
        len += f;
        let p = this.postings.get(term);
        if (!p) { p = []; this.postings.set(term, p); }
        p.push(i, f);
        this.df.set(term, (this.df.get(term) || 0) + 1);
      }
      this.dl[i] = len; total += len;
    }
    this.avgdl = total / Math.max(1, this.N);
  }

  static fromFile(file) {
    const text = readFileSync(file, 'utf8');
    const chunks = [];
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      try { chunks.push(JSON.parse(line)); } catch (e) { /* skip broken line */ }
    }
    return new CourseIndex(chunks);
  }

  search(queryText, limit = 3) {
    const q = [...new Set(bm25tokens(queryText).filter((t) => !STOP.has(t)))];
    if (!q.length) return [];
    const scores = new Map();
    const k1 = 2.5, b = 0.75;
    for (const term of q) {
      const p = this.postings.get(term);
      if (!p) continue;
      const df = this.df.get(term) || 0;
      const idf = Math.log(1 + (this.N - df + 0.5) / (df + 0.5));
      for (let j = 0; j < p.length; j += 2) {
        const idx = p[j], tf = p[j + 1];
        const add = idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * this.dl[idx] / this.avgdl));
        scores.set(idx, (scores.get(idx) || 0) + add);
      }
    }
    const top = [...scores.entries()].sort((a, b2) => b2[1] - a[1]).slice(0, limit);
    const qterms = q.slice().sort((a, b2) => b2.length - a.length).slice(0, 25);
    return top.map(([i, score]) => {
      const c = this.chunks[i];
      const txt = String(c.text || '');
      let pos = 0;
      for (const t of qterms) { const k = txt.indexOf(t); if (k >= 0) { pos = k; break; } }
      const start = Math.max(0, pos - 80);
      const snippet = (start > 0 ? '…' : '') + txt.slice(start, start + 360) + (txt.length > start + 360 ? '…' : '');
      return {
        id: c.id, chapter: c.chapter || '', page: c.page, title: c.title || '',
        section: c.section || '', keywords: c.keywords || [],
        snippet, text: txt, confidence: c.confidence || '', blockType: c.block_type || '',
        score: Math.round(score * 10) / 10,
      };
    });
  }

  /** 同一 section 的全部条目：很多知识点是用多行/多条并列呈现的。 */
  siblingsOf(hit, limit = 12) {
    if (!hit || !hit.section) return [];
    const out = [];
    for (const c of this.chunks) {
      if (String(c.chapter || '') !== String(hit.chapter || '')) continue;
      if (String(c.section || '') !== String(hit.section || '')) continue;
      const txt = String(c.text || '');
      out.push({
        id: c.id, chapter: c.chapter || '', page: c.page, title: c.title || '',
        section: c.section || '', keywords: c.keywords || [],
        snippet: txt.replace(/\s+/g, ' ').slice(0, 500), text: txt,
        confidence: c.confidence || '', blockType: c.block_type || '', score: hit.score || 0,
      });
      if (out.length >= limit) break;
    }
    return out;
  }
}

// 中文分词后逐词核验答案选项能否被段落覆盖。只做字面包含会漏掉同义改写：
// 免于饥渴≈不受饥渴、免于不适≈生活舒适、表现自然行为≈表达天性。
const SEM_STOP = new Set(['的', '之', '和', '与', '及', '或', '等', '其', '为', '是', '在', '有', '对', '中', '上', '下', '也', '都', '就', '而', '但', '并', '很', '较', '更', '最', '被', '把', '将', '从', '到', '由', '以', '着', '了', '吗', '呢', '哪些', '下列', '关于', '以下', '哪个', '哪种', '哪项', '题目', '选项', '描述', '叙述', '说法', '属于', '有关', '什么', '怎么', '如何', '为什么', '是否', '主要', '可以', '不是', '应该', '需要', '通常', '一般', '内容', '包括', '正确', '错误']);
const SEM_GROUPS = [
  ['不受', '免于', '避免', '防止', '杜绝'],
  ['疼痛', '痛苦'],
  ['伤害', '受伤', '伤病', '损伤'],
  ['表达', '表现', '体现'],
  ['天性', '自然行为', '正常行为', '本能', '本性'],
  ['舒适', '不适', '舒服', '适宜'],
  ['生活', '生存'],
  ['疾病', '患病'],
  ['恐惧', '害怕', '畏惧'],
  ['焦虑', '忧虑'],
].map((g) => new Set(g));

let _semSegmenter = null;
function semTokens(value) {
  try {
    if (!_semSegmenter && typeof Intl !== 'undefined' && Intl.Segmenter) {
      _semSegmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' });
    }
    if (_semSegmenter) {
      return [..._semSegmenter.segment(String(value || ''))]
        .filter((s) => s.isWordLike).map((s) => normalizeText(s.segment))
        .filter((s) => s.length >= 2 && !SEM_STOP.has(s));
    }
  } catch (e) { /* fall through to bigram coverage */ }
  return [];
}

function coveredBg(opt, body) {
  const n = normalizeText(opt);
  if (!n) return false;
  const nb = normalizeText(body);
  if (n.length <= 2) return nb.includes(n);
  if (nb.includes(n)) return true;
  const toks = semTokens(opt);
  if (toks.length) {
    let hit = 0;
    for (const t of toks) {
      if (nb.includes(t)) { hit++; continue; }
      let ok = false;
      for (const g of SEM_GROUPS) {
        if (!g.has(t)) continue;
        for (const alt of g) { if (alt.length >= 2 && nb.includes(alt)) { ok = true; break; } }
        if (ok) break;
      }
      if (ok) hit++;
    }
    if (hit / toks.length >= 0.6) return true;
  }
  // 不再 slice(0, 1200)：同一个块可能有很多行并列内容，必须整块核验。
  const A = bigramSet(opt); const B = bigramSet(String(body));
  if (!A.size) return false;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / A.size >= 0.7;
}

function sameAnswer(a, b) {
  const x = [...new Set((a || []).map((v) => String(v).toUpperCase().trim()).filter(Boolean))].sort().join('');
  const y = [...new Set((b || []).map((v) => String(v).toUpperCase().trim()).filter(Boolean))].sort().join('');
  return !!x && x === y;
}

export const LEVEL_LABELS = {
  original: '① 原题命中',
  similar: '① 相似题（同一答案）可参考',
  course: '② 课程文本支持',
  web: '③ 权威网络信源',
  none: '未找到可落定的可靠依据',
};

/**
 * 生成静态三级依据；若 level==='web' 表示前两级都未落定，需要调用 web 搜索。
 */
export function buildEvidence({ bank, courseIndex, questionText, result }) {
  const parsed = parseQuestionInput(questionText);
  const orig = findKnownQuestion(bank, questionText);
  const original = orig ? {
    found: true, number: orig.number, type: orig.type,
    typeLabel: orig.typeLabel || TYPE_LABELS[orig.type] || '', stem: orig.stem,
    answer: orig.answer.slice(), answerText: orig.answerText || '',
  } : { found: false };

  let similar = [];
  let similarSettled = false;
  if (!orig) {
    similar = findSimilarQuestions(bank, parsed.stem, 3);
    similarSettled = similar.some((s) => s.similarity >= 0.62 && sameAnswer(s.answer, result.answer));
  }

  let hits = [];
  try {
    if (courseIndex) {
      hits = courseIndex.search(parsed.stem + ' ' + parsed.options.map((o) => o.text).join(' '), 3);
      // 第一条命中的 section 内可能有多条并列知识点（例如「五大自由」的5条）。
      // 不能只拿 top3 片段做判断，要把同 section 的整组内容一起核验。
      if (hits[0] && hits[0].section) {
        const sibs = courseIndex.siblingsOf(hits[0], 12);
        if (sibs.length >= 2) hits = sibs;
      }
    }
  } catch (e) { hits = []; }
  const letters = (result.answer || []).map(String);
  const answerOpts = letters.map((k) => (parsed.options.find((o) => o.key === k) || {}).text || '').filter(Boolean);
  const hitBodies = hits.map((h) => [h.title, h.section, h.text, (h.keywords || []).join(' ')].join(' '));
  const supported = answerOpts.length > 0 && answerOpts.every((txt) => hitBodies.some((b) => coveredBg(txt, b)));

  const level = orig ? 'original' : (similarSettled ? 'similar' : (supported ? 'course' : 'web'));
  return {
    question: { stem: parsed.stem, options: parsed.options },
    original,
    similar,
    course: {
      found: hits.length > 0,
      supported,
      hits: hits.map((h) => ({ id: h.id, chapter: h.chapter, page: h.page, title: h.title, section: h.section, snippet: h.snippet, confidence: h.confidence, score: h.score })),
    },
    web: { used: false, queried: false, sources: [], note: '' },
    level,
    levelLabel: LEVEL_LABELS[level] || '',
  };
}

const EXACT_RELIABLE = ['who.int', 'www.who.int', 'nih.gov', 'www.nih.gov', 'cdc.gov', 'www.cdc.gov', 'fda.gov', 'www.fda.gov', 'ema.europa.eu', 'europa.eu', 'oecd.org', 'www.oecd.org'];

export function reliableLabel(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return '';
    const h = u.hostname.toLowerCase();
    if (EXACT_RELIABLE.includes(h) || /(^|\.)who\.int$/.test(h) || /(^|\.)nih\.gov$/.test(h) || /(^|\.)cdc\.gov$/.test(h) || /(^|\.)fda\.gov$/.test(h) || /(^|\.)europa\.eu$/.test(h)) return '国际/政府机构';
    if (h.endsWith('.gov.cn') || h.endsWith('.gov')) return '政府机构';
    if (h.endsWith('.edu.cn') || h.endsWith('.edu') || h.endsWith('.ac.cn') || h.endsWith('.ac.uk')) return '高校/科研机构';
    return '';
  } catch (e) { return ''; }
}

function cleanSources(sources) {
  const out = []; const seen = new Set();
  for (const s of sources || []) {
    const url = String(s && s.url || '').trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const rel = reliableLabel(url);
    if (!rel) continue;
    let site = ''; try { site = new URL(url).hostname; } catch (e) {}
    out.push({ title: String(s.title || s.url || '').slice(0, 200), url, site, reliability: rel,
      snippet: String(s.snippet || s.summary || '').replace(/\s+/g, ' ').slice(0, 500) });
  }
  return out;
}

/** 用 DSH 的 web.search 做补足；只有可靠域名的结果计入 sources。 */
export async function attachWebEvidence(ctx, evidence, questionText, result) {
  const web = ctx.get?.('web') ?? ctx.web;
  if (!web || typeof web.search !== 'function') {
    evidence.web = { used: true, queried: false, sources: [], note: '宿主没有提供 web 搜索服务。' };
    evidence.level = 'none'; evidence.levelLabel = LEVEL_LABELS.none;
    return;
  }
  let sel = null;
  try { const dm = ctx.get?.('agentDefaultModel') ?? ctx.agentDefaultModel; sel = dm?.currentSelection?.() || null; } catch (e) {}
  const ansText = (evidence.question.options || []).filter((o) => (result.answer || []).includes(o.key)).map((o) => o.text).join(' ');
  const baseQuery = (evidence.question.stem + ' ' + ansText).replace(/\s+/g, ' ').trim().slice(0, 150);
  const queries = [baseQuery];
  const all = [];
  const errors = [];
  async function run(query, ms) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), ms || 30000);
    try {
      const rq = { query, maxResults: 6 };
      if (sel?.provider) rq.llmProvider = sel.provider;
      return await web.search(rq, ctl.signal);
    } finally { clearTimeout(timer); }
  }
  try {
    let r = await run(baseQuery, 30000);
    all.push(...(r?.sources || []));
    let rel = cleanSources(all);
    if (!rel.length) {
      const q2 = baseQuery + ' site:edu.cn OR site:gov.cn';
      queries.push(q2);
      r = await run(q2, 30000);
      all.push(...(r?.sources || []));
      rel = cleanSources(all);
    }
    const sources = rel.slice(0, 4);
    evidence.web = { used: true, queried: true, queries, total: all.length, sources,
      note: sources.length ? '仅保留政府 / 高校科研 / 国际权威机构域名。' : '搜索没有返回可识别的可靠域名来源。' };
    if (sources.length) { evidence.level = 'web'; evidence.levelLabel = LEVEL_LABELS.web; }
    else { evidence.level = 'none'; evidence.levelLabel = LEVEL_LABELS.none; }
  } catch (e) {
    evidence.web = { used: true, queried: true, queries, total: all.length, sources: cleanSources(all).slice(0, 4), note: '网络搜索失败：' + String(e?.message || e) };
    if (evidence.web.sources.length) { evidence.level = 'web'; evidence.levelLabel = LEVEL_LABELS.web; }
    else { evidence.level = 'none'; evidence.levelLabel = LEVEL_LABELS.none; }
  }
}
