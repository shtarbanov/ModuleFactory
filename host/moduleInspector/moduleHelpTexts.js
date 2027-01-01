/* Module help texts: what moduleHelp.js shows of each module that is not in the module's own
   comment as a person would want to read it. Text between ` is shown as code. By module:
     what      what it is for
     use       what a person does with it, one to a line
     know      what a page using it should know, one to a line
     example   the script giving it this page's sample data (in host/)
     related   modules often used with it, or in its place
     tryIt     how to try it here; left out for a module with a tile, whose tile says it
     make      how it is made, when not name.create(options) */
// @ts-check
/** @typedef {{ what: string, use: string[], know: string[], example: string, related: string[], tryIt?: string, make?: string }} ModuleHelpText */
/** @type {Record<string, ModuleHelpText>} */
export const MODULE_HELP_TEXTS = {
  rightClickMenu: {
    what: 'A menu that opens where you right-click, with the entries the page gives it each time. Entries can have icons, shortcuts, ticks and side menus.',
    use: [
      'Right-click to open it, or hold a finger on a touch screen.',
      'Click an entry to choose it. Hover over an entry with a › to open its side menu.',
      'Use the arrow keys to move, Enter to choose, and Left or Escape to go back.',
      'Click outside, scroll or press Escape to close it.'
    ],
    know: [
      'The page passes the entries each time it opens the menu, so they can depend on what was clicked.',
      'Entries that belong together can share one row of buttons, which keeps the menu short.'
    ],
    example: '_sampleEntriesForRightClickMenus.js',
    related: ['contextualToolbar', 'touchGestures']
  },
  toastMessage: {
    what: 'A short message near the top of the page that fades out by itself. Use it to confirm something without interrupting.',
    use: [
      'Nothing to click: read it, and it goes away.',
      'A new message replaces the one showing.'
    ],
    know: [
      'The page says how long each message stays, so a long one can stay longer.',
      'Screen readers announce it.',
      'If someone has to answer, use `windowModal` instead.'
    ],
    example: '_sampleOptionsForToastMessage.js',
    related: ['windowModal', 'newVersionNotice']
  },
  windowModal: {
    what: 'A window in the middle of the page that dims and blocks everything behind it until it is closed. Use it when someone has to read or answer something first.',
    use: [
      'Click × or press Escape to close it.',
      'Clicking the dimmed page closes it too, if the page allows that.'
    ],
    know: [
      'It has a body that scrolls when needed, and a footer for a short note and buttons.',
      'It cannot be moved. For a window that leaves the page usable, use `windowBeside`.'
    ],
    example: '_sampleContentForMessageWindowModal.js',
    related: ['windowBeside', 'toastMessage']
  },
  sidePanel: {
    what: 'A panel on the left or right of the page, with an edge you drag to resize it.',
    use: [
      'Drag the panel’s inner edge to change its width. It snaps to whole columns.',
      'Double-click the edge to collapse the panel to a strip, or open it again.',
      'With the edge selected by the keyboard, the left and right arrow keys resize it, and Enter or Space opens or collapses it.'
    ],
    know: [
      'It remembers its number of columns while it is collapsed.',
      'It is only the panel. `tilePanel` fills it with tiles.'
    ],
    example: '_sampleOptionsForSidePanel.js',
    related: ['tilePanel']
  },
  newVersionNotice: {
    what: 'Tells people when the server has a newer version of the page than the one they have open, with a button to reload.',
    use: [
      'Click the reload button to get the new version, or put it off until later.',
      'Once put off, it asks again the next time you come back to the page.'
    ],
    know: [
      'It never reloads the page by itself.',
      'It compares the version written in the addresses of the page’s scripts and stylesheets, so those addresses need one.',
      'It checks when the page opens and each time it comes back into view.'
    ],
    example: '_sampleOptionsForNewVersionNotice.js',
    related: ['toastMessage', 'browserStorage']
  },
  browserStorage: {
    what: 'Keeps values in the browser, so they are still there after a refresh. All the values a page saves are described in one list.',
    use: ['It has nothing to see: the page saves and reads values with it.'],
    know: [
      'Text is saved as it is, and anything else as JSON.',
      'It never stops the page with an error if the browser refuses to save, as in a private window. `save()` tells the page whether it worked.',
      'All its keys start with the same prefix, so they can be listed or deleted together.'
    ],
    example: '_sampleItemsForBrowserStorage.js',
    related: ['savedDataEditor']
  },
  idleTimeout: {
    what: 'Notices when nobody is using the page, counts down, then tells the page to stop. Use it for something that should not run unattended.',
    use: [
      'While it is running, do nothing: a countdown shows after the idle time.',
      'Click, type or scroll, or click its button, to cancel the countdown and start the idle time again.',
      'Do nothing, and it times out when the countdown ends.'
    ],
    know: [
      'The page chooses the idle time, the countdown and what counts as activity.',
      'It only watches between `start()` and `stop()`. After it times out, the page has to start it again.',
      'What happens at the end is up to the page, in `onTimeout`.'
    ],
    example: '_sampleOptionsForIdleTimeout.js',
    related: ['toastMessage']
  },
  iconToolbar: {
    what: 'A bar of icon buttons for the top of a page, with separators, on/off buttons and buttons that stay pressed.',
    use: [
      'Click a button to run its command.',
      'An on/off button changes its icon and color while it is on.'
    ],
    know: [
      'When there is less room, the gaps shrink first, then the buttons, and then the buttons go onto more rows.',
      'The items at the end, such as Settings and Help, stay at the right of the first row.'
    ],
    example: '_sampleItemsForIconToolbar.js',
    related: ['contextualToolbar', 'keyboardShortcuts', 'tooltips']
  },
  textBox: {
    what: 'Lets someone change a text or a number right where it is shown, instead of in a separate form.',
    use: [
      'Type the new value. The box grows as you type.',
      'Press Enter or click elsewhere to keep it, or press Escape to cancel.',
      'In a box with several lines, Shift+Enter starts a new line, and Enter keeps the text.'
    ],
    know: [
      'The page opens the box with `open()`, for example on a double-click, and says where it goes and what to do with the result.',
      'What is typed does not set off the page’s own shortcuts.',
      'A box with several lines can be given a width to wrap its text in.'
    ],
    example: '_sampleOptionsForTextBox.js',
    related: ['fieldForm', 'keyboardShortcuts']
  },
  fileDrop: {
    what: 'Lets someone bring a file from their computer into the page, by choosing it or by dropping it.',
    use: [
      'Click the page’s button and choose a file.',
      'Or drag a file onto the area. It is outlined while you hold the file over it.'
    ],
    know: [
      'When several files are dropped, the page gets the first one.',
      'The module only hands over the file. Reading it is up to the page, in `onFile`.'
    ],
    example: '_sampleOptionsForFileDrop.js',
    related: ['browserStorage']
  },
  touchGestures: {
    what: 'Recognizes what fingers do on an area (hold, drag, double tap, pinch) and tells the page, the same way in every browser.',
    use: [
      'Hold one finger still for a hold.',
      'Move a finger for a drag. Tapping first and then dragging counts as a different gesture.',
      'Use two fingers to pinch.'
    ],
    know: [
      'It only follows fingers. A mouse or a pen is left to the page.',
      'It decides nothing: the page chooses what each gesture does.'
    ],
    example: '_sampleOptionsForTouchGestures.js',
    related: ['panZoomView', 'boxSelection', 'tilePanel']
  },
  windowBeside: {
    what: 'A window that opens next to the button you clicked, with an arrow pointing to it. It leaves the rest of the page usable. This help is shown in one.',
    use: [
      'Click outside it or press Escape to close it.',
      'Drag its bottom, its far side or its corner to resize it.',
      'If it has a detach button, click that or drag the title bar to make it float. It then stays open, and you can move it and resize it from any edge.',
      'Double-click a corner to go back to the original size.'
    ],
    know: [
      'It opens next to its button at its original size each time. With the optional `remember` setting, it opens where it was last put, at the size it was given.',
      'It moves to the other side of the button, or below it, when there is no room.',
      'The page fills the window, and passes it the keys with `keydown()`: without that, Escape does not close it.',
      'Use `windowModal` when the rest of the page should wait.'
    ],
    example: '_sampleContentForSettingsWindowBeside.js',
    related: ['windowModal', 'scheduleEditor']
  },
  lineRouter: {
    what: 'Works out the path of lines that connect things in a drawing, using right angles and few bends.',
    use: ['It has nothing to see: it calculates the points, and the page draws the lines.'],
    know: [
      'A line never passes over another connection point, and never runs along another line.',
      'When two lines are in each other’s way, the newer one moves.',
      'It also says where lines overlap, and where to draw a dot because lines part.'
    ],
    example: '_sampleOptionsForLineRouter.js',
    related: ['diagramEditor', 'gridSurface', 'flowVisualization']
  },
  diagramEditor: {
    what: 'Works out what a drawing of boxes joined by lines becomes when you do something to it. You give it the drawing and the action, and it gives back the drawing afterwards.',
    use: [
      'Drop a box on a line, and it goes into the line.',
      'Put an end on another end or on a line, and they connect.',
      'Remove a box, and the lines it joined stay joined.'
    ],
    know: [
      'It has nothing to see: the page draws the result.',
      'It never changes the drawing it is given. A page can show what an action would do, and keep that same result when it is done.',
      'Where three lines meet there is a junction. Two lines that look alike become one line.',
      'It gets the paths of the lines from `lineRouter`, which the page gives it.'
    ],
    example: '_sampleOptionsForDiagramEditor.js',
    related: ['lineRouter', 'undoHistory']
  },
  panZoomView: {
    what: 'Lets someone move around in a drawing and zoom in and out.',
    use: [
      'Turn the wheel to zoom around the pointer, or pinch on a trackpad.',
      'Drag to move the drawing.',
      'On a touch screen, use two fingers to zoom and move.'
    ],
    know: [
      'The page decides which clicks move the drawing, by calling `startPan()`.',
      'Two-finger gestures come from `touchGestures`, which the page connects to it.',
      'Dragging with the right button can move the drawing too, and a right-click without moving still opens the page’s menu.'
    ],
    example: '_sampleOptionsForPanZoomView.js',
    related: ['touchGestures', 'gridSurface']
  },
  keyRouter: {
    what: 'Keeps track of which part of the page you are working in, and sends each key only there. A key pressed in a window is then not also taken by the drawing behind it.',
    use: [
      'Click a part of the page, or move to it with Tab, and it gets the keys.',
      'Press Escape in a toolbar or a panel to give the keys back to the part before it.'
    ],
    know: [
      'A drawing or a window keeps the keys until you go to another one. A toolbar or a menu has them only while you are in it.',
      'It does not show which part has the keys. The page does that, in `onChange`.'
    ],
    example: '_sampleAreasForKeyRouter.js',
    related: ['keyboardShortcuts', 'windowBeside']
  },
  boxSelection: {
    what: 'Draws the box you drag to select things, as in CAD programs.',
    use: [
      'Drag to the right for a solid box, which selects what is completely inside it.',
      'Drag to the left for a dashed box, which also selects what it touches.'
    ],
    know: [
      'It only says where the box is and which way it was dragged. The page works out what is selected.',
      'The page decides where a box can start, by calling `start()` when the pointer is pressed.',
      'For touch screens, give the area `touch-action: none` in the page’s stylesheet, or the browser scrolls instead.'
    ],
    example: '_sampleOptionsForBoxSelection.js',
    related: ['touchGestures', 'gridSurface']
  },
  gridSurface: {
    what: 'A drawing area with a background of dots that never ends, however far you move.',
    use: [
      'It takes no clicks or keys itself. Here, `panZoomView` is what moves and zooms it.',
      'When you zoom out, fewer dots are drawn, so they never crowd.'
    ],
    know: [
      'The page draws in its layers, which it names from bottom to top.',
      'Tell it where the drawing is with `setView()`, for example each time `panZoomView` changes.'
    ],
    example: '_sampleOptionsForGridSurface.js',
    related: ['panZoomView', 'boxSelection', 'lineRouter']
  },
  symbolPreview: {
    what: 'Shows a symbol going through its states over and over, such as a switch off and on or a tank filling and emptying.',
    use: [
      'Watch the label in the corner: it names the state shown.',
      'Click the button in the other corner to stop it, and again to play it.'
    ],
    know: [
      'A picture is a list of stages, each a drawing with a label for some seconds. A drawing can change during its stage.',
      'Stopped, it shows the picture’s resting stage, or stays where it was if the picture has none.',
      'It stays still, with no button, for people who asked their system for reduced motion.'
    ],
    example: '_sampleOptionsForSymbolPreview.js',
    related: ['tilePanel', 'flowVisualization']
  },
  flowVisualization: {
    what: 'Shows a fluid flowing along the lines of a drawing, in one of three looks.',
    use: [
      'Spheres run along the lines: faster with more flow, and bigger with more pressure.',
      'Colored lines show the pressure as color and the direction as arrows. Nothing moves, so it also works in a still picture.',
      'Moving dashes slide along the lines: faster with more flow, and wider with more pressure.'
    ],
    know: [
      'Where the flow has nowhere to go, spheres and dashes shake. Colored lines turn dashed and end in a bar.',
      'It does not calculate the flow. The page gives it, and calls `draw()` for each frame.'
    ],
    example: '_sampleOptionsForFlowVisualization.js',
    related: ['lineRouter']
  },
  keyboardShortcuts: {
    what: 'Runs the page’s commands from the keyboard, using one list of shortcuts. The same list gives the text to show in menus and on a help page.',
    use: [
      'Press a shortcut’s keys to run its command.',
      'While you type in a field, only the shortcuts meant to work everywhere run.'
    ],
    know: [
      'Keys are written as on a keyboard: `R`, `Shift+R`, `Ctrl+Shift+Z`, `F2`. On a Mac, Ctrl is the Cmd key.',
      'It listens to nothing itself: the page passes it each key with `keydown()` and `keyup()`.',
      'Two shortcuts cannot have the same key.'
    ],
    example: '_sampleTableForKeyboardShortcuts.js',
    related: ['keyboardShortcutEditor', 'keyRouter']
  },
  undoHistory: {
    what: 'Remembers the steps someone can undo and redo.',
    use: ['It has nothing to see: the page connects it to its own Undo and Redo buttons.'],
    know: [
      'The page calls `save()` before each change, and `undo()` or `redo()` to go back and forth.',
      'Changes saved one after another with the same label count as one step, so typing a word is undone at once.',
      'One part of the page can undo only its own changes and leave later changes elsewhere alone.',
      'It keeps what `read()` gives it without copying it, so give it something that does not change afterwards, such as text.'
    ],
    example: '_sampleOptionsForUndoHistory.js',
    related: ['keyboardShortcuts', 'browserStorage']
  },
  contextualToolbar: {
    what: 'A small toolbar that floats above whatever is selected, with the buttons and sliders that apply to it.',
    use: [
      'Click a button, or drag a slider, to change the selected thing.',
      'Some buttons open a short list of choices, or a panel of the page’s own, such as a `colorPicker`.'
    ],
    know: [
      'It goes below the selected thing when there is no room above, and hides when that thing is out of view.',
      'The page shows it, fills it and hides it, usually when the selection changes.'
    ],
    example: '_sampleContextualToolbarForSelectedComponent.js',
    related: ['rightClickMenu', 'iconToolbar', 'colorPicker']
  },
  colorPicker: {
    what: 'A grid of colors to choose from, with a + for any other color.',
    use: [
      'Click a color to choose it. The one in use has a ring round it.',
      'Click + to open the browser’s own color picker.',
      'Use the arrow keys to move between the colors, and Enter to choose one.'
    ],
    know: [
      'The page puts it where it likes: on the page itself, in a toolbar or in a menu.',
      'The colors under the title are others that the page has in use.',
      'Each color tried in the browser’s picker is told to the page at once, so it can show it.'
    ],
    example: '_sampleOptionsForColorPicker.js',
    related: ['contextualToolbar', 'rightClickMenu']
  },
  keyboardShortcutEditor: {
    what: 'A list of keyboard shortcuts that people can change to their liking.',
    use: [
      'Click a key, then press the new one.',
      'Press Escape or click elsewhere to keep the old one.',
      'A changed shortcut gets a button to put back its original keys. Reset all does that for every shortcut.'
    ],
    know: [
      'A key that another shortcut already has is refused, and a line under the list says which one has it.',
      'It changes nothing itself: it tells the page, which updates its `keyboardShortcuts` and shows the list again.'
    ],
    example: '_sampleGroupsForKeyboardShortcutEditor.js',
    related: ['keyboardShortcuts']
  },
  savedDataEditor: {
    what: 'Shows what a page has saved in the browser, so it can be read and changed by hand.',
    use: [
      'Change a value in its box. The item is marked as changed.',
      'Empty a box to remove that item.',
      'If a value should be JSON and is not valid, the reason shows under its box.'
    ],
    know: ['It saves nothing itself: the page reads `changes()` and decides what to do with them.'],
    example: '_sampleItemsForSavedDataEditor.js',
    related: ['browserStorage', 'fieldForm']
  },
  fieldForm: {
    what: 'A form made of rows, each with a title and a control. Use it for settings and properties.',
    use: [
      'Change a control and it takes effect at once: there is no Save button.',
      'A number box left empty, or without a number in it, goes back to its value.'
    ],
    know: [
      'A row can be a choice, radio buttons, a number, a slider, a switch or a button.',
      'The page can refuse a value by putting the old one back with `setValue()`. Checking a number’s range is up to the page.'
    ],
    example: '_sampleFieldsForFieldForm.js',
    related: ['windowBeside', 'savedDataEditor']
  },
  scheduleViewer: {
    what: 'A timeline of several schedules running together, one row each, with a line that marks now.',
    use: [
      'Click the ruler or drag the line to go to another time.',
      'Drag the ruler itself to stretch or squeeze the time shown.',
      'Turn the wheel to zoom, and hold Shift while turning it to move along the time.',
      'Click the button at the left of the ruler to follow now again.'
    ],
    know: [
      'What has passed is drawn from what really happened, and what is to come from the schedule.',
      'It only shows schedules. To change one, use `scheduleEditor`.',
      'The page keeps the clock and tells the viewer the time with `showTime()`.'
    ],
    example: '_sampleOptionsForScheduleViewer.js',
    related: ['scheduleEditor']
  },
  cardGallery: {
    what: 'A grid of cards with pictures to choose from, for example templates.',
    use: [
      'Click a card to pick it, and click it again to unpick it.',
      'Double-click a card, or press Enter on it, to open it.',
      'Use the arrow keys to move between cards, and Home and End to go to the first and last.'
    ],
    know: ['The page gives the cards with `show()` and decides what opening one does.'],
    example: '_sampleCardsForCardGallery.js',
    related: ['tilePanel']
  },
  scheduleEditor: {
    what: 'A timeline for making a schedule: which state something is in, for how long, and how often it repeats.',
    use: [
      'Its own help shows each action in a short demo: click Help in the title bar of the ScheduleEditor window.'
    ],
    know: [
      'There can be one on a page.',
      'It only edits the schedule. Running it, undoing changes and the window around it are up to the page.'
    ],
    example: '_sampleContentForScheduleEditorWindowBeside.js',
    related: ['scheduleViewer', 'windowBeside'],
    tryIt: 'Click ScheduleEditor in the `windowBeside` tile.',
    make: 'create(container, options)'
  },
  tilePanel: {
    what: 'Tiles in titled sections that you can pick or drag onto the page, with an area for details under them.',
    use: [
      'Click a tile to pick it and see its details.',
      'Drag a tile within its section to rearrange it, or out of the panel to add it to the page.',
      'Press Enter or Space on a tile to add it without dragging.'
    ],
    know: [
      'The page decides what the tiles mean, what the details show and what adding one does.',
      'To drag tiles with a finger, the page connects `touchGestures` to it.'
    ],
    example: '_sampleTilesForTilePanel.js',
    related: ['sidePanel', 'touchGestures'],
    tryIt: 'Use the panel of shapes at the side of the page.',
    make: 'create(container, options)'
  },
  tooltips: {
    what: 'Short hints that show when you hover over a button or an icon.',
    use: [
      'Rest the pointer on something for a moment to see its hint.',
      'Click, press a key, scroll or move away to hide it.'
    ],
    know: [
      'It works for the whole page, so a page needs only one.',
      'It shows no hint for fingers, or for a button whose window is open.',
      'It can show the browser’s own `title` hints in its place, which are slower.'
    ],
    example: '_sampleOptionsForTooltips.js',
    related: ['iconToolbar', 'tilePanel'],
    tryIt: 'Hover over a shape in the panel at the side of the page.'
  }
};
