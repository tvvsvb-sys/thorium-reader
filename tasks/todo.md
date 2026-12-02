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

# Feature: offline dictionary popup (APPROVED 2026-12-02)

## Findings (research only, no code changed)
- Data: WordNet 3.1 (`wordnet-db` on npm, MIT-packaged, WordNet licence is permissive; ~35 MB raw, ~150k English words)
- Selected text already reaches the reader's Redux state: `state.reader.locator.selectionInfo.cleanText` + `selectionIsNew` (no Readium changes needed)
- Selections carry text but NOT screen position -> a popup next to the word would need Readium navigator changes; a fixed small card does not
- Reader page is served via the `filex://` protocol from the app folder, so it can fetch files shipped in `external-assets/` directly (no main-process API plumbing)

## Plan
- [x] Data: one-off script `scripts/build-dictionary.mjs` turns WordNet into compact gzipped shards by first letter
      (`external-assets/dictionary/en/a.json.gz` ...) + irregular-forms table (ran->run, mice->mouse); commit shards + WordNet licence. No new runtime dependency.
- [x] Lookup (reader renderer, `src/renderer/reader/dictionary/`): normalise word, WordNet "morphy" rules (studies->study, running->run, better->good),
      load only the needed shard with fetch + DecompressionStream, cache in memory
- [x] UI `DictionaryPopup.tsx`: when ONE word is selected -> small card above the progress bar: word, type (noun/verb/...), short meanings, one example;
      "No definition found" otherwise; closes on Escape / X / clearing the selection; theme colours; screen-reader friendly; doesn't steal focus
- [x] Multi-word selections -> no popup (highlighting/notes unaffected)
- [x] Setting: "Dictionary popup" checkbox in Settings > Advanced (default ON), English labels
- [x] Verify: Jest tests for word-form edge cases, type checks, lint, all bundles; real-Thorium E2E (select word -> correct meaning; multi-word -> none;
      setting off -> none; bold word starts still fine); Windows build + launch test; note installer size increase
- [x] README: add the feature

## Decisions (user, 2026-12-02)
- "Go with the plan", in this session: card above the progress bar, on by default, English only, fonts as listed
- PLUS: the card must never cover the selected word -> alternate position (e.g. top of the reading area) when the word is close to the card.
  Needs the selection's on-screen position: add an optional rect to the selection event from the webview (minimal navigator change, not stored in notes)

# Feature: more reading fonts (APPROVED 2026-12-02)

## Findings
- Bundled book fonts live in `src/resources/ReadiumCSS/fonts/` with `@font-face` in `ReadiumCSS-before.css` (how AccessibleDfA works today)
- `fontList.ts` entries whose id is not a known preset are passed through as the font-family name -> no Readium code changes
- Candidates, all OFL-1.1 (via @fontsource woff2 files, copied in; no runtime dependency): Atkinson Hyperlegible Next, Lexend, Literata, OpenDyslexic

## Plan
- [x] Copy woff2 files (regular, italic, bold, bold-italic; Latin + Latin-extended only, ~1-2 MB total) + licence files into ReadiumCSS/fonts
- [x] `@font-face` rules in ReadiumCSS-before.css; same fonts declared in the reader window so the font dropdown previews them
- [x] Add entries to `fontList.ts` (they appear in the existing Typeface dropdown)
- [x] Verify: each font actually renders in the book (computed font + document.fonts.check), bold/italic present, works with Bold word starts; build + Windows launch test

# Feature: proper full screen (APPROVED 2026-12-02)

## Findings
- Header top-right button = Zen mode (`setZenModeAndFXLZoom`): hides toolbars only, window stays windowed
- Real OS full screen already exists (`readerActions.fullScreenRequest` -> main `readerWin.setFullScreen`) but only via Ctrl+F11
- Zen mode already has a floating "exit" button

## Plan
- [x] Zen button = full screen: entering Zen also requests OS full screen; leaving Zen (floating exit button, shortcut, Escape) also leaves full screen
- [x] Keep state in sync if Windows leaves full screen by itself (e.g. Esc / F11): main reports leave-full-screen to the reader so the toolbars come back
- [x] Verify in real Thorium: window becomes full screen (BrowserWindow.isFullScreen), toolbars hidden; exit paths restore both; reading position kept

## Review (dictionary + fonts + full screen, 2026-12-02)
- Dictionary: WordNet 3.1 -> 26 gzip shards + irregular forms (82,810 words, 4,736 forms, 3.6 MB) via scripts/build-dictionary.mjs; exception lists from wink-lexicon (MIT), parsed as text
- Lookup uses Node fs/zlib in the reader window (fetch() rejects the filex: scheme); results ranked by number of meanings (clock before the rare "clocks")
- Card position from the webview selection rect (webview.executeJavaScript, no Readium change); refreshed per selection (not per text)
- Escape: one listener in Reader.tsx (keyboard registry runs the first match only): closes the card, else leaves Zen + full screen
- Full screen: Zen <-> BrowserWindow full screen; main sends "window-leave-full-screen" (display-mode media query does not fire in Electron)
- Fonts: 4 OFL families, 746 KB, fonts/extra-fonts.css imported by ReadiumCSS-before.css + linked in index_reader.html
- Verified in real Thorium: fonts regular+bold in book + dropdown preview, dropdown pick changes book font; card meaning, no-cover placement top/bottom, Escape, multi-word none, setting off none;
  Zen = full screen, OS exit restores toolbars, Escape exits; Bold word starts regression green (live weight/amount, DOM/layout unchanged, persists)
- [x] Windows build + launch test (run 46783304111: data check + launch test green)

# Feature: Bold word starts for PDFs (APPROVED "work on it", 2026-12-02; no UI redesign)

## Findings
- PDFs use EDRLab's pdf.js 6.3 viewer in a separate webview; reader <-> PDF via createOrGetPdfEventBus (driver.ts / webview/index_pdf.ts)
- pdf.js events: `pagerendered` {source, pageNumber, isDetailView} (every render, incl. zoom + zoomed detail tiles), `textlayerrendered` {source, pageNumber}
- Each render creates a NEW canvas -> "process each canvas once" is safe; text layer scales via CSS vars (not re-rendered on zoom); `pdfViewer.refresh()` redraws pages
- PDF reader settings: Advanced tab is hidden for PDFs (Zoom + Display tabs only); PDFs are shown in original colours (no theme inversion)

## Plan
- [x] Reuse the existing Bold word starts settings (on/off, weight, amount) for PDFs: one shared `BoldFixationSettings` component, shown in EPUB Advanced (as now) and in the PDF Display tab
- [x] driver.ts: send the 3 settings to the PDF webview at start and whenever they change (store.subscribe)
- [x] webview `pdfBoldFixation.ts`: for each rendered canvas (main + zoom detail), take word-start boxes from the pdf.js text layer (Range rects), redraw each box onto the canvas shifted by `weight x font size` px with compositing `darken` (dark text on light) or `lighten` (light text on dark, decided per text span by sampling); never touches the text layer (search/copy/highlights unaffected); settings change -> pdfViewer.refresh()
- [x] Verify: types, lint, builds; real Thorium with real PDFs: pixels thickened only in word-start boxes, text layer + search unchanged, off restores original pixels, zoom re-applies, light-on-dark page OK, EPUB bold still OK; Windows build + launch test
- Limits (documented): scanned PDFs (no text layer) get nothing; words split across text items may be bolded per piece

## Review (PDF bold word starts, 2026-12-02)
- Settings: existing checkbox list gained an `onlyOptionIds` filter; PDF Display tab shows only "Bold word starts" (+ weight/amount rows)
- driver.ts sends {enabled, weight, amount} at start + on change (store.subscribe); webview applies on pdf.js pagerendered/textlayerrendered
- Bugs found in E2E and fixed: pagerendered fires before the new canvas is placed AND while the text layer is hidden -> retry per frame until
  the canvas is connected and the text layer has measurable boxes (otherwise all lines were skipped)
- Verified in real Thorium (study PDF): 7,845 changed pixels, 100% inside text lines; dark text 184->227 dark px; white-on-dark 719->780 bright px
  (only word starts in a full-line box); text layer identical; off -> original pixels exactly (0 bytes differ); 200% zoom re-applies;
  EPUB regressions green (bold, fonts, dictionary, full screen)
- [x] Windows build + launch test (run 46906228306, green)

---

# UI modernisation (no icons) — 2026-12-02

Scope (user): buttons, top bar, scroll bars, menus/popups, status bar. NO icon changes. Keep Thorium blue (#1053C8 / dark #99A9E3).
Hard rule: nothing moves or resizes — only colour, radius, shadow, border colour, transition, focus ring.

## Plan
- [x] Mockup (Design artifact): before/after of top bar, settings popup, scroll bar, status bar — light + dark — user approval — approved ("Do it as planned"): https://claude.ai/artifact/Fkg4j7ZDhY9CHDMRtSQeev
- [x] Record baseline: bounding boxes of every button/panel (library, reader, settings, menus) + screenshots per theme
- [x] Layer 1 — tokens: add radius/shadow/transition/focus variables in variables.scss (all themes)
- [x] Layer 2 — buttons + top bar: hover/press/active/focus states via shared SCSS
- [x] Layer 3 — scroll bars (app + reader scroll mode), menus/popups (radius, soft shadow, hairline border, hover rows)
- [x] Layer 4 — status bar: slim rounded progress track, undo/redo matching top bar
- [x] Verify: "nothing moved" bbox diff = 0 px, before/after screenshots all themes, lint/types/build, EPUB+PDF regressions
- [x] Push to develop, Windows installer CI green (run 46960225713)

## Review (UI modernisation, 2026-12-02)
- One override layer `src/renderer/assets/styles/modern.scss` (imported last by library + reader App.tsx; `:root body` prefix
  for specificity) instead of edits across ~15 component files: small upstream diff, easy to revert. Colours derive from the
  theme variables via color-mix(), so light/dark/system and user customisations follow.
- Visual-only rule enforced: e.g. top bar keeps its 3px border (made transparent, hairline drawn as an outer box-shadow);
  scroll bars keep the 12px gutter (thumb thinned with transparent borders); progress track keeps its 12px clickable box
  (6px stripe via ::before + background-clip on the fill).
- Shared scroll bar mixin updated (covers all 16 users); book scroll mode gets `scrollbar-color` (native width kept).
- Verified: bounding boxes of all elements on 7 screens (reader, settings Text/Display/Advanced, contents, library,
  book menu) identical before/after in light AND dark (0 differences; measurement itself proven deterministic);
  before/after screenshots reviewed; stylelint/eslint/oxlint/node-prefix check green; library/reader/main builds green.
- Icons untouched (user: "Don't do icons"). Open-panel state = soft tint (approved mockup).
