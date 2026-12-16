/* 已停用：题库 UI 已移到考试页的浏览器扩展 exam-bank-extension。
   这里保留一个什么都不注册的模块，避免旧 DSH 客户端缓存在聊天输入框下继续显示「题库」胶囊。 */
window.__ModuleLoader__.load({
  id: '@local/dsh-exam-bank',
  factory() {
    return { apply() {} };
  },
});
