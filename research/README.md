# Research artifacts

Only the kit SDK was copied into the graded bot. Pilot strategy source and other entries' strategy/main source were never read. Prior validation summaries were read for methodological lessons.

- `e919-baseline-*.json`: official baseline calibration.
- `v1.json`: official first original strategy grade after committing v1.
- `*-sweep.jsonl`, `harvest-neighborhood.jsonl`: exploratory comparisons using the kit replay engine and this entry's own strategy. The first in-process replay exactly matched the official v1 PnL. `fee2approx` subtracts first-run fees; it is a screening approximation, not the official fixed-action doubled-fee replay.
- `six-hour-segments.jsonl`: four disjoint six-hour slices of the development data, with capital reset in each. These are regime diagnostics on known data, not independent holdouts. Mints created before a slice are not admitted by that slice's replay.
- `dataset-facts.json`: direct measurements of the supplied event files.
- `leaderboard-summary.json`: live API calibration, without competitor source.
- Official stress grade JSONs and the final kit check are retained when complete.

The local simulator and extracted kit harness are ignored under `.research/`; they are development tools and never imported by `main.ts` or `strategy.ts`. No research tool is required to run the entry.
