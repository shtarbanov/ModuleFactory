/* A sample contextual toolbar (contextualToolbar/) on the bare page: a box stands for a selected
   component. Clicking it selects it (clicking elsewhere unselects it), and the toolbar above it
   holds its state buttons (Off, On, and the Schedule state as an icon), a Corners button opening
   its choices (Square, Round) in a list, a Color button opening its in a grid, a Level slider that fills the box, and a Properties
   button; the line under the box says what was pressed. */
// @ts-check
import { contextualToolbar } from '../contextualToolbar/contextualToolbar.js';
import { $, icon } from './pageHelpers.js';
export const sampleComponent = {
  state: 'off',
  level: 40,
  selected: false,
  propertiesOpen: false,
  corners: 'square',
  color: '#1240e0'
};
/* The colors of the grid, three to a line, the last under a heading. */
const SAMPLE_COLORS = [
  { color: '#1240e0', name: 'Blue' },
  { color: '#178a3e', name: 'Green' },
  { color: '#d0342c', name: 'Red' },
  { color: '#8fa6f3', name: 'Light blue' },
  { color: '#93d3a8', name: 'Light green' },
  { color: '#f0a09b', name: 'Light red' },
  { color: '#000000', name: 'Black', heading: 'More' }
];
const sampleSwatch = (/** @type {string} */ color) =>
  icon(`<circle cx="12" cy="12" r="11" stroke="none" fill="${color}"/>`);
const SAMPLE_CORNER_ICONS = {
  square: icon('<rect x="5" y="5" width="14" height="14"/>'),
  round: icon('<rect x="5" y="5" width="14" height="14" rx="5"/>')
};
export const SAMPLE_SCHEDULE_ICON = icon('<path d="M2 17h3V7h5v10h5V7h5v10h2"/>');
export const SAMPLE_PROPERTIES_ICON = icon(
  '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/>' +
    '<circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'
);
export const sampleToolbar = contextualToolbar.create({
  id: 'sampleToolbar',
  parent: document.body,
  colors: {
    surface: 'var(--pop)',
    line: 'var(--popline)',
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    buttonBackground: 'var(--bg)',
    buttonLine: 'var(--line)',
    hover: 'var(--panel)',
    accent: 'var(--accent)',
    textOnAccent: '#fff',
    pressedBackground: 'var(--panel)',
    slider: 'var(--reverse)',
    shadow: 'var(--shadow)'
  },
  fontFamily: 'system-ui, sans-serif',
  hintAttribute: 'title',
  onPress(action) {
    if (action === 'properties') sampleComponent.propertiesOpen = !sampleComponent.propertiesOpen;
    else if (action.startsWith('corners:')) sampleComponent.corners = action.slice(8);
    else if (action.startsWith('color:')) sampleComponent.color = action.slice(6);
    else sampleComponent.state = action;
    $('contextualToolbarOutput').textContent = 'Pressed: ' + action;
    showSampleComponent();
  },
  onSlide(name, value) {
    sampleComponent.level = value;
    showSampleComponent();
  },
  // the sample's toolbar is the only thing on its page the arrow keys move in
  onSlideEnd(name) {
    $('contextualToolbarOutput').textContent = 'Let go of: ' + name;
  }
});
export const sampleStateButton = (/** @type {string} */ action, /** @type {string} */ label) => ({
  action,
  label,
  pressed: sampleComponent.state === action
});
export function showSampleComponent() {
  const box = $('sampleComponent'),
    c = sampleComponent;
  box.classList.toggle('selected', c.selected);
  box.dataset.state = c.state;
  box.style.setProperty('--level', c.level + '%');
  box.style.borderColor = c.color;
  box.style.borderRadius = c.corners === 'round' ? '14px' : '';
  if (!c.selected) return sampleToolbar.hide();
  const r = box.getBoundingClientRect();
  sampleToolbar.show(
    {
      label: 'Sample component controls',
      rows: [
        {
          kind: 'buttons',
          label: 'State',
          buttons: [
            sampleStateButton('off', 'Off'),
            sampleStateButton('on', 'On'),
            {
              ...sampleStateButton('schedule', 'Schedule'),
              icon: SAMPLE_SCHEDULE_ICON,
              iconOnly: true,
              hint: 'Run on a schedule'
            }
          ]
        },
        {
          kind: 'buttons',
          label: 'Look',
          buttons: [
            {
              action: 'corners',
              label: 'Corners',
              // its icon the choice in use
              icon: SAMPLE_CORNER_ICONS[/** @type {'square' | 'round'} */ (c.corners)],
              iconOnly: true,
              hint: 'Opens its choices',
              choices: /** @type {const} */ (['square', 'round']).map(corners => ({
                action: 'corners:' + corners,
                label: corners === 'square' ? 'Square' : 'Round',
                icon: SAMPLE_CORNER_ICONS[corners],
                pressed: c.corners === corners
              }))
            },
            {
              action: 'color',
              label: 'Color',
              icon: sampleSwatch(c.color),
              iconOnly: true,
              hint: 'Color',
              choiceColumns: 3,
              choices: SAMPLE_COLORS.map(({ color, name, heading }) => ({
                action: 'color:' + color,
                label: name,
                icon: sampleSwatch(color),
                heading,
                pressed: c.color === color
              }))
            }
          ]
        },
        {
          kind: 'slider',
          name: 'level',
          label: 'Level',
          min: 0,
          max: 100,
          step: 1,
          value: c.level,
          valueText: c.level + '%',
          reversed: false
        },
        {
          kind: 'button',
          action: 'properties',
          label: 'Properties',
          icon: SAMPLE_PROPERTIES_ICON,
          hint: 'Pressed while its window would be open',
          pressed: c.propertiesOpen
        }
      ]
    },
    {
      target: r,
      area: { left: 0, top: 0, right: innerWidth, bottom: innerHeight },
      // nothing beside the box to stay clear of
      keepOff: [],
      // kept in place while the box stays selected (it does not resize, so this changes nothing)
      stay: true
    }
  );
}
document.addEventListener('pointerdown', event => {
  // what was pressed: anything on the page
  const target = /** @type {Node} */ (event.target);
  if (sampleToolbar.element.contains(target)) return;
  sampleComponent.selected = $('sampleComponent').contains(target);
  showSampleComponent();
});
addEventListener('resize', showSampleComponent);
showSampleComponent();
// the sample has no router: every key in the toolbar is handed to it
sampleToolbar.element.addEventListener('keydown', event => sampleToolbar.keydown(event));
