(function () {
  'use strict';
  const $ = function (id) { return document.getElementById(id); };
  function setStatus(id, text, cls) { const e = $(id); e.textContent = text || ''; e.className = 'status' + (cls ? ' ' + cls : ''); }
  function currentProvider() { return $('pOpenai').checked ? 'openai' : 'deepseek'; }
  const DEF_DEEPSEEK_MODEL = 'deepseek-flash';
  const DEF_OPENAI_MODEL = 'gpt-6.3-astra';

  function syncProviderUI() {
    const p = currentProvider();
    $('cardDeepseek').hidden = p !== 'deepseek';
    $('cardOpenai').hidden = p !== 'openai';
    $('providerHint').textContent = p === 'openai'
      ? '已选择 OpenAI / GPT：下方只显示 OpenAI API Key、模型和测试；DeepSeek 设置已隐藏。'
      : '已选择 DeepSeek：下方只显示 DeepSeek API Key、模型和测试；OpenAI / GPT 设置已隐藏。';
    $('providerNote').textContent = p === 'openai'
      ? '已选择 OpenAI / GPT（api.openai.com）：默认模型 gpt-6.3-astra（GPT-6.3 Astra）。如果网络访问不了 api.openai.com，连接测试会报“模型 API 请求失败”或 HTTP 错误；此时可改用 DeepSeek，或检查网络/代理。'
      : '已选择 DeepSeek（api.deepseek.com）：默认模型 deepseek-flash，即 DeepSeek-V4.1-Flash。若该模型对当前 Key 不可用，可在上面改成 deepseek-chat 后测试。';
  }

  function collect() {
    return {
      llmProvider: currentProvider(),
      deepseekKey: $('deepseekKey').value.trim(),
      deepseekModel: $('deepseekModel').value.trim() || DEF_DEEPSEEK_MODEL,
      openaiKey: $('openaiKey').value.trim(),
      openaiModel: $('openaiModel').value.trim() || DEF_OPENAI_MODEL,
      githubToken: $('githubToken').value.trim(),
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
    chrome.storage.local.get(['llmProvider','deepseekKey','deepseekModel','openaiKey','openaiModel','githubToken']).then(function (s) {
      $('pOpenai').checked = s.llmProvider === 'openai'; $('pDeepseek').checked = s.llmProvider !== 'openai';
      $('deepseekKey').value = s.deepseekKey || ''; $('deepseekModel').value = (!s.deepseekModel || s.deepseekModel === 'deepseek-chat') ? DEF_DEEPSEEK_MODEL : s.deepseekModel;
      $('openaiKey').value = s.openaiKey || ''; $('openaiModel').value = (!s.openaiModel || s.openaiModel === 'gpt-4o-mini') ? DEF_OPENAI_MODEL : s.openaiModel;
      $('githubToken').value = s.githubToken || '';
      syncProviderUI();
    });
    document.querySelectorAll('input[name=provider]').forEach(function (e) { e.addEventListener('change', function () { syncProviderUI(); save(true); }); });
    $('saveBtn').addEventListener('click', function () { save(false); });
    let autoTimer = null;
    function autoSave() {
      clearTimeout(autoTimer);
      autoTimer = setTimeout(function () {
        chrome.storage.local.set(collect()).then(function () { setStatus('stSave', '已自动保存（仅本机浏览器）。', 'ok'); }).catch(function (e) { setStatus('stSave', '自动保存失败：' + String(e && e.message || e), 'err'); });
      }, 120);
    }
    document.querySelectorAll('input[type=text], input[type=password]').forEach(function (e) {
      e.addEventListener('input', autoSave);
      e.addEventListener('change', autoSave);
    });

    $('testDeepseek').addEventListener('click', function () { test('deepseek'); });
    $('testOpenai').addEventListener('click', function () { test('openai'); });
    $('testGithub').addEventListener('click', function () {
      const token = $('githubToken').value.trim();
      if (!token) { setStatus('stGithub', '请先填写 GitHub 写入令牌', 'err'); return; }
      setStatus('stGithub', '测试中…', '');
      chrome.runtime.sendMessage({ type: 'examBankGithubTest', token: token }).then(function (r) {
        if (r && r.ok) setStatus('stGithub', '连接成功 ✓ 用户：' + r.login + ' · 仓库可写：' + r.repo, 'ok');
        else setStatus('stGithub', '测试失败：' + ((r && r.error) || '未知错误'), 'err');
      }).catch(function (e) { setStatus('stGithub', '测试失败：' + String(e && e.message || e), 'err'); });
    });
  });
})();
