import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = path.resolve('exam-bank-extension');
globalThis.chrome = { runtime: { getURL: (p) => pathToFileURL(path.join(root,p)).href, onMessage:{ addListener(){} } } };
const bg = await import(pathToFileURL(path.join(root,'background.js')).href + '?t=' + Date.now());
const us = JSON.parse(fs.readFileSync('exam-demo-site/unseen.js','utf8').replace(/^window\.EXAM_UNSEEN = /,'').replace(/;\s*$/,''));
const u=us[2]; const ans=u.options.filter(o=>u.answer.includes(o.key)).map(o=>o.text).join(' ');
const base=(u.stem+' '+ans).replace(/\s+/g,' ').trim().slice(0,120);
console.log('BASE',base);
const variants=[base+' site:edu.cn','给小鼠灌胃前 常用的徒手保定方法 site:edu.cn','小鼠灌胃 徒手保定方法 site:edu.cn','小鼠灌胃 固定方法 site:edu.cn','小鼠灌胃 抓取 方法 site:edu.cn']; for(const q of variants){ let r=await bg.fetch360(q,9000); console.log('Q',q,'=>',r.length, r.slice(0,2).map(x=>x.url+' | '+x.title.slice(0,50)).join(' ;; ')); }
