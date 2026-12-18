(function () {
  'use strict';
  const $ = function (id) { return document.getElementById(id); };
  function setStatus(id, text, cls) { const e = $(id); e.textContent = text || ''; e.className = 'status' + (cls ? ' ' + cls : ''); }
  function currentProvider() { return $('pOpenai').checked ? 'openai' : 'deepseek'; }

  function collect() {
    return {
      llmProvider: currentProvider(),
      deepseekKey: $('deepseekKey').value.trim(),
      deepseekModel: $('deepseekModel').value.trim() || 'deepseek-chat',
      openaiKey: $('openaiKey').value.trim(),
      openaiModel: $('openaiModel').value.trim() || 'gpt-4o-mini',
    };
  }
  function save(silent) {
    const c = collect();
    chrome.storage.local.set(c).then(function () {
      if (!silent) setStatus('stSave', '已保存到本机浏览器（仅 chrome.storage.local）。当前启用：' + (c.llmProvider === 'openai' ? 'OpenAI / ' + c.openaiModel : 'DeepSeek / ' + c.deepseekModel), 'ok');
      return chrome.storage.local.get(['llmProvider','deepseekKey','openaiKey']).then(function (s) { return s; });
    }).then(function (s) {
      if (!s.deepseekKey && !s.openaiKey) setStatus('stSave', '已保存，但两个 Key 都还是空的——自动答题会提示先配置 API Key。', 'err');
    }).catch(function (e) { setStatus('stSave', '保存失败：' + String(e && e.message || e), 'err'); });
  }

  function test(provider) {
    const c = collect();
    const key = provider === 'openai' ? c.openaiKey : c.deepseekKey;
    const model = provider === 'openai' ? c.openaiModel : c.deepseekModel;
    const st = provider === 'openai' ? 'stOpenai' : 'stDeepseek';
    const btn = provider === 'openai' ? $('testOpenai') : $('testDeepseek');
    if (!key) { setStatus(st, '请先填写 ' + (provider === 'openai' ? 'OpenAI' : 'DeepSeek') + ' API Key', 'err'); return; }
    btn.disabled = true; setStatus(st, '测试中…正在请求 ' + (provider === 'openai' ? 'api.openai.com' : 'api.deepseek.com'), '');
    chrome.runtime.sendMessage({ type: 'examBankLLMTest', provider: provider, key: key, model: model }).then(function (r) {
      btn.disabled = false;
      if (r && r.ok) setStatus(st, '连接成功 ✓ 模型：' + r.model + ' · 回复：' + r.reply + ' · ' + r.ms + ' ms', 'ok');
      else setStatus(st, '连接失败：' + ((r && r.error) || '未知错误'), 'err');
    }).catch(function (e) { btn.disabled = false; setStatus(st, '连接失败：' + String(e && e.message || e), 'err'); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    chrome.storage.local.get(['llmProvider','deepseekKey','deepseekModel','openaiKey','openaiModel']).then(function (s) {
      $('pOpenai').checked = s.llmProvider === 'openai'; $('pDeepseek').checked = s.llmProvider !== 'openai';
      $('deepseekKey').value = s.deepseekKey || ''; $('deepseekModel').value = s.deepseekModel || 'deepseek-chat';
      $('openaiKey').value = s.openaiKey || ''; $('openaiModel').value = s.openaiModel || 'gpt-4o-mini';
    });
    document.querySelectorAll('input[name=provider]').forEach(function (e) { e.addEventListener('change', function () { save(true); }); });
    $('saveBtn').addEventListener('click', function () { save(false); });
    $('testDeepseek').addEventListener('click', function () { test('deepseek'); });
    $('testOpenai').addEventListener('click', function () { test('openai'); });
  });
})();