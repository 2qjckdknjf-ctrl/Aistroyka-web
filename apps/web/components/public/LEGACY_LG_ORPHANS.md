# Legacy Liquid Glass / CountUp public stack (quarantined)

Status: **ORPHAN — do not wire into V4.1/V4.3 marketing routes**.

These components remain in the tree for dashboard glass reuse and historical imports, but public marketing pages must use `components/public/v41` + `v43` only.

| Module | Reason |
|--------|--------|
| `CountUpText` / `parseMetricValue` | Animated numeric marketing metrics; banned mock-scale patterns (`500+`, `12K+`) |
| `PublicHeroLens` / `PublicHeroMetrics` | CountUp metric lens overlays |
| `PublicProofSection` (stat-row) | CountUp stats strip |
| `PublicPageHero` / `PublicFeatureCard` / `PublicFeatureGrid` / `PublicCTASection` / `PublicTimelineSection` | Pre-V4.1 LG marketing shells |
| `PublicLiquidGlassRoot` | LG filter mount for legacy public previews |

Active public entry: `(public)/layout` + V4.1 home + V4.3 inner pages.

Pilot lead surfaces (intentional dual UX, shared `postPublicContactLead`):
- `v41/PilotModal` — quick CTA modal from Launch pilot
- `v43/PilotForm` — multi-step contact page
