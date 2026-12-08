// Earlylight's standing panels: "Mirages" (the catch view), the model panel (the method,
// the confidence grade's logic, the calibration and the set-aside ledger) and the footer.
// Everything here is computed in the page from data.js — nothing is a static essay.
(function () {
  'use strict';

  var el = TR.el;
  var fmt = TR.fmt;

  var REASON_LABEL = { exchange: 'Exchange', versioned: 'Versioned pool', 'above-floor': 'Not on the watchlist' };
  var REASON_TEXT = {
    exchange: 'an exchange: the house rule sets exchanges aside, and there is no token launch to farm',
    versioned: 'a versioned pool of another protocol: the parent carries any launch, not this pool',
    'above-floor': 'above the floor but not on the watchlist: above the floor the list is the authority, and the snapshot carries no record to overrule it',
  };

  // The catch view. A headline number is a claim; this panel checks the two claims a reader
  // is most likely to over-trust: that a high rank is a solid rank, and that a TVL table
  // would have found the same leaders.
  function miragesPanel() {
    var D = TR.DATA;
    // (a) Rank collapse: price every row at the low end of its own range and re-rank. The
    // rows whose rank falls hardest are the ones whose headline rank is mostly range width.
    var collapse = D.rows.map(function (r) {
      var lowRank = 1 + D.rows.filter(function (o) { return o.implied_low_usd > r.implied_low_usd; }).length;
      return { r: r, lowRank: lowRank, drop: lowRank - r.rank };
    }).filter(function (c) { return c.drop > 0; })
      .sort(function (a, b) { return b.drop - a.drop || b.r.implied_value_usd - a.r.implied_value_usd; })
      .slice(0, 8);
    var collapseBody = el('tbody');
    collapse.forEach(function (c) {
      collapseBody.appendChild(el('tr', null,
        el('td', null, el('b', { text: c.r.name }), el('span', { class: 'sub', text: ' ' + (c.r.category || 'Other') })),
        el('td', { class: 'num', text: '#' + c.r.rank }),
        el('td', { class: 'num', text: fmt.usd(c.r.implied_value_usd) }),
        el('td', { class: 'num', text: fmt.usd(c.r.implied_low_usd) }),
        el('td', { class: 'num neg', text: '#' + c.lowRank + ' (-' + c.drop + ')' }),
        el('td', null, el('div', { class: 'name' },
          el('span', { class: 'grade g' + c.r.grade.toLowerCase(), text: c.r.grade + ' · ' + c.r.confidence }),
          el('span', { class: 'sub', text: c.r.backing + (c.r.backing === 1 ? ' comparable' : ' comparables') })
        ))
      ));
    });
    // (b) The TVL crown: what a table that ranked every no-token protocol by TVL alone
    // would put on top — every one of them set aside, each with its reason.
    var crown = D.set_asides.slice(0, 6);
    var crownBody = el('tbody');
    crown.forEach(function (s) {
      crownBody.appendChild(el('tr', null,
        el('td', { class: 'num', text: '#' + s.naive_rank }),
        el('td', null, el('b', { text: s.name }), el('span', { class: 'sub', text: ' ' + (s.category || 'Other') })),
        el('td', { class: 'num', text: fmt.usd(s.tvl_usd) }),
        el('td', { text: REASON_LABEL[s.reason] })
      ));
    });
    var top = collapse[0];
    var crownTop = D.set_asides[0];
    return el('section', { class: 'panel model', id: 'mirages', 'aria-label': 'Mirages: where the headline misleads' },
      el('h2', { text: 'Mirages: where the headline misleads' }),
      el('p', { class: 'note' },
        'A rank is only as solid as the range under it. Priced at the low end of its own range, ',
        el('b', { text: top ? top.r.name : '' }), ' falls from #', el('b', { text: top ? String(top.r.rank) : '' }),
        ' to #', el('b', { text: top ? String(top.lowRank) : '' }),
        ' — its headline rank is mostly range width, and its confidence grade says so. And a table ranked by TVL alone would crown ',
        el('b', { text: crownTop ? crownTop.name : '' }), ' at ', el('b', { text: crownTop ? fmt.usd(crownTop.tvl_usd) : '' }),
        ', which is set aside before any ranking starts: ' + (crownTop ? REASON_TEXT[crownTop.reason] : '') +
        '. Both checks are computed from the same snapshot as the board.'
      ),
      el('h3', { text: 'Rank collapse: priced at the low end of the range' }),
      el('div', { class: 'table-wrap' },
        el('table', { class: 'calib' },
          el('thead', null, el('tr', null, el('th', { text: 'Protocol' }), el('th', { text: 'Rank' }), el('th', { text: 'Implied' }), el('th', { text: 'Low end' }), el('th', { text: 'Rank at low end' }), el('th', { text: 'Grade' }))),
          collapseBody
        )
      ),
      el('h3', { text: 'What a TVL table would crown' }),
      el('div', { class: 'table-wrap' },
        el('table', { class: 'calib' },
          el('thead', null, el('tr', null, el('th', { text: 'TVL rank' }), el('th', { text: 'Protocol' }), el('th', { text: 'TVL' }), el('th', { text: 'Why it is not ranked' }))),
          crownBody
        )
      ),
      el('p', { class: 'note' }, 'Every protocol in the second table is set aside with its reason in the ledger below the model. The full accounting — ranked, live, set aside — is in "What the radar does not rank".')
    );
  }

  function modelPanel() {
    var D = TR.DATA;
    var m = D.model;
    var tbody = el('tbody');
    D.calibration.categories.forEach(function (c) {
      tbody.appendChild(el('tr', null,
        el('td', { text: c.category }),
        el('td', { class: 'num', text: String(c.live_count) }),
        el('td', { class: 'num', text: fmt.mult(c.multiple) }),
        el('td', { class: 'num', text: fmt.mult(c.low_multiple) + ' to ' + fmt.mult(c.high_multiple) })
      ));
    });
    var globalRow = el('tr', null,
      el('td', null, el('b', { text: 'Global (no priced category)' })),
      el('td', { class: 'num', text: String(D.calibration.live_count) }),
      el('td', { class: 'num', text: fmt.mult(D.calibration.global_median) }),
      el('td', { class: 'num', text: 'fallback' })
    );
    tbody.appendChild(globalRow);
    // The set-aside ledger: every no-token protocol the board does not rank, with its reason.
    var ledgerBody = el('tbody');
    D.set_asides.forEach(function (s) {
      ledgerBody.appendChild(el('tr', null,
        el('td', null, el('b', { text: s.name }), el('span', { class: 'sub', text: ' ' + (s.category || 'Other') })),
        el('td', { class: 'num', text: fmt.usd(s.tvl_usd) }),
        el('td', { text: REASON_TEXT[s.reason] })
      ));
    });
    var groupLines = D.set_aside_groups.map(function (g) {
      return el('li', null, el('b', { text: REASON_LABEL[g.reason] + ': ' + g.count + ' protocols, ' + fmt.usd(g.tvl_usd) + ' of TVL' }), ' — ' + REASON_TEXT[g.reason] + '.');
    });
    return el('section', { class: 'panel model', 'aria-label': 'Model' },
      el('h2', { text: 'The model: ' + D.model_version }),
      el('p', { class: 'note' },
        'Implied value = TVL x category multiple x growth multiplier x maturity multiplier. The category multiple is the median ' +
        'mcap / TVL of the live protocols in the same category, shrunk toward the global median (' + fmt.mult(D.calibration.global_median) +
        ') in log space: the category\u2019s own figure carries weight n against ' + m.shrink_prior + ' phantom protocols at the global figure, ' +
        'so a category priced on one live protocol keeps only about ' + Math.round(100 / (1 + m.shrink_prior)) +
        '% of the distance to its own median, and a deep category barely moves. The growth multiplier is 1 + the seven-day TVL change x ' +
        m.growth_weight + ', the change clamped to ' + m.growth_floor + '% to +' + m.growth_cap + '%, so it runs ' +
        (1 + (m.growth_floor / 100) * m.growth_weight).toFixed(2) + 'x to ' + (1 + (m.growth_cap / 100) * m.growth_weight).toFixed(2) +
        'x: a strong week raises the price without deciding it. The maturity multiplier is ' + m.maturity_floor.toFixed(2) +
        'x at listing, rising by ' + m.maturity_range.toFixed(2) + ' over the first ' + m.maturity_days +
        ' days to 1.00x, and an unrecorded listing date counts as ' + m.unknown_age_days +
        ' days. Every row also shows an implied range: the category\u2019s own first-to-third quartile multiples, shrunk the same way, in place of the median.'
      ),
      el('h3', { text: 'The confidence grade: the evidence behind the price' }),
      el('p', { class: 'note' },
        'Each row carries a confidence grade from 0 to 100 — a verdict on the evidence behind its price, never a second ranking; ' +
        'the board ranks by implied value alone. Evidence: ' + m.confidence_backing_weight + ' points for the live comparables behind the category multiple, on a log scale, ' +
        'so the step from one comparable to two is worth more than from nine to ten, and a full ' + m.confidence_backing_cap + ' comparables earns the term in full. ' +
        'Range: ' + m.confidence_range_weight + ' points for how tight the category\u2019s middle half is around the point value, on a log scale, ' +
        'and a range ' + m.confidence_spread_cap + 'x wide earns none of it. Data: ' + m.confidence_data_weight + ' points, half for a reported seven-day growth ' +
        'and half for a recorded listing date — the two snapshot fields the model must otherwise assume. A is 75 and up, B is 55, C is 35, D is below. ' +
        'The grade is printed on the board and recomputed in the detail drawer, so it can be checked like the price.'
      ),
      el('h3', { text: 'What the radar does not rank, and why' }),
      el('p', { class: 'note' },
        'The snapshot holds ' + (D.board_size + D.live_total + D.set_asides.length) + ' protocols. ' + D.board_size + ' are ranked above, ' + D.live_total +
        ' already record a token (the Live view shows the largest of them), and ' + D.set_asides.length + ' record no token but are set aside, in three classes:'
      ),
      el('ul', { class: 'groups' }, groupLines),
      el('p', { class: 'note' },
        'The set-asides hold wrapped, staked and bridged products and any protocol the watchlist did not pick: a bridge or a staking wrapper ' +
        'would price a host asset\u2019s value as if it were a launch. The full ledger follows — every set-aside protocol, its TVL and its reason.'
      ),
      el('div', { class: 'table-wrap ledger' },
        el('table', { class: 'calib' },
          el('thead', null, el('tr', null, el('th', { text: 'Set-aside protocol' }), el('th', { text: 'TVL' }), el('th', { text: 'Reason' }))),
          ledgerBody
        )
      ),
      el('h3', { text: 'Calibration: market multiple by category' }),
      el('p', { class: 'note' }, 'Read from the snapshot at build time: ' + D.calibration.live_count + ' live protocols across ' + D.calibration.categories.length + ' priced categories. Nothing is hardcoded: change the snapshot and every multiple, range and grade moves.'),
      el('div', { class: 'table-wrap' },
        el('table', { class: 'calib' },
          el('thead', null, el('tr', null, el('th', { text: 'Category' }), el('th', { text: 'Live protocols' }), el('th', { text: 'Multiple used' }), el('th', { text: 'Range multiples' }))),
          tbody
        )
      ),
      el('p', { class: 'note' }, 'A row is only as good as its category\u2019s evidence: the board shows the backing beside every price, the grade weighs it, and the drawer names the live protocols behind the multiple.')
    );
  }

  function footer() {
    var D = TR.DATA;
    return el('footer', { class: 'foot' },
      el('p', null,
        el('b', { text: 'Earlylight' }),
        ' — a token launch radar. Built from the DefiLlama protocol index snapshot of ' + D.as_of +
        ' (' + (D.board_size + D.live_total + D.set_asides.length) + ' protocols). Implied value is a model of what a launch could price at, ' +
        'not a forecast and not financial advice. No row was placed by hand, and no name is special-cased: ' +
        'change the snapshot and the whole board moves.'
      )
    );
  }

  TR.miragesPanel = miragesPanel;
  TR.modelPanel = modelPanel;
  TR.footer = footer;
})();
