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


const qs=JSON.parse(fs.readFileSync("exam_new_questions.json","utf8"));
let bad=[];
for(const q of qs){ const txt=q.num+".\n"+q.stem+"\n"+q.opts.join("\n")+"\n上一题\n下一题\n"; const e=extractQuestionFromText(txt); if(!e||e.num!==q.num||e.options.map(o=>o.key).join("")!=="ABCD") bad.push([q.num,e&&e.num,e&&e.options&&e.options.map(o=>o.key).join("")]); }
console.log(JSON.stringify({total:qs.length,bad}));
console.log(JSON.stringify(extractQuestionFromText("6.\n"+qs[5].stem+"\n"+qs[5].opts.join("\n")+"\n上一题").options));
