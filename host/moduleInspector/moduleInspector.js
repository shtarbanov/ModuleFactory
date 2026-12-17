/* Module Inspector: the panel down the right of the bare page, holding the tools for trying the
   modules, one above the other: the checklist turning each module on or off (moduleSwitches.js)
   and the picked modules as blocks, with their settings, inputs, readings and outputs
   (moduleBlocks.js, which reads the modules' code with moduleSources.js; what each module was made
   with is recorded by moduleRecorder.js). It is open when the page loads (in its markup) (but on
   a help demo page, ?demo=); its close button and the small button in the top right corner close
   and open it.
   returns:
     toggle(open)   opens or closes it (toggles it without `open`); returns whether it is open */
// @ts-check
import { moduleBlocks } from './moduleBlocks.js';
import { $ } from '../pageHelpers.js';
export const moduleInspector = (() => {
  const panel = $('moduleInspector'),
    button = $('showModuleInspector');

  function toggle(open = /** @type {boolean} (it is hidden or not) */ (panel.hidden)) {
    panel.hidden = !open;
    document.body.classList.toggle('moduleInspectorOpen', open);
    button.setAttribute('aria-pressed', String(open));
    if (open) moduleBlocks.show();
    return open;
  }

  button.addEventListener('click', () => toggle());
  $('closeModuleInspector').addEventListener('click', () => toggle(false));
  // open in the page's markup, so it does not appear after the page is drawn
  toggle(!new URLSearchParams(location.search).has('demo'));

  return { toggle };
})();
