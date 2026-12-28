/* Symbol preview: the one thing a host page uses. symbolPreview.create(options) makes a box showing
   a symbol going through its states, over and over: a switch off and on, a tank filling and
   emptying. What it shows is a picture of one or more stages, each a drawing with a label for a
   number of seconds; a stage's drawing can change as it goes on (a tank's level). A stage can have
   something moving in it (its motion: fluid flowing, drawn by the host at each frame), which a
   button in the corner plays and stops together with the stages. Stopped, it shows the picture's
   resting stage, or stays where it was. For a person who asked the system for reduced motion it is
   as if stopped, with no button. Like every module it is a block: it knows nothing of the page and
   takes everything as inputs, with no defaults.

   options:
     playing          whether it plays as it is made
     onPlayingChange(playing)  called when the button plays or stops it
     playLabel, stopLabel      what the button does, for screen readers and its hint
     playIcon, stopIcon        the button's icons, each an <svg> as text
     hintAttribute    the attribute that holds the button's hint: 'title', or the page's own
                      ('data-tooltip')
     colors           background, line (the box's border), text (the drawing's color, as
                      currentColor), label, highlightedLabel, play and stop (the button's icon),
                      buttonHover (behind a hovered button); any CSS colors
     labelFont        the label's CSS font, for example '600 12px system-ui, sans-serif'
   returns:
     element          the box, which the host puts in the page and gives a size
     show(picture)    shows a picture, once the box is in the page: from its beginning, but where it
                      was when it is stopped and showed a picture with the same key
     isPlaying()      whether it plays
     setPlaying(playing)  plays or stops it, as the button does, without calling onPlayingChange

   A picture:
     key         what tells pictures apart (a kind of symbol)
     viewBox     the part of the drawing shown, as an SVG viewBox
     backdrop    SVG under every stage ('' for none); one with animations runs through all of them
     stages      one after another, then again from the first:
                   seconds      how long it lasts
                   drawing      its SVG, or drawing(progress), progress going from 0 to 1
                   motion(overLayer, underLayer, seconds)  draws what moves over everything, in
                                overLayer, or under everything (the backdrop too), in underLayer
                                (SVG groups, empty when the stage starts), as it is
                                `seconds` into the preview; null for none
                   label        the text in the corner ('' for none), or label(progress, playing)
                   highlighted  whether the label is in the highlighted color while it plays
     restingStage  the stage shown while stopped, by its place in stages; null to stay where it was,
                   its motion hidden
     hasMotion   whether to show the button
   Every input is required: a missing one is an error naming it.
   Its stylesheet is symbolPreview/symbolPreview.css. */
// @ts-check
/** One stage of a picture (above).
 * @typedef {object} SymbolPreviewStage
 * @property {number} seconds
 * @property {string | ((progress: number) => string)} drawing
 * @property {((overLayer: SVGGElement, underLayer: SVGGElement, seconds: number) => void) | null} motion
 * @property {string | ((progress: number, playing: boolean) => string)} label
 * @property {boolean} highlighted */
/** A picture (above).
 * @typedef {object} SymbolPreviewPicture
 * @property {string} key
 * @property {string} viewBox
 * @property {string} backdrop
 * @property {SymbolPreviewStage[]} stages
 * @property {number | null} restingStage
 * @property {boolean} hasMotion */
/** The options (above).
 * @typedef {object} SymbolPreviewOptions
 * @property {boolean} playing
 * @property {(playing: boolean) => void} onPlayingChange
 * @property {string} playLabel
 * @property {string} stopLabel
 * @property {string} playIcon
 * @property {string} stopIcon
 * @property {string} hintAttribute
 * @property {{ background: string, line: string, text: string, label: string, highlightedLabel: string, play: string, stop: string, buttonHover: string }} colors
 * @property {string} labelFont */
export const symbolPreview = (() => {
  const COLORS = [
    'background',
    'line',
    'text',
    'label',
    'highlightedLabel',
    'play',
    'stop',
    'buttonHover'
  ];
  const needs = (/** @type {string} */ name) => {
    throw new Error('A symbol preview needs ' + name);
  };

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    if (!options || typeof options !== 'object') needs('its options');
    if (typeof options.playing !== 'boolean') needs('playing, true or false');
    if (typeof options.onPlayingChange !== 'function') needs('onPlayingChange, a function');
    for (const key of [
      'playLabel',
      'stopLabel',
      'playIcon',
      'stopIcon',
      'hintAttribute',
      'labelFont'
    ])
      if (typeof options[key] !== 'string') needs(key + ', a text');
    for (const key of COLORS)
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

  /** @param {any} picture what the host gave, checked here */
  function checkPicture(picture) {
    if (!picture || typeof picture !== 'object') needs('a picture to show');
    for (const key of ['key', 'viewBox', 'backdrop'])
      if (typeof picture[key] !== 'string') needs(`a picture's ${key}, a text`);
    if (typeof picture.hasMotion !== 'boolean') needs("a picture's hasMotion, true or false");
    if (!Array.isArray(picture.stages) || !picture.stages.length) needs("a picture's stages");
    for (const stage of picture.stages) {
      if (!(stage.seconds > 0)) needs("a stage's seconds, above 0");
      if (stage.motion !== null && typeof stage.motion !== 'function')
        needs("a stage's motion, a function or null");
      if (typeof stage.highlighted !== 'boolean') needs("a stage's highlighted, true or false");
      for (const key of ['drawing', 'label'])
        if (typeof stage[key] !== 'string' && typeof stage[key] !== 'function')
          needs(`a stage's ${key}, a text or a function`);
    }
    if (picture.restingStage !== null && !picture.stages[picture.restingStage])
      needs("a picture's restingStage, one of its stages or null");
  }

  /** @param {SymbolPreviewOptions} options */
  function create(options) {
    checkInputs(options);
    const element = document.createElement('div'),
      label = document.createElement('span'),
      button = document.createElement('button'),
      reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    element.className = 'symbolPreview';
    label.className = 'symbolPreviewLabel';
    label.style.font = options.labelFont;
    button.type = 'button';
    button.className = 'symbolPreviewButton';
    for (const name of COLORS)
      element.style.setProperty(
        '--symbolPreview-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()),
        options.colors[/** @type {keyof SymbolPreviewOptions['colors']} */ (name)]
      );
    element.append(label, button);

    let playing = options.playing,
      /** @type {SymbolPreviewPicture | null} */
      picture = null,
      /** @type {SVGSVGElement | null} the picture's drawing, whose own clock is the preview's */
      svg = null,
      // when it stopped, for the same picture shown again
      stoppedAt = 0,
      frame = 0;
    const moves = () => playing && !reducedMotion.matches;

    /* The stage at `time` seconds, and how far into it that is, from 0 to 1. */
    /** @param {SymbolPreviewStage[]} stages @param {number} time */
    function stageAt(stages, time) {
      const whole = stages.reduce((sum, stage) => sum + stage.seconds, 0);
      let left = time % whole,
        index = 0;
      while (index < stages.length - 1 && left >= stages[index].seconds)
        left -= stages[index++].seconds;
      return { index, progress: Math.min(1, left / stages[index].seconds) };
    }

    // the motion of the stage drawn last, whose drawing the layers hold
    let motionDrawn = /** @type {SymbolPreviewStage['motion']} */ (null);
    /* Draws the picture as it is now. */
    function draw() {
      if (!picture || !svg) return;
      const { stages, restingStage } = picture,
        seconds = svg.getCurrentTime(),
        isMoving = moves(),
        isResting = !isMoving && restingStage !== null,
        { index, progress } = isResting
          ? { index: restingStage, progress: 0 }
          : stageAt(stages, seconds),
        stage = stages[index];
      const [underLayer, , drawings, overLayer] =
          /** @type {SVGGElement[]} (as show() made them) */ ([...svg.children]),
        drawing = /** @type {SVGGElement} (one for each stage) */ (drawings.children[index]);
      for (const other of /** @type {Iterable<SVGGElement>} */ (drawings.children))
        other.style.display = other === drawing ? '' : 'none';
      if (typeof stage.drawing === 'function') drawing.innerHTML = stage.drawing(progress);
      const motion = isMoving || isResting ? stage.motion : null;
      if (motion !== motionDrawn) {
        underLayer.replaceChildren();
        overLayer.replaceChildren();
        motionDrawn = motion;
      }
      motion?.(overLayer, underLayer, seconds);
      const text =
        typeof stage.label === 'function' ? stage.label(progress, isMoving) : stage.label;
      if (label.textContent !== text) label.textContent = text;
      label.classList.toggle('highlighted', isMoving && stage.highlighted);
    }

    /* Draws each frame while it plays, until the box or its picture is gone from the page. */
    function drawFrames() {
      cancelAnimationFrame(frame);
      frame = 0;
      draw();
      if (moves() && element.isConnected) frame = requestAnimationFrame(drawFrames);
    }

    /* Starts or stops what moves, as `playing` and the person's motion setting say. */
    function update() {
      const buttonLabel = playing ? options.stopLabel : options.playLabel;
      element.classList.toggle('playing', playing);
      button.innerHTML = playing ? options.stopIcon : options.playIcon;
      button.setAttribute('aria-label', buttonLabel);
      button.setAttribute(options.hintAttribute, buttonLabel);
      button.hidden = !picture?.hasMotion || reducedMotion.matches;
      if (moves()) svg?.unpauseAnimations();
      else svg?.pauseAnimations();
      drawFrames();
    }

    /** @param {boolean} on */
    function setPlaying(on) {
      if (on === playing) return;
      if (!on && svg) stoppedAt = svg.getCurrentTime();
      playing = on;
      update();
    }

    /** @param {SymbolPreviewPicture} shown */
    function show(shown) {
      checkPicture(shown);
      if (picture?.key !== shown.key) stoppedAt = 0;
      picture = shown;
      const box = document.createElement('div');
      box.innerHTML =
        `<svg viewBox="${shown.viewBox}" aria-hidden="true"><g></g><g>${shown.backdrop}</g><g>` +
        shown.stages
          .map(stage => `<g>${typeof stage.drawing === 'string' ? stage.drawing : ''}</g>`)
          .join('') +
        '</g><g></g></svg>';
      const drawn = /** @type {SVGSVGElement} (just made) */ (box.firstElementChild);
      if (svg) svg.replaceWith(drawn);
      else element.append(drawn);
      svg = drawn;
      motionDrawn = null;
      if (!playing && stoppedAt) svg.setCurrentTime(stoppedAt);
      update();
    }

    button.addEventListener('click', () => {
      setPlaying(!playing);
      options.onPlayingChange(playing);
    });
    reducedMotion.addEventListener('change', update);
    return { element, show, isPlaying: () => playing, setPlaying };
  }

  return { create };
})();
