# Visual assets map

## Current state (honest summary)

The redesigned About page uses **no third-party assets**. Every visual is original vector art written for this project (`apps/web/components/visual/`), rendered as inline SVG with CSS motion. There is therefore nothing to attribute and no licence risk.

The brief asked for photography, Sketchfab/Poly Pizza 3D models and Lottie files from outside sources. These were **not added** because they could not be downloaded in the build environment (no internet access) and licences must be checked per file before use. Photoreal 3D, real photographs and GLB models are still to do. This document is where each one must be recorded when it is added.

## Assets in use

| Asset | Source | Licence | Page | Section | Purpose | Desktop / mobile | Local path | Fallback |
|---|---|---|---|---|---|---|---|---|
| Sunrise dairy-farm scene (4 parallax layers, cows, barn, fence, grass) | Original, this repo | Project-owned | `/about` | Cinematic hero | Brand first impression | Same SVG; parallax and sway stop for reduced motion | `components/visual/FarmScene.tsx`, `art.tsx` | Static sky gradient from the section background |
| Dairy shed scene (cow, milk can, steel pipework) | Original | Project-owned | `/about` | Business showcase, HR Farms | Dairy operations | Same SVG, crops to the card | `components/visual/Scenes.tsx` (`DairyScene`) | Card background colour |
| Poultry house scene (hens, nesting boxes) | Original | Project-owned | `/about` | Business showcase, Poultry | Poultry | Same | `Scenes.tsx` (`PoultryScene`) | Card background colour |
| Paper mill scene (machine, rolls) | Original | Project-owned | `/about` | Business showcase, Paper | Paper industry | Same | `Scenes.tsx` (`PaperScene`) | Card background colour |
| Live herd counters | Database (public read-only API) | Own data | `/about` | HR Farms card | Real cow and shed counts | Same | `components/visual/LiveCounters.tsx` | Hidden if the API fails; no invented numbers |
| Logo | Existing project asset | Project-owned | All | Navigation, icons | Brand | Same | `public/logo.jpg`, `icon-192.png`, `icon-512.png` | n/a |

## Asset folders (empty, ready)

`public/assets/{hero,dairy,poultry,paper,3d,animations,backgrounds,icons}/`. Each has a README. Rule: every image must match its section (no generic image reused across modules).

## Sources to evaluate when adding real assets

Licence terms change; verify on the asset's own page before use and record the exact licence and URL here.

| Source | Typically | Check |
|---|---|---|
| Unsplash, Pexels | Free commercial use, no attribution required | Per-photo licence; no identifiable people or brands without release |
| Poly Pizza | Mostly CC0 or CC-BY | CC-BY needs attribution in the site footer |
| Sketchfab | Per model (CC0, CC-BY, paid, editorial) | Reject "no commercial use" and "editorial" models |
| CGTrader | Many paid or royalty-free-with-conditions | Needs a licence receipt kept in the repo |
| LottieFiles | Per animation (Lottie Simple, CC) | Attribution rules vary |
| Spline | Export licence depends on the plan | Confirm export/embed rights |
| three.js, React Three Fiber, GSAP | Open source / free tiers (GSAP has its own licence) | Not installed; adds bundle size |

## Adding an asset: checklist

1. Download and confirm the licence allows commercial use; save a copy of the licence text or receipt beside the asset.
2. Convert photos to WebP/AVIF at 1600 px (desktop) and 800 px (mobile); 3D to compressed GLB.
3. Place in the matching folder under `public/assets/`.
4. Add a row to the table above (source, licence, target section, fallback).
5. Use `next/image` or `<picture>` with lazy loading below the fold.
