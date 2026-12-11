/* Every module (each folder's ES module of its own name, and the schedule editor's demos), put on
   window for the host's scripts, which are classic scripts reaching the modules by their names
   (the Module Inspector's recorder wraps them there). The pages load this module first, then those
   scripts with defer, so they run after it. */
import { scheduleEditor } from '../scheduleEditor/scheduleEditor.js';
import { scheduleEditorDemos } from '../scheduleEditor/scheduleEditorDemos.js';
import { windowBeside } from '../windowBeside/windowBeside.js';
import { windowModal } from '../windowModal/windowModal.js';
import { rightClickMenu } from '../rightClickMenu/rightClickMenu.js';
import { contextualToolbar } from '../contextualToolbar/contextualToolbar.js';
import { tilePanel } from '../tilePanel/tilePanel.js';
import { tooltips } from '../tooltips/tooltips.js';
import { toastMessage } from '../toastMessage/toastMessage.js';
import { idleTimeout } from '../idleTimeout/idleTimeout.js';
import { cardGallery } from '../cardGallery/cardGallery.js';
import { fileDrop } from '../fileDrop/fileDrop.js';
import { iconToolbar } from '../iconToolbar/iconToolbar.js';
import { panZoomView } from '../panZoomView/panZoomView.js';
import { sidePanel } from '../sidePanel/sidePanel.js';
import { boxSelection } from '../boxSelection/boxSelection.js';
import { touchGestures } from '../touchGestures/touchGestures.js';
import { inlineTextEdit } from '../inlineTextEdit/inlineTextEdit.js';
import { keyboardShortcuts } from '../keyboardShortcuts/keyboardShortcuts.js';
import { fieldForm } from '../fieldForm/fieldForm.js';
import { flowRepresentation } from '../flowRepresentation/flowRepresentation.js';
import { demoPlayer } from '../demoPlayer/demoPlayer.js';

Object.assign(window, {
  scheduleEditor,
  scheduleEditorDemos,
  windowBeside,
  windowModal,
  rightClickMenu,
  contextualToolbar,
  tilePanel,
  tooltips,
  toastMessage,
  idleTimeout,
  cardGallery,
  fileDrop,
  iconToolbar,
  panZoomView,
  sidePanel,
  boxSelection,
  touchGestures,
  inlineTextEdit,
  keyboardShortcuts,
  fieldForm,
  flowRepresentation,
  demoPlayer
});
