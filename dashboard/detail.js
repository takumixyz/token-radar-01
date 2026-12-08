// Earlylight's detail drawer: one protocol's model, receipt, grade and farm plan.
(function () {
 'use strict';

 var el = TR.el;
 var fmt = TR.fmt;

 /** A drawer section: its heading over its children. */
 function section(title, kids) { return el.apply(null, ['section', { class: 'detail-section' }, el('h3', { text: title })].concat(kids)); }

 function eqRow(label, value, total) {
  return el('div', total ? { class: 'total' } : null, el('span', { text: label }), el('b', { text: value }));
 }

 function detail(row) {
  var D = TR.DATA;
  var g = TR.gradeOf(row, D.model, D.grade_bands);
  var peers = (D.peers_by_category && D.peers_by_category[row.category === null ? '(none)' : row.category]) || [];
  var steps = TR.farmSteps(row);
  var h = TR.headlineOf(row, D.model);
  var checked = Math.abs(h.headline - row.implied_value_usd) <= Math.max(2, row.implied_value_usd * 0.002);
  var dialog = el('dialog', { class: 'detail', 'aria-label': row.name + ' detail' },
   el('div', { class: 'detail-head' },
    el('div', null,
     el('span', { class: 'sub', text: 'Rank #' + row.rank + (row.watchlist ? ' · watchlist' : ' · early') + ' · ' + (row.category || 'Other') }),
     el('h2', { text: row.name }),
     el('p', { class: 'sub', text: row.chains && row.chains.length ? row.chains.join(', ') : 'chain not recorded' })
    ),
    el('button', { class: 'close', type: 'button', text: 'Close', 'aria-label': 'Close detail', onclick: function () { dialog.close(); } })
   ),
   section('The model', [
    el('div', { class: 'equation' },
     eqRow('TVL', fmt.usd(row.tvl_usd)), eqRow('Category multiple', fmt.mult(row.multiple)),
     eqRow('Growth multiplier', fmt.mult(row.growth_multiplier)), eqRow('Maturity multiplier', fmt.mult(row.maturity_multiplier)),
     eqRow('Model price', fmt.usd(row.point_value_usd)),
     eqRow('Evidence discount', Math.round(row.doubt * 100) + '% of the way to the low end (' + row.backing + (row.backing === 1 ? ' comparable' : ' comparables') + ')'),
     eqRow('Implied value', fmt.usd(row.implied_value_usd), true),
     eqRow('Implied range', fmt.usd(row.implied_low_usd) + ' to ' + fmt.usd(row.implied_high_usd)),
     eqRow('7d change', row.change_7d === null ? 'not reported' : fmt.pct(row.change_7d)), eqRow('Age', row.age_days === null ? 'not recorded' : fmt.age(row.age_days))
    ),
    TR.note( checked
     ? 'Checked in this page: the factors above recompute to the model price, and the discount — doubt = ' + D.model.shrink_prior + ' / (comparables + ' + D.model.shrink_prior + ') — slides it toward the range\u2019s low end to the implied value, within the printed factors\u2019 rounding.'
     : 'The page\u2019s recomputation differs from the board figure by more than the printed factors\u2019 rounding; the board figure is the one the model wrote.')
   ]),
   section('Receipt: where every figure came from', [
    el('div', { class: 'equation' },
     eqRow('tvl_usd', fmt.usd(row.tvl_usd)), eqRow('change_7d', row.change_7d === null ? 'not reported — growth counts as flat' : fmt.pct(row.change_7d)),
     eqRow('listed_at', row.listed_at === null || row.listed_at === undefined ? 'not recorded — age counts as ' + D.model.unknown_age_days + ' days' : row.listed_at + ' — ' + fmt.age(row.age_days) + ' with no token'),
     eqRow('category', row.category || 'none recorded'), eqRow('chains', row.chains && row.chains.length ? row.chains.join(', ') : 'not recorded'),
     eqRow('peers pricing it', peers.length === 0 ? 'none — the global median prices this row' : peers.map(function (p) { return p.name + ' ' + fmt.mult(p.multiple); }).join(', ')),
     eqRow('token record', 'mcap_usd, gecko_id, symbol all absent — pre-token')
    ),
    TR.note( 'Every input above is read from this protocol\u2019s own record in the snapshot of ' + D.as_of + '; the model adds no figure of its own, so any number on this page traces back to the field it came from.')
   ]),
   section('Confidence: grade ' + row.grade + ', ' + row.confidence + ' of 100', [
    el('div', { class: 'equation' },
     eqRow('Evidence (' + row.backing + (row.backing === 1 ? ' comparable' : ' comparables') + ')', g.evidence + ' pts'),
     eqRow('Range tightness', g.range + ' pts'), eqRow('Data completeness', g.data + ' pts'),
     eqRow('Record length', g.record + ' pts'),
     eqRow('Confidence', row.confidence + ' of 100', true)
    ),
    TR.note(
     'Evidence is ' + TR.confOf(row.backing) + '. The grade judges the evidence behind the price, not the protocol: ' +
     'a low grade means the price rests on little, not that the launch will be small. The weights and the letters\u2019 quartile cutoffs are published in the model panel below the board.'
    )
   ]),
   section('Comparables', [
    peers.length === 0
     ? TR.note( 'No live protocol prices this category in the snapshot, so the global median is used.')
     : el('div', null,
       el('div', { class: 'peers' }, peers.map(function (p) {
        return el('div', { class: 'peer' }, el('span', { text: p.name }), el('b', { text: fmt.mult(p.multiple) }));
       })),
       row.backing > peers.length ? TR.note( 'The five largest of ' + row.backing + ' live protocols pricing this category.') : null
      )
   ]),
   section('Farm plan', [
    el('ol', { class: 'steps' }, steps.map(function (s) { return el('li', null, el('b', { text: s })); })),
    TR.note( 'Generated from this protocol\u2019s category, chains, TVL, age and seven-day move. A launch can be delayed, priced lower or cancelled; never farm with money you cannot leave in place.')
   ])
  );
  dialog.addEventListener('close', function () { if (TR.state.selected === row.slug) { TR.state.selected = null; TR.writeHash(); TR.render(); } });
  return dialog;
 }

 function openDetail(slug) {
  var row = TR.DATA.rows.find(function (r) { return r.slug === slug; });
  if (!row) return;
  TR.state.selected = slug;
  TR.writeHash();
  TR.render();
 }

 TR.detail = detail;
 TR.openDetail = openDetail;
})();
