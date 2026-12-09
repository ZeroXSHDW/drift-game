(function () {
  var panel = null;
  function ensurePanel() {
    if (panel || !document.body) return null;
    panel = document.createElement('div');
    panel.style.cssText =
      'position:fixed;top:10px;left:10px;right:10px;max-height:40%;overflow:auto;background:rgba(8,44,81,0.95);color:#cc0000;font-family:monospace;font-size:11px;padding:10px;z-index:99999;border:1px solid #cc0000;border-radius:5px;display:none;';
    panel.id = 'js-error-panel';
    document.body.appendChild(panel);
    return panel;
  }
  if (document.body) {
    ensurePanel();
  } else {
    document.addEventListener('DOMContentLoaded', ensurePanel);
  }
  function show(msg) {
    ensurePanel();
    if (!panel) return;
    panel.style.display = 'block';
    var d = document.createElement('div');
    d.textContent = msg;
    d.style.marginBottom = '6px';
    panel.appendChild(d);
  }
  window.onerror = function (msg, url, line) {
    show('ERROR: ' + msg + ' at ' + url + ':' + line);
    return true;
  };
  window.onunhandledrejection = function (e) {
    show('UNHANDLED: ' + String(e.reason));
  };
})();
