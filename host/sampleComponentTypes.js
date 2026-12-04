/* The sample component types a schedule can drive: each one's title, label, states (top to bottom
   on the timeline, as the schedule editor takes them: { name, title, color }, color null for the
   rest state) and starting steps. */
const state = (name, title, color = null) => ({ name, title, color });
const RUN = 'var(--run)',
  REVERSE = 'var(--reverse)';
const COMPONENT_TYPES = {
  pump: {
    title: 'Pump',
    label: 'P1',
    states: [state('on', 'On', RUN), state('off', 'Off')],
    start: [
      ['on', 2],
      ['off', 1],
      ['on', 0.5],
      ['off', 1.5],
    ],
  },
  pumpReversible: {
    title: 'Reversible pump',
    label: 'P2',
    states: [
      state('onForward', 'Forward', RUN),
      state('off', 'Off'),
      state('onReverse', 'Reverse', REVERSE),
    ],
    start: [
      ['onForward', 2],
      ['off', 0.5],
      ['onReverse', 1.5],
      ['off', 1],
    ],
  },
  valve: {
    title: 'Valve',
    label: 'V1',
    states: [state('closed', 'Closed', RUN), state('open', 'Open')],
    start: [
      ['closed', 1],
      ['open', 3],
    ],
  },
  syringe: {
    title: 'Syringe',
    label: 'S1',
    states: [state('onPush', 'Push', RUN), state('off', 'Off'), state('onPull', 'Pull', REVERSE)],
    start: [
      ['onPush', 2],
      ['off', 1],
      ['onPull', 2],
      ['off', 1],
    ],
  },
};
