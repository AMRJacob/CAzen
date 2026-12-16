# CAzen — Executive Summary

This file in the repository is the source; the project-knowledge copy "CAzen Executive Summary" is written from it (last updated 2026-12-16).

## Purpose

One place for every architect-side construction administration task on a project: current documents, their full revision history, the contract, and every piece of CA paperwork the architect issues or reviews.

The test for every feature is time saved: after a one-time setup, nothing should be typed twice. Forms fill themselves in from the firm, the project and the last form issued, and the user can override any value.

Part of it covers ground BIM360/ACC already covers for CA (sheets, revisions, links, search, punch lists), but it is built to be cleaner and quicker to use.

## Core capabilities

1. **Drawings and project manual** — upload sets in rounds (each with a name, date and revision mark); sheets replace the current ones and every earlier revision stays viewable, with the set as of any date. Title block templates read each sheet's number, title and revision mark (one per layout, e.g. each consultant). Sheets sort by discipline order (firm default, per-project override). The words on every sheet are searchable, sheet numbers on a drawing link to that sheet, links can be drawn by hand, and unusually large PDFs get a warning. The project manual sits under Drawings, split by section number.
2. **Contract library** — owner-contractor agreement, general and supplementary conditions, owner-architect agreement and other governing documents; read-only once executed.
3. **Document creation** — field reports, ASIs, PRs, RFI responses and CCDs; auto-numbered, autofilled with override, CSI suggestions while typing. An ASI or PR prompts for its cover sheet and joins cover and attachments into one PDF to email. Field reports have separate Observations and Notes boxes, plus photo pages.
4. **Submittals** — auto-generated cover sheet with the firm's action stamp; spec section and division suggested; resubmittal chain and consultant routing.
5. **Pay applications** — drop the contractor's PDFs (one or many, printed or scanned); each is read and filed under its own number. One review page per application: whether the math adds up and carries on from the last application, the lines billed this period against how far along they say they are, and the amount to certify. Certifying writes the amount, the reviewer's stored signature and the date on the contractor's own PDF.
6. **Markups** — one tool for everything drawn on a sheet: freehand, arrows, boxes, revision clouds, notes and dimensions, in five colours. Markups belong to the sheet rather than to the revision they were drawn on, so they survive a reissue; the revision is recorded as provenance, the viewer says when a markup predates what is on screen, and they can be brought forward once checked. Scale is set per sheet by drawing a line along something of known length, and every dimension reads from it. Anyone on the project may draw and may retype a note; only the author may remove a markup.
7. **Punch list** — a document of its own, under its own menu item, not a kind of markup. Items are numbered, carry a status and a trade, and reference a sheet and the rectangle of it they are about, so the document shows a clip of the drawing beside each item. On a sheet they appear as a layer that can be turned on and off, and they are added by their own method rather than through the markup tools.
8. **Firm branding and form templates** — one firm per deployment, editable in Settings; logo, letterhead and accent colour; template editor per form type; templates can be started from a firm's existing PDF forms.
9. **AI access** — project text stored so an AI assistant can help review submittals, check standards and search in the field.

## Where it stands

As of 2026-11-19. The running record of how each piece was built is `docs/BUILD_LOG.md`.

| Feature | Status |
| --- | --- |
| Sign-in, invites, create password | Live |
| People and access: add someone from Settings and copy a link to send them yourself (no email is sent), firm roles, per-project access | Live (2026-11-19); no real invitation made yet |
| Tag marks: shape, colour, letters or a sketched mark per trade or tag, set in Settings; tagging a drawing with pan and zoom; observations as dots that open on hover | Live (2026-11-19); checked in a test browser only |
| Pad: drag-out text boxes that wrap and resize, redo | Live (2026-11-19); not yet used on the iPhone |
| Field report photo table: rows of matched height, crop / caption / reorder / leave out before issuing, previewed as it prints | Live (2026-11-19); checked in a test browser only |
| Google Photos album as a photo source | Not built — needs a Google Cloud OAuth client (Photos Picker API) |
| Projects and project switcher; project location (address search, map pin, Open in Maps) | Live |
| Project overview page: contract sum, percent complete, last three observations, last issued document of each kind; where a project and a closed notebook land | Live (2026-11-19); checked in a test browser |
| Drawings: upload rounds, split, revision history, set as of date, title block templates, discipline order, search, links between sheets | Live |
| Markups, dimensions and scale on sheets; markups carried across revisions | Live |
| Project manual: split by section, revisioned, searchable | Live |
| Document creation (field reports, meeting notes, ASIs, RFI responses, PRs, CCDs), form template editor, templates started from a firm PDF | Live |
| Change documents register; rows editable (number, subject, date); change to contract cost and time per document, totalled at the top | Live (cost, time and editing 2026-11-19) |
| Observations with photographs and pins on the sheet; punch list; field report written from a visit's observations | Live |
| Note pads (handwritten, live across devices) | Live |
| Pad: arrow tool, leaders from text boxes, six colours, contrast (a white edge for drawing over photographs) | Live (2026-11-20); test browser only |
| AMR field report template redrawn from the firm's own report (red title, grey bar, firm corner); SEE ATTACHMENT FOR PHOTOGRAPHS when photos are attached | Live (2026-11-20) |
| Pay applications (G702/G703 layout, retainage steps, stored material) | Live |
| Setting a contract up in the app, with a pasted schedule of values | Live (2026-11-19) |
| Construction schedule against pay applications | Live |
| Schedule read from the contractor's PDF (printed or scanned), rows found by their line numbers, unsure cells in red; activities tied to pay lines by name | Live (2026-11-19); on the one real scan tried, all 57 lines read |
| Re-read titles and dates on sheets already uploaded (select several, right-click) | Live (2026-11-19); not yet tried on real sheets |
| Pay applications read from the contractor's PDF, printed or scanned, with no template: columns found by where the figures line up and by the sheet's own arithmetic, every line accounted for by its line number, each column checked against the printed grand total, misread figures mended from the row and said to be | Live (2026-11-20); read in full on two real applications (Westrock App 8, 80/80; UCA CW Loop App 8 from a scan, 83/83) |
| Trade board: pay lines and schedule activities filed under CSI divisions on a pan-and-zoom board, first placed from their words; each division's billing read against the schedule's dates and reported percent | Live (2026-11-20); test browser only; nothing filed on a real project yet |
| Change orders in the register offered as schedule-of-values lines with their figure (their own, or the sum of the proposal requests they cover), and tied to them | Live (2026-11-19); checked in a test browser only |
| A second contract on a project, added from Pay applications | Live (2026-11-19) |
| Forms shown as the printed page and edited by clicking a part of it; the list of fields one tab away | Live (2026-11-19); checked in a test browser only |
| Gantt colour per activity | Built (2026-11-19); waiting on migration 0041 |
| Schedule issues: each read-in kept with what it changed and the schedule as it stood | Built (2026-11-19); waiting on migration 0039 |
| Notebooks (field notes and meeting notes): a full-screen page a day — names, typed notes, sketch, labelled photo gallery, observations; report exported from the page | Live (2026-11-19); not yet used on the iPhone |
| Contract library | Live |
| Submittal cover sheet | Live |
| Firm branding in Settings; Requests & issues list | Live |
| File storage on Cloudflare R2, with copies to the project's CA folder | Live, prototype (needs the Cloudflare setup in docs/SETUP.md) |
| Field mode: take a project to the field, work with no signal, changes sent on return | Live; the app itself now opens with no signal (2026-11-19). Awaiting a check on the iPhone |
| Notebooks with no signal: pages, typed notes, photographs, sketches and attendees kept on the device and sent when it is back; project list hatched until they are | Live (2026-11-19); checked in a test browser, not yet on the iPhone |
| Downloaded projects update themselves whenever the app is open with signal; hatched when not matched to the office within a day; removable from the device by holding the project | Live (2026-11-19); checked in a test browser, not yet on the iPhone |
| Search of the words on drawings with no signal, from the copy on the device | Live (2026-11-19); checked in a test browser only |
| Submittal register: log received, send to a consultant and back, review and return, resubmittals (R1, R2…), days out and late | Live (2026-11-19); checked in a test browser only; no submittal logged on a real project yet |
| Several drawing tags per observation, on one sheet or several; tag type chosen on the drawing | Live (2026-11-20); checked in a test browser only |
| Outlined schedules read from a scan (levels, summary rows, contractor IDs), with handwriting and coloured ink filtered out; levels fold on the Gantt | Live (2026-11-23); checked in a test browser with a Kinco scan |
| Schedule benchmarks (punch list, completion, dry-in, inspections, milestones) on the project Overview | Live (2026-11-23); checked in a test browser only |
| Pay applications: New application from a dropped PDF; schedule of values set up from the PDF when there is none; columns rounded as the contractor rounds them (blue, exact on hover); every figure on the contractor's PDF (lines, totals, G702) set against CAzen's own arithmetic, differences listed and marked red; single cells rounded their own way (burnt orange); change orders picked out of the PDF and the cover sheet's change order summary checked; several lines selected at once to mark as change orders or headings; the PDF side by side with the figures; uncertify to correct; dollar boxes typed as $1,234.56 everywhere | Live (2026-11-23); checked in a test browser |
| Addenda in the change documents register, with their own form; each change document downloadable as one PDF (cover, manual sections, sheets) | Live once pushed (2026-11-24); checked in a test browser |
| Pay applications: differences from the contractor's PDF explained by cause; the PDF's period and date taken; retainage rounded application by application | Live once pushed (2026-11-24); checked against production data read locally |
| Help: a searchable how-to manual in the app (25 topics: drawings and manual, notebooks and observations, pay applications and schedule), pictures with arrows retaken from each build, "Show me" tours over the real screen; CI fails when a topic points at something the app no longer has | Live (2026-12-01); test browser only |
| Schedule chart: a line added on the edge between two rows (lit on hover, opened as a milestone to type over); rows and headings dragged up and down into other headings; hand-added lines keep their place when the next issue is read | Live once pushed (2026-12-03); checked in a test browser only |
| Pay applications rebuilt around the contractor's PDF: drop several at once; one review page (the math, billed this period with a % to certify per line, the amount); schedule-of-values changes between applications listed, nothing to match by hand; certify and sign on the PDF with a per-person signature (Settings → Signature) | Live once pushed (2026-12-03); checked in a test browser against UCA Pay Apps 9 and 10; migration 0062 applied 2026-12-04, so a signature is kept with the person's account and is there on every device |
| Pay applications on any contractor's form: more wordings, numbers, dates, subtotals and page totals read unaided; where a form still can't be made out — only when something doesn't add up — the PDF is shown with a tag on each column and cover figure to drag into place, green when the sums hold; kept with that application and used for the ones after it, shown again on a later one if the contractor moves things | Live (2026-12-04); checked on made-up forms and the UCA and Westrock PDFs in a test browser |
| Pay applications: right-click (or hold on) any figure taken from the PDF to see where it was read, type a correction over it, or move its column or cover figure in the reading setup; corrections are marked, kept with the review through a re-read, and can be put back; Download and Reading setup in the PDF preview; signatures kept with the account | Live (2026-12-04); checked in a test browser on made-up pay apps |
| Pay application sheets printed in whole dollars, in dollars and cents, or a mix column by column; a percent column with or without its sign; an application number written in words; a numbered heading with no figures; "no continuation sheet" replaced by what was actually found; the reading setup working on scans | Live (2026-12-07); the UAPB Health and Allied Sciences pay app reads in full (32 rows, every total), UCA 1–10 and Westrock 1 read exactly as before |
| Pay applications: Ignore on any finding (set aside as intended, can be brought back); the retainage finding names the lines with none held; "Read every PDF again" and "Look for PDFs already uploaded" under the list; a "Read from" switch in the PDF preview showing where each figure was read | Live (2026-12-07) |
| Pay application covers where the file's words are a scanner's reading with figures broken in pieces: the cover is read from its picture as well and each line takes the figure the cover's own sums hold for | Live (2026-12-11); Westrock Pay App 9 reads as printed, UCA 1–10, Westrock 1 and UAPB read exactly as before |
| Pay application PDF preview: Show overlay / Hide overlay in the corner of the page, each zone right-clicked to move where it is read from; row titles shown by the schedule's spelling where a scan's words are broken | Live (2026-12-14); test browser only |
| Pay applications: any row of a PDF's sheet made a heading by right-click (or a line again); it keeps and counts its own figures and stays a heading on later pay apps | Live (2026-12-15); test browser only |
| Pay applications from a scan whose own text gives each figure in pieces ("108" ",000.00"): the pieces are read as one figure; boxed cover figures read; a picture-only cover figure one digit off its sums put right | Live (2026-12-16); Westrock Pay App 9 (both scans) reads as printed, all other pay apps on hand read exactly as before |
| Pay applications: when the reader is improved, an out-of-date reading is read again on its own from the PDF on file, only where the result is no worse; corrections, ignored findings, headings and certificates kept | Live (2026-12-16); test browser only |
| Pay applications on a contractor's sheet with no "from previous" column; a legend for the findings' colours; the retainage finding can set the contract's rate | Live (2026-12-16); from the stored reading of Devil's Den Application 1, its PDF not seen |
| Pay applications on the state's Periodic Pay Estimate (the DBA form used on State Parks work): recognised and read by its own template — schedule lines, change orders, stored material, summary — typed or scanned; AIA and contractors' own forms read as before | Live (2026-12-16); all 24 Devil's Den estimates read with every total agreeing, in a test browser |
| AI access to project content | Planned |

## Decisions made

- Repository on Jacob's personal GitHub account; app on GitHub Pages; backend on Supabase.
- One firm per deployment, branding editable in Settings.
- The architect uploads contractor submittals and RFIs for now; outside logins come later.
- Default templates follow AMR's existing forms; each firm can edit its own.
- Wishlist and bug reports live in the app (Settings → Requests & issues). Anyone in the firm can add; admins set status (under review, planned, in progress, complete, infeasible, duplicate, won't do) and reply. Claude works the list through the database.
- Files (prototype): Cloudflare R2 free allowance (10 GB a month, no download fees) so files open on a phone, with copies written to each project's CA folder from office computers. A cap (9.5 GB total, 100 MB a file, editable by admins) keeps it inside the free allowance, and Settings shows usage per project. Move to R2 paid storage ($0.015 per GB-month) if adopted; Google Drive via a firm-approved CAzen account stays an option.

- Markups are associated with the sheet, not the revision, and can be brought forward to the current revision deliberately. Punch items are a separate record type with their own menu item and their own way of being placed, shown over sheets as a layer.
- Sheets are reduced only when asked, never automatically, and resolution is worked out per image from how large it is drawn rather than from a dpi figure alone.

## Open items

- Firm sign-off on storing project documents in Supabase.
- AMR letterhead PDF (if a background letterhead is wanted).
- Pilot project.
- Relationship to ACC/BIM360: standalone, or eventually pull sheets from ACC?
