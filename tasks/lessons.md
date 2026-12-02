# Lessons

## 2026-12-01 (carried over from the EpubReader work)
- Test the packaged artifact under realistic conditions before handing it over; never let a network resource gate showing the UI.
- When "offline" is a requirement, audit every network dependency and test with a hanging network.

## 2026-12-01 Thorium "Bold word starts"
- Settings can reach the page through more than one path: test the "already enabled when the book opens / after restart" path, not only the live toggle. (Streamer-injected ReadiumCSS skips readiumCSS() on load.)
- Don't identify Readium-injected UI by r2-*/R2_* classes: Readium also adds such classes to publication elements and to <html>. Use ids.
- Compare against an existing setting when a behaviour looks wrong (persistence test with noFootnotes as the control) before assuming a bug in new code.
- Full `npm run build` gets OOM-killed on 8 GB: build the webpack configs one at a time.
- Before promising a CI build on a fork, read the workflow's `if:` guards: Thorium's build jobs only run on edrlab/thorium-reader.
- When a "DOM unchanged" check fails, diff before concluding: Readium itself adds classes (r2-link-target) on settings changes. Compare text/structure, not class attributes.
- Prefer settings that hold the actual value (number) over named presets mapped in code: fewer moving parts (user's suggestion).

## 2026-12-02 Started building without being asked
- **What happened**: the user said what they needed ("I want it for PDFs for my exams") and I went straight into prototyping a PDF converter. They had not asked me to build anything.
- **Rule**: a stated need is not a go-ahead. Reply with the options and a recommendation, then wait for an explicit "do it" before running any implementation or prototype work, even an experiment in scratch space.

## 2026-12-02 Dictionary / full screen
- Verify platform assumptions made during planning with a tiny real test before building on them: fetch() does not support Thorium's custom filex: scheme.
- Thorium's keyboard registry runs only the first matching listener: share one listener per key and route inside it.
- In Electron, the (display-mode: fullscreen) media query does not follow BrowserWindow.setFullScreen: use the window's leave-full-screen event.
- Cache keys for UI derived from a selection must identify the selection, not just its text (same word selected elsewhere).

## 2026-12-02 PDF bold word starts
- pdf.js "pagerendered" is not "ready to measure": the canvas may not be in the page yet and the text layer may be hidden. Wait for real geometry (non-zero boxes), never mark work done on zero-size measurements.
- When a pixel check reads 0 everywhere, check what is being measured first (pdf.js wraps text in display:contents "markedContent" spans with no box).
- Add temporary trace logs to find where a pipeline stops instead of guessing; remove them before committing.
