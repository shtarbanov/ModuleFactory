/* The sample component types a schedule can drive: each one's title, label, states (top to bottom
   on the timeline, as the schedule editor takes them: { name, title, color }, color null for the
   rest state) and starting steps. */
// @ts-check
/** @import { ScheduleEditorState } from '../scheduleEditor/scheduleEditorModel.js' */
/** A sample component type (above): its starting steps are [state, seconds].
 * @typedef {{ title: string, label: string, states: ScheduleEditorState[], start: [string, number][] }} SampleComponentType */
/** @param {string} name @param {string} title @param {string | null} color @returns {ScheduleEditorState} */
export const timelineState = (name, title, color = null) => ({ name, title, color });
export const RUN = 'var(--run)',
  REVERSE = 'var(--reverse)';
/** @type {Record<string, SampleComponentType>} */
export const COMPONENT_TYPES = {
  pump: {
    title: 'Pump',
    label: 'P1',
    states: [timelineState('on', 'On', RUN), timelineState('off', 'Off')],
    start: [
      ['on', 2],
      ['off', 1],
      ['on', 0.5],
      ['off', 1.5]
    ]
  },
  pumpReversible: {
    title: 'Reversible pump',
    label: 'P2',
    states: [
      timelineState('onForward', 'Forward', RUN),
      timelineState('off', 'Off'),
      timelineState('onReverse', 'Reverse', REVERSE)
    ],
    start: [
      ['onForward', 2],
      ['off', 0.5],
      ['onReverse', 1.5],
      ['off', 1]
    ]
  },
  valve: {
    title: 'Valve',
    label: 'V1',
    states: [timelineState('closed', 'Closed', RUN), timelineState('open', 'Open')],
    start: [
      ['closed', 1],
      ['open', 3]
    ]
  },
  syringe: {
    title: 'Syringe',
    label: 'S1',
    states: [
      timelineState('onPush', 'Push', RUN),
      timelineState('off', 'Off'),
      timelineState('onPull', 'Pull', REVERSE)
    ],
    start: [
      ['onPush', 2],
      ['off', 1],
      ['onPull', 2],
      ['off', 1]
    ]
  }
};
