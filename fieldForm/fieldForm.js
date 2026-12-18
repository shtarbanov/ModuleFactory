/* Field form: the one thing a host page uses. fieldForm.create(options) makes a form of rows in
   sections, each row a title and a control: buttons to choose one of a few (with text or icons),
   radio buttons, a number box with its unit, a slider over a few steps (with the step's name
   beside it), an on/off switch, or a button. show(sections) fills it; a person's change shows at
   once and is told to onChange, and the host may answer with setValue (to put back a value it
   refuses). Settings and properties windows are made from it. Like every module it is a block: it
   knows nothing of the page and takes everything as inputs, with no defaults.

   options:
     id             the form element's id
     parent         the element it is put in
     hintAttribute  the attribute hints are put in, for the page's hints (data-tooltip)
     colors         text, title (the rows' titles), mutedText (headings, units, notes), line
                    (borders and dividers), surface (a control's background), selected (a chosen
                    icon button's background), accent (what is chosen, focus), onAccent (the text
                    of a chosen text button, which is filled with accent), danger (the text of a
                    button that deletes); any CSS colors
     font           the controls' CSS font, for example '13px system-ui, sans-serif'
     titleFont      the rows' titles' CSS font
     headingFont    the sections' headings' CSS font
     choiceFont     the text choice buttons' CSS font
     buttonFont     the button rows' CSS font
     rowGap         pixels between one row and the next
     sectionGap     pixels above a section with no line, after another: more than rowGap sets
                    it apart as a group (a section with a line has the line's own room)
     alignedTitleWidth  pixels the title of a row placed 'aligned' takes, so the controls of such
                    rows start at the same place
     onChange       called with (name, value) when a person changes a row's value
     onPress        called with (name) when a person presses a button row
     onHelp         called with (name) when a person presses a row's help button
   returns:
     element        the form element
     show(sections)  fills the form with these sections, in order
     setValue(name, value)  shows this value in row `name` (not told to onChange)
     setNote(name, html)  replaces the note under row `name`
     shownValue(name)  the value row `name` shows
   A section is { heading, line, rows }: heading a text, or null for none; line true for a line
   above it. A row is { name, kind, title } and, by kind:
     choice    choices, value, place: buttons, one pressed; each choice is
               { value, title, icon, hint, disabled }, icon SVG markup shown instead of the title
               (which is then its label) or null, hint and disabled optional. Icons on every
               choice or none: icon buttons stand apart, the chosen one outlined, and the row
               has iconSize (the icons' width and height in pixels) and titlesUnderIcons (true:
               each title small under its icon, as in a right-click menu's row: the buttons
               share the row's width, with no border, the chosen one in accent on a faint wash
               of it; false: icons only); text buttons are joined in a bar, the chosen one filled
     radio     choices, value, place: radio buttons, each choice { value, title, hint, disabled }
     number    value, min, max, step, unit, place: a number box; min and max a number or null,
               step a number or 'any', unit a text ('' for none). A box left empty or not a number
               shows its value again, unchanged; the host checks the range
     slider    steps, value, place: a slider over the steps, the step's title beside it; steps
               are { value, title }, smallest first; a change is told while the slider moves
     toggle    value (true or false), place: an on/off switch
     button    look ('plain', 'danger' or 'menu'), icon: a button as wide as the form, its title
               its text, after icon (SVG markup, iconSize pixels wide and high) or after nothing
               (null); 'menu' is an entry opening a menu of its own, as in a right-click menu: its
               icon and title on the left and › on the right, with no border or fill, filled with
               the selected color when hovered and while aria-expanded is true (the host sets it
               while its menu is open); menu rows one after another sit close, rowGap aside
   place is 'beside' (the control on the title's right), 'aligned' (the control right after the
   title, which is alignedTitleWidth wide: the controls of aligned rows line up), 'below' (under it), 'after' (the row,
   its title then its control, on the line of the row before's control, to its right; that row
   is not a button, and a section's first row is not 'after') or 'column' (the row, its control
   under its title, starting a column of its own beside the rows before it in its section, which
   holds the rows after it up to the next 'column'; a section's first row is not 'column'). Any
   row may have
   hint (a hint on its title), help (a help button after its title, with this hint, calling
   onHelp; before the title when helpBefore is true) and note (HTML under the control, which the
   host trusts). A colon ending a title is left out of its controls' accessible names.
   Every input is required: a missing one is an error naming it.
   Its stylesheet is fieldForm/fieldForm.css. */
// @ts-check
/** The options (above).
 * @typedef {object} FieldFormOptions
 * @property {string} id
 * @property {Element} parent
 * @property {string} hintAttribute
 * @property {{ text: string, title: string, mutedText: string, line: string, surface: string, selected: string, accent: string, onAccent: string, danger: string }} colors
 * @property {string} font
 * @property {string} titleFont
 * @property {string} headingFont
 * @property {string} choiceFont
 * @property {string} buttonFont
 * @property {number} rowGap
 * @property {number} sectionGap
 * @property {number} alignedTitleWidth
 * @property {(name: string, value: FieldFormValue) => void} onChange
 * @property {(name: string) => void} onPress
 * @property {(name: string) => void} onHelp */
/** A row's value: a choice's or step's value, a number, or on or off.
 * @typedef {string | number | boolean} FieldFormValue */
/** A section (above).
 * @typedef {{ heading: string | null, line: boolean, rows: FieldFormRow[] }} FieldFormSection */
/** A row (above): which fields it has depends on its kind.
 * @typedef {object} FieldFormRow
 * @property {string} name
 * @property {'choice' | 'radio' | 'number' | 'slider' | 'toggle' | 'button'} kind
 * @property {string} title
 * @property {'beside' | 'aligned' | 'below' | 'after' | 'column'} [place]
 * @property {FieldFormValue} [value]
 * @property {FieldFormChoice[]} [choices]
 * @property {{ value: FieldFormValue, title: string }[]} [steps]
 * @property {number | null} [min]
 * @property {number | null} [max]
 * @property {number | 'any'} [step]
 * @property {string} [unit]
 * @property {number} [iconSize]
 * @property {boolean} [titlesUnderIcons]
 * @property {'plain' | 'danger' | 'menu'} [look]
 * @property {string | null} [icon]
 * @property {string} [hint]
 * @property {string} [help]
 * @property {boolean} [helpBefore]
 * @property {string} [note] */
/** A choice of a choice or radio row (above).
 * @typedef {{ value: FieldFormValue, title: string, icon?: string | null, hint?: string, disabled?: boolean }} FieldFormChoice */
/** A row whose kind's fields checkRow made sure of (the others are not read).
 * @typedef {Required<FieldFormRow>} FieldFormCheckedRow */
export const fieldForm = (() => {
  const KINDS = ['choice', 'radio', 'number', 'slider', 'toggle', 'button'];
  const COLORS = /** @type {const} */ ([
    'text',
    'title',
    'mutedText',
    'line',
    'surface',
    'selected',
    'accent',
    'onAccent',
    'danger'
  ]);

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A field form needs ' + name);
    };
    for (const key of [
      'id',
      'hintAttribute',
      'font',
      'titleFont',
      'headingFont',
      'choiceFont',
      'buttonFont'
    ])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    for (const key of COLORS)
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    for (const key of ['rowGap', 'sectionGap', 'alignedTitleWidth'])
      if (!(options[key] >= 0)) needs(key + ', in pixels');
    for (const key of ['onChange', 'onPress', 'onHelp'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }

  /* Throws an error naming what row `row` lacks. */
  /** @param {any} row what the host gave, checked here @param {Set<string>} names */
  function checkRow(row, names) {
    const lacks = (/** @type {string} */ what) => {
      throw new Error('Field form row ' + (row.name || '(no name)') + ' needs ' + what);
    };
    if (!(typeof row.name === 'string' && row.name)) lacks('name, a text');
    if (names.has(row.name)) lacks('a name of its own');
    names.add(row.name);
    if (!KINDS.includes(row.kind)) lacks('kind, one of ' + KINDS.join(', '));
    if (typeof row.title !== 'string') lacks('title, a text');
    if (row.kind === 'button') {
      if (!['plain', 'danger', 'menu'].includes(row.look))
        lacks("look, 'plain', 'danger' or 'menu'");
      if (row.icon !== null && typeof row.icon !== 'string') lacks('icon, SVG markup or null');
      if (row.icon && !(row.iconSize > 0)) lacks('iconSize, in pixels, for its icon');
      return;
    }
    if (!['beside', 'aligned', 'below', 'after', 'column'].includes(row.place))
      lacks("place, 'beside', 'aligned', 'below', 'after' or 'column'");
    if (row.kind === 'choice' || row.kind === 'radio') {
      if (!(Array.isArray(row.choices) && row.choices.length)) lacks('choices');
      for (const choice of row.choices) {
        if (typeof choice.title !== 'string') lacks('a title for each choice');
        if (row.kind === 'choice' && choice.icon !== null && typeof choice.icon !== 'string')
          lacks('an icon (SVG markup, or null) for each choice');
      }
      if (
        row.kind === 'choice' &&
        new Set(row.choices.map((/** @type {any} */ choice) => !!choice.icon)).size > 1
      )
        lacks('icons on every choice or none');
      if (row.kind === 'choice' && row.choices[0].icon && !(row.iconSize > 0))
        lacks('iconSize, in pixels, for its icons');
      if (row.kind === 'choice' && row.choices[0].icon && typeof row.titlesUnderIcons !== 'boolean')
        lacks('titlesUnderIcons, true or false, for its icons');
      if (!row.choices.some((/** @type {any} */ choice) => choice.value === row.value))
        lacks('a value among its choices');
    }
    if (row.kind === 'slider') {
      if (!(Array.isArray(row.steps) && row.steps.length > 1)) lacks('steps, two or more');
      if (!row.steps.some((/** @type {any} */ step) => step.value === row.value))
        lacks('a value among its steps');
      for (const step of row.steps)
        if (typeof step.title !== 'string') lacks('a title for each step');
    }
    if (row.kind === 'number') {
      if (!Number.isFinite(row.value)) lacks('value, a number');
      for (const key of ['min', 'max'])
        if (row[key] !== null && !Number.isFinite(row[key])) lacks(key + ', a number or null');
      if (!(row.step === 'any' || row.step > 0)) lacks("step, a number or 'any'");
      if (typeof row.unit !== 'string') lacks("unit, a text ('' for none)");
    }
    if (row.kind === 'toggle' && typeof row.value !== 'boolean') lacks('value, true or false');
  }

  /** @type {Record<string, string>} */
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapeText = (/** @type {unknown} */ text) =>
    String(text).replace(/[&<>"']/g, ch => ENTITIES[ch]);

  /** @param {FieldFormOptions} options */
  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'fieldForm';
    for (const name of COLORS)
      element.style.setProperty('--fieldForm-' + name, options.colors[name]);
    for (const name of /** @type {const} */ ([
      'font',
      'titleFont',
      'headingFont',
      'choiceFont',
      'buttonFont'
    ]))
      element.style.setProperty('--fieldForm-' + name, options[name]);
    element.style.setProperty('--fieldForm-rowGap', options.rowGap + 'px');
    element.style.setProperty('--fieldForm-sectionGap', options.sectionGap + 'px');
    element.style.setProperty('--fieldForm-alignedTitleWidth', options.alignedTitleWidth + 'px');
    options.parent.append(element);

    // each row shown, by name, and the value it shows
    let rows = /** @type {Map<string, FieldFormCheckedRow>} */ (new Map());
    const values = /** @type {Map<string, FieldFormValue>} */ (new Map());

    const hint = (/** @type {string | undefined} */ text) =>
      text ? ' ' + options.hintAttribute + '="' + escapeText(text) + '"' : '';
    const pressed = (/** @type {boolean} */ on) => ' aria-pressed="' + on + '"';
    const disabled = (/** @type {boolean | undefined} */ on) => (on ? ' disabled' : '');

    // a control's accessible name: its row's title, without a colon after it
    const controlName = (/** @type {FieldFormCheckedRow} */ row) => row.title.replace(/:$/, '');
    const helpButton = (/** @type {FieldFormCheckedRow} */ row) =>
      row.help
        ? '<button type="button" class="fieldFormHelp" aria-label="' +
          escapeText('About ' + controlName(row)) +
          '"' +
          hint(row.help) +
          '><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/>' +
          '<path d="M9.5 9.2a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 3.8M12 17.3v.2"/></svg></button>'
        : '';
    const titleMarkup = (/** @type {FieldFormCheckedRow} */ row) =>
      '<div class="fieldFormTitle">' +
      (row.helpBefore ? helpButton(row) : '') +
      '<span' +
      hint(row.hint) +
      '>' +
      escapeText(row.title) +
      '</span>' +
      (row.helpBefore ? '' : helpButton(row)) +
      '</div>';

    const choiceButton = (
      /** @type {FieldFormCheckedRow} */ row,
      /** @type {FieldFormChoice} */ choice,
      /** @type {number} */ i
    ) =>
      '<button type="button" class="fieldFormChoice" data-index="' +
      i +
      '"' +
      pressed(choice.value === row.value) +
      (choice.icon ? ' aria-label="' + escapeText(choice.title) + '"' : '') +
      hint(choice.hint) +
      disabled(choice.disabled) +
      '>' +
      (choice.icon
        ? choice.icon +
          (row.titlesUnderIcons
            ? '<span class="fieldFormChoiceTitle" aria-hidden="true">' +
              escapeText(choice.title) +
              '</span>'
            : '')
        : escapeText(choice.title)) +
      '</button>';
    const radioButton = (
      /** @type {FieldFormCheckedRow} */ row,
      /** @type {FieldFormChoice} */ choice,
      /** @type {number} */ i
    ) =>
      '<label class="fieldFormRadio' +
      (choice.disabled ? ' unavailable' : '') +
      '"' +
      hint(choice.hint) +
      '><input type="radio" name="' +
      escapeText(options.id + '-' + row.name) +
      '" data-index="' +
      i +
      '"' +
      (choice.value === row.value ? ' checked' : '') +
      disabled(choice.disabled) +
      '>' +
      escapeText(choice.title) +
      '</label>';
    const stepIndex = (
      /** @type {FieldFormCheckedRow} */ row,
      /** @type {FieldFormValue | undefined} */ stepValue
    ) => row.steps.findIndex(step => step.value === stepValue);
    const sliderMarkup = (/** @type {FieldFormCheckedRow} */ row) => {
      const i = stepIndex(row, row.value);
      return (
        '<div class="fieldFormSlider"><input type="range" min="0" max="' +
        (row.steps.length - 1) +
        '" step="1" value="' +
        i +
        '" aria-label="' +
        escapeText(controlName(row)) +
        '" aria-valuetext="' +
        escapeText(row.steps[i].title) +
        '"><output>' +
        escapeText(row.steps[i].title) +
        '</output></div>'
      );
    };
    const numberMarkup = (/** @type {FieldFormCheckedRow} */ row) =>
      '<span class="fieldFormNumber"><input type="number" value="' +
      row.value +
      '"' +
      (row.min === null ? '' : ' min="' + row.min + '"') +
      (row.max === null ? '' : ' max="' + row.max + '"') +
      ' step="' +
      row.step +
      '" aria-label="' +
      escapeText(controlName(row)) +
      '">' +
      (row.unit ? '<span class="fieldFormUnit">' + escapeText(row.unit) + '</span>' : '') +
      '</span>';

    /** @type {Record<string, (row: FieldFormCheckedRow) => string>} */
    const CONTROLS = {
      choice: row =>
        '<div class="fieldFormChoices ' +
        (row.choices[0].icon
          ? 'apart' +
            (row.titlesUnderIcons ? ' titled' : '') +
            '" style="--fieldForm-iconSize: ' +
            row.iconSize +
            'px'
          : 'joined') +
        '" role="group" aria-label="' +
        escapeText(controlName(row)) +
        '">' +
        row.choices.map((choice, i) => choiceButton(row, choice, i)).join('') +
        '</div>',
      radio: row =>
        '<div class="fieldFormRadios" role="radiogroup" aria-label="' +
        escapeText(controlName(row)) +
        '">' +
        row.choices.map((choice, i) => radioButton(row, choice, i)).join('') +
        '</div>',
      number: numberMarkup,
      slider: sliderMarkup,
      toggle: row =>
        '<input type="checkbox" role="switch" class="fieldFormToggle" aria-label="' +
        escapeText(controlName(row)) +
        '"' +
        (row.value ? ' checked' : '') +
        '>'
    };
    const noteMarkup = (/** @type {FieldFormCheckedRow} */ row) =>
      '<div class="fieldFormNote">' + (row.note || '') + '</div>';
    // the row's control, with the rows placed after it on its line
    const controlLine = (
      /** @type {FieldFormCheckedRow} */ row,
      /** @type {FieldFormCheckedRow[]} */ afterRows
    ) =>
      afterRows.length
        ? '<div class="fieldFormLine">' +
          CONTROLS[row.kind](row) +
          afterRows.map(each => rowMarkup(each, [])).join('') +
          '</div>'
        : CONTROLS[row.kind](row);
    /** @type {(row: FieldFormCheckedRow, afterRows: FieldFormCheckedRow[]) => string} */
    const rowMarkup = (row, afterRows) =>
      row.kind === 'button'
        ? '<div class="fieldFormRow" data-name="' +
          escapeText(row.name) +
          '"><button type="button" class="fieldFormButton ' +
          row.look +
          '"' +
          (row.icon ? ' style="--fieldForm-iconSize: ' + row.iconSize + 'px"' : '') +
          hint(row.hint) +
          '>' +
          '<span class="fieldFormButtonText">' +
          (row.icon || '') +
          '<span>' +
          escapeText(row.title) +
          '</span></span>' +
          (row.look === 'menu'
            ? '<span class="fieldFormButtonArrow" aria-hidden="true">›</span>'
            : '') +
          '</button>' +
          noteMarkup(row) +
          '</div>'
        : '<div class="fieldFormRow ' +
          row.place +
          '" data-name="' +
          escapeText(row.name) +
          '">' +
          titleMarkup(row) +
          controlLine(row, afterRows) +
          noteMarkup(row) +
          '</div>';
    // rows, each with the rows placed after it on its line
    const rowsMarkup = (/** @type {FieldFormCheckedRow[]} */ sectionRows) =>
      sectionRows
        .map((row, i) => {
          if (row.place === 'after') return '';
          const next = sectionRows.slice(i + 1),
            end = next.findIndex(each => each.place !== 'after');
          return rowMarkup(row, end < 0 ? next : next.slice(0, end));
        })
        .join('');
    // a section's rows, in columns side by side where a row starts one ('column')
    /** @param {FieldFormCheckedRow[]} sectionRows */
    function columnsMarkup(sectionRows) {
      if (!sectionRows.some(row => row.place === 'column')) return rowsMarkup(sectionRows);
      const columns = /** @type {FieldFormCheckedRow[][]} */ ([[]]);
      for (const row of sectionRows) {
        if (row.place === 'column') columns.push([]);
        columns[columns.length - 1].push(row);
      }
      return (
        '<div class="fieldFormColumns">' +
        columns
          .map(column => '<div class="fieldFormColumn">' + rowsMarkup(column) + '</div>')
          .join('') +
        '</div>'
      );
    }
    // a section whose rows show() checked
    const sectionMarkup = (/** @type {FieldFormSection} */ section) =>
      '<section class="fieldFormSection' +
      (section.line ? ' withLine' : '') +
      '">' +
      (section.heading === null
        ? ''
        : '<h3 class="fieldFormHeading">' + escapeText(section.heading) + '</h3>') +
      columnsMarkup(/** @type {FieldFormCheckedRow[]} (checked) */ (section.rows)) +
      '</section>';

    /** @param {FieldFormSection[]} sections */
    function show(sections) {
      if (!Array.isArray(sections)) throw new Error('A field form shows a list of sections');
      const names = /** @type {Set<string>} */ (new Set());
      for (const section of sections) {
        if (!(section.heading === null || typeof section.heading === 'string'))
          throw new Error('A field form section needs heading, a text or null');
        if (typeof section.line !== 'boolean')
          throw new Error('A field form section needs line, true or false');
        if (!Array.isArray(section.rows)) throw new Error('A field form section needs rows');
        section.rows.forEach((row, i) => {
          checkRow(row, names);
          if (row.place === 'after' && (i === 0 || section.rows[i - 1].kind === 'button'))
            throw new Error(
              'Field form row ' + row.name + ' (after) needs a row before it, not a button'
            );
          if (row.place === 'column' && i === 0)
            throw new Error('Field form row ' + row.name + ' (column) needs a row before it');
        });
      }
      rows = new Map(
        sections.flatMap(section =>
          section.rows.map(row => [row.name, /** @type {FieldFormCheckedRow} (checked) */ (row)])
        )
      );
      values.clear();
      for (const row of rows.values()) if (row.kind !== 'button') values.set(row.name, row.value);
      element.innerHTML = sections.map(sectionMarkup).join('');
    }

    // a row's element (of a row shown: shownRow checks it)
    const rowElement = (/** @type {string} */ name) =>
      /** @type {HTMLElement} */ (
        [
          .../** @type {NodeListOf<HTMLElement>} */ (element.querySelectorAll('.fieldFormRow'))
        ].find(each => each.dataset.name === name)
      );
    // what matches `selector` in row element `place`, not in a row placed after it; its own
    // controls, all inputs but the buttons
    const inRow = (/** @type {HTMLElement} */ place, /** @type {string} */ selector) =>
      [.../** @type {NodeListOf<HTMLInputElement>} */ (place.querySelectorAll(selector))].filter(
        each => each.closest('.fieldFormRow') === place
      );
    /** @param {string} name */
    function shownRow(name) {
      const row = rows.get(name);
      if (!row) throw new Error('The field form has no row ' + name);
      return row;
    }

    /* Shows `value` in row `name`, in place (what has the keys keeps them). */
    /** @param {string} name @param {FieldFormValue} newValue */
    function setValue(name, newValue) {
      const row = shownRow(name),
        place = rowElement(name);
      if (row.kind === 'button') throw new Error('Field form row ' + name + ' is a button');
      if (row.kind === 'choice' || row.kind === 'radio') {
        const i = row.choices.findIndex(choice => choice.value === newValue);
        if (i < 0) throw new Error('Field form row ' + name + ' has no choice ' + newValue);
        inRow(place, '[data-index]').forEach(each => {
          const on = indexOf(each) === i;
          if (row.kind === 'choice') each.setAttribute('aria-pressed', String(on));
          else each.checked = on;
        });
      } else if (row.kind === 'slider') {
        const i = stepIndex(row, newValue);
        if (i < 0) throw new Error('Field form row ' + name + ' has no step ' + newValue);
        const slider = inRow(place, 'input')[0];
        slider.value = String(i);
        slider.setAttribute('aria-valuetext', row.steps[i].title);
        inRow(place, 'output')[0].textContent = row.steps[i].title;
      } else if (row.kind === 'number') {
        if (!Number.isFinite(newValue))
          throw new Error('Field form row ' + name + ' takes a number');
        inRow(place, 'input')[0].value = String(newValue);
      } else {
        if (typeof newValue !== 'boolean')
          throw new Error('Field form row ' + name + ' takes true or false');
        inRow(place, 'input')[0].checked = newValue;
      }
      values.set(name, newValue);
    }
    /** @param {string} name @param {string} html */
    function setNote(name, html) {
      shownRow(name);
      inRow(rowElement(name), '.fieldFormNote')[0].innerHTML = html;
    }
    /** @param {string} name */
    function shownValue(name) {
      shownRow(name);
      return values.get(name);
    }

    /* A person's change: shown, kept, then told to the host. */
    /** @param {string} name @param {FieldFormValue} newValue */
    function changed(name, newValue) {
      if (newValue === values.get(name)) return;
      setValue(name, newValue);
      options.onChange(name, newValue);
    }
    // the element an event is on (events on the form are on elements in it), and its control
    const targetOf = (/** @type {Event} */ event) => /** @type {Element} */ (event.target);
    const controlOf = (/** @type {Event} */ event) =>
      /** @type {HTMLInputElement} (an input, for input and change) */ (event.target);
    // a control's place in its row's choices or steps, from data-index
    const indexOf = (/** @type {HTMLElement} */ control) =>
      +(/** @type {string} */ (control.dataset.index));
    const eventRow = (/** @type {Event} */ event) => {
      const place = /** @type {HTMLElement | null} */ (targetOf(event).closest('.fieldFormRow'));
      return place && element.contains(place)
        ? rows.get(/** @type {string} */ (place.dataset.name))
        : null;
    };
    element.addEventListener('click', event => {
      const row = eventRow(event);
      if (!row) return;
      if (targetOf(event).closest('.fieldFormHelp')) return options.onHelp(row.name);
      if (targetOf(event).closest('.fieldFormButton')) return options.onPress(row.name);
      const choice = /** @type {HTMLElement | null} */ (
        targetOf(event).closest('.fieldFormChoice')
      );
      if (choice) changed(row.name, row.choices[indexOf(choice)].value);
    });
    // a slider tells each step it moves to, while it moves
    element.addEventListener('input', event => {
      const row = eventRow(event);
      if (row && row.kind === 'slider') changed(row.name, row.steps[+controlOf(event).value].value);
    });
    element.addEventListener('change', event => {
      const row = eventRow(event);
      if (!row) return;
      if (row.kind === 'radio') changed(row.name, row.choices[indexOf(controlOf(event))].value);
      else if (row.kind === 'toggle') changed(row.name, controlOf(event).checked);
      else if (row.kind === 'number') {
        const typed = controlOf(event).value.trim();
        if (typed === '' || !Number.isFinite(+typed))
          setValue(row.name, /** @type {FieldFormValue} (it shows one) */ (values.get(row.name)));
        else changed(row.name, +typed);
      }
    });

    return { element, show, setValue, setNote, shownValue };
  }

  return { create };
})();
