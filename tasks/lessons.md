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
