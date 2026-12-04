/* Page helpers: finding elements by id, and placing a window beside the button that opened it. */
const $ = id => document.getElementById(id);

/* Places windowElement (absolutely positioned on the page) beside button: to its right, or to its
   left (class flip) when there is no room on the right. A window already on the left stays there
   while it fits, so resizing it does not make it jump; openWindowBeside starts it on the right
   again. The window's arrow aims at the button's middle (--arrow-y). */
function placeBesideButton(windowElement, button) {
  const r = button.getBoundingClientRect(),
    w = windowElement.offsetWidth,
    h = windowElement.offsetHeight;
  const fitsRight = r.right + 12 + w <= innerWidth - 8,
    fitsLeft = r.left - w - 12 >= 8;
  const flip = windowElement.classList.contains('flip') ? fitsLeft || !fitsRight : !fitsRight;
  const left = flip ? Math.max(8, r.left - w - 12) : r.right + 12;
  const mid = r.top + r.height / 2;
  const top = Math.max(8, Math.min(innerHeight - h - 8, mid - 28));
  windowElement.style.top = top + scrollY + 'px';
  windowElement.style.left = left + scrollX + 'px';
  windowElement.style.setProperty('--arrow-y', mid - top + 'px');
  windowElement.classList.toggle('flip', flip);
}
/* Shows a window placed with placeBesideButton, which then picks its side afresh. */
function openWindowBeside(windowElement) {
  windowElement.classList.remove('flip');
  windowElement.hidden = false;
}
