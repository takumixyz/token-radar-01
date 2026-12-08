// Earlylight's farm-plan generator: the same derivation lib/model.ts writes to board.json,
// step for step and word for word, each step derived from the protocol's own record.
(function () {
 'use strict';

 // The category's verbs, one row per kind of protocol: key words (! first = must be
 // absent), action template, weekly action, hold reason, claim page. First match wins.
 var VERBS = [
  [['lend', 'cdp', 'collateral'], 'Supply ${capital} of USDC to ${name} on ${chain} and keep the position open.', 'a deposit, a borrow or a repayment', 'steady supply across snapshots is what lending points programmes count'],
  [['dex', 'yield', 'leveraged farm'], "Provide ${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.", 'a swap or a small liquidity top-up', 'liquidity that stays through volatile weeks is what DEX programmes reward'],
  [['bridge'], 'Bridge ${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.', 'one transfer across the bridge', 'funds that stay on the far side count for more than funds that bounce straight back'],
  [['staking', 'restak'], "Stake ${capital} of the chain's staking asset through ${name} and keep the receipt.", 'a stake, an unstake or a rewards claim', 'an unbroken stake is the record staking programmes read', 'staking page'],
  [['perpetual', 'derivative'], 'Deposit ${capital} of USDC as margin on ${name} and open one small hedge.', 'one small trade or a margin top-up', 'margin that stays open reads as a trader, not a passer-by', 'rewards page'],
  [['prediction'], 'Fund ${capital} and place one market position on ${name}.', 'one position in an open market'],
  [['curator', 'allocator', 'risk'], 'Deposit ${capital} into a ${name} vault on ${chain} and keep the shares.', 'a vault deposit or a withdrawal', 'vault shares held across snapshots are what curator programmes count', 'vault page'],
  [['stable'], 'Mint or deposit ${capital} of the stable asset through ${name} on ${chain}.', 'a mint, a redemption or a deposit'],
  [['rwa'], "Mint ${capital} of the protocol's yield asset on ${chain} and hold it.", 'a mint or a transfer of the yield asset'],
  [['insurance'], 'Buy ${capital} of cover from ${name} on ${chain} and keep the policy.', 'a cover purchase or a renewal'],
  [['basis'], "Deposit ${capital} of USDC into ${name}'s basis position on ${chain} and keep it open.", 'a deposit or a rebalance of the basis position'],
  [['chain', '!cross'], 'Use ${name} on ${chain} with ${capital} and keep the position active.'],
 ];
 var PLAIN_ACTION = 'Deposit ${capital} of USDC into ${name} on ${chain} and keep the position open.';
 var PLAIN_WEEKLY = 'a deposit, a withdrawal or a vote';
 var PLAIN_HOLD = 'a position held through several snapshots reads as a user, not a passer-by';
 var PLAIN_CLAIM = 'points or rewards page';

 /** The VERBS row a protocol's category picks, or null when no row's words appear in it. */
 function verbRow(p) {
  var c = (p.category || '').toLowerCase();
  for (var i = 0; i < VERBS.length; i++) {
   var hit = false;
   var blocked = false;
   VERBS[i][0].forEach(function (k) {
    if (k.charAt(0) === '!') { if (c.indexOf(k.slice(1)) >= 0) blocked = true; }
    else if (c.indexOf(k) >= 0) hit = true;
   });
   if (hit && !blocked) return VERBS[i];
  }
  return null;
 }

 /** An action template with its ${capital}, ${name} and ${chain} filled from the record. */
 function fill(t, p, capital, chain) {
  return t.split('${capital}').join('$' + capital).split('${name}').join(p.name).split('${chain}').join(chain);
 }

 function actionFor(p, capital, chain) {
  var row = verbRow(p);
  return fill(row ? row[1] : PLAIN_ACTION, p, capital, chain);
 }
 function weeklyFor(p) { var row = verbRow(p); return row && row[2] ? row[2] : PLAIN_WEEKLY; }
 function holdReasonFor(p) { var row = verbRow(p); return row && row[3] ? row[3] : PLAIN_HOLD; }
 function claimPageFor(p) { var row = verbRow(p); return row && row[4] ? row[4] : PLAIN_CLAIM; }

 function agePhrase(age) {
  if (age === null || age === undefined) return null;
  if (age < 365) return age + ' days';
  return (age / 365).toFixed(1) + ' years';
 }
 function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
 function capitalFor(p) {
  if (p.tvl_usd >= 5e9) return 250;
  if (p.tvl_usd >= 1e9) return 150;
  if (p.tvl_usd >= 1e8) return 100;
  return 50;
 }
 function holdDaysFor(age) {
  if (age === null || age === undefined) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
 }
 function stepText(step) {
  var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
  if (s.length > 600) s = s.slice(0, 596) + '...';
  if (s.length < 20) s = s + " Hold the position and check the protocol's own page.";
  return s;
 }

 function farmSteps(p) {
  var chain = chainOf(p);
  var capital = capitalFor(p);
  var age = p.age_days;
  var hasAge = age !== null && age !== undefined;
  var hold = holdDaysFor(age);
  var ageText = agePhrase(age);
  var multi = p.chains && p.chains.length >= 2;
  var growth = p.change_7d;
  var hasGrowth = growth !== null && growth !== undefined;

  var setup = multi
   ? 'Use a fresh wallet that holds only the funds you plan to farm, bridge what you need to ' + chain + ', and keep the seed phrase offline. ' + p.name + ' runs on ' + p.chains.length + ' chains, so note which chain each position sits on.'
   : p.chains && p.chains.length === 1
    ? 'Use a fresh wallet on ' + chain + ' that holds only the funds you plan to farm ' + p.name + ' with, and keep its seed phrase offline.'
    : 'Use a fresh wallet that holds only the funds you plan to farm ' + p.name + ' with, and keep its seed phrase offline.';
  var setupAge =
   hasAge && age < 180
    ? ' ' + p.name + ' has run only ' + ageText + ' with no token, so expect its points rules to change as it matures.'
    : hasAge && age >= 730
     ? ' ' + p.name + ' has run ' + ageText + ' with no token, so its rules are settled and a standard setup is enough.'
     : '';

  var weekly = 'Make one qualifying action each week on ' + p.name + ' \u2014 ' + weeklyFor(p) + ' \u2014 so the wallet shows steady use, not one burst.';
  if (multi) weekly += ' Rotate it between ' + p.chains[0] + ' and ' + p.chains[1] + ' on alternate weeks.';
  if (hasGrowth && growth <= -20) weekly += ' Its TVL fell ' + Math.abs(Math.round(growth)) + '% this week, so halve the weekly size until it steadies.';
  else if (hasGrowth && growth >= 40) weekly += ' Its TVL grew ' + Math.round(growth) + '% this week; keep the size steady rather than chasing the move.';

  var holdText =
   'Hold the position for at least ' + hold + ' days, so it is counted in about ' + Math.max(1, Math.round(hold / 7)) + ' weekly snapshots: ' + holdReasonFor(p) + '.' +
   (ageText !== null ? ' ' + p.name + ' has run ' + ageText + ' with no token.' : '');

  var exit;
  if (!hasAge) {
   exit = {
    text: 'Recheck whether ' + p.name + ' records a token every month: if it does, stop opening new positions and claim only from the link the protocol itself publishes.',
    cost: 'no fee to check', time: '5 minutes a month'
   };
  } else if (age < 180) {
   exit = {
    text: p.name + ' has run only ' + ageText + ' with no token, and young protocols can launch with little warning: recheck its token status every two weeks, and stop opening new positions the moment one appears.',
    cost: 'no fee to check', time: '5 minutes every two weeks'
   };
  } else if (age >= 1095) {
   exit = {
    text: p.name + ' has run ' + ageText + ' with no token, far longer than most: recheck monthly, and treat any token announcement as the end of the farm \u2014 stop opening positions and claim only from the protocol\'s own link.',
    cost: 'no fee to check', time: '5 minutes a month'
   };
  } else {
   exit = {
    text: p.name + ' has run ' + ageText + ' with no token: recheck its token status every month, and if a token appears, stop opening new positions and claim only from the link the protocol itself publishes.',
    cost: 'no fee to check', time: '5 minutes a month'
   };
  }

  return [
   {
    text: setup + setupAge,
    cost: multi ? 'about $6 of gas and bridge fees for the first transactions' : 'under $3 of gas for the first transaction', time: multi ? '10 minutes' : '5 minutes',
   },
   {
    text: actionFor(p, capital, chain) + (multi ? ' It also runs on ' + p.chains[1] + ', so the position can be split across both chains.' : ''),
    cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', time: '15 minutes to set up',
   },
   {
    text: weekly,
    cost: (p.category || '').toLowerCase().indexOf('bridge') >= 0 ? 'about $4 of bridge and gas fees a week' : 'about $2 of gas a week', time: '10 minutes a week',
   },
   {
    text: holdText,
    cost: 'the $' + capital + ' stays in the position', time: hold + ' days',
   },
   {
    text: "Before you withdraw, open " + p.name + "'s own " + claimPageFor(p) + ' from inside its app on ' + chain + ' \u2014 never from a search result, an ad or a message \u2014 and claim only from the link it publishes.',
    cost: 'no fee to check, and never pay to claim', time: '10 minutes',
   },
   {
    text:
     "Write the wallet, the dates and every transaction in a farm log, and note " + p.name + "'s TVL on the day you enter (" + TR.fmt.usd(p.tvl_usd) + ') so you can show the position predates any points snapshot.' +
     (multi ? ' Keep one line per chain; ' + p.name + ' runs on ' + p.chains.length + '.' : ''),
    cost: 'nothing but the log', time: '5 minutes',
   },
   exit,
  ].map(stepText);
 }

 TR.farmSteps = farmSteps;
})();
