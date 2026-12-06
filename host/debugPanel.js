/* Debugging panel: the panel down the right of the bare page, opened by the small button in the
   top right corner, holding the tools for trying the modules, one above the other: the checklist
   turning each module on or off (moduleSwitches.js) and each module's inputs and outputs
   (moduleInspector.js). It opens again after the reload a change in the checklist makes
   (sessionStorage, read and then forgotten); refreshing the page leaves it closed. */
const debugPanel = (() => {
  // set just before the checklist reloads the page
  const STORAGE_KEY = 'pneumaticStudioModules.reopenDebugPanel';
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
  if (sessionStorage.getItem(STORAGE_KEY)) toggle(true);
  sessionStorage.removeItem(STORAGE_KEY);

  return { toggle, reopenAfterReload: () => sessionStorage.setItem(STORAGE_KEY, 'true') };
})();
