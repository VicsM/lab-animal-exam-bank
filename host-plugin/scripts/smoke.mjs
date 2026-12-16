import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const core = await import(new URL('../lib/core.js', import.meta.url).href);
const bank = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'questions.json'), 'utf8'));

assert.equal(bank.questions.length, 84);
const summary = core.summaryOf(bank);
assert.equal(summary.total, 84);
assert.deepEqual(summary.counts, { single: 44, multiple: 16, judgment: 24, other: 0 });
assert.equal(bank.questions[0].answer[0], 'C');
assert.deepEqual(bank.questions[44].answer, ['A', 'B', 'D']);
assert.deepEqual(bank.questions[71].answer, ['B']);

assert.equal(core.searchQuestions(bank, '24').items[0].number, 24);
assert.equal(core.searchQuestions(bank, '第24题').items[0].number, 24);
assert.ok(core.searchQuestions(bank, '血压', 'single').items.some((q) => q.number === 24));
assert.equal(core.searchQuestions(bank, '', 'single', 100).total, 44);
assert.equal(core.searchQuestions(bank, '', 'multiple', 100).total, 16);
assert.equal(core.searchQuestions(bank, '', 'judgment', 100).total, 24);
assert.ok(core.searchQuestions(bank, '小鼠').total >= 1);
assert.deepEqual(core.searchQuestions(bank, '不存在的词xyz').items, []);

const q3 = bank.questions[2];
assert.equal(core.findKnownQuestion(bank, q3.stem)?.number, 3);
assert.equal(core.findKnownQuestion(bank, `第3题 ${q3.stem}`)?.number, 3);
assert.equal(core.findKnownQuestion(bank, '完全不相干的文本，不是题目'), null);

assert.deepEqual(core.extractModelAnswer('```json\n{"answer":["A","C"],"explanation":"test"}\n```'), { type: 'multiple', answer: ['A', 'C'], explanation: 'test' });
assert.deepEqual(core.extractModelAnswer('答案：B\n理由：示例').answer, ['B']);
assert.deepEqual(core.parseOptions('A. 肝\nB. 心\nC. 肾\nD. 肺').map((o) => o.key), ['A', 'B', 'C', 'D']);
assert.deepEqual(core.answerLetters('a, B'), ['A', 'B']);
assert.equal(core.normalizeType('判断题'), 'judgment');
assert.equal(core.normalizeType('多选题'), 'multiple');
assert.equal(core.normalizeType('单选题'), 'single');

const prompt = core.buildAnswerPrompt(`${q3.stem}\n${q3.options.map((o) => `${o.key}. ${o.text}`).join('\n')}`);
assert.ok(prompt.includes(q3.stem) && prompt.includes('JSON'));
console.log('exam-bank core smoke: OK (84 questions, search/filter/find/parse/extract)');
