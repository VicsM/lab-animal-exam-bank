/**
 * 考试题库 · host plugin
 *
 * - 把 data/questions.json 当作题目仓库（84 道实验动物学题）
 * - 注册 3 个 agent 工具：exam_bank_search / exam_bank_answer / exam_bank_add
 * - 为 composer 下方的 client 面板提供只读 + 「问模型」API
 *
 * LLM 使用当前会话选中的默认模型（agentDefaultModel → ctx.llm.stream），
 * 不另行配置 API key。
 */
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normalizeType, normalizeText, answerLetters, parseOptions, publicItem,
  searchQuestions, summaryOf, findKnownQuestion, buildAnswerPrompt,
  extractModelAnswer, renderItems, TYPE_LABELS,
} from './lib/core.js';
import { buildEvidence, attachWebEvidence, CourseIndex } from './lib/evidence.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const BANK_FILE = join(ROOT, 'data', 'questions.json');
const COURSE_FILE = join(ROOT, 'data', 'course-chunks.jsonl');
const API_PATH = '/plugins/exam-bank/api';

export const name = 'exam-bank';
export const inject = ['tools'];

let courseIndexCache = null;
function getCourseIndex() {
  if (!courseIndexCache) courseIndexCache = CourseIndex.fromFile(COURSE_FILE);
  return courseIndexCache;
}

function readBank() {
  const b = JSON.parse(readFileSync(BANK_FILE, 'utf8'));
  if (!b || !Array.isArray(b.questions)) throw new Error('题库文件格式不对：缺 questions 数组');
  return b;
}

function writeBank(bank) {
  const tmp = `${BANK_FILE}.${process.pid}.tmp`;
  const text = JSON.stringify(bank, null, 2);
  writeFileSync(tmp, text, 'utf8');
  renameSync(tmp, BANK_FILE);
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

function makeItem(q, extra = {}) {
  return { ...publicItem(q), ...extra };
}

/** 把 1 次「问模型」的流式文本收集起来。 */
async function callModel(ctx, question, signal) {
  let llm;
  let sel;
  try {
    llm = ctx.get?.('llm') ?? ctx.llm;
    const dm = ctx.get?.('agentDefaultModel') ?? ctx.agentDefaultModel;
    sel = dm?.currentSelection?.() || null;
  } catch (e) {
    return { ok: false, error: `读取默认模型失败：${e?.message || e}` };
  }
  if (!sel?.provider || !sel?.model) return { ok: false, error: '当前没有可用的默认模型，请先在界面里选择模型。' };
  if (!llm || typeof llm.stream !== 'function') return { ok: false, error: '宿主没有暴露 llm.stream，无法问模型。' };

  const opts = {
    provider: sel.provider,
    model: sel.model,
    messages: [{ role: 'user', content: [{ type: 'text', text: buildAnswerPrompt(question) }] }],
    maxTokens: 500,
    temperature: 0.1,
    signal,
  };
  if (sel.reasoningEffort) opts.reasoningEffort = sel.reasoningEffort;

  let text = '';
  let finished = null;
  let failure = null;
  try {
    const stream = llm.stream(opts);
    for await (const ch of stream) {
      if (!ch) continue;
      if (ch.type === 'text-delta') text += String(ch.text ?? '');
      if (ch.type === 'finish') {
        finished = ch.reason?.kind || 'unknown';
        if (ch.reason?.kind === 'error' || ch.reason?.kind === 'aborted') {
          failure = ch.reason.failure || {};
        }
      }
    }
  } catch (e) {
    return { ok: false, error: signal?.aborted ? '模型请求超时或已取消' : `模型请求失败：${e?.message || e}` };
  }
  if (failure) return { ok: false, error: `模型报错：${failure.message || failure.code || finished}` };
  if (signal?.aborted) return { ok: false, error: '模型请求超时或已取消' };

  const parsed = extractModelAnswer(text);
  if (!parsed) {
    return { ok: false, error: '模型返回的内容没有解析出答案', raw: text.slice(0, 500) };
  }
  return {
    ok: true,
    source: 'llm',
    type: parsed.type,
    typeLabel: TYPE_LABELS[parsed.type] || '',
    answer: parsed.answer,
    answerText: parsed.answer.join('、'),
    explanation: parsed.explanation,
    model: sel.model,
    provider: sel.provider,
  };
}

/** 给答案补上「原题 → 相似题 → 课程文本 → 可靠网络来源」三级依据。 */
async function answerWithEvidence(ctx, bank, question, result) {
  if (!result || !result.ok) return result;
  let courseIndex = null;
  try { courseIndex = getCourseIndex(); } catch (e) { console.error('[exam-bank] 课程索引加载失败', e); }
  const evidence = buildEvidence({ bank, courseIndex, questionText: question, result });
  if (evidence.level === 'web') await attachWebEvidence(ctx, evidence, question, result);
  return { ...result, evidence };
}

/** 先查本地题库；没有命中才用当前模型一次性作答。 */
async function answerOne(ctx, question, timeoutMs = 75000) {
  const bank = readBank();
  const known = findKnownQuestion(bank, question);
  if (known) {
    return await answerWithEvidence(ctx, bank, question, {
      ok: true,
      source: 'bank',
      questionNumber: known.number,
      type: known.type,
      typeLabel: known.typeLabel || TYPE_LABELS[known.type] || '',
      answer: known.answer.slice(),
      answerText: known.answerText || known.answer.join('、'),
      explanation: `命中本地题库第 ${known.number} 题。`,
      model: null,
    });
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const result = await callModel(ctx, question, ctrl.signal);
    return await answerWithEvidence(ctx, bank, question, result);
  } finally {
    clearTimeout(timer);
  }
}

function addNewQuestion(args) {
  const bank = readBank();
  const stem = String(args.stem ?? '').trim();
  const type = normalizeType(args.type);
  if (!stem) return { ok: false, error: '缺少题干（stem）。' };
  if (!type) return { ok: false, error: 'type 必须是 single / multiple / judgment。' };

  const dup = bank.questions.find((q) => normalizeText(q.stem) === normalizeText(stem));
  if (dup) return { ok: true, duplicate: true, questionNumber: dup.number, total: bank.questions.length, message: `题库里已有这道题（第 ${dup.number} 题），未重复添加。` };

  let options = parseOptions(args.options ?? '');
  if (!options.length && type === 'judgment') {
    options = [{ key: 'A', text: '正确' }, { key: 'B', text: '错误' }];
  }
  if (options.length < 2) return { ok: false, error: '需要至少两个选项；请把 options 写成每行一个 "A. ..."。' };
  const keys = new Set(options.map((o) => o.key));
  let letters = answerLetters(args.answer);
  if (type === 'judgment' && !letters.length) {
    const t = String(args.answer ?? '').trim();
    if (/^(正确|对|是|true|t)$/i.test(t)) letters = ['A'];
    else if (/^(错误|错|不是|否|false|f)$/i.test(t)) letters = ['B'];
  }
  letters = letters.filter((k) => keys.has(k));
  if (!letters.length) return { ok: false, error: 'answer 里没有合法的选项字母（比如 C 或 ABD）。' };
  if ((type === 'single' || type === 'judgment') && letters.length !== 1) return { ok: false, error: '单选题 / 判断题只能有一个答案字母。' };

  const number = Math.max(0, ...bank.questions.map((q) => Number(q.number) || 0)) + 1;
  const answerText = answerLetters(letters).map((k) => `${k}. ${options.find((o) => o.key === k)?.text || ''}`).join('；');
  const q = {
    id: `q${String(number).padStart(3, '0')}`,
    number,
    type,
    typeLabel: TYPE_LABELS[type],
    stem,
    options,
    answer: answerLetters(letters),
    answerText,
    ...(args.explanation ? { explanation: String(args.explanation).slice(0, 500) } : {}),
    source: args.source ? String(args.source).slice(0, 40) : 'manual',
    createdAt: new Date().toISOString(),
  };
  bank.questions.push(q);
  bank.updatedAt = new Date().toISOString();
  writeBank(bank);
  return { ok: true, added: true, questionNumber: number, total: bank.questions.length, item: publicItem(q) };
}

function answerRender(value) {
  if (!value) return '没有结果。';
  if (value.ok === false) return `未完成：${value.error || '未知错误'}`;
  const source = value.source === 'bank' ? `本地题库${value.questionNumber ? ` · 第 ${value.questionNumber} 题` : ''}` : `模型${value.model ? ` · ${value.model}` : ''}`;
  const ex = value.explanation ? `\n说明：${value.explanation}` : '';
  return `${source}\n答案：${(value.answer || []).join('、')}${value.answerText && value.answerText !== value.answer?.join('、') ? `\n${value.answerText}` : ''}${ex}`;
}

function plainDef(def) {
  // 在 defineTool 解析不到的极端情况下，ctx.tools.register 接受标准 JSON Schema。
  const properties = {};
  const required = [];
  for (const [k, v] of Object.entries(def.parameters || {})) {
    const { required: r, ...rest } = v;
    properties[k] = rest;
    if (r) required.push(k);
  }
  return { ...def, parameters: { type: 'object', properties, ...(required.length ? { required } : {}), additionalProperties: false } };
}

async function shapeTool(def, defineTool) {
  return defineTool ? defineTool(def) : plainDef(def);
}

export async function apply(ctx) {
  let defineTool = null;
  try {
    const mod = await import('@deepseek-ai/dsh-tools');
    if (typeof mod?.defineTool === 'function') defineTool = mod.defineTool;
  } catch { /* fall through to plain JSON schema */ }

  const search = {
    name: 'exam_bank_search',
    description: '在本地「实验动物学题库」中按题号或中文关键词检索已记录的题目，返回题干、选项和参考答案。',
    parameters: {
      query: { type: 'string', required: true, description: '题号（24 或 第24题）或关键词（血压、小鼠、麻醉…）' },
      type: { type: 'string', description: '可选过滤：all / single / multiple / judgment，默认 all' },
      limit: { type: 'number', description: '返回几条，默认 5，最大 20' },
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: (_args, value) => [{
        type: 'text',
        text: value?.ok === false ? `检索失败：${value.error || '未知错误'}`
          : `命中 ${value.total} 条，显示 ${value.shown} 条：\n\n${renderItems(value.items)}`,
      }],
    },
    async execute(args = {}) {
      try {
        const bank = readBank();
        const r = searchQuestions(bank, args.query ?? '', args.type ?? 'all', args.limit ?? 5);
        return { ok: true, ...r };
      } catch (e) {
        return { ok: false, error: String(e?.message || e) };
      }
    },
  };

  const answer = {
    name: 'exam_bank_answer',
    description: '回答一道题：先查本地实验动物学题库；没有命中时，用当前会话选的模型一次性作答。请把完整题干和选项一起传入。',
    parameters: {
      question: { type: 'string', required: true, description: '完整的题目文本（最好连同选项）' },
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: (_args, value) => [{ type: 'text', text: answerRender(value) }],
    },
    async execute(args = {}) {
      try {
        return await answerOne(ctx, String(args.question ?? '').trim());
      } catch (e) {
        return { ok: false, error: String(e?.message || e) };
      }
    },
  };

  const add = {
    name: 'exam_bank_add',
    description: '把一道新题和参考答案写入本地实验动物学题库（按题干去重）。题干 stem 不含题号；options 每行一个 "A. ..."；answer 是字母（如 C 或 ABD）。',
    parameters: {
      stem: { type: 'string', required: true, description: '题干正文' },
      type: { type: 'string', required: true, description: 'single / multiple / judgment' },
      answer: { type: 'string', required: true, description: '答案字母，如 C 或 ABD' },
      options: { type: 'string', description: '选项，一行一个 "A. ..."；判断题可以留空（默认 A正确 B错误）' },
      explanation: { type: 'string', description: '可选：简短说明' },
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: (_args, value) => [{
        type: 'text',
        text: value?.ok === false ? `未添加：${value.error}` : (value.duplicate ? value.message : `已添加到题库，第 ${value.questionNumber} 题（共 ${value.total} 题）。`),
      }],
    },
    async execute(args = {}) {
      try { return addNewQuestion(args); } catch (e) { return { ok: false, error: String(e?.message || e) }; }
    },
  };

  for (const def of [search, answer, add]) {
    try { ctx.tools.register(await shapeTool(def, defineTool)); }
    catch (e) { console.error('[exam-bank] 工具注册失败', def.name, e); }
  }

  // ---- 给 composer 下方的 client 面板用的小 API ----
  const handler = async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      const path = url.pathname.replace(/\/+$/, '');

      if (req.method === 'GET' && path === `${API_PATH}/summary`) {
        return sendJson(res, 200, { ok: true, ...summaryOf(readBank()) });
      }
      if (req.method === 'GET' && path === `${API_PATH}/search`) {
        const bank = readBank();
        const limit = Number(url.searchParams.get('limit')) || 5;
        const r = searchQuestions(bank, url.searchParams.get('q') || '', url.searchParams.get('type') || 'all', limit);
        return sendJson(res, 200, { ok: true, ...r });
      }
      if (req.method === 'GET' && path === `${API_PATH}/question`) {
        const bank = readBank();
        const n = Number(url.searchParams.get('number'));
        const q = bank.questions.find((x) => x.number === n);
        if (!q) return sendJson(res, 404, { ok: false, error: 'not found' });
        return sendJson(res, 200, { ok: true, item: publicItem(q) });
      }
      // 浏览器扩展在正式考试页自动把「新题 + 模型答案」收录进 data/questions.json。
      // 扩展后台跨域请求被 DSH WebServer 只放行 GET，所以 payload 走查询参数。
      if (req.method === 'GET' && path === `${API_PATH}/add`) {
        const payload = url.searchParams.get('payload') || '';
        if (!payload) return sendJson(res, 400, { ok: false, error: '缺少 payload' });
        let body;
        try { body = JSON.parse(payload); }
        catch { return sendJson(res, 400, { ok: false, error: 'payload 不是合法 JSON' }); }
        return sendJson(res, 200, addNewQuestion(body));
      }
      if (req.method === 'POST' && path === `${API_PATH}/ask`) {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 30000) { sendJson(res, 413, { ok: false, error: '题目太长了（上限约 30KB）' }); return; }
          chunks.push(chunk);
        }
        let body;
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
        catch { return sendJson(res, 400, { ok: false, error: '请求不是合法 JSON' }); }
        const q = String(body.question ?? '').trim();
        if (!q) return sendJson(res, 400, { ok: false, error: '请贴入题干' });
        if (q.length > 8000) return sendJson(res, 400, { ok: false, error: '题干太长了' });
        const v = await answerOne(ctx, q);
        return sendJson(res, 200, v);
      }
      // 浏览器扩展的后台请求会带 chrome-extension:// Origin：DSH 的 WebServer 只放行
      // GET 的匿名跨域请求，所以给扩展提供一个等价的 GET 问答题入口。
      if (req.method === 'GET' && path === `${API_PATH}/ask`) {
        const q = String(url.searchParams.get('question') ?? '').trim();
        if (!q) return sendJson(res, 400, { ok: false, error: '请贴入题干' });
        if (q.length > 6000) return sendJson(res, 414, { ok: false, error: '题干太长了' });
        const v = await answerOne(ctx, q);
        return sendJson(res, 200, v);
      }
      return sendJson(res, 404, { ok: false, error: 'not found' });
    } catch (e) {
      try { sendJson(res, 500, { ok: false, error: String(e?.message || e) }); } catch { /* ignore */ }
    }
  };

  try {
    ctx.inject(['webServer'], (webCtx) => {
      webCtx.effect(() => webCtx.webServer.register({
        kind: 'prefix',
        path: API_PATH,
        auth: 'anonymous', // 本地同源面板读取题库；不含 secrets。只监听本机。
        handler,
      }), 'exam-bank api');
    });
  } catch (e) {
    console.error('[exam-bank] webServer 注入失败', e);
  }
}
