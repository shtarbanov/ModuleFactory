/* Page helpers: finding elements, the timeline's elements, and measuring text in the timeline's font. */
const $ = (id) => document.getElementById(id);
const timeline = $('timeline'),
  wave = $('wave');
const textMeasure = document.createElement('canvas').getContext('2d');
// the width of a text in pixels; font is its size and weight ('600 12px')
function textWidth(text, font) {
  textMeasure.font = font + ' ' + getComputedStyle(timeline).fontFamily;
  return textMeasure.measureText(text).width;
}
