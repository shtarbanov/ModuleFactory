/* A sample right-click menu (rightClickMenu/) on the bare page: right-click (or long-press)
   anywhere outside the schedule editor window for entries with icons, shortcuts, a disabled entry, a row
   (Copy and Paste: one line of icons with their names under them), a row that is a choice of one
   (Align: the chosen one tinted), a row of toggles with a side menu (Bold and Italic, each tinted
   while on, and Size, opening its side menu on a click; all leave the menu open, to try another), a row of swatches alone (iconsOnly) that keeps the menu open, a side menu with ticks and icons and a danger entry; the line
   in its section, under its heading, says what was chosen. Right-clicked on a heading, the menu
   opens beside it, keeping the heading clear (keepClear). */
// @ts-check
import { rightClickMenu } from '../rightClickMenu/rightClickMenu.js';
import { $, icon } from './pageHelpers.js';
export const sampleMenu = rightClickMenu.create({
  id: 'sampleMenu',
  parent: document.body,
  colors: {
    surface: 'var(--pop)',
    line: 'var(--popline)',
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    hover: 'var(--panel)',
    accent: 'var(--accent)',
    danger: 'var(--stop)',
    shadow: 'var(--shadow)'
  },
  font: '14px system-ui, sans-serif'
});
/* An Aa in the font named `name` (one of the sample Font menu's). */
const sampleFontIcon = (/** @type {string} */ name) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17" text-anchor="middle" ' +
  'font-size="13" stroke="none" fill="currentColor" style="font-family: ' +
  { Sans: 'system-ui', Georgia: 'Georgia', 'Courier New': 'Courier New' }[name] +
  '">Aa</text></svg>';
export let sampleLabelPosition = 'Above',
  sampleFont = 'Sans',
  sampleAlign = 'Left',
  sampleBold = false,
  sampleItalic = true,
  sampleSize = '100%',
  sampleColor = 'Black';
export const chosen = (/** @type {string} */ label) => () => {
  $('rightClickMenuOutput').textContent = 'Chose: ' + label;
};
// a right-click the schedule editor has used (opening its own menu) is marked defaultPrevented
document.addEventListener('contextmenu', event => {
  if (event.defaultPrevented) return;
  event.preventDefault();
  const heading = event.target instanceof Element && event.target.closest('h1, h2, h3');
  sampleMenu.open(
    event.clientX,
    event.clientY,
    [
      {
        row: [
          {
            label: 'Copy',
            shortcut: 'Ctrl+C',
            icon: icon(
              '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V5H4v11h4"/>'
            ),
            onChoose: chosen('Copy')
          },
          {
            label: 'Paste',
            shortcut: 'Ctrl+V',
            icon: icon('<rect x="5" y="5" width="14" height="16" rx="1"/><path d="M9 5V3h6v2"/>'),
            disabled: true
          }
        ]
      },
      '-',
      {
        row: [
          ['Left', '<path d="M4 6h16M4 12h10M4 18h13"/>'],
          ['Center', '<path d="M4 6h16M7 12h10M5 18h14"/>'],
          ['Right', '<path d="M4 6h16M10 12h10M7 18h13"/>']
        ].map(([align, alignIcon]) => ({
          label: 'Align ' + align.toLowerCase(),
          shortLabel: align,
          icon: icon(alignIcon),
          checked: align === sampleAlign,
          onChoose: () => {
            sampleAlign = align;
            chosen('Align ' + align.toLowerCase())();
          }
        }))
      },
      '-',
      {
        // each on or off by itself; Size opens its side menu on a click
        toggles: true,
        row: [
          {
            label: 'Bold',
            shortcut: 'Ctrl+B',
            icon: icon(
              '<path stroke-width="2.6" d="M7 4.5h6a3.5 3.5 0 0 1 0 7H7zM7 11.5h7a4 4 0 0 1 0 8H7z"/>'
            ),
            checked: sampleBold,
            keepsOpen: true,
            onChoose: () => {
              sampleBold = !sampleBold;
              chosen('Bold: ' + (sampleBold ? 'on' : 'off'))();
            }
          },
          {
            label: 'Italic',
            shortcut: 'Ctrl+I',
            icon: icon('<path d="M10 4h8M6 20h8M15 4l-6 16"/>'),
            checked: sampleItalic,
            keepsOpen: true,
            onChoose: () => {
              sampleItalic = !sampleItalic;
              chosen('Italic: ' + (sampleItalic ? 'on' : 'off'))();
            }
          },
          {
            label: 'Size',
            // the size chosen, under its icon
            shortLabel: sampleSize,
            showsChoice: 'label',
            icon: icon('<path d="M3 19l3-8 3 8M11 19l4.5-14 4.5 14"/>'),
            sideMenu: ['150%', '100%', '85%'].map(size => ({
              label: size,
              checked: size === sampleSize,
              keepsOpen: true,
              onChoose: () => {
                sampleSize = size;
                chosen('Size: ' + size)();
              }
            }))
          }
        ]
      },
      '-',
      {
        // icons alone: swatches, named only for screen readers
        iconsOnly: true,
        row: [
          ['Black', '#222'],
          ['Red', '#c0392b'],
          ['Green', '#2e8540']
        ].map(([color, fill]) => ({
          label: color,
          icon: icon(`<circle cx="12" cy="12" r="7" style="fill:${fill}"/>`),
          checked: color === sampleColor,
          // the menu stays open, so another can be tried
          keepsOpen: true,
          onChoose: () => {
            sampleColor = color;
            chosen('Color: ' + color)();
          }
        }))
      },
      '-',
      {
        label: 'Label position',
        sideMenu: [
          ['Above', '<rect x="8" y="10" width="8" height="8"/><path d="M8 5h8"/>'],
          ['Below', '<rect x="8" y="6" width="8" height="8"/><path d="M8 19h8"/>'],
          ['Hidden', '<rect x="8" y="8" width="8" height="8"/><path d="M4 20L20 4"/>']
        ].map(([place, placeIcon]) => ({
          label: place,
          icon: icon(placeIcon),
          checked: place === sampleLabelPosition,
          onChoose: () => {
            sampleLabelPosition = place;
            chosen('Label position: ' + place)();
          }
        }))
      },
      {
        label: 'Font',
        // the font chosen as its icon (each entry's openerIcon), each name in its font (labelFont)
        icon: sampleFontIcon(sampleFont),
        showsChoice: 'icon',
        sideMenu: [
          ['Sans', 'system-ui, sans-serif'],
          ['Georgia', 'Georgia, serif'],
          ['Courier New', "'Courier New', monospace"]
        ].map(([name, family]) => ({
          label: name,
          labelFont: family,
          openerIcon: sampleFontIcon(name),
          keepsOpen: true,
          checked: name === sampleFont,
          onChoose: () => {
            sampleFont = name;
            chosen('Font: ' + name)();
          }
        }))
      },
      '-',
      { label: 'Delete', shortcut: 'Del', danger: true, onChoose: chosen('Delete') }
    ],
    heading ? heading.getBoundingClientRect() : undefined
  );
});
