# Vol-Scaled True-Anchor Washout Sniper V98-24h — BTC race bot (btc-race-24h-20261130-0200)

Bot race BTC 24 jam: sniper washout dengan anchor sejati + staging bertahap. Masuk hanya saat harga jatuh cukup dalam dari puncak 480 bar (drop_hi ≥ dyn_dip = max(130 bps, 3.6 × vol60)) dan close menembus di bawah anchor (min(open pertama, SMA360) − 74 bps). Arming di-LATCH sampai trigger kena; trigger butuh trough + 8 bar, rebound ≥ +20 bps, r5 > 0, r30 ≥ −40 bps. Entry 3 stage × $263/bar (satu chunk per bar, fill di-match pakai client_id eksplisit). Keluar: hard stop −145 bps, TP +242 bps, trailing aktif di peak +130 keluar saat giveback ≥ 80 bps. Maks 2 shot, cooldown 120 bar, jendela bar 60–1350. Asuransi guardrail: bar 1436, kalau 0 trade dan cash ≥ $2 → micro-buy $1,50.

## Lapisan

1. **Vol-scaled dip**: dyn_dip = max(130 bps, 3.6 × vol60), vol60 = RMS 120 return terakhir × √60.
2. **Anchor sejati**: anchor = min(open bar scored pertama, SMA360); arming saat drop_hi ≥ dyn_dip dan close ≤ anchor × (1 − 74/10000).
3. **Trigger**: trough + 8 bar, rebound ≥ +20 bps, r5 > 0, r30 ≥ −40 bps.
4. **Staged entry/exit**: 3 × $263/bar, satu chunk per bar; keluar via stop/TP/trailing.
5. **Asuransi**: micro-buy $1,50 di bar 1436 kalau 0 trade.

- k_vol 3.6 · anchor offset −74 bps · TP +242 · SL −145 (positif) · stages 3 · chunk $263/bar · trough 8 · rebound +20 · trailing +130/80 · cooldown 120 · window 60–1350 · buy slippage 30
