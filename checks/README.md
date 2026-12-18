# Checks

The app driven in a real browser against a stand-in backend: every Supabase request is answered
from fixtures in `common.py`, so nothing here reads or writes the production database.

    ./serve.sh                 # build against the stand-in and serve on :4173
    python3 t_offline.py       # cold start with the network cut
    python3 t_field.py         # take a project to the field, go offline, open a sheet
    python3 t_obs.py           # a run of observations kept offline and sent on reconnect
    python3 t_pay.py           # set a contract up by hand from a pasted schedule of values
    python3 make_payapps.py && python3 t_payreview.py   # pay applications: drop PDFs, the review, mark a line down, sign, certify on the PDF (PREMIG=1: before migration 0062; PDFS=a.pdf,b.pdf: other applications)
    python3 t_signature.py     # signing with a pencil: pen strokes ink the pad, a palm after the pencil leaves nothing, Keep stores it
    node --experimental-strip-types payreview.test.ts   # the review's arithmetic: the math, the carry, what is billed, the amount certified
    python3 t_notebook.py      # the field-notes and meeting-notes books on desk and phone
    python3 t_arrange.py       # arrange a notebook page: desk, tablet, phone; text boxes and checklists
    python3 t_arrange_premig.py  # the same before migration 0044: kept on the device, new blocks greyed
    python3 t_noscroll.py      # a full notebook page: nothing scrolls inside a block
    python3 t_arrange_reach.py # arranging a page longer than the screen: edge scrolling, touch settings
    python3 t_obstabs.py       # Observations tabs: All, General, Field Notes (one page), Punch list; "premig" for before 0045
    node --experimental-strip-types obspages.test.ts   # which field-notes page an observation is on
    python3 t_projpeople.py                         # anyone on a project adds people to it from the Overview; no remove there
    python3 t_punchdrag.py [phone]                  # punch list order top to bottom; drag items and locations; import pasted items; menus
    python3 t_names_project.py                      # attendee picker: this project's people only; other projects as fill-in
    python3 t_phoneacts.py [phone]                  # Save/Cancel on the circle menu of a punch item; kept above a keyboard
    python3 t_punchby.py                            # punch list: Made by (one person's items)
    python3 t_punchsel.py                           # punch items: ctrl/shift-click, right-click copy/cut/paste/delete, across lists
    python3 t_notes.py                              # drawing notes: + and − text size, corner resizes the box and wraps, words in the box colour, several leaders (tip drag, double-click off, undo)
    python3 t_multisel.py                           # Shift-select on drawings: restyle, move, scale, one undo, Shift-sweep, Delete
    python3 t_padgroup.py                           # sketch pad: Shift-click several, scale by the frame corner, one undo
    python3 t_manualmark.py                         # project manual: Mark up on a section (shared tools), saved by section and page; no button without the table
    python3 t_marktools.py                          # drawing markup: Undo/Redo over every change, weights (and after drawing), highlighter
    python3 t_padundo.py                            # sketch pad (PHONE=1 for the circle bar): shared tools, undo of a re-weighting, highlighter weights, Ctrl+Z
    python3 t_ovarrange.py                          # Overview: right-click/hold a card to size, move, hide, add back, reset; drag; per person and screen
    python3 t_punchsend.py                          # phone: hold, tap more, Move to / Copy to another list; CAzen's camera on a phone, file chooser on a computer
    python3 t_photoquick.py                         # photo window: at once on a weak or no signal; Draw/Retake/Remove/Done; not over typing; Personal preferences → Photo caption bypass
    python3 t_embed.py                              # the meeting-notes book framed in archMGMT: nothing of CAzen around it, milestone link, Team names, Make task
    python3 t_hide.py                               # Projects: right-click a project to hide it until it is needed; a button under the list shows the hidden ones
    python3 t_staleobs.py                           # saving an observation keeps photos added elsewhere
    python3 t_recover.py                            # Recover… lists stored photos nothing shows, puts them back
    python3 t_photoinfo.py                          # hover a photo: taken when, by whom; recorded with EXIF time
    python3 t_tplattach.py                          # template editor: attach under another item; observations shown for a field report
    python3 t_sketchpdf.py                          # field report: the page's sketch offered in the photographs, prints when chosen
    python3 t_arrange.py                            # arrange an observation's photos (move, size, crop, hide); the window is the ribbon at its printed width; the preview redraws
    node --experimental-strip-types exportname.test.ts  # export file names: project name - report type - date
    python3 t_headmenu.py                           # a block heading's right-click menu opens at once, on or beside the words
    python3 t_undo.py [phone]                       # undo / redo on a notebook page: Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, the circle menu
    node --experimental-strip-types pagehistory.test.ts  # what is a step, undo, redo
    python3 t_plusn.py [phone]                      # + on category headings types a note in; a note dragged onto another makes a subcategory; heading hover/right-click
    python3 t_obsleave.py                           # a new observation survives a click outside and Escape; Cancel asks first; photo sources as buttons
    python3 t_editwords.py                          # changing a note's words shows all of them, board and spread; double-click, right-click, hold
    python3 t_scannotes.py                          # notes from a scan: copy the request, paste the AI's reply, preview, add under the page's headings (phone)
    node --experimental-strip-types scannotes.test.ts  # the request and how a reply joins the notes
    python3 t_punchbatch.py                         # several punch lists chosen (Shift/Ctrl-click), exported as one PDF or a .zip of PDFs
    node --experimental-strip-types zip.test.ts     # the .zip writer
    python3 t_punchphotos.py                        # punch list photos: the same viewer as field documentation; caption when taken, Draw on it; both print
    python3 t_replace.py                            # replace an issued document: same entry and number, new PDF
    python3 t_filedate.py                           # export file name takes the report's own date, not today's
    python3 t_closing.py                            # field report: closing line after the observations, before the photo pages (with captions)
    python3 t_untag.py                              # take a trade off an observation; remove a tag from the project's list
    python3 t_punchcols.py [phone]                  # punch list columns chosen by right-clicking the headings; sort and filter by a column, the heading's toggle clears it
    node --experimental-strip-types sheetfor.test.ts  # report photographs pick up captions written on the page
    python3 t_frobs.py                              # field report: observations as ribbons under the notes (N=12 to run onto more pages)
    python3 t_punchbreak.py                         # punch PDF: a heading always goes over with its first item
    python3 t_brandtitle.py                         # punch list name and field-notes page title in the firm's colour
    python3 t_punchhead.py                          # punch PDF margins from the header; settings window; header rows (FR_LAYOUT=… for a firm layout)
    node --experimental-strip-types agenda.test.ts     # an agenda: carry-forward and its outline
    python3 t_places.py        # numbers, trades, one observation in several places, the Agenda block and its PDF
    python3 t_unfold.py        # a folding phone opened mid-use: each corner menu tapped before and after widening
    python3 t_people_groups.py
    python3 t_phone.py
    python3 t_aicheck.py
    python3 t_aicheck_phone.py # the AI review on a phone: in the notebook frame, accept / reject / apply
    python3 t_blankpage.py     # a page starts with what was chosen; hide from a heading; Add from the corner ("phone" too)
    python3 t_spreadmenu.py    # on the spread: right-click or hold a note or category, Edit the words
    python3 t_spread.py        # the notes spread: open, move anywhere, combine two loose notes, file, take out ("phone" too)
    node --experimental-strip-types fill.test.ts       # blocks widen and lengthen into room left by hidden ones
    node --experimental-strip-types spread.test.ts     # the notes spread: names for places, two loose notes combined
    python3 t_reorder.py       # rearranging the notes board: a category before another, a note beside a note
    node --experimental-strip-types dropempty.test.ts  # reports leave out empty categories, and say which
    python3 t_neworder.py
    python3 t_boardmenu.py
    python3 t_pagephotos.py
    python3 t_zoomphoto.py
    python3 t_tabs.py
    node --experimental-strip-types layout.test.ts     # the notebook page grid
    python3 t_frames.py 4      # dropped frames while zooming and panning a hatch-heavy sheet
    python3 t_markup.py        # Delete, undo, and the question on leaving markup
    python3 t_zoom.py 4        # zoom a hatch-heavy sheet at a quarter CPU speed: how long the drawing is gone, time to sharp
    python3 t_pr.py            # price a proposal request, decide it, roll it into a change order
    python3 t_tag.py           # issue tags by trade, and tagging an observation to a drawing
    python3 t_access.py        # people and access: list, per-project access, invite
    python3 t_relink.py        # a fresh link for someone listed opens under their row; each copy names only them
    python3 t_repeats.py       # a section number bound in twice: keep one, combine, renumber (repeat_spec.pdf)
    python3 t_changedoc.py     # a change document as one PDF: cover, manual pages into their sections, drawings (change_doc.pdf)
    python3 t_changedrop.py                         # Change Documents: a PDF dropped on Create new document opens the Drawings upload, read and filed
    node --experimental-strip-types changedoc.test.ts  # sorting a change document's pages, reading its cover, splicing manual pages
    python3 t_sched.py         # read a scanned schedule (scan.pdf), tie it to pay lines, keep it
    node --experimental-strip-types notes.test.ts      # where a typed note is filed
    node --experimental-strip-types schedule.test.ts   # the schedule reader and the tie suggestions
    python3 t_schedmove.py                          # schedule chart: click an edge to add a line there; drag lines and headings between categories
    node --experimental-strip-types schedmove.test.ts  # where a moved or added schedule line goes, and what is saved for it
    node --experimental-strip-types sov.test.ts   # the schedule-of-values reader

Needs Python Playwright and Chrome. Screenshots are written beside the scripts and are not kept.
    python3 t_filed.py         # several sheets chosen, right-click → Change discipline, and back by number
    python3 help_shots.py [--only id] [--strict]   # the Help manual's pictures, from every topic's tour over a made-up project (help_demo.py); lists any step whose target is gone
- `t_tablefit.py` / `tablefit.test.ts` — table columns sized by need; notice for cut text; smaller type option (12/3)
- `t_nozoom.py` — touch screens: no box under 16px on the punch list or in the photo window (12/3)
- `t_handrows.py` / `handrows.test.ts` — photo table: drag photos between rows, new rows, row heights; PDF follows (12/3)
- `t_camera.py` / `cameraturn.test.ts` — camera: pinch and lens buttons, sideways shots turned upright, Rotate, Remove asks (12/14)
- `weather.test.ts` — weather: conditions and temperature each from the nearest reading that has it (12/14)
- `t_dragphotos.py` / `dragorder.test.ts` — documentation photos dragged into order, mouse and finger (12/14)
    python3 t_hidephoto.py                          # documentation photos: right-click Hide from field report (faded, saved), Show again, preview size
    python3 t_multiphotos.py                        # documentation photos: Ctrl/Shift-click several, drag one to move them all
- `t_scansignin.py` — notes from a scan with a sign-in sheet: asked for, written as Name | Company | Email, added to the attendees (12/15)
- `t_dropfiles.py` — documentation photos dropped in from the computer's files (12/17)
- `t_newerbuild.py` — the newer-version bar comes up for each new release, even after Not now (12/17)
- `t_duocover.py` — iPhone Duo cover display: the full width for a home-screen app; nothing else changes (12/17)
- `t_carryover.py` — field report: open observations from earlier visits added in the preview, printed with when first observed, kept with the report (12/18)
- `t_photopan.py` — photo table: a trimmed photo slid within its cell; click still opens it; kept and printed so (12/18)
- `t_rowcount.py` — photo table: − / + per row; a row whose photos change shows them whole (12/18)
- `t_issueagain.py` — a field report issued twice from its page keeps the page's day, time and weather; the second replaces the first (12/18)
- `t_temperature.py` — weather saved without a temperature gains it (page and report), at the project's location (12/18)
