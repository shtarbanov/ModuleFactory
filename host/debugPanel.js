/* Debugging panel: the panel down the right of the bare page, holding the tools for trying the
   modules, one above the other: the checklist turning each module on or off (moduleSwitches.js)
   and the picked modules' settings, inputs, readings and outputs (moduleInspector.js). It is open
   when the page loads (in its markup) (but on a help demo page, ?demo=); its close button and the small button in
   the top right corner close and open it. */
const debugPanel = (() => {
  const panel = $('debugPanel'),
    button = $('showDebugPanel');

  function toggle(open = panel.hidden) {
    panel.hidden = !open;
    document.body.classList.toggle('debugPanelOpen', open);
    button.setAttribute('aria-pressed', String(open));
    if (open) moduleInspector.show();
    return open;
  }

  button.addEventListener('click', () => toggle());
  $('closeDebugPanel').addEventListener('click', () => toggle(false));
  // open in the page's markup, so it does not appear after the page is drawn
  toggle(!new URLSearchParams(location.search).has('demo'));

  return { toggle };
})();
