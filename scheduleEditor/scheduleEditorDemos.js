/* Help demos of the schedule editor: one for each thing a person does on the timeline, each with
   its caption and its script for the demo player (PneumaticStudio's demoPlayer.loop). Like the
   rest of the editor it knows nothing of the page: a host plays a demo with the editor's controls
   (what scheduleEditor.create() returned) and the run button it gave the editor, after loading
   a schedule of at least three steps, and shows the captions in its help.
     scheduleEditorDemos            [{ key, caption, play(pointer, { editor }), roomBelow }]
   A caption is HTML. roomBelow, when there is one, is the pixels the demo needs under the editor
   (for a menu that opens downward), which the host adds to the height it shows. */
// @ts-check
/** @import { DemoPlayerPointer } from '../demoPlayer/demoPlayer.js' */
/** @import { ScheduleEditorControls } from './scheduleEditor.js' */
/** A demo (above): editor is the host's editor.
 * @typedef {object} ScheduleEditorDemo
 * @property {string} key
 * @property {string} caption
 * @property {(pointer: DemoPlayerPointer, host: { editor: ScheduleEditorControls }) => Promise<void>} play
 * @property {number} [roomBelow] */
export const scheduleEditorDemos = (() => {
  // the edge at the end of step i, a little below its top
  const edge = (/** @type {DemoPlayerPointer} */ pointer, /** @type {number} */ i) =>
    pointer.spot(`[data-edge="${i}"]`, 16);
  /** @type {ScheduleEditorDemo[]} */
  const demos = [
    {
      key: 'changeLength',
      caption:
        '<b>Change a length.</b> Drag the edge at the end of a step sideways. The length shows on the step and moves in steps of 0.1 s. To type an exact length, double-click the step (double-tap it on a touch screen).',
      async play(pointer) {
        const start = edge(pointer, 0);
        await pointer.move(start);
        await pointer.press();
        await pointer.move(pointer.by(start, 50), 1100);
        await pointer.sleep(300);
        await pointer.move(pointer.by(start, -40), 1100);
        await pointer.release();
      }
    },
    {
      key: 'changeState',
      caption:
        '<b>Change and merge states.</b> Drag the top of a step up or down: it snaps to the nearest level. When you let go, steps next to each other in the same state merge into one.',
      async play(pointer, { editor }) {
        const top = pointer.spot('[data-step-top="1"]'),
          steps = editor.schedule().steps,
          here = steps[1].state,
          target = steps[0].state,
          states = [
            .../** @type {NodeListOf<SVGTextElement>} */ (
              editor.elements().wave.querySelectorAll('[data-state-label]')
            )
          ].map(label => /** @type {string} (each one's state) */ (label.dataset.stateLabel));
        await pointer.move(top);
        await pointer.press();
        for (const state of [...states.filter(s => s !== here && s !== target), target]) {
          await pointer.move([top[0], editor.layout().y(state)], 800);
          await pointer.sleep(350);
        }
        await pointer.sleep(400);
        await pointer.release();
      }
    },
    {
      key: 'addStep',
      caption:
        '<b>Add a step.</b> Click the + right of the last handle to add a step at the end as long as the last one, in a different state. Or press + and drag to the right to set its length as you add it.',
      async play(pointer) {
        await pointer.move(pointer.spot('.endButton [data-add]'));
        await pointer.press();
        await pointer.release();
        await pointer.sleep(1000);
        const plus = pointer.spot('.endButton [data-add]');
        await pointer.move(plus);
        await pointer.press();
        await pointer.move(pointer.by(plus, 45), 1100);
        await pointer.release();
      }
    },
    {
      key: 'removeStep',
      caption:
        '<b>Remove a step.</b> Click − under the + to remove the selected step (or the last one). Or drag its edge back to its start until Remove shows, then let go. You can also drag its top up or down out of the timeline.',
      async play(pointer, { editor }) {
        const i = editor.schedule().steps.length > 2 ? 2 : 0,
          start = i ? edge(pointer, i - 1) : pointer.spot('[data-delay-handle]', 16);
        await pointer.move(edge(pointer, i));
        await pointer.press();
        await pointer.move(pointer.by(start, i ? -4 : 2), 1100);
        await pointer.sleep(700);
        await pointer.release();
      }
    },
    {
      key: 'delay',
      caption:
        '<b>One time delay.</b> Drag the leftmost point to the right to wait before the steps start. The wait happens once, before the first cycle, and is striped; it is not repeated. To type its length, double-click the delay (or double-tap it).',
      async play(pointer) {
        const handle = pointer.spot('[data-delay-handle]', 16);
        await pointer.move(handle);
        await pointer.press();
        await pointer.move(pointer.by(handle, 55), 1100);
        await pointer.release();
        await pointer.sleep(1500);
      }
    },
    {
      key: 'zoomAndPan',
      caption:
        '<b>Zoom and pan.</b> Scroll over the timeline to zoom around the pointer, or pinch it with two fingers. Or drag the time axis: left to see more time, right to see less. When zoomed in, drag empty space, drag the bar under the timeline, or Shift+scroll to move along it.',
      async play(pointer, { editor }) {
        const { margin, plotWidth, base } = editor.layout(),
          middle = /** @type {[number, number]} */ ([
            margin.left + plotWidth * 0.45,
            (margin.top + base) / 2
          ]);
        await pointer.move(middle);
        pointer.hint('Scroll');
        await pointer.scroll(-40, 14);
        pointer.hint('');
        await pointer.sleep(300);
        pointer.hand(true);
        await pointer.sleep(300);
        await pointer.press();
        await pointer.move(pointer.by(middle, -90), 1200);
        await pointer.release();
        await pointer.sleep(300);
        pointer.hand(false);
        pointer.hint('Scroll');
        await pointer.scroll(40, 14);
        pointer.hint('');
      }
    },
    {
      key: 'repeatAndStart',
      // the Repeat dropdown opens downward
      roomBelow: 66,
      caption:
        '<b>Cycles to repeat.</b> The line marked Period under the timeline shows the part that repeats and how long it is (hidden while zoomed in). Pick ×10, ×20, Custom… or ∞ Forever in the Repeat dropdown; Runtime under it shows how long the whole run takes. The button under it starts and stops following the schedule; while the schedule plays, a line shows where it is in the cycle.',
      async play(pointer, { editor }) {
        await pointer.move(pointer.spot('[data-repeat]'));
        await pointer.press();
        await pointer.release();
        await pointer.sleep(500);
        await pointer.move(pointer.spot('.repeatMenu [data-repeat-count="0"]'));
        await pointer.click();
        await pointer.sleep(500);
        await pointer.move(pointer.spot(editor.elements().runButton));
        await pointer.click();
        await pointer.sleep(2600);
        await pointer.click();
      }
    }
  ];
  return demos;
})();
