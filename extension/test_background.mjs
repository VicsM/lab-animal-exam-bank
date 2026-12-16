globalThis.chrome = { runtime: { onMessage: { addListener(fn) { globalThis.__ebHandler = fn; } } } };
await import('./background.js');
function send(m) { return new Promise((resolve) => { const keep = globalThis.__ebHandler(m, null, resolve); if (keep !== true) resolve('NO_RETURN_TRUE'); }); }
const sum = await send({ type: 'examBankApi', path: '/summary', method: 'GET' });
console.log('summary', JSON.stringify(sum).slice(0, 220));
const sr = await send({ type: 'examBankApi', path: '/search?q=' + encodeURIComponent('血压') + '&limit=2', method: 'GET' });
console.log('search', JSON.stringify(sr).slice(0, 500));
const ar = await send({ type: 'examBankApi', path: '/ask?question=' + encodeURIComponent('全检：下列哪种动物常用于心血管外科研究？A. 小鼠 B. 犬 C. 豚鼠 D. 大鼠'), method: 'GET' });
console.log('ask', JSON.stringify(ar).slice(0, 500));