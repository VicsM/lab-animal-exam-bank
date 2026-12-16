import fs from "node:fs";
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
    for (const line of m[2].split('\n').map((s) => s.trim()).filter(Boolean)) {
      if (/^[\uFFFC\uFFFD]+$/.test(line)) continue;
      const om = line.match(/^([A-H])\s*[.．、]\s*(.+)$/);
      if (om) opts.push({ key: om[1], text: om[2].trim() });
      else if (!opts.length) stemLines.push(line);
    }
    if (!stemLines.length || opts.length < 2) return null;
    const stem = stemLines.join(' ').replace(/\s+/g, ' ').trim();
    return { num, stem, options: opts, text: num + '. ' + stem + '\n' + opts.map((o) => o.key + '. ' + o.text).join('\n') };
  }

  function autoKeyOf(q) {
    return q.num + '|' + autoNorm(q.stem) + '|' + q.options.map((o) => o.key + autoNorm(o.text)).join('|');
  }


const raw=fs.readFileSync("exam-bank-extension/auto-parse-test-input.txt","utf8");
const q=extractQuestionFromText(raw);
console.log(JSON.stringify({num:q&&q.num,stem:q&&q.stem.slice(0,60),optCount:q&&q.options.length,text:q&&q.text.slice(0,150)}));
