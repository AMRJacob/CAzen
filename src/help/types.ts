/**
 * The user manual's topics and the tours that walk through them are one and the same data.
 *
 * A topic is a few numbered steps. A step says what to do in a sentence or two and, where there
 * is something on the screen to point at, where it is: the page it is on (`route`), what has to be
 * opened first to get it on screen (`setup`), and the thing itself (`target`, a CSS selector — a
 * `[data-help="…"]` anchor wherever one can be put on the element).
 *
 * The same steps do three jobs:
 *   - the Help page lists them under the topic, each with its picture;
 *   - "Show me" runs them as a tour over the real screen;
 *   - the build (checks/help_shots.py) runs each tour over a made-up project and takes the
 *     pictures, so the pictures are always of the build that is live. A target the build cannot
 *     find is reported, which is how a topic left behind by a change to the app is noticed.
 */

export type HelpArea = 'start' | 'drawings' | 'notebooks' | 'pay'

/** Something done to the screen to get a step's target on it. Nothing here saves anything. */
export type HelpAct =
  | { click: string }          // the first visible match of a selector
  | { key: string }            // a key pressed on the page, e.g. 'Escape'
  | { wait: number }           // milliseconds
  /** Pictures only: a made-up PDF (served beside the stand-in build) put into a file input, so
   *  the manual can show what happens after one is chosen. A tour leaves it out. */
  | { file: string; url: string }

export interface HelpStep {
  /** What to do, in the reader's terms. */
  text: string
  /** The page the step is on, e.g. '/documents'. Opened first when it isn't the page on screen. */
  route?: string
  /** Done after the page is open and before the target is looked for. */
  setup?: HelpAct[]
  /** What the step points at. Without one, the step is words only. */
  target?: string
  /** Said when the tour can't find the target on this project, e.g. "once a sheet is uploaded". */
  missing?: string
  /** No picture for this step in the manual (the tour still points). */
  noShot?: boolean
}

export interface HelpTopic {
  id: string
  area: HelpArea
  title: string
  /** One sentence: what this lets you do. */
  summary: string
  /** Other words people search with. */
  keywords: string[]
  steps: HelpStep[]
  /** Short things worth knowing, after the steps. */
  notes?: string[]
}

export const AREAS: { id: HelpArea; label: string }[] = [
  { id: 'start', label: 'Getting around' },
  { id: 'drawings', label: 'Drawings and Project Manual' },
  { id: 'notebooks', label: 'Notebooks and Observations' },
  { id: 'pay', label: 'Pay Applications and Schedule' },
]
