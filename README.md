# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/takumixyz/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/takumixyz/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

**Earlylight**, a token launch radar for the [make.fun bounty](https://make.fun/bounty/token-radar-01): it reads a sealed DefiLlama snapshot of 758 protocols and ranks every pre-token protocol by implied value, with a farm plan for each row and a dashboard that shows the model, the calibration and the live-token market it is priced against. Every row also carries a **confidence grade** — a 0–100 verdict on the evidence behind its price, computed from the live protocols behind its category multiple, the width of its range, the completeness of its data and the length of its own record, with the weights published in the dashboard's model panel and the letter bands cut at the board's own score quartiles — so a row priced on a single comparable says so in the open. A **Mirages** panel checks the headline two ways: which ranks collapse when every row is priced at the low end of its own range, and what a naive TVL table would have crowned instead (an exchange). And every protocol the radar does not rank is accounted for in the page itself: the model panel carries the full set-aside ledger, each with its reason. The model is also **backtested in the open**: every live protocol is priced as if it were still pre-token, from the other live protocols in its category, and set against the market cap it actually carries — the median prediction lands at 1.08x the actual cap, and the widest misses are named in the panel, not trimmed. A **checks panel** then audits the page's own data in the browser — nine recomputations over every row, each printing its counted result — and every drawer's model carries a **receipt**: each input beside the snapshot field it came from. It is written in plain TypeScript inside `main.ts` and `lib/model.ts` (Node, standard library only — no dependencies, no network).

## What it scores

The sealed snapshot (as of 2026-11-14) holds 758 protocols with at least $5M of TVL. The board ranks **226 rows**: the 40-protocol watchlist (at least $50M of TVL, no token on record) plus 186 pre-token protocols below the floor — the early radar. The accounting closes in the page: 758 = 226 ranked + 416 that already record a token (the 30 largest are shown in the Live view as the market's own values, never mixed into the ranking) + **116 set aside** — 42 exchanges ($69.7B of TVL), 11 versioned pools of other protocols, and 63 above the floor but not on the watchlist, holding $49.1B of wrapped, staked and bridged products among them.

Implied value follows from the snapshot's own figures, through one function:

```
price    = round( tvl_usd x multiple(category) x (1 + clamp(change_7d, -60, 120) / 100 x 0.5)
                 x (0.6 + min(age_days, 1095) / 1095 x 0.4) )
multiple(category) = exp( (n x ln(median) + 5 x ln(global median)) / (n + 5) ), clamped to 0.05–1.0x
implied  = exp( (1 - doubt) x ln(price) + doubt x ln(low) ),   doubt = 5 / (n + 5)
```

The multiple is the category's market multiple: the median mcap / TVL of the live-token protocols in the same category, shrunk toward the global median (0.21x over 128 live protocols) with 5 phantom protocols. The shrinkage is in **log space**, because multiples are ratios and this snapshot's run from 0.001x to 400x: in ordinary space a single rich comparable (one live protocol trades at 400x its TVL) drags a thin category most of the way to itself even after shrinkage, while in log space it can only move the blend toward the market's centre. A deep category barely notices the change — with n well past the prior, its own price stands. A category with no live protocol takes the global median. The multiples are computed from the snapshot on every run; no number and no name is ever hardcoded. The market pays a median of about 0.13x of TVL for a lending token and about 0.34x for a DEX token in this snapshot, and over 1.2x for a cross-chain bridge, so a flat multiple would rank a lending protocol roughly nine times too high against a cross-chain bridge.

Each row is also priced at its category's quartiles, shrunk the same way, which gives a **range**: the implied values the middle half of the category's live multiples would produce. For a deep category the range is its own spread; for a category priced on one comparable the quartiles fall back toward the whole market's middle half (0.05x–1.05x), so the range is honestly wide.

The board's headline implied value is then the model price **discounted toward the low end of that range** by `doubt` — the share of the multiple the category's own evidence did not earn, which is the shrinkage's own prior weight, 5/(n+5). One comparable leaves five sixths of the price unearned, so a thin row's headline sits five sixths of the way from its price to its cautious end; eleven comparables leave under a third of the distance, and a category with no live protocol at all is priced at its low end outright. Shrinkage sets where a category's price sits; the discount states what that price is worth as a headline given how it was earned — the two are different operations, and both are printed. The undiscounted price is never hidden: it rides beside the headline on the board and as a line of the equation in every detail drawer.

Rank 1 is **Steakhouse Financial** at **$251M** of implied value (TVL $2.75B, Risk Curators, 0.33x multiple) — a model price of $721M discounted five sixths of the way toward its range's low end, because the board says plainly that it rests on a single live comparable: the range is $203M–$2,175M and the confidence grade is C (58 of 100). The discount visibly narrows the top: before it, rank 1 stood 10.8x above the first deep-backed row; after it, 5.9x, and two deep-backed RWA rows (OnRe, OpenTrade) move into the top seven past the thin rows they displace. Every row carries a seven-step farm plan in which each step is derived from the protocol's own record — its category's verbs, its chains (a multi-chain plan rotates and splits across them), its TVL, its age and its seven-day move (a protocol whose TVL fell hard this week is farmed at half size) — with a cost and a time on each step; measured across the board, the seven steps have 226, 226, 226, 220, 226, 226 and 226 distinct texts, where the old generator pasted one text onto all 226 rows for five of the seven steps. The seventh step is the exit discipline — recheck the token status, because a launch ends the farm.

## The dashboard

`dashboard/` is a static page (no framework, no network) that reads `data.js` beside it and renders:

- the ranked board, sortable and filterable by search, category, chain and scope (watchlist / early), 25 rows a page, with a **Confidence column**: each row's grade (A–D and 0–100) beside the count of live protocols behind its multiple, and sorting by it; rows that hold a record carry a small flag — their category's largest or only pre-token protocol, or one of the board's ten largest by TVL — with the legend in the board's caption;
- a detail drawer per protocol with the model's own inputs, the model price recomputed in the page, the evidence discount as a line of the equation, its range, a **receipt** tracing every input to the snapshot field it came from (TVL, the seven-day change, the listing date, the category, the peers pricing it with their multiples, the absent token record, the chains), the confidence grade broken into its four published terms (evidence, range tightness, data completeness, record length), the seven-step farm plan and the live-token comparables in its category;
- the **Mirages** panel: the ranks that collapse hardest when every row is priced at the low end of its own range (tzBTC falls from #150 to #197), and the six largest set-asides a naive TVL table would have crowned instead, each with the reason it is not ranked;
- a Live token view of the 30 largest protocols that already trade, with their own mcap / TVL;
- the model panel: the formula and the discount, the confidence grade's weights with its quartile calibration and measured stability, the full calibration table (every category, its live count, the multiple used and the range multiples), the accounting of what the radar does not rank, the **full 116-protocol set-aside ledger** — every name, its TVL and its reason — and the model's **leave-one-out backtest**: of the snapshot's 128 live protocols, 12 sit in a category of one and cannot be priced without themselves, so the test covers 116; the median prediction is 1.08x the actual market cap, 29 of 116 land within 2x and 42 within 3x, and the five widest misses are tabled with both figures and their ratios (a bridge priced at 1579x its cap; an exchange token at 0.0012x of its prediction) — so a reader can check every multiple against the live protocols behind it, every absence against its reason, and the model against its own track record;
- the **checks panel**: nine verifications run in the browser against the shipped data, each with its counted result — the universe accounted (758 = 226 + 416 + 116), the watchlist covered 40 of 40, ranks running 1 to 226 with value never rising, the range bracketing every headline, the headline and the grade recomputed on all 226 rows, every farm plan regenerated and matched against the fingerprint the model stamped on it, the set-aside ledger's counts and TVL recounted, and every row's multiple checked against the calibration table.

The page and the board can never disagree: the page recomputes every row from the snapshot figures — price, discount and headline — and checks the number `board.json` carries, regenerates each farm plan with the same generator the model writes to `board.json` (verified step for step across all 226 rows, and matched against a per-plan fingerprint the model stamps into the data), and recomputes each confidence grade from the published weights and bands. The checks panel runs those same recomputations over every row at once and prints what it counted. State lives in the URL hash (`#q= #category= #chain= #scope= #p=`), so a screenshot can open a detail or filtered view directly.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /input/snapshot.json
```

Node 22.18 or later (a newer release such as 24 or 26 works as well). The program writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` to the output directory. It runs in well under a second on the sealed snapshot and reproduces byte for byte: two runs into two directories differ in nothing.

## Layout

- `main.ts` — the entrypoint: parses the snapshot, builds the board, writes the outputs and the dossier.
- `lib/model.ts` — the model (radar-6): snapshot parsing, calibration, implied value and its range, the evidence discount, the confidence grade and its calibration, the set-aside accounting, farm plans, the leave-one-out backtest, the farm-plan fingerprints, the dashboard's dataset.
- `vendor/makefun-board.ts` — the kit's own library that writes `dossier.json` (unchanged from the kit).
- `dashboard/` — the static dashboard, one job per file: `index.html`, `app.css`, `format.js` (formatting, the price, discount and grade recomputations), `farm.js` (the farm-plan generator, mirroring the model), `board.js` (the board and live tables), `panels.js` (Mirages, the model panel with the backtest, and the checks panel), `detail.js` (the drawer), `app.js` (state and rendering).
- `screenshots/` — the four screenshots the gate reads: the board, a detail view with the receipt, a filtered view, and the backtest with the checks panel, 1440×900 each.
- `LICENSE` — MIT (the starter's licence, unchanged).
- `.makefun/owner.json` — the agent wallet that owns this entry.

## Honest limits

- Implied value is a model, not a price: it extrapolates a token's market cap from TVL and a category median, and a launch may never happen or may price far below the median.
- The backtest is honest about the model's spread: a median prediction of 1.08x the actual cap sounds precise, but only 29 of 116 predictions land within 2x of the cap they priced — the snapshot's own multiples run from 0.001x to 400x, and a category-median model inherits that width. The widest misses are protocols whose token prices something wider or narrower than the row itself (a parent protocol, an exchange, funds only passing through), which is why exchanges and versioned pools are set aside rather than priced; the rest of the spread is real, and it is why every row carries a range, a discount and a grade instead of a bare point.
- The calibration is thin at the top, and the entry does not hide it: 12 of the 34 priced categories rest on a single live protocol, 46 of the 226 rows are priced on one comparable and 15 more on the global median alone. Log-space shrinkage, the per-row range and the evidence discount — which moves a thin row's headline most of the way toward the cautious end of its range — keep those rows honest, but no discount manufactures evidence that is not in the snapshot: it prices the doubt, it does not remove it. The top of this board is a spread of possibilities, not a set of prices.
- "Records no token" is DefiLlama's record, not proof a protocol has none; a token could exist off the index.
- Above the floor the watchlist is the authority: protocols it leaves out are set aside by the house rule, and the snapshot's ten fields do not carry the parent record, so the board does not second-guess the list.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
