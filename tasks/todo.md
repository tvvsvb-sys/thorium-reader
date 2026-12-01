# Feature: "Bold word starts" in Thorium Reader (user fork)

## Approach (decided after experiments)
Use the CSS Custom Highlight API (already used by Readium for annotations) instead of wrapping words in <span>s.
- DOM is never modified -> reading positions (CFI/cssSelector/progression), annotations, search, TTS keep working untouched
- Layout never changes (text-shadow faux bold, no glyph width change) -> pagination unaffected
- Measured: 60k words = ~50 ms build; `text-shadow: 0.03em 0 0 currentColor, -0.01em 0 0 currentColor` looks close to real bold
- `-webkit-text-stroke` is NOT supported in ::highlight (tested)

## Plan
- [x] Setting: `boldFixation: boolean` in ReaderConfigBooleans (src/common/models/reader.ts), default false (src/common/redux/states/reader.ts)
- [x] Pass through computeReadiumCssJsonMessage -> IReadiumCSS.boldFixation (r2 readium-css-settings.ts + defaults)
- [x] Webview: new module renderer/webview/bold-fixation.ts; call from readiumCSS() (runs on load and on every settings change)
- [x] highlight.ts hideAllhighlights(): CSS.highlights.clear() would wipe ours -> keep the bold-fixation highlight
- [x] UI: checkbox in ReaderSettings/ReadingDisplayCheckboxSettings.tsx + en translation key (other languages fall back)
- [x] Verify: typescript checks, lint, preload/reader webpack builds, full `npm run build`
- [x] Verify E2E: run Thorium under Xvfb, import EPUB, toggle setting, screenshot; check position + annotations unaffected
- [x] Pushed to user fork (feature/bold-word-starts + develop)
- [x] Windows: upstream workflows are hard-guarded to edrlab/thorium-reader -> added fork-only `.github/workflows/fork-windows-installer.yml`
      (same pinned actions + `npm run package:win`, no CI fuse relaxation, launch test: thorium.exe must still run after 30s, uploads installer)
- [x] Confirm the workflow run passes and the installer launches (run 46764762356: build + 30s launch test green on windows-2025)

## Review
- Implemented as planned, plus one extra hook: preload.ts initial load. When ReadiumCSS is injected by the streamer, readiumCSS() is skipped on load, so bold fixation is applied there unconditionally (idempotent).
- Found + fixed during E2E: (1) skipping by r2-* class matched the root <html> -> 0 words; (2) Readium also puts r2-*/R2_* classes on publication elements (link target, TTS, focus) -> now skip by id only.
- Verified: tsgo + tsc6 type checks, full `npm run lint`, all 6 webpack bundles (built one by one: full parallel build is OOM-killed on this 8 GB box, not a code issue).
- E2E in real Thorium (Electron 44, Xvfb): checkbox in Settings > Advanced toggles it; 1802 word ranges; body innerHTML hash identical before/after (locators/annotations safe); paragraph boxes + scrollWidth identical (no reflow); survives resize and the CSS.highlights.clear() that runs after every settings change; persists across restart and is applied on load; turning off removes it fully.
- Windows: fork workflow run 46764762356 passed (package:win + launch test); installer uploaded as artifact (14-day retention).

# Feature: adjustable weight + amount (2026-12-02)
- [x] Settings are the numbers themselves (user's suggestion): boldFixationWeight (text-shadow em, default "0.045" = Strong), boldFixationAmount (share of word, default "0.45")
- [x] Webview reads them directly (parsed + clamped), no name tables; weight only rewrites the CSS rule, amount rebuilds ranges (cached per amount)
- [x] One formula replaces the short-word special cases: max(1, min(n-1, round(n*amount))) -- identical to before at 0.45 for n=2..20
- [x] UI: two existing RadioGroup controls under the checkbox, shown only when enabled
- [x] Verified: i18n-json/typed, tsgo + tsc6, lint, all 6 bundles; E2E in real Thorium: rows hidden until ticked, defaults selected, Extra strong -> 0.06em live, More -> "Cha"->"Chap" live, text/structure + layout unchanged, persists across restart
- [x] Windows build + launch test on the fork (run 46770139868, green)
