# App icons — brand kit fill — 2026-11-29

## Problem

iOS `AppIcon.png` was a 1024×1024 RGB canvas with a **tiny** helmet (~30% of frame) on white. Android used a 512×512 helmet PNG with the same empty padding. Home-screen / TestFlight icons looked broken.

## Source

Approved kit `aistroyka_brand_kit 4` (`/Users/alex/Desktop/ЛОГО AISTROIKA/`): `helmet/aistroyka-helmet-1024.png` cropped to content, scaled, composited on V4.3 navy `#030B16`. Opaque RGB for App Store (no alpha).

## Applied

- iOS Worker / Manager / Customer `AppIcon.appiconset/AppIcon.png` 1024 RGB
- Android W/M/C `drawable/aistroyka_helmet.png` + adaptive `mipmap/ic_launcher` (navy background + helmet foreground)
- `CFBundleVersion` `2026112903` for the follow-up TestFlight upload
