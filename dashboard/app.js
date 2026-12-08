// Earlylight: a token launch radar. 226 pre-token protocols ranked by an implied value
// computed from the snapshot's own figures, each with a confidence grade for the evidence
// behind its price, a Mirages panel that checks the headline, and a model panel that
// accounts for every protocol the radar does not rank. This file holds the app state,
// the filtering and sorting, the render loop and the boot; the views live in board.js,
// panels.js and detail.js, the helpers in format.js and farm.js.
window.TR = window.TR || {};
(function () {
  'use strict';

  var el = TR.el;
  var DATA = window.RADAR || { as_of: '', model: {}, model_version: '', rows: [], live: [], set_asides: [], set_aside_groups: [], calibration: { categories: [], global_median: 0, live_count: 0 }, peers_by_category: {} };
  TR.DATA = DATA;

  var state = {
    tab: 'pre-token', q: '', category: 'all', chain: 'all', scope: 'all',
    sort: 'implied', dir: -1, page: 1, selected: null,
  };
  TR.state = state;

  function readHash() {
    var raw = window.location.hash.replace(/^#/, '');
    if (!raw) return;
    raw.split('&').forEach(function (pair) {
      var kv = pair.split('=');
      var k = kv[0];
      var v = decodeURIComponent(kv.slice(1).join('=') || '');
      if (k === 'q') state.q = v;
      else if (k === 'category') state.category = v || 'all';
      else if (k === 'chain') state.chain = v || 'all';
      else if (k === 'scope') state.scope = ['all', 'watchlist', 'early'].indexOf(v) >= 0 ? v : 'all';
      else if (k === 'p') state.selected = v || null;
    });
  }
  readHash();

  function writeHash() {
    var parts = [];
    if (state.q) parts.push('q=' + encodeURIComponent(state.q));
    if (state.category !== 'all') parts.push('category=' + encodeURIComponent(state.category));
    if (state.chain !== 'all') parts.push('chain=' + encodeURIComponent(state.chain));
    if (state.scope !== 'all') parts.push('scope=' + encodeURIComponent(state.scope));
    if (state.selected) parts.push('p=' + encodeURIComponent(state.selected));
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
      if (!q) return true;
      var hay = (r.name + ' ' + (r.category || '') + ' ' + (r.chains || []).join(' ')).toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  TR.rows = rows;

  function sortedRows(list) {
    var key = state.sort;
    var out = list.slice();
    out.sort(function (a, b) {
      var av;
      var bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); return av < bv ? -state.dir : av > bv ? state.dir : a.rank - b.rank; }
      if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? -1 : a.age_days; bv = b.age_days === null ? -1 : b.age_days; }
      else if (key === 'multiple') { av = a.multiple; bv = b.multiple; }
      else if (key === 'confidence') { av = a.confidence; bv = b.confidence; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      return (av - bv) * state.dir || a.rank - b.rank;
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
    if (state.tab === 'pre-token') {
      app.appendChild(TR.lede());
      app.appendChild(TR.controls());
      app.appendChild(TR.boardTable());
      app.appendChild(TR.miragesPanel());
      app.appendChild(TR.modelPanel());
    } else {
      app.appendChild(TR.controls());
      app.appendChild(TR.liveTable());
    }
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
    if (q && document.activeElement !== q && state.q) {
      q.focus();
      q.setSelectionRange(q.value.length, q.value.length);
    }
    main.setAttribute('aria-busy', 'false');
  }
  TR.render = render;

  document.addEventListener('DOMContentLoaded', render);
})();
