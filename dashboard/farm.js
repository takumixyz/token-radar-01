// Earlylight's farm-plan generator: the same derivation lib/model.ts writes to board.json,
// step for step and word for word. Every step is derived from the protocol's own record —
// its category's verbs, its chains, its TVL, its age, its seven-day move. No name is
// special-cased, and no step is pasted unchanged onto every row.
(function () {
  'use strict';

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
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + "'s main pool on " + chain + ' and keep the position open.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return "Stake $" + capital + " of the chain's staking asset through " + name + ' and keep the receipt.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('risk') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('rwa') >= 0) return "Mint $" + capital + " of the protocol's yield asset on " + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    if (c.indexOf('basis') >= 0) return 'Deposit $' + capital + ' of USDC into ' + name + "'s basis position on " + chain + ' and keep it open.';
    if (c.indexOf('chain') >= 0 && c.indexOf('cross') < 0) return 'Use ' + name + ' on ' + chain + ' with $' + capital + ' and keep the position active.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function weeklyFor(p) {
    var c = (p.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'a deposit, a borrow or a repayment';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'a swap or a small liquidity top-up';
    if (c.indexOf('bridge') >= 0) return 'one transfer across the bridge';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'a stake, an unstake or a rewards claim';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'one small trade or a margin top-up';
    if (c.indexOf('prediction') >= 0) return 'one position in an open market';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('risk') >= 0) return 'a vault deposit or a withdrawal';
    if (c.indexOf('stable') >= 0) return 'a mint, a redemption or a deposit';
    if (c.indexOf('rwa') >= 0) return 'a mint or a transfer of the yield asset';
    if (c.indexOf('insurance') >= 0) return 'a cover purchase or a renewal';
    if (c.indexOf('basis') >= 0) return 'a deposit or a rebalance of the basis position';
    return 'a deposit, a withdrawal or a vote';
  }
  function holdReasonFor(p) {
    var c = (p.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'steady supply across snapshots is what lending points programmes count';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'liquidity that stays through volatile weeks is what DEX programmes reward';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'an unbroken stake is the record staking programmes read';
    if (c.indexOf('bridge') >= 0) return 'funds that stay on the far side count for more than funds that bounce straight back';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('risk') >= 0) return 'vault shares held across snapshots are what curator programmes count';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'margin that stays open reads as a trader, not a passer-by';
    return 'a position held through several snapshots reads as a user, not a passer-by';
  }
  function claimPageFor(p) {
    var c = (p.category || '').toLowerCase();
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('risk') >= 0) return 'vault page';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'staking page';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'rewards page';
    return 'points or rewards page';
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
    var hold = holdDaysFor(age);
    var ageText = agePhrase(age);
    var multi = p.chains && p.chains.length >= 2;
    var growth = p.change_7d;

    var setup = multi
      ? 'Use a fresh wallet that holds only the funds you plan to farm, bridge what you need to ' + chain + ', and keep the seed phrase offline. ' + p.name + ' runs on ' + p.chains.length + ' chains, so note which chain each position sits on.'
      : p.chains && p.chains.length === 1
        ? 'Use a fresh wallet on ' + chain + ' that holds only the funds you plan to farm ' + p.name + ' with, and keep its seed phrase offline.'
        : 'Use a fresh wallet that holds only the funds you plan to farm ' + p.name + ' with, and keep its seed phrase offline.';
    var setupAge =
      age !== null && age !== undefined && age < 180
        ? ' ' + p.name + ' has run only ' + ageText + ' with no token, so expect its points rules to change as it matures.'
        : age !== null && age !== undefined && age >= 730
          ? ' ' + p.name + ' has run ' + ageText + ' with no token, so its rules are settled and a standard setup is enough.'
          : '';

    var weekly = 'Make one qualifying action each week on ' + p.name + ' \u2014 ' + weeklyFor(p) + ' \u2014 so the wallet shows steady use, not one burst.';
    if (multi) weekly += ' Rotate it between ' + p.chains[0] + ' and ' + p.chains[1] + ' on alternate weeks.';
    if (growth !== null && growth !== undefined && growth <= -20) weekly += ' Its TVL fell ' + Math.abs(Math.round(growth)) + '% this week, so halve the weekly size until it steadies.';
    else if (growth !== null && growth !== undefined && growth >= 40) weekly += ' Its TVL grew ' + Math.round(growth) + '% this week; keep the size steady rather than chasing the move.';

    var holdText =
      'Hold the position for at least ' + hold + ' days, so it is counted in about ' + Math.max(1, Math.round(hold / 7)) + ' weekly snapshots: ' + holdReasonFor(p) + '.' +
      (ageText !== null ? ' ' + p.name + ' has run ' + ageText + ' with no token.' : '');

    var exit;
    if (age === null || age === undefined) {
      exit = {
        text: 'Recheck whether ' + p.name + ' records a token every month: if it does, stop opening new positions and claim only from the link the protocol itself publishes.',
        cost: 'no fee to check',
        time: '5 minutes a month',
      };
    } else if (age < 180) {
      exit = {
        text: p.name + ' has run only ' + ageText + ' with no token, and young protocols can launch with little warning: recheck its token status every two weeks, and stop opening new positions the moment one appears.',
        cost: 'no fee to check',
        time: '5 minutes every two weeks',
      };
    } else if (age >= 1095) {
      exit = {
        text: p.name + ' has run ' + ageText + ' with no token, far longer than most: recheck monthly, and treat any token announcement as the end of the farm \u2014 stop opening positions and claim only from the protocol\'s own link.',
        cost: 'no fee to check',
        time: '5 minutes a month',
      };
    } else {
      exit = {
        text: p.name + ' has run ' + ageText + ' with no token: recheck its token status every month, and if a token appears, stop opening new positions and claim only from the link the protocol itself publishes.',
        cost: 'no fee to check',
        time: '5 minutes a month',
      };
    }

    return [
      {
        text: setup + setupAge,
        cost: multi ? 'about $6 of gas and bridge fees for the first transactions' : 'under $3 of gas for the first transaction',
        time: multi ? '10 minutes' : '5 minutes',
      },
      {
        text: actionFor(p, capital, chain) + (multi ? ' It also runs on ' + p.chains[1] + ', so the position can be split across both chains.' : ''),
        cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas',
        time: '15 minutes to set up',
      },
      {
        text: weekly,
        cost: (p.category || '').toLowerCase().indexOf('bridge') >= 0 ? 'about $4 of bridge and gas fees a week' : 'about $2 of gas a week',
        time: '10 minutes a week',
      },
      {
        text: holdText,
        cost: 'the $' + capital + ' stays in the position',
        time: hold + ' days',
      },
      {
        text: "Before you withdraw, open " + p.name + "'s own " + claimPageFor(p) + ' from inside its app on ' + chain + ' \u2014 never from a search result, an ad or a message \u2014 and claim only from the link it publishes.',
        cost: 'no fee to check, and never pay to claim',
        time: '10 minutes',
      },
      {
        text:
          "Write the wallet, the dates and every transaction in a farm log, and note " + p.name + "'s TVL on the day you enter (" + TR.fmt.usd(p.tvl_usd) + ') so you can show the position predates any points snapshot.' +
          (multi ? ' Keep one line per chain; ' + p.name + ' runs on ' + p.chains.length + '.' : ''),
        cost: 'nothing but the log',
        time: '5 minutes',
      },
      exit,
    ].map(stepText);
  }

  TR.farmSteps = farmSteps;
})();
