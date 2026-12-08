// Earlylight: app state, filtering, sorting, render.
window.TR = window.TR || {};
(function () {
 'use strict';

 var el = TR.el;
 var DATA = window.RADAR || {};
 TR.DATA = DATA;

 var state = { tab: 'pre-token', q: '', category: 'all', chain: 'all', scope: 'all', sort: 'implied', dir: -1, page: 1, selected: null };
 TR.state = state;

 function readHash() {
  var raw = window.location.hash.replace(/^#/, '');
  if (!raw) return;
  raw.split('&').forEach(function (pair) {
   var kv = pair.split('=');
   var k = kv[0];
   var v = decodeURIComponent(kv.slice(1).join('=') || '');
   if (k === 'q') state.q = v;
   else if (k === 'category' || k === 'chain') state[k] = v || 'all';
   else if (k === 'scope') state.scope = ['all', 'watchlist', 'early'].indexOf(v) >= 0 ? v : 'all';
   else if (k === 'p') state.selected = v || null;
  });
 }
 readHash();

 function writeHash() {
  var parts = [];
  [['q', state.q, ''], ['category', state.category, 'all'], ['chain', state.chain, 'all'], ['scope', state.scope, 'all'], ['p', state.selected, null]].forEach(function (f) {
   if (f[1] && f[1] !== f[2]) parts.push(f[0] + '=' + encodeURIComponent(f[1]));
  });
  var next = parts.length ? '#' + parts.join('&') : window.location.pathname + window.location.search;
  if (window.location.hash !== next) history.replaceState(null, '', next);
 }
 TR.writeHash = writeHash;

 function rows() {
  var q = state.q.trim().toLowerCase();
  return DATA.rows.filter(function (r) {
   if (state.scope === 'watchlist' && !r.watchlist) return false;
   if (state.scope === 'early' && r.watchlist) return false;
   if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
   if (state.chain !== 'all' && (!r.chains || r.chains.indexOf(state.chain) < 0)) return false;
   return !q || (r.name + ' ' + (r.category || '') + ' ' + (r.chains || []).join(' ')).toLowerCase().indexOf(q) >= 0;
  });
 }
 TR.rows = rows;

 /** The numeric sort keys; absent figures sort last. */
 var SORT_GET = {
  tvl: function (r) { return r.tvl_usd; },
  growth: function (r) { return r.change_7d === null ? -Infinity : r.change_7d; },
  age: function (r) { return r.age_days === null ? -1 : r.age_days; },
  multiple: function (r) { return r.multiple; },
  confidence: function (r) { return r.confidence; },
 };

 function sortedRows(list) {
  var key = state.sort;
  var out = list.slice();
  var get = SORT_GET[key] || function (r) { return r.implied_value_usd; };
  out.sort(function (a, b) {
   if (key === 'name') {
    var an = a.name.toLowerCase();
    var bn = b.name.toLowerCase();
    return an < bn ? -state.dir : an > bn ? state.dir : a.rank - b.rank;
   }
   return (get(a) - get(b)) * state.dir || a.rank - b.rank;
  });
  return out;
 }
 TR.sortedRows = sortedRows;

 function render() {
  var main = document.getElementById('board');
  if (!main) return;
  main.textContent = '';
  var app = el('div', { class: 'shell' });
  main.appendChild(app);
  app.appendChild(TR.header());
  var parts = state.tab === 'pre-token'
   ? [TR.lede(), TR.controls(), TR.boardTable(), TR.miragesPanel(), TR.modelPanel(), TR.checksPanel()]
   : [TR.controls(), TR.liveTable()];
  parts.forEach(function (x) { app.appendChild(x); });
  app.appendChild(TR.footer());
  if (state.selected) {
   var row = DATA.rows.find(function (r) { return r.slug === state.selected; });
   if (row) {
    var dialog = TR.detail(row);
    app.appendChild(dialog);
    if (typeof dialog.showModal === 'function') dialog.showModal();
   }
  }
  var q = document.getElementById('q');
  if (q && document.activeElement !== q && state.q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  main.setAttribute('aria-busy', 'false');
 }
 TR.render = render;

 document.addEventListener('DOMContentLoaded', render);
})();
