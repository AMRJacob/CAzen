import type { HelpTopic } from './types'

/**
 * The user manual. When a screen changes, the topic that describes it changes in the same commit.
 * Targets prefer `[data-help="…"]` anchors on the element itself; the build reports any target it
 * cannot find (checks/help_shots.py), which is how a topic that has fallen behind is caught.
 *
 * Written for the people using CAzen on a project — nothing here about how CAzen is built.
 */

const DEMO = 'help-demo/'   // made-up PDFs served beside the stand-in build, for the pictures only
const OPEN_SHEET = { click: '[data-help="sheet-row"]' }
const OPEN_FIELD_PAGE = { click: '.nb-toc-title' }
const OPEN_PUNCH = { click: '.pb-list' }
const LAST_APP = { click: '.pay-apps tbody tr' }

export const TOPICS: HelpTopic[] = [
  // ---------------------------------------------------------------- Getting around
  {
    id: 'getting-around',
    area: 'start',
    title: 'Getting around a project',
    summary: 'Choose a project, move between its parts, and open the notebooks.',
    keywords: ['menu', 'navigate', 'switch project', 'sidebar', 'overview', 'phone menu', 'start'],
    steps: [
      { text: 'Choose the project at the top of the menu. Every page below it belongs to that project; the project’s Overview is where you land.', route: '/project', target: '.project-switch' },
      { text: 'The Overview shows the contract sum, progress from the latest pay application, schedule benchmarks, the latest observations and the last document of each kind issued. Each line opens the page it came from.', target: '.overview .ov-card' },
      { text: 'Documents — drawings, project manual, submittals, change documents, pay applications, schedule and contracts — are listed under Documents.', target: '.sidebar nav .nav-group' },
      { text: 'The three books are the notebooks: Fn for field notes, Mn for meeting notes and Pl for punch lists.', target: '.sidebar .nb-tome-fn' },
      { text: 'Help is at the foot of the menu, with Settings. On a phone, tap the CA circle in the bottom-left corner, then More, for the same places.', target: '[data-help="help-link"]' },
    ],
    notes: [
      'On a phone the menu is the CA circle in the bottom-left corner; it opens a bar of the places used most, and More holds the rest.',
      'The CAzen mark at the top of the menu goes back to the list of all projects.',
    ],
  },

  // ---------------------------------------------------------------- Drawings and Project Manual
  {
    id: 'find-a-sheet',
    area: 'drawings',
    title: 'Find and open a sheet',
    summary: 'Search the current sheets by number, title or the words on the drawings, and open one full screen.',
    keywords: ['drawings', 'search', 'sheet', 'open', 'viewer', 'find text', 'zoom', 'pan', 'jump to'],
    steps: [
      { text: 'Open Drawings. The current sheets are listed by discipline in the project’s sheet order.', route: '/documents', target: '[data-help="sheet-row"]' },
      { text: 'Type in the search box to narrow the list. It matches sheet numbers, titles and the words printed on the drawings.', target: '[data-help="sheet-search"]' },
      { text: 'Click a sheet to open it. Pinch or use the mouse wheel to zoom, and drag to move around the sheet.', setup: [OPEN_SHEET], target: '.sheet-viewer', missing: 'This appears once a sheet has been uploaded.' },
      { text: 'Jump to another sheet from the list on the left, or with the ‹ › buttons at the top left.', target: '.sheet-viewer input[aria-label="Filter sheets"]' },
      { text: 'Find on sheet highlights a word wherever it appears on the open sheet.', target: '.sheet-viewer .sv-find' },
    ],
    notes: [
      'Close (top right) or Escape returns to the list.',
      'A project taken to the field can be searched and opened with no signal, from the copy on the device.',
    ],
  },
  {
    id: 'upload-drawings',
    area: 'drawings',
    title: 'Upload a set, revised sheets or a change document',
    summary: 'Add drawings in rounds — a full set, a few revised sheets, or an ASI or addendum as one PDF with its cover, manual pages and drawings.',
    keywords: ['upload', 'set', 'revision', 'addendum', 'asi', 'bulletin', 'ccd', 'change document', 'pdf', 'sheets', 'cover', 'spec pages'],
    steps: [
      { text: 'On Drawings, click Upload a set or revised sheets (on a phone: the CA circle → More → Upload).', route: '/documents', target: '[data-help="upload"]', missing: 'On a phone this is under the CA circle → More → Upload.' },
      { text: 'Say what it was issued as — bid set, addendum, ASI and so on — with its name, date and subject. These are read from a change document’s cover when there is one, and can be typed over.', route: '/documents?upload=1', target: '[data-help="upload-kind"]' },
      { text: 'Drop the PDF (or several) on the box, or click it to choose them.', target: '[data-help="upload-drop"]' },
      { text: 'Each page is sorted into a part. A change document’s own cover and narrative pages become its Set Introduction.', setup: [{ file: '[data-help="upload-drop"] input', url: DEMO + 'change_doc.pdf' }], target: '[data-help="upload-intro"]', missing: 'This appears after a PDF has been dropped in.' },
      { text: 'Project manual pages are read by their running footers: a new section is added, and a reissued page replaces the page with the same number.', target: '[data-help="upload-manual"]', missing: 'This appears when the upload has project manual pages.' },
      { text: 'Drawings are listed with their sheet number, title and revision mark from the title block. Click rows to choose them (Shift for a run, Ctrl for one more), then right-click to move them to another part or out of the upload.', target: '[data-help="upload-drawings"]', missing: 'This appears after a PDF has been dropped in.' },
      { text: 'Check the list, then Save. The upload shrinks to a card in the top-right corner while it saves, so other work can go on.', target: '[data-help="upload-save"]', missing: 'This appears after a PDF has been dropped in.' },
    ],
    notes: [
      'Sheets replace the current sheets with the same number; earlier versions stay in each sheet’s history.',
      'A change document saved this way also gets its entry in Change Documents, with its cover filed.',
      'Closing or reloading the tab while an upload is saving stops it — the browser asks first.',
      'A saved upload can be opened again from Sets and revisions → Pages to move pages between parts.',
    ],
  },
  {
    id: 'sheet-history',
    area: 'drawings',
    title: 'See earlier revisions and sets',
    summary: 'Step back through a sheet’s revisions, list every set and revision round, or see the set as it stood on a date.',
    keywords: ['revision', 'history', 'superseded', 'previous', 'sets', 'as of', 'date', 'issued'],
    steps: [
      { text: 'A sheet with more than one revision says how many in the History column. Click it to list them under the sheet.', route: '/documents', target: '[data-help="sheet-history"]' },
      { text: 'Set as of shows the whole set as it stood on a date. Show current goes back.', target: '[data-help="set-as-of"]' },
      { text: 'Sets and revisions lists every upload with its date, what it was issued as and its subject.', setup: [{ click: '[data-help="sets-tab"]' }], target: '[data-help="sets-table"]' },
      { text: 'In an open sheet, ⟨ and ⟩ step through that sheet’s revisions; “current” comes back to the newest.', setup: [{ click: '[data-help="sets-tab"]' }, { click: '.tabs [role="tab"]:first-child' }, { click: '[data-help="sheet-row"]:has([data-help="sheet-history"])' }], target: '.sheet-viewer .sv-revs', missing: 'This appears on a sheet that has been revised.' },
    ],
  },
  {
    id: 'markup',
    area: 'drawings',
    title: 'Mark up a sheet',
    summary: 'Draw, highlight, write notes, cloud changes and measure on a sheet; markups stay with the sheet through later revisions. The same tools mark up the project manual, sketches and photos.',
    keywords: ['markup', 'draw', 'pen', 'highlighter', 'highlight', 'cloud', 'arrow', 'note', 'text', 'measure', 'dimension', 'scale', 'area', 'redline', 'erase', 'delete', 'undo', 'redo', 'line weight', 'thickness', 'project manual'],
    steps: [
      { text: 'Open a sheet and click Mark up.', route: '/documents', setup: [OPEN_SHEET], target: '[data-help="markup"]', missing: 'This appears once a sheet has been uploaded.' },
      { text: 'Choose a tool: select, pen, highlighter, line, arrow, box, cloud, text, measure, area or eraser — then a colour and a line weight (fine, medium, broad). The tools can be dragged anywhere by their grip; on a phone they are in the circle menu at the bottom left.', setup: [{ click: '[data-help="markup"]' }], target: '.mk-palette' },
      { text: 'Before measuring, set the scale: draw a line along something of known length and type its length. Measure and Area then read in feet.', target: '.mk-palette [aria-label="Set scale"]' },
      { text: 'With Select, click a markup to move it or drag its corners; Shift-click (or Shift-drag a box around them) to take several and move, restyle or scale them together. A note is dragged by its frame, typed into with a click, and given leaders with its leader button, one per click, from any side; a corner changes the box and the words wrap, and + and − change the text size while typing. Double-click a leader’s end to take it off. Pick a colour or weight to change what is selected. Delete removes what is selected. Undo and Redo (or Ctrl+Z and Ctrl+Shift+Z) take back any change.', target: '.mk-palette .mk-grid' },
      { text: 'Click Done (or press Escape) when finished. Everything drawn is kept; leaving asks once whether to keep or discard what was drawn this time.', target: '.mk-palette .mk-done' },
    ],
    notes: [
      'Markups belong to the sheet, not the revision: they stay when the sheet is reissued, marked as drawn on an older revision.',
      'Anyone on the project can draw. Removing someone else’s markup asks first.',
      'The ⋯ menu on a sheet can hide the Markups or Observations layer to see the drawing bare.',
      'A project manual section has Mark up too, with the same tools (no Measure or Area, as a manual page has no scale).',
    ],
  },
  {
    id: 'observe-on-sheet',
    area: 'drawings',
    title: 'Record an observation on a sheet',
    summary: 'Put an observation exactly where it was seen on a drawing.',
    keywords: ['observation', 'pin', 'tag', 'sheet', 'location', 'issue', 'punch'],
    steps: [
      { text: 'Open the sheet and click Observe.', route: '/documents', setup: [OPEN_SHEET], target: '[data-help="observe"]', missing: 'This appears once a sheet has been uploaded.' },
      { text: 'Tap the spot on the sheet. The observation form opens with the sheet tagged; fill in what was seen and keep it.', noShot: true },
    ],
    notes: [
      'Observations on a sheet show as small marks in their trade’s shape and colour. Hover over one for its number and title, or tap it to open it.',
      'An observation can be tagged to several places, on one sheet or several — see “Record an observation”.',
    ],
  },
  {
    id: 'reread-sheets',
    area: 'drawings',
    title: 'Fix a sheet’s title, date or number',
    summary: 'Rename a sheet by hand, or read the titles and dates of several sheets again from their title blocks.',
    keywords: ['rename', 'title', 'date', 'revision date', 'title block', 'template', 'reread', 'wrong'],
    steps: [
      { text: 'Rename, at the right end of a sheet’s row when the pointer is over it, corrects its number, title or revision date by hand.', route: '/documents', target: '[data-help="sheet-row"]' },
      { text: 'Re-read titles and dates reads several sheets’ title blocks again. Click it, click the sheets (Shift-click for a run), then read them.', target: '[data-help="reread"]' },
      { text: 'The window lists what was read beside what is on record. Choose or make a title block template there, correct anything read wrong, and apply.', noShot: true },
    ],
    notes: ['Sheet order (beside it) sets the order disciplines are listed in for this project.'],
  },
  {
    id: 'project-manual',
    area: 'drawings',
    title: 'Upload and read the project manual',
    summary: 'Upload the manual once; it is split by section number and each section keeps its revisions.',
    keywords: ['project manual', 'specifications', 'specs', 'section', 'csi', 'upload', 'addendum', 'search specs'],
    steps: [
      { text: 'Open Project Manual and click Upload the manual (Issue revised sections once one is in).', route: '/manual', target: '[data-help="manual-upload"]' },
      { text: 'Say what it was issued as, then drop the whole manual — or just the sections an addendum reissues.', setup: [{ click: '[data-help="manual-upload"]' }], target: '.dropzone' },
      { text: 'The upload is split at each SECTION number and END OF SECTION. Check the sections listed — numbers and titles can be corrected, and a section bound in twice can be kept once or combined — then save.', noShot: true },
      { text: 'Click a section to read it: every page scrolls in one column, and the arrows step a page at a time.', noShot: true },
    ],
    notes: [
      'Reissued sections become the section’s next revision; the earlier one stays in its history.',
      'Manual pages that come inside a change document are filed into their sections by the drawings upload.',
    ],
  },

  // ---------------------------------------------------------------- Notebooks and Observations
  {
    id: 'notebooks',
    area: 'notebooks',
    title: 'Open a notebook and start a page',
    summary: 'Field notes, meeting notes and punch lists are books of dated pages.',
    keywords: ['notebook', 'field notes', 'meeting notes', 'punch list', 'new page', 'site visit', 'book'],
    steps: [
      { text: 'Open a book from the menu: Fn for field notes, Mn for meeting notes, Pl for punch lists.', route: '/project', target: '.sidebar .nb-tome-fn' },
      { text: 'The book opens on its contents — one line per page, newest first. Click a page to open it.', route: '/field-notes/reports', target: '.nb-toc-title', missing: 'Pages are listed here once one has been started.' },
      { text: 'The CA circle in the bottom-left corner is the book’s menu: New page, Duplicate a page, Delete a page and Close.', setup: [{ click: '.nb-menu-mark' }], target: '.nb-menu-contents' },
    ],
    notes: [
      'A new page is dated today. Duplicate copies a page’s title, attendees, location and notes to a new page dated today.',
      'Pages, notes, photos and sketches are kept on the device with no signal and sent when it is back.',
    ],
  },
  {
    id: 'field-notes-page',
    area: 'notebooks',
    title: 'Fill in a field-notes page',
    summary: 'Date and weather, who was there, typed notes sorted into categories, a sketch, photos and observations — one page per visit.',
    keywords: ['field notes', 'site visit', 'notes', 'attendees', 'weather', 'photos', 'sketch', 'categories', 'drag'],
    steps: [
      { text: 'The top of the page holds the date, time and weather (↻ looks the weather up from where the phone is) and the location.', route: '/field-notes/reports', setup: [OPEN_FIELD_PAGE], target: '.nb-weather', missing: 'Open or start a page first.' },
      { text: 'Click a name to edit it in place; Add name starts a new line, and typing offers people already known.', target: '[data-help="nb-add-name"]' },
      { text: 'Type a note and press Enter, then drag it into the category it belongs in. + on a category adds a subcategory; + Category adds a category.', target: '.nbd-type' },
      { text: 'Sketch opens a full-screen pad for drawing or writing by hand.', target: '.nb-pad' },
      { text: 'Take a photo or choose from the Library; a photo can be labelled after it is taken.', target: '[data-help="nb-photo"]' },
      { text: 'New observation records something seen on this visit; Add existing puts one already recorded on this page.', target: '[data-help="nb-observation"]' },
    ],
    notes: [
      'On a phone, hold a note still for a moment to pick it up; a quick swipe scrolls.',
      'The corner menu’s Arrange moves, resizes and hides the page’s blocks, and adds text boxes, checklists and an agenda — see “Arrange a notebook page”.',
    ],
  },
  {
    id: 'field-report',
    area: 'notebooks',
    title: 'Make the field report',
    summary: 'Turn a field-notes page into the issued field report on the firm’s template.',
    keywords: ['field report', 'report', 'issue', 'pdf', 'export', 'photographs', 'template'],
    steps: [
      { text: 'On the page, click Make the field report.', route: '/field-notes/reports', setup: [OPEN_FIELD_PAGE], target: '[data-help="nb-report"]', missing: 'Open or start a page first.' },
      { text: 'The report opens as it will print, filled in from the page. Click any part of it to change it; the page itself stays as it was.', setup: [{ click: '[data-help="nb-report"]' }], target: '.pf-pages', missing: 'Open or start a page first.' },
      { text: 'Observations print after the notes, one ribbon each; their photos can be ordered, sized and cropped to fit.', noShot: true },
      { text: 'Issue & download numbers the report, files it in Change Documents and downloads the PDF.', noShot: true },
    ],
  },
  {
    id: 'meeting-notes',
    area: 'notebooks',
    title: 'Keep meeting notes and an agenda',
    summary: 'A meeting-notes page per meeting, with an agenda that carries open items forward.',
    keywords: ['meeting', 'oac', 'minutes', 'agenda', 'old business', 'new business', 'meeting notes'],
    steps: [
      { text: 'Open Mn (Meeting Notes) and start a page for the meeting: attendees, notes and a sketch, as on a field-notes page.', route: '/field-notes/meetings', target: '.nb-toc-title', missing: 'Pages are listed here once one has been started.' },
      { text: 'For an agenda, open the page’s corner menu → Add → Agenda. Pick up from an earlier page to carry over its notes and anything its agenda left open.', noShot: true },
      { text: 'Tick items as they are resolved; ticking an observation closes it everywhere. Export PDF prints the agenda on the letterhead.', noShot: true },
      { text: 'Make the meeting notes issues the minutes from the page.', noShot: true },
    ],
  },
  {
    id: 'record-observation',
    area: 'notebooks',
    title: 'Record an observation',
    summary: 'One thing seen on site — with its room, trade, photos and place on the drawings — ready for a field report or punch list.',
    keywords: ['observation', 'issue', 'deficiency', 'trade', 'tag', 'photo', 'drawing tag', 'room', 'location', 'punch item'],
    steps: [
      { text: 'Open Observations and click New observation (or New observation on a notebook page).', route: '/field-notes/observations', target: '[data-help="obs-new"]' },
      { text: 'Type the room or location, then what was seen. Titles typed before are offered as you type.', setup: [{ click: '[data-help="obs-new"]' }], target: '.obs-form .obs-title-box' },
      { text: '+ Trade sets the trade, which gives the observation its mark and colour; + Tag adds tags of the firm’s own for filtering.', target: '.obs-form .obs-tag-open' },
      { text: 'Add photos with Camera or Library, and + Drawing tags the place on a sheet — as many places as needed.', target: '.obs-form .photo-add' },
      { text: 'Under For, choose whether it goes on a field report or a punch list. Keep it saves; Keep and add another keeps the room and trade for the next one.', target: '.obs-form .primary' },
    ],
    notes: [
      'Each observation gets a permanent number for the project, shown with its trade’s letters — e.g. “Gl · 14”.',
      'Observations are kept on the device with no signal and sent when it is back.',
    ],
  },
  {
    id: 'observations-list',
    area: 'notebooks',
    title: 'Find, close or delete observations',
    summary: 'The project’s observations in one list, by where they were made.',
    keywords: ['observations', 'list', 'filter', 'close', 'status', 'delete', 'general', 'punch list'],
    steps: [
      { text: 'All lists every observation; General those not made on a notebook page; Field Notes those on one page; Punch list the open punch items.', route: '/field-notes/observations', target: '.tabs[role="tablist"]' },
      { text: 'Set an observation’s status — Open, Being dealt with or Closed — on its row. Click its title to open it.', target: '.obs-list' },
      { text: 'Right-click a row (or use Delete at the bottom right of the observation) to delete it; it asks first.', noShot: true },
    ],
  },
  {
    id: 'punch-list',
    area: 'notebooks',
    title: 'Make a punch list',
    summary: 'Dated punch lists with items added quickly, sorted by room or trade, and exported on the title block.',
    keywords: ['punch list', 'punch', 'walkthrough', 'closeout', 'items', 'export', 'sort', 'room'],
    steps: [
      { text: 'Open Pl (Punch List). Give a new list its date and name and click Start it — or open one below.', route: '/field-notes/punch', target: '.pb-list', missing: 'Punch lists are listed here once one has been started.' },
      { text: 'Type the room or location and what needs doing, then Add. Photo, Library, Drawing and Tag add to the item as it is made.', setup: [OPEN_PUNCH], target: '.pb-room', missing: 'Start or open a punch list first.' },
      { text: 'Sort by room, trade, number or date; items are grouped under headings that follow the sort. Open only hides closed items.', target: '.pb-colhead', missing: 'Start or open a punch list first.' },
      { text: 'Tick an item to close it. Drag items or whole headings to reorder them; right-click the column headings to choose columns.', target: '.pb-tick', missing: 'Start or open a punch list first.' },
      { text: 'Export PDF prints the list on the title block, one ribbon per item, in the order on screen.', noShot: true },
    ],
  },
  {
    id: 'arrange-page',
    area: 'notebooks',
    title: 'Arrange a notebook page',
    summary: 'Move, resize, hide and add blocks — your own layout, per book and per kind of screen.',
    keywords: ['arrange', 'layout', 'widgets', 'blocks', 'text box', 'checklist', 'agenda', 'resize'],
    steps: [
      { text: 'On an open page, open the corner menu and choose Arrange.', route: '/field-notes/reports', setup: [OPEN_FIELD_PAGE, { click: '.nb-menu-mark' }], target: '.nb-menu', missing: 'Open or start a page first.' },
      { text: 'Drag a block to move it and its bottom-right corner to size it; blocks snap to a grid and never overlap.', noShot: true },
      { text: 'The menu while arranging adds a Text box or Checklist, shows hidden blocks again, resets the page, or discards the changes. Close keeps them.', noShot: true },
    ],
    notes: ['The layout is yours alone, kept separately for each book and for desk, tablet and phone.'],
  },

  // ---------------------------------------------------------------- Pay Applications and Schedule
  {
    id: 'pay-from-pdf',
    area: 'pay',
    title: 'Add pay applications from the contractor’s PDFs',
    summary: 'Drop the contractor’s applications — printed or scanned, one or several — and each is read and filed under its own application number.',
    keywords: ['pay application', 'pay app', 'g702', 'g703', 'pdf', 'scan', 'new application', 'read', 'contractor', 'upload', 'drop'],
    steps: [
      { text: 'On Pay Applications, drop the contractor’s PDFs on the box, or click it to choose them. Several can go in at once.', route: '/pay', target: '[data-help="pay-new"]', missing: 'This is on a computer; a phone shows the list only.' },
      { text: 'Each PDF is read and lands in the list by the application number printed on it. Dropping a single PDF opens its review straight away.', target: '[data-help="pay-list"]', missing: 'This appears once there is an application.' },
      { text: 'Click an application to review it.', target: '[data-help="pay-list"]', missing: 'This appears once there is an application.' },
    ],
    notes: [
      'On a project with no contract yet, the first PDF sets it up from its own cover sheet.',
      'A PDF for an application that already has one asks before taking its place.',
      'The PDFs are kept with the project’s files, under Pay Applications.',
    ],
  },
  {
    id: 'pay-review',
    area: 'pay',
    title: 'Review, certify and sign an application',
    summary: 'Three things on one page: whether the figures add up, what is billed against how far along the work is, and the amount to certify.',
    keywords: ['certify', 'sign', 'signature', 'retainage', 'math', 'percent complete', 'progress', 'this period', 'stored', 'uncertify', 'delete application', 'amount certified', 'columns', 'form', 'layout', 'read wrong', 'set up reading'],
    steps: [
      { text: 'The math: every row, the column totals and the cover sheet are checked, and “from previous” and line 7 are checked against the application before. Anything that doesn’t agree is listed; Show on the PDF opens the contractor’s PDF beside it.', route: '/pay', setup: [LAST_APP], target: '[data-help="pay-math"]', missing: 'Open an application first.' },
      { text: 'Billed this period lists only the lines being billed, each with where it stood and where it says it is now. To certify less on a line, type the % complete you’ll certify.', target: '[data-help="pay-progress"]', missing: 'Open an application first.' },
      { text: 'The amount to certify follows the lines marked down. Certify and sign shows the cover sheet with the amount, your signature and the date in place — drag any of them if the form is laid out differently — then downloads the signed PDF.', target: '[data-help="pay-certify"]', missing: 'Open an application first.' },
      { text: 'Your signature is kept in Settings → Personal preferences: sign in the box with a pencil, finger or mouse, or use a picture of your signature. It is yours alone.', noShot: true },
    ],
    notes: [
      'A certified application can be uncertified to correct it; only the last application can be deleted.',
      'When the schedule of values changed since the application before, the changed lines are listed under The math.',
      'A finding that turns out to be intended — retainage the contract leaves off some lines, say — has an Ignore link: it stays listed under “set aside as intended”, stops being counted, and can be brought back.',
      'The state’s “Periodic Pay Estimate” (the DBA form on State Parks work) is read by its own layout: each schedule of values line, each change order as a line “CO n”, material stored, and the summary as the cover figures; what a change order earned this period is its amount to date less the estimate before, so the estimates are best added in order. The form prints no line numbers: lines are numbered by their place, findings call them by those numbers, and “Show overlay” in the PDF preview puts each number beside its row. When the reader is improved, a pay app whose stored reading it would better is read again on its own from the PDF already on file the next time the page is open on a computer; corrections, ignored findings, headings and certificates stay, and a reading that would come out worse is left as it is. Right-click a row of the full sheet and choose “Make this a heading” to organise the sheet under it: the row keeps its figures and they still count, and it stays a heading on the pay apps after. “Make it a line again” undoes it. In the PDF preview, “Show overlay” (top corner of the page) lays over the PDF every cover figure and continuation sheet column the app read; right-click a zone to move where it is read from. “Hide overlay” takes it off. Under the list, “Read every PDF again” reads them all afresh, and “Look for PDFs already uploaded” finds pay application PDFs in the project’s file storage that no application points at and files them.',
      'Right-click any figure taken from the PDF (hold on it on a phone or tablet) to see where it was read, to type a correction over it, or to move its column or cover figure in the reading setup. A corrected figure is underlined in blue with what the PDF read on hover; it stays when the PDF is read again and can be put back.',
      'A contractor’s own form the reader can’t make out: when something doesn’t add up (or no sheet is found at all), “Show where things are on this form” opens the PDF with a tag on each column and cover figure. Drag a tag to where it belongs; it turns green when the sums hold. What is shown reads that application and the ones after it, and can be shown again on a later one if the contractor moves things.',
      'An application with no PDF is entered by hand from the foot of the Pay Applications page.',
    ],
  },
  {
    id: 'pay-change-orders',
    area: 'pay',
    title: 'Change orders on a pay application',
    summary: 'How a change order shows on an application read from the contractor’s PDF, and on one entered by hand.',
    keywords: ['change order', 'co', 'schedule of values', 'sov', 'contract sum', 'proposal request', 'pr'],
    steps: [
      { text: 'On an application read from a PDF, the contract sum and change orders are the cover sheet’s own. Lines added or changed since the application before are listed under The math — “Schedule of values changed”.', noShot: true },
      { text: 'On an application entered by hand (Edit the figures), change orders in Change Documents that are not on the schedule of values are listed above Add a line; click one to add it.', noShot: true },
    ],
    notes: ['Contracts shows a pill for each change order that opens to its lines and the proposal requests it covers.'],
  },
  {
    id: 'contract-setup',
    area: 'pay',
    title: 'Set up a contract and its schedule of values',
    summary: 'The contractor, contract sum, retainage and schedule of values a project’s pay applications are made against.',
    keywords: ['contract', 'schedule of values', 'sov', 'retainage', 'contract sum', 'set up', 'second contract'],
    steps: [
      { text: 'On a project with no contract, drop the contractor’s first pay application on Pay Applications: the contract is set up from its cover sheet — original sum, and retainage as it is being held.', route: '/pay', target: '[data-help="pay-new"]', missing: 'Shown on Pay Applications, on a computer.' },
      { text: 'Or choose Set it up by hand: enter the contractor, contract sum and retainage, and paste the schedule of values from a spreadsheet or the G703.', noShot: true },
      { text: 'Retainage rates and milestones are under Schedule, trades and retainage at the foot of the page. Add another contract starts a second one.', noShot: true },
    ],
  },
  {
    id: 'schedule-read',
    area: 'pay',
    title: 'Read the contractor’s schedule',
    summary: 'Read a schedule from the contractor’s PDF — printed or scanned — and tie its activities to pay lines.',
    keywords: ['schedule', 'construction schedule', 'gantt', 'pdf', 'scan', 'activities', 'ms project', 'import'],
    steps: [
      { text: 'On Construction Schedule, click Read from a PDF.', route: '/schedule', target: '[data-help="sched-read"]' },
      { text: 'Drop the PDF or click to choose it. Rows are found by their line numbers; anything unsure is in red. Check and correct, then keep it — activities already in the schedule are updated by name.', setup: [{ click: '[data-help="sched-read"]' }], target: '.drop-spot' },
      { text: 'Suggest ties from the names links activities to the pay application lines they are paid under, so billing can be compared with the schedule.', target: '[data-help="sched-ties"]', missing: 'This appears once activities are not yet tied to pay lines.' },
    ],
    notes: ['Each read-in is kept as an issue of the schedule, with what moved, what was added and what dropped out.'],
  },
  {
    id: 'schedule-gantt',
    area: 'pay',
    title: 'Work with the schedule chart',
    summary: 'Fold levels, move and zoom through time, add a line where it belongs, drag lines between headings, and change a line.',
    keywords: ['gantt', 'chart', 'levels', 'fold', 'zoom', 'milestone', 'activity', 'edit', 'benchmarks', 'add', 'insert', 'drag', 'move', 'reorder', 'category'],
    steps: [
      { text: 'Levels shows the outline to a depth; the arrow beside a heading folds it.', route: '/schedule', target: '.gx-levels' },
      { text: 'Drag the chart sideways to move through time; Ctrl + scroll or a pinch zooms. −, + and Fit do the same.', target: '.gx-zoom' },
      { text: 'Point at the edge between two lines and click to add an activity there; type its name and date. Milestone keeps it to one date. Escape takes a line just added away again.', target: '.gx', },
      { text: 'Drag a line up or down to move it; a heading takes what is under it. The label on the edge says which heading it will land under, and moving sideways while dragging changes that.', target: '.gx', },
      { text: 'Right-click a line to change its name, dates, percent and pay lines, or to remove it. Add activity and Add heading add lines at the bottom.', target: '.gx', },
    ],
    notes: ['Milestones, inspections, punch lists and completion dates show as Schedule benchmarks on the project’s Overview.'],
  },
  {
    id: 'billing-vs-schedule',
    area: 'pay',
    title: 'Compare billing with the schedule',
    summary: 'See whether what has been billed agrees with where the schedule says the work should be.',
    keywords: ['compare', 'billing', 'schedule', 'ahead', 'behind', 'trades', 'csi', 'divisions', 'trade board'],
    steps: [
      { text: 'Pay Applications → Summary shows every activity tied to pay lines: what the schedule says, what has been billed, and the difference, furthest apart first.', route: '/pay', setup: [{ click: '.tabs button:first-child' }], target: '.trb-open', missing: 'This appears once a contract is set up.' },
      { text: 'Sort into trades opens a board of CSI divisions. Pay lines and activities are placed by their words; drag any that are wrong to the right division, then Keep from the corner menu.', noShot: true },
      { text: 'Each division then reads what the dates say should be done, what the contractor reports, and what has been billed.', noShot: true },
    ],
  },
]
