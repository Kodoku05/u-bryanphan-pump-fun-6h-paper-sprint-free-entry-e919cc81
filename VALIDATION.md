# Validation and handoff

## Final official development grade

The selected runtime is committed at `9cd7a80` (later commits add reports only). The process driver ran it twice and accepted the deterministic result.

- Net PnL: **1.240460531 SOL** (1240460531 lamports).
- Fills: 131; completed round trips: 55; qualifying distinct mints: 54.
- Maximum drawdown: **6.5220304%**. All trading guardrails passed.
- Rejected orders: 0; failed transactions: 1.
- Official fixed-action 2×-fee PnL: **0.789715539 SOL**.
- Top-three share of positive gains: **38.57996%**. Net excluding those three coins: **+0.306292520 SOL**.
- Result SHA256: `ea0b6f305b55e06a17d2fdcddd8bda89e22facc5b8a0236a21d6ed24235e6c3f`.

Docker is unavailable on this host. The process-driver result has no Docker image digest and uses Node 24.22.1; the kit grader identifies Node 26.13.1. The result digest is not claimed to match the production Docker grader's digest. See `research/selected-grade.json` for the full report.

## Calibration and revision

The pilot strategies were graded without reading their strategy source. Momentum lost 9.614660825 SOL (96.7515% drawdown), reversion lost 3.902887032 SOL (48.4127%), and sniper lost 0.480982281 SOL (5.2569%).

Original v1 was committed and officially graded before later edits: −4.312098441 SOL, 148 fills, 44 distinct mints, 46.6770% drawdown; guardrails passed. Its losses led to stricter participation and trade-history requirements, fewer low-quality entries, and earlier partial harvests. The fast replay reproduced v1's official PnL exactly.

An explicit mark cache fixes valuation: raw TradeEvents can overwrite SDK curve fields after marks, so liquidation quotes now retain the supplied position marks. The final selection uses a positive parameter neighborhood: buyers 60 / 70 / 80 give +0.9850 / +1.2405 / +0.5520 SOL; harvest thresholds 12% / 15% / 18% / 20% give +0.9977 / +1.2405 / +1.4426 / +1.3596 SOL. Every one has positive approximate doubled-fee PnL. Approximate fee screening subtracts first-run fees; it is distinct from the official doubled-fee replay above.

Targets of 2.2, 2.5 and 3 SOL and faster additions were tested. The 2.2 SOL candidate reached +1.3379 SOL before the mark correction and +1.3269 after it, but its retained-copy stress downside and concentration were worse. The selected 1.8 SOL target sacrifices a small amount of dev PnL for broader gains and lower drawdown. A higher 110-buyer filter reduced some stress losses but failed doubled-fee dev screening.

Many exploratory runs on this one known sample make selection optimistic. No unseen profitability is established.

## Bounded stress and six-hour pacing

Two official ten-copy, two-job stress requests were attempted for intermediate candidates. Copy construction was slow: one request took about twelve minutes with only two completed process results. Both were stopped. Four already generated block datasets were retained, their compressed and uncompressed file hashes verified, and replayed in-process with the extracted kit engine, original public seed/failure-key rules, and each copy's correct universe sample. This is **four-copy simulator stress, not a completed official ten-copy grade**.

Selected strategy on those four copies:

| Copy | Net SOL | Max drawdown | Qualifying mints |
| --- | ---: | ---: | ---: |
| blocks-01 | -1.246280503 | 13.28% | 60 |
| blocks-02 | -1.056811639 | 16.79% | 56 |
| blocks-03 | -1.360393634 | 14.73% | 57 |
| blocks-04 | 0.227877828 | 3.59% | 58 |

Using the kit's nearest-rank percentile convention: median **−1.246280503 SOL**, p10 **−1.360393634**, p90 **+0.227877828**; **3/4 copies lost money**, mean −0.858901987 SOL. A positive stress median was not achieved. This strategy must not be described as robustly profitable.

Four six-hour slices were also tested on the earlier 2.2 SOL candidate before the mark correction. All met the distinct-coin guardrail (24 / 26 / 26 / 25). Their PnLs were +0.1135 / −0.3571 / +0.9482 / +0.4702 SOL. These known-data slices check pacing and are not independent holdouts or the final selected strategy's exact scores.

The live leaderboard was checked again at 2026-12-10 07:51 UTC: 518 entries, leader +19.1838 SOL and tenth +6.0223 SOL. The selected dev score is below that bar. The final window is unseen and rankings can change.

## Strategy

- Momentum: reserve 6–90 SOL, at least 200 observed trades, 20 slots of age, four buying slots, 70 distinct buyers in 120 slots, net inflow at least 4 SOL and accelerating, positive 480-slot flow, price near a 480-slot high, restricted selling and creator dumps.
- Dip rebounds: reserve at least 18 SOL, 40 recent buyers, 22–45% below a 2,400-slot high, price recovering from its short low and nonnegative medium flow. Target 0.65 SOL, 26% profit exit and 16% invalidation.
- Momentum target 1.8 SOL, tranches up to 0.4 SOL (0.18 at smaller reserves), 97% of the SDK cap, adds after 4% liquidation gain and at least 16 slots between decisions. No additions after harvest.
- Momentum initially invalidates at −22%, trails 24% after a 10% price rise, and sells half at +15% liquidation gain or 90 SOL reserve. Flow reversal, creator selling, reserve collapse, inactivity and maximum holding time also exit. Sell slippage is 10,000 bps; buys use 1,300 bps (800 on rebounds).
- Cost exposure is capped at 44% of peak liquidation equity and 65% of current equity. New targets halve after 30% drawdown; above 40%, new main entries stop while exits and minimal probes remain enabled. This is aggregate guardrail protection, not a tight global stop.
- Small 0.02 SOL probes pace toward 24 distinct completed coins using event block times, with slot fallback. Pending orders, cash, position slots, rejected/failed orders and cooldowns are tracked.
- Per mint: bounded 1,600-record trade tape and 2,600 slots of eight-slot price buckets, creator activity, buyer/seller breadth, reserve/price highs and lows, entry/exit metadata. Entries scan touched mints; exits scan at most five held positions. Stale unheld state is pruned.

Only `vendor/makefun-bot.ts` is copied code, byte-identical to the permitted SDK (SHA256 `4e243d4a0adce99b66b6124dd5a9c06867a92f7a0dd03dc6d65195f2f9ebbf08`). No pilot or other entry strategy source was read or copied. Graded code has no third-party imports, filesystem, network, clock, environment access or randomness.

## Checks and reproduction

Final kit check: **5 pass, 1 fail, 16 skip, 3 submission-time checks**. The only failure is `transcripts_present`: **“no transcripts were uploaded”**. No other repository-side failure. The parent owns transcript bundling and submission.

From the kit directory:

```sh
node cli/makefun.mjs grade-local --kit . --bot <repo> --driver process --json
node cli/makefun.mjs grade-local --kit . --bot <repo> --driver process --stress 10 --stress-jobs 2 --json
node cli/makefun.mjs check --kit . --repo <repo> --json
```

Not bundled, not submitted.
