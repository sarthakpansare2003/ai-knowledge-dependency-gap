(function () {
  var DICT = window.I18N_MR || {};
  var lang = 'en';
  try { lang = localStorage.getItem('lang') || 'en'; } catch (e) {}
  var done = [];
  var missing = {};

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

  function t(s) { var v = DICT[norm(s)]; return v === undefined ? s : v; }
  function byPattern(en) {
    var list = window.I18N_MR_PATTERNS || [];
    for (var i = 0; i < list.length; i++) {
      var m = en.match(list[i][0]);
      if (m) return list[i][1](m, t);
    }
    return undefined;
  }

  function doText(n) {
    var p = n.parentElement;
    if (!p || p.closest('script,style,noscript,textarea,[data-no-i18n]')) return;
    var en = norm(n.nodeValue);
    if (!en) return;
    var mr = DICT[en];
    if (mr === undefined) mr = byPattern(en);
    if (mr === undefined) { missing[en] = 1; return; }
    var m = n.nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/);
    done.push({ node: n, en: n.nodeValue });
    n.nodeValue = m[1] + mr + m[2];
  }

  function doAttrs(el) {
    if (el.closest && el.closest('[data-no-i18n]')) return;
    ['title', 'aria-label', 'placeholder'].forEach(function (a) {
      var v = el.getAttribute(a);
      if (!v) return;
      var mr = DICT[norm(v)];
      if (mr === undefined) return;
      done.push({ el: el, attr: a, en: v });
      el.setAttribute(a, mr);
    });
  }

  function applyTo(root) {
    if (lang !== 'mr') return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doAttrs(root);
    root.querySelectorAll('*').forEach(doAttrs);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var list = [], n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(doText);
  }

  function revert() {
    done.forEach(function (d) {
      if (d.node) { if (d.node.isConnected) d.node.nodeValue = d.en; }
      else if (d.el.isConnected) d.el.setAttribute(d.attr, d.en);
    });
    done = [];
  }

  function updateBtn() {
    document.querySelectorAll('#langBtn').forEach(function (b) {
      b.textContent = lang === 'mr' ? 'EN' : '\u092E\u0930\u093E\u0920\u0940';
    });
  }

  function setLang(l) {
    revert();
    lang = l;
    try { localStorage.setItem('lang', l); } catch (e) {}
    document.documentElement.lang = l;
    applyTo(document.documentElement);
    updateBtn();
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('#langBtn')) setLang(lang === 'mr' ? 'en' : 'mr');
  });

  function start() {
    document.documentElement.lang = lang;
    applyTo(document.documentElement);
    updateBtn();
    new MutationObserver(function (muts) {
      if (lang !== 'mr') return;
      muts.forEach(function (m) { m.addedNodes.forEach(applyTo); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  window.i18nMissing = function () { return Object.keys(missing); };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();