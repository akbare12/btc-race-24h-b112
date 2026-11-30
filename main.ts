import { runBars } from './vendor/makefun-bars.ts';
/* Vol-Scaled True-Anchor Washout Sniper V98-24h: k_vol 3.6, anchor -74, TP +242, SL -145, stages 3 x $263/bar, trough 8, rebound +20, trailing +130/80, cooldown 120, window 60-1350, buy slippage 30. Arming LATCH, staged entry satu chunk per bar, fill match pakai client_id eksplisit, holding branch fall-through ke staging, sell-all pakai held.qty penuh, semua uang BigInt. */
const SYM = 'CBBTC';
const MIC = 1000000n;
const CHUNK = 263n * MIC;
const KV10 = 36n, OFF = 74n, TP = 242n, SL = 145n, TRAIL_ARM = 130n, TRAIL_GIVE = 80n;
const COOL = 120, WIN_LO = 60, WIN_HI = 1350, INS_BAR = 1436;
const closes: bigint[] = [];
let open0: bigint | null = null;
let armed = false, trough = 0n, troughBar = -1, entered = false;
let trigBar = -1, filledStages = 0, pendId: string | null = null, pendStage = 0, retryN = 0;
let exitId: string | null = null, exitSent = false;
let peak = 0n, trades = 0, shots = 0, coolUntil = -1;
function isqrt(n: bigint): bigint { if (n <= 0n) return 0n; let x = n, y = (x + 1n) / 2n; while (y < x) { x = y; y = (x + n / x) / 2n; } return x; }
function sma(n: number): bigint { const a = closes.slice(-n); let s = 0n; for (const c of a) s += c; return a.length ? s / BigInt(a.length) : 0n; }
function maxClose(n: number): bigint { let m = 0n; for (const c of closes.slice(-n)) if (c > m) m = c; return m; }
function vol60(): bigint { if (closes.length < 121) return 0n; let s = 0n; for (let k = closes.length - 120; k < closes.length; k++) { const r = ((closes[k] - closes[k - 1]) * 10000n) / closes[k - 1]; s += r * r; } return (isqrt(s / 120n) * 7746n) / 1000n; }
function retBps(back: number, c: bigint): bigint { const k = closes.length - 1 - back; if (k < 0) return 0n; const p = closes[k]; return ((c - p) * 10000n) / p; }
/* Konvensi indeks: i = state.seq - state.warmupBars adalah indeks scored (0 = bar scored pertama); semua jendela (60-1350, 1436) memakai i. History closes mencakup bar warm-up supaya vol/SMA/max-close siap sejak awal window. */
await runBars({
  onBatch(state, batch) {
    const bar = batch.bars.find((b) => b.symbol === SYM);
    const i = state.seq - state.warmupBars;
    if (!bar) return [];
    const c = BigInt(bar.c);
    closes.push(c);
    if (i === 0 && open0 === null) open0 = BigInt(bar.o);
    if (state.warmingUp || i < 0) return [];
    for (const f of batch.fills) {
      if (pendId !== null && f.client_id === pendId) { if (f.status === 'filled') { filledStages = pendStage; pendId = null; } else { pendId = null; retryN++; } }
      else if (exitId !== null && f.client_id === exitId) { if (f.status === 'filled') { exitId = null; exitSent = false; peak = 0n; trades++; shots++; armed = false; trough = 0n; troughBar = -1; entered = false; trigBar = -1; filledStages = 0; coolUntil = i + COOL; } else { exitId = null; exitSent = false; } }
    }
    const held = state.positions.get(SYM);
    const qty = held ? held.qty : 0n;
    const val = held ? state.value(SYM, qty) : 0n;
    const holding = qty > 0n && val >= MIC;
    if (holding && !exitSent) {
      const cost = held!.cost;
      const gain = ((val - cost) * 10000n) / cost;
      if (gain > peak) peak = gain;
      if (gain <= -SL || gain >= TP || (peak >= TRAIL_ARM && gain <= peak - TRAIL_GIVE)) { exitId = `x${i}`; exitSent = true; return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: 100, client_id: exitId }]; }
    }
    if (exitSent) return [];
    if (trigBar >= 0 && filledStages < 3 && pendId === null) {
      if (i - trigBar > 10) { trigBar = -1; filledStages = 0; }
      else if (i > trigBar && state.cash >= CHUNK) { const stage = filledStages + 1; const id = `c${trigBar}s${stage}` + (retryN > 0 ? `r${retryN}` : ''); pendId = id; pendStage = stage; return [{ side: 'buy', symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: 30, client_id: id }]; }
    }
    if (!holding && trigBar < 0 && i >= WIN_LO && i <= WIN_HI && shots < 2 && i >= coolUntil && !entered && closes.length >= 121 && open0 !== null) {
      const mc = maxClose(480);
      if (mc > 0n) {
        const dropHi = ((mc - c) * 10000n) / mc;
        let dyn = (KV10 * vol60()) / 10n; if (dyn < 130n) dyn = 130n;
        const s360 = sma(360);
        const anchor = open0 < s360 ? open0 : s360;
        if (dropHi >= dyn && c * 10000n <= anchor * (10000n - OFF)) { if (!armed) { armed = true; trough = c; troughBar = i; } }
        if (armed) {
          if (c < trough) { trough = c; troughBar = i; }
          const rebound = ((c - trough) * 10000n) / trough;
          if (i - troughBar >= 8 && rebound >= 20n && retBps(5, c) > 0n && retBps(30, c) >= -40n) {
            entered = true; trigBar = i; filledStages = 0; retryN = 0;
            const id = `c${i}s1`; pendId = id; pendStage = 1;
            if (state.cash >= CHUNK) return [{ side: 'buy', symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: 30, client_id: id }];
            pendId = null;
          }
        }
      }
    }
    if (i === INS_BAR && trades === 0 && !holding && trigBar < 0 && state.cash >= 2n * MIC) return [{ side: 'buy', symbol: SYM, notional_quote_units: 1500000n, max_slippage_bps: 30, client_id: `ins${i}` }];
    return [];
  },
});
