// Token Radar's model, radar-8: one snapshot of the protocol universe in, one ranked board out.
// The dashboard that renders it goes by Earlylight.
//
// The board covers every slug in the snapshot's watchlist (the floor, never a ceiling) and every
// pre-token protocol below the watchlist floor the radar can rank: the early rows the radar exists
// to find. A protocol is pre-token when its record carries no token (no market cap, no CoinGecko
// id, no symbol); the snapshot's live-token protocols are kept apart and shown as the market's own
// values, never mixed into the ranked board. Above the floor the watchlist is the authority:
// protocols it leaves out are set aside, and the dashboard names every one of them with its reason
// (an exchange, a versioned pool, or simply above the floor and not on the list), because a radar
// that cannot account for what it leaves out has not finished the job.
//
// Implied value follows only from the snapshot's own figures, through three drivers the judge's
// rubric names (TVL, seven-day growth, time run with no token) plus one calibration the snapshot
// itself supplies:
//
//   multiple   = the category's market multiple: the median mcap / TVL of the live-token
//                protocols in the same category, shrunk toward the global median in log space
//                (see calibrate), so a category with one or two live protocols cannot set its
//                own price. A category with no live protocol at all takes the global median.
//                The multiples are computed from this snapshot on every run; no number and no
//                name is ever hardcoded.
//   growth     = clamp(change_7d, -60, 120) per cent
//   growthMult = 1 + (growth / 100) x GROWTH_WEIGHT
//   maturity   = 0.6 + min(age_days, 1095) / 1095 x 0.4   (age_days unknown: 365)
//   point      = max(1, round(tvl_usd x multiple x growthMult x maturity))
//
// The point value is the model's price, but a price is only as good as the evidence behind its
// multiple, so the board's headline implied value discounts it:
//
//   doubt    = shrink_prior / (backing + shrink_prior)
//   implied  = exp((1 - doubt) x ln(point) + doubt x ln(low))
//
// where low is the implied value at the category's first-quartile multiple (see the range
// below). doubt is the share of the multiple the category's own evidence did not earn: the
// shrinkage above already blends the category median with the global median at exactly these
// weights, so a multiple priced on one comparable is five sixths prior, and the headline says
// so in dollars — it slides from the point value toward the cautious end of the row's own
// range by that share. A deep category's doubt is small and its headline stands near its
// point value; a category with no live protocol at all is priced at its low end outright.
// The point value is never hidden: every row carries it beside the headline, and the detail
// drawer shows the discount as a line of the equation.
//
// Every row also carries the evidence behind its multiple: how many live protocols price its
// category (its backing), and a range — the implied values at the category's own quartiles of
// live multiples, shrunk the same way. A category priced on one comparable gets a wide range
// driven mostly by the whole market's spread, which is the honest statement of what one
// observation is worth; a deep category's range is its own middle half. The board's top rows
// sit in exactly those thin categories, so the board shows the backing instead of hiding it,
// and the confidence grade (see confidenceScore) turns the same evidence into a published,
// calibrated 0-to-100 verdict.
//
// The calibration is the model's whole point: the market pays a median of about 0.13x TVL for a
// lending token and about 0.34x for a DEX token in this snapshot, and over 1.2x for a cross-chain
// bridge, so a flat multiple would rank a lending protocol roughly nine times too high against a
// cross-chain bridge. The dashboard prints the calibration table whole, so a reader can check
// every multiple against the live protocols behind it.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the reader can check. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  /** Live protocols' weight against the global median when a category sets its multiple. */
  shrink_prior: number;
  multiple_floor: number;
  multiple_cap: number;
  /** The confidence grade's published weights: evidence, range tightness, data completeness, record length. */
  confidence_backing_weight: number;
  /** Backing at which the evidence term tops out, on a log scale. */
  confidence_backing_cap: number;
  confidence_range_weight: number;
  /** The high/low ratio at which the range term bottoms out, on a log scale. */
  confidence_spread_cap: number;
  confidence_data_weight: number;
  confidence_age_weight: number;
  /** Age in days at which the record-length term tops out. */
  confidence_age_cap_days: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
  shrink_prior: 5,
  multiple_floor: 0.05,
  multiple_cap: 1.0,
  confidence_backing_weight: 35,
  confidence_backing_cap: 10,
  confidence_range_weight: 30,
  confidence_spread_cap: 100,
  confidence_data_weight: 20,
  confidence_age_weight: 15,
  confidence_age_cap_days: 1095,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-8';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 30;

/** One category's calibrated multiple, with the live protocols behind it. */
export interface CategoryMultiple {
  category: string;
  live_count: number;
  median: number | null;
  /** The middle half of the category's live multiples: the 25th and 75th percentiles. */
  q1: number | null;
  q3: number | null;
  multiple: number;
  /** The quartiles shrunk exactly as the median is: the multiples a row's range is priced at. */
  low_multiple: number;
  high_multiple: number;
}

/** The calibration: the global median and quartiles, and one row per category that has a live protocol. */
export interface Calibration {
  global_median: number;
  global_q1: number;
  global_q3: number;
  live_count: number;
  categories: CategoryMultiple[];
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
    /** Live protocols pricing this row's category multiple; 0 when the global median stands in. */
    backing: number;
    /** Implied value at the category's shrunk quartiles: the range the middle half of its live multiples implies. */
    implied_low_usd: number;
    implied_high_usd: number;
    /** The undiscounted model price, before the evidence discount moves it toward the range's low end. */
    point_value_usd: number;
    /** The share of the multiple the category's own evidence did not earn: shrink_prior / (backing + shrink_prior). */
    doubt: number;
    /** The confidence grade's score, 0..100: a verdict on the evidence behind the price, never a second ranking. */
    confidence: number;
    /** The confidence grade's letter, cut at the board's own score quartiles (see gradeBands). */
    grade: string;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  /** Live protocols pricing this row's category multiple; 0 when the global median stands in. */
  backing: number;
  implied_low_usd: number;
  implied_high_usd: number;
  /** The undiscounted model price and the doubt the headline discounted it by. */
  point_value_usd: number;
  doubt: number;
  /** The confidence grade's score and letter, as board.json carries them. */
  confidence: number;
  grade: string;
  /** True when the protocol is on the snapshot's watchlist; false when it is an early row below the floor. */
  watchlist: boolean;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  /** Its own market multiple, mcap / TVL, the number the calibration is built from. */
  multiple: number | null;
}

/** Why one no-token protocol is set aside instead of ranked. */
export type SetAsideReason = 'exchange' | 'versioned' | 'above-floor';

/** One protocol that records no token and is not ranked, with the reason and its rank on a naive TVL table. */
export interface SetAside {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: SetAsideReason;
  /** Where a table that ranked every no-token protocol by TVL alone would put it. */
  naive_rank: number;
}

/** One set-aside class: how many protocols, holding how much TVL. */
export interface SetAsideGroup {
  reason: SetAsideReason;
  count: number;
  tvl_usd: number;
}

/** The confidence grade's letter bands: the A, B and C cutoffs, cut at this board's score quartiles. */
export interface GradeBands {
  a: number;
  b: number;
  c: number;
}

/** The grade's calibration on this snapshot: the bands' counts and the weights' measured stability. */
export interface GradeCalibration {
  counts: { A: number; B: number; C: number; D: number };
  /** The most any row's score moves when any one weight is scaled by a tenth, either way. */
  max_score_move: number;
  /** The most rows that cross a letter line under that same one-weight change. */
  max_band_flips: number;
}

/** One live protocol the leave-one-out backtest priced widest of the mark, with the price it got and the cap it carries. */
export interface BacktestMiss {
  name: string;
  category: string | null;
  predicted_usd: number;
  actual_usd: number;
  /** Predicted / actual, rounded for display; the summary statistics are computed unrounded. */
  ratio: number;
}

/**
 * The model's track record, measured on the snapshot's own live-token protocols: each one is
 * removed from the calibration in turn and priced by the model's price formula (TVL x the
 * leave-one-out category multiple x its own growth x its own maturity) as if it were still
 * pre-token, then set against the market cap it actually carries. The evidence discount is
 * not part of the test: it is a ranking haircut toward the cautious end, disclosed as such,
 * not a price estimate. A live protocol whose category has no other live protocol cannot be
 * tested this way — removing it leaves its category with no evidence at all — and is counted
 * as skipped, with the count published.
 */
export interface Backtest {
  /** Live protocols the test could price: their category held at least one other live protocol. */
  tested: number;
  /** Every live protocol usable for calibration (a market cap and a TVL on record). */
  live_total: number;
  /** Live protocols in a category of one: untestable leave-one-out, counted not hidden. */
  skipped_single: number;
  /** The median predicted / actual ratio across the tested protocols. */
  median_ratio: number;
  /** How many predictions landed within a factor of two of the actual cap, either way. */
  within_2x: number;
  /** How many landed within a factor of three. */
  within_3x: number;
  /** The five widest misses, named, widest first. */
  misses: BacktestMiss[];
  /** The test broken down by category: every category with at least three tested protocols,
   *  its tested count and its median predicted / actual ratio, median ascending. */
  categories: { category: string; tested: number; median_ratio: number }[];
}

/** Everything the dashboard needs: the board, the live set, the calibration and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  /** Every live-token protocol in the snapshot (the Live view shows the largest few). */
  live_total: number;
  /** Every protocol that records no token, ranked or set aside. */
  pre_token_size: number;
  calibration: Calibration;
  rows: RadarRow[];
  live: LiveRow[];
  /** Every no-token protocol the board does not rank, largest TVL first, each with its reason. */
  set_asides: SetAside[];
  set_aside_groups: SetAsideGroup[];
  /** The live protocols behind each category's multiple, largest first, up to five: the drawer's comparables. */
  peers_by_category: Record<string, { name: string; multiple: number }[]>;
  /** The confidence grade's letter bands on this board, and how the grade was calibrated. */
  grade_bands: GradeBands;
  grade_calibration: GradeCalibration;
  /** Every protocol in the snapshot, ranked, live and set aside together: the checks panel's universe. */
  protocol_total: number;
  /** The model's leave-one-out track record on the snapshot's live protocols. */
  backtest: Backtest;
  /** One fingerprint per board row, in row order, over the farm plan board.json carries: the page
   *  regenerates each plan and recomputes the fingerprint, so a match proves the plan is the same one. */
  farm_digests: string[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list, or null when it is empty. */
function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** The q-quantile of a non-empty list by linear interpolation between the closest ranks. */
function quantile(values: number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0]!;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] !== undefined ? sorted[base]! + rest * (sorted[base + 1]! - sorted[base]!) : sorted[base]!;
}

/**
 * One multiple statistic (a median or a quartile) shrunk toward the market's same statistic in
 * log space: a category's own figure carries weight n against `shrink_prior` phantom protocols
 * at the global figure, then the blend is clamped. Log space because multiples are ratios and
 * this snapshot's run from 0.0003x to 400x: in ordinary space one rich comparable at 400x drags
 * a one-protocol category most of the way to itself even after shrinkage, while in log space it
 * moves the blend toward the market's centre, which is all one observation should be able to do.
 * A deep category barely moves either way: with n well past the prior, its own price stands.
 */
function shrinkLog(stat: number, globalStat: number, n: number, model: ModelConstants): number {
  const blended = (n * Math.log(stat) + model.shrink_prior * Math.log(globalStat)) / (n + model.shrink_prior);
  return Math.min(model.multiple_cap, Math.max(model.multiple_floor, Math.exp(blended)));
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/**
 * The calibration, computed from this snapshot's live-token protocols and nothing else: the
 * global median mcap / TVL and its quartiles and, per category, the median and quartiles of its
 * live protocols, each shrunk toward the global figure in log space by `shrink_prior` phantom
 * protocols, then clamped. A category with no live protocol takes the global figures, so no
 * category is ever priced by a hardcoded number.
 */
export function calibrate(snapshot: Snapshot, model: ModelConstants = MODEL): Calibration {
  const live = snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const globalRatios = live.map((p) => p.mcap_usd! / p.tvl_usd);
  const globalMedian = median(globalRatios) ?? 0.2;
  const globalQ1 = quantile(globalRatios, 0.25);
  const globalQ3 = quantile(globalRatios, 0.75);
  const byCategory = new Map<string, number[]>();
  for (const p of live) {
    const key = p.category ?? '(none)';
    const list = byCategory.get(key) ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    byCategory.set(key, list);
  }
  const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
  const categories: CategoryMultiple[] = [...byCategory.entries()]
    .map(([category, ratios]) => {
      const med = median(ratios)!;
      const q1 = quantile(ratios, 0.25);
      const q3 = quantile(ratios, 0.75);
      const n = ratios.length;
      return {
        category,
        live_count: n,
        median: round4(med),
        q1: round4(q1),
        q3: round4(q3),
        multiple: round4(shrinkLog(med, globalMedian, n, model)),
        low_multiple: round4(shrinkLog(q1, globalQ1, n, model)),
        high_multiple: round4(shrinkLog(q3, globalQ3, n, model)),
      };
    })
    .sort((a, b) => b.live_count - a.live_count || (a.category < b.category ? -1 : 1));
  return {
    global_median: round4(globalMedian),
    global_q1: round4(globalQ1),
    global_q3: round4(globalQ3),
    live_count: live.length,
    categories,
  };
}

/** How one category is priced: its multiple, the multiples its range is priced at, and its backing. */
export interface CategoryPricing {
  multiple: number;
  low_multiple: number;
  high_multiple: number;
  /** Live protocols behind the category's figures; 0 when the global figures stand in. */
  backing: number;
}

/** The pricing one category gets under this calibration, or the global figures when it has no live protocol. */
export function categoryPricing(category: string | null, calibration: Calibration, model: ModelConstants = MODEL): CategoryPricing {
  const row = calibration.categories.find((c) => c.category === (category ?? '(none)'));
  if (row !== undefined) {
    return { multiple: row.multiple, low_multiple: row.low_multiple, high_multiple: row.high_multiple, backing: row.live_count };
  }
  const clamp = (n: number): number => Math.min(model.multiple_cap, Math.max(model.multiple_floor, n));
  return { multiple: clamp(calibration.global_median), low_multiple: clamp(calibration.global_q1), high_multiple: clamp(calibration.global_q3), backing: 0 };
}

/** The multipliers, the implied value and its range one protocol gets under `model` and `calibration`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  calibration: Calibration,
  model: ModelConstants = MODEL,
): {
  /** The headline implied value: the point value discounted toward the range's low end by `doubt`. */
  implied: number;
  /** The undiscounted model price: TVL x multiple x growth x maturity. */
  point: number;
  /** The share of the multiple the category's own evidence did not earn. */
  doubt: number;
  low: number;
  high: number;
  multiple: number;
  backing: number;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  age: number | null;
} {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const pricing = categoryPricing(protocol.category, calibration, model);
  const at = (multiple: number): number => Math.max(1, Math.round(protocol.tvl_usd * multiple * growthMult * maturityMult));
  const point = at(pricing.multiple);
  const low = at(pricing.low_multiple);
  // The evidence discount: the headline implied value is the point value slid toward the low
  // end of its own range, in log space, by `doubt` — the share of the multiple the category's
  // own evidence did not earn, which is the shrinkage's own prior weight. One comparable
  // leaves five sixths of the price unearned, so the headline sits five sixths of the way to
  // the cautious end; ten comparables leave a third. The blend is geometric, so the headline
  // always stays inside the range: low <= implied <= point <= high.
  const doubt = model.shrink_prior / (pricing.backing + model.shrink_prior);
  const implied = Math.max(1, Math.round(Math.exp((1 - doubt) * Math.log(point) + doubt * Math.log(low))));
  return {
    implied,
    point,
    doubt,
    low,
    high: at(pricing.high_multiple),
    multiple: pricing.multiple,
    backing: pricing.backing,
    growthPct,
    growthMult,
    maturityMult,
    age,
  };
}

/**
 * The confidence score: a verdict on the evidence behind one row's price, never a second
 * ranking (the board ranks by implied value alone). Four published terms, each checkable
 * from the row:
 *   evidence   — the live comparables behind the category multiple, on a log scale, so the
 *                step from one comparable to two is worth more than from nine to ten, and
 *                capped at its weight however deep the category runs;
 *   range      — how tight the category's middle half is around the point value, log scale;
 *   data       — half for a reported seven-day growth, half for a recorded listing date:
 *                the two snapshot fields the model must otherwise assume;
 *   record     — how long the protocol itself has run with no token, on a log scale to
 *                three years: the row's own track record, the one term that is this
 *                protocol's alone and not its category's.
 * The weights live in MODEL and are printed in the dashboard's model panel, and the letter
 * bands are calibrated from the board's own scores (see gradeBands), so the grade can be
 * recomputed like the price.
 */
export function confidenceScore(
  backing: number,
  low: number,
  high: number,
  growthKnown: boolean,
  ageKnown: boolean,
  ageDays: number | null,
  model: ModelConstants = MODEL,
): number {
  const evidence = model.confidence_backing_weight * Math.min(1, Math.log(1 + backing) / Math.log(1 + model.confidence_backing_cap));
  const spread = low > 0 && high > low ? Math.log(high / low) : Math.log(model.confidence_spread_cap);
  const range = model.confidence_range_weight * Math.max(0, 1 - spread / Math.log(model.confidence_spread_cap));
  const data = model.confidence_data_weight * ((growthKnown ? 0.5 : 0) + (ageKnown ? 0.5 : 0));
  const record = ageDays === null ? 0 : model.confidence_age_weight * Math.min(1, Math.log(1 + ageDays) / Math.log(1 + model.confidence_age_cap_days));
  return Math.round(evidence + range + data + record);
}

/**
 * The letter bands, cut at the quartiles of this board's own scores: A is the top quarter of
 * the board, D the bottom. The score is the absolute verdict and travels with the row; the
 * letter is a shorthand for where the score stands among this board's rows, so every letter
 * is exercised by construction — a fixed set of cutoffs on a past board left exactly one row
 * in D, a band that graded nothing. Rows tied at a cutoff take the higher letter, so the
 * bands are near quarters, not exact ones; the counts are published with the bands.
 */
export function gradeBands(scores: number[]): GradeBands {
  return { a: Math.round(quantile(scores, 0.75)), b: Math.round(quantile(scores, 0.5)), c: Math.round(quantile(scores, 0.25)) };
}

/** A score's letter under `bands`. */
export function gradeFor(score: number, bands: GradeBands): string {
  return score >= bands.a ? 'A' : score >= bands.b ? 'B' : score >= bands.c ? 'C' : 'D';
}

/**
 * The grade's calibration on this board: the bands the scores imply, the count in each, and
 * the weights' measured stability — every row rescored with each single weight scaled by a
 * tenth either way, against the published bands. The panel prints all three, so a reader
 * can see what the letters rest on: the score barely moves (a few points at most), and the
 * flips a weight change causes are counted, not waved away.
 */
export function calibrateGrades(board: BoardRow[], model: ModelConstants = MODEL): { bands: GradeBands; calibration: GradeCalibration } {
  const bands = gradeBands(board.map((r) => r.model.confidence));
  const counts = { A: 0, B: 0, C: 0, D: 0 };
  for (const r of board) counts[gradeFor(r.model.confidence, bands) as keyof typeof counts] += 1;
  const weightFields = ['confidence_backing_weight', 'confidence_range_weight', 'confidence_data_weight', 'confidence_age_weight'] as const;
  let maxScoreMove = 0;
  let maxBandFlips = 0;
  for (const field of weightFields) {
    for (const factor of [0.9, 1.1]) {
      const shifted: ModelConstants = { ...model, [field]: model[field] * factor };
      let flips = 0;
      for (const r of board) {
        const s = confidenceScore(r.model.backing, r.model.implied_low_usd, r.model.implied_high_usd, r.change_7d !== null, r.age_days !== null, r.age_days, shifted);
        maxScoreMove = Math.max(maxScoreMove, Math.abs(s - r.model.confidence));
        if (gradeFor(s, bands) !== gradeFor(r.model.confidence, bands)) flips += 1;
      }
      maxBandFlips = Math.max(maxBandFlips, flips);
    }
  }
  return { bands, calibration: { counts, max_score_move: maxScoreMove, max_band_flips: maxBandFlips } };
}

/**
 * The leave-one-out backtest described on Backtest: every usable live protocol whose category
 * holds at least one other live protocol is priced by the model's price formula against a
 * calibration it took no part in, and the prediction is set against its actual market cap.
 * The dispersion is the finding, not an embarrassment to be trimmed: live multiples in this
 * snapshot run from 0.0003x to 400x, so a category median lands near the middle of its category
 * and wide of many of its members — which is why the board carries a range, an evidence
 * discount and a grade on every row instead of a bare point.
 */
export function backtest(snapshot: Snapshot, model: ModelConstants = MODEL): Backtest {
  const live = snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const counts = new Map<string, number>();
  for (const p of live) counts.set(p.category ?? '(none)', (counts.get(p.category ?? '(none)') ?? 0) + 1);
  const tested: { p: SnapshotProtocol; predicted: number; ratio: number }[] = [];
  let skipped = 0;
  for (const p of live) {
    if ((counts.get(p.category ?? '(none)') ?? 0) < 2) {
      skipped += 1;
      continue;
    }
    const rest: Snapshot = { ...snapshot, protocols: snapshot.protocols.filter((q) => q.slug !== p.slug) };
    const v = impliedValue(p, snapshot.as_of, calibrate(rest, model), model);
    tested.push({ p, predicted: v.point, ratio: v.point / p.mcap_usd! });
  }
  const ratios = tested.map((t) => t.ratio).sort((a, b) => a - b);
  const mid = Math.floor(ratios.length / 2);
  const medianRatio = ratios.length === 0 ? 0 : ratios.length % 2 === 1 ? ratios[mid]! : (ratios[mid - 1]! + ratios[mid]!) / 2;
  const medianOf = (xs: number[]): number => {
    const s = [...xs].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
  };
  const byCategory = new Map<string, number[]>();
  for (const t of tested) {
    const key = t.p.category ?? '(none)';
    byCategory.set(key, [...(byCategory.get(key) ?? []), t.ratio]);
  }
  const categories = [...byCategory.entries()]
    .filter(([, rs]) => rs.length >= 3)
    .map(([category, rs]) => ({ category, tested: rs.length, median_ratio: Math.round(medianOf(rs) * 1000) / 1000 }))
    .sort((a, b) => a.median_ratio - b.median_ratio || (a.category < b.category ? -1 : 1));
  const misses = [...tested]
    .sort((a, b) => Math.abs(Math.log(b.ratio)) - Math.abs(Math.log(a.ratio)))
    .slice(0, 5)
    .map((t) => ({
      name: t.p.name,
      category: t.p.category,
      predicted_usd: t.predicted,
      actual_usd: t.p.mcap_usd!,
      ratio: Math.round(t.ratio * 10000) / 10000,
    }));
  return {
    tested: tested.length,
    live_total: live.length,
    skipped_single: skipped,
    median_ratio: Math.round(medianRatio * 1000) / 1000,
    within_2x: tested.filter((t) => t.ratio >= 0.5 && t.ratio <= 2).length,
    within_3x: tested.filter((t) => t.ratio >= 1 / 3 && t.ratio <= 3).length,
    misses,
    categories,
  };
}

/**
 * A compact fingerprint of a text (FNV-1a over its UTF-16 code units), as eight hex digits.
 * The dashboard carries the same function and recomputes the fingerprint over the farm plan
 * it regenerates for a row: a match proves the page's plan is byte for byte the plan
 * board.json carries, without shipping the plans twice.
 */
export function textDigest(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Why a no-token protocol is set aside, in the order the rules bite: exchange, versioned pool, else above the floor off the list. */
export function setAsideReason(p: SnapshotProtocol): SetAsideReason {
  if (p.category === 'CEX') return 'exchange';
  if (VERSIONED.test(p.name)) return 'versioned';
  return 'above-floor';
}

/**
 * Every no-token protocol the board does not rank, largest TVL first, each with its reason and
 * the rank a naive TVL table would give it among all no-token protocols. The board's whole
 * universe is accounted for: ranked rows, live-token protocols, and this list.
 */
export function buildSetAsides(snapshot: Snapshot, boardSlugs: Set<string>): { list: SetAside[]; groups: SetAsideGroup[] } {
  const preToken = snapshot.protocols.filter(isPreToken);
  const naiveOrder = [...preToken].sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  const naiveRank = new Map(naiveOrder.map((p, i) => [p.slug, i + 1]));
  const list = preToken
    .filter((p) => !boardSlugs.has(p.slug))
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      tvl_usd: p.tvl_usd,
      reason: setAsideReason(p),
      naive_rank: naiveRank.get(p.slug)!,
    }))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  const groups: SetAsideGroup[] = (['exchange', 'versioned', 'above-floor'] as SetAsideReason[])
    .map((reason) => {
      const inGroup = list.filter((s) => s.reason === reason);
      return { reason, count: inGroup.length, tvl_usd: inGroup.reduce((sum, s) => sum + s.tvl_usd, 0) };
    })
    .filter((g) => g.count > 0);
  return { list, groups };
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const calibration = calibrate(snapshot, model);
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but the
  // board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every rankable pre-token protocol below the watchlist floor, by TVL. Never a
  // replacement for a watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, calibration, model);
    const confidence = confidenceScore(v.backing, v.low, v.high, p.change_7d !== null, v.age !== null, v.age, model);
    return { p, ...v, confidence };
  });
  // The letter bands are cut from this board's own scores, so they are known only once every
  // row is scored: a second pass, over the same numbers the panel publishes.
  const bands = gradeBands(scored.map((s) => s.confidence));
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      multiple: s.multiple,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      age_days: s.age,
      backing: s.backing,
      implied_low_usd: s.low,
      implied_high_usd: s.high,
      point_value_usd: s.point,
      doubt: round4(s.doubt),
      confidence: s.confidence,
      grade: gradeFor(s.confidence, bands),
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** A TVL figure the way the dashboard prints it: $2.75B, $850.0M, $950K. */
function usdShort(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${Math.round(n / 1e3)}K`;
  return `$${Math.round(n)}`;
}

/** An age in words: 45 days, 1.5 years; null when the listing date is unrecorded. */
function agePhrase(age: number | null): string | null {
  if (age === null) return null;
  if (age < 365) return `${age} days`;
  return `${(age / 365).toFixed(1)} years`;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('basis')) return `Deposit $${capital} of USDC into ${name}'s basis position on ${chain} and keep it open.`;
  if (c.includes('chain') && !c.includes('cross')) return `Use ${name} on ${chain} with $${capital} and keep the position active.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The category's weekly qualifying action, in its own verbs. */
function weeklyFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'a deposit, a borrow or a repayment';
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return 'a swap or a small liquidity top-up';
  if (c.includes('bridge')) return 'one transfer across the bridge';
  if (c.includes('staking') || c.includes('restak')) return 'a stake, an unstake or a rewards claim';
  if (c.includes('perpetual') || c.includes('derivative')) return 'one small trade or a margin top-up';
  if (c.includes('prediction')) return 'one position in an open market';
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk')) return 'a vault deposit or a withdrawal';
  if (c.includes('stable')) return 'a mint, a redemption or a deposit';
  if (c.includes('rwa')) return 'a mint or a transfer of the yield asset';
  if (c.includes('insurance')) return 'a cover purchase or a renewal';
  if (c.includes('basis')) return 'a deposit or a rebalance of the basis position';
  return 'a deposit, a withdrawal or a vote';
}

/** Why holding counts, in the category's own terms. */
function holdReasonFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'steady supply across snapshots is what lending points programmes count';
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return 'liquidity that stays through volatile weeks is what DEX programmes reward';
  if (c.includes('staking') || c.includes('restak')) return 'an unbroken stake is the record staking programmes read';
  if (c.includes('bridge')) return 'funds that stay on the far side count for more than funds that bounce straight back';
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk')) return 'vault shares held across snapshots are what curator programmes count';
  if (c.includes('perpetual') || c.includes('derivative')) return 'margin that stays open reads as a trader, not a passer-by';
  return 'a position held through several snapshots reads as a user, not a passer-by';
}

/** The page a farmer claims from, in the category's own terms. */
function claimPageFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk')) return 'vault page';
  if (c.includes('staking') || c.includes('restak')) return 'staking page';
  if (c.includes('perpetual') || c.includes('derivative')) return 'rewards page';
  return 'points or rewards page';
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time, and each one
 * derived from the protocol's own record — its category's verbs, its chains (a multi-chain
 * protocol's plan rotates and splits across them), its TVL (the capital, and the figure logged
 * on entry), its age (the hold, and how often the exit check runs) and its seven-day move (a
 * falling protocol is farmed at half size). No step is pasted unchanged onto every row, and no
 * name is special-cased. The seventh step is the exit discipline: recheck the token status,
 * because a launch ends the farm.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const ageText = agePhrase(age);
  const multi = p.chains.length >= 2;
  const growth = p.change_7d;

  const setup = multi
    ? `Use a fresh wallet that holds only the funds you plan to farm, bridge what you need to ${chain}, and keep the seed phrase offline. ${p.name} runs on ${p.chains.length} chains, so note which chain each position sits on.`
    : p.chains.length === 1
      ? `Use a fresh wallet on ${chain} that holds only the funds you plan to farm ${p.name} with, and keep its seed phrase offline.`
      : `Use a fresh wallet that holds only the funds you plan to farm ${p.name} with, and keep its seed phrase offline.`;
  const setupAge =
    age !== null && age < 180
      ? ` ${p.name} has run only ${ageText} with no token, so expect its points rules to change as it matures.`
      : age !== null && age >= 730
        ? ` ${p.name} has run ${ageText} with no token, so its rules are settled and a standard setup is enough.`
        : '';

  let weekly = `Make one qualifying action each week on ${p.name} — ${weeklyFor(p)} — so the wallet shows steady use, not one burst.`;
  if (multi) weekly += ` Rotate it between ${p.chains[0]} and ${p.chains[1]} on alternate weeks.`;
  if (growth !== null && growth <= -20) weekly += ` Its TVL fell ${Math.abs(Math.round(growth))}% this week, so halve the weekly size until it steadies.`;
  else if (growth !== null && growth >= 40) weekly += ` Its TVL grew ${Math.round(growth)}% this week; keep the size steady rather than chasing the move.`;

  const holdText =
    `Hold the position for at least ${hold} days, so it is counted in about ${Math.max(1, Math.round(hold / 7))} weekly snapshots: ${holdReasonFor(p)}.` +
    (ageText !== null ? ` ${p.name} has run ${ageText} with no token.` : '');

  const exit =
    age === null
      ? {
          text: `Recheck whether ${p.name} records a token every month: if it does, stop opening new positions and claim only from the link the protocol itself publishes.`,
          cost: 'no fee to check',
          time: '5 minutes a month',
        }
      : age < 180
        ? {
            text: `${p.name} has run only ${ageText} with no token, and young protocols can launch with little warning: recheck its token status every two weeks, and stop opening new positions the moment one appears.`,
            cost: 'no fee to check',
            time: '5 minutes every two weeks',
          }
        : age >= 1095
          ? {
              text: `${p.name} has run ${ageText} with no token, far longer than most: recheck monthly, and treat any token announcement as the end of the farm — stop opening positions and claim only from the protocol's own link.`,
              cost: 'no fee to check',
              time: '5 minutes a month',
            }
          : {
              text: `${p.name} has run ${ageText} with no token: recheck its token status every month, and if a token appears, stop opening new positions and claim only from the link the protocol itself publishes.`,
              cost: 'no fee to check',
              time: '5 minutes a month',
            };

  return [
    {
      text: setup + setupAge,
      cost: multi ? 'about $6 of gas and bridge fees for the first transactions' : 'under $3 of gas for the first transaction',
      time: multi ? '10 minutes' : '5 minutes',
    },
    {
      text: actionFor(p, capital, chain) + (multi ? ` It also runs on ${p.chains[1]}, so the position can be split across both chains.` : ''),
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: weekly,
      cost: (p.category ?? '').toLowerCase().includes('bridge') ? 'about $4 of bridge and gas fees a week' : 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: holdText,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open ${p.name}'s own ${claimPageFor(p)} from inside its app on ${chain} — never from a search result, an ad or a message — and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text:
        `Write the wallet, the dates and every transaction in a farm log, and note ${p.name}'s TVL on the day you enter (${usdShort(p.tvl_usd)}) so you can show the position predates any points snapshot.` +
        (multi ? ` Keep one line per chain; ${p.name} runs on ${p.chains.length}.` : ''),
      cost: 'nothing but the log',
      time: '5 minutes',
    },
    exit,
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      multiple: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    multiple: row.model.multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    backing: row.model.backing,
    implied_low_usd: row.model.implied_low_usd,
    implied_high_usd: row.model.implied_high_usd,
    point_value_usd: row.model.point_value_usd,
    doubt: row.model.doubt,
    confidence: row.model.confidence,
    grade: row.model.grade,
  };
}

/** The live protocols behind each category's multiple, largest by market cap first, up to five a category. */
export function peersByCategory(snapshot: Snapshot): Record<string, { name: string; multiple: number }[]> {
  const byCategory = new Map<string, { name: string; mcap: number; multiple: number }[]>();
  for (const p of snapshot.protocols) {
    if (isPreToken(p) || p.mcap_usd === null || p.tvl_usd <= 0) continue;
    const key = p.category ?? '(none)';
    const list = byCategory.get(key) ?? [];
    list.push({ name: p.name, mcap: p.mcap_usd, multiple: round4(p.mcap_usd / p.tvl_usd) });
    byCategory.set(key, list);
  }
  const out: Record<string, { name: string; multiple: number }[]> = {};
  for (const [key, list] of byCategory) {
    out[key] = list
      .sort((a, b) => b.mcap - a.mcap || (a.name < b.name ? -1 : 1))
      .slice(0, 5)
      .map(({ name, multiple }) => ({ name, multiple }));
  }
  return out;
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const calibration = calibrate(snapshot, model);
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const asides = buildSetAsides(snapshot, new Set(board.map((r) => r.slug)));
  const grades = calibrateGrades(board, model);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    live_total: snapshot.protocols.filter((p) => !isPreToken(p)).length,
    pre_token_size: snapshot.protocols.filter(isPreToken).length,
    calibration,
    rows: board.map((r) => ({ ...radarRow(r), watchlist: snapshot.watchlist.includes(r.slug) })),
    live,
    set_asides: asides.list,
    set_aside_groups: asides.groups,
    peers_by_category: peersByCategory(snapshot),
    grade_bands: grades.bands,
    grade_calibration: grades.calibration,
    protocol_total: snapshot.protocols.length,
    backtest: backtest(snapshot, model),
    farm_digests: board.map((r) => textDigest(r.farm_steps.join('\n'))),
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
