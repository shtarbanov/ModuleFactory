/* Debugging panel: the panel down the right of the bare page (the Debugging button), holding the
   tools for trying the modules, one above the other: the checklist turning each module on or off
   (moduleSwitches.js) and each module's inputs and outputs (moduleInspector.js). Whether it is
   open is kept in this browser (localStorage), so it stays open when a change in the checklist
   reloads the page; a help demo page (?demo=) never opens it. */
const debugPanel = (() => {
  const STORAGE_KEY = 'pneumaticStudioModules.debugPanelOpen';
  const panel = $('debugPanel'),
    button = $('showDebugPanel');

  function toggle(open = panel.hidden) {
    panel.hidden = !open;
    document.body.classList.toggle('debugPanelOpen', open);
    button.setAttribute('aria-pressed', String(open));
    localStorage.setItem(STORAGE_KEY, String(open));
    if (open) moduleInspector.show();
    return open;
  }

  button.addEventListener('click', () => toggle());
  $('closeDebugPanel').addEventListener('click', () => toggle(false));
  if (
    !new URLSearchParams(location.search).has('demo') &&
    localStorage.getItem(STORAGE_KEY) === 'true'
  )
    toggle(true);

  return { toggle };
})();
