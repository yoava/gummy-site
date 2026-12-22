/* gummy.page site script (ADR-009, amended 2026-12-22): theme switch and copy buttons.
   Loaded synchronously in <head> so a saved theme applies before first paint.
   No network; one localStorage key. check-no-js fails the build on network or HTML-writing APIs. */
(function () {
  'use strict';
  var root = document.documentElement;
  var KEY = 'gummy-theme';
  var os = window.matchMedia('(prefers-color-scheme: dark)');
  var toggles = [];
  var unsaved = false;

  // CSS reserves the theme switch's space when this is set; data-ready then shows it.
  root.setAttribute('data-js', '');

  function read() {
    try {
      var v = localStorage.getItem(KEY);
      return v === 'dark' || v === 'light' ? v : null;
    } catch (e) {
      return null;
    }
  }

  function save(v) {
    try {
      if (v) localStorage.setItem(KEY, v);
      else localStorage.removeItem(KEY);
      unsaved = false;
    } catch (e) {
      unsaved = true; // storage blocked: the choice lasts for this page only
    }
  }

  function isDark() {
    var v = root.getAttribute('data-theme');
    return v ? v === 'dark' : os.matches;
  }

  function sync() {
    for (var i = 0; i < toggles.length; i++) toggles[i].setAttribute('aria-pressed', isDark() ? 'true' : 'false');
  }

  function apply(v) {
    if (v) root.setAttribute('data-theme', v);
    else root.removeAttribute('data-theme');
    sync();
  }

  apply(read());

  function onToggle() {
    var next = isDark() ? 'light' : 'dark';
    // Picking the OS's own mode goes back to following the OS.
    var saved = (next === 'dark') === os.matches ? null : next;
    save(saved);
    apply(saved);
  }

  function wireTheme() {
    var found = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < found.length; i++) {
      toggles.push(found[i]);
      found[i].addEventListener('click', onToggle);
    }
    if (os.addEventListener) os.addEventListener('change', sync);
    else if (os.addListener) os.addListener(sync);
    // Another tab changed the theme, or this page came back from the back/forward cache.
    window.addEventListener('storage', function (event) {
      if (event.key === KEY || event.key === null) apply(read());
    });
    window.addEventListener('pageshow', function (event) {
      if (event.persisted && !unsaved) apply(read());
    });
    sync();
    for (var j = 0; j < toggles.length; j++) toggles[j].setAttribute('data-ready', '');
  }

  function wireCopy() {
    if (!navigator.clipboard || !window.isSecureContext) return;
    var status = document.querySelector('[data-copy-status]');
    // One timer for the one status region, so no button clears another's message.
    var statusTimer = null;
    function announce(msg) {
      if (!status) return;
      clearTimeout(statusTimer);
      // Clear first so a repeated message is announced again.
      status.textContent = '';
      statusTimer = setTimeout(function () {
        status.textContent = msg;
        statusTimer = setTimeout(function () {
          status.textContent = '';
        }, 5000);
      }, 50);
    }
    function wire(button) {
      var timer = null;
      var failed = button.parentNode.querySelector('[data-copy-failed]');
      button.addEventListener('click', function () {
        var code = button.parentNode.querySelector('pre code');
        if (!code) return;
        clearTimeout(timer);
        navigator.clipboard.writeText(code.textContent).then(
          function () {
            button.setAttribute('data-copied', '');
            if (failed) failed.hidden = true;
            announce('Copied');
            timer = setTimeout(function () {
              button.removeAttribute('data-copied');
            }, 1600);
          },
          function () {
            button.removeAttribute('data-copied');
            if (failed) failed.hidden = false;
            announce('Copy failed. Select the text and copy it by hand.');
          }
        );
      });
      button.hidden = false;
    }
    var buttons = document.querySelectorAll('[data-copy]');
    for (var i = 0; i < buttons.length; i++) wire(buttons[i]);
  }

  document.addEventListener('DOMContentLoaded', function () {
    wireCopy();
    wireTheme();
  });
})();
