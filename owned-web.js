// Spark daily totals, v1. Send only fixed counters. All route and referrer matching stays in this document.
(function () {
  'use strict';
  var site = /^(www\.)?boxcode\.co\.kr$/.test(location.hostname) && 'boxcode';
  if (!site || window.__sparkDailyWeb || window.top !== window || location.protocol !== 'https:') return;
  window.__sparkDailyWeb = true;
  function publicGroup() {
    var path = location.pathname;
    if (/^\/(index\.html)?$/.test(path)) return 'home';
    return '';
  }
  function enabled() {
    if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || navigator.webdriver) return false;
    try {
      return localStorage.getItem('web_measurement_choice') !== 'no' && localStorage.getItem('spark_daily_optout') !== 'yes';
    } catch (err) { return false; }
  }
  var endpoint = 'https://care.woojuoa.co.kr/api/public-metrics/site/';
  function send(metric) {
    if (!enabled() || !publicGroup() || !window.fetch) return;
    window.fetch(endpoint + site + '/' + metric, {
      method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer',
      redirect: 'error', keepalive: true
    }).catch(function () {});
  }
  function entry() {
    if (!document.referrer) return 'entry_direct';
    var host;
    try { host = new URL(document.referrer).hostname.toLowerCase(); } catch (err) { return 'entry_direct'; }
    if (host === location.hostname || /^(www\.)?boxcode\.co\.kr$/.test(host)) return 'page';
    if (/(^|\.)(naver\.com|daum\.net|bing\.com|google\.com|google\.co\.kr|yahoo\.com|duckduckgo\.com)$/.test(host)) return 'entry_search';
    if (/(^|\.)(instagram\.com|facebook\.com|threads\.net|youtube\.com|youtu\.be|kakao\.com|x\.com|t\.co)$/.test(host)) return 'entry_social';
    return 'entry_referral';
  }
  var route = null, first = true, counted = false, timer, timerStart, remaining = 15000;
  function stopTimer() {
    if (!timer) return;
    clearTimeout(timer);
    remaining = Math.max(0, remaining - (performance.now() - timerStart));
    timer = null;
  }
  function sync() {
    var group = publicGroup();
    if (route !== location.pathname) {
      stopTimer(); route = location.pathname; remaining = 15000; counted = false;
    }
    if (!group || !enabled() || document.prerendering || document.visibilityState !== 'visible') {
      stopTimer(); return;
    }
    if (!counted) {
      counted = true; send(first ? entry() : 'page'); first = false;
      if (group === 'product' || group === 'resource' || group === 'search') send(group);
    }
    if (!document.hasFocus()) { stopTimer(); return; }
    if (!timer && remaining >= 0) {
      timerStart = performance.now();
      timer = setTimeout(function () {
        timer = null;
        if (document.visibilityState !== 'visible' || !document.hasFocus()) return;
        remaining = -1; send('engaged');
      }, remaining);
    }
  }
  function action(ev) {
    if (!ev.isTrusted || !counted || !publicGroup() || document.visibilityState !== 'visible') return;
    var el = ev.target && ev.target.closest ? ev.target : null;
    if (!el) return;
    if (el.closest('#go')) send('redirect_click');
  }
  document.addEventListener('click', action, true);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('prerenderingchange', sync);
  window.addEventListener('focus', sync);
  window.addEventListener('blur', stopTimer);
  window.addEventListener('pageshow', sync);
  window.addEventListener('pagehide', stopTimer);
  window.addEventListener('marketing-route', sync);
  window.addEventListener('storage', sync);
  
  function preference() {
    var footer = document.querySelector('footer,#footer,.foot_cont,#footer_wrap,.footer');
    if (!footer || !publicGroup() || footer.querySelector('[data-spark-choice]')) return;
    var button = document.createElement('button');
    button.type = 'button'; button.setAttribute('data-spark-choice','');
    button.style.cssText = 'font:inherit;color:inherit;padding:5px;background:transparent;border:0;text-decoration:underline;cursor:pointer';
    function label() {
      try { button.textContent = localStorage.getItem('spark_daily_optout') === 'yes' ? '익명 열람 집계 다시 허용' : '익명 열람 집계 끄기'; }
      catch (err) { button.hidden = true; }
    }
    button.addEventListener('click', function () {
      try {
        if (localStorage.getItem('spark_daily_optout') === 'yes') localStorage.removeItem('spark_daily_optout');
        else localStorage.setItem('spark_daily_optout','yes');
      } catch (err) { return; }
      label(); sync();
    });
    label(); footer.appendChild(button);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',preference);
  else preference();

  window.addEventListener('boxcode-automatic',function () { if (counted && document.visibilityState === 'visible') send('redirect_auto'); });

  sync();
})();
