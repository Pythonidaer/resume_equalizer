# Verification

Executed November 26, 2026 (America/New_York).

## Automated checks

`npm test`: 44 tests passed, zero failed. `npm run build` passed. Analysis tests use the real winkNLP model; extraction tests use real PDF.js. DOM lifecycle tests use jsdom and controlled asynchronous transports/render dependencies. Live browser checks below verify actual bundled workers and rendering.

- Manually reviewed realistic POS fixture: nouns applications/team/software; verbs develop/test; adjective reliable; adverb quickly; auxiliary will.
- Contextual record as VERB/NOUN and lead as NOUN/VERB; distinct auxiliary, adposition and conjunction types.
- Technical names, category deduplication, preserved word forms/spelling, explicit unknown tags and punctuation exclusion.
- Counts, collapsed independent accordions, category disclosure, selected-only copying, hidden-selection removal, manual-copy recovery, reanalysis clearing state and rejected late worker results.
- Initial/invalid input staying on Step 1, success advancing with focus, Back retaining input, and delayed clipboard failures avoiding hidden-step focus.
- No duplicate visible Analyzing text message; selected comparison scope survives Step 3 navigation.
- Real PDF text extraction, image-only/blank/corrupt PDFs, page/size/text limits, aborted extraction, glyph spacing and text-run offset mapping.
- Whole-word technical matches, contiguous exact phrases, explicit partial rule, no substring/synonym/symbol false matches, selected/visible scope and phrase boundary handling.
- Structured résumé state, page/zoom controls, no-match pages, file/scope changes clearing old results, late open/matching results ignored, and contextual image-only résumé failure.

## Live Chrome checks

Performed with the actual Sites managed preview, workers, PDF.js canvas and text layer:

- Pasted-text and PDF analysis, empty validation, image-only and invalid-file errors.
- Keyboard tab/accordion/word controls, copying selected plain text, hiding selected categories, reanalysis and sequential Back navigation.
- Separate bordered accordion cards and locally underlined Categories control inspected in screenshots.
- Attached personal résumé read as a local control document. Actual PDF rendered with aligned green exact and amber partial marks; screenshots inspected against the original PDF rendering. Exact technical examples included TypeScript, Node.JS and GraphQL. Partial examples included Developed/Developers and Collaborated/collaborate. No personal résumé bytes were added to public assets or source.
- Selecting only TypeScript in Step 2 produced only TypeScript/typescript highlights. Back preserved the résumé file for recomparison, while changing scope removed old marks.
- Exact/partial checkboxes removed the corresponding backgrounds; zoom controls re-rendered the text layer.
- A generated two-page PDF tested Next/Previous navigation and a 90-degree rotated page with aligned highlights.
- Mobile 375px and 320px viewports tested. The application root width equaled scrollWidth (375 and 320); zoomed PDF width exceeded only its internal scroll container, without widening the page.
- Step 3 missing-file and real image-only PDF validation showed errors and no empty successful preview.
- No application errors were observed in the inspected browser log; unrelated browser-extension metadata errors were present.

Earlier copy styling checks calculated 5.86:1 contrast for white text on the green success background. The copy button is red, success notification has no shadow, and its bottom is separated from the header rule by over 23px at the inspected desktop viewport.

## Category-based bullet prompt

Five added tests cover full original input, checked-category inclusion, independence from individual word selections, technical spelling, the four modes, future draft labeling, wording iteration, replaced source input, disabled empty-category state, copied payload, success status and manual-copy recovery.

Live Chrome: used Enter to copy with no individual selections and no résumé upload; read back the clipboard and confirmed all four modes and the complete original input. Unchecked Adjectives and confirmed its keyword section disappeared while the original job description stayed intact. Verified Node.js, C++ and C# stayed intact. Then selected build with Space and confirmed the original Copy keywords action still copied exactly build. At a 320px iframe viewport, both copy controls and Continue to résumé fit without horizontal overflow (root width and scrollWidth both 320px); screenshot inspected. The copied prompt text and clipboard behavior were tested, not the quality of downstream model-generated résumé responses.

## GitHub migration verification

Executed November 26, 2026 (America/New_York). Exported the current Site source at commit 23b328d11c1791db90bce224c91a2b589f6ec6d7. Application logic and styles are unchanged. Added relative Vite paths, reproducible PDF.js asset preparation, Node version guidance, a Pages workflow, and Vercel build settings.

- Fresh npm ci succeeded; npm test passed all 44 tests with zero failures; npm run build succeeded.
- The built static app was served at /resume_equalizer/ in Chrome. Pasted text ran through the bundled NLP worker; C++, C#, .NET, Node.js and TypeScript appeared intact. Copy bullet prompt put the full source in the clipboard.
- A synthetic text PDF was analyzed using the bundled PDF worker. The same synthetic PDF rendered in Step 3 with aligned exact phrase and technical-term highlights. Inspected the screenshot and readable highlighted-text list.
- The browser log entries inspected were unrelated browser-extension metadata errors.
- The original MIT license and attribution are retained. Personal resumes, source job-description inputs, Sites credentials/configuration, generated PDF fixtures, node_modules and dist are excluded from the replacement tree.
- The original application remains recoverable through prior Git commits. GitHub Actions deployment is separately observable after the commit and requires Pages to be enabled with GitHub Actions as the publishing source.
