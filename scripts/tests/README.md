# Browser regression checks

Run from the repository root with Node 20 or later and Python 3. The runner
starts a temporary loopback preview on a free port, with a random classroom
password and isolated browser contexts. It blocks requests to other origins
and fails on script errors or unexpected HTTP errors. It writes no login
state, screenshots or exported answers.

Install the test dependencies once, then try the existing Playwright Chromium.

```sh
npm ci --prefix scripts/tests --ignore-scripts --no-audit --no-fund
node scripts/tests/run.mjs
```

If Playwright reports a missing browser executable, use
`scripts/tests/node_modules/.bin/playwright install chromium` and rerun.
The suite uses headless Chromium and does not need the system browser.

## Useful commands

```sh
# Exercise the 26 projection edge cases at all three viewport sizes.
node scripts/tests/run.mjs --quick

# Run individual groups after a change.
node scripts/tests/run.mjs quizzes cards printouts
node scripts/tests/run.mjs navigation controls projection

# Check a local package against the current repository fixtures.
node scripts/tests/run.mjs --bundle /path/to/package
```

Use `PYTHON` to select the interpreter if `python3` is unavailable.
The runner stops on the first failure. Re-run the failing group with the
same flags to isolate it. The Python site and access checks run separately.

## Coverage

| Group | What it verifies |
| --- | --- |
| `quizzes` | Cross-tab correction, conflict confirmation and reset, draft retention, fetch and decode, numeric formats and partial credit |
| `cards` | Shuffle and face preservation, 394 translations, 50 quick checks, cross-tab retry counts and bilingual links from 14 glossaries |
| `printouts` | A4 page counts, continuation headers, blank classroom copies, long personal answers and mixed practice |
| `search` | Worksheet numbering, Chinese resource terms, cross-topic assessments, bilingual tag pairs, assessed skills, paper and PMT references, compact forms, parent questions, withdrawn questions and 36 lesson sets |
| `papers` | All 220 indexed 2026 question, answer and report links, 412 catalogue records, topic search against chapter filters and legacy file responses |
| `navigation` | Home routes and search links, register values, acknowledgements, mobile menu, keyboard focus, worksheet links and lab history |
| `labs` | 1,024 shifts, invalid input and recovery, tracing, sorting and SQL feedback |
| `offline` | Local icons and layout in four compact Topic 5 decks at five widths |
| `controls` | Projection controls, step retention across view changes, zoom, fullscreen, blanking, switching to full page, footer-only step prevention, deep links, orientation and binary shift examples |
| `projection` | 43 embedded lesson links, 407 slides each at 390×844 and 1024×720, plus 26 long slides at 1366×820 |
| `bookmarks` | Visitor navigation, cross-tab access and preserved work, PPTX and PDF download confirmations, 24 old PDF bookmarks, four slide links and assessment deep links |

The headless browser downloads PDFs. The bookmark checks compare the final download
URL including its last-page fragment and the downloaded bytes. The archive audit
compares replacement workbook pages against their original versions separately.

The print tests generate A4 PDFs in memory and check page counts and screen
state. The ten blank chapter papers total 22 pages, plus two for the mixed
practice. With `pypdfium2` available in the selected Python environment, the
tests also compare each blank page before and after marking, check names and
continuation labels, and verify long responses across page breaks. The offline
checks keep the local server available and deny external dependencies.

When teaching material changes, confirm the expected counts, slide numbers
in `presentation.mjs` and representative syllabus examples against the new
material before updating the assertions.

## Static site

For a copy served under `/IGCS0478/`, provide the class password through
`IGCS_RESOURCE_PASSWORD` and run `node scripts/tests/pages.mjs http://127.0.0.1:8123/IGCS0478/`.
This checks the front-end prompt, return address, cross-tab lock, document links
and teacher-file exclusions. The loopback Python preview uses a separate session.
