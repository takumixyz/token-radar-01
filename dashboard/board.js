// Earlylight's board views: page chrome, the ranked board, the live-token table.
(function () {
 'use strict';

 var el = TR.el;
 var fmt = TR.fmt;
 var PAGE_SIZE = 25;

 /** A plain table cell: the board tables' simple cells. */
 function td(text, cls) { return el('td', { class: cls || 'num', text: text }); }

 /** A protocol's name cell: the name, its category and chains, and any record flags it holds. */
 function nameCell(r, flags) {
  var kids = [
   el('b', { text: r.name }),
   el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }),
  ];
  if (flags && flags.length) kids.push(el('span', { class: 'flags', text: flags.join(' · ') }));
  return el('td', null, el('div', { class: 'name' }, kids));
 }

 /** A select's change wiring: set the state key, back to page one, re-render. */
 function pick(elm, key) {
  elm.addEventListener('change', function () { TR.state[key] = elm.value; TR.state.page = 1; TR.writeHash(); TR.render(); });
 }

 function header() {
  return el('header', { class: 'top' },
   el('div', { class: 'brand' },
    el('span', { class: 'mark', 'aria-hidden': 'true' }),
    el('span', null,
     el('span', { class: 'brand-name', text: 'Earlylight' }),
     el('span', { class: 'brand-sub', text: 'token launch radar' })
    )
   ),
   el('div', { class: 'top-meta' },
    el('span', null, 'Snapshot ', el('b', { text: TR.DATA.as_of })),
    el('span', { text: 'DefiLlama protocol index' }),
    el('span', null, 'Model ', el('b', { text: TR.DATA.model_version }))
   )
  );
 }

 function lede() {
  var D = TR.DATA;
  var top = D.rows[0];
  var thin = D.rows.filter(function (r) { return r.backing === 1; }).length;
  var deep = D.rows.filter(function (r) { return r.backing >= 5; }).length;
  var facts = [
   ['Watchlist covered', D.watchlist_size + ' / ' + D.watchlist_size],
   ['Pre-token rows scored', String(D.board_size)],
   ['Early rows below the floor', String(D.early_size)],
   ['Set aside, each with a reason', String(D.set_asides.length)],
   ['Live-token protocols, kept apart', String(D.live_total)],
   ['Median market multiple', fmt.mult(D.calibration.global_median)],
   ['Rows priced on 5+ comparables', String(deep)],
   ['Rows priced on a single comparable', String(thin)],
  ];
  return el('section', { class: 'lede' },
   el('div', null,
    el('h1', { text: D.board_size + ' pre-token protocols, ranked by implied value' }),
    el('p', null,
     'The watchlist is the floor: every protocol with at least ', el('b', { text: '$' + Math.round(D.floor_usd / 1e6) + 'M' }),
     ' of TVL and no token on record. The early radar adds ', el('b', { text: String(D.early_size) }),
     ' pre-token protocols below that floor, so the board finds launches early. Rank 1 is ',
     el('b', { text: top ? top.name : 'n/a' }), ' at ', el('b', { text: top ? fmt.usd(top.implied_value_usd) : 'n/a' }),
     ' of implied value — the model price discounted toward the low end of its own range by the share of its multiple the category\u2019s own evidence did not earn, with the undiscounted price riding beside it. Implied value is a model, not a promise: every row carries a confidence grade, names the live protocols pricing it, and shows the range their middle half implies.'
    )
   ),
   el('div', { class: 'facts' }, facts.map(function (f) {
    return el('div', { class: 'fact' }, el('span', { text: f[0] }), el('b', { text: f[1] }));
   }))
  );
 }

 function options(list, current, allLabel) {
  return [el('option', { value: 'all', text: allLabel })].concat(list.map(function (v) {
   return el('option', { value: v, text: v, selected: v === current ? 'selected' : null });
  }));
 }

 function controls() {
  var D = TR.DATA;
  var state = TR.state;
  var categories = Array.from(new Set(D.rows.map(function (r) { return r.category || 'Other'; }))).sort();
  var chains = Array.from(new Set(D.rows.reduce(function (acc, r) { return acc.concat(r.chains || []); }, []))).sort();
  var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
  search.addEventListener('input', function () { state.q = search.value; state.page = 1; TR.writeHash(); TR.render(); });
  var cat = el('select', { id: 'category', 'aria-label': 'Filter by category' }, options(categories, state.category, 'All categories'));
  pick(cat, 'category');
  var chain = el('select', { id: 'chain', 'aria-label': 'Filter by chain' }, options(chains, state.chain, 'All chains'));
  pick(chain, 'chain');
  var scope = el('select', { id: 'scope', 'aria-label': 'Watchlist or early' },
   [['all', 'Watchlist + early'], ['watchlist', 'Watchlist only'], ['early', 'Early only']].map(function (o) {
    return el('option', { value: o[0], text: o[1], selected: state.scope === o[0] ? 'selected' : null });
   })
  );
  pick(scope, 'scope');
  var pre = tabButton('pre-token', 'Pre-token');
  var live = tabButton('live', 'Live token');
  return el('div', { class: 'controls' },
   el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
   el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), cat),
   el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chain),
   el('div', { class: 'field' }, el('label', { for: 'scope', text: 'Scope' }), scope),
   el('div', { class: 'field' }, el('label', { text: 'Token status' }), el('div', { class: 'tabs' }, pre, live)),
   el('span', { class: 'count', text: state.tab === 'pre-token' ? TR.rows().length + ' rows shown' : D.live.length + ' of ' + D.live_total + ' live-token protocols shown' })
  );
 }

 function sortHeader(key, label) {
  var state = TR.state;
  return el('th', { scope: 'col' },
   el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } state.page = 1; TR.render(); } },
    label,
    state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
   )
  );
 }

 /** A token-status tab button. */
 function tabButton(tab, label) {
  var state = TR.state;
  return el('button', { type: 'button', 'aria-pressed': state.tab === tab ? 'true' : 'false', text: label, onclick: function () { state.tab = tab; state.page = 1; TR.render(); } });
 }

 /** A pager button, stepping by delta pages. */
 function pagerButton(label, disabled, delta) {
  return el('button', { class: 'button', type: 'button', text: label, disabled: disabled ? 'disabled' : null, onclick: function () { TR.state.page += delta; TR.render(); } });
 }

 function boardTable() {
  var D = TR.DATA;
  var state = TR.state;
  var list = TR.sortedRows(TR.rows());
  if (list.length === 0) {
   return el('div', { class: 'panel' }, el('div', { class: 'empty' },
    el('h2', { text: 'No protocol matches that filter' }),
    el('p', { text: 'Clear the search or pick another category to see the board again.' }),
    el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.scope = 'all'; state.page = 1; TR.writeHash(); TR.render(); } })
   ));
  }
  var pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  if (state.page > pages) state.page = pages;
  var page = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
  // Record flags, computed from the whole board and marked where they sit.
  var catTop = {};
  var catCount = {};
  var topTvl = {};
  D.rows.forEach(function (r) {
   var c = r.category || 'Other';
   catCount[c] = (catCount[c] || 0) + 1;
   if (!catTop[c] || r.tvl_usd > catTop[c].tvl_usd) catTop[c] = r;
  });
  D.rows.slice().sort(function (a, b) { return b.tvl_usd - a.tvl_usd; }).slice(0, 10).forEach(function (r) { topTvl[r.slug] = true; });
  function flagsOf(r) {
   var c = r.category || 'Other';
   var flags = [];
   if (catCount[c] === 1) flags.push('sole pre-token in ' + c);
   else if (catTop[c] === r) flags.push('largest pre-token in ' + c);
   if (topTvl[r.slug]) flags.push('top-10 TVL on the board');
   return flags;
  }
  var max = (TR.sortedRows(D.rows)[0] || { implied_value_usd: 1 }).implied_value_usd || 1;
  var tbody = el('tbody');
  page.forEach(function (r) {
   var growth = r.change_7d === null ? 'n/a' : fmt.pct(r.change_7d);
   var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
   var tr = el('tr', {
    'data-selected': state.selected === r.slug ? 'true' : 'false',
    tabindex: '0',
    onclick: function () { TR.openDetail(r.slug); },
    onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); TR.openDetail(r.slug); } }
   },
    td(String(r.rank)), nameCell(r, flagsOf(r)),
    td(fmt.usd(r.tvl_usd)), td(growth, 'num ' + growthClass),
    td(fmt.age(r.age_days)), td(fmt.mult(r.multiple), 'mult'),
    el('td', null, el('div', { class: 'name' },
     el('span', { class: 'grade g' + r.grade.toLowerCase(), text: r.grade + ' · ' + r.confidence }),
     el('span', { class: 'sub', text: r.backing === 0 ? 'global median' : r.backing + (r.backing === 1 ? ' comparable' : ' comparables') })
    )),
    el('td', null, el('div', { class: 'implied' },
     el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
     el('div', { class: 'name' },
      el('span', { class: 'num', text: fmt.usd(r.implied_value_usd) }),
      el('span', { class: 'sub', text: 'model ' + fmt.usd(r.point_value_usd) })
     )
    )),
    el('td', null, el('span', { class: r.watchlist ? 'pill watch' : 'pill early', text: r.watchlist ? 'watchlist' : 'early' }))
   );
   tbody.appendChild(tr);
  });
  var prev = pagerButton('Previous', state.page <= 1, -1);
  var next = pagerButton('Next', state.page >= pages, 1);
  return el('div', { class: 'panel' },
   el('div', { class: 'table-wrap' },
    el('table', null,
     el('caption', { class: 'sub', text: 'Pre-token protocols, strongest implied value first. The grade is a verdict on the evidence behind the price, not a second ranking. Select a row for its model and farm plan. A flag marks a record the snapshot gives the row: its category\u2019s largest or only pre-token protocol, or one of the board\u2019s ten largest by TVL.' }),
     el('thead', null, el('tr', null,
      [['implied', 'Rank'], ['name', 'Protocol'], ['tvl', 'TVL'], ['growth', '7d'], ['age', 'Age'], ['multiple', 'Multiple'], ['confidence', 'Confidence'], ['implied', 'Implied value']].map(function (c) { return sortHeader(c[0], c[1]); }),
      el('th', { scope: 'col', text: 'Scope' })
     )),
     tbody
    )
   ),
   el('div', { class: 'pager' },
    el('span', { text: 'Page ' + state.page + ' of ' + pages + ' (' + list.length + ' rows)' }),
    el('span', { class: 'spacer' }),
    prev, next
   )
  );
 }

 function liveTable() {
  var D = TR.DATA;
  var tbody = el('tbody');
  D.live.forEach(function (r) {
   tbody.appendChild(el('tr', null,
    el('td', null, el('span', { class: 'pill live', text: 'live' })), nameCell(r),
    td(fmt.usd(r.tvl_usd)), el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmt.pct(r.change_7d) }),
    td(fmt.usd(r.mcap_usd)), td(fmt.mult(r.multiple), 'mult')
   ));
  });
  return el('div', { class: 'panel' },
   el('div', { class: 'table-wrap' },
    el('table', null,
     el('caption', { class: 'sub', text: 'Token live: the ' + D.live.length + ' largest of the ' + D.live_total + ' protocols that already trade, so their market cap is a fact, not a model. Their mcap / TVL is the multiple the model calibrates on. They are set aside from the pre-token ranking.' }),
     el('thead', null, el('tr', null, ['Status', 'Protocol', 'TVL', '7d', 'Market cap', 'mcap / TVL'].map(function (t) { return el('th', { scope: 'col', text: t }); }))),
     tbody
    )
   )
  );
 }

 TR.header = header;
 TR.lede = lede;
 TR.controls = controls;
 TR.boardTable = boardTable;
 TR.liveTable = liveTable;
})();
