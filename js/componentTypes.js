/* The component types a schedule can drive: each one's title, label, states (top to bottom on the
   timeline), rest state and starting steps. */
const COMPONENT_TYPES = {
  pump: {
    title: 'Pump',
    label: 'P1',
    states: ['On', 'Off'],
    rest: 'Off',
    start: [
      ['On', 2],
      ['Off', 1],
      ['On', 0.5],
      ['Off', 1.5],
    ],
  },
  pumpReversible: {
    title: 'Reversible pump',
    label: 'P2',
    states: ['Forward', 'Off', 'Reverse'],
    rest: 'Off',
    start: [
      ['Forward', 2],
      ['Off', 0.5],
      ['Reverse', 1.5],
      ['Off', 1],
    ],
  },
  valve: {
    title: 'Valve',
    label: 'V1',
    states: ['Closed', 'Open'],
    rest: 'Open',
    start: [
      ['Closed', 1],
      ['Open', 3],
    ],
  },
  syringe: {
    title: 'Syringe',
    label: 'S1',
    states: ['Push', 'Off', 'Pull'],
    rest: 'Off',
    start: [
      ['Push', 2],
      ['Off', 1],
      ['Pull', 2],
      ['Off', 1],
    ],
  },
};
const REVERSE_STATES = new Set(['Reverse', 'Pull']);
