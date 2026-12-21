# IGCS0478 teaching resources and Paper 2 practice

This guide describes the December 2026 revision for syllabus **2026–2028,
Version 6**. Start at [the homepage](index.html) for Topics 1–10. Use the
[resource library](resource-library.html) to find a lesson, both textbook
extracts and related practice. Classroom numbering can differ from the syllabus
and the publisher's worksheet numbers.

## Local classroom preview

From the repository root, run `python3 scripts/preview.py`. Enter the class
password at the hidden prompt, then open [the preview](http://127.0.0.1:8047/).
The server also accepts `IGCS_RESOURCE_PASSWORD` from the environment. No
JavaScript installation or build step is needed. Stop with Ctrl+C. Restart
after adding or renaming files so the server refreshes its file list.

- The homepage, privacy page, chapter hubs, standard public slide pages and
  original Topic 3.2 exercise open directly.
- The library, past papers, PDFs, illustrated lessons, editable decks, quizzes,
  worksheet guides, interactive labs and student downloads require the class password, including
  through direct links. This same access also covers worked answers, publisher
  answer PDFs and slide notes. Consider that when sharing materials for a test.
- The server excludes `resources/teacher/` entirely. Even an unlocked browser
  gets a 404. These files are ignored by Git. Keep a private backup of the
  local solutions and open them directly from the checkout.
- Sessions expire after eight hours or a restart. Choose **Lock resources** in
  the course navigation or on the download confirmation page. Other tabs at
  the same preview address recheck access and hide protected lessons.
  Locking keeps local study progress. On shared devices, clear it separately
  in **Study → Manage progress** before locking. Close PDF tabs and remove
  local copies of downloaded files when finished.

The local server binds to loopback only. GitHub Pages uses a separate browser prompt. Files and source code on GitHub are publicly readable. Never expose the source folder
through a static web server. For the GitHub Pages prompt and
the limits of password protection, see [the release guide](README.md).

Prior public revisions contained older documents and solutions. Treat the
old tasks as practice. A normal update to main does not remove historical
copies or change other branches.

### Rehearse a release on this computer

Run the following from the checkout. Use Python 3 with lxml, Pillow and
pypdfium2 for the complete checks. See the [browser tests](scripts/tests/README.md)
for the local Playwright setup. The build uses a new directory outside Git.

```sh
python3 -B scripts/check_site.py
python3 -B scripts/test_preview.py
python3 -B scripts/test_observatory.py
python3 -B scripts/test_package.py
run_dir="$(mktemp -d)"
python3 -B scripts/package_site.py --output "$run_dir/site"
python3 -B scripts/test_release.py --bundle "$run_dir/site" --json "$run_dir/access.json"
python3 -B scripts/review_scope.py --bundle "$run_dir/site" --output "$run_dir/rights"
node scripts/tests/run.mjs --bundle "$run_dir/site"
python3 -B scripts/preview.py --bundle "$run_dir/site" --port 8054
```

- `public/` contains the visitor pages and their dependencies. The classroom
  sign-in and old links need the gateway. Serving only static files leaves
  those links unresolved.
- `classroom/` is a separate tree for protected pages, data and downloads.
  Keep it outside the public document root. The gateway checks access on each
  request, including old names. Teacher solutions are excluded from both trees.
- `control/` holds the path and checksum manifest, redirect table and scope
  ledger in CSV and JSON. Keep it private. The ledger joins the 307 original
  observations to the current catalogue by path and records replaced URLs
  separately. Its access column reflects the owner's local password setting.
  Source notes and access choices do not establish permission to redistribute.
  The owner confirmed the 20 credit names and nine photographs on the homepage.

The separate `review_scope.py` report uses PyMuPDF to check searchable PDF
text and reads slide text in presentation order. It records source observations,
version, date, checksum and local access separately from permission to distribute.
Check pages without searchable text and any contracts separately. The report
does not change the scope of access. Keep it outside the site.

To inspect a historical package use
`python3 -B scripts/test_release.py --bundle "$OLD_SITE" --bundle-only`.
This verifies the two ledgers, inventory, file contents and ZIP members
without running archived code. Format 1 packages lack a baseline snapshot
and build fingerprints. Their four observational fields can only be
cross-checked between the two ledgers. Format 2 also records configuration
and tool hashes. Integrity checks alone do not authenticate the source.
The default `--check-current` additionally checks the current checkout
and local access rules. Earlier preview launchers keep their original notes
and show current question counts and the question index fingerprint.

Edit `scripts/site-policy.json` when adding or removing site pages or assets.
List PDFs and PPTX files in `resources/catalog.json` with current checksums.
Unlisted slide images stay in the checkout. The build rejects references to
omitted files, unclassified site files and unreviewed ZIP contents. Rebuild
into a fresh directory after changes. Keep private rehearsals on this machine.

For the current migration, back up the four teacher files to a new private
directory outside the project. The ZIP is unencrypted. Keep the directory on
private storage. Check Git history, dependency versions, the P2 archive and
independent backup manifest, both student packs and the teacher backup.

```sh
TEACHER_BACKUP="$(python3 -B scripts/backup_teacher.py "$NEW_PRIVATE_DIRECTORY")"
python3 -B scripts/audit_checkout.py --archive "$P2_ARCHIVE" \
  --teacher-zip "$TEACHER_BACKUP" --manifest "$P2_MANIFEST" --json "$NEW_REPORT"
```

Before deployment, recheck distribution permissions, the actual host's
unauthenticated routes and all previously shared downloads. Treat earlier
teacher files as disclosed. This local workflow leaves remote repositories,
deployments and Git history untouched.

## Search, presentation and interactive labs

Press **/** outside an input or select **Search course**. Search by lesson number
(such as 3.1), English keywords or Chinese topic and lab terms. Use the arrow
keys and Enter to open a result. On phones the course menu opens beside Search.
Use Esc to return to its button. All topics restores the chosen mode and byte
in the same tab. The Binary lab link on the home page carries the current byte
into the lab. A direct link to `labs.html#binary` still starts at 182.

Try **题库**, **复习笔记**, **Topic 9 课件** or **Topic 7 assessment**.
**3.2 工作纸** lists the interactive lesson 3.2 worksheet and the printed
worksheet numbered 3.2 used in lesson 3.3. In the resource catalogue,
**Topic 1** applies the same chapter filter as the dropdown.

On a chapter page, **Slides** embeds the lesson and **Present** starts the
presentation. Use the slide picker, left and right arrows or a swipe to move.
**F** toggles full screen and **B** temporarily blanks the display. Illustrated
lessons use **A** to show the answer. Some browsers restrict full screen inside
an embedded preview. **Open in full page** keeps the current slide, viewing
mode and step.

The older slide viewer has four choices in the bottom bar.

- **Auto** reflows text on portrait phones. On a classroom display it splits
  long slides into steps when the fitted layout would hide text.
- **Slide** shows the full design. Press **R** to switch between fitted and
  original layout on adjusted slides. Use **+** and **−** for 1× to 4× zoom,
  or **Z** to toggle 2× and reset.
- **Read** (**V**) keeps the text in one column. Use the up and down arrows
  to scroll. Rotate the phone in Auto to see the full design.
- **Steps** (**S**) breaks up dense content and repeats table headers. Use
  the up and down arrows to step through the current slide. To reopen a step
  use a link such as `?present=1&view=steps&step=2#slide-5` on the deck URL.

For offline teaching, run the local preview with a complete local copy of
the site. Slide fonts use the system stack and the compact Topic 5 decks use
local artwork. External links still need a connection.

The [labs](labs.html) cover binary and file size, packet delivery, the CPU
cycle, interrupts and translators, drawing vocabulary clues, control systems,
sorting and searching, loop tracing, SQL and combined gates. Select **Present**
to hide course navigation. Experimental values and drawings last for this page
only. The SQL exercise reads the example TRIP table using a subset of SELECT.
Expand the syntax guide beside either editor for a working example. Leave
space between a number and the next keyword, as in `Open = 1 AND Fare > 5`.
The loop tracer offers three editable input examples with equivalent Python.

Course links on the 3.2 input and output devices worksheet open a new tab.
Keep the worksheet tab open while working. Reloading it clears the answers.

Run `python3 -B scripts/build_teaching_hubs.py` after updating chapter or lab
titles. It also regenerates the search directory and lab menu from
`scripts/build_directory.py` and attaches the shared navigation to course pages.
Only add public titles, search terms and paths to this directory.

## Finding materials

Use the four homepage modes to choose lessons, revision, practice or teaching
materials. Every topic also links directly to its glossary. The two papers
share the same 2026–2028 edition. [Editions & sources](editions.html) defaults
to study files, with the original Version 4 syllabus under Archive. Expand a
row for the source, page ranges and file checksum. The library preserves its
previous-edition section for earlier reading lists.

| Page | How to use it |
| --- | --- |
| [Resource library](resource-library.html) | Choose a topic. The 36 classroom lessons have 72 Cambridge and Hodder reading extracts. Check printed ranges before assigning pages. |
| [Worksheet guides](worksheet-guides.html) | Match 12 Cambridge worksheets for Topics 3–6 to publisher answers and classroom marking notes. Hodder workbook keys are listed separately. |
| [Command words](command-words.html) | Practise 13 command words with bilingual prompts and revealable sample answers. |
| [Past papers](past-papers.html) | Choose Paper 1, Paper 2, the 15-mark question index, [2026 reports](past-papers.html#latest) or the 2022 archive. |
| [Mixed Paper 2 practice](paper2-mixed-practice.html) | Allow 25 minutes for four original tasks worth 20 marks. Print a blank copy or use the on-page self-assessment before reloading. |

Topics 1–6 include chapter quizzes. The original Topic 3.2
[greenhouse exercise](topic-3-hardware/homework/input-output-devices.html)
omits answers when printed. Classroom lessons 3.3 and 3.4 use Cambridge
worksheets 3.2 (storage) and 3.3 (MAC addresses). Lesson 4.2 covers both
worksheets 4.2 (translating) and 4.3 (IDE).

### Study room

The [study room](study.html) and its JSON data require classroom access.
Each chapter has a deck and a five-question check. Use **Definition first**
to practise in reverse. On the back, choose **Review again** or **I know it**.
The filter offers all, new, review and known cards. Use the arrow keys to move,
Space to flip and 1 or 2 to rate a revealed card. There are 394 classroom
cards with Chinese labels and English explanations. They cover the 357 main
terms and 37 additional concepts from the extended Paper 2 glossaries, including
six logic gates. These short explanations are separate from the source text.

[My mistakes](study.html?mode=mistakes) shows the latest incomplete marks
from 50 new short questions and 113 chapter questions. Questions with no mark
stay off the list. Check automatic questions or use a marking guide for written
work. In Topics 1–6 each checked point updates the score immediately, with
a separate zero option. In Topics 7–10 select **Record** after self-assessment.
Retry each set separately using its original question numbers. Full credit
removes an item from the list. Restarting a quiz clears its inputs and keeps
saved marks. No past-paper, lab, mixed-paper or worksheet scores are tracked.

Card ratings and per-question scores are kept in localStorage under
`igcs0478:study:v1:` with one key per topic. Answer text is never written
to the store or sent to analytics. Records are shared by users of the same
browser profile and origin. Use **Manage progress** to clear one topic or all
topics before leaving a shared computer. Locking resources keeps progress.
With storage blocked, retries work within the current page only.

Edit `resources/study-cards.json` and `resources/study-checks.json` for the
short activities. Keep card keys in sync with glossary terms. For the full
quizzes edit the original six quiz data blocks or the four practice pages.
Run `python3 -B scripts/build_study.py` to regenerate the review index, or
rebuild all hubs as described below. IDs follow the existing question numbers.
When replacing or reordering questions, change the storage version in
`assets/study-progress.js` so prior scores cannot attach to different prompts.

### Paper 2 classroom sequence

The four illustrated decks contain **98 slides**. Each chapter has a web lesson,
an editable PPTX, revision notes, searchable terms and practice. Open
**Flashcards & Quizlet** on its resources page for the chapter study materials.
The extra glossary remains at `keywords-extended.html`.

| Chapter and practice | Slides | Hodder terms | Classroom activity |
| --- | ---: | ---: | --- |
| [7 Algorithm design](topic-7-algorithm-design/practice.html) | 26 | 30 | Trace totals and bubble sort. Filter 188 PMT entries by skill or error type and jump to question and answer pages. |
| [8 Programming](topic-8-programming/practice.html) | 31 | 27 | Trace a two-dimensional array and predict file operations. Download fresh test inputs to reproduce the traces. |
| [9 Databases](topic-9-databases/practice.html) | 19 | 15 | Predict results and try read-only queries on the six TRIP records. |
| [10 Boolean logic](topic-10-boolean-logic/practice.html) | 22 | 4 | Review six gate symbols and translate between expressions, circuits and truth tables in three new tasks. |

The [Topic 8 reading index](topic-8-programming/resources.html) distinguishes
classroom selections from full extracts, including their different opening
and closing pages. The four original Topic 10 terms and the six gate symbols
are separate study aids. PPTX notes include model answers and teaching prompts.
The 15 credited figures are mapped in `resources/lesson-figures/sources.json`.
Topic 6 has three editable decks with 43 slides. The five new chapter decks cover
the first 21 lessons in 81 slides. This brings the total to **12 editable
PPTX files and 222 slides**. The first five decks supplement the original HTML
presentations. Their lesson start pages are listed under Teaching materials.
Each Topic 7–10 quiz has 12 automatically scored questions and two four-mark
self-assessments. Open the activity shortcut on the chapter hub for the demo.

### Independent assessment and practice

Use [Observatory shift](paper2-observatory.html) for the new 30-mark, 50-minute
assessment. The [offline ZIP](resources/practical/observatory/student.zip)
has a printable worksheet, cloud readings and a booking table in CSV and SQL.
Use one table import method. The new scoring guide and reference program live
under the ignored `resources/teacher/observatory/` directory. Keep a private
backup. Rebuild with `python3 -B scripts/build_observatory.py` after editing
the worksheet, styling or data. Run `python3 -B scripts/test_observatory.py`.

Reserve the following activities for practice. Earlier copies of the download
included solutions and the independent teacher paths also existed in Git.

Distribute the [student ZIP](resources/practical/paper2-classroom-pack.zip).
It contains `student-brief.txt`, `books.csv`, `books.sql`, `stock.csv` and
`stock.sql`. These are original classroom activities.

1. **Plan and implement.** Read five valid integer scores from 0 to 20 inclusive.
   Validate type before range in the implementation. Report total, mean and
   highest score, save the summary and reopen it for verification.
2. **Practise SQL.** Use BOOK for the worked example. In the browser, predict
   how brackets change TRIP results, then edit a query and compare the rows.
   The browser runs a limited read-only SELECT interpreter. It displays
   results for comparison and does not grade arbitrary SQL submissions.
3. **Practise independently.** Use the separate STOCK dataset. Import the CSV
   as STOCK or run the SQL script in a fresh SQLite database. Choose one
   loading method. Use ASC/DESC in SQLite and ASCENDING/DESCENDING for
   examination notation.
4. **Apply Boolean logic.** Draw the bicycle-hire circuit and complete all
   eight input combinations, including the intermediate pass check.

The local teacher files are `resources/teacher/scores_model.py` and
`resources/teacher/teacher-answers.txt`. Neither is in the student ZIP.
Most examination programming questions require pseudocode. The 15-mark
scenario allows pseudocode, Python, Visual Basic or Java. In Version 6,
ROUND accepts an identifier or expression.

## Catalogue and past-paper coverage

[The catalogue](resources/catalog.json) lists **400 distinct PDF paths**.
There are 227 chapter PDFs, four shared syllabus PDFs, one Cambridge
programming-scenarios PDF, 128 exam PDFs, two examiner reports and 38 files
outside the resources directory. Those 38 include the full coursebook, 12
original worksheets, six sets of PMT flashcards and 19 earlier copies.
The separate `classroom_decks` list covers 12 editable presentations.
Full chapters and extracts can share pages. Search the [register](editions.html)
by topic, type, title, file name or component. Use All files to include the
2022 exams, the previous syllabus, six older Theory copies and 12 earlier
Hodder extracts. Unlisted publication years are labelled on the study view.

| Past-paper group | Coverage | PDFs |
| --- | --- | ---: |
| 2023–2025 | 42 question paper and mark scheme pairs, 21 per paper, including March 2024 Paper 22 | 84 |
| February/March 2026 | Components 12 and 22 with mark schemes and one shared report | 5 |
| May/June 2026 | Components 11–13 and 21–23 with mark schemes and one shared report | 13 |
| 2022 archive | 14 pairs in the earlier format, seven per paper | 28 |

The 15-mark index has 25 entries. Twenty-four have usable marking guidance.
**May/June 2025 Paper 22 Q10 was withdrawn**. Its mark
scheme link opens the withdrawal notice. Exclude it from scored practice.
In `resources/past-papers.json`, `sourcePages` points into the original
compilations. Scenario `qpPages` and `msPages` refer to the individual PDFs.

### Editions and page boundaries

The catalogue records filenames, page counts, SHA-256 hashes and one-based
source page ranges. For joined excerpts, read `source_pdf_ranges` and
`printed_ranges` in order. Single ranges use `source_pdf_pages` and, where
available, `printed_pages`. Whole shared pages may include adjacent material.

- The Cambridge University Press coursebook, second edition, has 412 supplied
  PDF pages. Add 11 to the printed page number to locate the source PDF page.
- The 2021 Hodder textbook by David Watson and Helen Williams has 404 supplied
  PDF pages. Add 12 to the printed page number. The two Hodder workbooks cover
  Topics 1–6 and 7–10 respectively, with matching answer PDFs.
- The [Cambridge syllabus](https://www.cambridgeinternational.org/Images/697167-2026-2028-syllabus.pdf)
  is the 2026–2028 edition, Version 6. The September 2026 [update](resources/syllabus/0478-2026-2028-v6-update.pdf)
  covers ROUND on p. 41. The library includes topic slices, Paper 2
  conventions and command words. For Topics 7, 9 and 10 the suffix of a
  syllabus link is the numbered objective within that topic. For example,
  Syllabus 7.4 means Topic 7 objective 4. Lesson 7.2 is a classroom sequence
  number. These identifiers are searchable separately.
- PMT materials include 24 paired question and answer groups and summary
  notes. Supplied definitions are labelled separately. The Topic 7 index uses
  compilation question numbers and page ranges.
- ZNotes Theory covers Topics 1–6. Topic 4 begins on source PDF page 15.
  Check the personal-use notices before distributing third-party materials.
- The Hodder source transcriptions retain 359 rows. The classroom TSVs and
  glossaries have 357 terms after excluding two Topic 4 summary rows.

### 2026 materials and publisher links

The [2026 collection](past-papers.html#latest) contains the two series above.
The source URLs in the catalogue identify copies from BestExamHelp and the
June report from Dynamic Papers. Previous checksums for the two replaced
question papers are kept in `previous_sha256`. The new May/June 22 p. 9 has
a blank trace table. Report links in the collection open at each component.
In the question finder they open at the start of the discussion for the
whole numbered question. A discussion may continue over several pages.

The [Paper 2 lesson guides](resource-library.html#paper2-supplements) map
12 lessons to online revision, local PMT pages and 102 practice parts.
Save My Exams and ZNotes Practical are external links only. Some material
may require an account. Use the chapter title to check the destination.
ZNotes Practical 03 is Boolean Logic and 04 is Databases. Verify editions,
page boundaries and permissions before adding local copies. The catalogue's
`supplements` section supplies these mappings to the hub generator.

### Question finder

[Search by topic or paper](question-index.html). The 3,270 entries include
1,598 marked parts from 64 papers and 1,672 parts from 782 numbered problems
in 24 PMT compilations. The index links 706 PMT entries to 705 exam parts
and links 22 more to equivalent PMT entries. Grouping these 728 copies leaves
2,542 displayed groups, including [922 single-source PMT groups](question-index.html?source=unmatched).
Further overlaps may exist. Chapter and skill labels are teaching suggestions,
especially for older syllabuses.

Source confirmation is separate from duplicate matching. Of 1,672 PMT parts,
1,671 have a series and component. [PMT 4.2 Q1](question-index.html?session=unknown)
occurs as Q10 in both May/June 2015 components 11 and 13. The PMT question
and mark scheme each show the same five statements on page 2, with no
paper code. Keep both candidates until a source identifies the component.
See [source checks](scripts/audit/pmt-origins.tsv)
and [additional matches](scripts/audit/pmt-matches.tsv) for the reviewed pages,
paper references and reasons for grouping.

Use **Practice** on a chapter page or in the resource library to open one
of 36 ordered sets. The [lesson picks](question-index.html?source=assigned)
contain 332 distinct parts worth 967 marks, with links to the questions
and answers. [February/March 2026](question-index.html?source=assigned&year=2026)
contributes 30 parts worth 83 marks across 24 lessons. All six
[May/June 2026 papers](past-papers.html?season=May%2FJune#latest) are
reserved for full mock exams. The complete PMT collections remain available.
[Lesson 7.2](question-index.html?lesson=7.2) follows the classroom order.
[Syllabus 9.4](question-index.html?find=syllabus+9.4) covers the selected
questions for both Lessons 9.2 and 9.3. An objective identifies relevant
lesson sets, so an individual question may cover a different objective in
the same lesson. In Topics 7, 9 and 10 the number after the dot denotes the
learning objective within the topic.

The finder searches bilingual tags, source labels and question references.
It does not index the full text of the PDFs. Try `CPU`, `奇偶校验`,
`ARQ 0478/13`, `课时 7.2` or `考纲 7.4`. On phones, open **Filters**
for source, marks and component. Selecting a tag replaces the search text
and keeps the other filters. The Topic 7 question map groups whole PMT
questions by skill, while the finder works at the marked-part level.

Use [PMT 7](question-index.html?find=PMT+7) to browse a compilation, or combine
its code with a question number, such as PMT 7 Q122(c). Components use the
full code, such as 0478/21. An index ID such as 3.2-75-d opens just that part.
The chapter filter uses the original `topic` of each source. For PMT this
is always the chapter in the compilation code. The tested skill filter, such
as [Topic 4](question-index.html?topic=skill-4), uses `assessed` where present
and falls back to `topic`. It can find parts filed under another chapter.

For each cross-chapter match, read the part and its stem, then give all copies
the same bilingual `skill` and `assessed` list. Put the main topic first and
list additional topics only when the part also assesses them. Keep the original
`topic`, question numbers and pages. For example, PMT 3.2 Q75(d) and w2313 Q1(d)
both assess operating systems in Topic 4. Run `python3 -B scripts/check_site.py`
to catch missing or inconsistent annotations after edits or reimports.

The data source is `resources/question-index.json`. Each key under `sources`
maps to a question file and its answer file, or null. A key such as `w2421`
identifies October/November 2024 component 21. Numeric keys are PMT collection
codes. The `q` and `part` fields use that file’s numbering. For example, part
`a(i)` means (a)(i). The second sequence in PMT 8.2 uses the Scenarios label.
Page numbers start at the PDF cover. Optional `start` points to an earlier
stem. `answer` is a starting page or null. `score` is the printed value,
including the original 15 for the withdrawn question, which is flagged.
Use `same` only for a verified matching part, with the same mark value.
Leave `origin` blank or absent for a PMT item whose original paper is unknown.
Set `originStatus` to `unattributed`, `unverified` or `ambiguous`. For an
ambiguous attribution list the verified alternatives in `originCandidates`.
Use `searchTags` to define each English tag with a Chinese label followed by
aliases. Assign `tags` to the marked part and all its verified copies.
Check the task and its answer before adding tags drawn from a prompt with
multiple-choice options. Keep filenames and question IDs stable.

In `resources/teaching-coverage.json` each lesson has an ordered `questions`
list, `syllabus` objectives and `practice` links to PMT collections. Choose
parts with confirmed answer pages and exclude withdrawn items. Run
`python3 -B scripts/build_teaching_hubs.py` after editing the index or lesson
sets, then `python3 -B scripts/check_site.py` to verify the generated pages,
search labels, sources and lesson assignments.

For new scans, check the printed number, stem, part, marks and answer before
adding a match. Inspect all references after changing page order.
PMT 1.1 Q37 and 7 Q122 point to the original exam keys due to mismatched
answers. PMT 1.1 Q22(c) has separate teacher guidance for a missing key.

### Legacy files

The loopback server resolves 24 old PDF URLs and four earlier 2.4 slide URLs
using `scripts/legacy-paths.json`. Twenty PDFs were byte-identical, and the
other four workbooks matched in text and rendered content across 55 pages.
The four legacy slide routes open the first replacement slide in their section.
A local backup outside this checkout retains the originals, manifest and
443 production screenshots. The 15 locally available Git revisions showed no
page references to the screenshots or four old slides. External bookmarks
cannot be ruled out. In package mode the gateway redirects to the canonical URL
after checking access, preserving the query and browser fragment. GitHub Pages
uses the bookmark redirects in the release guide. Keep the archive private.
Removing tracked working copies does not shrink earlier Git history.

## Maintenance and checks

- Edit lesson mappings in `resources/teaching-coverage.json`, then run
  `python3 scripts/build_teaching_hubs.py` to refresh the ten hubs, reading
  indexes, homepage chapter links and Topic 1–6 glossaries.
- Edit `resources/past-papers.json`, then run `python3 scripts/build_past_papers.py`
  to refresh the five past-paper tables. Keep the PDF catalogue in sync.
  Use `reports[series].components[code]` for the first report page and the
  numbered question headings. Mirror `reports` in the question index.
  The Latest table reuses the newest series from the other tables.
- Keep `resources/classroom-lessons.json`, the web lessons, PPTX files, notes
  and student brief aligned. Update hashes in `resources/catalog.json` after
  replacing a deck or PDF.
- Set resource icons explicitly on links and buttons with `data-icon`, using
  a name from `assets/resource-icons.css`. Load this stylesheet once per page.
  For generated sections, edit the lesson manifest or the rendering code in
  `scripts/build_teaching_hubs.py` or `scripts/build_past_papers.py`. For
  hand-authored sections, edit the HTML. The former post-processing command
  `python3 -B scripts/add_resource_icons.py` now checks icon names, local SVGs
  and stylesheet links without writing to the site. The same check runs in
  `scripts/check_site.py`.
- Run `python3 -B scripts/test_preview.py` to test the local access rules
  and verify the five practice ZIP entries against the individual downloads.
  The Observatory tests check the separate four-file assessment pack.
- See [privacy settings](privacy.html) and [analytics setup](ANALYTICS.md)
  for visitor statistics. Local previews are excluded from collection.

Run `python3 -B scripts/check_site.py` with lxml installed to validate resource
hashes, matching sets, question and marking pages, matched parts, classroom
routes, internal links, anchors, presentation playlists and referenced images.
Install Pillow for raster decoding and pypdfium2 for physical PDF page counts.
The December check uses 400 catalogued PDFs and 12 editable presentations.
It does not contact external sites. Test interactive features with the preview
after rebuilding. Topic 5 lists load visible thumbnails on demand and retain
only the current slide and its neighbours during presentation.
