/* A sample color picker (colorPicker/) on the bare page: three lines of three colors that color the
   word under them, the other colors tried and the + for any color; the line below says what was
   chosen. The contextual toolbar's sample has it in its Color button too, with a picker of its
   own. */
// @ts-check
import { colorPicker } from '../colorPicker/colorPicker.js';
import { $ } from './pageHelpers.js';
export const sampleColorPicker = (/** @type {string} */ id) =>
  colorPicker.create({
    id,
    inputParent: document.body,
    colors: { text: 'var(--text)', mutedText: 'var(--muted)', accent: 'var(--accent)' },
    fontFamily: 'system-ui, sans-serif',
    hintAttribute: 'title',
    label: 'Colors',
    columns: 3,
    swatches: [
      { color: '#1240e0', name: 'Blue' },
      { color: '#178a3e', name: 'Green' },
      { color: '#d0342c', name: 'Red' },
      { color: '#8fa6f3', name: 'Light blue' },
      { color: '#93d3a8', name: 'Light green' },
      { color: '#f0a09b', name: 'Light red' },
      { color: '#000000', name: 'Black' },
      { color: '#808080', name: 'Gray' },
      { color: '#ffffff', name: 'White' }
    ],
    otherTitle: 'Custom',
    otherLabel: 'Custom…'
  });
export const sampleColors = sampleColorPicker('sampleColorPicker');
$('sampleColorPickerPlace').append(sampleColors.element);
let color = '#1240e0';
/** @type {string[]} */
const others = [];
export function showSampleColors() {
  const colorWord = (/** @type {string} */ shown) => {
    $('sampleColoredWord').style.color = shown;
  };
  const say = (/** @type {string} */ text) => {
    $('colorPickerOutput').textContent = text;
  };
  let tried = /** @type {string | null} */ (null);
  colorWord(color);
  sampleColors.show({
    inUse: color,
    others,
    startColor: color,
    onChoose(chosen) {
      color = chosen;
      colorWord(color);
      say('Chose: ' + color);
      showSampleColors();
    },
    onOther: () => say('Any color'),
    onTry(newColor) {
      tried = newColor;
      colorWord(newColor ?? color);
    },
    onTried() {
      if (!tried) return;
      color = tried;
      others.push(color);
      say('Chose: ' + color);
      showSampleColors();
    }
  });
}
showSampleColors();
