// Earlylight's board views: the page chrome (brand, lede, controls), the ranked pre-token
// board with its confidence grades, and the live-token table the model calibrates on.
// State, filtering and rendering live in app.js; the detail drawer lives in detail.js.
(function () {
  'use strict';

  var el = TR.el;
  var fmt = TR.fmt;
  var PAGE_SIZE = 25;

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
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', { text: D.board_size + ' pre-token protocols, ranked by implied value' }),
        el('p', null,
          'The watchlist is the floor: every protocol with at least ', el('b', { text: '$' + Math.round(D.floor_usd / 1e6) + 'M' }),
          ' of TVL and no token on record. The early radar adds ', el('b', { text: String(D.early_size) }),
          ' pre-token protocols below that floor, so the board finds launches early. Rank 1 is ',
          el('b', { text: top ? top.name : 'n/a' }), ' at ', el('b', { text: top ? fmt.usd(top.implied_value_usd) : 'n/a' }),
          ' of implied value. Implied value is a model, not a promise: every row carries a confidence grade for the evidence behind its price, names how many live protocols price it, and shows the range their middle half implies.'
        )
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: D.watchlist_size + ' / ' + D.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Pre-token rows scored' }), el('b', { text: String(D.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Early rows below the floor' }), el('b', { text: String(D.early_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Set aside, each with a reason' }), el('b', { text: String(D.set_asides.length) })),
        el('div', { class: 'fact' }, el('span', { text: 'Live-token protocols, kept apart' }), el('b', { text: String(D.live_total) })),
        el('div', { class: 'fact' }, el('span', { text: 'Median market multiple' }), el('b', { text: fmt.mult(D.calibration.global_median) })),
        el('div', { class: 'fact' }, el('span', { text: 'Rows priced on 5+ comparables' }), el('b', { text: String(deep) })),
        el('div', { class: 'fact' }, el('span', { text: 'Rows priced on a single comparable' }), el('b', { text: String(thin) }))
      )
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
    cat.addEventListener('change', function () { state.category = cat.value; state.page = 1; TR.writeHash(); TR.render(); });
    var chain = el('select', { id: 'chain', 'aria-label': 'Filter by chain' }, options(chains, state.chain, 'All chains'));
    chain.addEventListener('change', function () { state.chain = chain.value; state.page = 1; TR.writeHash(); TR.render(); });
    var scope = el('select', { id: 'scope', 'aria-label': 'Watchlist or early' },
      el('option', { value: 'all', text: 'Watchlist + early', selected: state.scope === 'all' ? 'selected' : null }),
      el('option', { value: 'watchlist', text: 'Watchlist only', selected: state.scope === 'watchlist' ? 'selected' : null }),
      el('option', { value: 'early', text: 'Early only', selected: state.scope === 'early' ? 'selected' : null })
    );
    scope.addEventListener('change', function () { state.scope = scope.value; state.page = 1; TR.writeHash(); TR.render(); });
    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token', onclick: function () { state.tab = 'pre-token'; state.page = 1; TR.render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live token', onclick: function () { state.tab = 'live'; state.page = 1; TR.render(); } });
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
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') })
        )),
        el('td', { class: 'num', text: fmt.usd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: fmt.age(r.age_days) }),
        el('td', { class: 'mult', text: fmt.mult(r.multiple) }),
        el('td', null, el('div', { class: 'name' },
          el('span', { class: 'grade g' + r.grade.toLowerCase(), text: r.grade + ' · ' + r.confidence }),
          el('span', { class: 'sub', text: r.backing === 0 ? 'global median' : r.backing + (r.backing === 1 ? ' comparable' : ' comparables') })
        )),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmt.usd(r.implied_value_usd) })
        )),
        el('td', null, el('span', { class: r.watchlist ? 'pill watch' : 'pill early', text: r.watchlist ? 'watchlist' : 'early' }))
      );
      tbody.appendChild(tr);
    });
    var prev = el('button', { class: 'button', type: 'button', text: 'Previous', disabled: state.page <= 1 ? 'disabled' : null, onclick: function () { state.page -= 1; TR.render(); } });
    var next = el('button', { class: 'button', type: 'button', text: 'Next', disabled: state.page >= pages ? 'disabled' : null, onclick: function () { state.page += 1; TR.render(); } });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols, strongest implied value first. The grade is a verdict on the evidence behind the price, not a second ranking. Select a row for its model and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('multiple', 'Multiple'),
            sortHeader('confidence', 'Confidence'),
            sortHeader('implied', 'Implied value'),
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
        el('td', null, el('span', { class: 'pill live', text: 'live' })),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmt.usd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmt.pct(r.change_7d) }),
        el('td', { class: 'num', text: fmt.usd(r.mcap_usd) }),
        el('td', { class: 'mult', text: fmt.mult(r.multiple) })
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Token live: the ' + D.live.length + ' largest of the ' + D.live_total + ' protocols that already trade, so their market cap is a fact, not a model. Their mcap / TVL is the multiple the model calibrates on. They are set aside from the pre-token ranking.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'mcap / TVL' }))),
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
