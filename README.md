# Résumé Equalizer

A standalone browser-local JavaScript rebuild of [Pythonidaer/resume_equalizer](https://github.com/Pythonidaer/resume_equalizer). The sequential workspace accepts pasted text or a PDF, organizes contextual parts of speech, and highlights matching words/phrases in an uploaded résumé PDF.

## Attribution and license

The original group project was created by Jonathan Hammond and Andrew Clarkson. Its README thanks Mohammed Ahmed for assistance with NLTK deployment. The original MIT license, Copyright (c) 2022 Jonathan M. Hammond, is preserved in LICENSE and distributed under public/licenses. Runtime notices are served at NOTICE.txt under the deployment base path. PDF text-layer styling is adapted from PDF.js under its included Apache 2.0 license. This repository now contains the browser implementation. The original Flask/NLTK version remains available in Git history.

Before rebuilding, README.md, app.py, templates/index.html, templates/output.html, and LICENSE were reviewed through GitHub. The original tagged each cleaned token separately with NLTK. This rebuild sends the full original document to winkNLP before grouping. It does not claim equivalence with the broader NLTK toolkit or identical accuracy.

## Run

Use Node 24 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
```

Pinned runtime packages: winkNLP 2.4.0, wink-eng-lite-web-model 1.8.1, PDF.js 6.5.438, bundled with Vite 8.4.0. Models, workers, character maps, font data and WASM assets are self-hosted. Documents and text are processed in browser memory. The attached personal résumé was used locally for QA; it is not bundled in the Site or source repository.

The predev and prebuild scripts copy character maps, standard fonts, WASM files and their bundled licenses from the pinned PDF.js dependency. These generated assets are ignored by Git and included in dist. No CDN is required at runtime.

## Deploy

The production build is a static site in `dist/`; no Python server or backend is required. Vite uses relative asset paths for root and subdirectory hosting.

### GitHub Pages

In Settings → Pages, set Source to **GitHub Actions**. The included Pages workflow runs tests, builds, uploads `dist/`, and deploys on pushes to `main`. After enabling Pages, run **Deploy Pages** from Actions if the initial push did not deploy.

### Vercel or another static host

Import this repository, use Node 24, install with `npm ci`, build with `npm run build`, and publish `dist/`. Vercel settings are included. No environment variables are required.

## Workflow

The logo is a keyboard-accessible Start over button. It clears both inputs, keywords, selections, copy messages and résumé comparisons, cancels pending work, restores Paste text, and focuses Step 1. This updates application state without reloading or navigating the page. Header padding below the logo uses the same responsive spacing value as the space above it.

1. Input: Paste text or choose a PDF; Analyze advances on success. The button supplies the analysis loading message; PDF page extraction can supply contextual progress. Validation failures remain on Input.
2. Keywords: Only nonempty categories appear. Each accordion has its own bordered box and starts closed. Categories has a local underline and a collapsed checkbox disclosure. Filters control category visibility, independently of accordion expansion. Hiding a category clears its selections. Copy appears only for selected words and copies each selected spelling once. Clipboard failures provide an announced manual-copy field. The Copy button remains red; its green success confirmation is aligned inside the header's content boundary with spacing and no shadow.
3. Résumé: Continue compares selected keywords when any are selected, otherwise keywords in the visible categories. The scope is stated on screen. Choose a résumé PDF and Compare résumé to see the actual PDF with green exact and amber dashed partial highlights. Controls toggle highlight types, navigate pages, and zoom. Highlighted text is also available as a readable list. Back preserves the source input and keyword state. Changing the source clears résumé state; changing keyword scope clears old highlights while retaining the chosen résumé file.

## Copy bullet prompt

Step 2 includes a secondary Copy bullet prompt button. It works before a résumé is uploaded. The copied text includes the complete analyzed job description plus all words in checked categories, independent of individual word selections. Unchecked category terms are omitted from the keyword section; the original job description remains complete.

The prompt asks the recipient to choose Perfect resume for role, Maximum resume for my experience, Optimal resume for my experience, or Add to global resume. It requests bullet-specific drafts, initial exact job-description phrasing with iterative wording adjustments, confirmation of relevant experience omitted from the attached résumé, and placeholders for unconfirmed details. Aspirational skill/accomplishment bullets are separated under Future master résumé. The user attaches their résumé separately in the receiving chat. No AI generation or résumé attachment is embedded in the clipboard payload.

The existing Copy keywords button still copies only individually selected words. Both copy actions support an announced success confirmation and a labeled manual-copy field when clipboard access fails. Copy bullet prompt is disabled when all categories are unchecked. A research-backed résumé rules file remains a separate future task; no résumé-formatting research claims are built into this prompt.

## Matching rules

- Exact: case-insensitive, NFC-normalized whole lexical tokens. C++, C#, .NET and Node.js remain whole tokens. Different technical spellings are not silently treated as equivalent.
- Phrase: adjacent exact tokens are combined when the same consecutive tokens occur in the input. Whitespace and hyphens can separate words; sentence punctuation cannot be crossed. A phrase can cross PDF text-item boundaries, with each highlighted part mapped back to its original text run.
- Partial: two different alphabetic ASCII English words share at least five starting letters, covering at least 70% of the longer word. For example, developed/developers can match. Short words, punctuation-bearing names, arbitrary substrings, synonyms and semantic equivalence do not qualify. Exact matches take priority.
- There is no fit score, synonym inference, or automatic résumé rewriting.

## Structure

- src/core/analyze.js: one full-document contextual POS pass; original token spelling and offsets.
- src/core/words.js: surface spelling restoration and case-insensitive category deduplication. No stemming, lemmatization, stopword removal, or British-to-American display normalization.
- src/core/categories.js: explicit Universal POS mappings. Nouns, proper nouns, auxiliaries, verbs, adjectives, adverbs, pronouns, determiners, adpositions, conjunction types, numerals, particles and interjections remain distinct. X is Unclassified terms; unexpected tags are labeled explicitly. Punctuation, whitespace and standalone symbols are excluded.
- src/core/state.js and src/main.js: source/analysis/filter/selection state, sequential navigation, focus, cancellation and clipboard handling. state.resume stores the résumé file, scope, extracted page text/layout, comparison spans, active page and zoom.
- src/core/pdf-content.js and src/pdf-extraction.js: PDF validation, cancellable document lifetime, text extraction and character-to-text-item mappings.
- src/core/compare.js: pure explicit lexical matching and per-run highlight offsets.
- src/analysis-client.js, src/compare-client.js and src/workers: cancellable worker transport for NLP and matching.
- src/resume-workspace.js: résumé lifecycle, stale-request guards, navigation, zoom and errors.
- src/pdf-preview.js: PDF.js canvas and selectable text layer with DOM-safe highlight marks. One page is rendered at a time, with a six-million-pixel canvas limit and cancelled superseded renders.
- src/render.js: safe keyword DOM rendering with native controls.

## Limits and known limitations

English POS predictions remain imperfect, particularly for technical vocabulary and sentence-initial capitalization. For example, React is tagged VERB in one reviewed fixture. C++, C#, .NET and dotted identifiers are reconstructed after full-context tagging and inherit their first lexical component's model tag; no dictionary replaces those predictions. Words can appear under multiple tags when their contextual use differs, while copy deduplicates selected spelling.

Partial matching is a spelling heuristic, not semantic analysis. It can connect unrelated words with similar prefixes and miss related terms that do not satisfy the rule. Only the active selected/visible keyword scope is highlighted; unchecked grammatical groups are not compared implicitly.

PDF reading order follows the content stream with spacing inferred from line markers/positions. Multi-column layouts, tables, unusual font mappings, ligatures and hidden text can affect extraction, phrase adjacency or highlight placement. The canvas preserves the original PDF layout; text-layer highlights can be approximate with unusual encodings. OCR is excluded. Entirely image-only/blank documents fail explicitly; mixed PDFs warn about pages without text. Sparse scans with machine-readable headers cannot always be identified as scans.

Limits: 60,000 extracted/input characters, 8 MB per PDF, 30 pages, 45-second processing timeout. Password-protected PDFs require an unlocked copy. Modern browsers with Web Workers are required. PDF preview zoom scrolls within its own container on narrow screens.

## Official references reviewed

- https://winkjs.org/wink-nlp/wink-nlp-in-browsers.html
- https://winkjs.org/wink-nlp/part-of-speech.html
- https://github.com/winkjs/wink-eng-lite-web-model
- https://mozilla.github.io/pdf.js/getting_started/
- https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html
- The installed PDF.js TextLayer implementation and pdf_viewer.css.

See VERIFICATION.md for executed checks.
