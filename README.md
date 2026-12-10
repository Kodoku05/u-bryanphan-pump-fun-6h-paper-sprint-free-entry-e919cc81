# u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81

[![make.fun · u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)
[![rank](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/Kodoku05/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/rank.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)
[![reward](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/Kodoku05/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/reward.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)

Original deterministic paper trader for the pump.fun six-hour arena. It ranks established momentum and dip rebounds by buyer breadth and SOL flow, pyramids into confirmed strength, and exits on reversal, creator selling, trailing decline, or inactivity. Small paced probes pursue the distinct round-trip requirement.

## Run it

```sh
node main.ts
```

Node 22.23.4 or newer with TypeScript stripping. Feed newline-delimited `agent-fun/replay/v2` messages on stdin; replies appear on stdout. The SDK handles `hello`, `batch`, `orders`, and `slot` protocol state. No install step, third-party runtime dependencies, network access, or randomness.

Only the kit SDK in `vendor/makefun-bot.ts` is copied; strategy logic is original. MIT licensed. See [VALIDATION.md](VALIDATION.md) for measured results and limitations.

Development result: **+1.240460531 SOL**, 54 qualifying coins, 6.52% drawdown; official 2× fees **+0.789715539 SOL**. Bounded four-copy simulator stress had a negative median (3/4 lost money). These are development results, not evidence of unseen-window profitability.
