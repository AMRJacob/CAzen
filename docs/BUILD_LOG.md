# CAzen — Build Log

A running record of what has been built, decided and learned, so progress can be tracked over
time and so any session (or any model) can pick the project up cold. Newest entry first.

Everything in an entry is drawn from the repository itself — commit history, the source tree,
the migration files — rather than from recollection, unless a line says otherwise.

This file lives in the repository at `docs/BUILD_LOG.md`; the project-knowledge copy is written
from it.

---

## 2026-12-18 — Temperatures for weather saved without one

Jacob still saw no temperature on the 12/14 OAC report: the page had saved "Mostly Cloudy" before Monday's fix and never asked again.
- **A page whose weather has no temperature goes back for it** on opening, while the weather service still keeps that day (its last six). The line keeps its own words, with the temperature added after them ("Mostly Cloudy, Mid 40s°F": `withTemperature`). A page past the six days is left as it is.
- **The report form** adds the looked-up temperature to a page's weather that has none, as long as it hasn't been changed in the form.
- **Past visits are looked up at the project.** The ↻ and the automatic look-up used where the phone was, which from the office asked about the office. The phone's position is now used only for a visit happening now (within four hours); otherwise it's the project's location.
- Checks: `checks/weather.test.ts` (extended), `checks/t_temperature.py`.

---

## 2026-12-18 — Issuing again from a page keeps the page's day, time and weather

Jacob's Westrock OAC report (FR-002, from the 12/14 page) was issued at 2:19 PM and replaced from the same screen at 4:08 PM; the replacement went out dated 12/18 with no time or weather. The page itself still had them. After issuing, the form cleared every value to make "the next one", so the page's date, time and weather were dropped. The date fell back to today's; participants and notes survived only because they carry over from the report just issued. Issuing again from that screen sent the blanks, and since the replace choice was only offered when the form first opened, a second issue would otherwise have taken a new number.

Now, after issuing from a page, the form goes back to the page's values, and the report just issued is chosen to be replaced (its number on the form), so issuing again from there corrects it rather than adding another. A form not made from a page still starts over. Check: `checks/t_issueagain.py`.

---

## 2026-12-18 — Photo table: how many in a row; no strips left behind

Jacob's report had a photo printed as a thin strip after the others were dragged out of its row: the row kept the height it had with more photos in it, so the lone photo was trimmed to fill the width.
- **A row whose photographs change goes back to showing them whole** (`settled`): drop in, drag out, − or +. Only a row whose edge was dragged, and that has kept its photographs since, trims. A photo moved within its own row keeps the row's height. A strip already saved stays until its row is touched, or its edge double-clicked.
- **− and + beside each row** (in the page's right margin, on hover; always shown on touch screens), with the count between them. − sends the row's last photo to the start of the next row (a row of its own if that one is full or there isn't one); + brings the next row's first photo up (up to 6 across). Only those two rows change; nothing else moves (`fewerIn`, `moreIn`).
- Checks: `checks/handrows.test.ts` (extended), `checks/t_rowcount.py`.

---

## 2026-12-18 — Photo table: slide a trimmed photo in its frame

When a row's height trims its photos, each can be slid within its cell to choose what shows (Jacob). Pressing on the picture of a trimmed photo and dragging moves it (the cell is outlined while you do); a click still opens it to crop, caption or leave out. A trimmed photo moves to another place by its caption strip, and one shown whole still drags to another place from anywhere, as before. With a finger or pencil, hold a moment before dragging. The place (`focus`, 0–1 across and down, the middle when unset) is kept with the item in the report's saved photo-table state, and the layout puts the picture there in the preview and the PDF alike. Check: `checks/t_photopan.py`.

---

## 2026-12-18 (later) — Field report photo sheet follows the page's photo order

Asked for: the field report's photo attachment should come in the order of the documentation
photos on the field notes page by default; rearranging on the sheet afterwards still allowed.

- `sheetFor` (sheetState.ts) records the pages' order it was made from (`pageOrder`). The first
  time, and whenever the pages' order changes since, the sheet takes the pages' order (and drops
  rows arranged by hand, which belonged to the old order). An order arranged on the sheet stays,
  with new photos on the end, until the pages' order changes.
- A sheet kept before this (no `pageOrder`) follows the pages unless its rows were arranged by hand.
- Grouped reports: the pages in the report's order, each page's photos in its order.

---

## 2026-12-18 (later) — Several documentation photos moved at once

Asked for: Shift-select several documentation photos and drag them.

- `useDragOrder` (DragOrder.tsx) now chooses: Shift-click for a run, Ctrl/⌘-click for one more.
  Dragging any chosen photo moves all of them, kept in their order (`placedAllAt`); a count
  follows the pointer. A plain click opens one and lets the choice go, as do Escape and a click
  on the gallery's empty space.
- Right-click on one of several chosen: Hide from / Show in field report applies to all of them.
- Later the same day: Shift-click (or Ctrl-click) on a chosen photo lets it go; the blank space
  after the last photo — the rest of its row and the empty rows under it — is the end of the list
  for a drop; the choice now stays after a drag (letting go over another photo had counted as a
  click on the gallery's empty space and cleared it).
- Check: `t_multiphotos.py`.

---

## 2026-12-18 (later) — Hide documentation photos from the field report; preview sizes

Asked for: hide a photo from the field report from the documentation photos block, by
right-click, with the picture faded; and larger previews chosen from the menu.

- Right-click a documentation photo: Hide from field report / Show in field report, Open, and
  Small / Medium / Large. A hidden photo stays on the page, faded, tagged "Not in field report".
- Kept with the page in `widgets._hidden` (`HIDDEN_PHOTOS`, `hiddenPhotos`); undo takes it back.
- The report: `ReportPhoto.hidden` → `sheetFor` leaves it out of the photo sheet. The page's
  choice wins whenever it changes (`SheetItem.hiddenOnPage`); putting it back in the report
  itself still works until the page changes it again. Grouped reports read each page's list.
- Preview size: `usePref('cazen.nb.shotSize')`, per person; also in the Documentation photos
  block's title menu. Small is the size it was.
- Check: `t_hidephoto.py`. (`t_notebook.py` fails at `main .nb-tome` with or without this
  change: stale.)

---

## 2026-12-18 — Create new document takes dropped PDFs, through the Drawings upload

Asked for: on Change Documents, the box with Create new document should take any document
dragged into it, and both the drop and the button should use the Drawings page's upload, with
everything recognised.

- The box (`.new-doc-drop`) lights when files are dragged over it; a drop opens the shared upload
  (`useUploads().open`) with those files. The button opens the same upload empty.
- That upload already reads a cover for the kind, number, date and subject, sorts the
  pages into the set introduction, drawings and project manual, and saves the register entry, so
  nothing new was needed in it beyond `startKind`: from Change Documents it starts as an ASI
  until a cover says otherwise (before, a project with no sets would have started as a bid set).
- A cover-only PDF (a contractor's change order) is read as the change order and filed with its
  cover as the entry's PDF.
- The earlier choice — write a cover sheet on the firm's form, or log one by hand with cost and
  proposal requests — is kept behind a small link in the box.
- Check: `t_changedrop.py`.

---

## 2026-12-18 — Field report: open observations from earlier visits

The field report preview's **Observations in this report** card has **Add open observations…** (Jacob). It lists the project's open and in-progress observations that aren't already in the report (closed ones aren't offered), newest first, each with its day, status, room and trade, with a find box once there are more than six and Tick all. Ticked ones are added after the report's own, in the listed order, and print as ribbons like the rest, their notes starting "First observed 11/24/2026." Each shows "from 11/24 · open" in the card, with **Remove** to take it back out. Nothing about the observations themselves changes; they stay on their own pages. The choice is kept with the report (`carried` in the report's saved photo-table state, so on the report's page and on the device), and one that has since been closed or deleted drops out. Check: `checks/t_carryover.py`.

---

## 2026-12-17 (later) — Shift-select, and notes reworked

Asked for: Shift-select several items to move, change settings or scale together; then on
notes, + and − for text size while editing, corner drag resizing the box with the words
wrapping, text in the box colour, and several leaders from different sides in the box colour.

- **Several at once** (`MarkupLayer`, `SheetViewer`, `ManualMarkup`): selection is now a list.
  Shift-click adds or drops a markup; Shift-drag sweeps a box (`.mk-marquee`); on touch,
  tapping another markup adds it. A frame round the set (`.mk-group`) moves them and scales
  them by its corners. Colour and weight apply to all of them; Delete removes all; one undo
  takes the whole change back.
- **Sketch pad** (`NotePad`): Shift/Ctrl/⌘-click picks up several; corners on their frame
  scale them together (`scaledMark`, text boxes keep their type in proportion).
- **Notes**: + and − (`.mk-note-size`) step the text size while typing. A corner now changes
  only the box, and the words wrap. The words take the box colour. Leaders are a list
  (`geometry.leaders`); the Leader button adds one per click, from whichever side is nearest,
  in the box colour and weight. Each end has a dot to drag; double-click removes it. The old
  leader was there but drawn at a fraction of a pixel wide — fixed.
- Checks: `t_notes.py` rewritten for the new behaviour; `t_multisel.py`, `t_padgroup.py` new.
- Still waiting: migration `0067_spec_markups` (project manual markups) is written but not
  applied to production.

---

# Checkpoint — 2026-12-17, 17:15 (notes on drawings and the manual: drag, scale with their words, leader)

Jacob, 17:05–17:07: the text tool makes the text too large; grab the corners to adjust it (shrinking and
enlarging the text with the box), click and drag it around, and add a leader.

- **A new note is sized for the zoom it is made at**: about 14 px of type on the screen (`style.size`, a
  multiple of the layer's usual size, which follows the sheet). Before, the type was a fixed share of the
  sheet's width, so a note made zoomed in was huge.
- **With any tool in hand, one's own note** is moved by dragging it (its frame or words), and made larger or
  smaller by any of its four corners — the box and the words together, the opposite corner holding still.
  A click without a drag types into it. Undoable, as everything else.
- **Leader**: a button on the note's top edge; press it, then click where the arrow points (a strip says
  so). × beside it takes the leader off. (The small grip at the note's corner is gone.)
- With Select, notes have no separate stand-in and corner handles: they behave the same as with any tool.
- Drawings and the project manual alike (one layer).

`checks/t_notes.py`: a note made with Text at fit (size 1.1, 14 px type); dragged by its frame exactly
(120, 60) and saved; the SE corner dragged out — box 178×47 → 355×95, type 14 → 28 px, size saved 2.2;
the NW corner in → 11 px; Leader → "Click where the leader points" → leader saved; × off; Undo puts it
back; a click types into it. `t_move.py` now covers the box, ink and arrow (notes are in t_notes).
`t_markup`, `t_marktools`, `t_manualmark` rerun clean. Test browser only.

---

# Checkpoint — 2026-12-17, 17:35 (the project manual marked up with the same module; heavier Broad)

- **Project manual markups.** A section opened from the manual has **Mark up** in its bar: the same
  tools (`MarkTools` — palette on a computer, circle menu on a phone), the same drawing layer
  (`MarkupLayer`, now given a store to save through) and the same undo (`useMarkupHistory`,
  `src/lib/markupHistory.ts`, which the drawing viewer now uses too). Laid over each page as the section
  scrolls (`PdfStrip` `overlay`). Tools: Select, Pen, Highlighter, Line, Arrow, Box, Cloud, Text, Erase —
  no Measure or Area (a manual page has no scale). Marks stay shown after Done; the button counts them.
  Kept in a new table **`spec_markups`** (section, revision drawn on, page, and the columns sheet markups
  have), sent through the same outbox (`markup.*` jobs now carry a table). While drawing, one finger draws
  on a phone; Done (or Select) to scroll. Not kept on the device for reading with no signal (drawings are).
- **Migration `0067_spec_markups.sql` is written and NOT applied** — auto mode refused applying it to
  production. Until it is, the manual shows no Mark up button (`canMarkUpManual` probes for the table).
- **Broad is twice as heavy** (Jacob, 16:53): drawings 4 → 8 px, sketches 0.013 → 0.026 of the page's
  width; the weight buttons show the wider range.
- **Highlights on drawings and the manual** are laid on at about half strength so the words under them
  read (a blend with the page underneath isn't possible from the markup layer).

`checks/t_manualmark.py`: without the table, no Mark up; with it (stand-in), palette tools; a Broad pen
stroke (8 px) and a highlight saved with section, page 1 and no sheet_id; Undo → deleted; redo → posted;
Done keeps them shown; phone: the circle bar with the nine tools, Done, colour, undo, redo.
`t_marktools`, `t_markup`, `t_move`, `t_padundo`, `t_text`, `t_drawon` rerun clean. `t_flow.py` stops at
its Next-page arrow, which the scrolling manual view stopped showing before today (not this change).

---

# Checkpoint — 2026-12-17, 17:10 (one markup tools module: circle menu on phones, palette on computers)

Jacob, 16:27: the markup tools as one module, updated in all locations — drawing and project manual markups,
sketching, photo markups; his choice (asked): **the circle menu on phones, the palette on computers**.

- **`src/components/MarkTools.tsx`** is now the only markup menu. It holds the tools (Select, Pen, Pencil,
  Highlighter, Line, Arrow, Box, Cloud, Text, Measure, Area, Erase — names, keys, icons), the colours, the
  three weights, the highlighter's colours, Undo / Redo, Done, a place's own buttons (a drawing's Set the
  scale and Bring forward) and its More (a pad's paper, pages, photo to draw over…). Below 760 px it is the
  circle menu (the CA mark opening into a bar, colour and weight behind the ink dot); on a tablet or
  computer the floating palette (grip, tools in two columns, colours and weights in view). Each place says
  which tools it has and does the drawing itself.
- **Drawings** (`SheetViewer`) use it: the old `MarkupPalette` is deleted. On a phone a drawing now has the
  circle menu, in two rows (its eleven tools on top; Done, colour, undo, redo, scale below), where it had
  the floating palette.
- **Sketch pads and photo sketches** (`NotePad`) use it: on a computer they now have the palette where they
  had the circle menu; on a phone the same circle menu as before. A text box being typed in puts the type
  keys in place of the tools in either. With marks picked up, a colour or weight chosen in the menu changes
  them (as on drawings); the selection bar is unchanged.
- **Names made the same**: "Draw" is now **Pen**, a drawing's "Note" and a pad's "Type" are both **Text**;
  keys P (pen) and T (text) where they were D and N.
- **Project manual**: not yet — the next step (no markup there today).

Checks: `t_marktools.py` (drawing, palette), `t_padundo.py` at desk (palette) and `PHONE=1` (circle bar),
`t_text.py` (now drives the palette), `t_drawon`, `t_markup`, `t_move`, `t_padtools PHONE=1` rerun clean;
screenshots of the drawing palette at 1440 px and the two-row circle menu at 402 px. Test browser only.

---

# Checkpoint — 2026-12-17, 16:45 (markup and sketch: undo, line weight, highlighter — the same in both)

Jacob, 16:22–16:26: an undo tool and a line weight setting in the markup and sketch tools; the weight of
something changeable after it is drawn; a highlighter; the two tools to have consistent features, each
keeping its look.

**Drawing markup** (`MarkupPalette`, `MarkupLayer`, `SheetViewer`):
- **Undo / Redo** buttons at the foot of the palette, and Ctrl/⌘+Z, Ctrl/⌘+Shift+Z (or Ctrl+Y). They cover
  every change made there — drawn, moved, reshaped, a note's words, colour, weight, removed (one at a time
  or by Delete / the eraser / Discard). Each step keeps what each markup was before and after; undo writes
  the before back through the same offline path (`saveMarkup` / `editMarkup` / `removeMarkup`), redo the
  after. Changes from other people are not steps. Up to 100 steps; anything new empties redo. The old
  "Undo" on the removed / discarded bar now runs the same undo.
- **Line weight**: Fine · Medium · Broad under the colours (1, 2, 4 px — the old fixed width was 2). With a
  markup picked up (Select) the row shows its weight and changes it; a colour does the same, as before.
- **Highlighter** (H): an even, flat-ended stroke laid under the other marks and blended so the drawing shows
  through; its own four colours and three weights (8, 14, 22 px). Kept as an ink markup with
  `style.highlight` — no database change.
- **Colours** are now the sketch pad's six (red first), and the highlighter's four are the pad's; marks
  already drawn in purple or amber keep their colour.

**Sketch pad and photo sketches** (one component, `NotePad`):
- **Undo / Redo** now cover everything, not only the last stroke: moving, resizing, recolouring,
  reweighting, a text box's words, deleting, pasting. Every write goes through five recording functions
  (add, remove, style, geometry, body); a gesture's writes are one step. A new text box and its first words
  are one step. Ctrl/⌘+Z and Ctrl/⌘+Shift+Z (or Ctrl+Y) added.
- **The highlighter takes the three weights** too (it had one), in the colour pop-up and when picked up;
  a highlight picked up can be re-weighted.

**Not done — asked at 16:27**: one module for all four places (drawing and project manual markups, sketching,
photo markups). Sketching and photo markups already are one component. Drawing markup is separate code, and
the project manual has no markup at all yet. Decision on the shared look pending with Jacob.

`checks/t_marktools.py` (a Broad stroke saved at 4 px; highlight saved with its colour, 22 px and
`highlight`; the picked stroke shows Broad and is made Fine; Undo → weight back; Undo → highlight deleted;
Ctrl+Z → stroke deleted; Ctrl+Shift+Z → posted back). `checks/t_padundo.py` (pen; broad highlight 0.052;
re-weighted after drawing; Undo → weight back; Ctrl+Z → highlight deleted; redo → back). `t_move`,
`t_text` (its undo now takes back the widening, 455 → 260 px, rather than the box), `t_drawon`, `t_markup`
rerun clean. Test browser only.

---

## 2026-12-17 — iPhone Duo outer screen; Close in the photo window

- **iPhone Duo, folded (cover) display:** under iOS 27.2, CAzen added to the Home Screen was laid out about 382 pt wide on the 466 pt screen, leaving the right strip empty, and iOS reports no safe-area inset for that status column. Others building web apps for the Duo found that a viewport exactly the screen's width gets the whole width back (coder/xum #7976, #8042; Apple hasn't documented it). `src/lib/duoCover.ts` does that only for a home-screen app on an iPhone whose screen is the cover's 466×678 and whose window is short by about the column; Safari, other iPhones and the inner display are untouched. It puts the ordinary viewport back and looks again whenever the size really changes (unfold, zoom, another screen), but not for the resize its own viewport fires. A tap or drag that iOS leaves on the page itself in the column, below the clock band, is handed to what is under the finger (tap) or scrolls it (drag); a sideways nudge there can't leave the page off to one side. A right-floated spacer at the top of `.content` keeps the clock corner clear where a page has one. Check: `checks/t_duocover.py` (a 466×678 screen with a 382 window takes 466; Safari and another iPhone stay as they were). Not tried on a Duo.
- **Photo window (Jacob: people reached for the red × to close it):** a labelled **Close** button at the top right, which keeps the caption like Done. The red × (Remove, which still asks) is at the far left of the row, set apart, with Done at the far right.

---

## 2026-12-17 — Phone menu: the notebooks in their colours

In the phone's circle menu, the three notebooks carry their desktop shelf colours, faded right back (Jacob): Field Notes green (#3f5a48), Punch List rust (#8a3b2c), and Meeting Notes navy (#2f3a52, on the More page). Each has an 8% wash behind it and its icon and label tinted. The one you're in gets a 16% wash and the full colour.

---

## 2026-12-17 — The "newer version" bar, every release

Jacob stopped seeing the bar that says a newer version is live. The live `version.json` was right; the app only ever announced one newer build per session. Once it had (whether reloaded later or passed over with "Not now"), it never looked again until the page was fully reloaded, so a copy left open for days heard nothing of later releases. It now remembers which live build it last announced and announces each newer one, bringing the bar back even after "Not now" for an earlier one. Check: `checks/t_newerbuild.py`.

---

## 2026-12-17 — Photos dragged in from the computer

Photographs dragged from Windows Explorer (or any file window) onto a page's **Documentation photos** are added to the page (Jacob), through the same path as Library and Take a photo, so they're named, recorded and saved the same way. While files are over the section it is outlined and says "Drop photos to add them". Only images are taken (by type, or by a .jpg/.png/.heic/.webp/.gif name when the type is missing); a drop with none says "Only photographs can be dropped here." A file let go anywhere else on the notebook is no longer opened by the browser in the app's place. The empty section says "None yet — take one, or drag photos here from your computer." Check: `checks/t_dropfiles.py`.

---

## 2026-12-16 — Hiding a project is each person's own, in CAzen and archMGMT

Jacob: hiding a project in the projects view, in both CAzen and archMGMT, needs to be a setting for each
user so they can customise that screen for themselves.
- `0066_hidden_projects_per_person.sql` (recorded in archMGMT as `0034`): table `hidden_projects` (user, project,
  app 'cazen' | 'archmgmt'), each person reads, adds and removes only their own rows. What was hidden under the
  old project-wide mark (`projects.hidden_in`) was copied to a row for every person in the firm, in the app it
  was hidden in, so no one's list changed today. `hidden_in` is left as it was and no longer read. Applied live 12/16.
- CAzen (`src/lib/project.tsx`): the hidden set is this person's rows for 'cazen', remembered on the device;
  hide / show writes only those rows. The Projects card's wording says it is your list only.
- archMGMT: the same for 'archmgmt' (ProjectProvider loads the set; `isHidden` reads it, so the switcher, My To
  Do, the Revit panel and workload follow the viewer's own hidden projects). Note under the list updated.

Checks: `t_hide.py` rewritten (asks only for this person in CAzen; hide / show write hidden_projects, never
projects; the old mark is ignored). archMGMT driven in the test browser against a stand-in. Test browser only.

---

## 2026-12-16 — Overview: Add someone is a drop-down of the site's members

Jacob: adding someone to a project from the Overview should just be a drop-down of existing members of the
site, at least for now. *Add someone* now opens a list of everyone in the firm who is not already on the
project (name — email), the part on the project, and *Add to this project*. No email box and no invitation
link there any more; someone new to CAzen is invited by an admin in Settings → People and access (the note
under the form says so, to admins). Adding goes through `invite-user` as before, which for someone who
already has an account only adds the project membership.
- `0065_firm_people_to_pick.sql`: `firm_people_to_pick(firm)`, security definer, name and email only, to
  anyone in that firm (`firm_people` stays admin-only). Additive; applied live 12/16.

Checks: `t_projpeople.py` (member and admin: choices leave out people already on it, what is sent). Test browser only.

---

## 2026-12-16 — Drawings register: Set and Rev. # in place of Rev. and From

Jacob: the register's categories didn't match the Sets list; wants a column for the current set's title and an optional revision number column, and no revision names. Longer term: columns toggled and moved on both pages (not built).
- **Current sheets**: columns are now Sheet · Title · **Set** · **Rev. #** · Date · History. *Set* is the name of the set the current revision came from ("100% Drawing Set", "ASI-24"), the same name the Sets list shows; *Rev. #* is the revision number (0 = as first issued). The revision mark (label) column and the "Conformed set · 100% Drawing Set" From column are gone. A sheet's history rows follow the same columns.
- **Rev. # is optional**: right-click the column headings → *Revision numbers* shows or hides it; remembered on the device (`PREFS.registerRevNumbers`, default on).
- **Sets and revisions**: the *Issued as* column is now *Set*, with the same name; what it was issued as follows in small grey type only where the name doesn't already say it ("100% Drawing Set · conformed set").
- Revision marks are still stored and still go into file names; only the column is gone.
- **Sets and revisions columns follow the register's pattern** (Jacob: same format and concept as Current sheets): Set · Title · Sheets · Date, then Download and the row's links. *Title* is the column that was *Subject* (the change document's subject, else the set's note). The Rename row opens its fields in the same order.
- **Sets and revisions headings stay at the top** while the list scrolls, as the register's do (desk widths).
- Checked: type-check and build.

---

## 2026-12-16 — Drawings: Download offers current sheets or every revision

Jacob: when Download is clicked, offer all sheets or current sheets.
- On **Drawings → Current sheets**, Download now opens a menu: **Current sheets (n)** (as before, the "Record set"; with *Set as of* set it reads "Current sheets as of …") and **All sheets, every revision** — every stored revision of every sheet, superseded ones included, in sheet order with each sheet's revisions oldest first, saved as "… - All sheets - every revision.pdf".
- `listAllSheetRevisions` in `sheets.ts` reads them a thousand rows at a time (the server's cap per request). Pending and rejected PR revisions are stored revisions, so they are in it.
- Each row's Download on Sets and revisions is unchanged (that upload's sheets).
- Checked: type-check and build. Not driven in a browser before pushing.

Also today, not code: Fourteen 24 (1424 Main) was set up through Jacob's Chrome — the 100% Drawing Set (106 sheets, 08/06/2018) and 23 ASIs (22x34 sheets only) from 12/18/2018 to 01/18/2020.

---

## 2026-12-15 — Notes from a scan: the sign-in sheet

The request copied from **Notes from a scan** now covers the sign-in sheet (Jacob), which is usually scanned on its own:
- **Asking for it:** if no sign-in sheet is attached, the AI is to ask "Is there a sign-in sheet for this meeting? If so, attach it." before writing anything, and to go on without it if there isn't one.
- **How to write it:** with a sheet, the reply comes in two labelled parts, `SIGN-IN` (one person to a line as `Name | Company | Email`, the page's own attendee format) and `NOTES` (the outline). Names are written as signed in normal capitals, companies in full, emails in lower case. An unwritten part is left empty, phone numbers, titles and signatures are left out, and unsure readings are marked [?].
- **Reading the reply** (`splitScan`): the sign-in is taken off before the outline is read. It tolerates `SIGN-IN:`, `**Sign-in**`, `## Notes`, bullets, and a markdown table with its header and rule. A reply with no SIGN-IN label is all notes, as before.
- **Into the page** (`mergePeople`): new people are added to the attendees. Someone already there keeps their line, with a company or email the page didn't have filled in. Nobody is taken off.
- **The window** lists who signed (new ones marked, [?] highlighted) above the notes. A reply with the sign-in alone (a sheet found after the notes went in) has **Add to the attendees** and leaves the notes as they are.
- Checks: `checks/scannotes.test.ts` (extended), `checks/t_scansignin.py`.

---

## 2026-12-14 — Documentation photos dragged into order

A field notes page's documentation photos can be dragged into a different order (Jacob). A mouse drags at once. A finger or pencil holds still 0.3 s first, so a swipe over the photos still scrolls. While dragging, a green bar shows where the photo will land and a small copy follows the pointer. The order is saved to the page (`photos`), which is also the order the field report's photo table starts from. A click that ends a drag doesn't open the photo; a plain click does. The helper (`src/components/DragOrder.tsx`: `useDragOrder`, `placedAt`) works for any list of things marked `data-order`. Checks: `checks/dragorder.test.ts`, `checks/t_dragphotos.py` (computer and phone).

---

## 2026-12-14 — Photo window: buttons as pictures; the photograph's menu

- The photo window's buttons are pictures (Jacob): a pencil (Draw on it; yellow once drawn on), a camera (Retake), a clockwise circular arrow (Rotate, spinning while it works), a red × (Remove, which still asks), and a green tick in a box (Done). Each keeps its name as its label and tooltip.
- **Make cover** has moved off the buttons onto the photograph's own menu: right-click, or a long press on a phone or tablet. The menu also has **Copy**, which puts the photograph, with any drawing on it, on the clipboard as a picture. The picture is handed to the clipboard as a promise, so Safari accepts it within the tap. The page's cover shows as "The cover photograph", greyed out. The finger lifting after a long press doesn't close the menu; a tap elsewhere or Escape does. The phone's own long-press callout on the picture is off.
- Checks updated to find the buttons by label; `t_drawon.py` and `t_camera.py` cover the menu (right-click, long press, Copy to the clipboard, cover).

---

## 2026-12-14 — Weather keeps its temperature

Today's OAC meeting page got "Mostly Cloudy" with no temperature, and 11/30's got "Mid 50s°F" with no sky. Both came from taking everything from the single station reading nearest the meeting time, which can carry one without the other. Now the conditions come from the nearest reading that has them and the temperature from the nearest that has it, within the same ±90 minutes. A station with only half of it passes to the next station. If no station has both, the half that was found is kept rather than nothing. Check: `checks/weather.test.ts`.

---

## 2026-12-14 — Camera on site: zoom, the wide lens, way up; Rotate; Remove asks

From Jacob's day on site with an iPhone:
- **Pinch to zoom, and lens buttons.** CAzen's camera reads the camera's zoom range (`getCapabilities().zoom`) and zooms the lens itself (`applyConstraints({ advanced: [{ zoom }] })`), so pinching and the buttons (.5, 1, 2, 3, as far as the camera reaches) change the lens. On iPhones with an ultra-wide, Safari's rear camera is the combined camera, where zoom 1 is the standard view and lower is the ultra-wide (WebKit bugs 253186, 253646), so .5 is the wide-angle lens. A camera with no zoom setting is zoomed by cropping the middle (to 5×). The button for the lens in use shows the zoom as it stands.
- **Photographs upright however the phone is held.** The phone's tilt (DeviceOrientation β/γ, which iOS reports to the standard: WebKit bug 137134) says which edge is down at the shutter. The picture is turned that far, less whatever the page itself has turned, so a sideways photograph with rotation lock on comes out upright. iOS asks once for motion access, from the camera button's tap. Flat on its back (floor or ceiling), it keeps the last way it was held. Helpers in `src/lib/cameraTurn.ts`.
- **Rotate** in the photo window turns a photograph a quarter clockwise. It's kept as a new photograph in the old one's place (`turnPhoto`), with the caption, cover, and who took it and when. Not offered once a photograph has a drawing on it, since the drawing would no longer line up.
- **Remove asks first**: "Remove this photograph?" Keep it / Remove.
- Checks: `checks/cameraturn.test.ts`, `checks/t_camera.py` (an iPhone with Chrome's fake camera: crop zoom, a stand-in lens zoom of 0.5–10× with pinch, a sideways shot turned upright, Rotate, Remove asking).

---

# Checkpoint — 2026-12-03, 15:37 CST (the phone circle rises for the keyboard only)

Jacob, 15:36: on the iPhone Duo, after unfolding (changing the screen size), the circle menu
jumped about near the top right while scrolling and could not be used. **Not seen on his phone;
the cause is read from the code.** Since 12/1 the circle (and the notebook and pad circles) rose by
however much smaller the visible part of the screen was than the layout, re-measured on every
scroll — meant for the keyboard. A zoomed page, or a screen that has just changed size, also makes
the visible part smaller, and then every scroll moved the circle up and down. Now
(`liftFor` in `src/lib/phoneActions.ts`) it rises only while something is being typed in, never
while the page is zoomed, and never by more than 60% of the screen; it is measured once a frame,
and again on resize, turning and focus. `checks/lift.test.ts` (six cases). In the test browser at
phone size: 22 px from the corner before and after scrolling and after a resize.

---

# Checkpoint — 2026-12-03, 12:25 (the Overview: one Arrange cards, everything inside it)

Jacob, 12:16: only an *Arrange cards* option, with adding, removing, resizing and moving all done in that
mode. Right-click (or hold on a phone) a card → a menu with *Arrange cards* alone. Arranging: cards are
dragged to move them; each carries ⅓ · ½ · ⅔ · Full and × (remove) at its top right — no sizes on a phone;
the bar at the foot has *Add a card* (the removed cards; one added goes last), *Reset* and *Done*. The
width, move, hide and reset items are gone from the right-click menu. `checks/t_ovarrange.py` updated:
sizes, ×, Add a card, drag, reload, phone (× only), Reset. Test browser only.

---

# Checkpoint — 2026-12-03, 11:45 (the Overview arranged by each person)

Jacob, 11:27: right-click a card on the Overview to add and remove cards, change their size and move them.

- **Right-click a card** (hold it on a phone; the card's link is not followed): its width — *A third*,
  *Half*, *Two-thirds*, *Full width* (not on a phone, where every card is the screen's width); *Move
  earlier* / *Move later*; *Arrange cards (drag)*; *Hide this card*; *Add a card: …* for each hidden one
  (it comes back after the card the menu was opened on); *Reset to the standard layout*.
- **Arrange cards**: cards get a dashed outline, links stop, and a card is dragged and dropped before or
  after another (a bar above or below a full-width card, beside a narrower one). A bar at the foot says so
  and has Done; Escape ends it too.
- **Cards**: Contract, Progress, Schedule benchmarks, Observations, Last issued, People. Heights follow
  what is in them; "size" is width, in twelfths of the row. The heading (number, name, owner, contractor,
  site) is not a card and stays as it is. Schedule benchmarks still only shows when the schedule has any.
- **Kept per person and per kind of screen** (desk, tablet, phone — the same split as notebook page
  layouts), with the person's sign-in alongside Personal preferences (`overview` in `src/lib/personal.ts`;
  `src/lib/overviewLayout.ts`). No database change.

`checks/t_ovarrange.py`: menu at a desk; three cards at a third (356 px each); Observations hidden and added
back; People moved earlier, then dragged before Contract; the order after a reload and as sent to the
account; a phone has its own (standard) order, the menu by holding with no sizes, a card hidden there;
Reset. `t_overview.py` rerun clean. Test browser only.

---

# Checkpoint — 2026-12-03, 11:05 (no LOCATION on the punch list PDF)

Jacob, 11:02: the punch list export's heading has a LOCATION line nobody knows the purpose of — remove it.
It was the field report's LOCATION row, carried over from the title block the punch list borrows, and
filled with the project's address. The punch list header now takes LOCATION out as it already took out
TIME and WEATHER — the field and its label (a firm's layout draws it as its own text) — and the rows added
in the punch list's Settings sit straight under DATE. Field reports and meeting notes keep theirs.
`checks/t_punchhead.py` on the built-in layout and on AMR's saved field report layout: no LOCATION, DATE
then the added rows.

---

## 2026-12-03 — Letterhead red and bars

- AMR's accent colour was #C8323A. Set to AMR Red, #ED2124 (RGB 237/33/36, CMYK 0/99/100/0), from AMR's 2024 Brand Graphic Standards, in the firm's settings; every letterhead's title and bars use it. (For a few minutes it was #FF0000, sampled from the logo file, which is itself pure red rather than the standard.)
- Template lines print as filled bars, not strokes (Jacob: the title block's wide vertical line wasn't printing). Drawn directly they were 3.6 pt, but a viewer with line weights turned off (Bluebeam, Acrobat) shows every stroke as a hairline, which is what his screenshot shows for both bars. A filled shape keeps its width in any viewer. Same place and size as before.

---

## 2026-12-03 — Photo table: kept with the report, every row across the page

- **Kept with the report.** The photo table as arranged (rows, order, heights, crops, captions, left-out photos) is saved on the report's page in `widgets._photos`, through the outbox, as well as on the device, so it follows the report to another computer or phone. The newer of the two copies is used. Saving a page's blocks carries it over (`setVisit`), so editing the page doesn't lose it, and a page carried forward to a new day doesn't take it with it.
- **Every row spans the table, margin to margin** (Jacob's screenshot: a row of four portraits sat narrower than the rows above). The photos in a row share its width in proportion to their shapes and stand at one height. The automatic rows are weighed with that in mind, so the last photo isn't left alone and huge. A row dragged taller or shorter than its photos' own height keeps the full width, and each photo is trimmed evenly to its cell, in the preview and the PDF (clipped in the PDF). Double-click a row's edge to show its photos whole again. The squeeze that shrank a page's rows to take one more is gone, since it would now trim photos.
- Checks: `checks/handrows.test.ts` (rows span at 1–4 across, trimmed evenly, whole at their own height), `checks/t_handrows.py` (saved to the report, opened on another device with the same order).

---

## 2026-12-03 — Photo table arranged by hand

On the field report's site photo pages, a photograph can be dragged to another place in its row, into another row, or between rows for a row of its own, which stands larger. A row's lower edge drags it taller or shorter, from 36 pt up to the height at which its photographs fill the width; double-click puts the height back. Once anything is arranged by hand, every row is kept as drawn, and photographs added later are laid out by shape after them. "Rows arranged by hand · back to automatic" undoes it, as does choosing how many go across a row. The preview and the PDF use the same layout. With a finger or pencil, hold a photograph a moment before dragging, so a swipe still scrolls. Checks: `checks/handrows.test.ts`, `checks/t_handrows.py`.

---

# Checkpoint — 2026-12-03, 10:05 (Settings → Personal preferences; Photo caption bypass, off by default)

Jacob, 10:03: a personal preferences section in Settings, so each person can customise the app;
first, a "photo caption bypass", off by default.

- **Settings → Personal preferences**, second, under the firm and account. Its first card is **Photo
  caption bypass**: *On punch lists* / *In field notes and observations*, each off by default — the photo
  window opens after a photo, as before, until someone ticks one. This replaces this morning's Settings →
  Photos, which had the same two choices worded the other way round and kept on the device only.
- **Kept with the person's sign-in** (`src/lib/personal.ts`): in the account's own data
  (`user_metadata.prefs`, values and when they were set) so the choices follow the person to another
  phone or computer, and on the device under that person, so they work with no signal and are read
  without asking the server. The newer copy wins: a choice made with no signal is sent when the app next
  has one; a newer one from the account is brought to the device when the session is read. No database
  change. Two people sharing a device each have their own.
- `checks/t_photoquick.py`: both boxes unticked at first; ticking *On punch lists* is kept here and sent
  to the account once; a punch photo then goes onto the item with no window. **The account-to-device
  direction was not driven** (the stand-in sign-in carries no preferences back).

---

## 2026-12-03 — No zooming on iPhone

After a photo on the punch list, the circle sat at the edge of the screen. The punch list's room, item and date boxes and the sort drop-down were 14–15px, and Safari on iPhone zooms the page in when a box under 16px takes focus (typing the item, and again when focus comes back to it after the photo window). Zoomed in, fixed things like the circle end up at the screen's edge. On touch screens every text box and drop-down is now 16px or more. Check: `checks/t_nozoom.py`.

---

## 2026-12-03 — Tables that fit their names

The participants table on a field report cut names short ("Kennedy Stockto"). Each column now takes the width its longest entry needs; spare width is shared out by the set column widths, and when there isn't enough, each column gets up to an even share. If something will still be cut, or rows run past the bottom of the table, a notice above the preview names it, with a box to make the table's type smaller (down to 75%). The notice says when smaller type alone won't be enough. Checks: `checks/tablefit.test.ts`, `checks/t_tablefit.py`.

---

## 2026-12-03 — Title block: the firm's contact as a title block shows it

- The firm's phone prints 501.375.0378 (ten digits with dots; anything else as typed) and its website without https:// or www. (amr-architects.com), each on a line of its own rather than "5013750378 · https://www…". The street line of the firm's address prints a touch larger than the city line. Applies wherever firm.contact / firm.address print (field reports, letters, forms); a letterhead imported from a PDF matches each contact line on its own.
- The street address itself is the firm's setting (Settings → firm): it reads "1424 Main St"; the title block wants "1424 S Main St #105".

---

## 2026-12-03 — Several punch lists exported together

- On the punch lists' contents: Shift-click a run of lists, Ctrl/⌘-click to add or take one; a bar says how many are chosen, with **Export PDF…** (also on the right-click menu as "Export these N punch lists…"); Escape or Clear lets go; a plain click still opens a list.
- The export window lists them oldest first and makes **one PDF** (each list after the last), **separate PDFs** (one download each; the browser may ask once to allow several), or **separate PDFs in one .zip**, with a progress bar. Each list is the PDF its own Export makes — its saved order and filter, its numbers, what was left off or hidden there (column sorts/filters chosen on its headings are not carried). Names: "Project - Punch Lists (3) - date.pdf/.zip", and each list's own name inside.
- `src/lib/punchListPdf.ts` (a list's PDF without opening it; photos shared between lists), `src/lib/zip.ts` (a small stored .zip writer, checked against unzip).

---

# Checkpoint — 2026-12-03, 15:45 CST (the signature in Personal preferences, written as the sketch pad is)

Jacob, 15:21: a signature setting in Personal preferences to sign and save for future use, using the
same method as sketching in the sketch pad.

- **Settings → Personal preferences → Signature** (its own Signature group is gone). The same box
  opens in Certify and sign.
- **The pad uses the sketch pad's ink** (`lib/ink.ts`) in place of its own canvas drawing:
  `samplesFrom` for every position the pencil passed through and how hard it pressed, `isHandContact`
  for telling a resting hand from a contact that is meant (and, once a pencil has signed, no touch
  writes), and `inkRuns` for the strokes — runs of even width drawn as SVG paths, as on the pad. Kept
  as a picture drawn from those strokes at three times the size. **Undo** takes back the last stroke.
- `t_signature.py`, simulated pen events; still no real pencil or iPhone.
- Section cards (scopes, change orders, proposal requests): an **arrow at the top right** of each — down
  to open it to its lines, up to close it again (Jacob, 15:23). Clicking anywhere on the card's heading
  still does the same.
- The highlights on the PDF (Jacob, 15:24, "make these little highlighted boxes larger so the text is
  readable" — taken to mean these; no picture came with it): twice the room around what is pointed at, a
  lighter fill so the figures read through it, and the PDF opens closer in when it is opened to point at
  something (170% for a figure; for a whole row, as close as fits the row, but no less than 145% — then
  it starts at the row's item number and scrolls across), where it used to open with the page fitted.
- Stored materials: **Show on the PDF** is in a column of its own at the end of each row, so the buttons
  line up (Jacob, 15:22).

---

# Checkpoint — 2026-12-03, 15:10 CST (read all again)

Jacob, 14:57: a "read all" on the pay application list, to batch read.

- When more than one application is yellow, the PDF column's heading has **Read all n again**. It reads
  each yellow application's PDF from the copy on file, lowest number first, one after another
  ("Reading 2 of 6…"), each keeping its review and certificate. One that fails is named and the rest
  carry on.

---

# Checkpoint — 2026-12-03, 14:50 CST (leaving the amount, date or signature off the certificate)

Jacob, 14:24: the contractor often fills in the amount certified already; in the certify window,
right-click the text boxes to hide them.

- In Certify and sign, **right-click** the amount, the date or the signature (or hold on it with a
  finger or pencil) → *Leave the … off the PDF*. It goes from the page and is not written on the PDF;
  the amount certified is still recorded on the application. What is left off is listed above the page
  with *Put the … back*. With the signature left off, the button reads Certify without a signature.
- **Done by hand each time, on purpose** (Jacob, 14:24: a last check on the amount before signing):
  nothing is remembered between certificates and nothing is hidden automatically — the window always
  opens with all three shown.

---

# Checkpoint — 2026-12-03, 14:35 CST (a PDF column on the list)

Jacob, 14:16: a simple column on the pay application list to open the PDF, green where the application
was read from the PDF.

- The list has a **PDF** column, one button per application, coloured by how it stands with its PDF
  (`pdfState`, `payFile.ts`):
  - **green "PDF"** — read from the PDF on file by the current reader. Click: the contractor's PDF opens
    beside the list, without opening the review.
  - **yellow "PDF" + "Read again"** — read by an earlier version of the reader (`pdf_read.reader` below
    `READER`, now 2), so it lacks what the reader has since learned (cover figures off a scan, 5a/5b,
    where things are on the page). **Read again** reads the PDF already on file — nothing to upload —
    and leaves the review, the certificate and the file as they are.
  - **red "No PDF"** — no PDF on file: entered by hand, or read before PDFs were kept. Click: choose the
    contractor's PDF for that application. It has to be that application's number; what was certified
    on it stands.
  A certified, signed application also has a plain **Signed** button for the signed copy.
- Everything read before 14:35 today is yellow until read again — including what was uploaded this
  morning.

---

# Checkpoint — 2026-12-03, 14:45 CST (signing with the Apple Pencil)

Jacob, 14:04: needs to sign with the Apple Pencil to certify pay applications.

- **The signature pad** (Settings → Signature, and in Certify and sign) was already drawn with pointer
  events; it is now made for a pencil: one stroke from one pointer at a time; once a pen has written
  on it, touches are ignored, so a palm on the glass leaves no mark; line weight follows the pencil's
  pressure; every sample between frames is drawn; and scrolling, the copy / look-up bubble, the
  context menu and text selection are all stopped on the pad. A finger or mouse still signs when no
  pencil has been used. Taller on a phone or tablet.
- **Sign again** in the certify bar opens the pad over a stored signature, so a certificate can be
  signed fresh with the pencil; the new signature goes on the PDF and replaces the stored one.
- **Blue ink** (Jacob, 14:07): the amount certified, the signature and the date go on the certificate in
  pen blue (#1546c8). A stored signature is put in that ink when certifying, whatever colour it was drawn
  or scanned in; the pad draws in it too.
- `t_signature.py`: pen events inked the pad and a touch after them left nothing. **Simulated events
  only — no Apple Pencil, iPad or iPhone was used.** Not known: how Safari or Chrome on iOS behaves
  with a real pencil here, including double-tap and hover.

---

# Checkpoint — 2026-12-03, 14:25 CST (findings highlighted on the PDF; one look for the buttons)

Jacob, 14:00.

- **Show on the PDF highlights what the finding is about.** The reader now keeps where each row is on
  its page and where each of its figures is (`TableRow.at`, `cellsAt`, fractions of the page), and the
  sheet keeps them with the grand total's (`Sheet.totalAt`) and the cover sheet's (`coverAt`, from the
  `g702At` already kept). Each finding says which rows, which grand-total columns and which cover lines
  it is about (`Issue.rows`, `totals`, `cover`; `placesOf`). The PDF opens beside the review scrolled to
  the first of them, each in an amber box that pulses once: a row as a band across the whole line, a
  total or cover figure as a box on the figure. Stored-material lines have the same button. `PdfStrip`
  and `PdfPreview` take `marks` — any number, display only — beside the single draggable `mark`.
  Applications read before this have no places kept and open at the page, as before, until their PDF
  is read again. On UCA Pay App 8 (a scan): line 33 banded on page 3, and the This Period and Stored
  totals boxed on the last sheet.
- **Buttons**: All applications, Previous / Next pay app, View / Replace the PDF, Delete (red text),
  Show the cover sheet, Show on the PDF, Show all lines, Uncertify and the ones at the foot of the list
  are one bordered button; Certify and sign stays the one filled button.

`t_payreview.py` (a row band in view; a cover line; a column total).

---

# Checkpoint — 2026-12-03, 12:45 CST (stored materials on their own; the column mismatch said plainly)

Jacob, 12:14, on Pay App 8 live: stored materials need verifying too, and need to be seen to be looked
for; and the finding about line 33 didn't say what, if anything, was wrong.

- **Stored materials** — a block of its own under Billed this period, shown whenever a line has material
  in storage now or had on the application before: item, description, stored on the last application,
  stored now, and what happened since — *Newly stored*, *more stored*, *Still in storage*, *out of
  storage*, or *No longer stored — now counted as work completed*. Its heading gives the dollars in
  storage and on how many lines. In the billed lines the tag now carries the amount ("$163,476 stored").
  (`storedLines`, `payReview.ts`.)
- **The line 33 finding** was true but read like an error in the money. It is not one: the row lists
  $163,476 as stored material, the grand total row still counts it as work this period, and the total
  completed and stored, retainage and amount due are the same either way (on the PDF the row was
  edited by hand and the totals row left as printed). It is now a **note**, in grey, worded "Line 33
  lists $163,476 as stored material; the grand total row still counts it as work this period. Same
  money, different column: the total completed and stored and the amount due are not affected…", with
  both sets of column totals. Notes are not counted in "n to look at"; the heading shows "Adds up" with
  "1 note" beside it, and the list shows "Adds up — to certify".

`payreview.test.ts` (the note; stored lines new / gone).

---

# Checkpoint — 2026-12-03, 12:30 CST (the full sheet banded, changed rows in yellow, the sheet's own headings; "RN1")

Jacob, 11:53 and 11:57.

- **The full sheet**: alternate rows shaded; a row whose scheduled value is new or changed since the
  application before is yellow, with a key above the table.
- **The sheet's own headings** (`sectionsOf`, `payReview.ts`): contractors print a heading — a scope, a
  change order — as a row of zeros like any line worth nothing, so a heading is told by what follows:
  a row of zeros named for a change order or proposal request and nothing else ("PR 001"); a row of
  zeros after which the descriptions start over ("General Conditions" again); and lines in a run that
  all begin with the same change order's name ("CO 001 Contingency"…), which make a section with no
  heading row. Shown two ways: **cards** under Billed this period — name, % complete with the bar (what
  was there, what this application adds), dollars of dollars, billed this period; a card opens to its
  lines — and **heading rows** in the full sheet with the section's totals. A sheet with no sections
  shows neither. On UCA 10: Chilled Water Tie-in (lines 2–12), Balance of Work (14–49), PR 001 (51–77),
  CO 001 (78–83); on UCA 4, before the schedule was broken out, none. **A heading printed with no
  figures at all is not a row to the reader and is not picked up.**
- **"RN1"** was line 1 of Pay App 7, a scan: stray letters read in front of the number. On a sheet
  numbered in plain numbers, letters before a number that fits the run of its neighbours are dropped
  (`readTable`). Applications already read keep what was read until their PDF is read again.
- Seen while checking: on UCA 7–10 the lines under the change order headings add up to $1,703,999, and
  the cover sheet's line 2 is $1,682,671 — $21,328 apart. Not reported by the app as a finding.

`payreview.test.ts` (sections), `paytable.test.ts` (letters before a number), `t_payreview.py`.

---

# Checkpoint — 2026-12-03, 12:05 CST (the cover sheet as read, to check against the PDF)

Jacob, 11:51: is the PDF-to-app reading sure enough not to need double-checking; and an option in the
review's heading to open the cover sheet in the form's own layout, not shown by default.

- **Show the cover sheet** in the heading of a PDF application opens lines 1–9 and the change order
  summary laid out as the G702 has them, with every figure as read (cents and all), and **Show the PDF
  beside it**. A figure the reader did not get is in italics, worked out from the others; one that does
  not agree with the lines it is made from is marked. (`CoverSheet` in `PayReview.tsx`.)
- **Lines 5a and 5b** and their printed rates are now read (`retainageWork`, `retainageStored`,
  `rateWork`, `rateStored` in `g702From`). Applications read before this show a dash there.
- On UCA Pay App 6 (a scan) all seventeen figures of the panel match the PDF.
- **Previous pay app / Next pay app** at the top of the review (Jacob, 11:53), and the left and right
  arrow keys when nothing is being typed, step through the applications in order.
- What the reading is and is not checked by, as told to Jacob: every dollar figure on the sheet sits in
  a row equation and a column total, and every cover line in an equation with other lines or the sheet,
  so a misread figure shows up as a finding; descriptions, item numbers, dates, the per-line retainage
  column (only its total), the 5a/5b rates and the change order summary's rows are not cross-checked.

---

# Checkpoint — 2026-12-03, 11:30 CST (cover sheet figures from a scan; misreads mended from the totals; PDFs deleted with their application)

Jacob, 11:04 (a screenshot of Application 6 on the old screen: line 1 read as $8) and 11:08.

- **The contract sum off a scanned cover.** UCA Pay Apps 5–7 are scans throughout, and 8–10 have a
  scanned cover. Three things went wrong reading the G702's figures, all in `g702From` (`firstMoney`,
  `payTable.ts`): "$8,000,000.00" came off the scan as "$8 000,000.00" and only "$8" was taken — a figure
  broken after its first group is now put back together; "7.295,431.00" (a comma read as a full stop,
  its $ read as "3") was passed over and the certified amount typed further along the line taken as
  line 9 — a full stop is now accepted as a thousands mark; and "$854,226" with no cents was read as
  $8,542.26 — a figure with no cents is whole dollars.
- **A row figure a scan misread** (Pay App 6, line 65: balance 74.00 read as 874.00) is put right where
  the row's arithmetic and its column's printed total agree on which figure it is and what it should be
  (`mendFromTotals`, `payReview.ts`); a contractor's own slip breaks the row or the column, not both by
  the same dollar, and is still reported. Only on a scan proper — pages with no words of their own (`TableRead.scan`);
  figures a PDF carries as words are the contractor's own and are never changed.
- **Read again here, Pay Apps 5 through 10**: line 1 $8,000,000 and line 3 $9,682,671 on all six, line 9
  right on all six, every application carries on from the one before, and the only findings are stored
  material that the grand totals count as work this period — line 33 on 8 ($163,476), lines 23 and 60
  on 9, lines 21 and 58 on 10.
- **Deleting an application deletes its PDFs** from CAzen's file storage (the contractor's and the
  signed copy), with the usual offer to remove the project-folder copies. Replacing an application's
  PDF removes the one it replaces, and uncertifying removes the signed copy. (Removing stored files is
  for firm admins, as elsewhere; for anyone else the application goes and the page says the PDF stayed.)
- **"CAzen" beside a figure** (the old cover sheet's "CAzen $8,000,000"): that screen is the one this
  morning's rebuild replaces. On the review there is no second set of figures — a finding is a sentence
  naming the application before ("Application 9 had…") or the sheet's own rows and totals.

`paytable.test.ts` (the three scan cases), `payreview.test.ts` (a misread mended, a slip not),
`t_payreview.py` (uncertify then delete: two contractor PDFs and a signed copy in storage → one).

---

# Checkpoint — 2026-12-03, midday (pay applications rebuilt: drop the PDFs, one review page, certify and sign)

Jacob, 10:00–10:02: the pay app screens were overwhelming — hard to tell what the errors were, the PDF
against the form, the look of the continuation sheets. Keep the PDF scan (it works well). What matters:
check the math, and whether the contractor is asking the right money for the progress seen on site (%
complete first, then the amount against the total). A stored personal signature put on the uploaded PDF
to certify and download. UCA is a construction-manager job whose schedule of values was rewritten once
the drawings were priced; that kind of job has to be easy.

**The change in idea.** Before, CAzen kept its own schedule of values and arithmetic and reported every
place the contractor's PDF differed from it, sorted by cause. Now **the contractor's PDF is the
application**: its sheet is kept row by row as printed, and checked on its own terms and against the
application before it. Nothing has to be matched, rounded or decided before an application can be
reviewed, and a schedule that is rewritten between applications is simply listed as what changed.

- **Pay applications page** (`src/pages/PayApps.tsx`): the contract's figures (from the latest
  application's cover sheet), one box to drop PDFs on — **one or several at once**, each filed under the
  application number printed on it — and a list: number, date, asked, certified, and "Adds up" / "n to
  look at" / "Certified · signed". A project with no contract is set up by its first PDF (original sum
  from line 1; retainage as it is being held). A PDF for an application that already has one asks before
  replacing. Tabs, the New application panel, the "Against the contractor's PDFs" table and the
  scheduled-values notice are gone.
- **The review** (`src/components/PayReview.tsx`), one page:
  1. **The math** — each row (D+E+F=G, C−G=H, G÷C=%, billed past its value), each column against the
     printed grand total, the cover sheet against the sheet and itself (1+2=3, 3=ΣC, 4=ΣG, 5=ΣI, 4−5=6,
     6−7=8, 3−6=9), retainage held against the contract's rates; then against the application before:
     "from previous" line by line and line 7. Each finding is one sentence with **Show on the PDF** (the
     PDF docked beside, at that page). A cover figure the reader missed is worked from the others, not
     flagged. If the application before isn't in CAzen it says so. Schedule-of-values changes since the
     last application are a folded list.
  2. **Billed this period** — only the lines being billed (9 of 83 on UCA 10): scheduled, this period, a
     bar from where it stood to where it says it is, and **Certify at** — type a lower % to certify less
     on a line. The full sheet is one click away, quiet.
  3. **Certify** — the amount follows the lines marked down (the cut, net of the retainage that would be
     held on it; never below what earlier applications paid). **Certify and sign** shows the cover sheet
     with the amount, signature and date where the form asks for them, each draggable; then writes them
     on the contractor's own PDF, downloads it ("<their file name> - Signed.pdf") and keeps a copy with
     the project's files. When the amount isn't what was asked, the reason is written out to copy.
- **Signature** (`SignatureBox.tsx`, `lib/signature.ts`, Settings → Signature, and inline the first time
  something is certified): sign in the box or use a picture of a signature (paper made clear, cropped to
  the ink). Kept per person in `user_signatures`, readable only by them.
- **The logic** is `src/lib/payReview.ts` (pure; `checks/payreview.test.ts`): `sheetFromTable`,
  `checkMath`, `checkCarry`, `pairRows` (rows followed by number, then by name, across a renumbered
  schedule), `scheduleChanges`, `billedLines`, `certifiedAmount`, `explanation`.
- **Filing** (`src/lib/payFile.ts`): the sheet goes in `pay_apps.pdf_read.sheet` (plus `total`, `g702`,
  `certAt`). The schedule of values the Schedule page, trade board and Overview read is brought into line
  without questions: rows matched by number and name, lines the PDF has and the schedule lacks added (only
  from a sheet whose scheduled values add up to its own total), and each line's work this period set to
  whatever brings its completed work to the PDF's (`syncLedger`) — right however the contractor moves
  money between columns, and whichever order the PDFs are dropped in. Applications read before today
  (old `pdf_read.lines`) and ones entered by hand are reviewed on the same page from what is on record.
- **The reader** (kept): `payTable.ts` now also finds where the architect's certificate is filled in
  (`certifyWhere`: the "AMOUNT CERTIFIED" label that starts a line, and the By/Date line under
  "ARCHITECT:"); `payText.ts` takes the cover sheet's figures, dates and number from the file's own words
  when it has them, even when the sheet itself is read from the picture. `PdfStrip` no longer scrolls to a
  page before every page's shape is known (it opened a page late on a PDF with a sideways cover).
- **Writing on the PDF** (`src/lib/pdf/certify.ts`, pdf-lib): places are fractions of the page as looked
  at, turned into the PDF's own coordinates for a page rotated 0/90/180/270 — UCA 10's cover is a scan
  stored sideways.
- **Entered by hand**: the old G702/G703 sheet is `src/pages/PayLedger.tsx`, reached from "Enter an
  application by hand" and "Edit the figures" on an application with no PDF. Its right-click rounding,
  change-order grouping and line menus are unchanged there. On PDF applications they no longer exist.
- **Migration 0062** (`pay_apps.review`, `user_signatures`) — additive. **Not applied to production from
  this session** (the tool call was refused). Until it is, the app keeps the review beside the PDF's
  figures (`pdf_read.review`) and the signature in the browser, and moves both over by itself afterwards
  (`setReview`, `notMigrated`); `PREMIG=1 python3 t_payreview.py` runs that path.
- Help: "Add pay applications from the contractor's PDFs", "Review, certify and sign an application",
  change orders and contract setup rewritten.

**Against the real UCA applications** (read here in a test browser from the Cert-Pay folder, nothing
written to production): Pay App 10 — 83 lines read, cover and sheet agree, carries on from Pay App 9;
**one finding**: lines 21 and 58 (Insulation) show $14,709 as stored material while the grand total
counts it as work this period (This Period total $711,022, rows add to $696,313; Stored total $0, rows
add to $14,709). Pay App 9 has the same pattern on lines 23 and 60 ($15,441). Nine lines billed on 10.
Signed copy written on the rotated cover and checked by rendering it.

Checks: `payreview.test.ts`; `t_payreview.py` on two made-up applications (`make_payapps.py`; the second
has three planted errors, all three found and nothing else), both with and without migration 0062;
`paystand.py` is a stand-in backend that remembers. Old sheet checks ported to the new way in
(`by_hand` in `common.py`): `t_co_line`, `t_cohead`, `t_heading`, `t_round`, `t_money`, `t_pay_delete`,
`t_contract2`, `t_pay`. Removed with their screens: `t_paynew`, `t_payread`, `t_pdffirst`, `t_svnotice`,
`t_whose`, `t_beside`, `t_pay_summary`, `t_scheduled`. `rounding.test.ts` has one failure that was there
before this work ("the change order group says which approval date put it here"); `oxlint` reports two
`rules-of-hooks` errors in the old sheet (`useFixing`), also there before.

**Not done / not known:** not tried in Jacob's own browser or on production data; a drawn signature was
only drawn with a test mouse; the amount and date are written in Helvetica (the signed Pay App 9 used a
script face for the date); "Show on the PDF" opens the page, not the row; change orders are not broken
out on PDF applications beyond the cover sheet's line 2; no check was run on a phone beyond the layout.

---

# Checkpoint — 2026-12-03, mid-morning (the photo window: at once, its own buttons, Retake; can be turned off)

Jacob, 09:06–09:17: on a punch list the photo window closed the camera, then popped up a moment later
over the item title being typed; on an iPhone its Draw and Done weren't to be seen; some people would
rather skip it; it should be Draw on it / Retake / Remove / Done instead of the circle menu, with the
camera's own Retake step gone; and after a photo the page sat slid to the left, the circle half off.

- **Why it came late**: keeping a photo waited on recording who took it — a look at the sign-in (which can
  wait on a token refresh) and, once a session, a look at the server. Both now happen alongside
  (`recordPhoto` no longer awaited; the name and id come from the session kept on the device). Measured in
  the test browser at phone size: shutter to window 0.4 s with 8 s of network latency, 0.45 s with no
  signal. On a punch list the window opens on the first photo as soon as it is kept, not after all.
- **Never over typing**: if a key is pressed, the screen touched, or a box entered between the photo
  arriving and it being kept, the window stays shut (`watchMovedOn`, `src/lib/photoOpen.ts`); the photo
  is on the item, tap it to caption or draw. Punch list, field-notes page and observation form alike.
- **Draw on it / Retake / Remove / Done** as buttons on the window on every screen; the circle menu is put
  away while the window is open. A field-notes page also has Cover. Retake opens the camera and the new
  photo takes the old one's place and caption (and cover); closed without a shot, the old one stays.
- **The window is never wider than the screen.** A wide photo made it wider, which put Done off the right
  edge — the likely reason it couldn't be seen on the iPhone, and the likely reason the page sat panned
  sideways afterwards (iOS lets the page slide under a too-wide window). Also: on a phone the page can no
  longer slide sideways at all (`overflow-x: clip` under 760 px), and closing the window squares it.
  **The panned page was not reproduced here**; this is the cause as read from the screenshot.
- **CAzen's camera on iPhone and iPad too** (it was Android only, this morning): one press of the shutter,
  no Retake / Use Photo step; Retake is in the window instead. A computer keeps the file chooser. Safari
  and Chrome on iOS ask for the camera permission; **how often iOS asks again for a home-screen app was
  not looked up** — if it asks every time, that is the browser's setting (Settings → the site → Camera).
- **Settings → Photos** (each person, on their device): *Open the caption and sketch window on punch
  lists* / *…in field notes and observations*, on by default. Off, the photo goes straight on the item or
  page. An observation opened from a punch list follows the punch list's choice.

`checks/t_photoquick.py` (Android and iPhone browsers, stand-in camera): timings above; window inside
402 px with the four buttons and no circle; Retake replaces the photo, caption carried; Done keeps the
caption; typing the title before the photo is kept → no window, title intact; the setting off → no
window, photo on the item. `t_punchphotos`, `t_drawon` updated for the window's buttons; `t_punchsend`,
`t_punchsel` rerun clean. **Not tried on a real iPhone or Android phone.**
## 2026-12-03 — Photo viewer: click to zoom, drag to pan

- The magnifying-glass cursor now does what it says: a click zooms 2.5× in where it lands and a click again goes back out (Jacob's choice, 12/3); once zoomed the cursor is a magnifying glass with − and dragging pans (a drag is never a click). The wheel still zooms about the pointer, two fingers pinch, and − / + / Fit — or Escape, which no longer closes the viewer while zoomed — go back out. Double-click is no longer used (with click-to-zoom it zoomed in and straight back out). A tap with a finger or pen does not zoom.

---

# Checkpoint — 2026-12-03 (punch items to another list; the rear camera on Android; a narrower submittal stamp)

From Requests & issues and Jacob, 08:49.

- **Move to / Copy to another punch list** (Jacob's request this morning: on a phone, choose several items and move
  or copy them to a different list). Hold an item, tap others to add them, then *Move to…* or *Copy to…* in the bar
  at the foot (or *Move to another list… / Copy to another list…* in the item menu, also at a desk). A sheet lists
  the project's other punch lists with their dates and item counts. Moving does what Cut then Paste did (an item made
  on this list goes to the other; one added here is taken off this list and added there); copying makes new items
  with the same photos and drawing tags. A note says what went where, with *Open it*. Cut / Copy / Paste are
  unchanged. On a phone the bar now wraps onto two lines rather than running off the screen.
- **The camera on Android opens the rear lens.** Every camera button already asked for it (`capture="environment"`).
  iOS honours that; Chrome on Android hands the request to the phone's camera app, and the Chromium review that
  implemented the attribute notes Android's camera intent has no standard way to say which lens, so the camera app
  opens on the one it chooses. On Android CAzen now opens its own camera screen (`src/lib/camera.tsx`): the rear
  lens asked for directly (`getUserMedia`, facingMode exact environment, then as a preference, then a camera whose
  name says back), a shutter, Close at the bottom left. The photograph goes to the same place the camera app's would
  — the photo tools open on it as before. Permission refused or no rear camera: it says so and offers the phone's
  camera app. iPhone and desktop unchanged. Used by the punch list's Photo, a notebook page's photographs and the
  observation form's Camera tile. The first use asks the browser's camera permission.
- **Submittal transmittal: the stamp is narrower and Review Comments run down beside it** (Heather, 11/20). The stamp
  is 196 pt wide at the right from the Review Comments heading down (was 276 pt, below the comments); the comments
  are a 330 × 452 pt column (was 540 × 112) — about twice the text. The stamp's disclaimer is 6.5 pt (was 7). AMR has
  no saved submittal layout, so this is what prints; a firm that has saved one keeps its own.

`checks/t_punchsend.py` (phone size, Android browser, stand-in camera): hold, tap, Move to List B — both items on B,
off A; Copy to List C — on both; *Open it* opens C; the camera screen asks for the rear lens, the shutter closes it
and opens the photo viewer, the camera is stopped; a non-Android browser still gets the file chooser.
`t_punchsel.py` and `t_subs.py` rerun clean; the transmittal rendered and looked at. **Not tried on a real Android
phone** — the stand-in camera reports no facing, so the exact-rear request was refused and the preference used.

---

## 2026-12-02 — Right-click on a page's block headings: at once, and along the whole row

- Opening a block heading's menu drew the whole page again (notes board, photos, observations), which on a full page could lag; the menu now lives in a small host of its own and only it is drawn (≈11 ms → ≈1 ms on a test page; more on a heavy one).
- A right-click just beside a heading's words (along its row) did nothing; anywhere on the heading's row that is not a button or a box now opens the menu, and the arrow cursor shows across the row.

---

## 2026-12-02 — One + on a category: a note into it

- +n / +c are now a single **+** on each category and subcategory heading (board and spread): it opens a box at the top of that category to type notes straight in. A subcategory is made by dragging a note onto the middle of another note — that note becomes the subcategory, holding it (as the board already did). **+ Category** at the bottom still adds a top-level category.

---

## 2026-12-02 — Undo and redo on notebook pages; +n / +c on categories; block headings

- **Undo / redo** (`src/lib/pageHistory.ts`): every change to a page — notes added, moved, renamed or removed on the board or the spread, attendees, photos and their labels, text boxes, checklists, agenda, blocks put on or taken off, notes from a scan or Check with AI — is a step; an observation put on the page or taken off is one too. Ctrl/⌘+Z and Ctrl/⌘+Shift+Z (or Ctrl+Y) when not typing in a box (a box being typed in keeps its own undo), and **Undo** / **Redo** on the book's circle menu (they stay open for another tap). Typing in a text box runs together as one step; each change to the notes is its own. Kept per page while the app is open. Sketches keep their own undo on the pad.
- **+n / +c** on every category and subcategory heading, on the board and the spread: +n opens a box at the top of that category to type notes straight into it (Enter adds and stays open for the next); +c adds a subcategory, as + did.
- **Block headings with a menu** (Notes, Photos…): an arrow cursor rather than the text cursor, not selectable, and a soft lift on hover; right-click anywhere on the heading.

---

## 2026-12-02 — An observation being written can't be lost by a stray click

- On a field-notes page, a click outside the observation window no longer closes it (it did, and everything typed was gone). Escape no longer closes the page under it either: while a dialog is open over a page, the page's keys stand down.
- Cancel (and the circle menu's Cancel) asks first when anything has been typed or added — or, for an existing one, changed — and not kept.
- The other places a photo can come from are small buttons with icons: **This page's photos**, **Field reports…**. **Recover** is no longer in the form; it is a quiet "Can't find a photo?" link at the foot of the Field reports photo picker.

---

## 2026-12-02 — Changing a note's words: all of them in view; double-click works

- On the notes board and the spread, the box for changing a note's (or category's) words is now a box that wraps and grows to hold every word, instead of a one-line field (`EditWords`). Enter keeps the change, Escape leaves it — and no longer also closes the spread.
- Double-click to change the words works again: the card holds the pointer for dragging, so a double-click never reached the words inside it; it is now taken on the card itself.

---

## 2026-12-02 — Notes from a scan

- Notes block menu (the Notes heading's menu, next to Check with AI): **Notes from a scan…**. 1) Copy the request — it names the project, the page's date, the people on the page and the headings the notes already have, and asks for the handwriting as draft notes in the page's outline (1. category, a. note, i. detail), unreadable words marked [?], action items starting "Action:". 2) In an AI chat, attach the scanned pages and paste it. 3) Paste the reply back: it is shown as the outline it will become (headings and notes nested as the AI put them, [?] highlighted, counted), then **Add to the notes** (each heading's notes join the page's heading of the same name; new headings at the end) or **Replace the notes**. After that they are ordinary notes on the board.
- `src/lib/scanNotes.ts` (request, merge, counts) with `checks/scannotes.test.ts`; the reply is read by the same reader as Check with AI, so Markdown headings and bullets work too.

---

## 2026-12-01 — Circle menus on a phone; the pad's Done; finger and contrast defaults

- **One circle at a time.** On a punch list the app's circle and the book's circle were both drawn in the corner, one over the other — the "cut off" look. Where a book's own menu shows, the app's is hidden (as in the field notes); over the photo viewer the app's shows and the book's is hidden.
- **The sketch pad's circle stays on screen and has Done.** The pad's menu was held from the top of 100dvh, which on an iPhone can fall below what is visible after the keyboard has been up (the photo viewer asks for a caption first); it is now held by its bottom edge, lifted clear of anything covering the bottom, and over everything on the pad. Its first button is **Done** (a tick) rather than Close. The caption's keyboard is put away before the pad opens.
- **Draw with a finger** is on by default and whatever the person last chose is kept on this device for every pad (a pen no longer turns it off by itself).
- **Contrast** (the white edge) is on for every new sketch pad, photo drawings included.

---

## 2026-12-01 — Circle menu actions easier to read

- A screen's actions on the circle menu (the photo viewer's Draw on it / Remove / Done; a punch item's Save / Cancel) are one shorter row: labels in ink at 11px, an icon over each, Done a moss pill held inside the bar (it used to spill off the bottom), Go to… set apart and quieter. The photo viewer's background is solid, so the page no longer shows through behind the caption and the menu.

---

## 2026-12-01 — Photo viewer on a phone: the caption and the circle menu

- On a phone the photo viewer shows only the photo and "What does it show?" (with ‹ ›); Draw on it / Draw again, Remove, Make cover (on a page) and Done are on the circle menu, which shows over the viewer, on notebook pages too. The taken-when/by line is no longer in the viewer. On a computer the buttons stay under the photo.
- The circle menu's screen actions are now a stack: closing the viewer gives a form's own Save / Cancel back.

---

## 2026-12-01 — Punch list photos get the field documentation's photo tools

- **One photo viewer** (`PhotoViewer`) for a field-notes page's documentation photos and for an observation's / punch list item's: the photo with its drawing, ‹ ›, "What does it show?", when and who took it, Draw on it (again), Remove (goes on to the next), Done. The viewer opens as soon as photos are taken or uploaded (any number; on the first new one, asking what it shows, › to the next) — on a page, in the observation form, and in the punch list's quick add.
- **Captions on observations**: migration 0059 (applied) adds `observations.photo_labels` (path → caption). Saved with the form and the quick add; only changed captions are merged over the server's. Photos brought from a page or another field report now bring their labels as captions (no longer a "Photos: …" line in the notes).
- **Markup**: a photo's drawing is its pad titled "photo:<path>", the same as documentation photos, drawn on with the sketch pad over any dialog. Tiles show the drawing.
- **Printing**: drawings are laid into photos for the punch list PDF, a field report's Observations and the field report's photo pages (documentation photo drawings did not print before); captions print under each photo on a ribbon (and show in Arrange photos, which still matches the page). A photo copied from a field report keeps its drawing.

---

## 2026-12-01 — Export names use the report's own date

- A field report's file name now takes the field report's date (meeting notes: the meeting's; agenda: its day), not the day it was exported — the issue date only for a form with no date of its own. Before, a form's issue date could be picked up first. Checked: a report dated 11/24 exported on 12/1 is "… FR-001 - 2026-11-24.pdf".

---

## 2026-12-01 — Replace a previously issued document

- A report made again from the page it was issued from starts set to replace that one (the page is recorded with what is issued from now on); "Issue as a new …" in the same menu issues a new one instead.
- Beside Issue & download, a choice: issue as a new one, or replace one already issued on this project (also a Replace link on each row of "Issued on this project"). Replacing gives the form that one's number, the button reads "Replace FR-001 & download", and issuing updates that entry in the log — what it says, its file — instead of adding a new one. The log shows "replaced <date>"; when it was first issued is kept with it. The earlier PDF stays in storage (files are never deleted); the log opens the new one.

---

## 2026-12-01 — Export file names: project name - report type - date

- Forms (field reports, meeting notes, RFIs, ASIs…), punch lists and agendas download as "Stand-in Office - Field report FR-001 - 2026-12-01.pdf": the project's name, the kind of report (with its number when it has one; a punch list with its name), and the report's own date as year-month-day. An issued form is kept in the project's folders under the same name. Drawing-set bundles keep their own name (number, name, date, set).

---

## 2026-12-01 — Field report closing line after the observations

- With photographs attached, the report now ends "END OF MEETING NOTES - SEE ATTACHMENT FOR DOCUMENTATION PHOTOGRAPHS", printed after the Observations (in the notes' type) rather than at the end of the notes. With no observations it stays at the end of the notes. Checked in the issued PDF: observations, then the line, then the photo pages with their captions.

---

## 2026-12-01 — Progress bar for a field report's observations

- Getting the observations ready (fetching each photo and drawing piece) shows a bar above the page preview: "… — 2 of 3", one step per photo or drawing piece. Issue & download waits for it as before.

---

## 2026-12-01 — Sort and filter by a column on a punch list

- Right-click (or click) a column heading: **Sort by** it, or **Filter by** one of its values (each with how many items have it). Room, Trade and Seen use the list's own sorts; Made by, Status and Tags group under a heading per value; Due and Photos order the list.
- A filtered heading shows a toggle with the value (e.g. "Painting ×"); touching it shows all again. Made by and Tags share the bar's own filters. The Sort by menu shows a column sort, and choosing another sort there ends it.
- Kept per punch list on this device; dragging to reorder is off while sorted or filtered by a column; the PDF's summary line names column filters.

---

## 2026-12-01 — Trades as scope, removing tags, true-size photo arranging, captions, punch columns

- **Trades are scope, not deficiencies.** The trade picker lists CSI divisions with common elements under each (08: Doors / Hardware, Door frames, Windows, Glazing, Storefront / Curtain wall…). No built-in "issue" tags; picking a trade takes one tap.
- **Removing tags.** An × on an observation's trade chip clears it. In the tag panel each offered tag has an ×; when other observations carry it, it asks first ("comes off N other observations"), then takes it off them through the outbox.
- **Arrange photos at the size they print.** The window draws the whole ribbon — words side and picture side — at the width the field report's template (or the punch list's header margins) gives it, and places pictures with the same code the PDF uses. Checked: on-screen sizes in points equal the printed ones.
- **Field report preview redraws after arranging.** The preview's stamp now changes each time the observations are made again.
- **Captions.** A report's photographs kept the caption from when the report was first opened, so captions written later never printed. Now the page's caption prints unless one was changed in the report itself, and stays in step while the report is open.
- **Punch list export** no longer repeats the room on items under that room's heading.
- **Punch list columns.** A heading row over the items; right-click it or a location heading (or ⋮ on a phone) to show Room, Trade, Made by, Tags, Status, Seen, Due, Photos. Kept per device. On a phone the cells sit under the item.

---

## 2026-12-01 — Trades under their CSI divisions

Jacob: "keep the main categories related to the CSI sections. This is how architects tend to think about the
scope." The trade pickers (an observation's + Trade, the punch list's quick add) list trades under their division
headings in CSI order — 03 Concrete, 07 Thermal and Moisture Protection, 08 Openings, 09 Finishes … — with a firm's
own trades under Other trades; searching a division's name finds its trades ("openings" → doors, glazing,
storefront…). A punch list sorted by trade ("Trade (CSI division)") is headed by division, and so is its PDF.
Trade names on observations are unchanged. `lib/tradeDivisions.ts`; division titles from `csi.ts`, where 32 is
now "Exterior Improvements" (was "Site Improvements"), as WBDG's MasterFormat page lists it.

---

## 2026-12-01 — Punch list: Made by filter

Jacob: "filter by creator so we can see which items were created by specific people and work on those only." A
**Made by** choice in the punch list's bar (shown when more than one person made items): each person by name, with
how many they made, "(me)" for the person signed in. Narrowed, numbers stay as on the whole list and dragging is
off (as with any filter); the export prints what is shown. Names come from the project's people
(`project_people_on`) and are kept on the device for when there is no signal. `t_punchby.py`.

---

## 2026-12-01 — Arrange an observation's photos for print (order, size, crop, hide)

Jacob: "a way to drag and resize photos in the preview to make them either more efficient or easy to see … even a
crop option". The PDF preview is a picture of a page, so the arranging is done in its own window at ribbon size:
**Arrange photos…** on each observation in a field report's form ("Observations in this report"), and **Arrange…**
beside each item's photos in the punch list export. Drag a photo to move it, drag its corner to make it bigger or
smaller (40%–220%), Crop (box with grips), Hide, or "Back to as taken". The drawing crop arranges with the photos.
Kept per observation on this device (`lib/ribbonLook.ts`), so a field report and a punch list print it the same;
the PDF is made again on each change. Ribbons now take each picture's own size; a row is as tall as its tallest.

Checks: `t_arrange.py`; punch and field report PDF checks still pass.

---

## 2026-12-01 — Punch list dragging: line, then ghost, then it fills in

Jacob: "a little jerky … preview where the item will go with a small line for like a second, then show a ghost
version of the element in the location, and then fill it in once it's released." Now a copy of what is dragged
floats under the finger (its own place stays, faded and dashed); a line shows where it would go; held there about
half a second, the others slide apart (220 ms) and its ghost opens in that place; let go, the copy glides into
its place and it fills in. Nothing in the list moves until the line has been held, so passing over items no
longer jostles them. Locations drag the same way. `t_punchdrag.py [phone]` still passes.

---

## 2026-12-01 — Field report: observations reliably printed; sketches offered in the photographs

- **Observations missing from the export** (Jacob: "it's gone now?"). The ribbons were prepared again every time
  the form redrew, and preparing them (photos, and a drawing sheet for any tagged observation) takes long enough
  that in use it was started over before it finished — so the report went without them. Now they are prepared
  once per set of observations, the form says "Getting the N observations ready to print…", Issue waits for
  them, and a failure is said rather than silent.
- **Sketches** (Jacob: "sketches can be added to the pdf if chosen"). A page's sketch is drawn to a picture (on
  white, kept on this device only as `sketch:<pad>`) and offered in the photographs behind the report, unticked —
  choose it from "Left out" to print it, cropped and captioned like a photo. For a group of pages, each page's
  sketch. `t_sketchpdf.py`.

---

## 2026-12-01 — Form templates: attach an item under another; Observations shown in the field report template

- **Attach under** (Jacob: "attach one item to the bottom of another so they shift as they expand"). Any item can be
  attached under another (item settings → Attached under, with its gap). In the PDF, an item with others attached
  under it grows to fit what is in it (a field's lines, a table's rows, text), and everything attached under it
  moves down, all the way down; a flowing body attached under something keeps its bottom and starts lower. Later
  pages draw their repeating header as made. In the editor attached items follow when the one above is moved or
  resized, a dashed line shows the link, and moving an attached item sets its gap. (`settleLayout` in render.ts.)
  Example checked: the body hung under the participants table — 14 names push the disclaimer and body down 90 pt.
- **Observations in the field report template**: the body box shows where the OBSERVATIONS ribbons go (after the
  body, in its column), the side panel says so, and Preview prints two sample ribbons.

Checks: `t_tplattach.py`; `t_frobs.py` with FR_LAYOUT=/tmp/amr_fr_attached.json NAMES=14.

---

## 2026-12-01 — Lost observation photos (fixed); Recover photos; photo taken when / by whom; viewer goes to next

- **Bug: an observation lost photos** (Jacob: photos added to "New ramps being poured ASAP" were gone). Saving an
  observation wrote every field as the window had it when it was opened, photos included, so a window opened
  before photos were added put the old list back. Now `saveChanges` sends only what was changed in the window,
  and photos, tags and pages are added and taken away on the observation as it is now (the server's copy when it
  can be asked). `t_staleobs.py`. The photo files were never deleted.
- **Recover…** (a page's Documentation photos, and an observation's Photos): every photo stored for the project
  that no page, observation or sketch shows, newest first, to put back. Needs the files function's new read-only
  `list` action (version 7, deployed 12/1). `t_recover.py`.
- **Taken when, by whom**: hover any photo (desk) for "Taken Nov 28, 9:41 AM · by Jacob …"; on the notebook's photo
  viewer it is in the foot. Recorded for photos kept from now on (`photo_info`, migration 0057, applied 12/1): the
  camera's own time from the JPEG (EXIF), else the file's, else now; who added it. Copies made from a page photo
  carry the original's. Older photos show when they were added, read from the file name; who is not known.
  `t_photoinfo.py`.
- **Photo viewer**: Remove moves on to the next photograph instead of closing.

---

## 2026-12-01 — Field report: Observations as ribbons under the notes; tearing out a page keeps shared photos

- **Observations in the field report** (Jacob: "a new heading … for Observations so we can include them just like a
  punch list item — with the photo, status, tag, etc. Just add them under the meeting notes"). After the report's
  body, an OBSERVATIONS heading and each of the page's observations as a ribbon: number (1, 2, 3 in the report),
  room, title, notes, status (OPEN / BEING DEALT WITH / CLOSED), trade and tags, photos and drawing crop. They carry
  on to further pages with the layout's repeating header. Also for a group of pages. They are no longer listed as
  lines in the notes, and their photos are no longer added to the photo table (they are on the ribbons).
- How: the ribbon drawing moved out of the punch list PDF into `lib/ribbons.ts` (both use it); `renderForm` takes
  `tail` blocks placed after the flowing body in its column, onto pages of their own as needed, counted in
  "Page N of M" (`lib/obsTail.ts` makes them for a report).
- **Tearing out a page** no longer deletes a photo file that another observation or page still uses (a photo
  pasted with a copied punch item shares its file). Removing a photo from a page or an observation never deleted
  the file; that is unchanged.

Checks: `t_frobs.py` (FR_LAYOUT, N=12 for several pages); punch PDF checks still pass.

---

## 2026-12-01 — Punch items several at once (copy, cut, paste, delete); dragging animated

**Several items at once** (Jacob: "a bulk delete … in case the import doesn't work. Allow shift or ctrl click …
then right click to delete / copy / cut / paste").
- Ctrl/⌘-click adds or takes off an item; Shift-click takes the run from the last one clicked; a plain click still
  opens an item. On a phone, hold an item to choose it (its menu opens); taps then add or take off others.
- Right-click an item (or hold): Open (one item), Copy, Cut, Paste, Choose all, Delete. A bar at the foot says how
  many are chosen, with Copy, Cut, Delete and Done. Keys: Delete/Backspace asks, Ctrl/⌘ C, X, V, Escape lets go.
- Copy then Paste (here or on another list; page right-click has Paste too): new items on that list, in the order
  shown, with their notes, trade, tags, photos and drawing tags. Cut then Paste moves them to the other list.
  The items' text also goes onto the system clipboard, one line each. The app's clipboard lasts the session.
- Delete asks first, with two ways: delete them everywhere (gone from the Observations list and every report and
  list), or only take them off this punch list.
- `editObservation` can now change `visit_id` (to move an item's home list).

**Dragging animated** (Jacob: "an animation showing the movement in between"). What is dragged follows the finger;
the items or locations it passes slide out of its way; let go, it settles into its place. Drop points are taken
from where things are laid out, not where a slide has them, so the order does not flicker. Off when the phone is
set to reduce motion.

Checks: `t_punchsel.py`; `t_punchdrag.py [phone]` still passes with the animation.

---

## 2026-12-01 — Punch PDF: no heading alone at a page foot; titles in the firm's colour

- **Page breaks.** A location heading is placed only where its first item fits under it; otherwise both go to the
  next page (Jacob's screenshot: "CABIN 2 - LIVING ROOM" alone at the foot of page 1). Ribbons are measured before
  they are placed. `t_punchbreak.py` exports ten lists with the break falling at different points; no heading is
  left alone on any page.
- **Titles in the firm's colour.** A punch list's name and a field-notes page's title use the firm's accent colour
  (`--brand`, set from the firm's colour in Settings; the app's ink when there is none).

---

## 2026-12-01 — Punch lists: the by-building option taken out

Jacob: "I don't think we are using the different building option any more." Checked first: of 10 punch lists
none was kept by building, and no observation had a building. The option is gone from the punch list's Settings
window and from the new punch list form. The code behind it stays (a list that had it would keep it), and the
Observations list's buildings are untouched. `t_punch.py` checks neither place offers it.

---

## 2026-12-01 — Attendees per project; Save/Cancel on the circle menu; circle kept on screen; photos off a page

- **Attendees are project specific.** The attendee picker lists this project's people and names from this
  project's earlier pages. "From other projects" is gone; typing a new name offers a match from another project
  as a chip that fills in the company, phone and email (it is then added to this project).
- **Circle menu on a punch item's page**: Save (or Keep it) and Cancel, read from the item window
  (`lib/phoneActions.ts`: a screen puts its actions on the circle menu while it shows). The phone's own circle
  menu shows them too where an item window is open, with "Go to…" for the places.
- **The circle stays on screen.** Both circle menus are lifted by how much of the screen a keyboard (or the
  browser's bars) hides (`visualViewport`), so on an iPhone it sits above the keyboard instead of off screen.
- **Remove from Documentation photos** when adding photos from field reports to an existing observation ("From
  field reports…"): ticked, the chosen photos come off that page's documentation photos (with their labels, and the
  cover if one was) after they are copied onto the observation; an open notebook shows the change at once.

Checks: `t_names_project.py`, `t_phoneacts.py [phone]`, `t_fieldphoto.py` (remove from page).
`t_notebook.py` was already failing before today (it waits for the shelf in `main`; the shelf is in the sidebar).

---

## 2026-12-01 — Punch list: numbers top to bottom, drag locations, import pasted items, a menu, settings, header rows, PDF margins

**Numbers run down the page.** (Jacob: "shouldn't the numbering go from the top of the page to the bottom?")
A punch list now keeps its own order — locations as they were put, items under each — as item ids on the list's
page (`widgets._punch.seq`). Numbers are not stored: they are 1, 2, 3 from the top of the list as arranged.
- A new item goes to the end of its location (a new location at the bottom); the ones below move down one.
- Drag an item's grip within its location, or a location's grip (on its heading) to move it with all its items.
  Only when sorted by room / location with nothing filtered. Drags are followed on the window, so they finish
  wherever the finger is let go (the moving heading otherwise lost the pointer).
- Sorted by trade, date or building, items keep the numbers they have in the list's order.
- Offline: with nothing stored per number, two people can no longer be given the same one. An item missing from
  the kept order (added on another phone) is placed at the end of its location when the list next opens.
- Lists made earlier today with stored numbers are put in that order first. The Renumber button is gone.

**Import items.** Menu → Import items…: paste from Word, Google Docs, an email or a table; each line is an item.
Bullets, checkboxes and list numbers come off; a short line ending in a colon, or in capitals, is a location for
the lines under it; a table row is location then item (a number cell and a header row are dropped); optionally
"Room 104: patch wall" splits at the colon. A preview shows each item with its location before they are added, in
the order pasted (`parsePasted` in `lib/punch.ts`).

**The list's menu.** Right-click the page, or ⋯ in its head: Import items, Add existing observations, Export PDF,
Settings, Delete. On the contents page, right-click a list for the same (it opens the list and does it). The
"Add existing" link, the "By building" checkbox and the "Delete this punch list" link left the page.

**Settings window.** Covers more than one building; and rows for the PDF header — Client project no., Contractor,
Attendees (several lines), or any label — added whenever, reordered, removed. Printed under DATE and LOCATION in
the same columns and style; a row with no value stays off. A label too long for the column moves every value
over (DATE's and LOCATION's too) so the values stay in one column.

**PDF margins.** Ribbons and headings start where the header's logo and DATE start (54 pt on AMR's layout, from
the layout itself rather than a fixed 36 pt), with the same margin on the right; the list's name sits on the same
line. Phone: the list's name box no longer pushes the page wider than the screen.

Checks: `t_punchdrag.py [phone]` (order, drags, import, menus), `t_punchhead.py` (FR_LAYOUT for the firm's
layout: margins, settings, header rows), `punch.test.ts` (order, paste). `t_punchnum.py` removed (stored numbers).

---

## 2026-12-01 — Drag to renumber punch items; Renumber as shown; an open punch list looks like a page

- **Drag to renumber.** Each item has a grip (six dots) at its left. Dragged within its heading, and let go, the
  items under that heading take that heading's numbers in their new order — nothing elsewhere on the list moves.
  Sorted by Number there is one heading, so it is the whole list. Works by mouse and by finger (the grip takes the
  touch; the rest of the pill still opens the item).
- **Renumber** (next to Add existing): numbers the whole list 1 to n in the order shown, after a warning that
  numbers already given out will no longer match. Off while the list is filtered. Items no longer on the list lose
  their old numbers, so one put back gets a new one.
- **An open punch list is a sheet of paper**: paper colour, the red margin rule, an edge and shadow, as the field
  report pages are; the contents page stays plain.
- Still open (asked, 12/1): numbers are kept as one map on the list's page and the whole map is written each time,
  so two people adding items while offline can each give out the same number; when they sync, the last to save
  wins the map and the other item is numbered on when the list is next opened, so its number changes once.

Checks: `t_punchdrag.py` (and `phone`).

---

## 2026-12-01 — People add each other to projects; punch list numbers per list; delete a punch list by right-click

**People on a project.** Jacob: people can add each other to projects they are already on; no removal. The Overview
now has *People on this project*: everyone on it (name, email, part, "not signed in yet"), and **Add someone** —
email and part, then the same invitation email and one-time link Settings makes (`InviteMail`, moved to its own
component). There is no remove there for anyone; an admin takes people off in Settings, as before.
- `0056_project_people_on.sql`: `project_people_on(project)`, security definer, answers only to someone on that
  project. Members could not see each other before (`project_members` select is own row or admin).
- `invite-user` v3: a firm admin can still put anyone on any firm project. Anyone else must name at least one
  project and be on every project named; otherwise 403. Firm membership is added as `member`; an existing
  project membership is left as it was (`ignoreDuplicates`), so adding someone already on it does not change their part.
- Live 12/1: 0056 applied, invite-user version 3 deployed.

**Punch list numbers.** Each punch list counts its own items from 1 (oldest first) and keeps them on the list's page
(`widgets._punch.numbers` by observation id, `last`), so a number holds when items are added, sorted or taken off,
and is never handed out twice; an item taken off and put back gets its old number; an item on two lists has a
number on each. Two items given the same number (two devices adding at once) — the older keeps it. The pill, the
observation window's heading ("Item 2 · Second walk"), the export list and the PDF ribbons show the list number.
The project-wide observation number is no longer shown on punch lists; it is still on the Observations list.
Sorting "by number" on a punch list uses the list numbers. Turning buildings on or off keeps the numbers.

**Delete a punch list from the contents.** Right-click a punch list (or hold a finger on it) → Open / Delete…, with
the same warning as inside the list (its items stay on the Observations list).

Checks: `t_projpeople.py`, `t_punchnum.py`, `punch.test.ts` (numbering), `t_punch.py` still passes.

---

# Checkpoint — 2026-12-01, 14:29 CST (Help: a searchable manual with pictures, and "Show me" tours)

Jacob, 14:0x: a user manual and tutorial that stay current as the app changes — visual, with
screenshots and arrows, and a searchable "how to". His answers: for users only (nothing about
building the app); in the app only; tours on demand, from a Help item in the lower part of the
menu; first topics on Drawings & Project Manual, Notebooks & Observations, Pay Applications &
Schedule.

- **Help** (`src/pages/Help.tsx`, `/help` and `/help/<topic>`): in the sidebar's foot under
  Settings, and under More on a phone. A search box (every word must match, title and keywords
  first), area chips, and topic cards. A topic is its numbered steps, each with a picture
  (click to enlarge), and *Good to know*. 25 topics in four areas (`src/help/topics.ts`).
- **Show me** (`src/help/Tour.tsx`): runs a topic's steps over the real screen — the page dimmed
  but for the thing a step is about, outlined, with a card beside it (a sheet at the bottom on a
  phone); Next / Back / arrow keys / Escape. A step can open a view first (a sheet, the upload
  window, a notebook page, a corner menu) — nothing is saved. A step whose target this project
  doesn't have says so in a line ("This appears once a sheet has been uploaded") and carries on.
  It needs a project chosen.
- **One set of steps, three uses.** A step has its words, the page (`route`), what to open
  (`setup`) and what it points at (`target`, mostly `data-help="…"` anchors added to the
  controls). The Help page prints them, the tour walks them, and the build photographs them.
- **Pictures from the build itself** (`checks/help_shots.py`, `checks/help_demo.py`,
  `checks/make_demo_sheets.py`): the stand-in build over a made-up project, "Riverside Library"
  (seven made-up sheets drawn as plans, elevations and sections, a contract with two
  applications, a schedule, field-notes, meeting and punch pages, five observations). Each
  topic's tour runs with the card left out and a numbered arrow in its place; each step is
  photographed (1440 × 900). Made-up PDFs are fed to file inputs for the pictures only, so the
  upload's sorted pages and the pay-read window are shown. 72 pictures, about 2½ minutes.
- **Kept current.** The deploy workflow takes the pictures from the build being published and
  puts them in `dist/help/` (a failure there leaves Help without pictures; it never stops the
  deploy). CI's new `help` job runs every tour with `--strict` and fails naming the topic and step
  whose target is gone — a screen changed and its topic didn't. The words don't update
  themselves: a change to a screen changes its topic in the same commit.

Not covered yet: Submittals, Change Documents, Contracts, Settings, the sketch pad's tools.
Tours were driven at desk and phone size in the test browser; the pictures are desk only. Not
tried on the iPhone.

---

# Checkpoint — 2026-12-01, 10:50 CST (photos, drawing tag and tags in the punch list's quick add; title blocks offline)

- **Quick add takes photos, a drawing tag and tags** (Jacob, 10:27). Under the room and words:
  *Photo* (camera), *Library* (several), *Drawing* (the tagging screen; the button then reads the
  sheet number), *Tag* (a panel with a search box: trades, the project's tags, *+ Tag "…"*; Enter takes
  the first trade, else the first tag, else adds it). Photos show as small circles with ×; Add waits
  while they are kept. All go on the item with Enter or Add, and the bar clears for the next.
  `t_punch.py`: an item sent with 1 photo, Glazing, the tag "Owner walk", A-101 and its point.
- **Title blocks whole with no signal** (Jacob, 10:29: a punch list exported offline lost AMR's
  logo). The firm's logo and letterhead are kept on the device each time they are fetched
  (`brand:<path>` in the device's file store) and used when there is no signal; every layout is
  kept as it is read (`cazen.kept.layout.<firm>.<kind>`), and used instead of the built-in one with
  no signal. Both are read a few seconds after the app opens with signal, so they are there before
  anything is made offline. Applies to every document made in the app, not only punch lists.
  Found on the way: that first read was being cancelled by the firm list arriving a second time.
  `checks/t_offlinebrand.py`: 10 layouts and the logo kept; then every request refused — the PDF has
  the logo and the firm's layout.

---

# Checkpoint — 2026-12-01, 10:35 CST (the punch list PDF's heading, tighter)

Jacob, 09:58, marked up an export: the punch list's name up into the heading, DATE and LOCATION
closed up, the list moved up, and the "date · sorted by …" note gone.

- **The name is in the heading**, bold, where the field report's DATE row starts; DATE, LOCATION
  (and anything else left in that block) are stacked under it row by row, closing the gaps where
  TIME and WEATHER were taken out; the items start straight after. On AMR's layout (read from
  production for the check, not stored in the repository) the list now starts at about 214 pt
  from the top, where it was at about 336 pt. The built-in layout, whose DATE is the date field's own
  label, is handled the same way.
- **The sort note is not printed** any more (the window still shows it).
- **An item with no photo or drawing** uses the whole width of its ribbon for its words, so it takes
  fewer lines; the least height of a ribbon is 34 pt (was 40).
- `t_punch.py` with `FR_LAYOUT=<file>` uses a firm's own field report layout for the export; run
  both ways.

---

# Checkpoint — 2026-12-01, 10:20 CST (buildings are a choice per punch list)

Jacob, 09:54: buildings as an option when a punch list is started, which can be turned on later;
most projects won't need it, and it keeps "No building" off the export.

- *New punch list* has **This punch list covers more than one building** (off). An open list has
  **By building** beside its counts, to turn it on or off later. Kept on the page as
  `widgets._punch.buildings` — `site_visits.widgets` already exists, so no migration.
- **Off**: no *Building* sort or building filter (a stored building sort or filter is set aside, and
  turning it off resets them); pills don't name the building; quick add doesn't fill one in; the
  observation window opened from the list offers no Building (`buildings={false}`) unless the item
  already has one, which still shows. So the export never has a "No building" heading.
- **On**: as before.
- Observations elsewhere (the list, field-notes pages, sheets) still offer buildings as before.
- `t_punch.py`: off by default — four sort choices, no building filter, the pill without the
  building; turned on — Building sort and filter back, the setting saved on the page, building on the pill.

---

# Checkpoint — 2026-12-01, 10:05 CST (punch items as pills; search in the trade and tag panels; no old types as tags)

- **Punch list items are pills** (Jacob, 09:47), as observations are on a field-notes page: white,
  rounded, the trade's colour in the border and shadow (`glowOf`); on the left the first photograph
  in a circle, or the trade's mark in a tinted circle when there is none, or a dot in the default
  colour with no trade either. Number and what needs doing, then room / building / trade / tags,
  photo count and "on a drawing" (whatever the sort does not already head them by). The close tick
  is a round button at the right end; a closed item fades and is struck through.
- **Search at the top of + Trade and + Tag** (Jacob, 09:48), focused when the panel opens.
  Trade: trades whose name has every word typed, and issues of any trade whose words and trade
  have them ("door latch" → Adjust / latch · Doors / Hardware); Enter takes the first. Tag:
  buildings and tags filtered the same way, with *+ Building "…"* and *+ Tag "…"* for what is
  not there; Enter takes the first tag found, or adds it as a tag. Spacing is ignored. The
  separate *New building* / *New tag* boxes are gone.
- **The old types are not tags** (Jacob, 09:52: where an item is put says what it is). The
  starters Non-conforming, Needs clarification, Progress (and Owner item, Safety, which were mine)
  are no longer offered; an older observation's type is no longer shown or carried over as a tag,
  nor printed on its row in the Observations list. Its stored `type_id` is unchanged.
- `t_punch.py` (desk, phone), `t_buildings.py`, `t_obstabs.py` rerun.

---

# Checkpoint — 2026-12-01, 09:00 CST (the punch list's PDF in its export window; Overview in the phone menu)

- **Export window shows the PDF itself** (Jacob, 08:37), with the items beside it: untick an item
  to leave it off (kept per list on the device, `cazen.pref.punchOut.<id>`), touch a photo or the
  drawing to hide it, as before. The pages are laid out again 0.45 s after each change and shown as
  they will print (up to 20 pages; the download has all). Photos and drawing crops are prepared
  once when the window opens, with a count while they are; *Download PDF* saves the PDF on screen.
  On a phone the items sit above the pages. `t_punch.py`: one page drawn; an item left off and a
  photo hidden — redrawn, "3 of 4 items · 1 of 2 photos"; the downloaded PDF lacks the left-off item.
- **Overview first in the phone menu's first row** (Jacob, 08:39): Overview, Drawings, Project
  Manual, Field Notes, Punch List, More. Six across; a long label takes two lines (the bar is 64 px
  tall open, from 58). Nothing cut at 430, 402, 375 or 320 px. The desk sidebar already had it.

---

# Checkpoint — 2026-12-01, 08:50 CST (photos from field reports onto an observation, later)

Jacob, 08:34: add a photo from a field report's documentation photos to an observation later.

- **From field reports…** in the observation window's Photos part, wherever it is opened (the
  Observations list, a punch list, a sheet, a notebook page). It lists the field-notes pages with
  photographs, newest first, and opens on the page the observation was made on ("made here");
  photos are chosen by touch with their labels, as on the page (`FieldPhotoPicker`).
- **Each chosen photograph is copied** into the observation as its own file (`keepPhoto`), so the
  page keeps its photo and tearing the page out later does not take the observation's. Ink drawn
  over a page photo is not carried (the existing *From this page's photos*, on a page, still
  carries it). Labels name the observation if it has no name, and go into its notes as
  `Photos: …`, as that button does.
- `checks/t_fieldphoto.py`: from the Observations list — two pages offered, opened on the one it was
  made on, labelled photos drawn, one added, saved as a new path (not the page's).

---

# Checkpoint — 2026-12-01, 08:40 CST (Refresh app; Punch List in the phone's first row)

- **Refresh app** (Jacob, 08:28) beside the version at the foot of Settings: asks the service
  worker for the live release (up to 4 s, skipped with no signal), then reloads (`refreshApp` in
  `src/lib/version.ts`). Shows *Refreshing…* meanwhile.
- **Phone menu** (Jacob, 08:28: not seeing the punch list changes on the phone): Punch List was
  only under More, and the first row still said Observations. The first row is now Drawings,
  Project Manual, Field Notes, **Punch List**, More; Observations is under More.
- `checks/t_phonemenu.py` (phone): both rows as above; the button shows *Refreshing…* and reloads.

---

# Checkpoint — 2026-12-01, 07:40 CST (the sheet laid out at its zoomed size when it stops)

Jacob, 07:04 / 07:06: on the iPhone, with the new build loaded (Settings showed 3d89a90), A104
— the RCP — is still pixelated, and zoomed in it **never sharpens**.

**Cause, as read from the code, not seen on an iPhone.** The viewer zooms the sheet by scaling one
layer marked `will-change: transform` (`.sv-page`). A phone keeps such a layer at the size it was
laid out at and magnifies it, so the sharp redraw of the part in view (`useDetailRender`) was
painted into a layer the size of the fitted sheet and stretched with it. The tagging screen had
the same fault on 11/20; laying its page out at the zoomed size fixed it, and Jacob confirmed that
on his phone at 16:47 that day.

- **`usePageZoom`**: while the sheet moves it is still scaled as a picture (smooth); 160 ms after
  it stops, it is laid out at its zoomed size — width and height × zoom, translate only, no
  `will-change` — with class `laid` and `--sv-k` = zoom. The first touch turns it back.
- The detail canvas is placed in percentages of the page, so it sits right in both modes.
  Observation dots keep growing with the sheet in the laid-out mode (`scale(var(--sv-k))` about
  their pin point).
- **A refused canvas no longer stops sharpening for good.** When a phone short of canvas memory
  gave no drawing surface, the redraw threw with the piece still marked as being made, so it was
  never asked for again. Now it asks for half the pixels next time (down to an eighth); the whole
  page falls back to a quarter, then less, and the detail knows what the page was really drawn at.
- Same code serves the PDF previews (`PdfPreview`).
- `checks/t_laid.py` (desk and `phone`): page, drawing and an observation dot are in the same place
  (within 0.5 px) moving and at rest; the detail is drawn over the view; a drag turns it back and
  the detail moves with the page; it settles again. `t_zoom` (nothing blank, sharp after ~0.6 s),
  `t_move`, `t_steady` rerun. **`t_frames` at CPU ÷4 drops most pan frames — identical on the build
  before this change** (272 of 274), so not from it; it was 5 of 334 on 11/19, before the 12 MP page.
  **Whether the iPhone now sharpens is not known until it is seen on the phone.**

---

# Checkpoint — 2026-11-30, 18:30 CST (punch lists as a book; the observation window in four parts; version number)

Jacob, 17:03: titles autofilled from earlier ones; the observation types (Non-conforming…) are
confusing; title, notes, photos and drawing tag as the four primary parts; date and tags under the
title, custom tags (building, non-conforming) for filtering; at the foot what the observation is
for, defaulting to the field report or punch list it was made from; the third notebook becomes
Punch List — dated punch lists, a running list under headings, rapid adding; and a punch list
exported on the title block with each item a horizontal ribbon. His answers to four questions:
**remove** the types; **keep the trade** its own chip; a **Room / Location** typed before the
title, with headings **by however the list is sorted**; ribbons show **all photos, each hideable
in the preview**.

**Migration `0055_punch_lists_and_tags.sql` is written and NOT applied** — refused from this
session. It adds `observations.room` and `observations.tags` (text[], default empty) and allows
`site_visits.kind = 'punch'`; no row changes. One probe (`canHoldPunch`) gates all of it: until it
is applied the room box and tags are not shown or sent, and the Punch List book says it is waiting.

- **The observation window** (`ObservationForm`): four parts — *What was seen* (Room / location
  above the title; under it date, trade, building, tags, status), *Notes* (with Discussed with),
  *Photos*, *Drawing tag* — two by two on a desk, stacked on a phone. **Type chips are gone**: a new
  observation has no type; an existing one keeps its stored type, and one made under a non-punch
  type shows that type's name as a tag (saved as a tag when it is next saved).
- **Title suggestions**: earlier titles on the project that start with, then contain, what is typed
  (two letters up), most used first; arrows and Enter, or a touch (`titleSuggestions`).
- **Tags**: *+ Tag* opens Building (single) and Tags (several): the project's tags, then starters
  (Non-conforming, Needs clarification, Progress, Owner item, Safety — mine), and a box for a new one.
- **For** (replaces the On row, `ObsFor`): the field-report page or punch list it was made on,
  others it is on, *+ Punch list…*, *+ Field report…*. An item still on the old punch list (by a
  punch type or by hand) shows *Punch list (earlier)*; taking it off clears both.
- **Punch List book** (`src/components/PunchBook.tsx`, `/field-notes/punch`; third book on the
  shelf is now *Pl*, and in the phone's More): contents of dated punch lists with open / total
  counts, and *New punch list* (date, name). A list: a sticky quick-add bar — Room (kept per list)
  and what needs doing, Enter adds and keeps focus; a suggestion touched adds it at once; *Details…*
  opens the full window with room and words carried. Sort by room / building / trade / number /
  date — headings follow the sort, empty ones last; *Open only*, building, tag filters; kept per
  list on the device. A tick closes or reopens an item at once. *Add existing*, *Export PDF*,
  *Delete this punch list* (its items stay on the Observations list). Corner menu: Close, New punch
  list, Add item, Export, Contents (`BookMenu` exported, with `extra`).
- **Export** (`PunchExport`, `punchPdf`, `punchImages`): a preview of every ribbon under its
  heading; touching a photo or the drawing leaves it out (kept per list). The PDF uses the firm's
  field report layout as the title block — its title reads *Punch List*; weather, time,
  participants, the minutes disclaimer and the body are taken out — then the list's name, date and
  sort, then ribbons: number, room, title, notes (without *Discussed with*), trade and tags, CLOSED,
  on the left; photos and a crop of the drawing round the tag (ringed in its trade's colour, sheet
  number in the corner) in rows on the right. A ribbon is kept within one page; pictures beyond a
  page's worth are left off and *+n more not printed* is said. Page numbers where the field report
  puts its own. A gap is left where TIME was on the built-in layout; on AMR's own template not seen.
- **Observations list**: rows show room and tags; a row of tag chips filters (all chosen must be
  present); the Punch list tab lists everything on any punch list plus the earlier punch list.
- **Version number** (Jacob, 17:17: the phone was still on the old viewer — it stopped at 800%):
  each build is stamped with its commit and time (`__CAZEN_BUILD__`, `version.json`), shown at the
  foot of Settings and the project page. A home-screen app brought back to the front keeps running
  the code it had; now, on coming to the front, going online and every 30 minutes, the live
  `version.json` (never cached by the service worker) is read and a bar offers *Reload* when it
  differs. It never reloads by itself. It can only help once a phone is running this build.
- Checks: `checks/punch.test.ts`; `checks/t_punch.py` (desk and phone: list made, three quick adds
  sent with room and list, headings by room and trade, add existing, tick, preview with one photo
  hidden, PDF read back — one page, 2 images, rooms, CLOSED, tags, page number; the four parts, no
  type chips, tags added and saved, Details carrying room and words; version line). `t_buildings`,
  `t_obsdelete` (both sizes), `t_obstabs` rerun. `t_places`, `t_tag`, `t_obshead` still look for the
  type chips and are stale. Test browser and stand-in only; the drawing crop was only seen on the
  stand-in's blank sheet.

---

# Checkpoint — 2026-11-30, 17:40 CST (deleting an observation)

Jacob, 16:52: delete observations, with a warning, from the observation and from the
Observations list — a right-click option on the list, and a button at the bottom right of the
observation window, away from Save / Cancel.

- **Observations list**: right-click a row — or on a phone hold it still for half a second — for
  a menu: the observation's number and name, *Open*, *Take off this list* (where a hand-added one
  can be), *Delete…*. A plain tap still opens it; the lift that ends a hold does not.
- **Observation window**: *Delete*, outlined in red, at the far right of the row Save and Cancel
  are on. Only on an observation that already exists. Also there when it is opened from a
  notebook page or a sheet.
- **The warning** (`src/components/ObsDelete.tsx`): "Delete Gl · 14?", what was seen, where it is
  removed from (the Observations list, its field-notes pages, the punch list, the drawings, any
  agenda, and its photographs — one also on a notebook page stays there), and that it can't be
  undone. *Delete it* / *Keep it*.
- **What deleting does** (`removeObservation`): the row is deleted on the server (the existing
  `member_drop` rule — anyone on the project), then from the device, and every open list drops
  it (`REMOVED_EVENT`; the notebook's pages too). One made with no signal and never sent is only
  on the device: its waiting save is taken out of the queue and nothing is asked of the server.
  One the server has, with no signal, is not deleted, and the warning says it needs a
  connection; nothing waiting for it is dropped. **Photograph files are left in storage** — a
  photo may also be on the page it was taken from.
- `checks/t_obsdelete.py` (desk; `phone` by touch). Test browser only.

---

# Checkpoint — 2026-11-30, 17:10 CST (buildings on observations)

Jacob, 16:30: tags to organise observations by building. His answers to the three questions
asked first: the list of buildings **grows as it is typed** (no setup list for now); sheets do
**not** carry a building yet; the list both **filters and groups** by building.

- **No database change.** An observation's building is its `area` column — the old "Area" field,
  hidden from the form since 11/20. Checked in production first: no observation had an area.
  Older copies of the app keep it unchanged and the field report still prints it beside the
  trade (`asReport`).
- **On the form**, a building chip beside the trade tag (a small building outline, dashed
  "+ Building" when none). Touching it lists the buildings the project's observations already
  name, *No building*, and a box to type a new one. A spelling already in use is joined rather
  than started again ("bldg 10" → "Bldg 10"). Where the form is not given the project's
  observations (a sheet's *Observe*) it reads them itself.
- **A new observation starts in the building last chosen on that project today**, on that
  device — a walk is usually one building at a time. *Keep and add another* keeps it too. That
  default is mine; it is visible on the chip and one touch to change.
- **Observations list**, every tab: a row of chips — *All buildings*, each building, *No
  building* — each with its count in the tab, and **Group by building** (kept per device), which
  puts the list under a heading per building, natural order (Bldg 2 before Bldg 10), *No
  building* last. A row shows its building unless the heading or the filter already says it.
  The bar appears once any observation on the project has a building.
- `src/lib/buildings.ts`, `src/components/BuildingGlyph.tsx`; `checks/buildings.test.ts`,
  `checks/t_buildings.py` (desk and `phone`). Test browser only.
- **Not done:** a building on drawing sheets; the building in the issued punch list PDF's
  layout; renaming a building across every observation at once (each is changed on its own).

---

# Checkpoint — 2026-11-24, 18:15 CST (right-click opens a note's words; no menu)

Jacob, 17:00: right-clicking wasn't working on the page, and a right-click should go straight to
editing rather than open a menu. On the board and on the spread, a right-click (or Ctrl-click),
or by touch a hold let go without moving, now opens the note's or category's words to change —
no menu. A phone that sends its own long-press event (and then cancels the touch, as Android can)
gets the same. A right-click inside the words being changed keeps the browser's menu, for paste.
The failure itself was not reproduced in the test browser; the Android long-press case is the
likeliest cause found. The menu's other choices remain elsewhere: + on a category for a
subcategory, × to remove, drag to the tray to unfile. `checks/t_boardmenu.py`,
`checks/t_spreadmenu.py`.

---

# Checkpoint — 2026-11-24, 18:00 CST (the notes' own menu on the spread)

Jacob, 16:51: right-click a note or category to change it, on the page and on the spread. On the
page the menu was already there (`checks/t_boardmenu.py` still passes, desk and phone). The spread
now has the same: right-click, or by touch hold still and let go — *Edit the words*, *Add a
subcategory* (categories), *Take it out of the category* (filed notes), *Delete* / *Remove*.
`checks/t_spreadmenu.py` (desk and phone).

---

# Checkpoint — 2026-11-24, 17:50 CST (Spread out and Check with AI moved to the Notes heading's menu)

Jacob, 16:46. A click on open space in the notes block no longer opens the spread, and the two
links are gone from the Notes heading. Both are now in the heading's own menu: right-click
"Notes", or hold it (or the Notes tab on a phone) — *Spread out*, *Check with AI*, then
*Hide on this page*. Tests open them that way (`heading_menu` in `checks/common.py`).

---

# Checkpoint — 2026-11-24, 17:40 CST (notes spread over the screen; hidden blocks' room filled)

Two asks: the notes block full screen with things placed anywhere and combined (16:2x), and
filling the space a hidden block leaves (16:39). Test browser only.

**The notes spread** (`src/components/NoteSpread.tsx`). A click on open space in the notes block,
or *Spread out* in its heading, opens the notes over the whole screen, as the sketch opens the pad.
Categories and loose notes can be dragged anywhere on a dotted plane that scrolls; − / + zoom
(a phone starts at 75%); *Tidy up* puts everything back in columns. Combining: a note dropped on
another loose note makes a new category of the two and asks for its name (`combine` in
`src/lib/noteBoard.ts`); on a category it is filed; on a filed note it goes under it, as on the
board; a category dropped on a category becomes a subcategory. A note dragged out of a category
onto open space is loose again where it was dropped; a subcategory dragged out is a category.
The outline is still what is kept and printed. Places are kept with the page in
`site_visits.widgets.spread`, each thing named by its words (`spreadKeys`), so they survive
renumbering; renaming carries the place over. By touch, a note or heading on the spread moves at
once (open space scrolls). `checks/t_spread.py` (desk and phone), `checks/spread.test.ts`.

**Hidden blocks' room filled.** On a page with its own block list, blocks widen into empty cells
beside them, move up into empty rows, then lengthen into empty rows beneath (`fill` in
`src/lib/pageLayout.ts`); e.g. Attendees hidden → the day block runs full width; Sketch hidden →
Notes take its columns. `checks/fill.test.ts`.

---

# Checkpoint — 2026-11-24, 17:05 CST (pages start nearly blank; hide from a heading; Add from the corner)

Two asks, 16:29 and 16:30. Test browser only.

**A page shows only what was chosen for it.** Which blocks a page shows is kept with the page, in
`site_visits.widgets` under `_on` (`{ on: [ids] }`) — no migration. Pages without it (every page
from before) show as they did. Where a block sits is still each person's arrangement for the book
and screen; a block chosen for a page that the arrangement has no place for goes full width at
the foot, and gaps close up (`shownBlocks` in `src/components/PageGrid.tsx`).

**New page asks what to start with.** Corner menu → New page opens a list of the book's blocks plus
Text box, Checklist and Agenda; last time's choice is ticked to begin with (kept on the device,
`cazen.startWith.<book>`); Attendees and Notes the first time.

**Add from the corner menu.** A new *Add* spot lists what is not on the page (hidden built-ins,
and a new Text box, Checklist or Agenda) and puts the chosen one on. Note, Sketch, Photo and
Observation put their block on the page first if it is not there.

**Right-click (or hold) a block's heading** — or its tab on a phone — for *Hide on this page*;
a text box, checklist or agenda also has *Remove from this page*, which asks first when something
is written in it. Hidden blocks' contents stay with the page and still go in its report.

**Arranging** now arranges what is on this page; × takes a block off this page rather than out of
the arrangement, so its place is remembered for pages that show it. Closing saves the page's list.

`checks/t_blankpage.py` (desk and phone).

---

# Checkpoint — 2026-11-24, 16:35 CST (AI review fixes, empty categories, report order, board reordering)

Four asks from Jacob after testing on device. Test browser only throughout.

**The AI review wouldn't accept on the phone; unrelated lines paired as "Reworded".** The review
now opens inside the notebook frame (`InFrame`), as the other notebook overlays do. Every
suggestion starts undecided; the bar reads "N changes · X accepted · Y to decide", each row shows
✓ Accepted / Rejected plainly, and *Apply* stays off until something is accepted. The comparison
(`src/lib/aiRevise.ts`) was rewritten: lines kept exactly are lined up first (ties keep old lines
first); a removed and an added line are shown as one rewording only when their words are at least
half alike, most alike first; otherwise they show as taken out and added. Applying follows a
plan made region by region between kept lines, so a turned-down change leaves the notes as they
were there and a turned-down heading keeps the lines under it. The word-by-word view splits on
punctuation too. Could not reproduce "won't accept" in Chromium; the frame move is the likely
fix. `checks/airevise.test.ts`, `checks/t_aicheck.py`, `checks/t_aicheck_phone.py`.

**Empty categories left out of field reports, with a warning.** `dropEmpty` in
`src/lib/noteBoard.ts` removes categories with no notes under them (at any depth) and returns
their names; the page export and the group report both print without them and show a notice
naming what was left out.

**Group report: a default order, drag to reorder.** The report preview lists its sections (pages)
in contents order; drag or ↑/↓ to change it. The order is kept on the device per group
(`cazen.groupOrder.<id>`).

**Rearranging the notes board.** Dropped near the top or bottom edge of a note, a note goes
before or after it; a category dropped on the top of another category's heading (or the bottom of
the box) goes before or after it. A note dropped on a category heading still files into it.
`placeBeside` in `src/lib/noteBoard.ts`; `checks/t_reorder.py`.

---

# Checkpoint — 2026-11-24, 16:10 CST (after a site meeting: groups, phone tabs, photo zoom, AI check, and more)

Ten asks from Jacob, 15:27–15:54, straight after a site meeting. Test browser only throughout.

**One report from several pages — page groups** (three UCA sites on one trip). A group is the
pages sharing `group_id`, each carrying `group_name`; migration `0054_page_groups` (two columns)
**applied at 16:15 with Jacob's OK in chat**, and checked. A device notices the columns the next
time the app is opened with signal (`canGroupPages`). On the contents page: Ctrl/Cmd-click picks a page,
Shift-click a run; right-click → *Group these N pages*. On a phone: corner menu → *Group pages*,
tap the pages, *Group*. The group is a heading over its pages — its name (double-click to rename),
how many and when, and *Make the field report* (or the meeting notes). Right-click a grouped page:
the group's report, rename, take this page out, ungroup. The report (`src/lib/pageGroups.ts`): each
page a section under its title or place, its own outline set one level in; attendees once each;
the places one to a line; every page's photographs and observations. `checks/groups.test.ts`,
`checks/t_people_groups.py`.

**A phone page is one tool at a time** (scrolling to find a tool is a pain). A strip of the page's
own blocks — in the phone order, only those on the page — and the chosen one filling the screen;
tap the strip or swipe sideways (70 px, twice as far across as down). The corner menu's Note goes
to the notes; a photo taken goes to Photos. Arranging still shows the whole list. Desk and tablet
unchanged. `PhoneTabs` in `PageGrid.tsx`, `checks/t_tabs.py`.

**The phone's hardware photo button** — not done, and cannot be from a web app: Apple's API for
the side buttons (AVCaptureEventInteraction) is for native apps with a camera session running; with
none, the button does what the system does — opens the Camera app. No web equivalent was found
(that is an absence found, not a statement from Apple).

**Zoom on a photograph** (desk). Wheel about the pointer, double-click to 2.5× and back, drag once
zoomed, pinch by touch, − / + / Fit; the picture never leaves its frame; any drawing on it scales
with it. `ZoomPhoto.tsx`, `checks/t_zoomphoto.py`.

**An observation from the page's documentation photos.** *From this page's photos* on a new
observation made on a page: pick several; labels come too (the first names it if it has no name;
all go into its details as "Photos: …"); a photograph drawn on is copied with the drawing laid in;
*Remove from Documentation photos* takes them off the page. Each is the observation's own file — a
copy, or the same file when it is taken off the page and was not drawn on — so tearing out the page
cannot take it. `PagePhotoPicker.tsx`, `checks/t_pagephotos.py` (the copy has the ink: 5,378 dark
pixels where the line runs).

**The notes board**: right-click, or by touch hold and let go without moving, opens a note's or
category's menu — Edit the words, Add a subcategory, Back to the tray (notes only), Delete/Remove
(`checks/t_boardmenu.py`). More room round the boxes for dropping. **Newest first**: the tray and
each category show what was typed or dropped in last at the top; the outline and the report keep
the order typed (`checks/t_neworder.py`).

**Check with AI** (meeting notes run through an AI for organization, grammar and spelling). On the
Notes block: *Copy the notes for AI* (the outline and a short request), paste the reply back (or
read it from the clipboard), *Review the changes*: each difference — reworded, moved in or out,
taken out, added — with the word changes marked, the suggested words editable, Accept / Reject, and
accept or reject all; *Apply* writes the notes and the board follows. The reply is read loosely
(Markdown headings and bullets, any indents, preamble and code fences dropped). No AI is called
from the app. `src/lib/aiRevise.ts`, `AiCheck.tsx`, `checks/airevise.test.ts`, `checks/t_aicheck.py`.

**Phone numbers hyphenated as typed**, everywhere one is entered: the firm's phone in Settings and
in setting up a firm, a notebook's new person, and any form field whose key or label says phone or
contact number. 501-555-0123; 1-501-555-0123; seven digits 555-0123; an extension kept; + numbers
left alone; backspace after a hyphen takes the digit. `src/lib/phone.ts`, `PhoneInput.tsx`,
`checks/phone.test.ts`, `checks/t_phone.py`.

**Attendees' details edited** — right-click (or hold) a name on a page: name, company, phone,
email. Saved on the project's people list, so every page from now on offers them that way (added to
the list if they were only typed onto pages), and on this page's line. Earlier pages keep what
they recorded. `setPerson` in `people.ts`.

---

# Checkpoint — 2026-11-24, 11:40 CST (the upload card at the bottom right)

Jacob, 11:32: the minimised upload covers other parts of the screen; the bottom right instead. The
corner card is now 16 px from the bottom and right edges (inside the safe area). On a phone it runs
across the bottom above the corner menu mark. `t_upload_bg.py` passes; the card sits at 1424, 884 in
a 1440 × 900 window.

---

# Checkpoint — 2026-11-24, 11:45 CST (set introduction folded like a manual section; actions in the right-click menu)

Jacob, 11:11: the set introduction as a collapsible group like the manual's sections, its pages
reorderable since they often have no header or footer; then: put these options in the
right-click menu (with a screenshot of the stacked Leave out / They're drawings / view / join up /
join down links).

- **Set Introduction** is one row — name, ▸ N pages with their upload numbers, the first lines of
  its pages — folded by default. Unfolded, each page is a row (order, picture, upload page, first
  line), chosen and right-clicked like any other. The picture opens the whole introduction as
  one continuous strip at that page, with *Move earlier* / *Move later* for the page in view
  (`PdfPreview` `onPageSeen`). The ↑ ↓ buttons are gone.
- **Right-click menu**:
  - an introduction page: *View*, *Move earlier*, *Move later*, then the usual moves and remove;
  - the introduction's row: *View*, *Show the pages* / *Fold the pages away*;
  - a manual section's row: *View*, *Join up*, *Join down*, *Move to drawings*, *Make part of the
    set introduction*, *Leave out* / *Put back* (`onSectionMenu` on `ChangeManual`).
  The links column on the manual card is gone (still shown where `ChangeManual` is used without
  the menu).

Checks updated (`t_intro`, `t_secview`, `t_split`, `t_changedoc`, `t_resort`, `t_coversheet`) and
passing with `t_secbox`, `t_upload_bg`: introduction page 2 moved earlier by right-click and filed
first; the section menu's Join down makes 09 91 00 pages 3–6. Test browser only.

---

# Checkpoint — 2026-11-24, 11:25 CST (change upload: join up / join down; a section read straight through)

Jacob, 11:00: the manual tools of the project manual upload were missing from the change
upload — join up and down from the list and from the preview; the preview showed sheet fields,
not the manual's; keep each section's pages in its drop-down for moving things, but read the
pages continuously once in the preview.

- **join up / join down** on every section row of the change upload's manual card, and **Join
  up / Join down** in the preview. A join folds the section into the one before it even where
  the footers cut there (`joins` on `ChangeManual`, kept by the upload screen as `specJoins`);
  it also undoes a hand split. Splitting again at that page undoes the join. *Join to the one
  above* is gone (join up does it).
- **A section opens as one continuous strip** — *view* on its row, or the picture of any page in
  its drop-down, which opens it at that page (`PdfPreview` `startPage`; `PdfStrip` now answers a
  go-to as soon as the page is laid out). The strip under the bar has **Section no.**, **Section
  title**, Join up / Join down and Box the number / Box the title; ‹ › step from section to
  section. The drop-down's page rows are as they were, for choosing and moving pages.
- A manual page opened on its own (from the drawings list when re-sorting a saved document)
  shows Section no. and Section title too, never sheet fields.

`checks/t_secview.py`: 08 43 13's second page opens the section scrolled to it (two pages in the
strip, fields 08 43 13 / Storefronts); Join up → 09 91 00 of pages 3–6 in the strip and the card;
split again, then join down in the card → 3–6. `t_split`, `t_secbox` updated for the wording;
`t_changedoc`, `t_resort`, `t_intro`, `t_upload_bg`, `t_coversheet` pass. Test browser only.

---

# Checkpoint — 2026-11-24, 11:10 CST (notebook corner menus drawn outside the page)

**"When I open my Duo screen in tablet mode, the circle menu won't open when I touch it"** (Jacob,
10:49). **Not reproduced.** In the test browser, starting at 402 × 874 and widening to 680 × 874,
820 × 874, 744 × 1133 and 884 × 1100 (also with a menu open through the change), the app's corner
menu, a notebook's contents menu and a notebook page's menu each opened on a tap before and after.
Which menu he meant, and the Duo's unfolded size in CSS pixels, are not known.

What was found that differs between the menus: a notebook's corner menu (contents page and page,
and the Arrange menu) was drawn *inside the page* — a scrolling box that also turns with a 3-D
animation — while the app's own menu is not inside anything that scrolls. A fixed button inside a
scrolling box is a place iOS has been known to stop delivering touches after the screen changes
size; **that is from memory of WebKit behaviour, not looked up, and not seen on the device.** On
that reading, the notebook menus are now drawn in the notebook's full-screen frame (`InFrame` in
`PageGrid.tsx`, a portal to `.nb`): same look, same corner, same stacking under the notebook's
dialogs. Above 899 px wide the app's own corner menu gives way to the sidebar, as before.

Not changed: the pad's menu and the tagging screen's menu are inside their own full-screen layers.

`checks/t_unfold.py` (new): each menu tapped before and after widening, and reports where it is
drawn. `t_contents.py` and `t_arrange.py` rerun clean.

---

# Checkpoint — 2026-11-24, 11:05 CST (a Set Introduction zone, in order)

Jacob, 10:35: a "Set Introduction" zone at the beginning, like the project manual and the
drawings, where its pages can be put in order.

- **The upload's review now has three zones**: *Set Introduction*, then *Project manual pages*,
  then the drawings. The Set Introduction card lists its pages in filing order — order number,
  picture (opens the preview), the page's place in the upload, and its first line of text (the
  firm, a discipline's heading) — with ↑ ↓ to move each. Shown for a change document, or for any
  upload that has such pages; otherwise an empty zone says what goes there.
- **Pages marked Set Introduction are no longer listed among the drawings.** Rows in the zone are
  chosen and right-clicked like the others (Move to drawings, Move to the project manual, Drawing
  cover sheet, Remove from the upload); the chosen-pages bar works across all three.
- **The set introduction's file is put together in that order** (`introOrder`; pages not yet
  placed follow in upload order). Reopening a saved document and only reordering its
  introduction counts as a change and rebuilds the file.

`checks/t_intro.py` (change_doc.pdf): two introduction pages listed apart from the one drawing;
page 2 moved up; the saved cover file is page 2 then page 1. `t_changedoc`, `t_resort`,
`t_coversheet` updated to find those pages in the zone; they and `t_split`, `t_upload_bg`,
`t_secbox` pass. Test browser only.

---

# Checkpoint — 2026-11-24, 10:50 CST (a manual page's section named from its preview; boxes for number and title)

Jacob, 10:27–10:28, with the preview of Addendum 2's Cash Allowances page: change the section
number and title from that screen; a tool to pick the header or footer to read from when a page
needs help.

- **The page preview of a manual page shows its section's fields** — *Section no.* and *Section
  title* in place of the greyed Sheet no. and Title. They are the same values as the section's
  row in the project manual card (the edits are now kept by the upload screen and shared:
  `ChangeManual`'s `edits` / `onEdits`); a change in either shows in the other.
- **A space can now be typed in a section number.** The number was trimmed as it was typed, so
  "01 " became "01" and "01 21 00" could only be pasted. It is trimmed when used, not in the box.
- **Box the number / Box the title** (in the preview): the page opens to draw a box on (the
  manual upload's `RegionPicker`), saying what the box reads on this page and on how many pages.
  *Done* puts it on the page's section. The number box takes the section-shaped number in it
  (`sectionInRegion`); the title box takes its words less SECTION, the number with its page
  ("01 21 00-1") and page counts (`titleInRegion` in `specRead.ts`).
- **Cut every manual page by that box**: after a number box has read something, every manual
  page in this upload can be cut by it instead of by its own header and footer (`cutBox`);
  *Stop cutting by the box* goes back. For this upload only.

`checks/t_secbox.py` (change_doc.pdf): 08 43 13 → typed "08 43 14" and a title, shown in the
card; the title box on the heading reads STOREFRONTS → "Storefronts"; the number box reads
08 43 13 on 1 of 4 pages and puts it back; the cut link appears. `changedoc.test.ts` +3.
Test browser only.

---

# Checkpoint — 2026-11-24, 12:20 CST (Addendum 2: Cash Allowances read; "Set Introduction")

Jacob, with UCA Addendum 2: project manual pages still missed — Cash Allowances did not make it
in; and an MEP cover sheet in the document — a "Set Introduction" part instead of cover, to hold
such sheets from any discipline, ours included.

- **Cash Allowances (pp. 6–9 of the PDF) is text in fonts with no character map**: the text
  layer is there, but 2–7% of its characters are letters, so no footer, header or section number
  could be read. A page whose text is mostly not letters (`unreadableText` in `pageText.ts`:
  100+ characters, under 30% letters) is now read from its picture, as a scan is — in the change
  document upload and in the project manual upload. Drawings are still never OCR'd.
- **"Set Cover" is now "Set Introduction"** everywhere in the upload (Part dropdown, right-click
  *Make part of the set introduction*, chosen-pages bar, row results, notes, corner card). It is
  the same part: the change document's own pages (00 91 xx) and any narrative or cover sheet put
  there. Nothing stored changed.

Result on his file in the test browser (read in 16 s): pages 1–2 Set Introduction, 3–14
drawings, 15–16 Set Introduction (the MEP narrative), 17–26 drawings; Addendum / Addendum 2 /
04/24/2026; manual: 00 01 10 Table of Contents (3–4) and 01 21 00 Cash Allowances (pages 1–4),
both new sections; Save 22 sheets and 2 manual sections. `t_resort`, `t_changedoc`,
`t_coversheet`, `t_split`, `t_upload_bg`, `changedoc.test.ts` rerun clean. Not saved to the real
project from here.

---

# Checkpoint — 2026-11-24, 11:50 CST ("Set Cover")

Jacob, 10:13: call the upload's "Cover" option "Set Cover", so it is not confused with the
drawing cover sheet. In the upload screen: the Part dropdown (*Set Cover*), the right-click menu
(*Make part of the set cover*), the chosen-pages bar (*Set Cover*), a row's result ("set cover"),
the note under the fields ("marked as the set cover"), the corner card and its messages, and the
*Pages* button's tooltip. The drawing cover sheet keeps its own wording (*Drawing cover sheet*).
Nothing stored changed. `t_resort.py` updated for the menu wording.

---

# Checkpoint — 2026-11-24, 11:40 CST (the drawing cover sheet: chosen by right-click, numbered as earlier sets have it)

Jacob, 10:06: the drawing cover sheet has no ordinary title block and keeps being missed — a
*drawing cover sheet* choice in the right-click menu, filled with the number and title from
earlier sets; and *Split to a new section* for project manual pages.

- **Split to a new section** (right-click a manual page, or several): the other session built it
  (99fccbc) and reverted it two minutes later as belonging to this work (2abde7c); it is put back
  as it was (299354a). One page: a new section starts there. Several: they become a section of
  their own. The new section's number is typed in; *Join to the one above* puts it back.
  `checks/t_split.py`: 09 91 00 pages 3–4 → split at 4 → "09 91 00 3" and an unnumbered "4" →
  joined → "3–4".

- **Right-click a page → Drawing cover sheet — G-000** (the number shown is what it will get).
  The page becomes a drawing with the project's cover sheet number and title, as typed by hand
  (they stay if the title blocks are read again).
- **Which number and title**: the project's current sheet numbered COVER, or numbered like a
  cover (G-000, G000, T-0, CS-0, A-000…), or titled with "cover" — its number and title. A project
  with none gets **COVER / Cover Sheet**, which the drawings list files under Cover.
- **Read automatically too**: a page the reader already takes for a cover sheet (no sheet number
  in its title block and a list of other sheets on it) now gets that same number and title rather
  than "COVER".

`checks/t_coversheet.py`: with G-000 COVER SHEET in the project, the menu offers *Drawing cover
sheet — G-000*, and the page becomes G-000 / Cover sheet, "replaces current". Test browser only.

Note for UCA: its Construction Documents cover sheet was filed as the set's cover file, not as a
sheet, so the project has no cover sheet to take the number from; until one is uploaded as a
drawing, the choice gives COVER / Cover Sheet.

---

# Checkpoint — 2026-11-24, 11:20 CST (an upload carries on in the corner while other work is done)

Jacob, 09:56: while sheets upload, collapse the upload screen to the top-right corner with a
progress bar and allow multitasking.

- **Uploads live in the app's frame now** (`src/lib/uploadHost.tsx`, `UploadHost` around the
  shell in `App.tsx`), not on the Drawings page. The Drawings page asks for one
  (`useUploads().open`, with the project, its sheets and discipline order) — from the Upload
  button, a file dropped on the page, `?upload`, or *Pages* on Sets and revisions — and reloads
  when one is saved (the `cazen:uploaded` event). Leaving the Drawings page no longer stops an
  upload. The upload screen's code is still fetched only when one opens.
- **Pressing Save shrinks it to a card in the top-right corner**: *Saving Addendum 1*, a progress
  bar (sheets, then manual sections, then the cover, counted together), what it is doing now, and
  *Show* to open it again. Re-sorting a saved set shows a moving bar (its steps are not counted).
  While a long PDF is being read (OCR) there is *Work on something else* to send that to the
  corner too; when the pages are read the card says *ready to review*.
- **When it is done** the card says what was saved — "ASI 4 saved — 1 sheet, 2 manual sections" —
  for eight seconds, on whatever page is open. If a save stops on an error the card turns red
  with the reason, and *Show* opens the upload at the review with the error.
- **Closing or reloading the tab** while an upload is reading or saving makes the browser ask
  first — that is the one thing that still stops it.
- The upload screen is now always the wide pop-up over the page (the file-choosing step too),
  since it is no longer part of the Drawings page.

`checks/t_upload_bg.py`: save, the corner card at work, Pay applications opened while it saves,
the card still there, then "saved". `t_changedoc.py`, `t_resort.py` now wait for the saved card.
Test browser only; not tried on the phone or with a real 80-sheet set.

---

# Checkpoint — 2026-11-24, 10:55 CST (upload: rows chosen by clicking, a fuller right-click menu, previews under manual sections)

Jacob, 09:39.

- **No more tick boxes in the upload.** A row is chosen by clicking it anywhere outside its
  boxes, menus and buttons (clicking the picture still opens the preview); Shift-click for a run,
  Ctrl-click to add or drop one. The same in a manual section's page list. The include column and
  its header box are gone; the preview's *Include* box is a *Remove from the upload / Put back*
  link.
- **Right-click** acts on the chosen pages, or on the row under the pointer when none are chosen:
  *Move to the project manual*, *Move to drawings*, *Make part of the cover* (each only when it
  would change something), *Remove from the upload*, *Put back in the upload*. The bar that
  appears when pages are chosen has *Remove from the upload* too. A removed page stays listed,
  greyed, and can be put back.
- **Previews under a manual section.** Opening a section's page list shows each page's picture
  (click it for the full preview) beside its place in the upload and its footer page.
- **A sheet with no revision date takes the change document's issue date** when saved (new
  uploads and pages moved into the drawings of a reopened document).

`checks/t_resort.py`, `checks/t_changedoc.py` updated (no tick boxes; choosing by row; menu
wording; remove and put back; previews; a sheet saved with the issue date). Test browser only.

---

# Checkpoint — 2026-11-24, 10:30 CST (no dragging in the upload; choose pages and move them; titles from known numbers; "Revision date")

Jacob, 09:26–09:27.

- **Dragging is gone from the upload screen** — it was keeping him from selecting text in the
  rows. Rows and manual sections no longer drag; the drop areas are plain.
- **Choose pages, then move them.** Click a page number to choose it, Shift-click for a run,
  Ctrl-click for one more — in the drawings list or in a manual section's page list (the choice
  is kept by each page's place in the upload, so it spans both). A bar appears at the top:
  *N pages chosen — make them: Drawings · Project manual · Cover · Clear*. Right-click still
  offers the same three for the chosen pages.
- **Each manual section's pages, folded.** The section's *Upload pages* is now a ▸ toggle,
  closed by default; open, it lists each page (its place in the upload, its footer page, *view*,
  whether it was read from a scan) with *It's a drawing*, and its page numbers can be chosen
  for the bar or right-clicked.
- **A sheet number the project already has brings its title.** Typing a number that is a
  current sheet fills the title from it, until the title is typed over by hand.
- **"Sheet date" is now "Revision date"**, in the upload table and the page preview, and in a
  sheet's history ("· revision date 11/20/2026"). It is also in the sheet's own info: the
  Rename panel on the drawings list has a **Revision date** field for the current revision,
  saved with the rest.

`checks/t_resort.py` (bar, folded page list, no draggable rows, title from A-101 and kept when
typed over; the re-sort as before), `checks/t_revdate.py`. Test browser only.

---

# Checkpoint — 2026-11-24, 10:05 CST (moving pages: right-click and several at once; a saved document's pages opened again)

Jacob, 09:06: allow pages to be moved in the upload screen, and let the upload screen be
reopened for an individual change document. (Built alongside the other session's 08:54 change —
manual pages up top, drawings below, drag between them — and merged onto it.)

**In the upload screen**, in addition to dragging between the manual and the drawings:
- **Right-click a page** → *file as* Drawings / Cover / Project manual. This is the way to make
  a page part of the cover.
- **Choose several**: click a page number; Shift-click for a run, Ctrl-click for one more. A
  right-click or a drag on a chosen page moves all of them.

**A saved document's pages, opened again** — Drawings → Sets and revisions → **Pages** on any set
(admins, as Delete is). `src/lib/resort.ts`:
- `reopenIssuance` puts the document back together as pages, each marked with where it is filed
  now: the cover's pages from the set's cover file, each manual section revision's pages, each
  drawing's sheet revision — in the order a change document is bound, in the same screen, with
  the set's name, category, date and subject (which can be changed there too). Pages already in
  the manual are listed with the drawings, marked Manual, so each can be moved on its own; a card
  at the top says how many of each section's pages stay.
- Drawings already filed show their number and title but are not renamed here (that is the sheet
  list's Rename).
- **Saving touches only what moved**, in this order so the document is never empty part-way: what
  moved **in** is filed first (new sheet revisions under the same set — `saveIssuance(…, into)`;
  new manual pages through the same reader and choices as an upload — `saveManual(…, into)`);
  then what moved **out** is taken away (`takeAwayMoved`): a section revision that lost pages is
  put together again from the pages left (new file, page count, search words), or deleted if
  none are left (with its section, if that was its only revision); the cover is made again from
  the pages now marked cover, or cleared, and the change register entry follows it; last, a
  drawing moved away has its sheet revision deleted with the same function as Delete. A re-sort
  that would leave no drawing and no manual page is refused, because CAzen removes an empty set.

`checks/t_resort.py`: a new upload — right-click a drawing into the manual, Shift-click two
cover pages and make them drawings, drag a manual section down to the drawings; then a saved
Addendum 1 (two-page cover, 09 91 00 of five pages, A-201, A-202) opened again: 09 91 00 page 5
to Drawings as A-203, A-202 to Cover → A-203 filed, 09 91 00 rebuilt with 4 pages, cover rebuilt
with 3 pages and the register entry pointed at it, A-202's revision deleted last. Test browser and
the stand-in only; not run against the real project.

---

# Checkpoint — 2026-11-24, 10:30 CST (the change upload: manual pages up top, drag between, wide)

- **Letter pages are manual pages.** A letter-size page among large sheets is taken as a project
  manual page even when its text doesn't say so (a scan with no readable footer); the notice about
  them says where they went and offers "Make them all manual pages" / "Make them all drawings" as
  well as "Leave them out".
- **Manual pages live with the manual.** They no longer sit in the sheet list with blanked-out
  fields; the project manual card (sections, numbers, how each goes in) is at the top of the
  review, and the drawings below. Its include checkbox is now "Leave out" / "Put back", next to
  "They're drawings".
- **Drag between them.** A drawing row dragged onto the manual card becomes a manual page; a
  manual section dragged onto the drawings becomes drawings; the target lights up. The Part
  select on each row still does the same by hand.
- **Wide pop-up.** Once the pages are read, the upload opens over the page, nearly full width,
  with an × to cancel.
`checks/t_changedoc.py` drags a drawing up, its section down, sends the manual pages back by
their Part, and saves as before.

# Checkpoint — 2026-11-24, 10:05 CST (every application against its PDF, at a glance)

Checked production's UCA CW Loop applications (read-only): the billing on all five is what the
contractor's PDFs say, line by line. What is off is dates and rounding — every period ends
11/23/2026 and CO 1 is approved 11/23/2026, so CO 1 lands on Applications 1–4; and retainage is
rounded per line, where Kinco rounds it per application. Locally, with the PDFs' dates and
retainage per application, Applications 3, 4 and 5 agree with their PDFs to the cent.

- **Summary: "Against the contractor's PDFs".** One row per application: period, what the
  contractor asked, what CAzen works out, what was certified, and the verdict — ✓ Agrees, ✗ and
  the causes in a word or two (Change orders · Retainage rounding …), or "No PDF read". Amounts that
  differ are in red; a certified amount the figures no longer work out to is red with both on
  hover. A row opens its application.
- **On each application:** one line above the G702 — "✓ Agrees with the contractor's PDF — $X due
  on both", or "✗ Differs from the contractor's PDF — Change orders · Retainage rounding", which
  scrolls to the explanation.
- A dollar or two on the amount due alone now counts as retainage rounding (an earlier
  application's, carried through line 7). `checkAgainstPdf` in PayApps.tsx is shared by both.

# Checkpoint — 2026-11-24, 09:40 CST (download a change document whole)

Each change document in the register that has a PDF or arrived with sheets has a Download link: one
PDF of the cover sheet, then the project manual sections it replaced (in section order), then the
drawing sheets it revised (in sheet order), named "2401 - Project - 2026-11-12 - ASI-003 Subject.pdf".
Parts that can't be read are left out and named. New `assembleChangeDocument` (pdf/bundle.ts) and
`listIssuanceSections` (sheets.ts). Browser check `checks/t_changedl.py` reads the downloaded file's
pages back in order.

# Checkpoint — 2026-11-24, 09:20 CST (pay app differences explained by cause; the PDF's dates)

Jacob: the pay app screens still didn't make clear what was in error or why. Reproduced against
production's UCA CW Loop data (read-only; not committed): every application's period was the day
it was entered (11/23/2026) and CO 1's lines were dated approved 11/23/2026, so CAzen counted CO 1
on Applications 1–4, whose PDFs show no change orders — nine red figures on App 3 from one cause.
Separately, Kinco rounds retainage application by application, a dollar off rounding the total.

- **The PDF's dates.** "Period To" and "Application Date" are read off the PDF (`isoOf`,
  `TableRead.periodTo/appliedOn`); when figures are put in, the application takes them, and the
  review says so. Production's existing dates are unchanged (that needs Jacob's say-so).
- **Comparison card by cause** (`whyTheyDiffer` in `payCompare.ts`): change orders (with the
  approval dates and period end that put them on this application), scheduled values, "from
  previous", this period/stored, retainage (with the rounding that would make it agree and a
  button to set it), anything else, then the cover-sheet totals that follow. On a line, only the
  column the others follow from is listed; the rest are counted. The separate change order
  warning at the top is gone (its content is the change order group).
- **Review window.** The red rows' reasons are counted together above the list ("12 lines:
  'from previous' is not what CAzen's earlier applications billed", naming the PDF's application
  number when it differs); a selected row shows the PDF's figures labelled by column instead of an
  unlabelled run of numbers; the scheduled-value decision is two buttons, not radio buttons.
- Checks updated for the review window's current class names and per-line choice.

# Checkpoint — 2026-11-24, 08:40 CST (retainage per application; addenda in the register)

- **Retainage kept application by application.** Kinco rounds each application's retainage on
  what it billed when it bills it, and column I is those amounts added up — a dollar or so from
  rounding the line's total (UCA CW Loop line 2 through App 3: $4,102 printed; $4,101 rounded).
  Column I's rounding menu has "Round each application's retainage, then add them up" (`'period'`
  in `RoundWay`); line 7 of later applications is worked the same way. Tests in
  `checks/rounding.test.ts`.
- **Addenda in Change Documents.** A new form kind, `addendum`: listed first in the register's
  "Write a new" and "Show" menus, numbered "Addendum 1, 2 …", with its own default template
  (subject, bid date, the standard acknowledgement sentence, changes, sheets / sections attached)
  and fields, kept in a new "14 Addenda" folder. An addendum uploaded with its drawings now gets
  a register entry like an ASI or PR does. Migration 0051 (widens the allowed kinds on
  `issued_forms` and `doc_templates`; no rows changed) is applied to production. Browser check
  `checks/t_addendum.py`.

# Checkpoint — 2026-11-23, 17:50 CST (reading a pay application: the PDF beside it, one decision for changed scheduled values)

**UCA CW Loop, Pay App 6** (Jacob, 17:23, with the PDF and a screenshot: hard to make sense of;
the screen should fit, say less, give clear options for lining things up, and show the PDF beside
it). His PDF is a 4-page scan, 83 lines; the record has the same 83. What made it read badly:

- **14 lines' scheduled values had changed** — Testing & Inspection 5,000 → 0, Tie-in Contingency
  11,234 → 0, Mechanical 3,665,398 → 3,747,426, Kinco Contingency 197,085 → 143,672.57, CO 1
  Contingency 45,081 → 70,081 and so on: **net $0**, money moved between lines. Each was a red
  row saying "the scheduled value on the PDF is …", as if misread. They now come out of the rows
  (`ReadRow.pdfScheduled`) into **one decision** at the top: how many lines, the net (or that it
  changes the contract sum), *show them* (record → PDF, each opens its page), and two choices —
  **Use the PDF's scheduled values** (written to the schedule of values; CAzen keeps one scheduled
  value per line, so earlier applications show the new values too, which the option says) or
  **Keep CAzen's**. Nothing is chosen for you: *Put these in* waits until one is. A line whose
  value differs and is kept carries a small *SV* tag.
- **The record's two headings (13 Balance of Work, 50 CO 1) were offered as lines to add.**
  Headings on record are now recognised by number or name and not offered.
- **"The PDF's total for scheduled value is 9,682,671; its lines add up to 9,683,471"** was false:
  the 800 was one scanned figure before its row's arithmetic settled it. Column totals are now
  checked again with the settled rows; with them every column agrees.

**The screen** (`PayRead.tsx`): nearly the whole window, **the contractor's PDF on the left**
(the continuous page strip, zoom with Ctrl + wheel or pinch) and the figures on the right.
Clicking a line, or into its figures, brings its page up and highlights the row. The list is
four columns — item, description, this period, stored; *from previous* and each row's raw PDF
text are gone from view (the raw text shows on the row in hand). Lines on the PDF and not in
CAzen get one **Add as** choice each — a line, a change order line, a heading, or not added — and
an *All of them as* row, replacing the three tick-box columns. A change order line's approval
date is left blank, with this period offered. Below 900 px the PDF sits above the list.

Checked in the test browser with his PDF against UCA's 83 lines as on record (with the earlier
applications' billing as one certified application): read in about 20 s; 81 of 81 lines found;
every column adds up; nothing in red; one decision, 14 lines, net $0; *Use the PDF's* writes the
14 values. Not saved to the real project from here.

---

# Checkpoint — 2026-11-23, 17:25 CST (the notes board on a phone: hold to pick up, rows not boxes)

**By touch a note or category is picked up by holding it still** (Jacob, 17:14: scrolling over the
board kept selecting and dragging things). A finger that moves more than 8 px within 0.38 s is a
scroll and lets go; held still that long, the note lifts where the finger is (with a short buzz on
phones that allow it) and then drags as before. A mouse or pen still picks up by dragging. On touch
screens cards and category headings let the page scroll (`touch-action: pan-y`) and raise no
text-selection or link menu. **The 0.38 s and 8 px are my figures.**

**On a phone the categories are rows, not bubbles and boxes** (17:15). Under 620 px the bubble
strip is gone; each category is a heading row with its notes as rows under it (subcategories set
in), divided by hairlines; **+** (subcategory), **×** (remove) and **+ Category** are kept. A note is
filed by holding it and dropping it on a category's heading or rows, which highlight. With no
bubbles pinned at the top, a held note within 70 px of the top or bottom of the page scrolls it. The
desk keeps its grid of boxes.

`checks/t_board.py`: by touch, a quick swipe over a card scrolls the page 132 px and saves nothing;
held, two notes filed under Structure and Envelope from their rows; a category added and removed by
touch; desk unchanged. The edge scrolling was not driven. Test browser only.

---

# Checkpoint — 2026-11-23, 17:25 CST (change order dates on one heading row; change order pills on Contracts)

**No date is assumed for a change order** (Jacob, 17:02, 17:05: don't have the change order
selection assume a date; no approval note on each pay application line — keep it in the change
order's heading). Asked which: one heading row on the G703 per change order.

- **G703: a change order's lines sit together under a heading row** at the place of its first
  line — its number and subject (or "Change order lines, not tied to an entry in the change
  register"), its total, and **Approved [date]**, typed there once and written to every line of
  the change order (the change order summary still reads it from the lines). Lines whose dates
  differ say so, and a date typed there sets them all. The per-line "approved …" note
  (`ApprovedOn`) is gone; `CoApproved` replaces it.
- **The right-click menu writes no date of its own.** Adding lines to a register change order
  gives them that change order's date as set on its heading (none if it has none) — not the
  register's issue date, which it used before. "Mark as change order lines" leaves the date blank
  — it used to write this application's period. Reading the contractor's PDF no longer fills the
  date with the period either; the period is offered beside the box as a pick.
- The menu now stays inside the window (it ran off the bottom when opened low on the sheet).
- `checks/t_cohead.py` (heading row, total, date set on both lines, no per-line notes);
  `t_heading.py` updated.

**Contracts: a pill per change order** (17:04). Under *What the contract is worth*, the table of
change order lines is replaced by one pill per change order — number, subject, amount, approval
date, how many lines and proposal requests — that opens to its lines on the schedule of values
and its proposal requests. A PR opens from the pill (when it has a file), comes off with ×, and
another is linked with *Link a proposal request…* (one marked "now in CO-00x" moves). Change
order lines with no register entry make one pill per approval date, with no PR linking. Register
change orders with no lines yet get a pill too, with the register's amount. The date is shown on
the pill and set on the G703's heading row. `checks/t_copills.py`.

Test browser only, against the stand-in.

---

# Checkpoint — 2026-11-23, 18:20 CST (selecting lines like a file list)

The Select lines mode, its checkboxes and its button bar are gone. Lines on the G703 are selected
as in a file list: Ctrl- or ⌘-click adds or removes a line, Shift-click takes in everything from
the last line clicked, a plain click (or Esc) clears. Selected lines are highlighted; a line under
the sheet says how many and offers Clear. Right-clicking a selected line opens the menu for all of
them (add to a change order, mark as change order lines, headings, line items). The approval date
comes from the register change order, the group added to, or the application's period.

# Checkpoint — 2026-11-23, 18:10 CST (adding missed lines to a change order; change order warnings)

- **Selecting without a mode.** Shift-, ctrl- or ⌘-clicking a line on the G703 starts a selection
  (the Select lines bar appears); right-clicking a selected line acts on all of them.
- **"Add to change order".** The right-click menu lists every change order in the change register
  ("Add these 3 lines to CO-001 — Sitework changes", with its approval date, amount and how many
  lines it has already); every group of change order lines marked here without a register entry,
  by approval date; and "Mark as change order lines, approved <this application's period>". Adding
  to a register change order ties the lines to it (`change_order_id`) and takes its date, which also
  stops the register offering it as a new line. Headings, line items and "not a change order" are
  in the same menu.
- **Warnings.** The comparison card says when the contractor's cover sheet has change orders on
  line 2 and no line here is marked as a change order line, or the marked lines total something
  else. The sheet says when lines are named like change order lines ("CO 1 …") but aren't marked,
  with a button to select them. And when a register change order's lines don't add up to its
  amount in the register.
Browser checks `checks/t_heading.py`, `checks/t_beside.py`.

# Checkpoint — 2026-11-23, 17:55 CST (side by side: both scroll)

With the contractor's PDF docked beside an application, the application could not be scrolled: the
rule that stops the page moving under a full-screen viewer applied to the docked one too. It now
applies only to a viewer over the whole screen, and scrolling inside the docked PDF stays inside it.
`checks/t_beside.py` now scrolls the page with the PDF open.

# Checkpoint — 2026-11-23, 17:50 CST (change orders off the PDF; selecting several lines)

- **The cover sheet's change orders.** The G702 reader now also reads the change order summary
  (additions and deductions approved in previous months and this month), and the comparison card
  sets it, and line 2, against CAzen's. Line 2 was already read.
- **Change order lines from the sheet.** A row with no figures named "CO 1" (or "Change Order 2")
  heads the lines under it, until the next row with no figures; a line named "CO 1 …" says so
  itself. Those lines come into the review window with the new CO box ticked and a "CO 1" tag
  (a check-all box heads the column). They are added as change order lines, approved on the date
  shown — the application's period when the PDF's summary has change orders approved this month,
  otherwise blank for you to fill in (blank counts as approved before the applications).
- **Selecting lines on the sheet.** "Select lines" above the G703: click item numbers to select,
  shift-click for everything between, or All. Then mark them as change order lines (with an
  approval date, defaulting to the application's period), not change orders, headings, or line
  items.

On Jacob's June application against the 13 lines on record: the 33 lines under "CO 1" (51–83) are
picked out, total $1,682,671 — the cover sheet's line 2 and "approved this month" — and line 2,
line 3 and the change order summary agree with the PDF. Browser checks `checks/t_heading.py`,
`checks/t_paynew.py`. Migration 0049_pay_cell_rounding renumbered 0050 (another session's 0049
landed first; both are applied).

# Checkpoint — 2026-11-23, 17:30 CST (rounding a single cell its own way)

On a draft application, right-clicking a cell in G, %, H or I opens "this cell only": as the column,
exact, nearest, up, down. A cell set apart from its column is burnt orange, with what it is set to,
what the column does and the exact figure on hover. Kept per application and line (migration 0050,
additive: `pay_apps.rounding jsonb`, applied to production); totals and the G702 follow, and a later
application's line 7 reads the earlier one with its own cells. Tests in `checks/rounding.test.ts`;
browser check `checks/t_round.py`.
---

# Checkpoint — 2026-11-23, 17:20 CST (Addendum 1 read properly: scanned spec pages, an addendum bound as 00 91 11)

**UCA District Loop & Chiller Plant, Addendum 1** (Jacob, 16:49: the spec sections were read
badly; is a project manual template needed, or can headers, footers and END OF SECTION be read?).
No template was needed. His 49-page PDF had three faults the reader didn't handle:

- **24 of its 27 manual pages are scans** (23 09 23 and 23 64 16, printed and scanned). With no
  text, they had no number and were taken for drawings. Letter- and legal-size pages with no
  text are now read from their picture with the same in-browser Tesseract the schedule reader
  uses (`src/lib/pdf/scanText.ts`, 160 dpi, the reader's own page layout, one run of text per
  line so "236416 - 6" and "SECTION 230923" stay in one piece). Done in the change-document
  upload (`splitDrawingSet` with `scans`) and, at Jacob's 16:52 ask, **in the project manual
  upload too** (`readManual` with `scans`), and when reading a current section to splice into.
  Drawings are never OCR'd. The progress line says which page is a scan. About a minute for
  this file's 24 scans in the test browser. `PageText.scanned` marks such a page.
- **The addendum is itself section 00 91 11**, numbered in its running footer, and its third page
  names no kind of document. A page whose running footer or header carries a 00 91 number is now
  the cover. Any other section number at the edge still makes a page manual, even when its
  footer also says "Addendum 1".
- **Its footers have three columns** — project name (two lines), number and page, section name.
  A band of the page is now read line by line (`bandText`); the title is taken from the right of
  the page number when there is text there, else from the left. Before, the project name was
  taken for the title.

Also: zero-width spaces are stripped from PDF text (the cover's "DATE: 04/21/2026" had them);
END OF SECTION counts anywhere on the page when it starts its own line (on 23 64 16's last page it
is a third of the way down); a page number read from a scan that breaks a clean run between its
neighbours (10, *14*, 12) is put right (`mendScannedPlaces`), and the upload's Footer pages
column uses the mended number.

Result on his file, in the built app against the stand-in (with 23 64 16 already in the manual):
pages 1–3 cover, 4–30 manual, 31–49 drawings; Addendum / "Addendum 1" / 04/21/2026; 32 31 13
pages 1–3 and 23 09 23 pages 1–6 new sections; 23 64 16 pages 1–18 replaces the whole
section; no trouble flagged on any. The scanned pages alone through the manual upload: two
sections, 6 and 18 pages. `checks/changedoc.test.ts` +7 cases from this file (it is a client
document and is not in the repository). Not saved to the real project from here.

---

# Checkpoint — 2026-11-23, 16:25 CST (a change document as one PDF: cover, manual pages, drawings)

**Uploading a change document sorts its pages** (Jacob, 16:11: ASIs, addenda and the like arrive
as one PDF holding a cover, project manual sections and drawing sheets; read the spec pages'
headers and footers for numbering and replacement, and the document's details from the cover).
On Drawings → *Upload a set, revised sheets or a change document*:

- **Each page is given a part** — *Drawing*, *Cover* or *Manual* — in a column that replaces the
  Cover tick box (`classifyPages` in `src/lib/pdf/changeDoc.ts`). A page a title block template
  read, or anything larger than 14½ in on its long side, is a drawing. A letter/legal page that
  names itself in its upper part as an ASI, addendum, PR, CCD, change order or bulletin is the
  cover, and an unclaimed small page following a cover is the cover running on. A small page with
  a section number in its running footer or header — or a section heading that is the only
  section number on it — is manual; an unclaimed page between manual pages, or one carrying END OF
  SECTION, is manual too. Any page can be moved by hand, and keeps what it was given.
- **The cover fills the set** (`readCover`): kind, number, date and subject, read by their
  labels ("ASI No.: 004", "ADDENDUM NO. 2", "Proposal Request Number:", "Date:", "Subject:" /
  "RE:"). The number is written the way the project writes its sets (`setNameFor` in
  `sheets.ts`: ASI 4 on a job with "ASI-003" is "ASI-004"). A new **Subject** field takes the
  subject; it goes on the issuance's title and on the change register entry (`title`, and
  `asi.title` / `pr.title` / `ccd.title` / `co.title` in its values). What was read is said in a
  line under the fields; anything typed over is left alone if the cover is read again.
- **The manual pages are cut into sections and set against the project's manual**
  (`src/components/ChangeManual.tsx`), with the same reader as the manual upload — which is now
  split out as `src/lib/pdf/specRead.ts` (no pdf.js, so it can be tested in Node);
  `splitManual.ts` re-exports it and nothing that used it changed. Per section: a section the
  manual hasn't got is **added**; one it has is either **replaced whole** or takes the pages
  **into its pages, by number** — page 3 replaces page 3, and a lettered page (3A) goes in after
  the page it follows (`splicePages`). The second is suggested when the footers show part of a
  section: a lettered page, a first page after 1, or "of N" with fewer here and no END OF
  SECTION. For it, the current section's file is opened and its own footers read; if any page
  on either side has no readable page number, nothing is guessed and the save waits on *Replace
  the whole section* or leaving it out. The result column says what will happen ("replaces page
  3; adds page 3A · 5 → 6 pages"). Number and title can be corrected; the box drawn on the manual
  upload is used if it reads more pages than the footers do.
- **One issuance carries it all.** Sheets, manual sections, cover and register entry are filed
  under the same issuance (`saveManual` takes an existing issuance id). A change document with
  only manual pages saves without any sheets.

`checks/changedoc.test.ts` (23 cases: kinds, roles, cover fields, dates, page places, actions,
splices). `checks/t_changedoc.py` on `change_doc.pdf` (made by `make_change_doc.py`: AIA-style
ASI cover and a second page, 09 91 00 pages 3 and 3A, new section 08 43 13 pages 1–2, D-size
A-201) against a stand-in 09 91 00 of five pages: parts cover, cover, manual ×4, drawing; ASI /
ASI-004 / 11/20/2026 / subject read; 09 91 00 saved as six pages in the order 1, 2, 3 (new),
3A, 4, 5; 08 43 13 added; one issuance; register entry with the subject; cover filed.
`t_repeats.py` rerun clean. **Test browser and made-up PDFs only** — not a real ASI or addendum
from AMR or a consultant, whose covers and footers may print their labels differently.

---

# Checkpoint — 2026-11-23, 17:15 CST (UCA CW Loop App 5: a "CO 1" row, a wrapped name)

Jacob's June application (Kinco, scanned, 83 lines over three continuation sheets) against the 13
lines on record:
- **Line 50, "CO 1", was missing.** A row with no figures at all was only offered when the contract
  had no schedule of values. It is now always offered, and starts ticked as a heading when the
  contract already has lines (or when it reads "CO 1" / "Change Order 2"); untick it if it is a line
  not yet billed.
- **Line 79's wrapped "Bond" went onto line 80.** Which way names wrap was decided by comparing with
  the schedule of values on record, and with nothing to compare (all new lines) it defaulted to
  joining the line below. Now the words break the tie, counted over the whole sheet: a name ending
  "&", "and", "of", "-" and so on, or a wrapped line starting in lower case, runs on downward; the
  reverse runs upward. Line 45 ("North & South Plant Payment &" / "Performance Bond") settles it for
  this sheet, so 79 reads "CO1 Payment & Performance Bond" and 80 "CO 1 General Liability".
  Wrapped bits with fewer than three letters ("Co") are ignored.
- **"59, Misc Flashings & Sealants"**: an item number read into the name is taken off once the
  item numbers are settled; a leading ":" speck likewise.
Test added to `checks/payread.test.ts`. Jacob's January application still reads as before.

# Checkpoint — 2026-11-23, 17:00 CST (making a line a heading)

A heading can look like any other line, so it can now be marked as one in three places:
- **Pasting a schedule of values** (contract setup): a Heading box on each row of the preview; the
  line and heading counts and the total follow. A value on a row ticked as a heading is shown as
  left out.
- **Adding lines from a PDF** (the review window): "a heading" under each line to be added. It is
  added as a heading with no value, its figures are not billed, and if the PDF had figures on it
  the window says they are left out.
- **On the sheet** (G703): right-click a line's description for "Make this a heading", or a heading
  for "Make this a line item". The menu says what changes first — a billed line's billing leaves
  the totals while it is a heading, and its scheduled value leaves the contract sum; turning it back
  brings both back, since nothing is deleted.
Headings now show their item number on the sheet. Browser checks `checks/t_heading.py`,
`checks/t_paynew.py`.

# Checkpoint — 2026-11-23, 16:45 CST (check-all for lines to add)

The Add column in the pay-read review window has a box in its heading that ticks or unticks every
line the PDF has that isn't in the schedule of values; it shows a dash when only some are ticked.

# Checkpoint — 2026-11-23, 16:40 CST (the contractor's PDF side by side with the figures)

When figures are put in from a PDF, the PDF itself is now kept with the project's files (11 Pay
Applications / Application N) and its place recorded in `pdf_read.path`. The "Against the
contractor's PDF" card on the application has a "Show the PDF side by side" button: the PDF opens
docked to the right (zoom, scroll through every page), and the application's page narrows to sit
beside it, the G703 scrolling sideways if it has to. "Close the PDF" puts the page back. An
application read before PDFs were kept offers "Add the PDF to see it side by side" instead, which
opens it straight away and keeps it for next time. On a narrow screen the PDF takes the whole
screen. `PdfPreview` has a `docked` mode. Browser check `checks/t_beside.py`.

# Checkpoint — 2026-11-23, 16:20 CST (CAzen's arithmetic set against the contractor's PDF)

Jacob asked to be sure the app does its own pay-app arithmetic rather than adding up what the PDF
says, and to have it point out where the PDF disagrees. It does its own: only columns E and F are
taken from the PDF; D, G, %, H, I and the whole G702 are worked out from the schedule of values and
earlier applications.

New: when figures are put in from a PDF, everything the PDF said is kept on the application
(migration 0048, additive: `pay_apps.pdf_read jsonb`, applied to production) — every column of each
line it read (C–H settled by the row's own arithmetic, I and % as printed), the grand total row,
and now the G702 page's nine numbered lines, read by their labels (`g702From` in `payTable.ts`).
An "Against the contractor's PDF" card on the application lists every figure CAzen works out
differently (PDF, CAzen, difference), G702 lines first; the cells on the G703 are marked red with
both figures on hover. It is worked out again on every change, so a correction or a rounding choice
that brings them together clears it. When one column differs by under a dollar on several lines it
says the contractor may be rounding that column. "Forget the PDF" stops comparing. New
`lib/payCompare.ts`; tests added to `checks/rounding.test.ts`.

On Jacob's UCA CW Loop Application 1, against an empty contract: all nine G702 lines read; ten
figures differ (retainage on five lines, its total, and G702 lines 5, 6, 8, 9, each by $1.55 or
less) — Kinco rounds retainage per line. Rounding column I to the nearest dollar clears all ten.

# Checkpoint — 2026-11-23, 16:00 CST (rounded columns on the G703; uncertify)

**Rounding.** Right-clicking a heading of column G (completed and stored), %, H (balance) or I
(retainage) on an application opens a menu: exact, round to the nearest whole dollar (or percent),
round up, round down. The choice is kept on the contract (migration 0047, additive:
`pay_contracts.rounding jsonb`, applied to production) and applies to every application on it.
Rounding is line by line, as contractors do it, and the totals and the G702 follow: on Kinco's
UCA CW Loop Application 1, retainage at 5% rounded to the nearest dollar comes to $11,209 as
printed, where the arithmetic gives $11,207.45. Line 7 on later applications is worked out with
the same rounding. Rounded figures that differ from the exact ones are blue, with the exact figure
on hover; a rounded column's heading is blue with ≈, ↑ or ↓. `roundAs` and the rounding in
`figure()` are in `lib/payapps.ts`; tests in `checks/rounding.test.ts`, browser check
`checks/t_round.py`.

**Uncertify.** A certified application has an Uncertify link. It asks first, says what it was
certified at and that later applications work their line 7 and "from previous" out from it, then
sets it back to draft (certified amount cleared) so it can be corrected and certified again.

The G703's this-period and stored boxes are wider, to fit "$100,000.00".

# Checkpoint — 2026-11-23, 15:45 CST (dollar figures typed the same way everywhere)

Every box that takes a dollar figure now puts in the dollar sign and commas while typing
("$1,234,567.8") and fills the cents out to two places when it is left ("$1,234,567.80"); a
leading minus or bracket is a deduction ("-$2,500.00"). The caret stays after the digit it was
after. The pages still receive the bare number, so nothing about saving changed. Covered: this
period and stored on the G703, the pay-read review window, a new schedule-of-values line, the
original contract sum in contract setup, cost in the change register, a PR's price, and the dollar
fields on CCDs and change orders (`money: true` in `fields.ts`; those are kept as printed text,
"$12,400.00"). Percent, day and storage-size boxes are unchanged. New `components/MoneyInput.tsx`,
`lib/moneyTyping.ts`, unit tests in `checks/moneyinput.test.ts`, browser check `checks/t_money.py`.

# Checkpoint — 2026-11-23, 15:35 CST (the continuation sheet's read strip opens a drop zone)

Clicking "Read this period from the contractor's PDF" on an application now opens a full drop
zone (drop the PDF, or click to choose it) with a Close link, the same as New application and the
schedule reader. The strip still takes a dropped PDF directly. On a contract with no schedule of
values, the strip reads "Read the schedule of values and this period from the contractor's PDF",
and the zone says the PDF's lines will be offered as the schedule of values.

# Checkpoint — 2026-11-23, 15:25 CST (a pay app read onto a contract with no schedule of values)

Jacob's UCA CW Loop Application 1 (Kinco, scanned) "couldn't be read". The scan read fine — all 13
lines, every column agreeing with the printed grand totals — but the UCA contract in the app had no
schedule of values yet, so there was nothing to match the rows to and the reader gave up.

Now lines on the PDF that are not on record are listed in the review window with an Add box. With
no schedule of values at all, every line (a $0 line included) is ticked, and keeping adds them as
the schedule of values (item, description, scheduled value) and puts this period's figures in.
On a contract that has lines, the extras (a new change order line, say) are listed unticked. A line
added with a "from previous" figure is flagged, since it starts with nothing billed before. A row
of column letters (A B …) is no longer taken as part of the first line's name.
`addSovLine` now returns the new line's id.

Checked in a test browser with Jacob's PDF against an empty contract (13 lines added, $224,149
this period across five lines, as printed) and with made-up data in `checks/t_paynew.py`. Nothing
was written to production.

# Checkpoint — 2026-11-23, 15:10 CST (New application starts from the contractor's PDF)

"New application" now opens a panel with a drop zone, like the schedule reader's: drop the
contractor's PDF on it (or click to choose it), and the application is opened and this period is
read from the PDF straight away, into the same review dialog as before. "Start it without a PDF"
makes a blank one as the button used to. The in-application "Read this period" strip still
takes drops too. Checked in a test browser (`checks/t_paynew.py`) with a real drag-and-drop event.

# Checkpoint — 2026-11-23, 14:52 CST (outlined schedules, folding levels, handwriting, benchmarks)

Prompted by a scanned Kinco schedule for a UCA project: six levels of outline, IDs that skip, a
Gantt chart beside the table and pen notes from a meeting. Migration 0046 (additive: `level` and
`ref` on `schedule_activities`) is applied to production. Nothing else was written there.

- **Reading the scan.** Rows are found by text line, each anchored by the number in the ID
  column; a misread ID is repaired from its neighbours (an "8" between 17 and 19 is 18) and marked
  as a guess. Junk tokens at the start of a name are dropped, and a name cut off in the table is
  finished from the chart label only when the missing words are real words.
- **Outline.** Each row's indent is measured in text heights; the step between levels is the
  widest step every indent sits on. A row can't sit two levels below the one above it. A row with
  deeper rows under it becomes a summary row and keeps its printed dates. The Kinco scan reads as
  33 activities and 18 summary rows in 6 levels.
- **Handwriting.** Coloured ink, highlighter and table rules are removed from the page before it
  is read. Words much taller than the printed text, or read with very low confidence, are left out.
- **Folding.** The Gantt has Levels buttons (1 to the deepest, and All) and a fold arrow on each
  summary row; folds are remembered per project on the device. The Line column shows the
  contractor's own ID.
- **Keeping an issue.** Rows are matched to existing ones by printed ID first, then by name; the
  schedule takes the issue's order.
- **Benchmarks on the Overview.** A "Schedule benchmarks" card lists dates the architect is part of:
  everything under a heading named Milestones (or Benchmarks, Key dates), plus activities named for
  punch lists, substantial or final completion, dry-in, commissioning, inspections, occupancy,
  closeout, walkthroughs, mock-ups, test and balance. Deliveries and procurement stay out. Punch
  lists and inspections are dated by their start; the rest by their finish. It shows the last one
  passed and the next eight.

Checked with unit tests (outline levels, benchmark picking) and in a test browser with the Kinco
scan locally (the PDF is not committed) and made-up rows in `checks/t_overview.py`.

# Checkpoint — 2026-11-23, 14:40 CST (title case in the navigation)

**Menu labels and page headings capitalise their important words** (Jacob, 14:30). Sidebar:
Project Manual, Change Documents, Pay Applications, Construction Schedule; the notebooks Field Notes
and Meeting Notes (book covers and the open book's heading); the phone menu likewise (Pay Apps).
Every page heading goes through `titleCase` (`src/lib/titleCase.ts`) in `PageTitle`: Applications
for Payment, Review and Return, Form Templates, New Proposal Request. Short joining words (and, for,
of, the, to…) stay small unless they lead; capitals already there are kept, so the "New …" headings
no longer lower-case their form name first — "New RFI Response", where it read "New rfi response".
Buttons, section headings inside pages and body text are unchanged. Test browser only.

---

# Checkpoint — 2026-11-23, 14:35 CST (a section number that comes in twice)

**Repeated sections are shown side by side above the upload list** (Jacob, 14:21, choosing this
from four offered: redundant sections came in far apart on the upload screen; Join up / Join down
stay as they are). When more than one included section in a project manual upload carries the same
number, a panel above the review list shows each such number with every copy next to the others —
first-page picture (opens the section), pages, title, what the footers say — and:

- **Keep this one** on a copy leaves the other copies out (unticked in the list, not removed;
  ticking one back brings the panel back).
- **Combine them** makes one section of all the copies' pages, in the order of the PDF, in the
  place of the copy that comes first in the list, and reads the footers again. Two identical
  copies combined say so ("pages 1, 2 twice").
- **Renumber** goes to that copy's number in the list below and selects it. (Typing in the panel
  itself was tried first: the first keystroke ends the repeat and the panel vanished mid-word.)

The list itself is unchanged and stays in the order of the PDF; a repeated row now reads "more than
once — see above". The Pages column lists separate runs ("3–4, 8–9") where a section's pages are
not continuous; it used to print first to last ("3–9"). The saved manual is still listed by section
number, as before. `check` in `splitManual.ts` is exported for the combine.

`checks/t_repeats.py` on `checks/repeat_spec.pdf` (made by `make_repeat_spec.py`: six sections,
09 91 00 bound in twice, pages 3–4 and 8–9): panel with both copies, Save disabled; keep the
second → panel gone, first skipped, Save 5; tick it back → panel back; combine → one row
"3–4, 8–9 (4)"; renumber the second to 09 91 23 → panel gone, Save 6. Test browser only, on a
made-up manual.

---

# Checkpoint — 2026-11-23, 16:15 CST (observation numbers, trades, several places, the agenda)

**Migrations applied, with Jacob's OK in chat (15:2x):** `0044_notebook_layouts`, `0045_observation_page`,
and a new one, applied as `0046_observation_ref_and_places` and filed as
`0049_observation_ref_and_places.sql` (another 0046, the schedule outline, landed on main the same
afternoon). Checked after each. 0044 and 0045 had been refused
from this session earlier today without that OK. The guards written for them stay in place.

**Observation numbers: "Gl · 14"** (Jacob: the type-letter codes were not intuitive; chose the
hybrid). A project number, once, never reissued — `observations.ref`, filled by `number_observation`
when an observation reaches the server, under a per-project lock; the existing two were given 1 and 2
in the order made ("Dry wall needs repair" W-1 → 1, "Test" N-1 → 2). The old per-type `number` is
still filled, so an older copy of the app keeps working. The label is the trade's two letters and
the number (`nameOf`, `codeOf` in `tags.ts`); the letters follow the trade if it is corrected; no
trade, just the number; not yet numbered (no signal), **New**. Found on the way: the old label
was built from the observation's *current* type, so changing a type changed its code and could
give two the same — gone with this.

**Trades: 17 → 41** (Jacob: cover most potential trades). Added: Demolition / Abatement, Earthwork,
Site utilities, Paving / Striping, Fencing, Landscaping / Irrigation, Misc. metals, Casework /
Millwork, Waterproofing / Air barrier, Insulation, Siding / Metal panels, Sealants, Firestopping,
Overhead / Coiling doors, Storefront / Curtain wall, Tile, Wall coverings / Acoustic, Specialties,
Equipment, Furnishings, Elevators, Controls / BAS, Low voltage / Data / AV, Fire alarm / Security —
each with a unique two-letter code, a shape by family, a colour, a CSI position and three or four
preset issues. **The CSI numbers are from memory of MasterFormat, not looked up.** The colours and
preset issues are mine.

**One observation, several places** (Jacob: add to documents from the observation, and choose
from the pool of existing ones when adding to field notes etc.). `also_on` (further field-notes
pages) and `on_punch` (on the punch list by hand, whatever its type) are columns on the observation,
so a change goes through the same offline path as any edit.
- On the observation form, an **On** row: the page it was made on; further pages, each with ×;
  *+ Punch list* (or "Punch list · by type", which only changing the type removes); and
  *+ Field-notes page…*.
- On a notebook page's Observations block, **Add existing**: a picker over the project's
  observations (open first, newest first, searchable by number, words, trade, area; closed ones on
  request). An added one is marked "added" and has × to take it off; one made on the page stays.
- Observations → **Punch list**: *Add existing*, and *Take off* on hand-added items. **Field Notes**
  tab: *Add existing to this page*, and *Take off*.
- A page's list, its field report's "Observations recorded" and photographs, and the contents
  page's counts are now **the observations on that page** (made there or added) rather than the
  observations of its day. A general observation made the same day is no longer in that day's
  report unless it is added to the page. That follows from the ask; Jacob did not say it outright.

**The Agenda block** (Jacob: a meeting agenda, as a widget on the notebook page, with a PDF on the
letterhead; picking up previous meeting notes and observations to check they are resolved).
*Arrange → Agenda*, in either book (`src/components/AgendaBlock.tsx`, `src/lib/agenda.ts`):
- *Pick up from* an earlier page, any book, newest first; it opens on the last page of the same
  book. Picking up carries that page's **notes** as old business ("Heading — line"; the board's
  Unsorted lines without the heading) and whatever **its own agenda left unresolved**; and the open
  observations on that page and on its agenda. Picking up again adds nothing twice.
- Old business and new business are tick-to-resolve lines (Enter for the next, × to take off).
  Observations to review: ticking one **closes the observation itself**, everywhere it is listed;
  *+ Add existing* from the pool.
- **Export PDF**: the meeting notes' header (project, owner, meeting, date, time, location, the
  page's attendees as *Invited*) and the agenda as a numbered outline, on the firm's letterhead
  (`AGENDA` in `templates/defaults.ts`, drawn by the forms' renderer). It is downloaded, not issued:
  no number and no entry in the issued register, and its layout is not editable in Settings — an
  issued kind would have needed the database's list of form kinds changed.
- A meeting book now loads the project's observations (it did not need them before).
- In the meeting notes or field report made from the page, an agenda's business is listed after
  the notes with "— resolved" / "— open"; its observations are in the report's own list.
- Duplicating a page carries the agenda with every tick taken off.

Checks: `checks/agenda.test.ts`; `checks/t_places.py` (names; new trades offered; From the form:
added to a page; punch Add existing → on, Take off → off; an agenda picked up from a meeting page
with an earlier agenda — three old items, the observation added to that page; ticking it sends
status closed; a new-business line; the PDF downloaded and read back); `t_arrange`, `t_obstabs`,
`t_noscroll`, and the layout and page tests rerun clean. Test browser only; the letterhead in the
stand-in is the placeholder, not AMR's.

---

# Checkpoint — 2026-11-23, 14:05 CST (Observations tabs: All / General / Field Notes / Punch list)

Jacob, 13:26, confused by *One visit* vs *Punch list* and the issue information; 13:32: "maybe
All / General / Field Notes / Punch List". His answers: **General** is an observation made in the
Observations book; **Field Notes** picks one page.

- **All** — every observation. **General** — made in the Observations book, or on a drawing; not
  on a field-notes page. **Field Notes** — a list of the field-notes pages (newest first, "Fri,
  Nov 20 · title"), the chosen page's observations, and *Open the page*, which opens the book at
  that page (`#/field-notes/reports?page=<id>`). **Punch list** — unchanged: open items whose
  *type* is a punch type, from anywhere; its note now names those types (in the database,
  *Working punch* and *Closeout punch*).
- **One visit is gone**, and with it the Observations page's *Write the field report* for a day:
  the report is made from the page (*Make the field report*), which is where *Open the page* goes.
- **An observation made on a notebook page now records the page** — `observations.visit_id`,
  migration **`0045_observation_page`** (one nullable column, cleared if the page is torn out).
  One rule decides which page an observation is on, used by the tab, by the notebook page's own
  list and by *Tear out* (`pageOf`, `src/lib/obsPages.ts`): the recorded page if there is one;
  otherwise, for an observation made before the link existed (before 14:00 CST today,
  `LINKED_SINCE`), the page being written at the time, as before; otherwise General.
- **0045 is written and NOT applied** — refused from this session, as 0044 was (neither is in the
  database: checked). Until it is, `visit_id` is neither asked for nor sent (`canLinkPages`), and
  every observation is placed by time — so *General* holds only what was made before the first
  page, and what is made in the Observations book while a page is the latest counts as that
  page's. An observation made on a page in the meantime is never given its page afterwards.
- **Not changed, and part of what was confusing**: an observation has a *type* (the row of chips:
  Non-conforming, Needs clarification, Progress, Working punch, Closeout punch) — the only thing
  that puts it on the punch list — and, separately, a *trade tag* with that trade's preset
  "issues", which set the drawing mark and fill in the name but are not stored as anything. Left
  for Jacob to decide.

Checks: `checks/obspages.test.ts`; `checks/t_obstabs.py` (and `t_obstabs.py premig`): the four
tabs over four observations — one linked to a page, one old one placed by time, one made in the
book since, one closed punch — the page list and each page's observations, *Open the page* landing
on that page with the same observation, an observation made on the page sent with its page and
one made in the book without. Test browser only.

---

# Checkpoint — 2026-11-23, 13:30 CST (a fresh invitation link opens under the person)

**New link opens under that person's row** (Jacob, 13:24: it was odd for the link and email to
appear at the top of the dialog when remaking a link for an existing account). In Settings →
People and access, *New link* beside someone who has not signed in now opens the email to paste
in a row directly under that person — "A fresh link for …", the email, Copy, and Close — and the
invite box at the top stays as it was. Pressing it again reads *Another new link*. Inviting from
the box still shows the email in the box. Only one link is open at a time.

The email preview is now one piece (`InviteMail`) used in both places, keyed by the link so every
new link starts uncopied. **Copy the email** now reads *Copied for name@…* once it has copied, and a
copy the browser refuses is said right under the buttons (it was a notice lower on the page that
the next New link cleared).

Looked into first (Jacob, 13:20: the second person's email came out with the first person's
details): the server's records show every link made in that session was for the second person
(one invite, then four fresh links, 1:15:20–1:15:50), and nothing for the first after 11:55. So
what was pasted most likely came from the clipboard, left there by the first person's email, with
the second copy not taking. **Not confirmed** — nothing records what was on the screen or the
clipboard.

`checks/t_relink.py`: invite from the box (copied email names only that person); New link for
one person, then another — one row open, under the right person, the box empty, each copy naming
only that person and carrying that person's link; Close. Test browser only. `t_access.py` stops at
its first line (it screenshots a sidebar the home page no longer has, since 11/20).

---

# Checkpoint — 2026-11-23, 13:25 CST (no scroll bars inside blocks)

**Blocks grow with what is in them instead of scrolling** (Jacob, 13:19: the layout tools work,
but some blocks have scroll bars). Found with a full page — 9 attendees, 14 photos, 9 previous
observations, 5 categories of notes — at 1500 × 950, 1366 × 768, 1024 × 768 and 820 × 1180:
attendees, photographs and observations scrolled inside their blocks, the head did on the two
shorter screens, and the notes board ran out past the bottom of its block over what was below.

- A grid row is now *at least* a twelfth of the screen and taller when a block in it needs it
  (`minmax(row, auto)`); the chain from cell to contents keeps its contents' height, and the
  attendee list, gallery and observation list run on rather than scroll. The page scrolls.
- A block's set size is therefore its least size. Blocks beside a grown one grow with the row
  (the sketch stretches with long notes, for instance).
- A text box grows with what is typed in it.
- The phone was not affected (its blocks already took their contents' height).
- `checks/t_noscroll.py` lists every element in the grid with a scroll bar: four before at each
  size, none after. `t_arrange.py` rerun clean.

**Reaching blocks below the fold while arranging**, which taller pages now make common. By touch,
the arrange overlay took every touch, so the page could not be scrolled down to a lower block. On
a touch screen a block is now picked up by its name pill or its corner, and a swipe on the rest of
it scrolls the page (`touch-action: pan-y` on coarse pointers). And a block dragged to within 56 px
of the top or bottom of the page scrolls the page under it. `checks/t_arrange_reach.py`: held at
the bottom edge the page scrolls about 450 px at desk and tablet size and the block lands lower
down. **That check drives a mouse**: the swipe-to-scroll and the pill-only pickup by a real finger
were not driven.

---

# Checkpoint — 2026-11-23 (notebook pages arranged by their writer)

**A notebook page's blocks can be moved, sized, hidden and added to** (Jacob, 12:02: let users
change the layout, add / remove and move widgets, drag to place and resize). His answers to the
questions asked first: each person's own layout; per book; per kind of screen — desktop, tablet
and phone apart, with what is shown chosen separately for each; snap to a grid; and two new
kinds of block, **checklist** and **text box**.

- **Arrange** in a page's corner menu (after Observation). While arranging, the corner menu stays
  open with Close (keeps it), Text box, Checklist, Show (hidden blocks, to put back), Reset (the
  page as it was drawn) and Discard (back to before arranging began). Block contents cannot be
  touched while arranging. Escape no longer turns back to the contents while arranging.
- **Desktop and tablet**: a grid, 12 columns at a desk and 8 on a tablet, 12 rows filling the
  screen (a taller arrangement scrolls). A block is dragged anywhere on it and sized by its
  bottom-right corner, in whole cells, with a least size per kind. Blocks never overlap: one
  dropped on another trades places with it when that one fits the spot left; otherwise it is
  pushed down, and everything then slides up to close gaps (`settle` in `src/lib/pageLayout.ts`).
- **Phone**: one column; ↑ ↓ to reorder, × to hide. **No dragging on the phone** — a choice
  made here, not asked for.
- **Which screen**: under 760 px wide is a phone (where the page has always gone to one
  column); under 1200 px, or touch with no mouse, a tablet; otherwise a desk. Those two numbers
  are mine. Turning or unfolding a phone mid-arrange leaves arranging without saving.
- The head (day, weather, location, title, *Make the report*, *Tear out*) can be moved and sized
  but not hidden. The defaults reproduce the fixed layout; at a desk the three columns are now
  equal thirds (they were 35 / 29 / 36) and the head row is three rows of the grid, not its own
  height.
- **Kept**: on the device at once (`localStorage`, per person, book and screen) and in
  `notebook_layouts` (one row per person, book, screen; only the person can read theirs). The
  newer of the two wins. With no signal it is sent the next time the page is opened with one.
- **Text box**: the page's ruling, typed on. **Checklist**: a tick and a line; Enter makes the
  next item, Backspace in an empty one removes it; the heading counts "1 of 2". Both are
  renamed from their heading pill while arranging; several of each may be added. What is in them
  belongs to the page (`site_visits.widgets`, keyed by block id, with the heading), saved 0.6 s
  after typing stops and when the page is left; a tick is saved at once.
- A page holding writing in a text box or checklist that is not in the reader's layout (someone
  else's) still shows it, at the foot; taking an added block off one's own layout stops that for
  oneself (`gone`).
- **In the report**: after the typed notes, each text box or checklist with anything in it is a
  numbered heading with its lines; checklist items end "— done" or "— open". Observations follow,
  renumbered. Whether that wording is wanted was not asked.
- **Duplicate** carries text boxes and checklists, with every tick taken off.
- The photo inputs moved out of the photographs' block, so the corner menu's Photo works with it
  hidden; Note is greyed when the notes block is hidden.

**Migration `0044_notebook_layouts` is written and NOT applied** — the database tool refused it
from this session. Until it is applied: layouts are kept on each device only, and *Text box* and
*Checklist* are greyed (`canHoldWidgets`, probed like the location column). Everything else works.
`checks/t_arrange_premig.py` drives that state.

Checks: `checks/layout.test.ts` (grid: defaults, swap, push, least size, cleaning stored layouts,
report lines); `checks/t_arrange.py` at 1500 × 950, 1024 × 768 touch, and 402 px phone — drag,
resize, hide, Show, add and rename, kept on the server, writing in both blocks reaches the page,
reload brings it all back, the report carries it. **Test browser only; not on the iPhone, an iPad
or the PC.**

---

# Checkpoint — 2026-11-20, 17:45 CST (pad tools, observation pills)

**The pad and the photograph sketch** (Jacob, 17:14: leaders off the sides of text boxes, an
arrow tool, light blue and orange; 17:15: a contrast option for photo overlays). Commit `707148a`.

- **Arrow** (tool bar, after the highlighter): a straight ink mark from where the pen lands to
  where it lifts, head at the lift (`style.arrow`, two points). Shorter than 6 px on the glass is
  a tap and is not kept. Width from the usual three. `src/lib/arrows.ts` draws shaft and head, on
  the canvas and in stills.
- **Leaders on text boxes**: a box's leaders are the points they run to (`style.leaders`), in
  page units, so moving the box keeps them pointing at the same thing. Drawn as a drafter does:
  out of the side facing the point, level with the first line of text, a short shoulder, an
  arrowhead (`leaderFrom`). Added from the typing bar (**Leader**, last key) or, with one text
  box selected, the selection bar; the app says "Touch where the leader points". With the box
  selected each leader has a dot: drag to move it, double-click to remove it; **No leaders**
  removes them all. Leaders are drawn on the ink canvas, under the words.
- **Contrast** (More, per pad): every stroke, arrow, leader and word drawn with a white edge.
  Migration **`0043_pad_contrast`** (`note_pads.contrast boolean default false`, additive)
  **applied** before the code shipped. The photograph overlay in a notebook's gallery and the
  pad stills draw it too.
- **Colours**: six — ink, navy, light blue `#4aa3df`, red, orange `#e67e22`, green. Highlighter
  colours unchanged.
- Phone tool bar: eleven keys now, 27 px each below 480 px wide; measured inside the bar at
  402 px.
- `checks/t_padtools.py` (desk; `PHONE=1` for the bar): arrow saved with two points and
  `arrow: true`; six colours; Leader key while typing, the prompt, the leader saved and its dot;
  contrast sent to the pad. **Not checked over a real photograph, or with a pencil on the
  iPhone.** `t_select.py` and `t_padmenu.py` remain stale (old grips).

**Observations as pills** (Jacob, 16:45: pill-shaped, a little shadow in the colour of the
observation type or trade). Commit `29c968c`. On a notebook page — this page's observations and
the previous ones — each is a white pill, its photograph a round thumbnail (or a dot of the colour
when it has none), with a shadow and a faint border in its trade's colour, as its tag wears it on
a drawing. With no trade: amber for a punch item, moss otherwise — **the types have no colour of
their own**, so that choice is mine (`glowOf`). The Observations list's rows are the same idea as
rounded cards. Screenshots at 402 and 1300 px.

---

# Checkpoint — 2026-11-20, 17:30 CST (field report)

**"SEE ATTACHMENT FOR PHOTOGRAPHS" at the foot of a field report** (Jacob, 17:17) whenever the
photographs go behind it as a table. Commit `3418b3b`. A `doc.closing` value added to the flowing
body *after* the outline is pruned — pruning takes a lone top-level line for an empty heading and
dropped it the first time. Prints bold, as the outline's top level does. In the issued PDF and the
printed-page preview. Checked with `t_photos.py` and the PDF's text.

**AMR's field report template redrawn from Jacob's 11/16 Westrock report** (17:20: "using the
template tools to recreate the field report header … including the red title and gray line").
The firm's saved template (`doc_templates`, kind `field_report`) had **no title at all**. It now
has: logo top left, red title 14 pt, a light grey bar 3.6 pt, project and owner 12 pt bold, the red
bar and firm address/contact at the right, bold DATE/TIME/LOCATION/WEATHER labels (separate text
elements — a field's own label prints grey and plain), participants in three columns, the
disclaimer in grey italics between two rules, the notes at 11 pt from x 72, "Page X of Y" centred.
Header elements repeat on every page. **It no longer draws the shared letterhead**
(`useLetterhead: false`) so that its corner sits where the firm's report puts it; the letterhead's
rule under the header and its licence line are therefore not on field reports. Positions were
measured from the PDF (100 dpi render, ×0.72). The previous row is kept in
`_backup_doc_templates_20261120` (RLS on, no policies). Checked by issuing a report in the test app
with this layout — no logo there (the stand-in has none). Not checked against the live app.

Template tools gained, for it (commit `7a66b8d`): colour **Light grey** (`light`, 0.8 grey) and
**Italic** on text elements. A notebook page's location now breaks into lines only at commas not
followed by a state abbreviation ("Job Site, Roland, AR" → two lines, not three).

---

# Checkpoint — 2026-11-20, 17:20 CST (trade board)

**Pay lines and schedule activities filed under CSI divisions, on a board** (Jacob, 16:36: how
to check pay applications against a schedule whose categories are not the same; 16:42: make the
setup almost fun — CSI trade boxes, line items as objects dropped into them, the app's own first
placement, unplaced items "out in space", zoom and pan like the pad, finger, mouse and keyboard,
3-D and shadows; 17:04: implement it). Commit `b7e987f`. `src/components/TradeBoard.tsx`,
`src/lib/tradeBoard.ts`, `src/lib/divisions.ts`, `src/pages/Trades.tsx` at `/trades`;
*Sort into trades* on Pay applications (Against the schedule) and on the Schedule page.

- **Migration `0042_trade_divisions` applied** (additive): `sov_lines.divisions` and
  `schedule_activities.divisions`, `text[]` of two-digit divisions. Null = never filed (the board
  shows the guess); `{}` = put outside every division on purpose. A list because a schedule
  activity such as "Rough-In Plbg, Elec, HVAC" is three trades' work. (First applied as a single
  text column and replaced within minutes, before anything was written to it.)
- **The first guess** (`guessDivisions`): ordered word rules, specific phrases before loose words
  ("Traffic Control" before "Controls", "Metal Framing & Drywall" before "Metal"). An activity's
  name is guessed a part at a time, split at commas, slashes and "and"; Plbg/Elec/Mech spelled out;
  an activity with no trade word takes its heading's. Tried on Westrock's 80 pay lines and 57
  activities and UCA's 83 lines: the misses seen were fixed; "Waterproofing (sealant at Concrete
  Paving)" goes to 32 and "Equipment & Haisting" (the scan's spelling) to 11 — left as guesses to
  correct. `checks/divisions.test.ts` (33 cases, made-up wording).
- **The board**: the usual building divisions (01–14, 21–28, 31–33) always shown, others when
  used; trays in four columns, lifted cards with layered shadows; pay lines are warm cards with
  item number and value, activities cool cards with dates. Guessed placements are dashed until
  *Keep* in the corner menu (bottom left, Close first, as elsewhere) or until moved. Loose tiles
  drift slightly (off under reduced motion). Drag a tile to a tray to file it, to the loose area to
  unfile it; Ctrl, Alt or *Copy* in the menu files it in a second tray as well. Wheel zooms about
  the pointer, drag the table to move it, two fingers pinch; a finger lifts a tile by resting on it
  a quarter second (moving straight away moves the table); + − 0 and arrows. *Both / Pay lines /
  Schedule* filters what is shown. On a phone it opens readable at the loose tiles; Fit shows all.
- **Each tray reads**: *Dates* — what the activities' dates say should be done today, weighted by
  length; *Reported* — the contractor's percent, weighted the same way; *Billed* — completed and
  stored to date on the latest application against the lines' value (a line in two trays split
  evenly). **These weightings are mine**: length-weighting counts a long cheap activity heavily.
- `checks/t_trades.py` (desk, and `phone`): guesses placed, a loose line dragged into 32 and saved,
  Keep saves the rest, wheel and pinch zoom. Test browser only; **not seen on the iPhone or with a
  real finger**. Nothing has been filed on the real projects.

---

# Checkpoint — 2026-11-20, 17:10 CST (pay applications)

**This period read from the contractor's PDF, printed or scanned, with no template** (Jacob,
16:35, with Carson's Westrock App 8 and Kinco's UCA CW Loop App 8: use line numbers to account
for everything; templates only if needed, fully automatic preferred). Commit `654d6f2`.
`src/lib/payTable.ts` (dependency-free), `matchTable` in `src/lib/payRead.ts`,
`src/lib/pdf/payText.ts`, `checks/paytable.test.ts`.

- **Columns** are found by where right-aligned figures stack up on the page; the percent column
  is the one ending in %. Which column is C, D, E, F, G, H is the choice under which the most
  rows come out G = D + E + F and H = C − G. A contractor's own form without a stored column is
  allowed for.
- **Line numbers**: the item number at the left of each row of figures, even split in two by a
  scan ("7 1"). A number that breaks the run between two good ones is put right from them
  ("83" between 32 and 34 is 33); one the run says should be there and is not is named in the
  dialog. Rows are matched to the schedule of values by item number, and by name and scheduled
  value where a line has none (change orders).
- **Grand total**: each column's lines added up against the printed total. Agreement is shown
  as one line, "Every column adds up to the grand total printed on the PDF." Where a column
  disagrees and another disagrees by the opposite amount, the row that accounts for it is named.
- **Within a row**, a misread figure breaks the row's arithmetic; the fewest figures that make it
  hold are worked out from the rest, using what the app knows of the line (scheduled value,
  previous) and the percent column to choose. A mended this-period or stored figure is red unless
  its column's grand total agrees; anything else mended is a grey note.
- **Also said**: rows on the PDF that are not in the schedule of values (a new change order), a
  PDF whose "Application No." is not this application's, scheduled values and "from previous"
  that differ from the record.
- **Scans**: the file's own words are used when they pass those checks (Westrock's scanner text
  does). Otherwise each page is drawn at 300 dpi, **the table's ruled lines are taken out of the
  picture**, and the page is read by Tesseract here; reading stops after the page with the grand
  total. Rule removal is what made it work: without it Westrock's scan read 0.00 as "ooo]" and
  lost decimal points.
- Falls back to the old line-at-a-time reader when no table is found.

**pdf.js was not drawing scanners' black-and-white layer anywhere in the app.** pdf.js 6 decodes
CCITT and JBIG2 (and JPEG 2000) images with WebAssembly fetched from `wasmUrl`, which was never
given; the images were dropped with a console warning. Kinco's pages drew as ruled lines with
almost no figures. `getDocument` in `src/lib/pdf/pdfjs.ts` now always passes it, and the build
copies `jbig2.wasm`, `openjpeg.wasm`, `qcms_bg.wasm` to `pdfjs/` (precached, about 450 KB).
**This affects every PDF view** — scanned drawings and specs compressed this way will now show
their text. Not checked on a scanned drawing set.

**Checked** in the test browser against the stand-in, with the two real PDFs (kept out of the
repository): Westrock — 80 of 80 lines, every this-period and stored figure equal to App 8 as
entered in CAzen, every column agreeing with the grand total, nothing red, 0.9 s. UCA — 83 of 83
from the scan, 21 s, against a reading verified line by line against the page pictures; it
reports that Kinco's total counts line 33's $163,476 as this period while the row shows it as
stored. Also read with the table rules left in (the degraded case): every wrong figure came out
red or not found — none wrong and plain. **Not tried** on an exported (non-scanned) contractor PDF
or on a phone. `t_sched.py` fails at its last step (waiting for a notice) with or without this
change.

---

# Checkpoint — 2026-11-20, 17:05 CST

**The phone menu stays in its corner while a page scrolls** (Jacob, 16:5x: the circle moved up the screen as he scrolled, in the observation window and everywhere on the phone). The mark was placed by its top — `100dvh` less its own height — so the bar could grow upward, with a 0.26 s transition on `top`. While the browser's toolbars slide away during a scroll the browser's 100dvh changes, and the mark followed it. It is now held by its bottom edge (`bottom: var(--corner-y)`, `top: auto`), grows upward by its height alone, and `top` is no longer transitioned. In the test browser: 22 px from the bottom before and after a 600 px scroll; the open bar and the More bar both end at the same bottom edge. **The moving itself could not be reproduced here** (no iOS toolbars in a headless browser); this is the cause as read from the stylesheet. The pad's mark still uses the 100dvh rule — the pad does not scroll.

He wrote "bottom right"; the mark stays at the **bottom left**, as asked at 14:35 ("consistently on the bottom left").

**The observation form's head** (same message). Under the name, the **trade as a tag** (its mark and name, outlined in its colour; dashed "+ Trade tag" when none) — touching it opens the trade chooser that was a chip in the type row. Beside *Discussed with*, the **status**. On a phone the date takes its own line so *Discussed with* and the status share the next. **Area and Wanted by are gone** with the *Where, who and when* section; an observation that already has either keeps it unchanged. `checks/t_obshead.py`; `t_generic`, `t_multitag` rerun. `t_obs` and `t_tag` are stale (old tab row, old *Tag it here*).

# Checkpoint — 2026-11-20, 16:48 CST

Jacob, 16:47: on the phone the resolution "is great now" and the tag type is working — the 16:37 change, seen on his device.

**A trade's own line is its plain tag** (same message: no more "Just Masonry"; select the category label at the top instead). On the tagging screen's *Tag type* list, touching a trade opens it to its tags; touching that open trade's line again chooses the trade with no particular issue and closes the list. The *Just <trade>* line is gone. The list opens on the trade already in force, so its plain tag is one touch. The observation form's own tag chooser works the same way: a trade chip opens its issues, and touched again it is the choice. `checks/t_generic.py` (phone size); `t_spotmenu`, `t_multitag` rerun. Test browser only.

# Checkpoint — 2026-11-20, 16:37 CST

**The tagging screen close in: a tag that reads as its mark, and a sheet that stays sharp.**

From Jacob's iPad screenshot of the tagging screen on A102, zoomed far in: the drawing was badly blurred and the placed Masonry tag was a small brown blot, which is what had been reading as "an orange dot".

- **Cause, as far as it can be told from here.** The page was zoomed by CSS-scaling a layer marked `will-change: transform`. A layer like that is kept at its unscaled size and stretched, so both the sheet picture and the tag sitting inside it (counter-scaled by `1/k`) were being magnified from a small bitmap. This is reasoning from how such layers behave, not something measured on the iPad.
- **The page is now laid out at its zoomed size** (`left`/`top`/`width` rather than `transform: scale`), with no `will-change`. The tag sits on it unscaled.
- **A detail layer.** The whole-sheet picture tops out at 5,200 px across; at full zoom on an iPad the page is many times that. About a fifth of a second after the sheet stops moving, the part in view is drawn again straight from the PDF at the size it is being looked at (`.spot-detail` canvas, clipped to the page), and hidden again the moment the sheet moves. The PDF is opened once per sheet and released on leaving it.
- **The tag is 48 px on the tagging screen** (was 30) and marks on the sheets in the drawings viewer are about 27 px (were about 20), letters always shown. A tag with no type chosen is still the plain dot.
- Check added: `checks/t_spotsharp.py` (edge contrast in view at 14x: 493 with the picture alone, 1,279 once redrawn; tag 48 px with its letters; detail layer hides while dragging and returns). `t_spotmenu`, `t_multitag`, `t_placemark` rerun clean.

Verified in the test browser only (Chrome, 1180 x 820 at 2x). Not verified on the iPad or phone: whether iOS keeps the laid-out page sharp while pinching, how quickly the redraw lands on a real 30 x 42 sheet, and memory with a heavy sheet.

# Checkpoint — 2026-11-20, 16:25 CST

**"Still only an orange dot instead of the tag type"** (Jacob, 16:22: the dot is fine for a
generic tag; a chosen tag type is what should be placed, show on the sheets in the drawing
view — perhaps switchable like a layer, markups too — and in a punch list).

**Not reproduced on the tagging screen.** His exact sequence was run on a phone and at a desk
— notebook page → Observation → Drawing → corner menu → Tag type → Masonry → Mortar joints →
touch the sheet: the pin is the Masonry mark, the form's tile is, the saved observation has
its trade, and the sheet shows "Ma". The database has no observation made today and no firm
tags, so there is nothing saved to look at. What follows closes the one place a chosen kind
really was ignored, and adds what he asked for; **if the dot is still there, which screen it
is on is the missing fact** (or a copy of the app from before 15:58).

- **Placing from an open sheet** (Drawings → a sheet → *Observe* → touch). The tag being
  placed was a fixed "+" marker whatever was chosen on the form beside it. It is now the mark
  of the kind chosen on the form, changing as the kind is chosen, and a plain dot until one
  is (`onMark` from `ObservationForm` to `ObservationPins`).
- **Layers on a sheet.** The viewer's ⋯ menu has *Show: Observations, Markups*. Either can be
  switched off to see the drawing bare; remembered per device. Starting *Observe* or *Mark
  up* shows that layer again while it is in use.
- **In lists.** A row in the Observations list — and so in its Punch list view — carries the
  observation's mark before its number.
- **Not done:** the mark in the *issued* punch list PDF and in a field report's observation
  list; those print the trade as words.

`checks/t_placemark.py`.

---

# Checkpoint — 2026-11-20, 16:08 CST

**The kinds of tag are a list down the left of the tagging screen, in CSI order** (Jacob,
16:07). *Tag type* in the corner menu now opens a panel at the left edge, from under the top
bar to just above the menu, 280 px wide, scrolling inside itself: one trade to a line — its
mark, its name, its division number — and the trade chosen opens to its tags and *Just
<trade>* beneath it.

- **The order** is CSI MasterFormat by division, then by section within a division: 01
  General, 03 Concrete, 04 Masonry, 05 Steel, 06 Carpentry, 07 Roofing, 08 Doors / Hardware,
  08 Glazing, 09 Drywall, 09 Ceilings, 09 Flooring, 09 Paint, 21 Fire protection, 22
  Plumbing, 23 Mechanical, 26 Electrical, 31 Sitework. A firm's own trades have no division
  and follow in name order. **The numbers are from memory of MasterFormat, not looked up**
  (`CSI` in `src/lib/tags.ts`).
- The same order now applies wherever trades are listed — the observation form's tag chips
  and Settings → Observation tags — because it is applied where the list is made (`byTrade`).

Jacob, 16:07, "just to be clear — I want the tag to take the shape of the tag type menu": it
does, as of 15:58 — the pin on the tagging screen, the tag on the sheet (letters showing) and
the tile on the form are all the mark shown beside the tag in that menu (`markOf` /
`markOfTag`, the same function for all four). Checked again here: a Glazing tag reads "Gl" in
the list, on the form's tile and on the sheet.

---

# Checkpoint — 2026-11-20, 16:02 CST

**A placed tag stays on the screen to be adjusted** (Jacob, 15:58: do not exit at once; he may
need to drag it; save and close from the circle menu). This replaces 15:38's touch-and-return.
On the tagging screen a touch puts the tag down and the screen stays. **The tag is dragged by
itself** to where it belongs (the sheet does not move under it); a touch elsewhere moves it
there; dragging and pinching anywhere else still move the sheet. **Close in the corner menu
keeps the tag** where it now is and returns to the observation; with no tag placed, Close just
leaves. There is no way on this screen to leave *without* keeping a tag once one is down — it
is taken off on the form (the × on its tile). `checks/t_spotmenu.py`, `checks/t_multitag.py`.

**Every corner menu is 22 px in from the corner** (15:59: the circle has shifted further into
the corner; it must stay out of the bezel). The app's menu was 10 px from the edges and the
notebook, pad and tagging menus 12 px, each plus whatever inset the device reports — and a
device may report none for a rounded corner. They are now all `--corner` (22 px) plus the
inset, at the left and the bottom; what opens above a mark (the pad's colour and More panels,
the tag chooser) moves with it, and the open bars are that much narrower. Measured at 402 px:
all four marks at 22, 22; each open bar ends 22 px from the right edge with its last item
inside it. **What moved it on his devices is not known** — nothing today reduced these
offsets, and no device was seen; if 22 is not enough it is one number.

---

# Checkpoint — 2026-11-20, 15:58 CST

**Each photograph has its own sketch overlay** (Jacob, 15:52: *Draw on it* should not go to
the page's sketch pad; each photo gets an overlay layer, with the exact same tools — tied
together, so a change to one is a change to both). This replaces 15:30's route through the
page's pad.

- *Draw on it* in a page's photo viewer opens a pad that belongs to that photograph alone:
  the photograph fills the window and cannot be moved, and everything else is the pad — it
  **is** the pad (`NotePad` with `backdrop`), one component, so any tool added to the sketch
  pad is in the photo overlay with no further work. Closing it returns to the viewer.
- In the viewer the ink is laid back over the photograph, and the button reads *Draw on it
  again*.
- **How it is kept:** a `note_pads` row per photograph, found by its title — `photo:` and the
  photograph's path — with the photograph as a picture one unit wide at the pad's corner, so
  the ink can be laid over the photograph at any size. No database change.
- **Not done:** the ink does not show on the gallery thumbnails, in the field report's photo
  table, or on the cover; the photograph's file is never changed. Tearing out a page or
  removing a photograph leaves its overlay pad behind, unreachable. Observation photos still
  have no *Draw on it*. `checks/t_drawon.py` (phone, by touch).

**Observations is in the phone menu's first row** (15:55): Drawings, Project manual, Field
notes, Observations, More. Five fit a 402 px and a 375 px phone with no label cut short (the
labels are a touch smaller below 390 px); at 320 px two labels are cut with an ellipsis.

**The tag on the drawing is the tag** (15:56: after choosing a tag type "the actual tag seems
to ignore it and just add a coloured dot"). Two places showed a dot:

- On a sheet, an observation was its mark at two-fifths size with the letters hidden until
  the pointer was over it — the "dots" asked for on 11/19 — and a touch screen has no pointer.
  It is now about two-thirds size **with its letters showing, always**; under the pointer it
  still grows to full size with its number. This gives back some of what the dots were for
  (thirty of them not burying a drawing).
- On the observation form, the small picture of the drawing had a red dot painted into it
  whatever the tag. The form now lays the observation's own mark over that picture, and it
  follows the tag if the kind is changed afterwards.
- Which of the two he meant is not known; the pin on the tagging screen itself did take the
  mark (checked at 15:33).

---

# Checkpoint — 2026-11-20, 15:53 CST

**An observation can be tagged in several places** (Jacob, 15:49: "multiple places or multiple
sheets… multiple tags per observation and multiple photos"). This is the item left unbuilt on
the 19th for wanting a new column; it is done without one.

- On the observation form, *Tag to drawing* now holds a tile for each place and a **+
  Another** tile. *Another* opens the drawing on the sheet the last tag went on, with no pin
  yet (the Sheets item in the corner menu goes to a different sheet); one touch places it.
  Touching a tile reopens that place to move it; the × on a tile takes it off.
- On a sheet, the observation shows a dot at each of its places on that sheet. Opening any of
  them opens the one observation.
- **How it is kept:** the first place is the observation's own `sheet_id` / `region`, as
  before; the others ride inside the same value as `region.more` (sheet, revision, sheet
  number, point). No database change, and nothing changed in how an observation made with no
  signal is sent — which is why this route was taken. The cost: a query can only ask for
  observations by their first sheet; the app reads the others after loading. A copy of the app
  from before today shows only the first place, and **if it edits such an observation's tag it
  will drop the others**.
- The form's small picture of the drawing round a tag exists only for tags placed in this
  sitting; a tag loaded from the database shows a pin and the sheet number, as before.
- **Photos:** an observation already takes any number (`photos` is a list; camera and library
  both add to it). Nothing changed there.
- `checks/t_multitag.py`: two places on A-101 from the form, a third added and taken off, the
  first moved; saved as first + `more`; two dots on the sheet. The stand-in project has one
  sheet with a readable file, so **a second sheet was not driven**.

---

# Checkpoint — 2026-11-20, 15:38 CST

**"I am not seeing the circle menu from the main menu notebook path"** (Jacob, 15:36). The
tagging screen is one screen however it is reached (`SheetSpot`, used only by the observation
form); opened from a notebook page here, the mark is there and on top, desk and phone. What he
saw was the old screen: **the 15:33 deploy failed at GitHub's publish step**, the third time
today, the same way ("no artifacts named github-pages" half a second after the upload).

- **The deploy workflow is now two jobs** (`.github/workflows/deploy-pages.yml`): *build*
  makes and uploads the site, *deploy* (`needs: build`) publishes it. Publishing in the same
  job asked for the upload the instant it was made. This is the layout I remember GitHub's own
  Pages starter workflow using; **that was not looked up**, and whether it ends the failures
  will only be known from the next several deploys.
- **A touch places the tag** (15:36: "Tag it here" is not necessary). On the drawing, a touch
  that did not drag puts the tag there and returns to the observation; the *Tag it here*
  button is gone. Dragging and pinching still move the sheet. So the kind of tag is chosen
  (corner menu → Tag type) before the touch, or on the form after. Reopened on a tagged
  observation, a touch moves the tag. `checks/t_spotmenu.py`.

---

# Checkpoint — 2026-11-20, 15:33 CST

**Tagging an observation to a drawing** (Jacob, 15:31, with a screenshot of A102: the tag
type cannot be chosen while placing it; the drawing looks pixelated; use the circle menu here).

- **The kind of tag is chosen on the drawing.** The corner mark (bottom left) opens Close,
  Sheets, **Tag type**, Out, In, Fit. *Tag type* shows the mark in force and opens the trades;
  choosing a trade shows its tags and *Just <trade>*. The pin on the drawing changes to that
  mark at once, and the form behind takes the trade and — as when a tag is chosen on the form
  — the tag's words as what was seen, unless something is already typed.
- The top bar is now the sheet's name and **Tag it here**; ‹ Sheets, − + Fit and × moved into
  the corner menu. The sheet list (before a sheet is open) keeps its × at the top.
- **Sharper.** The sheet's first picture was always 2,200 px on its long side, whatever the
  screen; it is now sized for the window and the display's pixel density (up to 5,200 px), and
  the finer picture is swapped in from 1.5× zoom rather than 2.2×. On his screenshot's window
  (about 2,550 px wide) that is 3,200 px at ordinary density and 4,800–5,200 px on a
  high-density display. **Whether that was the cause of what he saw is inferred from the
  numbers, not seen.**
- `checks/t_spotmenu.py`. `t_tag.py` still clicks the old ‹ Sheets / zoom buttons where it
  uses them.

---

# Checkpoint — 2026-11-20, 15:30 CST

**Pictures on the pad, to draw over** (Jacob, 15:26: a tool to add a photo to draw over, or
clip from a drawing; and the pad's tools in the photo viewer).

- **Add a photo to draw over** — pad → More. The camera or the library; the photo is kept
  like any site photo (on the device first, sent when there is signal) and laid on the paper
  in the middle of what is on screen, under the ink.
- **Clip from a drawing** — pad → More. Choose a sheet, drag a box round the part wanted,
  *Use this part*; that part is drawn again from the sheet at a finer size and laid on the
  paper the same way. `src/components/SheetClip.tsx`. The sheet is shown whole in the picker —
  no zooming there yet, so a small detail on a large sheet is a small box to drag.
- **Draw on it** — in a notebook page's photo viewer. The photograph is laid on that page's
  pad (made if the page has none) and the pad opens: the same pen, pencil, highlighter, text
  and eraser. It uses the photograph's own file, not a copy.
- A picture arrives picked up: with Select it is dragged to where it belongs, and a dot at
  each corner makes it larger or smaller, keeping its shape. Delete removes it. **The eraser
  does not**: it takes ink off a picture and leaves the picture.
- **How it is kept:** as a `text` mark with no words and `style.image` holding the file's
  path. The database allows three kinds of mark (ink, highlight, text) and a fourth would have
  needed its rule changed; this needed nothing. A copy of the app from before today shows such
  a mark as an empty text box.
- **Not done / to know:** the annotation is on the pad, not on the photograph — the photo in
  the page's gallery and in the report is unchanged, and the marked-up version is the sketch.
  The pad's thumbnail on the page does not show pictures (only the ink over them). Removing a
  photograph from the page, or tearing the page out, deletes the file a picture on the pad
  points at. Observation photos have no *Draw on it* yet.
- `checks/t_padpic.py` (photo in, resized, drawn over, eraser leaves it, clip from A-101),
  `checks/t_drawon.py` (phone, from the page's photo viewer). Test browser; the camera on a
  phone was not driven.

---

# Checkpoint — 2026-11-20, 15:21 CST

Eight from Jacob, 15:08–15:18. Test browser only throughout; nothing seen on the iPhone.

**The pad**

- **What a tool makes is sized for the zoom in hand** (15:08). Line widths and type size are
  kept in the pad's own units, so a line drawn zoomed far in arrived as wide as one drawn
  zoomed out. Pen, pencil, highlighter, the eraser's reach, new text and its box, and a width
  set from the selection bar are now scaled by the zoom at the moment of making
  (`atZoom`, `SIZED_AT = 600`): a medium line is 3 px on the glass and new type 18 px at any
  zoom. Marks already on a pad are unchanged. `checks/t_atzoom.py` at three zooms.
  **Taken as the pad only.** Markups on a drawing sheet are not changed: on 11/19 he asked for
  notes there to be sized by the sheet, which is the opposite rule.
- **A text box left empty goes away** (15:09) when the typing ends; and a touch on the paper
  while typing only ends the typing — it no longer starts another box where it landed (that
  was leaving a trail of empty boxes). Escape ends typing too.
- **Text box handles, after Freeform** (15:09: "look for precedent… a little awkward").
  Apple's Freeform guide: one kind of handle scales the text with the box, the other resizes
  the box and leaves the text its size; Acrobat's: a box is moved by its border. So: the box
  has a thin frame; **dragging the frame moves it**; a small square at the middle of each side
  changes where the words wrap; a round dot at each corner scales box and type together about
  the opposite corner. The ✥ move button, the round **A** size button and the old
  wrap/resize tabs are gone. Frame and handles are 10 px on the glass at every zoom (`--u`).
  `t_select.py` and `t_padmenu.py` still look for the old grips and are stale.
- **The bar while typing** (15:10). While a box is being typed in, the corner menu is open and
  holds: Bold, Italic, Underline; Left, Centre, Right; Bullets, Level out, Level in. Tab and
  Shift+Tab are level in and out; Enter in a list starts the next bullet at the same level,
  and on an empty bullet steps out, then ends the list. **Bold, italic, underline and
  alignment apply to the whole box, not to selected words** — the box holds plain text. A
  bullet is "• " and a level is four spaces; a bullet that wraps does not hang. The pad's
  thumbnail shows bold, italic and underline but not alignment. `src/lib/padText.ts`,
  `checks/padtext.test.ts`, `checks/t_padtype.py`.
- **Fingers move and pinch the paper again** (15:15: writing is great, pinch and finger
  panning are not working). The palm rule was still taking finger-sized touches (over 45 px)
  for a hand whenever a pen is how he writes. Now a finger-sized touch (up to 100 px) is a
  hand **only while the pen is about** — writing, or within 1.5 s of it (`PEN_NEAR`). With
  the pen away it is a finger: one drags the paper, two pinch. To keep a hand laid down ahead
  of the pen from shifting the page: the paper does not follow until a finger has travelled
  10 px (`STILL`), and if the pen then lands, the touches already down become the hand and
  whatever they moved is put back. `checks/t_pinch_pen.py` covers each case with 56–80 px
  contacts and a synthetic pen. **The 100 px, 1.5 s and 10 px are guesses.** The pad's More
  menu shows "Last touch: … px across", which is the number that would settle them.

**Pay applications** — the money figures are back at the top of the Summary (15:12): contract
sum to date, paid to date, left to pay, retainage held, the progress bar and the application
count; under them the schedule comparison; *By trade, and retainage* stays folded.

**The all-projects page at a desk is the phone's landing page** (15:17, 15:18). On `/` there
is no sidebar at any width; the list is the phone's cards (number, name, device status) in a
760 px column; the CA mark at the bottom left is the menu. The phone's own CSS rules are
carried over under `.shell.home` by a script (38 rules) rather than rewritten. **One thing a
desk keeps: an *Edit* link on each card** — it is the only way to a project's details, folder
link and archive/delete, which on a phone are not reachable at all. Owner and contractor
columns are no longer shown on this page. Inside a project the sidebar is as it was.
`checks/t_home.py`.

**"The menu circle seems to be gone in the pad view now on the iPad"** (15:21), then "now it
appears to be working" (15:22). **Not reproduced** — at 820 × 1180, 1180 × 820 and 402 px the
mark is there and on top. The likeliest reading is a copy of the app caught between two of
today's releases. One way it *could* have happened was found and closed anyway: the pad went
into its typing bar (mark faded, format keys in the bar) as soon as a text box was asked to
take the cursor, and a phone or tablet may refuse to give it one outside a tap — leaving the
pad in typing with nothing being typed and no way out. Typing now follows where the cursor
actually is (`typingId`), and a box that never got it no longer holds the pad.

---

# Checkpoint — 2026-11-20, 15:08 CST

**Duplicate a notebook page** (Jacob, 15:05: "add duplicate page to the options on the
notes"). On an open page the corner menu has **Duplicate**; on the contents page it has
**Duplicate a page**, which puts the list into choosing (as Delete a page does); a right-click
on a page at a desk offers *Duplicate this page*. For field notes and meeting notes.

- The copy is a new page **dated today**, opened at once, carrying the original's **title,
  attendees, location and typed notes**.
- **Not carried: the sketch, the photographs, the weather, and observations.** That is my
  choice — he said only "duplicate". They are what happened on the original's day, and a
  photograph file shared by two pages would be deleted when either page was torn out.
- `checks/t_duplicate.py`, phone from the page menu and desk from the contents menu.

**Close is at the left of every corner menu** (15:06). On the notebook menus it was last; it
is now first, beside the mark, as it already was on the pad. Page menu on a 402 px phone:
Close, Note, Sketch, Photo, Observation, New page, Duplicate — seven, and they fit.

---

# Checkpoint — 2026-11-20, 15:02 CST

**Two deploys failed, at GitHub's publish step** (Jacob, 14:54). The 14:31 and 14:36 pushes
built and uploaded the site (the log gives the upload's size and id), and half a second later
`actions/deploy-pages` was told there were no uploads for the run. The 14:29 deploy, on the
same workflow file, had gone through. GitHub's status page showed no incident. Cause not
known. A re-run from this session was refused; the pushes below each start a fresh deploy.

**Pay applications** (14:56, 14:58).

- **The last application can be deleted** — *Delete* at the right of an application's
  heading, with a confirmation; what was entered on it for the period goes with it (the
  database cascades), nothing else. Only the last one: each application's "from previous" is
  what the earlier ones add up to, so an earlier one's button is greyed until the later ones
  are gone. A certified application can be deleted too; the confirmation says it is certified.
  **The test application on the CAW project was not touched from here** — it is his to delete.
  `checks/t_pay_delete.py`.
- **The summary is the comparison with the schedule** ("far too complicated and
  overwhelming… just show the against-the-schedule stats, and keep it to items the app links
  to schedule items — at least for now"). The Summary tab is now: four counts (activities
  tied to pay lines, agree within five points, billed ahead, billed behind) and one table of
  every tied activity — schedule says, billed, difference — furthest apart first. It used to
  list only the ones five points apart. The contract figures, the by-trade table and the
  retainage settings are folded under one line, *Contract figures, by trade, and retainage*,
  closed by default: retainage can only be changed there, so it was kept rather than removed.
  `checks/t_pay_summary.py`.

**A manual section is every page, one under another** (14:59: "show up continuously in a
vertical scroll — as individual sheets still… keeping the same look"). This replaces 14:23's
one-page-at-a-time turning. `src/components/PdfStrip.tsx`, used by `PdfPreview` when `flow`.

- Same bar, same background, same white sheets with their shadow; each page is the size it
  was when shown alone (the whole page fitted to the window) with 12 px between pages.
- The wheel, a trackpad or a finger scrolls. "Page N of M" follows what is on screen; ‹ › and
  the arrow keys go to the next or previous page's top.
- − / + / the percent button, Ctrl + wheel and a pinch change every page's size together and
  keep the place being read. **The plain wheel no longer zooms here** (it scrolls); sideways
  scrolling appears once pages are wider than the window.
- Only pages on or near the screen are drawn, each at the sharpness of its shown size.
- `checks/t_flow.py`: desk — four sheets 640 × 828 in an 852 px window, 12 px apart; wheel
  scrolls into page 2; arrows step a page; zoom to 150% keeps page 2. Phone — the same strip,
  378 px sheets. **A pinch on a real phone was not driven.** Other previews are unchanged.

---

# Checkpoint — 2026-11-20, 14:31 CST

Four from Jacob on the pad and the corner menus (14:25–14:30).

- **Pinch to zoom on the pad** (14:25). It worked only where fingers draw. For someone who
  writes with a pen, a contact wider than 45 px is taken for a resting hand, and fingers
  pressed to glass report wider than that — so both fingers of a pinch were swallowed.
  Reproduced with 56 px contacts: the previous build does not zoom, this one does. Now, with
  the pen away (not busy in the last 0.3 s), two finger-sized contacts (up to 80 px,
  `PALM_SURE`) landing within 0.4 s of each other (`PINCH_TOGETHER`) are a pinch; a wide
  second finger joining a gesture under way counts as a finger. Still a hand: one wide contact
  alone, a second arriving later than that, anything over 80 px, and anything while the pen is
  writing. `checks/t_pinch_pen.py`. **The 80 px and 0.4 s are guesses** — what his phone
  reports for a finger or a palm is still not known.
- **"Now my palm is activating Copy Link with Highlight"** (14:27). That is Chrome's menu for
  selected text, so something was still being selected — or the 14:23 build had not reached
  his phone yet; which is not known. Added: the pad claims every touch as it lands
  (`touchstart`, not only the pointer events), which is what the phone watches to decide a
  long press wants a selection. Buttons and the box being typed in are left out so they still
  take taps. **Not reproducible here.**
- **Close is the same on every corner menu** (14:28): a circle with a cross in it and the
  word *Close* — on the pad (it was a bare ‹ arrow), on a notebook page (a bare ×), and on the
  contents page (it said *Exit*). The app's own phone menu has nothing to close and is
  unchanged. Where Close sits in each bar was left as it was: first on the pad, last on the
  notebook menus.
- **The contents page's mark is at the bottom left on a desk** (14:30, drawn on a
  screenshot: New page and the × crossed out, arrows to a box at the bottom left). His
  screenshot was of the page before 14:17's change reached it. From 760 px up the mark is now
  bottom left, as drawn and as on an open page; on a phone it stays bottom right, as he asked
  on 11/19. `checks/t_contents.py` at 402, 820, 1600 px.
  **Corrected at 14:35** (Jacob: "it needs to be consistently on the bottom left"): the phone
  exception is gone. Every corner menu — the app's own, a notebook's contents, a notebook
  page, the pad — is at the bottom left on every screen.

---

# Checkpoint — 2026-11-20, 14:23 CST

**A section of the project manual reads straight through** (Jacob, 14:18: keep the view exactly
as it is, but scroll through the current chapter without clicking the arrows). In the manual's
section preview (`flow` on `PdfPreview`; also the section preview while an upload is being
split):

- The wheel moves down the page instead of zooming it. At the foot of the page a little more
  of the same turns to the next page, which arrives at its top with the zoom and the sideways
  place kept; at the head, wheeling up goes back into the foot of the page before.
- With the whole page fitted on screen (how it opens) there is nowhere to move, so one notch
  is one page.
- On a phone, a page dragged well past its end and let go turns the same way.
- **Ctrl + wheel and a pinch still zoom; the wheel alone no longer does, in this preview
  only.** The arrows, the arrow keys and "Page N of M" are unchanged. It is still one page on
  screen at a time, not a continuous strip — the look was to stay as it is.
- Other previews (a form before issuing, a submittal package) are unchanged: wheel zooms.
- `checks/t_flow.py`, a four-page section at 1440 px: opens as before; one notch at fit →
  page 2; zoomed to 150%, three notches move down the page, more carry on to page 4; wheeling
  up moves back; Ctrl + wheel zooms. The drag-to-turn on a phone was **not driven**.

His note that a change to the manual is probably a whole-section replacement, unless an
addendum only describes it, is how the manual already works (a re-uploaded section becomes
that section's next revision). Nothing was changed for it; a described-only addendum has no
place in the manual yet.

**The pad: Apple's Copy / Look Up menu** (Jacob, 14:20, then 14:21: it comes up when the
pencil is used, not from the palm). **Not reproduced — no iPhone or Pencil here, and no primary
source was read for when iOS raises that menu.** That menu belongs to a text selection, so the
working guess is that a pencil held still selects the nearest selectable words. Three changes:

- Typed text on the pad is selectable only in the box being typed in (it was selectable
  always, the one thing on the pad that was).
- While the pad is open, a selection that starts anywhere but the box being typed in is
  refused, and one that appears anyway is dropped at once.
- With a pen, pencil, highlighter or eraser in hand, typed text takes no touch at all — it is
  reached with the text tool or Select. **This changes one thing:** tapping existing text with
  a drawing tool in hand no longer starts editing it.
- A held pencil or finger no longer opens the pad's own Cut / Copy / Paste menu either; that
  menu is for a mouse's right button.

`t_text`, `t_padmenu`, `t_select`, `t_twofinger` rerun clean.

---

# Checkpoint — 2026-11-20, 14:17 CST

**The corner mark on a notebook's contents page, on every screen** (Jacob, 14:14: "we still
haven't implemented bringing the circle menu back to the field note main page where you can
add sheets or exit from. We may also want to be able to delete sheets eventually?").

It was there since 18:46 yesterday, but **only below 760 px wide** — a desk, and a wider or
unfolded phone, got the New page button and the × at the top instead and no mark. Which
screen he was looking at is not known. Now, at every width, for field notes and meeting notes:

- The CA mark is at the bottom right of the contents page. It opens **New page**, **Delete a
  page** (when the book has one) and **Exit**.
- The New page button and the × at the top of the contents page are gone everywhere.
- **Delete a page** puts the list into choosing: each page gets a *Delete* beside it, and
  tapping a page asks instead of opening it. The question is the existing tear-out sheet
  (the page's sketch and photographs go with it; its observations are kept unless the box is
  ticked). *Done* ends choosing. A right-click on a page still offers Open / Delete at a desk.
- Escape on the contents page still leaves the book.

`checks/t_contents.py` at 402, 820 and 1600 px: mark shown bottom right, the three choices,
a page deleted through the menu, Exit → the project's Overview. `t_tear`, `t_board` rerun.
Test browser only.

---

# Checkpoint — 2026-11-20, 14:10 CST

**Sign-in no longer offers "Email me a link"** (Jacob, 14:07). That option had Supabase email
the person a one-time sign-in link (`signInWithOtp`); it never emailed an admin. Removed from
`SignIn` in `src/lib/auth.tsx`. Password sign-in and *Forgot password?* are unchanged — the
latter still has Supabase email the person a reset link (`resetPasswordForEmail`).

---

# Checkpoint — 2026-11-19, 22:20 CST

**Working down the not-built list** (Jacob, 21:58–22:00: is every feature discussed in; then
"work through these overnight"). Seven commits, `fbc0d33` → `34596ae`. Everything below was checked in
the test browser against fixtures; **none of it on the iPhone, the PC, or real project data.**

**Two migrations are written and not applied.** `0039_schedule_versions` was sent to the
database at 22:01 and the confirmation it asks for went unanswered (nobody there). `0041` was
not sent for the same reason. Until they are applied: schedule issues are still not kept, and
the Gantt offers no colours. Nothing else below needs the database changed.

- **Change orders reach the pay application.** On a draft application, change orders in the
  change register that are not on the schedule of values are listed above *Add a line*.
  Choosing one fills the line — number, subject, the change order's figure (its own, or the
  sum of the proposal requests it covers), its date as the approval date — and ties the line
  to the register entry (`sov_lines.change_order_id`, a column that was already there). The
  contract sum then follows, because a change-order line is what moves it. **Not done:** a
  line already tied does not follow a later change to the register's figure, and nothing says
  when the two differ. `checks/t_co_line.py`.
- **A second contract.** *Add another contract* on Pay applications: a name, contractor, sum,
  retainage and a pasted schedule of values; the contracts then show as buttons across the
  top. The Overview and the schedule comparison still read the project's first contract.
  `checks/t_contract2.py`.
- **Search with no signal.** Searching the words on drawings answers from the device's copy
  when there is no connection, or when the server does not answer (`src/lib/sheetSearch.ts`,
  `localSearch` in `sheets.ts`). It is a plainer search than the server's: every word typed
  must appear, at the start of a word; most matches first; no stemming. Only for a project
  that has been downloaded. `checks/search.test.ts`, `checks/t_search_off.py`.
- **Forms as the printed page** (Jacob, 16:05). Every form — field report, meeting notes, ASI,
  PR, CCD, RFI response, submittal — opens as the page it will print: the real PDF, redrawn
  0.4 s after anything changes. Each part that takes typing is a box over the page; clicking
  one opens that field beside the page (a sheet at the bottom on a phone), using the same
  editor as before (outline tools, suggestions, reset). A blank part with no printed label
  shows its name faintly. *List of fields* is the old form, one tab away, remembered per
  device. `src/components/PrintedForm.tsx`, `checks/t_printed.py`. **Not what was literally
  asked:** typing happens beside the page, not in place on it — typing into the page itself
  would not be the printed page any more (the PDF's own line breaks, fonts and page breaks).
  Only the first twelve pages are drawn. On a phone the page is small; it is the same page.
- **Submittal register** (`src/pages/Submittals.tsx`, `src/lib/submittalLog.ts`). *Log a
  submittal* the day it comes in (typing a section gives that section's next number); *Send to
  a consultant* (who, and the day); *Back from consultant*; *Review and return* opens the
  transmittal filled from the entry, and issuing it replaces the entry with the returned
  package; a package returned *Revise & Resubmit* or *Rejected* offers *Log the resubmittal*,
  numbered R1, R2… and listed under its original. Four counts at the top: out for review,
  with a consultant, out more than 14 days, waiting on a resubmittal. **No new table**: a
  logged submittal is an entry among the project's issued documents with no file, and its
  dates are the ones the transmittal prints. **The 14 days is my figure** (`REVIEW_DAYS`),
  calendar days, not taken from any contract. The consultant is a typed name, not a login,
  and nothing is sent to them. `checks/submittals.test.ts`, `checks/t_subs.py`.
- **Pay application read from the contractor's PDF** (`src/lib/payRead.ts`,
  `src/components/PayRead.tsx`). On a draft application: *Read this period from the
  contractor's PDF*, or drop it. Each row of the G703 is matched to a schedule-of-values line
  by item number and name. The row is not read by column position: the app already knows the
  scheduled value and what was billed before, so *this period* and *stored* are the figures on
  the row that make completed-to-date and balance-to-finish come out. Where they do, the
  figure is plain; where they do not — nothing adds up, the balance is missing, the scheduled
  value or "from previous" on the PDF differs from the record — it is red, with the reason and
  the PDF's own line. Nothing is kept until *Put these in the application*. Lines the PDF does
  not have are left alone. Scans go through the same reader as the schedule's.
  `checks/payread.test.ts`, `checks/t_payread.py`. **Tried only on a two-line printed G703
  made here.** Not tried on a scan, on a contractor's real application, or on one whose rows
  wrap onto two lines.
- **Gantt colours** — built, hidden until migration 0041: six colours and none, in a row's
  editor; a late coloured bar is outlined in red. `checks/t_colour.py`.
- Requests & issues: the three entries from 11/04 that described work already built are
  marked complete.

**Not built, and why**

- *Several drawing tags per observation.* Needs a new column and changes to the path that
  saves observations with no signal. A mistake there loses field data, and the column cannot
  be added tonight; it was left rather than shipped unseen.
- *Deleting a set that holds the project manual* — whether the manual goes with it is Jacob's
  decision.
- *Google Photos* — needs a Google Cloud OAuth client.
- *A free-canvas notes board*, *outside logins*, *AI access* — not specified enough to build.
- *UARM L-sheet titles* — still needs one of those PDFs.

# Checkpoint — 2026-11-19, 18:46 CST

**Four things, one message and three entries from Requests & issues** (Jacob, 18:3x: "move the
buttons for take a photo and add an observation to the left side of those zones on the iphone
app"; requests "Desktop Full Screen", "Rescanning Sheets", "Field Notes Page").

- **Take a photo / New observation / the sketch's Start** — on a phone they sit under the
  section heading at the left edge instead of out at the right. Library follows Take a photo
  on the same line.
- **Field notes contents page on a phone** — the CA mark is at the bottom right; tapping it
  opens two choices, **New page** and **Exit** (Exit → the project's Overview). The New page
  button and the × at the top are gone on a phone; a desk keeps both and shows no mark. The
  same `BookMenu` as an open page uses, with `contents` set.
  An open page's mark is still at the bottom *left* (unchanged) — the two are on opposite
  corners now.
- **Desktop fills the window** — above 900 px `.content` and the Overview have no maximum
  width. At 1920 the working area is 1688 px (was capped); the Overview's cards flow into as
  many columns as fit.
- **Re-read dialog with a long selection** — the card is never taller than the window, the
  sheet list scrolls inside it under its headings, and the Change button stays on screen.
  Checked with 59 sheets at 1440×800 and 1920×1000.

Checks: `t_contents.py`, `t_reread_long.py` (new); `t_board`, `t_tear`, `t_overview`,
`t_reread`, `t_template` rerun clean. `t_page.py` and `t_quick.py` are stale since the notes
board replaced the outline box. **Test browser only — not seen on the iPhone or the PC.**

# Checkpoint — 2026-11-19, 16:45 CST

**The L sheets on UARM Medical Sciences will not give up their titles** (Jacob, 16:42–16:43:
boxes drawn over the right places in the template tool still read nothing). **Cause not
established — the PDFs have not been opened here.** What the database shows: all seven L
sheets are titled "Date: title:" (the template's box landed on the title block's printed
labels); for L1.01, L1.11, L2.01 and L2.11 the title *is* in the file's text ("PLANTING PLAN",
"PLANTING PLAN ENLARGEMENT", "IRRIGATION PLAN"), on the line with the scale bar and the sheet
number; for L1.21, L1.22 and L2.21 there is no title text at all after "TITLE:".

So for four of them the words exist and a box round them reads nothing, which points at where
the reader thinks those words are rather than at whether they are there. Two changes, both
aimed at that, **neither confirmed against these sheets**:

- A box now takes a run of text that *starts* inside it, as well as one whose middle is inside
  it (`wordsInRegion`). A font that misreports its letter widths makes a run several times
  longer than it is drawn, which puts its middle outside a box drawn snugly round the words.
  This is a guess at the cause. `checks/region.test.ts`.
- The template editor outlines every run of text the file has, in blue, on the sheet (a tick
  box turns it off). Where there is no outline there is nothing to read; an outline far longer
  than its words is the width problem above; an outline somewhere other than its words is a
  placement problem that this change does not fix.

Jacob, 16:46: **he still had to hold Ctrl to zoom in the template editor.** The wheel change
at 16:36 treated small steps (under 40) as a trackpad swipe and left them to scroll; a mouse
with smooth scrolling sends exactly such steps, so for him the wheel went on scrolling. (That
is the likeliest reading; that his copy simply had not updated is the other.) In the template
editor and on the sketch pad, any up-and-down wheel movement now zooms, whatever its size;
only a mostly-sideways movement is left to move the sheet. A trackpad's two-finger vertical
swipe therefore zooms too. Both checks now use twelve steps of 25 with no Ctrl.

---

# Checkpoint — 2026-11-19, 16:35 CST

**A notebook page's corner menu adds to the page** (Jacob, 16:33: the sketch, photo and
observation buttons must be obvious on a phone; use the CA menu — take out the browsing
arrows, the ruled-sheet button and Contents, and put in the adds). The menu on a page is now
**Note, Sketch, Photo, Observation, New page, Close**; a meeting page has Note, Sketch, New
page, Close. Note puts the cursor in the note box; Sketch opens the pad; Photo opens the
camera; Observation opens the observation form. **Close on a page now goes to the book's
contents** (it left the notebook altogether); the contents page's own × leaves the book. That
is mine: with Contents taken out there was otherwise no way from a page to the other pages
but the arrow keys. The paper setting (ruled / grid / dots / blank) has no button any more
and stays as each device last had it. Driven on a phone: each of the four adds does what it
says; the bar fits a 402 px screen.

**Opened from the home screen, the page runs under the camera** (Jacob, 16:29 and 16:34: the
outer screen of the iPhone Duo keeps a margin under the camera; he uses Chrome and opens the
app from the home screen). The home-screen status bar setting is changed from "default" to
"black-translucent", which is what lets a page lay out from the top of the glass; ordinary
pages start their content below the clock, and a soft shade sits behind the clock because the
phone draws it in white. **None of this could be seen from here**: no Duo, no iPhone. It
applies to every iPhone, not the Duo alone. The setting is read when the icon is added, so
**it changes nothing until the icon is removed from the home screen and added again**. Whether
an icon added from Chrome on iOS honours this setting the way one added from Safari does was
not looked up.

Jacob, 16:36: **the wheel zooms in the title block template editor**, about the pointer, and
the wheel pressed down drags the sheet (it was Ctrl + scroll to zoom; plain scroll moved the
sheet). Space-and-drag still pans; a trackpad's swipe still moves the sheet and its pinch
zooms. The hint under the zoom buttons says so. `t_template.py` wheels in over the title
block and middle-drags.

Jacob, 16:38: **on the Drawings page at a desk, the search row and the column headings stay
at the top while the list scrolls.** The row with search, *Set as of*, *Sheet order* and
*Re-read titles and dates* sticks to the top of the window; the selection bar, when it is up,
sticks under it; the column headings stick under those. The headings' offset is measured from
the rows above them. The table's `overflow: hidden` had to become `clip`, or the headings
stuck to the table rather than the window. Above 760 px only; the phone layout is untouched.
`checks/t_sticky.py`, 120 sheets, scrolled 3,000 px: search row at 0, headings at 63, and at
110 with the selection bar between. Sets and revisions, and the project manual's list, were
not given the same treatment.

---

# Checkpoint — 2026-11-19, 16:30 CST

**The notes board on a phone: topics are bubbles, notes are full width** (Jacob, 16:28: he
likes the dragging and its speed; the text is cramped on an ordinary phone). Below 620 px:

- The topics are a row of **bubbles** under the tray, each with a count of what is in it. A
  card is dropped on a bubble to file it — a short drag to a large target. Subcategories that
  hold something get a smaller, dashed bubble. Tapping a bubble scrolls to its notes.
- The bubbles stay at the top of the screen while the notes section is on it (`position:
  sticky`), so a card picked up far down the list still has every topic within reach.
- Under them the notes are listed by topic in **one column at full width**: a card is 302 px
  of a 402 px screen where it was about 150. Topic names are small capitals; a topic with
  nothing in it is one line.
- The desk layout is unchanged (a grid of boxes, no bubbles).
- `checks/t_board.py`, phone, by touch: two cards dropped on the Structure and Envelope
  bubbles file there and the bubbles then read 1 each.

**Asked, not changed — the outer screen of the iPhone Duo** (16:29: the app leaves the margin
under the camera open; can it be fixed for this phone). The page already asks for the whole
screen (`viewport-fit=cover`) and keeps its controls clear of the camera with the safe-area
insets. As a home-screen app it is set to the "default" status bar, which keeps a band at the
top for the clock; "black-translucent" would let the page run under it, at the cost of white
status text over a light page on every iPhone, and takes effect only after the icon is
removed and added again. Which of these he is seeing — Safari or the home-screen app, and
which way up — is not known, and there is no way from here to see that screen. Apple's
guidance for the Duo was found but not read in detail. Nothing was changed.

---

# Checkpoint — 2026-11-19, 16:23 CST

**A page's notes are cards and boxes** (Jacob, 16:11: forget tagging while typing and the
bulleted list on the page; a board of topics, each typed item a box dragged into the category
or subcategory it belongs in; keep the bullet list for the preview / PDF page).
`src/components/NoteBoard.tsx`, `src/lib/noteBoard.ts`; the Tag/Add box built at 15:56 and the
outline box on the page are both gone from the notebook page.

- A note is typed and becomes a card in a tray. The page's categories are boxes. A card is
  dragged into a box; **+** on a box makes a subcategory inside it; a card dropped on another
  card makes that card a box; a box is dragged with everything in it; a card dragged back to
  the tray is unfiled. Double-click changes words; × removes (asking first if anything is
  under it); *+ Category* adds a box. Works with a mouse and with a finger.
- **Nothing about what is stored changed.** The notes are still the numbered outline the report
  prints — the board reads it as a tree and writes it back (1. / a. / i.) — so the report page
  shows the bullet list as before, and pages written before today open as boxes with their
  lines as cards. What is still in the tray is stored under a heading "Unsorted", which
  **prints as a heading in the report** while anything is in it.
- **It is a board, not a free canvas**: boxes sit in a grid and cards stack inside them; there
  is no panning, zooming or placing things where you like. "Make it like its own pad" could
  mean that; positions would need somewhere to be stored, and this needed nothing new.
- An empty subcategory looks like a box only until the page is reopened; after that it is a
  card until something is dropped on it (the outline cannot tell an empty heading from a line).
- Bold / italic / underline and the outline keys are no longer on the notebook page; they are
  on the report's page. The guess at a category from the words is no longer used.
- `checks/board.test.ts` (11 cases), `checks/t_board.py` (desk with a mouse, phone with touch).

**Tearing out a page takes its sketch and photographs with it** (Jacob, 16:13: they are not
reachable anywhere else; offer to delete or keep the observations). `src/lib/tearOut.ts`. The
question is now a sheet saying what goes; if observations were made on the page, a box —
unticked — offers to delete them too. Used by *Tear out* on the page and by the contents
page's right-click. The photograph files are deleted from storage at once, which needs a
connection; with none they are removed from the device only. `checks/t_tear.py`.

**On a phone each section of a notebook page is its own box** (Jacob, 16:15): head, attendees,
notes, sketch, photographs, observations — white, rounded, the same inset, 12 px apart, below
760 px wide. Measured: six boxes, each 354 px of a 402 px screen.

**The outbox left the last change unsent** — found by the tear-out check, which saw the sketch
deleted and the page not. A change queued while a send was already running was not on that
run's list and nothing came back for it until some later change or the project list's timer.
Present since the outbox was written; it would have held back the last stroke of a quick
sketch or the second of two quick edits. `drain` now goes round again until a round finds
nothing new.

With no signal, a project that is not on the device but has changes waiting now says how many
will be sent when there is a connection. (It is still greyed and cannot be opened — which
means **notebooks work with no signal only in a project that has been downloaded**, a
narrowing of what was built at 14:39 that follows from the 15:49 instruction.)

---

# Checkpoint — 2026-11-19, 16:10 CST

**Each project has a front page** (Jacob, 16:01: a landing page with a project summary, to
land on when leaving a notebook or choosing a project). `src/pages/Overview.tsx`, at
`/project`; *Overview* is first under Documents in the sidebar and first under More on a
phone.

- Choosing a project on the projects page, choosing one in the sidebar's switcher, and closing
  a notebook all arrive here. (They went to Drawings, stayed put, and went to the projects
  page.)
- It shows: number, name, owner, contractor, site address; **Contract** — the contract sum,
  with original, change orders and balance to finish; **Progress** — percent complete with
  completed-and-stored, and which pay application it is as of; **Observations** — the last
  three made, with how many are open; **Last issued** — the most recent change order, CCD,
  proposal request, ASI, RFI response, field report and meeting notes, with cost where one is
  recorded. Each leads to its page. Nothing is entered here.
- "Budget amount" was taken as the contract sum and "current progress" as the latest pay
  application's percent complete (the G702's own figures, via `figure`). The schedule's
  progress is not shown. A project with no contract or no application says so.
- Each part loads and fails separately. `checks/t_overview.py`, desk and phone: a $1,000,000
  contract with two applications reads 45%, $450,000, balance $550,450; the three latest
  observations; one row per kind of document.
- The existing checks clicked a project and expected Drawings; they now go there explicitly.

**The projects page no longer tints the project last opened** (Jacob, 16:08: green is for
download status; a bounce to show the tap). The `selected` class is gone from that list; a
tapped row dips and springs back (0.22 s, off under reduced motion) and then opens. This is
also the answer to 15:48's "the same landing page… with the simpler view", which was not
understood then: the page gone back to had the last project highlighted.

**A notebook's error notice** (16:06: the weather warning was over the way out) is at the
bottom of the page, goes when touched, and clears itself after seven seconds. The weather
complaint is made only when the lookup was asked for by hand.

**Asked, not started — the field report's edit / preview page** (16:05, with a screenshot):
make it look as it will print, with each part editable in place when clicked. This is a
rebuild of `IssueForm`'s layout, not a restyle, and has not been begun.

---

# Checkpoint — 2026-11-19, 16:06 CST

Three on the notebook page (Jacob, 15:58–16:03).

- **The notes box keeps the outline going** (`src/lib/outline.ts`, used by the notebook's
  notes and by every outline field on a form). Enter starts the next item at the same level
  with the next number or letter; Enter on an item with nothing in it steps back out a level,
  and at the top level ends the list. Tab / Shift+Tab and the toolbar's in and out buttons
  give the line the marker of the level it lands on — **1. then a. then i.**, then the same
  with brackets — and a plain line moved in under a list joins it. After any of these the
  numbering around it is put right. Bullets (-) stay bullets; plain lines are never numbered
  by Enter. Before: Enter gave a bare new line, and in/out moved the indent and left "2."
  sitting a level down.
  **The 1. / a. / i. order was taken from the app's own templates and renderer, not from
  Jacob's old meeting notes, which he pointed to and which were not opened.**
  `checks/outline.test.ts` (20 cases), and typed for real in `checks/t_page.py`. The caret is
  now placed in the same step as the text (it was a frame later, and a letter typed quickly
  landed in the wrong place — found by that check).
- **Observations on a page** (Jacob: they show on every field note — is it because they are
  not marked complete? No: a page listed everything observed on its *day*, and his four pages
  are all today's). A page now lists what was made while it was the page being written —
  from the page's own start time until the next page was started — and then, under a line
  reading **Previous observations**, everything made before that which is not closed, newest
  first, each with its day. There is still no link in the database between an observation and
  a page; it goes by time. The contents page's counts and the exported report still go by
  day, unchanged.
- **Right-click a page in a notebook's contents → Open / Delete this page** (asks first; the
  page's sketch, photographs and observations are kept, as with *Tear out* on the page).

---

# Checkpoint — 2026-11-19, 16:01 CST

**The pad at a desk** (Jacob, 15:56).

- **Text can be moved.** A text box's own pointer handling kept every press for typing, so
  Select never saw it. Two ways now: with *Select*, a text box is picked up and dragged like a
  stroke; with the text tool in hand (or while typing), each box has a round ✥ grip at its top
  left to drag it by.
- **The wheel zooms, about the pointer; the wheel pressed down drags the paper** — as on a
  sheet. Before, the wheel moved the paper up and down and only Ctrl + wheel zoomed. A
  trackpad's two-finger swipe still moves the paper and its pinch still zooms; a swipe is told
  from a wheel by arriving in small steps (under 40) or sideways. **That threshold is a
  guess** and was tried only with a synthetic wheel. The listener is now attached directly so
  Ctrl + wheel no longer zooms the whole browser page as well. Only the main mouse button
  draws.
- **Right-click menu on the pad**: on a mark — Cut, Copy, Paste, Duplicate, Delete; on bare
  paper — Paste, when something has been copied. Paste puts the copy's top-left corner where
  the menu was opened. Ctrl/Cmd + X, C, V, D do the same. What is copied is kept for as long
  as the app is open, so it can be pasted onto another pad; it is not the system clipboard.
  Pasted and duplicated marks arrive selected, with Select in hand, ready to be placed, and
  Undo removes them.
- `checks/t_padmenu.py` (1440 px): wheel in and back out returns to the same scale; middle
  drag of 80, 50 moves the view by exactly that and draws nothing; the menu's five actions
  change the mark count 1 → 2 → 3 → 2 → 3 → 2 with the server told each time; a text box
  dragged by its grip, and by its body with Select, is saved at its new place.

---

# Checkpoint — 2026-11-19, 15:56 CST

**The note box on field notes and meeting notes: words, then Tag and Add** (Jacob, 15:55, with
a sketch: the entry section is busy on a phone; put a Tag button at the right of the box
instead of every tag showing). `QuickNote` in `Notebook.tsx`.

- The row of category chips is gone. The box is the words, and at its bottom right **Tag**
  and **Add**, in that order, as drawn.
- **Tag** opens the page's categories as a list; choosing one closes it. Touching anywhere
  else closes it too.
- The guess from the words still happens. Where the note is going is said in a few grey words
  at the bottom left — "Under Structure" while typing, "Filed under Structure" after — rather
  than by a lit chip. That line is mine; the sketch has only the two buttons.
- With the box empty after adding, **Tag** moves the note just added (as tapping a chip did).
  Enter still adds.
- `checks/t_quick.py`, phone size: no chips; Tag then Add at the right; pick Envelope → filed
  under Envelope; Tag afterwards → moved to Structure; Enter adds with the guessed category.
  `t_notebook.py` (already stale) looks for the chips and will fail there.

---

# Checkpoint — 2026-11-19, 15:52 CST

Four more from Jacob on the phone (15:44–15:50).

- **Field notes "isn't even loading"**, then "it did after a refresh". Not reproduced. The
  likely cause is the pace of today's releases: a copy of the app opened before a release asks
  for a page file that the release replaced. The app reloads itself once when that happens;
  that it did not here is **not explained**. One related thing changed: a copy of the app
  still open in another tab no longer blocks a newer copy from upgrading the device's
  database (`onversionchange` closes the old connection).
- **Sketch pad, drawing with a finger: two fingers pan and zoom.** With "a finger draws" on,
  every touch drew, so a second finger started a second stroke. Now the second finger landing
  drops whatever the first had begun — unsaved — and the two move and pinch the paper; one
  finger alone draws as before. `checks/t_twofinger.py`: one stroke kept; a two-finger spread
  and drag keeps no stroke and changes zoom and position; the next single finger draws again.
- **No signal: projects not on the device are greyed and cannot be opened** (project list).
  They read "Not on this device — needs a connection". Downloaded ones are unaffected; when
  the signal returns the grey goes. `t_keep.py`.
- **Signal lost while inside a project that is not on the device**: a notice across the top
  of every screen, the sheet viewer and notebooks included — "Not connected to the internet.
  Connect to the internet to keep working." It goes when the connection is back. A downloaded
  project shows nothing and carries on. `checks/t_notice.py`. It is a notice, not a lock: the
  screen underneath can still be touched.
- **Not done — "when traveling back to the projects page in the phone app it needs to be the
  same landing page and the original page with the simpler view"** (15:48). The page shown on
  arriving and the page gone back to are the same page in the code; what differed on his
  phone is not known, and nothing was changed for it.

---

# Checkpoint — 2026-11-19, 15:42 CST

**Markups can be moved, and notes reshaped** (Jacob, 15:40–15:41: drag an item to move it,
handles to reshape; reshaping already worked for shapes but not notes, and moving not at all).
With *Select* chosen in the markup palette:

- Press on a markup and drag: it moves — boxes, clouds, lines, arrows, dimensions, areas,
  freehand ink, and notes. It stops at the edge of the sheet. A press that does not travel
  only selects; nothing is saved.
- Notes are now selectable like everything else: four corner handles resize the box, and a
  **double-click** changes the words (a single click used to; in Select it now picks the note
  up). A note that points at something keeps pointing at the same spot when it is moved or
  resized.
- Freehand ink still has no handles — it moves, it does not reshape.
- Someone else's markup can be selected but not moved or reshaped, as before.
- While a dimension or area is being dragged its figure stays where it was and jumps to the
  new place on release.

`checks/t_move.py`: each of box, ink, arrow and note dragged by a tenth of the sheet's width
and saved shifted by exactly that; a click saves nothing; a corner drag resizes the box and
the note; the note's pointer is kept; double-click opens the note's words.

Jacob, 15:42: **notes are sized by the sheet, not the screen.** A note's words were 13 px on
every screen, so on a phone, where the whole sheet is under 400 px wide, they were enormous
against the drawing. The words, their box's padding and least size, and the dimension figures
are now a fraction of the sheet's width (1.08% — what 13 px is on a 1200 px sheet), via
container units on the page. Measured: the same note's text takes 4.0–4.1% of the sheet's
height at 1440, 1920 and 402 px wide (it is 4 px tall on the phone at fit, and is read by
zooming in). A browser without container units keeps 13 px. iOS's own text enlargement is
switched off for the layer; **not seen on the iPhone**.

Jacob, 15:43: **the sheet went blank under the pointer while placing an observation.** The
layer that takes the tap is a button the size of the sheet, and every button's hover colour
is opaque (`button:hover` outranks the layer's own faint tint), so hovering painted the sheet
over. It now keeps its tint at rest, hovered and pressed — read back from the browser in all
three states — and a tap still places the pin and opens the form.

---

# Checkpoint — 2026-11-19, 15:36 CST

**Anyone on the project may remove a markup, after a warning** (Jacob, 15:34: "allow anyone to
delete things, but only after there's a warning that it was created by someone else").

- **Migration `0040_markup_authors.sql` applied**, on that instruction: the delete rule on
  `sheet_markups` is now project membership (`member_drop`), replacing `author_drop`; a
  markup arriving with no author is given the sender's. No existing rows changed. (The
  narrower version written at 15:28 — authorless only — was never applied and is replaced by
  this.) The two authorless markups on G001 can now be removed from the app.
- In the viewer, Delete or the eraser on a markup someone else drew raises a bar: "Someone
  else drew this. Remove it for everyone?" — *Remove* / *Leave it*. Removed, it says so and
  offers Undo. One's own marks, and marks with no author recorded, go as before, without the
  question. The bar says "someone else", not who: the app has their id, not their name.
- `checks/t_theirs.py`: warning shown and nothing sent; *Leave it* keeps it; *Remove* sends
  the delete; own mark removed with no warning.
- "Things" was taken as markups on sheets — the only place the database held deletion to its
  author. Pad sketches, notebook pages and observations had no such rule and have no warning.

Jacob, 15:37: **Mark up in the phone's ⋯ menu is centred** (it was laid out as a flex box by
the "shown only when narrow" rule, so its words sat at the left; measured, every button's
label is now on its button's centre). **Add link is gone** from the menu on phone and desk.
The code that draws and follows links is left in place: sheet numbers on a drawing still link
by themselves. There were no hand-drawn links in the database, so nothing is stranded.

Jacob, 15:38: **the viewer's ⋯ menu closes when anything else is touched** — the drawing, the
rest of the bar. Its own buttons and the ⋯ button behave as before.

---

# Checkpoint — 2026-11-19, 15:28 CST

**A markup deleted on the web was still on the phone — and the phone was right** (Jacob,
15:25). In the database the two ink markups on G001 (Code info / life safety plan), drawn at
15:07, are still there, and both have **no author** (`created_by` null). The removal rule is
"only the person who drew it" (`author_drop`: `created_by = auth.uid()`), and null is nobody,
so the server removed nothing and reported no error. The web app had already taken them off
its own screen; the phone, reading the server, showed them. Not a syncing delay.

- Why no author: `saveMarkup` asked the server who was signed in (`auth.getUser()`) and filed
  nobody when that came back empty. Why it came back empty on his desktop is **not known**.
  The author now comes from the session the device holds (`whoAmI` in `supabase.ts`), for
  markups, observations and sheet links. Checked with the sign-in service blocked: the markup
  is sent with its author.
- A removal the server does not carry out is now noticed: the outbox asks for the removed row
  back, and if nothing was removed and the markup is still there, the viewer puts it back and
  says it could not be removed for everyone.
- **Not applied — migration `0040_markup_authors.sql`**: lets any project member remove a
  markup that has no author, and gives new markups the sender as author by default. The tool
  that applies migrations refused it in this session. **Until it is applied the two markups
  on G001 cannot be removed from the app by anyone.**

**Re-read: the window no longer asks which sheets** (Jacob, 15:26, confirming). The tick
boxes are gone. Every selected sheet that something was read from is changed; the window is
for choosing, making, renaming or re-drawing the template, and for correcting a value before
it goes in. A sheet whose title block read as another sheet's number is still changed, and is
counted in a line by the button. Sheets with nothing read are left as they are.

---

# Checkpoint — 2026-11-19, 15:22 CST

**Re-read: making a template** (Jacob, 15:19: "still isn't allowing me to apply / create a new
sheet template"). **Not reproduced as a hard failure.** Driven end to end for the first time,
on a sheet made with a real title block (`checks/t_template.py`, `checks/tb.pdf`): open the
re-read, *New template from these sheets…*, drag boxes round number, title and date, name it,
save, and the selected sheets are read again with it — that worked. Two things found on the
way that could each look like "it won't let me", both changed:

- *New template…* was greyed out until **every** selected sheet had been fetched and read, one
  after another. With a long selection that is a long wait with nothing to say why. It is now
  ready as soon as one sheet is open, and sheets still arriving are read with whatever
  template has been chosen or made in the meantime.
- In the template editor "Fit" was the sheet's width, so the bottom of the sheet — where the
  sheet number is — was below the edge of the pane and had to be scrolled to. The number box
  is required before *Save template* is enabled. Fit is now the whole sheet.

Which of these, if either, was what he hit is not known.

Jacob, 15:22: the re-read is working now. **Renaming a template from the re-read dialog**
(his next ask): with a template chosen in *Read with*, *Rename* turns its name into a box
(Enter saves, Escape cancels) and *Change its boxes…* opens the same editor on that template.
The table of read values stays as it is while renaming. `t_template.py` renames the template
it has just made and checks the server, the list and the rows. *Change its boxes…* was
compiled, not driven.

Jacob, 15:23, two more on the same screen:
- **Select a whole discipline.** While selecting, a discipline's heading selects every sheet
  under it (again to let them go); with Ctrl held it works outside selecting mode too.
  `t_shift.py`.
- **"I don't think I need an in between window that required me to reselect the sheets."**
  Read as: the re-read table arrived with most rows unticked, so the sheets had to be chosen a
  second time. Rows are now ticked whenever anything was read from the sheet, whether or not it
  differs from the record. Still left unticked: a sheet whose title block read as a different
  sheet's number (the wrong box or the wrong sheet), and the line by the button now says how
  many and why. The table itself is kept — it is where the template is chosen and where what
  was read can be seen before it replaces anything. **If he meant the table should go
  altogether, this is not that.**

---

# Checkpoint — 2026-11-19, 15:19 CST

Four things from Jacob while testing on the phone (15:12–15:18).

- **A border on the left and bottom of a sheet when panning.** The viewer kept clear of the
  camera cut-out and the home bar by padding the whole screen, so the drawing stopped short of
  those edges and bare background showed. The drawing area now runs to every edge; only the
  toolbar and the sheet list keep inside the safe area. **Not seen here**: the test browser
  has no cut-out, so its insets are zero — this is from reading the stylesheet, checked only
  to the extent that the drawing area reaches the right and bottom edges and nothing else
  moved.
- **The page behind an open sheet can no longer scroll or be pinch-zoomed** (`html`/`body`
  `overflow: hidden` while the viewer is up; a pinch anywhere outside the drawing is stopped).
  Done in answer to "I can see the drawings browser at the bottom of the page and it messes up
  the panning and zooming". Which thing he saw is not known — it may instead have been the
  sheet list that runs along the bottom on a near-square screen (620–1099 px wide, 700+ tall),
  which is unchanged.
- **Asked for, then withdrawn; built and set aside, not shipped:** hiding the sheet list
  entirely when a phone is upright, opening it from the sheet's title, and the left-hand list
  on small phones held sideways. Jacob: "never mind — I like how it's working now". The work
  is in no commit. He also said going between sheets "seems inconsistent"; what is
  inconsistent has not been pinned down.
- **Markups deleted on one device stayed on another** (Jacob: deleted on the desktop, still on
  the phone). A sheet that is open listens for changes live, but the listener for deletions
  was filtered by sheet, and Supabase's Realtime documentation says delete events can only be
  filtered when the table's replica identity is full — a delete carries the row's id and
  nothing to match a filter with. `sheet_markups` and `pad_marks` are both at the default, so
  **deletions were never delivered**; additions and edits were. The delete listeners are now
  unfiltered (`watchSheet`, `watchPad`) and remove by id. Also: an open sheet re-reads its
  markups when the app comes back to the front or finds signal, since a phone in a pocket is
  not listening. Not tried between two real devices. A sheet that is not open is read fresh
  each time it is opened.
- **Shift-click selected one sheet, not the run** (re-read selection on Drawings). The last
  sheet clicked was read inside a state updater that runs after it had been overwritten with
  the new one. `checks/t_shift.py`: Ctrl-click 1st then Shift-click 5th → 5 selected; in
  re-read mode click 2nd, Shift-click 6th → 5; Shift-click back to the 1st → 6. The earlier
  check clicked rows one at a time and never held Shift.

---

# Checkpoint — 2026-11-19, 15:11 CST

**The sheet-turning buttons no longer move** (Jacob, 15:09: on the desktop the buttons for
changing pages shift when a page has versions; confusing). In the sheet viewer ‹ › sat among
the tools on the right, and the revision stepper (⟨ label ⟩ current) appears beside them only
on sheets with more than one revision, so they slid sideways from one sheet to the next. They
are now at the left edge of the bar, before the sheet number, where nothing beside them comes
and goes (`.sv-step` in `SheetViewer.tsx`). The zoom button keeps one width whatever the
percentage. The project manual's preview had the same fault from its "Page N of M" group; its
‹ › are at the left too, with a fixed-width label. Phones are unchanged (there the buttons are
under ⋯). `checks/t_steady.py`: at 1440 and 1000 px, the buttons are at the same x on a sheet
with a revision stepper and on one without. The manual preview was compiled, not driven.

---

# Checkpoint — 2026-11-19, 14:57 CST

**Downloading a real project to a device failed, and had since field mode was built.** Jacob,
14:55, testing: "Failed to store record in an IDBObjectStore: Evaluating the object store's key
path did not yield a value." The words on each sheet (`sheet_text`) have no `id` column on the
server — they are keyed by `revision_id` — and the device's store is keyed by `id`, so the
write was refused and the download stopped before the project was noted as held. Every check
passed because no fixture had any sheet text. Fixed in `rows()` (`download.ts`): the
revision's id stands in, and the search-index column is no longer brought down.
`checks/t_hold.py` now carries sheet text; it fails on the build before the fix and passes
after. This is the likely cause of "the take to the field button isn't working very well"
earlier today — inferred, not confirmed. Checked against the live schema for the other tables
the device stores: all have `id`.

**Projects page**: the description and the colour key are under the list (Jacob, 14:55: the
top as clean as possible).

---

# Checkpoint — 2026-11-19, 14:49 CST

**A project on a phone keeps itself current, says when it is not, and can be removed** (Jacob,
14:45: someone may have downloaded weeks ago and go to a site meeting with an old version;
updating must be automatic; a download must be removable; hatched if downloaded but not
connected and updated).

- `src/lib/offline/keepCurrent.ts`, started from `main.tsx`. Whenever CAzen is open with
  signal — 2.5 s after it starts, when the browser reports it is back online, when the app is
  brought to the front, and every 15 minutes — each project held on the device is checked
  against the server (`behind`). If any current sheet is missing, or the last full pull was
  over 6 hours ago, the same routine as a download runs (new sheets fetched, superseded ones
  dropped for a "current sheets" copy, rows and notebooks pulled again). Otherwise the copy is
  only stamped as checked. Not asked about again within 10 minutes.
- It does not run when: signed out; anything written on the device for that project is still
  unsent (the pull would replace those rows on screen — the queue is pushed first); or the
  server answers with no sheets for a project the device holds sheets of (read as a lapsed
  permission or bad connection, not as a job whose drawings were deleted).
- **It cannot run while the app is closed.** A web app is given no way to. What it does instead
  is say so:
- **Hatched now also means "not matched to the office in the last 24 hours"** (`STALE`, one
  constant). The row reads "On this device · not updated since 3 weeks ago". Solid means
  matched within the day and nothing waiting to send. The 24 hours is my choice; Jacob gave no
  figure.
- `Held.checked` records when a copy was last matched. Copies made before today have none and
  go by their download time.
- **Holding a project that is already on the device** opens a sheet: when it was last matched,
  *Update it now*, *Download every revision* (if only current sheets are held), *Remove from
  this device*. Removing clears its drawings and rows; changes not yet sent, unsent photographs
  and notebook pages stay. The panel that used to open under the row on a phone is gone (it is
  still under Edit on a desk).

`checks/t_keep.py`, phone size: download → solid "up to date"; copy aged three weeks, a new
sheet and a new revision issued, app reopened with no signal → hatched "not updated since 3
weeks ago"; signal back, nothing pressed → both new files fetched, the superseded one dropped,
solid; hold → the three choices; remove → no files, sheets or held note left. `t_hold` and
`t_offline_notes` still pass. Not tried on the iPhone.

---

# Checkpoint — 2026-11-19, 14:39 CST

**Notebooks work with no signal** (Jacob: "I need all field notes, meeting notes, etc to be
saved locally until I am back on the internet to be uploaded… anything I am doing with the
notebooks functionality"). Commit `a0755a9`.

- What is kept on the device now, in four new IndexedDB stores (`visits`, `pads`, `padMarks`,
  `people`; database version 3): notebook pages, sketch pads, every mark on them, and the
  project's people. They are kept whether or not the project was "taken to the field", and
  giving the drawings back does not remove them.
- Reads (`src/lib/offline/mirror.ts`, `localFirst`): from the server when it answers, from the
  device when it doesn't (no signal, or no reply within 6 s when a copy is in hand). A row
  changed here and not yet sent is always taken from the device, so a refresh cannot undo it.
- Writes: `saveVisit`, `setVisit`, `removeVisit`, `newPad`, `setPad`, `removePad`, `addMark`,
  `setMark*`, `removeMarks`, `addPerson`, `removePerson` all write to the device and queue one
  of three new outbox jobs (`row.put`, `row.patch`, `row.remove`). Consecutive changes to the
  same row are folded into one job while it is the newest thing waiting, so typing for an hour
  does not queue a change a second.
- Photographs: `keepPhoto` keeps the shrunk JPEG on the device under the path it will have,
  queues a `file.put`, and returns at once. The upload asks storage whether the file is already
  there before sending, so a retry after a dropped reply does not make a second copy. File
  names gained three random characters (`Site visit 20261119-143840 t4a.jpg`) because the name
  is now settled on the phone. A file storage refuses (full, too large) holds up only itself
  and is retried with a growing wait; everything else still stops at the first network failure
  and keeps its order.
- Project list: a project with anything waiting is hatched and says how many changes, whether
  or not its drawings are on the device.
- Taking a project to the field now also brings its notebook pages, pads, marks and people.
  Re-downloading no longer clears photographs from the device (it only prunes PDFs) — before
  this, a refresh of the drawings would have dropped photos cached on site.
- `newPad` and `addMark` no longer ask the server who is signed in (that needed signal); they
  read the session the device holds.

Checked in the test browser, phone size, network cut (`checks/t_offline_notes.py`): new page,
two typed notes, a photo, a two-stroke sketch → all on the device, nothing sent, project row
hatched "8 changes still to send"; left the notebook and came back with no signal → page,
notes, photo and sketch all there; network back → page, notes, upload, pad, marks sent in the
order made, photo path on the page equals the uploaded key, row clears. `t_hold`, `t_select`,
`t_text`, `t_photos` and the node tests still pass.

Not covered, said plainly:
- Not tried on the iPhone. iOS Safari can evict IndexedDB for a site unused for a while unless
  it is on the home screen; no primary source was looked up for the current rule.
- Making the report PDF from a page and issuing it still need signal (numbering and the issued
  register are the server's). The page it is made from does not.
- Weather and place look-ups need signal and are skipped without it.
- "People on other projects" suggestions need signal; this project's people do not.
- Photos already on older pages are not brought down by "take to the field"; a photo is on the
  device if it was taken on it or has been looked at on it.
- A queued change the server rejects on its own terms (a row that no longer exists, a
  permission) is still dropped, as before.

**Holding a project asks before downloading** (Jacob: "I would rather the long hold on the
project prompt you to download"). Commit `e5310cc`. The hold opens a small sheet — "Download
the current sheets", "Download every revision", "Not now" — instead of starting at once; the
lifting finger cannot dismiss it (backdrop taps ignored for 0.8 s). `checks/t_hold.py` updated.

---

# Checkpoint — 2026-11-19, 16:20 CST

**Taking a project to the field is a press and hold** (Jacob, 14:25: the button was not working
well). On the project list, pressing and holding a project for about half a second — or
right-clicking it — brings its current sheets down straight away; the row fills as they
arrive. Once it is on the device the row is a **solid** green; while changes made on the device
have not reached the server it is **hatched**, and it says how many are waiting. Held again on
a project already on the device, it opens the panel that was behind the button (refresh, take
every revision, remove from the device). A plain tap still opens the project. The
"Take to the field" link is gone from the list; the panel is still under Edit on a desk.
`checks/t_hold.py`: hold → downloaded → solid; offline with one change queued → hatched, "1
change still to send"; back online → solid. (`checks/t_field.py` used the old button and is
stale.)

How the sending back works, as built (`src/lib/offline/outbox.ts`), for the record:
- A change made in the field is applied to the device's copy and put in a queue on the device.
- The queue is sent oldest first: when the app starts, when the browser reports it is back
  online, whenever another change is queued, and now every four seconds while the project list
  is open. It stops at the first failure that looks like the network and keeps the order.
- **What goes through the queue:** markups (add, edit, remove), observations (add, edit) and a
  sheet's scale. **What does not:** notebook pages, photographs, pad sketches, people, and
  everything on the desk side — those need a signal at the moment they are made. So "solid"
  means the queue is empty, not that nothing was lost by trying those offline.
- There is no background sync: nothing is sent while the app is closed.

---

# Checkpoint — 2026-11-19, 15:40 CST

**The schedule is one Gantt chart.** (`src/components/Gantt.tsx`, rewritten; the separate
Activities table is gone.)

- Columns the way a scheduling program prints them: **Line, Activity, Start, Finish, %**, then
  the bars on one time scale. Line is the row's place in the schedule, headings included, which
  is how MS Project numbers them (the contractor's 57 lines come out 1–57).
- **Headings are highlighted** and carry a summary bar and the dates spanning the activities
  under them, up to the next heading.
- **Right-click a line to change it**: it opens in place — name, start, finish, percent — with
  *Pay lines*, *Remove* and *Done*; Enter and Escape close it.
- **It fits its card.** The old chart's month rules and percent labels were offset 180 px past
  the right edge. Checked: the chart's edges sit inside the card and nothing scrolls sideways
  at 1440 px.
- **Zoom and pan through time**: drag the chart sideways, Ctrl + scroll (or a trackpad pinch) to
  zoom about the pointer, − / + / Fit. One zoom and one offset for every row, held as CSS
  variables. A two-finger pinch on a touch screen is not handled.
- **Milestones**: an activity with no length (start = finish) is drawn as a diamond.
- **Colour coding is not built.** Jacob noted another contractor may colour-code or add
  milestones. A colour per activity needs a column on `schedule_activities`.
- "Covers" (Jacob asked): which lines of the pay application's schedule of values an activity
  is paid under — it is what lets the page compare what the schedule says is done with what
  has been billed. In the chart it is now called *Pay lines* and lives in the row's editor.

**Re-read is now a button.** Jacob could not find it: it only appeared after Ctrl-clicking
rows. *Re-read titles and dates* sits on the Drawings toolbar beside *Sheet order*; it turns on
a mode where a plain click selects a sheet (Shift-click a run, *Select all*), then *Re-read
their title and date*. Ctrl-click and right-click still work without it.

**The sheet list on a phone runs as wide as its contents** (Jacob, 14:03). Number and title
each stay on one line, every column is kept (From, Date and History were hidden below 900 /
620 px), and the list slides sideways inside its own frame; the page itself does not get
wider. Measured at 402 px: table 862 px, one line per row. This reverses the earlier choice
recorded in the stylesheet ("side-scrolling a table one-handed on a ladder is no good").

**The phone menu stays open** (Jacob, 14:04) until something is chosen or the screen is
touched elsewhere; the 3.2 s / 1.4 s clocks are gone. *More* ran off the bottom: it now holds
ten items in three rows (two were added at 11:50) in a bar sized for two, and the bar grew
downward. It is sized by its rows and grows upward from the bottom edge. Measured at 402×874:
bar 706–864, lowest item ends at 859.

**A new title block template can be made while re-reading** (Jacob, 14:15). The re-read
dialog has *Read with* (whichever template fits each sheet, or one named template) and *New
template from these sheets…*, which opens the same template editor the upload uses on the
selected sheets. Saving it re-reads every selected sheet with the new template; rows corrected
by hand are left alone. Each sheet's file is fetched once and its words kept, so switching
templates fetches nothing. **Checked**: the editor opens on the selected sheets and returns.
**Not checked**: drawing boxes, saving, and the re-read that follows — the test sheet is a
blank dark page with no title block to draw on.

**The project manual's list on a phone, the same** (Jacob, 14:17): section number and title on
one line each, pages / from / date / history reached by sliding sideways. Measured at 402 px
with a 68-character title: table 847 px, page no wider than the screen.

**Sideways only on purpose** (Jacob, 14:18). On a phone the sheet list and the manual's list
would drift sideways under a thumb scrolling down. The browser is now given only the vertical
(`touch-action: pan-y`); `PanX` moves the list sideways only once a touch has gone more than
14 px across and more than 2.2 times as far across as down, and that touch then stays
sideways. A sideways slide is not taken as a tap on the row. No momentum after the finger
lifts. Tried in the test browser with synthetic touches: straight down and down-with-40%-drift
move the page only; a clearly sideways drag moves the list 220 px and the page not at all; an
exact 45° diagonal moved neither. Real fingers on iOS not tried.

**Drawings on a phone has one short row at the top** (Jacob, 14:23): *Sheets | Sets and
revisions*, a search button that opens a box to type in, and three dots. The dots are mine —
Jacob asked for only the first two — and show the rest of the toolbar (set as of, sheet
order, re-read, download) so those are not lost on a phone. The first sheet starts 236 px down
the screen. The desk page is unchanged, and so is the corner menu.
Before this Jacob asked for the corner menu to become contextual per page, then for the page's
controls to go under More, then cancelled both; that work was discarded unpushed.

**Sets and revisions columns can be resized**, with the same grips as the sheet list
(double-click a grip to give a column back to the table).

---

# Checkpoint — 2026-11-19, 15:00 CST

- **Re-read titles and dates on sheets already uploaded** (`src/components/SheetReread.tsx`).
  On Drawings → Current sheets, Ctrl- or Cmd-click and Shift-click choose rows (a plain click
  still opens the sheet). A bar appears with *Re-read titles and dates*; a right-click on a
  chosen row offers the same. Each chosen sheet's own PDF is opened and its title block read
  with the firm's title block templates as they are now (`readPage`, the same reader the upload
  uses). A table shows title and date on record beside what was read; the read values can be
  corrected; only ticked rows are changed. A row is pre-ticked only where something different
  was read *and* the number read matches the sheet's. Sheet numbers are never changed here.
  `setSheetDate`, `sheetDates` in `sheets.ts`. Right-click on a row with nothing chosen still
  renames it. **Checked** for selection, menu, and applying a corrected row
  (`checks/t_reread.py`); **not checked** that a real title block reads better the second
  time — the test sheet has no title block and no templates, so it read nothing.
- **The tagger's close button on a phone.** Jacob: on the iPhone, from an issue, he could not
  get back from the sheet. In *Tag to drawing* the bar had grown by three zoom buttons at
  12:25 and on a 402 px screen the × sat past the right edge. The zoom buttons are off on a
  phone (fingers zoom). I am inferring this is the screen he meant.
- **"Also remove the copies in the project folder on this computer"** (Jacob asked what it
  means). It is about the second copy of each PDF that CAzen writes into the project's own CA
  folder on an office computer where one has been linked. Reworded, with what happens either
  way, and now shown only on a computer that has that project's folder linked.
- **Sets show the subject of their change document.** A set uploaded as an ASI (or other
  change document) is linked to its entry in Change documents by `issued_forms.issuance_id`.
  Sets and revisions has a **Subject** column carrying that entry's subject (or the set's own
  title where there is no entry). In the database today the ten ASI sets are linked and none
  has a subject yet. A set that is all project manual now reads "116 project manual sections"
  rather than "0 sheets".
- **Right-click a change document to edit it**, as on the drawings and sets.

---

# Checkpoint — 2026-11-19, 14:25 CST

**The schedule reader, against a real scan.** Jacob sent the contractor's schedule (an MS
Project printout, scanned, one tabloid page, 57 lines) and what the app made of it: 39
activities and 13 headings, Mobilization missing, "Little Rock, …" as a heading. Reproduced
here: 36 and 12. After the changes below: **53 activities, 4 headings** — every line of the
schedule, each under its own number — with 4 cells in red.

What was wrong, found by reading what the reader actually saw (`__schedule`, left on the page
for checks):

- The rows *were* found by number (56 of 57 numbers read). **The dates were not read as
  dates**: the scan runs the weekday into the date ("Mon2/16/26") and the date pattern wanted a
  word break in front. A row with no dates is not an activity, so Mobilization went. Fixed in
  `datesIn`.
- The address is the sheet's own heading above the table; the bar chart's labels to the right
  ("Elec, HVAC", "Block") became headings too. Now: the table ends where its dates end, and
  everything right of that is not row text; where rows sit at an even pitch (they do), each
  word goes to its row by position, rows whose number was not read get their number from the
  pitch, and what is above line 1 or below the last line is dropped.
- Names: the chart repeats each name beside its bar, so it is used as a second reading — the
  name is kept as far as the two agree, unless the chart's copy was cut off by the page edge
  (`tidyScanned`). Stray one- and two-letter leavings and misread durations are trimmed.
- **Red cells** (Jacob: show where the app is unsure). Tried the reader's own confidence
  first: useless — it scored correct dates at zero. What is used instead is the line checking
  itself: a date that is not the weekday printed beside it; a pair that is not as long as the
  duration says (calendar or working days); only one date read; finish before start; a row
  placed by position; a date far from the rest. A cell clears when changed or clicked into.
  On this scan: line 24 (its start is under a mouse pointer in the scan) and line 22.
- Not checked line by line against the sheet by me beyond the names and a sample of dates.
  Lines 36–37 read 12/1/25–12/18/25, which is what the sheet prints.

**Delete set showed "[object Object]".** Two things. The confirmation printed the error object
instead of its message (`ConfirmDelete`, now `message(e)`). And the reason for the error: that
"Bid set · 0 sheets" is not empty — it is the upload that holds the **project manual, 116
section revisions**. The database refused to delete it. `deleteIssuance` now checks and says
so. Deleting such a set is not built; whether it should take the manual with it is Jacob's
call.

**Still not applied:** migration 0039 (schedule history).
**Asked, not built:** reading pay applications from the contractor's PDF with unsure cells in
red; re-reading titles and dates on sheets already uploaded; the iPhone cannot get back from a
tagged sheet to the observation.

---

# Checkpoint — 2026-11-19, 13:45 CST

**The schedule is read by its line numbers, and its issues are kept.**

- **Rows found by number** (`src/lib/scheduleRows.ts`, dependency-free). Jacob: recognition on a
  scan is unreliable; find the line numbers first, then read each number's row. The reader's
  words are taken with their positions (Tesseract's word boxes for a scan, pdf.js's for a
  printed PDF). The left-hand column of numbers is found — the numbers sharing an edge, and of
  those the longest run that climbs down the page, so a stray figure in the column drops out —
  and every other word goes to the number whose line it sits on. Words on no number's line are
  headings. A row whose number was not read, alone between two that differ by two, is given the
  one between. Activity IDs (A1010) count as numbers. A page with no such column is read line by
  line as before.
- **A Line column in the edit window**, for finding a row on the sheet; headings carry none.
  It is not saved with the activity.
- **Tried and taken out:** reading each row a second time on its own, enlarged. On the test scan
  it made names worse (a skewed row's strip cuts through its neighbours). Also tried 300 dpi in
  place of 250; it was worse on the same scan and was put back.
- **Not known:** how this does on Jacob's scan — I have not seen it. The test scan is one I
  made: it reads 11 of 11 activities with every date right, as it did before.
- **Issues of the schedule** (`scheduleDiff.ts`, `scheduleVersions.ts`, `History` in
  `Schedule.tsx`). Each read-in is an issue with a date and a name. What it changed is worked
  out against the schedule as it stood — moved (start/finish, by how many days), added, not in
  this issue (left in the schedule, never removed), new progress — and kept with the whole
  schedule as it stood after. The schedule page lists the issues, each opening to its changes
  and to the schedule as it stood, with how far the last finish moved. Matching is by name, so
  a renamed activity reads as one missing and one added.
- **Migration `0039_schedule_versions.sql` is NOT applied** — the confirmation went unanswered.
  Until it is, a read-in still updates the schedule and says the history is not being kept.
- `checks/schedule.test.ts` (25 cases), `checks/t_sched.py`, `checks/t_issues.py`.

---

# Checkpoint — 2026-11-19, 13:05 CST

- **Pad: select, right-click, text size.** A *Select* tool: click a stroke or text box, or drag
  a box round several; drag what is picked to move it. A bar at the top gives colour, line
  width (ink only), delete and done. A right-click picks what is under it with any tool in
  hand. Delete/Backspace removes the selection; Redo brings it back. Recolouring and moving
  are **not** undoable. Text boxes have a round **A** grip: drag up for larger type, down for
  smaller (`style.size`). `setMarkStyle` in `pads.ts`; `PadSurface` now redraws when a mark
  changes under the same id (its cache went by id alone). `checks/t_select.py`.
- **Close on a notebook did nothing — my regression from 11:50.** Close went to `/field-notes`,
  which since the Notebooks page was retired sends you straight back into the book. Close (and
  Escape on the contents page) now go to the main page.
- **A book's contents page has an exit button, not the CA menu** (Jacob, 12:13). The page
  already has *New page* and the list of pages, so the corner menu's only job there was the way
  out: a round × at the top right (`.nb-exit`). Inside a page the corner menu is unchanged. The
  paper setting is now reachable only from a page. `checks/t_notebook.py` still clicks the menu
  on the contents page and will fail there until it is updated.

---

# Checkpoint — 2026-11-19, 12:45 CST

**The change register can be corrected, and carries cost and time.** (`src/pages/CaLogs.tsx`,
`src/lib/issued.ts`; no schema change.)

- *Edit* on any row: number, subject, issued day, change to contract cost, change to contract
  time (days). Enter saves, Escape cancels. It corrects the register's record only — the PDF
  that was issued is not rewritten, and the row says so while editing.
- **Cost** and **Time** columns. Kept in the document's own `values` (`chg.cost`, `chg.days`);
  a proposal request's cost *is* its price (`pr.price`), one figure. A change order with no
  figure of its own shows the sum of the proposal requests it covers, in grey italics.
- **Totals at the top** of the register (Jacob asked for the bottom, then the top): *Change
  orders to date* — cost and days — and, beneath, *Proposal requests not yet in a change
  order* (not-accepted ones left out). They are separate lines because adding both would count
  a PR twice once it is rolled in. **This split is my reading**; Jacob asked only for "a total
  cost and time". Totals are over the whole project, not the filter.
- `checks/t_reg.py`.
- **Form templates, seen by someone who is not an admin** (Jacob's screenshot, 12:03): the page
  was squeezed into the 150 px tools column and the options overlapped it, because the grid
  kept three columns after the tools column was left out. `.editor.readonly` gives it two.
  Never seen before because every check signed in as the owner. The database shows why he saw
  it: the account signed in at 11:58 is a second address of his with the firm role `member`;
  the owner is his AMR address. Also fixed: the editor's Delete label was red on red.
- **Numbers are no longer in monospace** (Jacob: the zeros are harsh). Sheet, project and
  document numbers were set in the system monospace (Cascadia Mono / Consolas on Windows),
  whose zero is slashed or dotted. Ten rules now use the text face with tabular figures, so
  columns still align. Left alone: the outline text boxes (`textarea.mono-ish`), where the
  fixed width is what keeps indents lined up. Issued PDFs were never affected.

---

# Checkpoint — 2026-11-19, 12:25 CST

**Tag marks, tagging with pan and zoom, dots on the sheet, and invitations as a link.**

- **Tag marks** (`src/lib/tags.ts`, `src/components/TagMark.tsx`). A tag on a drawing is now a
  mark: colour for the trade, shape for the family of work (structure and site square,
  envelope and openings diamond, finishes round, MEP and fire hexagon, general triangle), and
  two letters — or a mark drawn by hand in place of the letters. Settings → Observation tags:
  click a trade's mark to change it for all its tags, or a tag to give it its own (shape,
  colour, up to three letters, or Sketch). A firm's row for a built-in tag restyles it; a row
  labelled `*` is the trade's mark. Migration `0038_tag_marks.sql` (three nullable columns on
  `observation_tags`) **applied with Jacob's confirmation**. An observation's mark is found from
  its trade and the tag its name contains (`markOf`) — still no tag column on observations.
- **Tag to drawing pans and zooms** (`SheetSpot.tsx`): drag, pinch, wheel, − / + / Fit; only a
  touch that did not move places the tag; past 2.2× a finer picture (5200 px) replaces the
  first. The tag shows as its mark at a constant size. Found while testing: *Tag it here*
  appearing made the bar taller and slid the sheet 24 px under the tag just placed — the button
  is now always there, disabled until a spot is chosen.
- **On a sheet, observations are dots** (`ObservationPins.tsx`, `.obs-dot`): 12 px in the
  mark's shape and colour; under the pointer the full mark and number; after 0.7 s the trade
  and what was seen. No hover on a touch screen: dots are a little larger there and a tap opens
  the observation, as before.
- **Invitations no longer send email.** `invite-user` v2 (deployed) uses
  `auth.admin.generateLink` — per Supabase's reference, it generates the link without sending
  it — and returns the link; Settings shows it with *Copy link*. Someone who has not signed in
  yet gets a fresh link from *New link* beside their name (a recovery-type link). **Not tried
  against production**: no real invitation has been made, and how long a link lasts was not
  looked up. Jacob also asked that people get access to projects they add: `create_project`
  already does this (checked in the database's function body).
- **The invitation is a whole email to paste** (Jacob, 11:49). After *Add and make a link*,
  Settings shows the email as it will paste — "You are invited to do CA the Zen way:", the CA
  mark with the link on it, a text link, and a line saying the link is theirs and works once —
  with *Copy the email* (rich and plain forms on the clipboard together) and *Copy just the
  link*. The mark is loaded from the live site's `icon-192.png`. Checked: the clipboard's HTML
  has the mark inside the link. **Not checked:** pasting into Gmail itself.
- `checks/t_marks.py`, `checks/t_access.py`.

---

# Checkpoint — 2026-11-19, 11:50 CST

(The 16:20 heading on the entry below was written from a clock that was wrong; Jacob's messages
for this entry are stamped 11:27–11:31 CST.)

**The pad's finger and menu, a photo table behind the field report, and the notebooks menu.**

- **Finger sketching and the pad's menu mark.** Jacob: the first finger motion does not
  register and the logo takes many taps. Cause found by reproduction, not on his phone: the pad
  calls any touch wider than 45 CSS px a palm (`PALM_ACROSS` in `ink.ts`), swallows it at the
  capture phase and then swallows the click. `checks/t_touch.py` sends touches 30 and 60 px
  across: before, at 60 px no stroke was kept and five taps never opened the menu; after, every
  stroke is kept and the first tap opens it. The size rule now applies only when a pen is how
  the person writes (`fingerDraws` off) and the contact is on the page, not on a button
  (`sized` in `isHandContact`). The pen-tail rule is unchanged. **Not known:** what width his
  iPhone actually reports — the reproduction shows the rule could do this, not that it did.
- **Photo table for the field report** (`src/lib/photoSheet.ts`, `photoSheetBytes.ts`,
  `templates/photoPages.ts`, `components/PhotoSheet.tsx`; wired into `IssueForm` via `photos`
  and `sheetKey`, passed from the notebook page). "Attach the photographs as a table" in the
  export: pages are previewed as they will print, from the same layout function that draws the
  PDF. Rows are chosen as a whole (not greedily) so each row's photographs share one height and
  fill the width; a page's rows give up to 16% so another row joins rather than leaving a gap.
  1–4 across. Click a photograph to crop (eight grips), caption, move earlier/later, or leave
  out; choices are remembered per page in `localStorage` (`cazen.photoSheet.<page id>`), not in
  the database. Captions print as "01 – CAPTION", taken from the firm's June 2026 Westrock
  report read from Google Drive; **the photo table in those reports was not seen** — the Drive
  text has only the "SITE PHOTOS" heading, so the table's look is mine, not copied.
  Includes the page's documentation photos and the day's observation photos.
  `checks/photos.test.ts` (layout rules), `checks/t_photos.py` (dialog → crop → issued PDF).
- **Notebooks menu.** Sidebar books shorter (54×68) with a soft shadow. The Notebooks page is
  gone: `/field-notes` opens the field notes; on a phone the bottom bar says "Field notes" and
  Meeting notes and Observations are under More.
- **Pad text.** Jacob could not see what he typed on the pad, though the thumbnail showed it.
  The text layer was laid out in page units — type 0.03 px high, scaled up by a transform —
  and a browser asked for type that small may draw nothing. The layer is now laid out ×1000
  (30 px type) and scaled down (`TEXT_UNIT`). **Not seen failing here:** the test browser drew
  the old text; the cause is inferred from his report and the 0.03 px size.
  The text tool now drags out a box (a tap still gives the usual width); typing wraps at the
  box's edge and the box grows downward; with the text tool chosen every box shows a side grip
  (wrap width) and a corner grip (width and height), saved by `setMarkGeometry`. The box is an
  editable block, not a textarea. The thumbnail wraps text to the box width, approximately.
  `checks/t_text.py`.
- **Redo in the pad**, beside undo: what undo removed goes back under the same id; anything
  new drawn empties it. On phones the bar's keys are 33 px so ten fit.
- **Notebook menu**: the mark fades away while the menu is open, as on the pad; a touch
  anywhere else closes it (it also still closes by itself after a few seconds).
- **Asked, not built: Google Photos behind Library.** Google's own documentation says the
  Library API now reaches only what an app itself created and that choosing from a person's
  library goes through the Photos Picker API (OAuth, a picking session, then download). It
  needs a Google Cloud OAuth client for the app, which does not exist yet.

---

# Checkpoint — 2026-11-19, 16:20 CST

**Project access, and inviting people from the app.** Jacob: invite by email as ArchMGMT did,
and to begin with, add and remove people from projects.

- **The rule changed** (migration `0037_project_access.sql`, applied with Jacob's confirmation):
  everyone in the firm used to see every project. Now `is_member(project)` is true for the firm's
  owners and admins, and for people in `project_members`. Firm membership still gives the firm
  itself (name, brand, templates). `create_project` puts its creator on the project.
  `project_members` gained admin read/add/change/remove policies. `firm_people(firm)` lists
  members with email and name, to admins only. `user_id_for_email` is callable by the service
  role alone.
- **`invite-user` edge function** (`supabase/functions/invite-user/index.ts`, deployed v1, JWT
  required). Checks the caller is a firm admin with the caller's own token, checks the projects
  belong to that firm, then with the service key: invites the email if it has no account, adds
  firm membership as `member`, and adds the chosen projects with the chosen project role.
- **Settings → People and access** (admins only; `Access` in `Settings.tsx`, `src/lib/access.ts`):
  invite with email, project role and projects; a table of everyone with their firm role
  (member / admin), the projects they are on as tick boxes, and Remove.
- Verified with `checks/t_access.py` against the stand-in: list, add to one project and remove
  from another, send an invitation with role and projects. **Not verified live**: the function
  has not been called in production, and no invitation email has been sent. Supabase's built-in
  mailer is rate-limited, and the app's address must be in the project's allowed redirect URLs
  for the link to land back in CAzen.

**Attendees did not add.** Jacob typed his own name and it was not kept. The API log shows no
write to `project_people` at all: the name was typed and the visible button, *Done*, was pressed —
which closed the list without keeping it; *Add to the list* sat lower, in a part of the page too
small to show it. The list is now its own sheet over the page, *Done* keeps a name that was typed,
and the signed-in person is always offered first ("you"), before anyone is on the project's list.

**Migration 0036 applied** (third attempt): page `location` and `observation_tags` exist, so the
Location line and custom tags in Settings are live.

**Sidebar notebooks**: three pocket-notebook covers side by side, 54 × 85 (the 3½ × 5½
proportion), initials only, no table behind them.

**Weather.** Jacob reported it not working. `json()` in `src/lib/weather.ts` sent a custom
`X-CAzen` header; a header of our own makes the browser ask the weather service's permission
first, which it does not give, so the request never left. The header is gone. A lookup asked for
by hand that finds nothing now says so. Not confirmed against the live service from here — the
workspace cannot reach it.

---

# Checkpoint — 2026-11-19, 15:40 CST

A run of requests from Jacob, all shipped to `main` except where a database step is waiting.

- **Attendees.** The Names part of a page is *Attendees*. *Add name* lists the people on this
  project, anyone written on the book's earlier pages, and people from the firm's other projects
  (`listPeopleElsewhere`; picking one puts them on this project); *Add name to list* takes
  someone new.
- **Meeting pages have no weather.** Both kinds of page have a **Location** line; ⌖ fills it from
  GPS — "Job site" and the project's address when the phone is within 400 m of the project's
  pin, otherwise a reverse lookup (OpenStreetMap). A new visit starts at the job site; a new
  meeting where the last one was. **The `location` column is in migration 0036, not applied**:
  `canHoldLocation()` probes for it once and the line is simply absent until it exists.
- **The observation form, to Jacob's markup.** The heading is the observation's name and can be
  clicked and typed into (it is the same text as "What was seen"); under it the date and
  *Discussed with (optional)*, offered from the project's people. Photos and *Tag to drawing* sit
  side by side; the tagged sheet shows as a tile with a crop of the drawing around the pin.
  "Discussed with" is kept as the last line of the detail (`Discussed with: …`) — no new column.
  One drawing tag per observation; the markup shows several, which needs a column.
- **Drop to upload** on the schedule's *Read from a PDF* and on Contracts → *Add a document*
  (`.drop-spot`); a dropped contract names itself from its file name.
- **Settings by category.** Five folding groups — firm, brand and account; forms and tags;
  drawings; file storage; requests and issues — remembered per device (`Group` in `Settings.tsx`).

**Waiting on Jacob**

- Migration `0036_observation_tags_and_page_location.sql` (custom tags table + page location).
  Two confirmations were cancelled by the client within half a second and a third timed out.
- **User access in Settings is not built.** `firm_members` already lets an admin change a role
  or remove someone, but the app cannot show who they are (emails live in `auth.users`) or invite
  anyone without a database function and an edge function with the service key. What ArchMGMT's
  version did, and which permissions are wanted, is not known here.
- The Westrock Landing field reports folder has still not been opened (dialog unanswered).

Verified: `t_notebook.py` (attendee groups, no weather on a meeting, location from GPS on the
stand-in, which has the column), `t_tag.py` (new form, tag, drawing tile, settings groups),
`t_sched.py` after the drop spot. The contracts drop spot was built and compiled, not driven.

---

# Checkpoint — 2026-11-19, 14:50 CST

**The notebooks are the sidebar menu.** Jacob marked up the Notebooks page: he does not need the
page, the table with the three books should be the menu. `Shelf` moved to its own small file
(`src/components/Shelf.tsx`, so the lazy notebook chunk is not pulled into the first screen) and
is rendered, small, in place of the three text links; the open book is lifted. The page at
`/field-notes` is still what the phone's menu opens, since a phone has no sidebar.

**Observations can be tagged to a drawing from the form.** *Tag to drawing* in `ObservationForm`
opens `SheetSpot` (`src/components/SheetSpot.tsx`): the project's sheets, searchable; then the
sheet, touched once where it was seen; *Tag it here*. It writes the same `sheet_id`,
`revision_id` and `region` a pin placed on the sheet does, so it shows as a pin in the viewer.
It can be moved or taken off.

**Issue tags by trade.** `src/lib/tags.ts`: seventeen trades, each with a fixed colour and a few
built-in issues (Glazing: sealant missing, glass damaged, hardware adjust…). Picking one sets the
observation's trade and names it if it has no name. A pin wears its trade's colour; a closed one
is faded. No new column: the tag is the trade plus the title.

**Custom tags in Settings** — built, waiting on the database. Settings → Observation tags lists
the built-in tags and adds the firm's own (trade, label, and a colour for a new trade), kept in
`observation_tags`. **Migration 0036 is not applied**: the confirmation was cancelled by the
client half a second after it was sent, twice. Until it is, the settings card says so and the
built-in tags work.

Verified with `checks/t_tag.py`: the three books in the sidebar; tag Glazing → Sealant missing;
tag to A-101 at a touched point; saved with trade, sheet and region; the pin appears on the sheet
at that point in the glazing colour; Settings shows the seventeen trades and the note.

---

# Checkpoint — 2026-11-19, 14:15 CST

**The still picture of a pad was wrong in two ways, both since the ink engine.** Jacob sent the
notebook's sketch preview: fat wedges on a blue ground. `PadStill` (`src/components/NotePad.tsx`)
is what every thumbnail and read-only pad uses, so the pad cards had it too.

1. `.ground-line { stroke-width: 1 }` in CSS overrides the attribute, and in an SVG whose view
   is about one unit across, 1 is the width of the page: the ruling flooded the picture with its
   colour. Now `1px` with `vector-effect: non-scaling-stroke`.
2. `Stroke` worked the outline out in the pad's units. The stroke maker pads a single-point
   stroke by one whole unit, so a tap became a wedge across the page and a highlighter dab a
   flood. It now scales the points to pixels (900 across the view), as `PadSurface` does, and
   draws the result back at the pad's scale.

The notebook's sketch frame also passes its own shape to the still, so it fills the frame
instead of sitting letterboxed. `checks/t_still.py`: a wave, a box, two taps and a highlighter
dab — the dab is 4% of the picture's width where it had covered all of it.

**Not done:** the Westrock Landing field reports have not been read for categories. The folder
dialog on Jacob's computer closed unanswered.

---

# Checkpoint — 2026-11-19, 13:55 CST

Six things from Jacob on the notebooks, all in `src/components/Notebook.tsx` unless said.

- **Text sits on the ruling.** The page-wide ruling could not line up with writing areas that
  start wherever the layout puts them. Ruling now belongs to the writing area itself
  (`.nb-ruled`): drawn at the text's own 32 px line height, scrolling with the text, lifted 6 px
  so the rule runs just under the baseline. Measured from screenshots at 1× and 3×: the gap from
  the bottom of the writing to the rule beneath is the same on every line (1 px with
  descenders, 4 px without; 0 and 3 at 3×).
- **Weather from GPS.** A visit page with no weather asks the device where it is
  (`navigator.geolocation`, six-second limit), falls back to the project's location, and looks
  up the observation nearest the page's time with the existing `weatherAt` (api.weather.gov —
  US only, last 6.5 days). The field stays editable; ↻ asks again.
- **People as project data.** `project_people` (name, company, phone, email; migration 0035,
  applied with Jacob's confirmation) and `src/lib/people.ts`. The Names part of a page picks
  from them; someone new is added once in a four-field row and is there on every page after.
  A page still stores its names as `Name | Company | Email` lines, which is what export takes.
- **Type as it comes; it files itself.** `QuickNote` above the organised notes: one box, the
  page's categories as chips. As words go in, `guessCategory` (`src/lib/noteSort.ts`) lights
  the category they point at — the heading's own words, plus the vocabulary of site, structure,
  envelope, interior, progress, submittals, payment. Enter files the note there. A chip tapped
  before Enter overrides the guess; tapped after, it moves the last note. Words that point
  nowhere go to a catch-all (the page's "Additional Notes", or a "General" category made when
  first needed and removed if emptied). The organised outline below stays editable.
- **The table.** `/field-notes` is a table top with three books lying on it — Fn, Mn, Ob, three
  colours — leading to field notes, meeting notes, and the observations list.
- **Paper.** Ruled, grid, dots or blank, per book, from the corner menu; kept per device
  (`cazen.pref.notebookPaper.<kind>`). It applies to the writing lines, not the whole sheet.

Verified: `checks/notes.test.ts` (16 cases: guesses, filing, moving, the catch-all);
`checks/t_notebook.py` on desk and phone with a mocked location and weather service — weather
filled from the device's coordinates, two people added and offered again on the next page, four
notes filed by their words, the last one moved by tapping a category, paper cycling through all
four. Not verified on the iPhone: the location prompt, and how the quick box feels to type in.

---

# Checkpoint — 2026-11-19, 13:10 CST

**Proposal requests, answered.** Each PR in the change register now carries, on its own line,
the contractor's price, the owner's decision (awaiting / approved / not accepted) and the change
order it is rolled into, chosen from the project's change orders. A strip above the register
says where the PRs stand in money: awaiting a price, priced and awaiting a decision, approved
but not yet in a change order, and in change orders. A change order's row totals the PRs it
covers. An approved PR with no change order is flagged.

- No schema change: price and decision are `pr.price` and `pr.decision` in the PR's own
  `issued_forms.values`; the link is the existing `issued_form_links` (`coverWith` / `uncover`),
  now also reachable from the PR's side. `prPrice`, `prDecision`, `setPrResponse`, `prStanding`
  in `src/lib/issued.ts`; `PrResponse` in `src/pages/CaLogs.tsx`.
- Not done: the price does not yet flow into the pay application's change-order lines or the
  contract sum — those are still entered on the pay application.

Verified with `checks/t_pr.py`: price two PRs (one a credit), approve one, decline one, roll the
approved one into CO-001; the strip and the CO row follow at each step.

---

# Checkpoint — 2026-11-19, 12:50 CST

**Notebooks, to Jacob's drawn layout.** He marked up a screenshot: the menu area is called
*Notebooks*; a book opens as a borderless full-screen page; one page per day or meeting, laid
out as — day and weather top left, names top right, then typed notes | sketch | documentation
photos over observations. He also asked for the binder holes to go, and for *New page* to live
in a collapsible corner menu like the phone's.

- `Page` in `src/components/Notebook.tsx` is a CSS grid in those areas (`.nb-page`), filling the
  screen; each part scrolls inside itself. Below 760 px it reads top to bottom instead. A
  meeting page is head | names over notes | sketch.
- Typed notes are one outline field with the existing `OutlineTools` (promote, demote, bullet,
  number, bold, italic, underline, caps), starting from the template's headings. The
  category-per-box editor from the previous checkpoint is gone; `parseSections` /
  `writeSections` remain in `visits.ts`, unused.
- Sketch opens the pad full screen. Photos are a gallery: thumbnails with their labels, a
  click-through viewer with previous/next, *Take a photo* and *Library*; a photograph just taken
  opens with its label box focused. Labels are `site_visits.photo_labels` (path → text).
- Observations use the same `ObservationForm` as the sheets and the Observations list, opened
  over the page, dated to the page's day. The Documentation | Observation camera slide from the
  previous checkpoint is removed — each part now has its own way in.
- Names is `site_visits.names`, one to a line, carried forward from the last page and exported
  as participants.
- `BookMenu`: the ensō in the corner opens to New page, Contents, Back, Forward, Close, and
  puts itself away.
- Migration `0034_notebook_names_and_photo_labels` (two nullable/defaulted columns) applied to
  production with Jacob's confirmation.

Verified with `checks/t_notebook.py` on desk and phone: paper flush to all four screen edges;
the five parts present (three for a meeting); names, typed notes, two labelled photos and an
observation saved; label box focused after a photo; gallery steps between photos; export
carries notes, observation and names. Not verified on the iPhone or with a real camera.

---

# Checkpoint — 2026-11-19, 12:10 CST

**Field notes is a notebook.** Jacob's direction, replacing the four-zone visit screen built two
hours earlier: field notes should feel like opening a small notebook and recording by sketch or
typing, with categories already on the page; the report in its title block is something the book
exports, not how it is used; a quick switch between *documentation* and *observation* that then
opens the camera; a meeting-notes book that is the same thing without photographs or
observations; and the menu item as a book you open and flip through, full screen.

- `/field-notes` is a shelf with two closed books (`Shelf`). Opening one is `Notebook`
  (`src/components/Notebook.tsx`), full screen: a contents page, then a ruled page a visit or a
  meeting, turned with the arrows in the bar, the arrow keys, or from the contents. Pages turn
  with a short 3-D flip (off under reduced motion).
- A page's typed notes are categories — heading and lines — from the firm's template starters
  (`fr.observations` for a visit, `mn.notes` for a meeting). They are stored as the same outline
  text the templates use (`parseSections` / `writeSections` in `src/lib/visits.ts`), so export
  needs no conversion. Categories can be renamed and added.
- The camera sits at the corner of a visit page behind a two-way slide, Documentation |
  Observation, which stays where it was left. Documentation adds the photograph to the page;
  Observation asks one thing — what does it show — and keeps it as an observation on that day
  (left blank, it is kept as a plain photograph).
- Sketch opens the existing pad full screen. *Make the field report* / *Make the meeting notes*
  opens the template form filled from the page.
- `site_visits` gained `kind` ('visit' | 'meeting') in migration 0033 before it was ever applied.
  `SiteVisits.tsx` (the four-zone screen) is removed.
- **Migration 0033 was applied to production on 2026-11-19 at about 10:13 CST**, with Jacob's
  confirmation, after two earlier prompts timed out. Checked in the database: 15 columns, row
  level security on, `member_rows` on `is_member(project_id)`, no rows. The books fall back to
  the old list page (`Book` → `Reports`) only on a database without the table.

**Panning and zooming stopped dropping frames.** Three causes in `src/lib/pdf/zoomPan.ts`: a
React re-render of the whole viewer per wheel notch (zoom state now follows 140 ms after the
movement), a layout read per pointer event (`getBoundingClientRect` after the transform write;
the box is now measured on resize), and a sharpen that kept drawing after the hand moved again
(cancelled through `View.onMove`). `checks/t_frames.py`, hatch-heavy sheet, quarter CPU: pan 94
of 306 frames dropped → 5 of 334; zoom out 91 of 141 → 5 of 122; zoom in unchanged, about 21 of
230, cause not found.

Verified: `checks/t_notebook.py` on desk and phone — shelf, new page, categories, typed notes
saved as outline text, a documentation photo, an observation photo with its note, export filled
with both, contents line, and the meeting book with no camera and no photo sections.

Not verified: any of it on the iPhone; the camera slide with a real camera. Pages still need a
signal to be created and photographs still upload at the moment they are taken.

---

# Checkpoint — 2026-11-19, 11:20 CST

**Zooming a dense sheet no longer blanks it.** Jacob reported C-101 going white for a second or
two on every zoom. Cause, in `src/lib/pdf/zoomPan.ts`: `usePageRender` re-drew the *whole page*
on every zoom change, and resizing a canvas empties it — so each step wiped the sheet and spent
seconds redrawing all of it, hatching and all, even when the new size was identical to the old.
Now the whole page is drawn once, at 1.5× what the screen needs at 100%, and not again for zoom.
Sharpness when zoomed in is the detail layer's alone; it draws only what is on screen, off
screen, and is swapped in whole, so the picture goes from soft to sharp and is never taken away.

Measured with `checks/t_zoom.py` on a D-size sheet of 26,880 hatch lines at a quarter CPU speed,
three zoom steps: the drawing was missing from the page for 2.1 s, 4.3 s and 1.9 s before, and
0 ms after. Longest frozen frame 947 ms → 436 ms. Time until the zoomed view is sharp is about
the same (1.5–1.8 s at that throttle) — that is pdf.js walking every hatch line, and is the next
thing to attack if it still feels slow on the device (a pre-rasterised tile pyramid for dense
sheets is the known answer). Not measured on C-101 itself or on the iPhone.

**Markup: Delete, and no more keep/scratch switch.** Delete or Backspace removes the selected
markup (Backspace used to go back a sheet). The bookmark toggle is gone; everything drawn is
kept, and leaving markup asks once in a bar at the foot — Keep / Discard — with Undo after a
discard or a delete (also Ctrl/Cmd+Z). `checks/t_markup.py`.

---

# Checkpoint — 2026-11-19, 10:35 CST

Two requests from Jacob after the first check-in, both shipped to `main`.

**The contractor's schedule, read from a PDF — scanned or not** (`7`th commit of the day).
*Read from a PDF* on the schedule page. A printed PDF's words are read with pdf.js; a scanned
page is drawn at 250 dpi and read by Tesseract in the browser (`src/lib/pdf/scheduleText.ts`),
its files served from the app's own address under `ocr/` and fetched only when a scan is opened —
they are not put on a phone ahead of time. `src/lib/scheduleRead.ts` turns lines into
activities: the first two dates are start and finish; ID, duration and percent come off the
name; a line of words above activities is a heading; in a scan, O/l/S/B are mended inside
date-shaped tokens only. Everything is previewed and editable before it is kept. A row whose
name is already in the schedule updates that activity, so next month's issue keeps its ties.

**Tying activities to pay lines by name.** Contractors do not schedule by their own pay lines,
so `suggestLines` matches on shared words with the trades' other names counted as the same
(drywall / gypsum board, mechanical / HVAC, footings / foundations). Offered in the import
preview and, for activities already there, from one link. The Covers column names the line.

**A field report begins as a site visit.** *New field report* starts a visit and opens it as one
page in four parts: sketch pad, typed notes beginning with the template's headings (the
`starter` of `fr.notes`), site photos, and that day's observations. Four on screen when wide,
one at a time behind a row of four on a phone. The list shows each visit as a page with cover
photo, day and time. *Write the field report* opens the form filled from the visit.
`src/lib/visits.ts`, `src/components/SiteVisits.tsx`, migration `0033_site_visits.sql`.

- A visit's observations are the ones seen on its day — no link table, so two visits on one day
  share them.
- **Migration 0033 is not applied to production.** The database asked for confirmation and none
  came. Until it is applied the Field reports page is exactly what it was (`VisitsNotSetUp`).

Verified: `checks/schedule.test.ts` (15 cases); `t_sched.py` reads a synthetic scan (skewed,
blurred, speckled, with bars) end to end — 11 activities, 3 headings, every date right, 7 tied;
`t_visit.py` runs a visit on desk and phone, and `t_visit.py missing` the fallback.

Not verified: a real contractor's scan; anything on the iPhone.

Found and not done: a visit is not kept offline (no outbox job yet); photographs still need a
signal at the moment they are taken (`keepPhoto` uploads first); the report written from a visit
is not linked back to it (`issued_id` is there for it); weather is typed, not looked up.

---

# Checkpoint — 2026-11-19, 09:40 CST

First stretch of the push toward a pilot-ready app. Jacob's direction for this push: site-visit
flow, polish of what exists, and desk paperwork; ship straight to `main`; additive schema changes
may go straight to production, anything that alters existing data waits for his OK; he tests on
the device at a couple of check-ins. No schema changes were needed in this stretch and nothing
was written to the production database.

## What changed (commits `1f43496` → `HEAD`, five commits)

**CAzen opens with no signal.** The largest gap found. "Field mode" held a project's rows and
drawings on the device, but the app itself was never there: no service worker, and the firm, the
project list and the sheet list came only from the network. A project taken to the field could
be read only in a tab that was already open.

- `vite.config.ts` writes `sw.js` at build time (it needs the hashed file names). The page is
  asked for network-first with a three-second limit, then from the device; everything else is
  fingerprinted and comes from the device. Old caches are dropped on activate.
- `storedSession()` in `src/lib/supabase.ts` reads the saved session without asking the server.
  supabase-js retries a refresh for up to thirty seconds offline and then answers "nobody"; the
  app now opens on the saved session and the library's answer replaces it. A sign-out still
  signs out, and clears what was remembered.
- `src/lib/remembered.ts`: the firm (`cazen.kept.firms`) and the project list
  (`cazen.kept.projects.<firm>`) are shown from the last good answer and refreshed behind it.
  This also takes two round trips off every ordinary start.
- `localCurrentSheets` / `localSheetRevisions` in `src/lib/sheets.ts` work the current set out
  from the field copy the same way the `current_sheets` view does. The Drawings list shows the
  device's copy at once and the server's when it answers, so one bar that never delivers is no
  worse than none.
- On a phone, "Take to the field" lived under Edit, and Edit is hidden on a phone. Each project
  in the list now carries it, and says when it is on the device.

**A punch walk without the back-and-forth.**

- On a phone, Observations and Meeting notes could not be reached at all. Field notes now opens
  on Observations (`/field-notes` with no part named), with the three parts as a row across the
  top wherever there is no sidebar.
- *Keep and add another* leaves the form open with type, area, trade and day still set. Enter in
  the title keeps it. Areas and trades already used on the project are offered. The type last
  used is remembered per device.
- The camera tile opened the camera and nothing else; *Library* sits beside it for photographs
  already taken.
- The corner mark no longer covers the last thing on a page; selects outside form blocks are
  drawn like the fields beside them.

**First screen 275 kB instead of 1,559 kB.** Pages are fetched when first opened
(`page()` in `src/App.tsx`); a page asked for by a stale copy after a release reloads once. The
service worker still puts everything on the device.

**A contract can be set up from the app.** A project with no contract showed "No contract set up
for this project yet" and nothing to press — the eight applications in the database had been put
there by hand. `ContractSetup` takes contractor, sum and retainage, and the schedule of values
is pasted from a spreadsheet or G703, read (`src/lib/sovPaste.ts`), shown with its total against
the contract sum, and kept in one request (`createContract`).

**Small things.** The submittal form ran off the right edge of a phone (`1fr` → `minmax(0, 1fr)`).
"1 current sheets".

## How it was verified

A harness now lives in `checks/`: the built app in headless Chrome at iPhone size (402×874 @3×)
with every Supabase request answered from fixtures, so nothing touches production.

- `t_offline.py` — load, cut the network, reload cold: project list in 0.14 s.
- `t_field.py` — take a project to the field from the phone list, cut the network, reload, open
  the project, the sheet list, and the sheet itself drawn from the device.
- `t_obs.py` — phone menu → Field notes lands on Observations; three observations kept in a row
  offline, listed at once, zero requests while offline, three sent when the signal returns; last
  type remembered.
- `t_pay.py` — paste a schedule, see the mismatch and the match against the contract sum, set
  up; the contract and four lines sent with the right figures.
- `sov.test.ts` — twelve cases for the schedule reader.
- A sweep of nine pages at phone width for anything running off the screen: only the submittal
  form, now fixed.

**Not verified, and only the device can:** that iOS keeps the service worker and field copy for
a home-screen app across a cold launch with no signal; the Camera and Library tiles on iOS; how
Keep and add another feels with the on-screen keyboard.

## Found and not yet done

- Observations and the pad read the network first when the device claims to be online; on a weak
  signal they wait on it. Drawings no longer do.
- Photographs taken offline: the path is cached, but the upload queue was not exercised here.
- Search across sheets is a server function and does nothing offline; `sheetText` is in the
  field copy and could answer it.
- The three open wishlist entries (contracts tabs, G702/G703, project manual) describe work that
  is built; their status in Requests & issues still reads "planned".
- Submittal register, resubmittals and consultant routing remain the largest unbuilt piece.
- No way to add a second contract to a project from the app (the set-up shows only when there
  is none).

---

# Checkpoint — 2026-11-19, 08:40 CST

Written at the point of handing the work over to Fable for a clean-up pass.

## Where it stands

The app is live, deployed, and in daily-usable shape across every area the executive summary
listed as core, including several it still shows as planned. 111 commits, ~16,300 lines of
TypeScript across 94 files, 32 database migrations, 33 tables and 10 database functions.

**Repository:** `AMRJacob/cazen` · **Live at:** GitHub Pages, built on every push to `main`
(CI build check plus a Pages deploy workflow) · **Backend:** Supabase (Postgres, Auth,
Realtime) · **File storage:** Cloudflare R2 · **Stack:** React 19 + TypeScript, Vite,
react-router, pdf.js + pdf-lib, perfect-freehand, Leaflet.

## History at a glance

| Day | Commits | What it was |
| --- | --- | --- |
| 2026-10-29 | 19 | Scaffold, schema, sign-in, projects, drawing upload with revision history, firms, CA logs, submittal covers |
| 2026-11-02 to 11-04 | 10 | Templates, firm branding, project folders, R2 storage, delete/archive, project location |
| 2026-11-17 | 13 | Sets and revisions, markups, punch list as a document, full-screen viewer, app icons |
| 2026-11-18 | 69 | Project manual, change documents, pay applications, observations and photos, construction schedule, contract library, the note pad, and the whole ink engine |

## What is built, area by area

**Drawings.** Sets uploaded in rounds, each with a name, date and revision mark; the name *is*
the revision label. Sheets split out of the set PDF with sheet numbers detected; the cover
comes in with its drawings as one event. Earlier revisions stay viewable and the set can be
read as of any date (`sheets_as_of`). Title block templates read number, title, revision mark
and the date on the sheet, one layout per consultant. Sheets sort by discipline order (firm
default, per-project override), can be filed somewhere other than where their number puts
them, and renamed after upload. Full-text search across every sheet (`search_sheets`). Sheet
numbers on a drawing link to that sheet, and links can also be drawn by hand. Zooming redraws
the sheet rather than stretching it; the sheet moves by transform, not by scrolling. Trades
show in the sheet list; columns are resizable. The index follows you, folds up, and lets a
sheet's name be fixed in place. A phone is told when the drawings it holds have been overtaken.

**Project manual.** Kept the way the drawings are kept — uploaded, split by CSI section number,
revisioned, searchable (`search_specs`). The splitter can be told where section numbers live,
reads footers to say whether a section arrived whole, treats END OF SECTION as the boundary,
and knows a cross-reference is not a section. Page-number reading scrubs dates and job numbers
first, and the checks never claim a page is missing from absent evidence — that was a real bug
and the fix was to make silence mean silence. Preview steps through pages with arrow buttons.

**Markups.** One tool for everything drawn on a sheet: freehand, arrows, boxes, revision clouds,
notes, dimensions, five colours, as a palette that can be moved where you want (a left rail on
desktop). Markups belong to the sheet, not the revision they were drawn on, so they survive a
reissue; the revision is kept as provenance, older marks are shown as older, and they can be
brought forward once checked. Scale is set per sheet by drawing along something of known
length, and every dimension reads from it. Measuring lands on the lines because the lines come
from the file. Anyone on the project may draw or retype a note; only the author may remove one.

**Punch list.** A document in its own right, not a kind of markup — numbered items with status,
trade, and a reference to the sheet and the rectangle of it they concern, so the document
carries a clip of the drawing beside each item. On a sheet they are a layer that turns on and
off.

**Field notes.** Its own section of the sidebar, in three parts:

- *Reports* — field reports and meeting notes, generated from the observations recorded against
  them, with photo pages. Meeting notes are their own document; roman sub-items line up.
- *Observations* — captured where they were seen, offline-first, with photographs (shrunk to a
  2000px JPEG on the way in), trades, and pins placed on the sheet. Three views: everything,
  one visit, or the punch list. Numbering is server-side and signed-in only.
- *Pads* — infinite-canvas note pads you write on with the Apple Pencil, saved as marks, live
  across devices through Supabase Realtime, and readable beside a form while typing the
  document up from them.

**Pay applications.** New application with a date and an editable auto number; the schedule of
values carries forward; this period entered against it; arithmetic checked against a real
application (eight of Jacob's own are in the database). Laid out graphically like the AIA G702,
with the G703 fitted to the screen. Stored material from the previous period is tracked so it
can be seen whether that work moved into work completed. Title lines can be added as you go,
for change orders. Retainage as milestone steps. A change order approved after the period end
no longer contradicts the contract sum — line 2 and the summary net are the same sum by
construction.

**Construction schedule.** Activities linked many-to-many to schedule-of-values lines, drawn as
a Gantt, with a comparison that expresses time and money as percentages of the same thing, so
the schedule can be read against a pay application.

**Change documents.** A register of what was issued and what it covers, including documents
issued but never filed. An ASI is an ASI whether or not it came with a cover page. Titles that
read. Numbers that aren't set numbers.

**Documents and forms.** Field reports, ASIs, PRs, RFI responses, CCDs — auto-numbered,
autofilled with override, CSI suggestions while typing, cover sheet joined to attachments as
one PDF. Form templates per type, startable from the firm's existing PDFs, with an outline
toolbar (promote, demote, bullet, number, bold, italic, underline, caps) and a renderer that
handles italics via oblique fonts and underline as a drawn rule. Headings come from position;
empty ones don't print. A downloaded set is named for the job, the day, and what it is.

**Contract library.** Tabs per contract kind; executed documents locked; the owner–contractor
tab shows contract sum plus change orders.

**Submittals.** Cover sheet with the firm's action stamp, spec section and division suggested.

**Field mode.** Take a project to the field and bring the changes back — an offline store, an
outbox, and a download path.

**Firm and settings.** One firm per deployment, branding editable (logo, letterhead, accent
colour, colours read from the logo). Form templates moved into Settings. Requests and issues
list with "Suggest or report" in the sidebar, which holds the wishlist. Project location with
address search, a map pin and Open in Maps. Weather lookup. Delete a set or revision, archive
or delete a project (admins only), daily project data backup to the project folder.

**Navigation.** The CAzen ensō is the menu: on a phone it opens a tab bar reading Drawings,
Project manual, Field notes, then gets out of the way. The page heading and the project
dropdown are the way back to the project list. Sidebar in order: project selection, documents,
field notes, settings.

## Data model

32 migrations, `0001_init` through `0032_pad_rule_ink`. Tables: firms, firm_members, projects,
sheets, current_sheets, sheet_revisions, sheet_text, sheet_links, sheet_markups, spec_sections,
current_specs, spec_revisions, spec_text, documents, doc_templates, templates,
titleblock_templates, issued_forms, issued_form_links, issuances, contract_documents, pay_apps,
pay_app_lines, pay_contracts, sov_lines, retainage_steps, schedule_activities,
schedule_activity_lines, observations, observation_types, note_pads, pad_marks, feedback.

Functions: `create_firm`, `join_firm`, `create_project`, `archive_project`, `delete_revision`,
`delete_issuance`, `search_sheets`, `search_specs`, `sheets_as_of`, `number_observation`.

Row-level security throughout, on project membership (`is_member(project_id)`). Realtime is on
for pads and marks.

## Conventions and decisions worth keeping

- **Money is formatted in one place.** `src/lib/money.ts` — `NOTHING = '—'` for absence, cents
  only when there are cents, and a `Money` component that pads whole figures with an invisible
  `.00` so decimal points line up down a column. Jacob's standing dislike of `$0.00`
  everywhere is the reason this exists.
- **No dummy or test records in the production database.** Everything written there is either
  real project data or nothing.
- **Optimistic writes.** Anything drawn or recorded appears immediately with a client-chosen
  UUID and reconciles afterwards; nothing waits on the database to show up.
- **Offline-first where it is used in the field** — observations, pads, field copies.
- **TypeScript with `erasableSyntaxOnly`; the React Compiler is on**, so refs are never written
  during render.
- **Checks never claim from absent evidence.** If a footer can't be read, the manual splitter
  says nothing rather than reporting a missing page.
- Repository on Jacob's personal GitHub; app on GitHub Pages; backend on Supabase; files on
  Cloudflare R2 inside the free allowance with a 9.5 GB cap, copies written to each project's
  CA folder.
- The architect uploads contractor submittals and RFIs for now; outside logins come later.
- Wishlist and bug reports live in the app, Settings → Requests & issues.
- Every commit ends with the Claude attribution and session lines.

## The note pad, and what it cost

Worth recording, because the same mistake was made four times and the evidence to catch it was
sitting in the database the whole while. The pen "wasn't drawing", and each diagnosis was wrong
until the last:

1. `touch-action` on child elements — real, but not the cause.
2. `onPointerLeave` combined with `setPointerCapture`. React fires leave on the whole ancestor
   chain when capture emits boundary events with a null `relatedTarget`, so strokes died three
   to five samples in. Removing the handler took stroke lengths from 5 points to 827.
3. The actual original cause: ink width was being quantised to a fixed quarter. At base 0.003
   and a constant Apple Pencil pressure of 0.24, the width came to 0.002136 and
   `Math.round(0.002136 * 4) / 4` is zero. **Every pressure-bearing stroke had been drawn at
   zero width since the pad was built.**
4. Then ink at 0.31 CSS pixels, because the home view zoomed to fit about three page widths.

What settled it each time was the saved stroke data — point counts, and a constant
`avg_pressure` of 0.240 — not reasoning about the input layer. The lesson, written down because
it was paid for: **when something drawn is wrong, read what was saved.**

The ink engine that came out of it:

- Two canvases, not SVG. Adding a path to an SVG layer holding thousands of points makes the
  browser rebuild its picture of the whole layer, which on a phone is long enough to watch —
  that was the blinking. One canvas holds what has been written and is added to a stroke at a
  time; the other holds the stroke under the nib. Verified: laying a stroke down leaves every
  other stroke's pixels byte-identical.
- The stroke in progress goes straight to the canvas. Routing a pen's 120+ points a second
  through React state was the lag.
- Stroke outlines are cached at the zoom they were built at, so a pan moves the canvas under
  them instead of rebuilding them: a 300-stroke page went from ~50ms a frame to inside one.
- Only the ink's own area is cleared each frame, not the canvas — clearing a screenful at 3×
  density sixty times a second to show one line was handing the compositor everything.
- The frame's position is measured once a stroke, not once a sample; a stroke grows in place
  instead of being copied per sample.
- Ink is a filled outline (perfect-freehand), so it swells under pressure and tapers on lift.
  Flow wanders slowly along the stroke. Pencil is filled with its own colour full of holes, so
  the paper's tooth shows through — graphite sits on the high points of a sheet. Punching the
  tooth out of the drawing instead bit through the ruling and through anything crossing
  underneath, so it is a pattern fill; verified a broad pencil stroke over existing ink and a
  ruled line takes nothing from either.
- Imperfections are seeded from the mark, so a stroke looks the same every redraw and nothing
  crawls when panning, and the mark is named before it is drawn so the wet ink and the saved
  ink are the same ink.
- The stroke is drawn about 18ms past its last known point along the line it is travelling, to
  cover the browser-to-display latency that can't be removed. The reach is cut by how sharply
  the stroke turns, and the guess is never saved.

**The hand.** One rule, in `src/lib/ink.ts` as `isHandContact` so it can be tested rather than
guessed at — it was got wrong more than once and the cost each time was writing that wouldn't
write or a page that wouldn't move. A contact is hand if it is palm-sized (>45px across) or if
it lands while the pen is writing or has only just stopped (300ms). A small contact joining a
gesture already under way is a second finger whatever the pen was doing. The question is asked
when the contact lands and the answer kept while it is down. Thirteen cases are checked,
including a device that reports no contact size at all. The earlier version of this rule — any
touch within 1200ms of a pen event, with a pen pointermove pushing the clock along — is what
killed panning and pinching after writing.

## How this work was verified

Numerically or in a real browser, not by eye alone: the money and percent formatters; the
change-order summary split; pay-app arithmetic against a real application; schedule comparison;
sixteen manual footer layouts read and five non-page footers correctly returning none; eight
outline-emphasis round trips; pinch-zoom holding the point under the fingers to the pixel at
five zoom levels; ink width across every nib at pressure 0 to 1; ruling contrast against paper
and ink; stroke isolation and the palm shield driven through a headless browser at 3× device
pixel ratio; and frame timing under 6× CPU throttling.

## Open items

- Firm sign-off on storing project documents in Supabase.
- AMR letterhead PDF, if a background letterhead is wanted.
- A pilot project.
- Relationship to ACC/BIM360 — standalone, or eventually pull sheets from ACC.
- Cloudflare R2 remains a prototype setup (see `docs/SETUP.md`); the move to paid R2 storage is
  the decision if the app is adopted.
- Submittal register, resubmittals and consultant routing are not built.
- AI access to project content is not built.
- 67 lint findings remain, all React Compiler advisories of the same families (purity on event
  handlers defined in the component body, ref writes from handlers, export shape) rather than
  defects.
- The 18ms ink prediction is the one thing in the pad best judged on the device; it is a single
  constant in `src/lib/nib.ts`.

## 2026-11-24 — Round down ignores the cents
- A "round down" override now drops the cents whatever they are ($1,488.99 → $1,488), including on deductions (−$1.25 → −$1); "round up" mirrors it.
- The scheduled-value choice in the read window says plainly what each button does ("Change CAzen to the PDF's values" / "Leave CAzen's values as they are"), and the changed lines are listed open with "CAzen has" / "PDF shows" headings.

## 2026-11-24 — Whose difference is it
- Every reason a pay application differs from the contractor's PDF now carries a tag saying whose it is: the contractor's figures, the PDF or its reading, entered in CAzen, rounding practice, or the contractor or CAzen.
- The contractor's cover sheet is checked against itself (1 + 2 = 3, 4 − 5 = 6, 6 − 7 = 8, 3 − 6 = 9, the change order summary against line 2, lines 3–5 against the G703 totals). Where one figure alone breaks its sums, it is named with what the PDF's other figures give — a misread or a typo (UCA application 6's line 1 read as $8 is caught this way). Otherwise the failing sums are shown as the contractor's arithmetic.
- Dates are checked: the PDF's period against the application's, and applications sharing a period end. A PDF read before dates were read can have its period read now ("Read the period from the PDF"); "Use the PDF's period and date" sets them on the application when the person chooses to.
- The Summary table marks an application whose period end is the same as another's.
- "Against the contractor's PDF" cut down to one table: a short heading per cause, one short factual line at most, then the figures (PDF | CAzen | difference). The "whose" tags and the long explanations are gone; the reasons are left to the person.

## 2026-11-24 — Scheduled values per application; change orders as a plain total
- Migration 0052 (applied): `pay_app_lines.scheduled`. Each application starts from the previous application's scheduled values; a value set on an application carries to the ones after it and never changes the ones before.
- Column C shows the PDF's difference under the value ("PDF −$75,000") — click to take it on this application; right-click for the PDF's value, a typed value, or back to the carried one. A value set on the application is shown in burnt orange. Draft applications only.
- The read window's choice is now "Use the PDF's values on this application" / "Keep the carried values"; the "Scheduled value" group on the comparison has the same button for all its lines.
- A line that first appears on a later application is added at $0 with its value on that application.
- A line CAzen has a value on that the PDF's lines don't include is flagged "not on PDF".
- Change orders: line 2 is the total of the change order lines on that application; approval dates no longer decide anything. The summary's "this month" is the change from the previous application. The dates check is gone.
- Money moved between lines (migration 0053, applied: `pay_apps.moves`): right-click a scheduled value that changed on this application → "Show the line it moved to…" (or "came from"), then click that line. Both cells carry a note ("→ line 78 $25,000 ✕"), and the application lists its moves above the sheet; ✕ undoes one. The amount is what's left unaccounted on the two lines. An explanation only — no figure is worked out from it — so it works on certified applications too.
- Change upload, project manual pages: right-click a page → "Split to a new section". One page starts a new section there; several chosen pages become a section of their own. The new section asks for its number; "Join to the one above" puts it back.
- Moves: the menu says "Moved to a different line…" / "Moved from a different line…", and the notes read "moved to …" / "moved from …". Linked rows are tinted whole: yellow while some of a linked line's change is still unaccounted for, green once every line in the linked group comes to the PDF's value. Linking is only on the scheduled value.
- Moves: the amount defaults to all of the line's change still unlinked and can be changed in the bar before clicking the other line. Each note shows the other line's total with its moves counted, against the PDF's value ("line 7 total $2,734 of $4,000 (−$1,266)", or ✓). Green only when every line in the linked group totals the PDF's value.

## 2026-11-24 — Each application's schedule from its own PDF; Schedule changes list
- Reading a PDF onto an application sets every line's scheduled value on that application to the PDF's ($0 for a line it doesn't list). The read window no longer asks.
- A PDF can be read onto a certified application: it takes the scheduled values and the comparison only; what was billed and certified stays ("Check this application against the PDF").
- Summary tab: "Take the scheduled values from the PDFs" applies the PDFs already read to their applications.
- An application with no PDF shows blank scheduled-value cells (the previous value greyed in) to type its own; the figures use the previous value until then. Scheduled values can be set on any application, certified or not.
- "Schedule changes" card on each application after the first: every line whose value differs from the previous application — previous, this, change, net — and where each change went: "Moved to…"/"Came from…" with the amount (whole change by default, editable), then "Moved here" on the other line; ✕ undoes. Rows (and the sheet's rows) yellow until accounted for, green when every linked line comes to its value. The move notes in the sheet cells are gone.
- A PDF row that is a heading in CAzen but carries figures (UCA's "Balance of Work" on applications 1–4, before Kinco broke it out) comes in as a line item, with its figures and its value on that application; the read window says so.
- Scheduled values from a PDF: a line the PDF doesn't list is $0 on that application only when the lines read add up to the PDF's grand total; otherwise it's left as it was, so a row the reader missed isn't zeroed.
- Schedule changes: while linking a line, "every line that went up" (or down) spreads it over all the lines that went the other way, each taking what's left of its own change until the amount is used — for a lump like Balance of Work broken out into trades.
- Read window: a "Scheduled (PDF)" column on every row, so a line read with nothing billed this period (UCA's Balance of Work) visibly came in.
- The Schedule changes card is gone; the same information is in the cells. A changed scheduled value is tinted blue with its change from the previous application under it ("−$25,000") and its links ("→ 78", detail on hover). Right-click → "Moved to a different line…" / "Came from a different line…" opens a bar with the amount (whole change, editable) and "Every line that went up (N)"; click the other line to link. Undo is in the same right-click menu. One summary line above the sheet: how many lines changed, the net, and what's not yet linked.

## 2026-11-24 — Change discipline for several sheets at once
- Drawings → select sheets (Ctrl/Shift-click, or a discipline heading) → right-click → **Change discipline ▸**: the project's disciplines in sheet order, and "Where each one's number puts it". Every selected sheet is filed there; numbers are unchanged, and a sheet whose number already puts it there is stored as filed by its number (no "filed" tag). The discipline all the selected sheets are under is ticked. `fileSheetsUnder` in `sheets.ts`; `checks/t_filed.py`. Test browser only.

## 2026-11-24 — Sheets drawn as pictures: measured, warned about at upload, said in the viewer
Jacob, 16:00: UCA's drawings look pixelated, as CAW's did before the viewer fix; fix site wide; warn at upload when the resolution won't hold at the deepest zoom.
- The viewer fix that made CAW sharp (the detail layer, re-drawing what is on screen from the file's vectors) is in place and used by the sheet viewer. UCA's sheets all have full text layers (none are scans). What the viewer cannot sharpen is linework stored in the file as a picture, as some CAD/MEP exports and flattened PDFs do, or a picture lowered by Reduce. **Not confirmed against UCA's files** — they could not be opened from here.
- `lib/pdf/sharpness.ts` (pure, `checks/sharpness.test.ts`) and `sheetSharpness.ts`: the pictures that take in 15% or more of a sheet are taken as the drawing; their lowest resolution gives the zoom past which one picture pixel is more than one screen pixel on this screen (fit width as the viewer fits it, density capped at 2). The image walker in `shrink.ts` now records drawn height and is exported.
- Upload review: a sheet that will go soft before 800% says "picture 100 dpi · sharp to 280%" under its size, and a notice above lists them, the range, and the dpi 800% would take. It is measured again after Reduce.
- Sheet viewer: zoomed more than 15% past that point, a line under the bar says the drawing is a picture at N dpi and is as sharp as the file allows up to about N%.
- The detail layer now draws at up to 3× density (it was 2×), so iPhones get their full resolution when zoomed; the whole-page canvas stays at 2×.
- `checks/t_soft.py` with `soft_set.pdf` / `soft_sheet.pdf` (`make_soft_set.py`). Test browser only.
## 2026-11-24 — Cover-sheet figures: show where they were read, and read them again
- The reader keeps where on the PDF each G702 figure was read (page and box), in the PDF read (`pdf_read.g702At`).
- In "Against the contractor's PDF", click a cover-sheet row → "Show where $8.00 was read on the PDF": the PDF opens beside the figures at that place with a box around the figure. Drag the box or its corners over the whole figure, "Read the box" (the PDF's own words, or the picture of the box for a scan), then "Use $8,000,000". Several figures in the box are offered one by one. A PDF read before places were kept gets a box on page 1 to drag onto the figure.
- A PDF read before places were kept: "Show where … was read" now reads the PDF again to find the figure ("Finding it on the PDF — reading page 1 of 2…") and puts the box on it, instead of a box in a set place; the places found are kept with the read.

## 2026-11-24 — The PDF's figures first
- With a PDF read, the cover sheet (lines 1–9 and the change order summary) shows the contractor's PDF's figures; CAzen's own arithmetic is the check. A figure CAzen works out differently is outlined red with "CAzen $…" under it and the difference on hover.
- Money linked from a contract line into a change order line (contingency moved into CO 1's lines) is no longer counted in line 2, on that application and those after it: line 2 is the change order lines less what was moved into them. So once the contingency moves are linked, CAzen's line 2 comes to the PDF's.
- The summary line above the sheet says when the change order lines come to more or less than the PDF's line 2.
- Summary: the "scheduled values that aren't the ones on their PDF" notice has "Ignore", which stops showing it for those applications (kept in this browser, per contract).

## 2026-11-24 — Proposal request status beside its subject
Jacob, 16:43 (screenshot of the register's PR rows): hide the price / decision / change-order row under each PR; a status beside the title (pending, approved, rejected); right-click or long press to change it.
- The row under each PR is gone (`PrResponse` removed). A pill after the subject: Pending (grey), Approved (moss), Rejected (red), from `pr.decision` as before.
- Right-click a PR row, or press and hold it on a touch screen (0.5 s, cancelled by moving 8 px), opens Pending / Approved / Rejected and Edit…. Other kinds' right-click still opens Edit.
- The price is still the PR's Cost, set with Edit; a PR goes into a change order from the change order's *Proposal requests* (or its pill on Contracts). The "approved — not in a change order yet" flag went with the row; the strip above the register still counts them.
- `checks/t_pr.py` rewritten: statuses, menu, saved decisions, Edit from the menu, a CO's right-click unchanged, long press by touch. Test browser only.

## 2026-11-24 — Change register: Status column, ASI status, PRs grouped under change orders, PR costs
Jacob, 16:54–16:57: an approved PR can be added to a change order; ASIs need pending / accepted / rejected; adding a PR to a change order makes a heading for that change order, whose document can be uploaded later; cost values on PRs, totalled on the CO; a Status column so the subject can be read.
- **Status column** after Subject. PRs: Pending / Approved / Rejected (`pr.decision`); ASIs: Pending / Accepted / Rejected (`asi.decision`, stored as 'approved' for accepted — `decisionOf`, `decisionLabel`, `setDecision` in `issued.ts`). Right-click or long press opens the menu; other kinds still open Edit.
- **Approved PR → change order**: choosing Approved keeps the menu open on the project's change orders (✓ on the one it is in; clicking it again takes it out) and **New change order**: `startChangeOrder` logs CO-00n with no file and puts the PR in it.
- **Grouping**: a change order is a shaded heading row with the PRs in it listed under it (└), out of their own date place. A change order with no file says "no document yet" and has **Upload change order** (`attachIssuedFile`, filed under 13 Change Orders).
- **PR cost**: typed straight into the Cost cell ("add cost"); saved as `pr.price`; a change order with no cost of its own shows the sum of its PRs (as before), and the totals follow.
- `checks/t_pr.py` rewritten for all of it. Test browser only.

## 2026-11-24 — Change register columns drag into any order
Jacob, 17:01: rearrange the columns by dragging; Status between Type and Subject by default.
- Default order is now Number · Type · Status · Subject · Issued · Cost · Time. Each heading drags (mouse, pen or finger; picked up after 6 px) and drops before or after the heading it is over, shown by a moss edge. The row's links stay last.
- Kept per device (`cazen.pref.changeRegisterColumns`); a stored order is made whole if columns are added later. **Reset columns** appears in the last heading when the order isn't the default.
- Rows, the edit row and both totals rows follow the order (`RegHead`, `TotalRow`, cells keyed by column in `Row`). A PR's indent under its change order now hangs off the Number cell wherever it is.
- `checks/t_regcols.py`; `t_pr.py` updated. Test browser only; dragging by a real finger not driven.

## 2026-11-30 — Corner menus sized to their labels on a desktop
Jacob, 10:42 (screenshot of a notebook's contents menu at a desk: "Duplicate a page", "Group pages", "Delete a page" running into each other): make these menus look right on a desktop, wider if needed.
- From 760 px wide every corner menu — notebook contents, notebook page, Arrange, the sketch pad, the tagging screen — opens to the width its items need (`max-content`, up to the window), each label on one line at 12 px with room either side; the width still slides open where the browser supports `interpolate-size`. Phones keep their fixed bars.
- `checks/t_cornerwide.py` at 1600 and 1024 px: contents 495 px, page 688, Arrange 515, pad 528 — no item overlapping another, none outside its bar, no label overflowing. The tagging screen shares the same styles and was not opened by the check.

## 2026-11-30 — Drawings sharp in the field; double-click zoom; pinch at the edges
Jacob, 15:41: on the CAW job site, A104 (Reflected Ceiling Plan) was very pixelated when zoomed, on his phone; pinch was buggy on the same sheet; click-to-zoom doesn't work on the desktop, only + and −. Fix for all drawings; perhaps don't limit the zoom so the borders don't mess it up.
- **What A104 is:** AMR's own vector sheet (3,056 characters of text in it), so the file was not the limit — the viewer was. On a phone the whole-sheet picture was drawn at 1.5× the fitted size (1134 px across for a D-size sheet) and anything finer came from the detail layer; on a dense sheet that redraw takes seconds on a phone and **was thrown away at every movement of the sheet**, so with a hand on the glass it often never arrived.
- **Whole-sheet picture drawn finer**: once per sheet, at about 12 MP (`BASE_PIXELS`) — 4242 px across for a D-size sheet, 3.7× before — and never less than before. The first steps of zooming need no redraw at all.
- **Detail layer kept, not thrown away** (`useDetailRender` rewritten): it draws the view with half the view again on every side, a quarter-octave finer than needed, and a drawing under way is kept as long as it still covers what is on screen. A drawing already shown stays until a new one is ready (never blanks). Budget shares the 16 MP cap with the whole-sheet picture.
- **Zoom limits**: 10%–4000% (was 25%–800%). While two fingers are down the sheet is no longer pushed back inside its edges (`free`); that push moved the sheet out from under the fingers near a border. It is contained when they lift, and less of the sheet need stay on screen (12%, was 25%).
- **Double-click** zooms 2× at the pointer; Alt or Shift + double-click zooms out. Not on markups (a note's double-click still edits it).
- The upload warning's 800% is now named as the standard it measures against, not the deepest zoom.
- `checks/t_fieldzoom.py` (phone, CPU ÷4, pinch to 7×, nudged every 0.4 s: before — sharp redraw never landed while handled; after — landed at 1.4 s, fine hatch crisp), `checks/t_dblzoom.py` (double-click 1→2→4, Alt back to 2; pinch at the left edge: point under the fingers unmoved), `t_zoom.py 4` (no blanking; sharp in 1.2–1.5 s), `t_markup`, `t_move`, `t_steady`. Test browser only — **not on the iPhone**, where memory is tighter: about 20 MP of canvas in all is within what iOS allows as far as known here, not measured.

## 2026-12-01 — PR drawings and sections held back until the PR is approved
Jacob, 12/01 15:26 (and his first ask of 11/24): PR drawings are preliminary until approved; turn unapproved PR sheets off until they are approved as a change.
- `lib/prHold.ts`. A PR uploaded with sheets or sections is one issuance tied to its register entry (`issued_forms.issuance_id`); its status (`pr.decision`) decides its revisions:
  - **Approved** — ordinary revisions, current like any other.
  - **Pending** (no status set counts as pending) — held back: each sheet shows its revision from before the PR; a sheet that exists only in the PR is not listed.
  - **Rejected** — never current, whatever the switch says.
- **Pending PRs (n)** switch on Drawings and on the Project Manual, shown when a pending PR is holding anything back; on, the PR's revisions are shown with a dashed *pending* tag. Remembered per device (`cazen.pref.showPendingPRs`), shared by both pages.
- Nothing stored changes and the server's `current_sheets` / `current_specs` views are untouched: the holds are applied in the app over them. The PR's revisions stay in its set and in each sheet's history. With no signal, the last known PR statuses (kept on the device) are used.
- **UCA today**: PR 1–4 are all linked and all pending — 53 sheet revisions and 3 manual sections drop back to their earlier revisions until each PR is marked Approved.
- The PR's value is the Cost cell in the change register (built 11/24).
- `checks/t_prhold.py` (Drawings): pending held back, switch on shows both marked, remembered after reload, rejected hidden with no switch, approved ordinary. The Project Manual uses the same code and was **not driven** in the test browser.

## 2026-12-01 — Delete from the change register's right-click menu
Jacob, 15:39: two PR documents where there should be one; a right-click menu on Change Documents with Delete.
- **What the two are** (read-only): Westrock Landing has two "PR #01" entries on the same set of sheets (issued 04/22/2026), one with its PDF and one with no file. How the second was made is not established.
- Right-click (or press and hold) **any** row now opens the menu: PR / ASI status where it applies, the change order choice for an approved PR, **Edit…**, and for project admins **Delete…**. Delete asks in the menu, saying what goes with it — its PDF, that the sheets it came with stay in Drawings, that a change order's PRs become loose or a PR leaves its change order — then `deleteIssued` removes the entry's links, the entry, and its PDF unless another entry points at the same file. A delete the database refuses (not an admin) says so.
- `checks/t_regdelete.py`: RFI menu, Cancel keeps it, a duplicate PR deleted with its PDF and its twin kept, a change order deleted and its PR loose again, a member sees no Delete. Test browser only.

## 2026-12-01 — Change register edits were never saved: the missing update rule
Jacob, 15:49: a cost pasted into CAW's PR #01 "just disappears"; wants click, paste or type (with or without $), click out, saved.
- **Cause**: `issued_forms` has had read, insert and (admin) delete rules since 0006/0011, **never an update rule**. Every change to an existing register entry — the PR Cost cell, PR/ASI status, Edit (number, subject, date, cost, time), a change order's PDF added later, the PR ↔ change-order fields kept in values — was refused by the database with no error and no row, which the app took for success; the reload then showed the old value. Confirmed in production: no PR or ASI on any project has a status or price stored. The test browser's stand-in doesn't enforce row rules, which is why the checks passed.
- **Migration `0058_issued_forms_update.sql`** (members may update entries on their projects; one policy, no rows changed) — refused from this session at first; **applied 12/01 ~16:00 CST with Jacob's OK**, confirmed in pg_policies.
- **App**: every update to a register entry now asks the row back (`updateEntry`); a refused save shows "This change could not be saved: the database did not allow it. Nothing was changed." instead of vanishing.
- Pasting works as typed: "$12,345.00", "$ 12,345", "(1,200.00)", "USD 9,999.99" all read correctly; clicking out of the cell saves (it already did — the save was what failed).
- `checks/t_prcost.py`: paste then click away, once with the update refused (message shown) and once allowed (saved, $12,345 shown).

## 2026-12-01 — Upload a change document's sheets from Change Documents; Edit's errors shown in the row
Jacob, 15:52: adding a change document on Change Documents should allow uploading its sheets there as a set. 15:54: can't click Save after changes to PR #01.
- **Upload sheets** on any register row whose kind has sets (addendum, ASI, PR, CCD, change order) and no sheets yet; also in the right-click menu. The upload screen (the app-wide one, carrying on in the corner) opens set to that document — kind, number, date, subject — and on save the set is **filed under the existing entry** (`fileUnderEntry`: its `issuance_id`, and the cover as its PDF if it had none) instead of a second entry being made (`forEntry` on `UploadRequest`/`UploadIssuance`). A row with sheets has **Add or move sheets…** (opens its set again). The register reloads when the upload is saved. Uploading a second register entry for the same set this way is how a duplicate like Westrock's PR #01 most likely arose; that is inferred, not established.
- **Save "can't be clicked"**: it could — the database refused the update (no update rule, see 0058), and the reason was shown at the top of the page, out of sight, while the Edit row stayed open. The reason is now shown in the Edit row itself.
- Both depend on migration 0058 to actually save. `checks/t_regupload.py`; `t_prcost.py` now edits and saves too, refused and allowed.

## 2026-12-01 — Change register: the number opens the cover in the app; subject and cost typed in place
Jacob, 16:06: clicking the set title should open the cover sheet in the app; clicking the description or price should just edit, saved on clicking out. 16:07: highlighting text in the amount and dragging past the box opened the cover PDF — limit that to the document title.
- The whole row no longer opens anything (a click ending a selection dragged out of the cost box landed on the row, which opened the PDF in a new tab). Only the **number** opens the document's PDF, in the app's own viewer (`PdfPreview`, flowing pages, with Download), and not when the click ends a text selection. A row with no PDF opens nothing.
- **Subject**: click the cell and type; clicking away or Enter saves (`title`, and the kind's `*.title` value); Escape leaves it.
- **Cost**: the same for every document, not only PRs — a PR's price, any other document's own cost (`chg.cost`, time kept); a change order with none of its own still shows its PRs' sum, and typing one gives it its own.
- `checks/t_regclick.py`. Test browser only.

## 2026-12-01 — Upload froze on CAW PR 4: an endless loop in the picture-resolution scan
Jacob, 16:23, with "CAW - PR4 - Elec Service Marina Ramp Parking Gravel.pdf" (17 pages: PR cover, six 24×36 sheets — five rotated — and 32 14 33 in ten letter pages): the app crashes uploading it as a PR.
- **Cause** (found by pausing the frozen page in the test browser): the content-stream scanner behind `imagesOnPage` — used since 11/24 by the upload's sharpness measure (and the viewer's, and Reduce) — never advanced past a delimiter it didn't handle, such as the second `>` of an inline dictionary `<< … >>`. On these sheets it spun forever on the page's own thread. Mine, from 11/24 (the same flaw was in Reduce's scanner before that, which runs only when asked).
- **Fixed** in `shrink.ts` (`collect` replaces `walk`): an unhandled delimiter is stepped over; each form (CAD block) is read once and reused every time it is drawn, scaled to the draw, instead of re-read at each use; characters are classed by code rather than a regex per character; and the sharpness measure has a hard limit of 1.5 s (`OutOfTime`), past which a sheet is simply not measured. The limit's check runs by step count — the first version checked on exact positions, which a jumping scan can skip.
- **His PDF, in the test browser**: review in 2 s (before: frozen), cover read as PR 4 / 07/09/2026, six drawings, 32 14 33 pages 1–10 as a new section, one sheet flagged as a 150 dpi picture (sharp to about 410%); with sheet numbers typed (the stand-in has no CAW title block templates) it saved: 6 sheets, 1 section, 1 register entry. The PDF is a client document and is not in the repository.
- Any sheet with such a stream would also have frozen the **sheet viewer** on opening it, since 11/24; the same fix covers it.

## 2026-12-01 — Change register: click the status to change it
Jacob, 17:01: change a change's status by just clicking it. A PR's or ASI's status pill is now a button (with ▾); clicking it, or its cell, opens the same menu as right-click — Pending / Approved (Accepted) / Rejected, the change order choice for an approved PR, Upload sheets, Edit, Delete. Kinds without a status show nothing there. `checks/t_statusclick.py`. Test browser only.

## 2026-12-02 — Add a received change document (no cover sheet), with its sheets
Jacob, 09:35: many change documents need no cover sheet — e.g. a change order received from the contractor; add it, maybe upload the contractor's document, and add the PRs it includes. 09:36: easy from the Change Documents window; every kind of change document, with its sheets uploaded the way a set's are, no cover sheet.
- Under *Write a new*, **Add one received, or with its sheets** — a chip per kind, change order first. A short form: number (the kind's next, changeable), date, subject, an own cost (optional), the document's PDF (dropped or chosen, optional), and for a change order a tick list of the PRs in no change order yet, with their costs and status and their total. **Add** logs it (`logReceived`: the entry, its PDF via `attachIssuedFile`, the PRs via `coverWith`); no cover sheet is made. **Add and upload sheets…** adds it and then opens the app's upload screen set to it (kind, number, date, subject) — the same as a set's upload — with the set filed under the new entry (`forEntry`, 12/01).
- A change order with no own cost shows its PRs' total, as before.
- `checks/t_received.py`: CO-002 offered and logged with the contractor's PDF and PR #01 + #03 under it ($5,750); an ASI added with sheets opens the upload set to ASI / ASI-001 / its subject. Test browser only.

## 2026-12-02 — Create new document: one button, type, then how
Jacob, 09:45 (screenshot of the two chip rows): not efficient; one *Create new document* button, then create from an existing document or a new cover sheet; either way allow adding sheets, and for change orders including existing PRs.
- The two rows of chips are gone. **Create new document** opens a panel: **Type** (change order first, then addendum, ASI, RFI response, PR, CCD) and two choices:
  - **From an existing document** — the form from 09:35 (number, date, subject, own cost, the PDF), logged with no cover sheet.
  - **Write a new cover sheet** — the firm's form, as before.
- Both offer **Upload its sheets** (a tick: the upload screen opens set to the document once it is added, or once the cover sheet is issued) and, for a change order, **Proposal requests it includes** (`PrPicker`, with costs, status and total). After a cover sheet is issued the newest entry of that kind is taken as the one just written (`afterIssued`), the PRs put in it and its sheets' upload opened.
- `checks/t_received.py` through the panel: existing CO with PDF and two PRs; existing ASI with its sheets (upload set to it); the write path for a change order with a PR ticked opens New Change Order. **Not driven**: issuing that cover sheet and the PRs and upload that follow it.

## 2026-12-02 — Offline changes are never thrown away; lost punch items rebuilt from photos
- Devil's Den: Caroline's punch items made offline vanished when her phone reconnected. Her sign-in had lapsed; the server answered 401 (42501), the outbox took that as permanent and dropped the jobs, and the next refresh removed the items from the phone. Kyle's and Lauren's sessions were current. Item text never reached the server and is not recoverable; her photos uploaded once she signed in again.
- Outbox: before sending, it checks the session; an auth refusal (or a permission refusal with no valid session) keeps every job and shows "Your sign-in has run out… Sign in again". Any other refusal is set aside on the phone, still shown, with Try again / Save a copy — never discarded. `checks/t_lapsed.py` (fails on the old build, passes now).
- Punch list page menu → Recover lost items…: photos no item shows, grouped by the title in their file names and taken within 5 minutes of each other; each ticked group becomes an item on that page with its photos, title and day. `checks/t_recoveritems.py`.

## 2026-12-03 — Schedule: add a line where it belongs; drag lines between headings
Jacob, 10:15: adding a milestone from a meeting or an email put it at the bottom of the schedule; wants to click a line in the schedule (lit on hover) to create an activity there, and to drag lines up and down into different categories.
- **Add on an edge** (`Gantt.tsx`): with a mouse, the edge between two rows lights within about 7 px of the pointer, with a label saying which heading the line would be under ("+ Add under Sitework"). A click makes an activity there and opens it with its name selected to type over. It starts as a milestone dated today (one date; a **Milestone** tick in the open row — unticked, it has a start and a finish). Escape on a line just added removes it. A click that ends a text selection adds nothing. After a heading shown folded, an outline puts the line beside the heading; a flat schedule opens the heading, since the line is in it.
- **Drag** (mouse or pen): a row moved up or down by more than a few pixels is picked up — from its name, its dates or its bar; sideways on the chart still moves through time. A heading takes what is under it. The line is drawn on the edge it would go to, labelled "Move under …". An activity joins the heading of the line above; a heading keeps its depth; moving sideways while dragging goes a level in or out, within what the place allows (no deeper than one under the heading above, no shallower than the line after). The page scrolls when the pointer is near its top or bottom. Not offered by touch.
- **Order kept** (`scheduleMove.ts`, `Schedule.tsx`): `sort` is a whole number; a line takes one between its neighbours where there is room, and otherwise every line is numbered again in tens — only lines whose number or level changed are saved. No schema change.
- **Reading the next issue** (`issueOrder`): a line the contractor's PDF does not have — one added by hand, or one dropped — now stays behind the line it followed. Before, such lines went to the bottom at every read-in, which would have undone the placing above.
- Add activity / Add heading at the top still add at the bottom.
- `checks/schedmove.test.ts` (30 cases); `checks/t_schedmove.py` (20: outline and flat, add, Escape, drag an activity, sideways, a heading with its lines, drag by the bar, pan unharmed, reload, renumbering, folded heading). Test browser only; a heading's own printed dates (where the PDF gave it some) are not changed by what is moved under it.


## 2026-12-04 — Pay applications: a digit the picture misread is put right from the PDF's own words
Jacob, 11:18: the app reports a $100 error on UCA Pay Apps 9 and 10 — is it real?
- **Not the contractor's.** Both PDFs print line 46 (North & South Plant General Liability) retainage as 3,570.00 and a retainage total that the rows add up to ($188,121 / $223,672). The reading kept in the app had 3,670 on that line in both, so the rows came to $100 more than the printed total. Applications 5–8 were kept as 3,570.
- **Why.** On 9 and 10 the contractor typed stored-material figures over the printed ones (lines 23/60, 21/58); the file carries both the old and new words at the same place, its own text does not hold together, and every page is read from its picture. The picture reading mistook a 5 for a 6 in Jacob's browser (not in the test browser).
- **Fix** (`printedOver` in `payTable.ts`, used in `payText.ts`): on a page that has words of its own, a figure read from the picture is replaced by the file's own figure at the same place when that figure stands alone there and the two are the same length and differ by no more than two characters. A figure with another of the file's words lying across it was typed over; there the picture stands.
- `READER` is 3, so applications read before today show as needing to be read again.
- `checks/paytable.test.ts` (one more case). On the real PDFs in the test browser: 5–10 read as before; with 3,570.00 changed to 3,670.00 in the picture reading of 9 and 10 it is put back, and nothing else on the page changes. Nothing written to production.

## 2026-12-04 — Pay applications: a stored-material total that isn't what the rows say is counted
Jacob, 11:48: with the $100 gone, the app no longer seemed to point out the $0 stored total at the bottom of the continuation sheets.
- It was still listed, but as a grey note under "✓ Adds up", and the list showed nothing to look at. It is now a counted finding (`checkMath`, kind `math`): "Stored material: lines 23, 60 list $15,441 as stored, but the grand total row shows $0 stored — it is counted in work this period instead." The detail keeps the printed and added column totals and says the amount due comes out the same either way.
- UCA 8, 9 and 10 each show "1 to look at" (test browser on the real PDFs for 9 and 10; `checks/payreview.test.ts`). No re-read needed: the finding is worked out from the reading already kept.

## 2026-12-04 — Pay applications: the AIA form as a scan (Westrock Pay App 1)
Jacob, 12:04: re-uploading CAW Westrock's first application gave "That PDF is Application 0, not 1."
- **Application number** (`readTable`): the scanner's own text gives "APPLICATION NO: oo I" on the cover and "001" on the continuation sheet. Letters for digits were allowed for, a gap was not, so it read "oo" = 0. A gap is now allowed, and a reading of 0 is no reading — the next place the number is printed is used.
- **Line 9** (`g702From`, `mergeCover`, `g702Where`): on the AIA G702 the balance to finish is printed a line below its words, and the amount certified stands on the words' own line across the page — so line 9 read as $180,927.50 and the review would have said the cover does not add up. Where one of the cover's own sums (1+2=3, 4−5=6, 6−7=8, 3−6=9) does not hold and a figure on the label's line or the two below makes it hold, that figure is the label's; the same test decides between the file's own words and the picture's reading when they differ. A cover that really does not add up is left as printed.
- **Dates in words** (`isoOf`): "PERIOD TO: February 24, 2026" is read.
- `checks/paytable.test.ts` (three more cases). Test browser, real PDFs: Westrock Pay App 1 reads as application 1, dated 2/24/2026, 79 lines, every total agreeing, line 9 $4,288,072.50, nothing to look at; UCA 5, 9 and 10 read exactly as before. `READER` not raised: UCA readings are unchanged, and the Westrock ones are being uploaded again.

## 2026-12-04 — Pay applications: reading forms that are not laid out like the ones seen so far
Jacob, 12:14: predict and account for these problems, for a universal tool where possible.
- **Cover sheet wording** (`G702_LABELS`): besides the AIA lines — original contract amount/price/value; net change orders, change orders to date; revised/current/adjusted contract sum or amount; total work completed to date; retainage to date, less retainage; total completed less retainage; less previous payments/applications/billings, previously certified/paid; amount due this application/request/period; balance to complete, remaining contract balance. The cover's own sums still decide between two figures by a label.
- **Number** (`APPLICATION_NO`, `applicationFromName`): "Pay App #", "Pay Request No.", "Requisition #", "Estimate No.", "Draw" as well as "Application No."; an invoice number is not taken for one. Where the PDF gives no number, the file's name does ("Pay App 09 - October", "Pay App #001-approved"); failing both, the next number.
- **A number that does not match is asked, not refused** (`PayApps.tsx`): adding a PDF to an open application whose number reads differently now says so with "It is Application N" / "Leave it", instead of stopping.
- **Dates** (`isoOf`, `PERIOD_TO`, `APPLIED_ON`): 30-Jun-26, 30 June 2026, 2026-06-30, June 30th, 2026; "period ending", "period through", "work through", "request date", "date of application".
- **Subtotals and page totals** (`readTable`, kind `subtotal`): a row called subtotal, page/section total, carried or brought forward is not a line and not the grand total. On a numbered sheet, an unnumbered row whose scheduled value, total and balance equal the lines since the last such row is a subtotal; one that equals every line above is a total. A "TOTAL" on each page that sums only its own page is a subtotal. The scan stops at the grand total only when it equals the contract sum (or the next page has no rows), so a first page's total no longer ends the reading.
- `checks/paytable.test.ts` (two more groups), `checks/payname.test.ts`. Real PDFs in the test browser: Westrock 1 and UCA 4, 5, 7, 8, 9, 10 read row for row as before; UCA 4 now also has line 7 ($345,792, which is Application 3's line 6). `READER` not raised.
- Not handled, known: a continuation sheet with no balance-to-finish column or no from-previous column (the reader needs C, D, E, G, H to tell the columns apart); a sheet with no item numbers that also has unnamed subtotals; a cover with none of the wordings above (the review then works from the continuation sheet's totals).

## 2026-12-04 — Pay applications: showing the app where a contractor's form keeps things
Jacob, 12:15 and 13:48: a manual setup on the first pay app is acceptable if it is easy and fun; it must only appear when the math doesn't work out or something seems off, with the automatic reader the default; and it must be changeable on later pay apps in case the contractor moves things around.
- **When it is offered.** Never up front. In the review's math step, only when a sum does not hold, a row or one of cover lines 3, 4, 8 was not made out, or a layout on hand did not fit (`readOff` in `PayReview.tsx`); and in the drop list, when no continuation sheet could be made out at all ("Show where its columns are"). A reading that adds up never shows it.
- **The screen** (`ReadSetup.tsx`): the contractor's PDF with a coloured tag on each column of the sheet and each figure of the cover, where the reader took them from. A tag is dragged — or tapped, then its place tapped — onto a column or a figure; dropped off the page it is a column the form does not have. The sheet is read again from the same words as each tag lands: a meter of rows that add up, the column totals, the cover's own sums (1+2=3, 4−5=6, 6−7=8, 3−6=9, 3 and 4 against the sheet's totals); a tag turns green when the sums it is part of hold. "Leave it to the reader" takes a layout away again.
- **What is kept** (`ReadLayout` in `payTable.ts`, `pdf_read.layout`): the columns' right edges as fractions of the page width, only if a column was moved; the cover figures' places, only the ones moved. No database change: it is kept with the application it was shown on. `layoutFor` gives an application the layout of the nearest one at or before its number, so one shown on Application 6 reads 6 onward and leaves 1–5 alone; applications already read after it show as needing to be read again (`pdfState`, `layoutAt`).
- **Reading by it** (`readTable(pages, sizes, layout)`, `payText(bytes, progress, layout)`): each role takes the column found nearest where it was shown (a column is put there if none was found, taking only plain figures); figure columns the form lacks — balance to finish, from previous, stored — are worked out from the ones it has and not counted as mended; cover figures are the dollar figure at each place on the page shown. **If the layout reads worse than the reader does unaided, the reader's own reading is used** and the application is marked (`layoutMissed`), which is what offers the setup again when a contractor moves things.
- Fixed on the way: a cover place is looked for only on its own page (on a scan whose cover has no words of its own it was landing on the continuation sheet); `layoutOf` takes each column from the first page that has it (the stored column is empty, and unfound, on a sheet's first page).
- Checks: `checks/t_readsetup.py` with `make_oddform.py` — a form with its columns out of order, no balance/stored/retainage column and none of the usual cover wording: not made out unaided; shown; filed adding up; the next one read by it unasked; a third with its columns moved shown again and kept on that application; an earlier layout changed marks later ones to be read again; a usual form with planted errors offers the setup, a cover tag moved and kept, then left to the reader again. `checks/paytable.test.ts` (reading by a layout). Real PDFs, test browser: UCA 10 and Westrock 1 read by the layout their own reading amounts to come out row for row the same; the setup opens on UCA 10 with every tag where the reader had it. `t_payreview.py` unchanged.
- Not handled: a scan whose pages sit at different scales (the columns are kept as fractions of the width; a shift of about 1% is allowed); a cover figure split over two lines; two different forms within one application.

## 2026-12-04 — Pay applications: certifying from an iPhone
Jacob, 14:21: "TypeError: Load failed" certifying UCA Application 10 from the phone, and "Failed to send a request to the Edge Function" on the page.
- The two messages are the two requests certifying makes — keeping the signed PDF (the files function) and recording the certificate (a PATCH) — both failing to leave the phone. The logs show the phone opening the certify screen (20:18 and 20:20 UTC) and no PATCH from it; Application 10 is still a draft. Both requests were started straight after the signed PDF's download was begun; on iOS a download starting cuts off requests under way.
- `PayReview.certify`: the signed PDF is kept and the certificate recorded first, the download begun after — and begun whatever becomes of the rest, so the PDF is always in hand. `withRetry` (`errors.ts`): a request that never got through is sent once more after a moment; used for keeping the PDF, recording the certificate, and reloading the list.
- Not reproduced: no iPhone here. `t_payreview.py` (desktop browser) certifies, keeps and downloads as before.

## 2026-12-04 — Signatures kept with the account (migration 0062 applied)
Jacob, 14:25: get the signature function implemented across devices.
- Migration 0062 applied to production: `pay_apps.review` and `user_signatures` (each person reads and writes only their own row). Reviews kept beside the PDF's figures while there was no column were copied into it (4 applications; the copies beside the figures left as they are).
- A signature kept in a browser moves to the account the first time that browser opens the certify screen or Settings → Personal preferences, if the account has none yet; after that every device reads the account's. No signature was in the table at the time of writing.
- Code: once the column is there it is the only place a review is read from (`app.review ?? pdf_read.review`), so a review emptied by uncertifying does not fall back to the old copy beside the PDF.
- Checks: `t_signature.py`, `t_payreview.py` with and without the column (the stand-in for the old database no longer hands back an empty review).

## 2026-12-04 — Pay applications: Download in the PDF preview
Jacob, 14:32: download a signed pay app from the PDF preview screen.
- The preview opened from the list's PDF column (the contractor's PDF and the signed copy) and the one opened inside a review now have a Download button (`PdfPreview`'s existing `onDownload`; `downloadPdf` in `files.ts`). The signed copy downloads as "<contractor's file name> - Signed.pdf".
- `t_payreview.py`: a download from the preview.

## 2026-12-04 — Pay applications: the reading setup from the PDF preview
Jacob, 14:34: the option to turn on the manual scan layer from the preview window as well.
- The preview of a contractor's PDF — from the list's PDF column or inside a review — has a "Reading setup" button beside Download, for an application not yet certified (not on the signed copy). It opens the same screen as "Show where things are on this form", whether or not anything is off: asked for there, it is not held back.
- `PdfPreview` takes `actions` (buttons beside Download). A docked preview's toolbar wraps onto a second line instead of running off the edge, which the extra button made it do.
- `t_payreview.py`: Download and Reading setup in the preview; opening the setup from it checked by hand in the test browser.

## 2026-12-04 — Pay applications: read again takes the dates too
Jacob, 15:11: when a pay app is rescanned, the date needs to be rescanned as well.
- Reading an application's PDF again replaced the figures and left `period_to` and `applied_on` as they were first filed — so an application first read before dates in words were understood kept the day it was uploaded. Now, where the PDF gives a period or an application date, both follow it (`fileApplication`, the `again` path). Where it gives neither, they stay. The review and certificate are untouched, as before.
- `t_payreview.py`: dates set wrong, read again, back to the PDF's.

## 2026-12-04 — Pay applications: right-click any figure taken from the PDF
Jacob, 15:12–15:13: right-click any element pulled from the pay app to see where it was pulled from the PDF, and move or change it if it needs it.
- **Asking** (`PayReview.tsx`): figures carry `data-fig` (`cover:<line>`, `total:<col>`, `cell:<row>:<col>`) and rows `data-row`; one handler on the review answers a right-click, or a hold under a finger or pencil. On: the header's amount asked and retainage, every line of the cover sheet, every figure of the full sheet and its grand total, and the rows of Billed this period, Stored materials and the section cards (the row as a whole). A box being typed in, a button or a link keeps its own menu.
- **The menu**: where it was read on the PDF (the figure's own box where it was kept, else its row); correct this figure (or, on a row, the row's figures); move it — the reading setup opened with that cover line's or column's tag already picked up; put back what the PDF read. On a certified application only the first.
- **Corrections** (`Review.fixes`, `withFixes`, `fixKey` in `payReview.ts`): typed figures kept with the review, keyed by cover line, grand-total column, or row (item and name) and column — not written into the reading. `sheetOf` puts them in place of what was read, so the checks, the cover, what is billed and the amount to certify all use them; `syncLedger` does too. A corrected figure is underlined in blue with what the PDF read on hover, the math step says how many there are, and they stay when the PDF is read again (a different PDF put in its place starts the review, and so the corrections, again). A figure typed back to what the PDF read is no longer a correction.
- Checks: `checks/t_payfix.py` (menu on a cell, a row, the grand total, a cover line; shown on the PDF; corrected; the reading untouched; the setup opened with the tag picked up; read again; put back one and all), `checks/payreview.test.ts`. Not tried on a phone: the hold is the same 550 ms as the certify screen's.

## 2026-12-04 — Pay applications: a scanner's dates, and the date set by hand
Jacob, 15:57: the date on UCA Pay App 2 isn't read — should a right-click repair it, or should reading be consistent enough?
- **Why.** Applications 1–3 are scans carrying the scanner's own text layer, which gives the dates with the slashes read as digits and letters: "Period To: 212812026", "Application Date: 03101126" (the page prints 2/28/2026 and 03/01/26). On 1 and 3 the scanner's text failed the sheet's checks, so the pages were read from the picture and the dates came out; on 2 its text passed, was used as it stood, and the date was not a date.
- **Reader** (`isoOfScan`, `PERIOD_TO_SCAN`, `APPLIED_ON_SCAN` in `payTable.ts`): after a date label, a run of digits and scanner's marks is read as a date where exactly one reading of it — a 1, t, l, I or | for each slash, stray quote marks dropped — is a real date. Application 2 now reads 2/28/2026 and 3/1/2026 (test browser, the real PDF); 1 and 3 read as before.
- **By hand** (`Review.dated`, `datedOf`): right-click the date in the review's heading → Set the date. Kept with the review, marked, with what the PDF read on hover; the application's own dates follow; a re-read leaves it; Put back the PDF's date undoes it.
- `checks/paytable.test.ts`, `checks/t_payfix.py`.

## 2026-12-04 — Build broken by the right-click commit, put right
Jacob, 16:05: the last three pushes fail in Actions.
- One cause: `PayReview.tsx` used `app.contract_id`, which the `Application` type does not have (the database row does). `npm run build` runs `tsc -b`, which catches it; the check run before pushing (`tsc --noEmit -p .`) covers no files in this repository's setup, and `checks/serve.sh` builds with Vite alone. So e046fe2, 69a0190 and 84d4b2a did not deploy: the live site stayed at f1280e2, without the right-click menu, the date fixes, or the corner-mark change pushed from another session in between.
- Fixed: `contract_id` on the type (optional), guarded where used. `npm run build` is what is run before a push from here on.

## 2026-12-07 — Pay applications: whole dollars or cents, column by column (UAPB Health and Allied Sciences)
Jacob, 11:16–11:28: a coworker's upload for the new UAPB nursing project said there was no continuation sheet, and the PDF has one. The reading has to take dollars or cents as it finds them; the percent column is on every pay app and must be found; adapt the tool rather than rebuild it so older projects need no re-run; say what is actually wrong; the manual tool has to work.
- **What was wrong.** East Harding's sheet (a scan) prints Scheduled Value, This Period and Balance to Finish in whole dollars and the other columns with cents, and its percents without a sign. A column of figures was told by its cents, so two of the six columns the arithmetic needs were not seen at all; a figure without cents on a scan was taken to have lost its point (28,932 read as 289.32); no row added up; the picture's reading scored below "nothing", and the message was "no continuation sheet". The setup would not have helped: with no sheet made out it was handed the PDF's own words — none, on a scan — and whole-dollar columns were not there to drop on.
- **Reader** (`payTable.ts`). On a row with three plain money figures (cents, or whole dollars with their thousands), every number from the first of them on belongs to a column — a zero in a whole-dollar column, a percent with no sign. Each column is whole or cents by what most of its figures are: a whole column's figures are read as written, and its rows are allowed a dollar of rounding; a cents column behaves exactly as before. A percent column with no sign is found by what it says (total ÷ scheduled value on four rows in five, some above zero). "APPLICATION NO: One (1)" and "Twelve" are numbers. A numbered line with no figures between two numbered rows ("25 Allowances") is a heading, not a missing line. Lines 5a/5b are read as "of Completed Amount" / "of Materials Stored" too, in either order.
- **Choosing a reading** (`payText.ts`): one with lines in it is used before one with none, however many rows are in doubt. The words handed back for the setup are the picture's where the PDF has fewer of its own.
- **The message** (`whyNoSheet` in `PayApps.tsx`, `TableRead.nearest`): "A table was found on page 2 (33 rows of figures), but its columns couldn't be told apart — …" with the setup offered, or "No rows of dollar figures were found on any of its 3 pages."
- **Review** (`payReview.ts`, `PayApps.tsx`): percents printed whole are right to within a percent; the retainage finding says which lines the sheet holds it on when only some; a new contract takes its retainage rates from lines 5a/5b where they are printed (this one was coming out at 0.5%).
- **Older projects.** `READER` is not raised, and nothing needs reading again: UCA 1–10 and Westrock 1, read again in the test browser, come out row for row, figure for figure and cover line for cover line as they did before the change (UCA 4 also has its application date, from Friday's date work).
- **This file**, in the test browser: Application 1, period to 9/30/2026, 32 rows all adding up, every column total agreeing, cover lines 1–9 read; one finding — retainage of $3,928.45 is held on lines 3, 4 and 24 only (5% of each), against 5% of everything at the contract's rate.
- Checks: `checks/paytable.test.ts` (a sheet of this kind; a rounded whole-dollar figure), `checks/t_readsetup.py` step 6 (`oddscan1.pdf`, the odd form as a picture: the message, the setup's columns, filed), `t_payreview.py`, `t_payfix.py`.

## 2026-12-07 — Pay applications: "Read from" in the PDF preview
Jacob, 11:52: a toggle in the PDF view showing the zones the app pulls from on the cover sheet and the continuation sheet, at the top of the screen; no page arrows, since the PDF scrolls.
- `PdfPreview` has a "Read from" switch after the title (scrolling view, wherever zones are given; off to begin with). On, every cover figure the app read is boxed with its line's number (the name on hover), and on each page of the continuation sheet each column it read is banded in its own colour and named — from the first row read on the page to the last, the grand total's row included.
- `zonesOf(sheet)` in `payReview.ts` works them out from where the figures themselves were read (`coverAt`, each row's `cellsAt`, `totalAt`), so it shows for every reading already kept, with nothing read again; `PdfStrip` draws them (`zones`). Given to the preview from the list's PDF column (the contractor's PDF and the signed copy) and inside a review.
- In the scrolling view the page arrows are gone; "Page n of N" stays. (The one-page-at-a-time view elsewhere keeps its arrows.)
- Seeing it on the UAPB sheet showed "Scheduled value" on the value before change orders and "From previous" on the change-order column — the same figures there, both being zero or equal, so nothing read wrong, but the wrong places. `rolesOf` now breaks such a tie toward the columns nearest the work (the revised value; the one headed previous). UCA 1–10 and Westrock 1, read again: rows, cover and column positions unchanged.
- `checks/payreview.test.ts` (zones), `t_payreview.py` (switch on and off, no arrows).

## 2026-12-07 — Pay applications: Ignore a finding; which lines carry no retainage; reading again what is already uploaded
Jacob, 12:02: the CAW pay apps seem to have lost their PDFs with the last change — a bulk rescan of what is already uploaded; on UAPB, retainage is by contract not held on some items — flag it, say which items have none, and let a finding be ignored when it is intended.
- **The CAW (Westrock Landing) applications.** In the database Applications 1–8 have no PDF on them (`pdf_read` is empty). They were entered on 11/18, and the request logs from 12/3 on show no write to any of them — nothing today, and nothing on Friday, when the attempt to add Application 1's PDF stopped at the "Application 0" message. So today's change did not unlink them; as far back as the logs go they had none. Whether their PDFs are in the project's file storage could not be seen from here (the listing needs a signed-in person).
- **Look for PDFs already uploaded** (`strayPayPdfs` in `files.ts`, `linkStored` in `PayApps.tsx`, under the list): pay application PDFs in the project's file storage that no application points at — signed copies left out — are read one after another and filed under their numbers, pointing at the stored file (`fileApplication`'s `storedPath`; nothing is uploaded again). On an application that had none, what was certified on it stands. One that cannot be made out is listed with the reason and the setup offered. **Read every PDF again** beside it reads them all, not only the ones marked.
- **Retainage** (`checkMath`): where the sheet has its own retainage column and holds it on some lines only, the finding names the lines with none and what they come to, and under it the lines that do carry it and at what rate, against the contract's rate on everything — UAPB: "none is held on lines 1, 2, 8, 23 — $788,620 of the $867,189 completed and stored", "Held: $3,928.45, on lines 3, 4, 24 at 5% of each". Show on the PDF marks those rows.
- **Ignore** (`Review.ignored`, `issueKey`): every finding has an Ignore link. Ignored, it moves under "N findings set aside as intended" with Bring back, and is no longer counted in the review, the list or the certify step. Kept with the review of that application (a re-read keeps it; a different PDF starts again). It does not carry to the next application: next month's is flagged afresh.
- Checks: `t_payfix.py` (ignore, count in the list, bring back; links lost, found in storage, filed back with no new upload; every PDF read again), `paystand.py` lists stored files.

## 2026-12-11 — Pay applications: a cover whose words are a scanner's reading (Westrock Pay App 9)
Jacob, 16:23: adding Westrock's Pay App 9, the review showed "Contractor asks $43" and three cover findings (line 8 of $43, line 9 of $431,369.45, line 7 of $2).
- **What the file is.** A scan with the scanner's own reading written into it as words. The continuation sheet's words are sound (every column total agrees), so the reader kept the file's words throughout — and on the cover the scanner had broken the figures in pieces: `$2,556,6 15. 13` (line 6, taken as $25,566), `$2, l 25_,_245 .68` (line 7, taken as $2), `$43 1.369.45 1` (line 8, taken as $43, the trailing 1 being the box round the figure), `1!.,28 1,939.74` (line 9, unreadable, so the amount certified on its row was taken). The printed page: 6 $2,556,615.13, 7 $2,125,245.68, 8 $431,369.45, 9 $1,981,939.74. The contractor's cover adds up; the reading did not.
- **`mendMoney`** (`payTable.ts`): a dollar figure broken by spaces inside one word is closed up where the pieces make a whole figure with cents, a stray stroke at its end dropped. Used for the cover's lines, for where its figures stand, and for the figures the reading setup offers.
- **The cover's picture is read too** (`payText.ts`, `coverShort`): where the cover as the file words it does not hold its own sums (one with at least two of its three figures read), its page is read from the picture as well, whatever the sheet's pages did. Here the picture gave lines 7 and 9 and lost 6 and 8; the file's words, mended, gave 6 and 8.
- **`mergeCover`** now tries, for each cover line, the file's figure, the picture's, and every figure standing by the line's label in either (`g702Near`), and keeps the mix that holds the most of the cover's sums with the fewest changes from the file's own. A cover that holds is left exactly as it was. Each figure taken is placed where it was found (`g702Places`).
- **Reader 4.** A reading by reader 3 stands unless its cover fails one of its own sums with all three figures read (`coverBroken`, `pdfState`) — so Westrock's Application 9 as filed shows as worth reading again, and UCA 1–10 and UAPB do not.
- A new contract set up from a first pay app takes a printed 0% on stored material as 0%, where a rate on work is printed beside it (it took the work rate before). Existing contracts are not touched; Westrock's is already 5% / 0%.
- Read again with this change, in the test browser: UCA 1–10, Westrock 1 and UAPB H&AS give the same rows, cover figures, positions, numbers and dates as before. Westrock 9, filed in the test browser: 81 rows, all column totals agree, cover 6/7/8/9 as printed, "✓ Adds up" (against a stand-in contract; Application 8 was not there to carry from).
- Checks: `paytable.test.ts` (the Westrock 9 cover as both readings give it; a sound cover left alone), `t_payreview.py`, `t_readsetup.py`, `t_payfix.py`, `t_pay.py`. `rounding.test.ts` has three failing cases that fail the same way without this change.
- Not looked into: UCA 8 and 10 give no figure for cover line 7 (previous certificates) from either reading.

## 2026-12-11 — Pay applications: reading a PDF again added schedule lines a second time (Westrock 9, lines 47 and 59)
Jacob, 16:52: after reading Application 9 again, "Line 47: from previous is $115,000; Application 8 had $0 completed on it" — and Application 8 had $115,000 on it. 16:56: odd spacing in the row titles ("Structura l Stee l", "Coi ling Doors").
- **What happened** (from the database, read only). Filed at 20:01 UTC, line 47 was kept against the schedule's line 47 ("Electrical - Wall / Ceiling Rough-in", $115,000 through Application 8). Read again at 22:47 with reader 4, two new schedule lines were added — "47 Electrical - Wall/" and "59 Undercut & Re p!" — and the PDF's rows were kept against those, leaving the real 47 and 59 with nothing on Application 9. The review then set the PDF's line 47 beside the new, empty line on Application 8.
- **Why.** `matchLedger` tells a line whose words do not match (here cut short at the foot of a page, and broken by the scanner) by its number and its completed work carrying on. "Completed so far" counted every application on record — on a second reading, this application's own figures too — so every such line billed this period no longer carried on and was added afresh. A first filing was not affected. Now it counts the applications before this one only.
- **`pairRows`** (used by the carry check, the schedule-changes list and the filing): a row before with no value and nothing on it is paired only after every row with something on it has had its turn; and the same number with the same scheduled value is the same line whatever its words.
- **Row titles.** Where a row is kept against a schedule line of the same number and the letters read are that line's own — all of them, or a run of them (one line of a description that wraps) — the schedule's spelling is used: "Structural Steel", "Performance/Payment Bond" for "Bond", "Electrical - Wall / Ceiling Rough-in" for "Electrical - Wall/". A line the schedule does not have keeps the words as read.
- The two lines added by mistake are still in Westrock's schedule of values. Read again, Application 9's rows go back to the real 47 and 59 and the two are left with nothing on them; nothing removes them.
- Checks: `payreview.test.ts` (the pairing); in the test browser, Westrock 9 filed, the schedule given its hand-entered words on lines 3, 12, 47 and 59, every PDF read again: 81 schedule lines before and after (83 after, without the fix), titles as the schedule spells them. `t_payreview.py`, `t_readsetup.py`, `t_payfix.py`, `t_pay.py`.

## 2026-12-14 — PDF preview: Show overlay / Hide overlay in the corner, zones right-clicked to change them; row titles by the schedule's spelling without reading again
Jacob, 10:11: "make the overlay of the scanned zones a little more clear … a 'Show Overlay' button in the corner of the view … right click a zone to edit it … same button location … 'Hide Overlay'." 10:18: errant spaces still in the line item text.
- **Overlay** (`PdfPreview.tsx`, `PdfStrip.tsx`, `zonesOf`): "Read from" and "Reading setup" are gone from the bar. One button sits in the top corner of the page view — Show overlay / Hide overlay. Zones are drawn heavier (2px edge, deeper fill, solid labels, a lift on hover; the change-order figures in their own colour with short labels). Each zone carries its tag; right-clicking one (or holding it on a touch screen) gives its name, "Move this column…" / "Move where this is read from…" (the reading setup with that tag picked up) and "Edit every zone…". On a certified application or a signed copy the overlay is shown only. Escape closes the menu and leaves the preview open.
- **Row titles.** Friday's change put the schedule's spelling on a row when its PDF was filed or read again; Application 9 on Westrock had not been read since, so its titles stood as the scanner gave them. `scheduleName` (`payReview.ts`) is now applied when the sheet is shown (`sheetOf`) as well, so nothing needs reading again; and it takes the schedule's spelling where the row and the line have the same number and the letters are all, a run of, or mostly the same pairs of letters as the line's (0.6 by letter pairs) — "Aoo li ances" → Appliances, "Back Patio Cone Slab" → Back Patio - Conc Slab, a title carrying a neighbour's wrapped line. A line renamed, or with no schedule line, keeps the words read.
- Still as read on Westrock 9 until it is read again: lines 47 and 59 (kept against the two lines added by mistake on 12/11) and the two lines the schedule does not have ("A llowance", "Change Order 00 I").
- Checks: `payreview.test.ts` (titles as stored for Westrock 9, a renamed line left alone), `t_payreview.py` (the overlay button, its zones, the right-click menu, hidden again), `t_readsetup.py`, `t_payfix.py`, `t_pay.py`; Westrock 9 in the test browser: titles corrected with no second reading, a cover zone right-clicked opens the setup with "7 Previous certificates" picked up.

## 2026-12-14 — Pay applications: a row made a heading by hand
Jacob, 10:39: "We need to be able to define lines as headings - like Change Order 001 - is that still in there?" 10:42: optional; a row with a value carries it; shown with "—" like other zero figures; selectable as a heading to organise the chart.
- It was not: marking by hand lived on the older sheet, now reached only for applications entered by hand. On a PDF's sheet headings were only the ones the sheet suggests (a row of zeros named for a change order, or after which the trades start over).
- **Now**: right-click a row (or hold it) → "Make this a heading" / "Make it a line again". Kept with the review (`Review.heads`, by `headKey`: the row's schedule line, else its number and words) and in force on every application after it (`headMarks`), where it can be changed again. A heading the sheet suggests can be made a line the same way.
- A heading changes no figure: its own figures stay in the row, in the column totals and in the math; the full sheet shows them in the heading's row (zeros as "—"), and its section counts them with the rows under it. Rows before the first heading are "Other lines".
- Westrock 9 in the test browser: "Change Order 00 I" ($69,554.87) made a heading — sections "Other lines $2,681,329.43 of $4,469,000" and "Change Order 00 I — of $69,554.87"; the figures at the top and "Adds up" unchanged; still a heading after reloading; made a line again.
- Also: a menu left open while the page itself scrolled raised an error in the console (`closest` on the document) — guarded; the menu stays open as it did.
- Checks: `payreview.test.ts` (marked heading with figures, last row of a sheet, a suggested heading made a line, marks carried), `t_payreview.py`, `t_payfix.py`, `t_readsetup.py`.

## 2026-12-16 — Pay applications: figures a scan's text gives in pieces (Westrock Pay App 9, second scan "#009s")
Jacob, 12/15 10:34: thirteen math findings on Pay App 9 — "obviously it isn't reading the values properly"; 12/16 09:42: still misread. The file came on 12/16, once the folder `11N_Certifications-Pay` was granted (read only).
- **The file.** A 150 dpi scan made 12/15 with the scanner's text in it. That text is good, but each figure is written in pieces that stand against each other: `108` then `,000.00`, `53` then `,000.00`, `100` then `.00%`, and a few with a gap (`12,5` `00.00`). The reader took a column's figure from the piece at the column's edge — `,000.00` → $0, `,450.00` → $450 — on 11 of 81 rows. The picture's reading was tried (all pages) and was worse, so the file's words stood.
- **`closedUp`** (`payTable.ts`, in `linesOf`, so the sheet, the cover and the reading setup all have it): pieces of digits and separators less than 0.6 of a line's height apart are one word where the left one is unfinished or the right one starts at a separator and together they are (the start of) one figure. Two whole figures side by side are never joined.
- **Cover.** Line 8 is boxed and the file words it `$382,550.24/`: `figure` now drops a `/` or `\` at a figure's end as it did `]`, `|`, `}`. Line 6 the file words as `$2,so1,19s _92`; the picture gave $2,507,795.02 for the printed $2,507,795.92. **`mendCover`**: a cover figure that only the picture gave is put right where it is one digit away from what every cover sum it stands in requires, to the cent (here lines 4−5, 7+8 and 3−9 all give .92). A figure the file's own words give is never changed.
- **Reader 5.** An earlier reading stands unless its cover fails a sum or one of its rows does not add up across (`pdfState`). In production that marks Westrock's Application 9 only (11 such rows); UCA 1–10 and UAPB 1–3 have none.
- Result on "#009s": 81 lines, every column total agrees with the printed grand total, cover lines 1–9 as printed (8: $382,550.24), "✓ Adds up" in the test browser (stand-in contract; Application 8 not there to carry from).
- Read again with this change: UCA 1–10, Westrock 1 and the first scan of 9, UAPB H&AS — rows, cover, positions, numbers and dates identical to before. Westrock 2, 3 and 8 (new to the test set, from the same folder): 81, 81 and 82 rows, every column total agreeing.
- Checks: `paytable.test.ts` (split figures on a made-up sheet, the boxed figure, the one-digit cover repair and its two refusals), `payreview.test.ts`, `payname.test.ts`, `t_payreview.py`, `t_readsetup.py`, `t_payfix.py`, `t_pay.py`.

## 2026-12-16 — Pay applications: readings brought up to date on their own, corrections kept
Jacob, 10:19: changes to the tool must not cost the connection to the scanned PDFs or make him and his coworkers rescan and repair old pay apps; tweak, auto rescan where needed, keep user-corrected items. "This is true for the schedules too."
- **Connections.** No change to the reader has unlinked a PDF: a stored reading keeps its file's path, and a second reading reuses it (`again?.pdf_read?.path`). In production every application that ever had a PDF linked still has it (UCA 1–10, UAPB 1–3, Westrock 9); Westrock 1–8 never had one — corrected 12/16 10:53 (Jacob: "definitely not entered by hand"): they were written straight into the database on 11/18 in two batches with no user on them (22:16:02 and 22:16:21 UTC, `created_by` empty), before the app could take a PDF or set a contract up; what they were written from is not recorded.
- **Brought up to date unasked** (`PayApps.tsx`): with the page open on a computer, each application whose reading is out of date (`pdfState` — an earlier reader, and its cover or a row fails its own sums; or a reading setup changed since) is read again from the PDF on file, one after another, "Bringing up to date 1 of n…" on the list. Each is tried once a sitting; a PDF that cannot be fetched leaves its application yellow with "Read again" as before.
- **Never for the worse** (`readingFaults`, `keepReading`): done unasked, the new reading takes the old one's place only if it has no more faults (rows that do not add up across, a cover failing a sum, line numbers missing) and no fewer numbered lines. Otherwise the reading on record stands and is marked as seen by this reader. "Read again" by hand files what it reads, as before.
- **What stays through a second reading**: the review (corrections, a date set by hand, findings set aside, headings), the certificate and signed copy, the reading setup, the file. New: `carryFixes` — a correction to a row's figure is kept by the row's number and words, so where the new reading words the row differently the correction follows the row (by its schedule line, else `pairRows`).
- **Schedules.** A schedule's PDF is read once, into the preview, and what is accepted becomes the schedule's own activities; the PDF is not kept and nothing is read again later (`ScheduleImport.tsx`, `addActivities`). A change to the schedule reader touches only schedules read after it — existing schedules and edits to them are not affected. Nothing to change there.
- Checks: `t_payauto.py` (new: an out-of-date reading with a broken figure is read again unasked — figure right, same file, review's correction, set-aside and heading as they were; a reading the reader now makes fewer lines of is left and marked; nothing left yellow), `payreview.test.ts` (`carryFixes`), `t_payreview.py`, `t_payfix.py`, `t_readsetup.py`, `t_pay.py`.

## 2026-12-16 — Pay applications: a replaced PDF's copy in the project folder goes too
Jacob, 11:09: "I don't want to keep copies of redundant pdf files that take up space in our storage."
- Where a pay app PDF is kept: once in CAzen's file storage (what every device opens), and — when the project folder is connected on the computer that uploads it — a copy under `CAzen\11 Pay Applications\Application n\` in that folder (`putFile`).
- Putting another PDF in an application's place removed the old one from file storage but left its copy in the project folder. `fileApplication` now removes both (`deleteStoredFiles(…, true)`), for the contractor's PDF and a signed copy of it. Only on a computer with the project folder connected; elsewhere the folder copy cannot be reached.
- Not changed: the folder copy itself is still written. Whether pay apps should have one at all, given the firm's own copy in `11N_Certifications-Pay`, is Jacob's to say.

## 2026-12-16 — Pay applications: a sheet with no "from previous" column (Devil's Den, Application 1); a legend for the findings' colours
Jacob, 11:38: a coworker entering Devil's Den pay apps — "do these notes seem legit - if its something he needs to fix manually, tell us how"; and a legend for the colour coding. 11:39: look at the uploaded pay app, not the one on the drive. (The stored PDF cannot be opened from here; what follows is from the reading of it kept in the database, read only. Folder access to the drive copy was declined.)
- **The notes were the reader's.** Covenant's sheet has six figure columns: scheduled value, this period, completed to date, %, balance, retainage — no "from previous" and no "stored" column. `rolesOf` required a "previous" column, so it took this period for previous, completed for this period, the balance for the total and retainage for the balance: line 2 read as previous $12,000 + this period $12,000, completed $221,554.31, balance $600 — the PDF's $233,554.31 scheduled, $12,000 this period, $12,000 to date, 5%, $221,554.31 balance, $600 retainage. Every column total, cover comparison and row finding followed from that.
- **`rolesOf`**: "from previous" may be absent as "stored" may (believed only where six rows in ten add up that way; a form that has the column still wins ties). Its figure is worked out per row (completed less this period less stored), as for a column left out by the reading setup. Reader 6; Devil's Den's Application 1 fails its rows' sums as stored, so it is brought up to date unasked.
- **Unasked re-reads**: fewer lines now counts against a new reading only where the one on record had nothing wrong with it (a faulty reading may have taken a total row for a line — here "31 GRAND TOTALS").
- **Retainage.** The cover was read as 9% and the contract set up at 9% / 9%; the application holds $9,747.51 on $194,950.27 — 5.00%. Why the cover read 9 is not known without the PDF. Two changes: a new contract takes the rate the cover's money shows where retainage held is exactly a round rate of everything completed and the printed rate says otherwise (one rate only); and the retainage finding, where the application holds one round rate, offers "The contract is 5%" — sets the contract's retainage on work and stored material (`setContract`).
- **Legend** above the findings: the colours in use — "The figures don't agree" (amber), "Couldn't be read for certain — check against the PDF" (grey), "For information — no dollar is wrong" (green-grey).
- Not looked into: line numbers on that sheet (two lines read as 6, none as 30).
- Read again with this change: all 17 pay app PDFs on hand (UCA 1–10, Westrock 1, 2, 3, 8 and both scans of 9, UAPB) — identical to before. Checks: `paytable.test.ts` (a sheet rebuilt from the Devil's Den figures: every row and column total right), `t_payauto.py`, `t_payreview.py`, `t_payfix.py`, `t_readsetup.py`, `t_pay.py`; the legend and "The contract is 5%" in the test browser (9% → 5%, finding gone).

## 2026-12-16 — Pay applications: the state's Periodic Pay Estimate (DBA form, State Parks) read by its own template
Jacob, 12:06: State Parks projects use a different DBA form altogether; keep everything, and have the reader recognise and use this type as well; the pay apps are in Devil's Den's `11N_Certifications-Pay`; use the executed version of each; test uploads allowed, to be deleted after — the coworker uploads them himself.
- **The files** (folder granted read only): 24 estimates. "Executed" exists for 1 and 2 only; 3–24 are "AMR Certified" (6 and 10 as revised). All are scans with no text; "Pay Request - 09 - Revised.pdf" alone is typed. The contractor's own AIA-style sheet (what was uploaded to the app as Application 1) is pages 3–4 of the executed No. 1, sideways.
- **The form**: page 1 — heading (Pay Estimate No., Date), schedule of values with no line numbers: total cost; completed at last pay estimate (%, $); completed since last pay estimate (%, $); TOTALS; TOTAL COMPLETION TO DATE. Page 2 — schedule of contract change orders (no., date, description, net change, completed to date %, amount); schedule of materials stored; an eleven-line summary; signature lines.
- **`src/lib/payDba.ts`** (`isDba`, `readDba`): recognised by its title and the two "last pay estimate" heads. Columns are found by where the dollar signs stand (a column of dashes has no figures to line up). Schedule lines are numbered by their place (1–30 here); a change order is a line "CO n" (scheduled value = net change, completed = amount to date); material stored is one line "MS" in the stored column; the summary becomes the cover figures (original, change orders, adjusted amount, earned + stored, retainage and its printed rate, due to date, previous payments, payable). The grand total is the two schedules' totals and the stored material together.
- **A change order's this-period amount is not on the form.** `toDate` rows carry only "to date"; `splitToDate` (`payReview.ts`) makes "from previous" what the estimate before had complete on the row and "this period" the rest, moving the grand total's two columns with them — when the PDF is filed (`fileApplication`) and again whenever the sheet is shown (`sheetOf`), so an estimate added later out of order is taken up.
- **Scans** (`payText.ts`): the page's reading misses figures in this grid — the TOTALS row sits beside hatching and is often lost whole. `readDba` returns the boxes of figures it expected and did not get (`holes`); `readHoles` draws each large and reads it as one line; a mark or two with no cents is the form's dash for zero. Then, in order: a total the form prints twice (total cost / original contract amount, completion to date, change orders) is taken from the place that agrees with the lines; the one gap in a column is its total less the rest; a misread digit is put right where the column misses its total by exactly what fits that line's printed percent; and a column still off has every figure in it, and its total, read a second time on its own (`recheck`). Reading stops at the summary — nothing after it is read.
- **Filing**: a PDF whose printed number is another application's that has its own PDF is filed under the number in its file's name, if that is free (No. 11 is printed "PAY ESTIMATE NO. 10"; said on the upload line). A new contract takes the summary's 5% on work and 0% on stored material. Certifying puts the signature on the first APPROVED line (the architect's), the date on its DATE line, and the amount beside "total amount payable this estimate" (the form has no line for one; it can be dragged or left off).
- **Review**: no "billed past its scheduled value" for a row with no scheduled value and no work (material stored, listed apart).
- **Result, all 24** (reader in a test browser): 30 schedule lines each, change orders 0→21, stored material on 5, 6, 7, 10, 13; on every one the lines come to the form's totals in all four columns and the summary's sums hold; each estimate's "previous payments" is the one before's "due to date" except No. 10 (below). Unread: No. 1's "amount payable" (written over by hand). Eight were also read from the contractor's unsigned scan of the same estimate (2, 4, 7, 13, 16, 18, 21, 24): every line and total identical; No. 2's summary differs by one cent in two figures between the two copies.
- **Uploaded in order to a stand-in project in the test browser** (nothing in production): 24 applications, contract $4,136,457 at 5% / 0%, 52 schedule lines; 21 "Adds up"; to look at — 10 (previous payments $1,853,955.98 against No. 9's $1,957,819.14 due to date: the certified No. 9 was revised afterwards), 11 (lines 14 and 23: "last estimate" more than No. 10 had complete — No. 10 had material stored) and 14 (line 14, the same after No. 13). As printed, not misread: No. 3 is dated April 4, 2024 and No. 11 is numbered 10.
- The 17 other pay app PDFs on hand read identically to before. Checks: `paydba.test.ts` (new: a made-up estimate typed and as a scan with holes, the split across two estimates, another form left alone), `paytable.test.ts`, `payreview.test.ts`, `payname.test.ts`, `t_payauto.py`, `t_payreview.py`, `t_payfix.py`, `t_readsetup.py`, `t_pay.py`.
- Production, read only: Devil's Den's Application 1 (the contractor's own sheet) and its schedule lines had already been removed in the app; its contract is still there at 9% / 9% with nothing on it. So: the first PDF filed on a contract that has no applications and no schedule lines sets its sum and retainage as a new contract's would be (`terms` in `PayApps.tsx`) — the first estimate uploaded there makes it 5% / 0%. No test upload was made to production, so there was nothing to delete.

## 2026-12-16 — Pay applications: line numbers shown on a form that prints none
Jacob, 13:21: the DBA pay apps have no line numbers — add them when the overlay is turned on in the PDF view, and use them when referencing lines.
- Rows numbered by their place carry `numbered` (`TableRow`, `SheetRow`); `zonesOf` gives each a `num` zone, drawn by `PdfStrip` as a small badge at the row's left ("1"…"30", "CO1"…), in one column down the page. On with "Show overlay"; with the overlay off, a line pointed at from the review ("Show on the PDF", "Show where it was read") still carries its badge.
- Findings, the billed list and the full sheet already call lines by these numbers ("Line 14").
- The overlay no longer bands the this-period column a second time as "Completed & stored" on the state form.
- Checks: `paydba.test.ts` (the badges), `t_payreview.py`; Pay Estimate 10 in the test browser: 37 badges with the overlay on (30 lines, 7 change orders), none with it off, "13" beside line 13 when shown from the review.
