/* Tile panel: the one thing a host page uses. tilePanel.create(container, options) fills
   container (a side panel) with tiles in titled sections, and a details area
   under them, with a splitter above it to resize it. A tile is picked by a click, added by Enter
   or Space, rearranged within its section by dragging it, and dragged out of the panel (onto the
   page beside it) by dragging it past the panel's edge; things in the details area marked with a
   data-tile-panel-drag-out="<key>" attribute (a preview) drag out that tile at once. On a touch
   screen a finger moved up or down scrolls the tiles: a tile is dragged once the page tells the
   panel that a finger was held on it (fingerHeld) or began to drag it sideways (fingerDragged),
   as a touchGestures module on the panel tells the page (with touchAction 'pan-y'); without them
   a finger only scrolls and picks. On a panel holding fewer columns of tiles than
   detailsMinColumns the details area (and its splitter) is as wide as that many, sticking out of the panel's side over the page
   beside it, so its text never wraps one word per line. What the tiles mean, what the details show
   and what a dragged-out tile does belong to the host. Like every module it is a block: it knows
   nothing of the page and takes everything as inputs, with no defaults. A page can have any
   number of them.

   options:
     sections       [{ title, tiles }] top to bottom, each tile { key, title, label, drawing,
                    viewBox }: key unique in the panel, title its hint, label what a screen reader
                    says ('Add Pump'), drawing SVG markup in the viewBox ('-30 -20 60 40')
     hintAttribute  the attribute that holds a tile's hint: 'title', or the page's own
     colors         background (the panel), tileBackground, line (a tile's border), text,
                    mutedText (section titles), accent (hovered, picked, dragged; the splitter
                    while used), divider (the splitter), detailsBackground, dragSurface (the
                    dragged tile), shadow (a CSS box-shadow, the dragged tile's and the widened
                    details area's); any CSS colors
     fontFamily     the section titles' font family
     tileSize       a tile's width and height in pixels (setTileSize() changes it)
     dragDistance   pixels a press on a tile moves before it drags the tile (rearranging it, or
                    out of the panel) rather than clicking it; a finger first has to be held or
                    dragged sideways, as the page tells (fingerHeld, fingerDragged), so the same
                    as the page's touchGestures dragDistance, say
     detailsId      the details area's id
     detailsHeight  the details area's height in pixels (setDetailsHeight() changes it and returns
                    the height it took); it keeps
                    at least detailsMinHeight, and leaves 80 pixels of the panel for the tiles
     detailsMinHeight  the least height of the details area, in pixels
     detailsMinColumns  the least width of the details area, in columns of tiles: on a panel
                    holding fewer it sticks out of the panel
     detailsWiderToward  'left' or 'right': the side the details area sticks out of (the page's
                    side of the panel); setDetailsWiderToward() changes it
     splitterLabel, splitterHint  what a screen reader says for the splitter, and its hint
     onPick(key)            a tile was clicked (pressed and let go without moving away)
     onAdd(key)             Enter or Space on a tile
     onReorder(sectionIndex, keys)  a section's tiles were rearranged: their keys in order
     onDragOutStart(key, event), onDragOutMove(event), onDragOutEnd(event)  a tile dragged out
                    of the panel: where the pointer is (clientX, clientY); at the end,
                    event.type is 'pointercancel' when the drag was cancelled
     onDetailsResize(height)  the splitter was moved (by pointer or arrow keys)
   returns:
     element        the panel (container)
     details        the details area, which the host fills
     tilesElement   the element holding the sections of tiles
     edgeWidth()    the pixels of the tiles' area beyond its columns (the same space on both
                    sides of the tiles, a scroll bar included), less the gap after the last
                    column: a panel n columns wide is n × (tile size + gap) + edgeWidth()
     setPicked(key)  marks one tile as picked (null for none)
     showDetails(shown)  shows or hides the details area and its splitter
     setCollapsed(collapsed)  shows the panel empty (collapsed to a thin strip)
     setTileSize(pixels)  changes a tile's width and height
     setDetailsHeight(pixels)  changes the details area's height; returns the height it took
     setDetailsWiderToward(side)  'left' or 'right': the side the details area sticks out of
     scrollToTile(key)  scrolls just enough to show the tile (nothing when it is in view), with its
                    section's title when both fit; the tile that lands under a still pointer is
                    not shown hovered until it moves
     fingerHeld(down)  a finger was held still: down is its pointerdown event; on a tile, the
                    tile is ready to drag (and the tiles no longer scroll under it)
     fingerDragged(drag)  a finger began to drag: drag is { down (its pointerdown event), event
                    (the pointermove), sideways }; on a tile not held, sideways drags the tile,
                    and up or down leaves the tiles to scroll
   Every input is required: a missing one is an error naming it.
   Its stylesheet is tilePanel/tilePanel.css. */
export const tilePanel = (() => {
  // pixels of the panel kept for the tiles when the details area grows
  const TILES_KEPT = 80,
    // pixels between tiles (as tilePanel.css has them)
    TILE_GAP = 6;
  const COLOR_KEYS = [
    'background',
    'tileBackground',
    'line',
    'text',
    'mutedText',
    'accent',
    'divider',
    'detailsBackground',
    'dragSurface',
    'shadow'
  ];
  const SIDES = ['left', 'right'];
  const TEXT_KEYS = ['hintAttribute', 'fontFamily', 'detailsId', 'splitterLabel', 'splitterHint'];
  const CALLBACK_KEYS = [
    'onPick',
    'onAdd',
    'onReorder',
    'onDragOutStart',
    'onDragOutMove',
    'onDragOutEnd',
    'onDetailsResize'
  ];

  function checkInputs(container, options) {
    const needs = name => {
      throw new Error('A tile panel needs ' + name);
    };
    if (!(container instanceof Element)) needs('a container element');
    for (const key of TEXT_KEYS)
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    for (const key of COLOR_KEYS)
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    for (const key of ['tileSize', 'detailsHeight', 'detailsMinHeight', 'detailsMinColumns'])
      if (!(options[key] > 0)) needs(key + ', in pixels');
    if (!(options.dragDistance >= 0)) needs('dragDistance, in pixels');
    if (!SIDES.includes(options.detailsWiderToward)) needs("detailsWiderToward, 'left' or 'right'");
    for (const key of CALLBACK_KEYS)
      if (typeof options[key] !== 'function') needs(key + ', a function');
    if (!Array.isArray(options.sections)) needs('sections, a list');
    for (const section of options.sections) {
      if (!(typeof section.title === 'string' && Array.isArray(section.tiles)))
        needs('sections of { title, tiles }');
      for (const tile of section.tiles)
        for (const key of ['key', 'title', 'label', 'drawing', 'viewBox'])
          if (typeof tile[key] !== 'string') needs('tiles with ' + key + ', a text');
    }
  }

  const escapeText = text =>
    String(text).replace(
      /[&<>"]/g,
      ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]
    );
  const attribute = (name, value) => ' ' + name + '="' + escapeText(value) + '"';
  const cssName = key => key.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase());

  function create(container, options) {
    checkInputs(container, options);
    const tileMarkup = tile =>
      '<div class="tilePanelTile" tabindex="0" role="button"' +
      attribute('data-key', tile.key) +
      attribute(options.hintAttribute, tile.title) +
      attribute('aria-label', tile.label) +
      '><svg aria-hidden="true"' +
      attribute('viewBox', tile.viewBox) +
      '>' +
      tile.drawing +
      '</svg></div>';
    const sectionMarkup = section =>
      '<h2 class="tilePanelSectionTitle">' +
      escapeText(section.title) +
      '</h2><div class="tilePanelGrid">' +
      section.tiles.map(tileMarkup).join('') +
      '</div>';
    container.classList.add('tilePanel');
    for (const key of COLOR_KEYS)
      container.style.setProperty('--tilePanel-' + cssName(key), options.colors[key]);
    container.style.setProperty('--tilePanel-font-family', options.fontFamily);
    container.innerHTML =
      '<div class="tilePanelTiles">' +
      options.sections.map(sectionMarkup).join('') +
      '</div><div class="tilePanelSplitter" role="separator" aria-orientation="horizontal"' +
      ' tabindex="0" hidden' +
      attribute('aria-label', options.splitterLabel) +
      attribute(options.hintAttribute, options.splitterHint) +
      '></div><div class="tilePanelDetails" hidden' +
      attribute('id', options.detailsId) +
      '></div>';
    const tilesElement = container.querySelector('.tilePanelTiles'),
      splitter = container.querySelector('.tilePanelSplitter'),
      details = container.querySelector('.tilePanelDetails');
    const grids = () => [...tilesElement.querySelectorAll('.tilePanelGrid')];
    const tileIn = (grid, key) => grid && [...grid.children].find(t => t.dataset.key === key);

    /* The panel's controls (see the top of this file). */
    const controls = {
      element: container,
      details,
      tilesElement,
      fingerHeld,
      fingerDragged,
      setTileSize(pixels) {
        tileSize = pixels;
        container.style.setProperty('--tilePanel-tile-size', pixels + 'px');
        fitDetails();
      },
      setDetailsHeight(pixels) {
        const panelHeight = container.getBoundingClientRect().height;
        const h = Math.round(
          Math.max(options.detailsMinHeight, Math.min(panelHeight - TILES_KEPT, pixels))
        );
        container.style.setProperty('--tilePanel-details-height', h + 'px');
        return h;
      },
      setPicked(key) {
        for (const tile of tilesElement.querySelectorAll('.tilePanelTile'))
          tile.classList.toggle('picked', tile.dataset.key === key);
      },
      showDetails(shown) {
        details.hidden = !shown;
        splitter.hidden = !shown;
      },
      setDetailsWiderToward(side) {
        if (!SIDES.includes(side)) throw new Error("The details' side is 'left' or 'right'");
        container.classList.toggle('tilePanelDetailsWiderLeft', side === 'left');
      },
      setCollapsed(collapsed) {
        container.classList.toggle('collapsed', collapsed);
      },
      scrollToTile(key) {
        const tile = tilesElement.querySelector('[data-key="' + CSS.escape(key) + '"]');
        if (!tile) return;
        const title = tile.parentElement.previousElementSibling,
          box = tilesElement.getBoundingClientRect(),
          height = tilesElement.clientHeight;
        // from the top of the tiles' view: the tile's edges, with a little room, and its title's
        const top = tile.getBoundingClientRect().top - box.top - TILE_GAP,
          bottom = tile.getBoundingClientRect().bottom - box.top + TILE_GAP,
          titleTop = title.getBoundingClientRect().top - box.top - TILE_GAP;
        const scrollTop = tilesElement.scrollTop;
        if (bottom > height) tilesElement.scrollTop += bottom - height;
        else if (top < 0) tilesElement.scrollTop += bottom - titleTop <= height ? titleTop : top;
        // the tiles moved under the pointer, which still points where it did: no tile is hovered
        if (tilesElement.scrollTop !== scrollTop) {
          container.classList.add('tilePanelNoHover');
          pointerWhenScrolled = { ...pointer };
        }
      }
    };
    /* The space right of the tiles: the scroll bar's, or (where scroll bars take no room, as on a
       phone) padding as wide as the left's. */
    const scrollBarWidth = () => tilesElement.offsetWidth - tilesElement.clientWidth,
      // the space left of the tiles (tilePanel.css: less on a phone)
      tilesPadding = () =>
        parseFloat(getComputedStyle(container).getPropertyValue('--tilePanel-tiles-padding')),
      rightPadding = () => Math.max(0, tilesPadding() - scrollBarWidth());
    controls.edgeWidth = () =>
      tilesPadding() + Math.max(tilesPadding(), scrollBarWidth()) - TILE_GAP;
    /* A panel holding fewer columns than detailsMinColumns: the details area sticks out of it,
       as wide as a panel holding that many (and a pixel to spare). */
    let tileSize = options.tileSize;
    function fitDetails() {
      container.style.setProperty('--tilePanel-tiles-right-padding', rightPadding() + 'px');
      const columnWidth = tileSize + TILE_GAP;
      const columns = Math.floor(
        (tilesElement.clientWidth - tilesPadding() - rightPadding() + TILE_GAP) / columnWidth
      );
      const width = options.detailsMinColumns * columnWidth + controls.edgeWidth() + 1;
      container.style.setProperty('--tilePanel-details-min-width', width + 'px');
      container.classList.toggle('tilePanelWideDetails', columns < options.detailsMinColumns);
    }
    controls.setTileSize(options.tileSize);
    container.style.setProperty('--tilePanel-details-height', options.detailsHeight + 'px');
    controls.setDetailsWiderToward(options.detailsWiderToward);
    new ResizeObserver(fitDetails).observe(container);
    /* Where the pointer is, and where it was when scrollToTile() moved the tiles under it: the
       browser's own pointermove after a scroll, at the same place, keeps the tiles unhovered. */
    const pointer = { x: null, y: null };
    let pointerWhenScrolled = null;
    container.addEventListener('pointermove', event => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (
        pointerWhenScrolled &&
        (pointer.x !== pointerWhenScrolled.x || pointer.y !== pointerWhenScrolled.y)
      ) {
        container.classList.remove('tilePanelNoHover');
        pointerWhenScrolled = null;
      }
    });

    /* A press on a tile or on something in the details marked to drag out: a click, a
       rearranging drag within its section, or a drag out of the panel. */
    let drag = null;
    const movedFar = event =>
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > options.dragDistance;
    const overTiles = event => {
      const r = tilesElement.getBoundingClientRect();
      return (
        event.clientX >= r.left &&
        event.clientX <= r.right &&
        event.clientY >= r.top &&
        event.clientY <= r.bottom
      );
    };
    const capture = (element, event) => {
      try {
        element.setPointerCapture(event.pointerId);
      } catch {
        // the pointer is already gone
      }
    };
    // the copy of a tile that follows the pointer while it is rearranged
    let ghost = null;
    const removeGhost = () => {
      if (ghost) ghost.remove();
      ghost = null;
    };

    container.addEventListener('pointerdown', event => {
      if (event.button > 0) return;
      const marked = event.target.closest('[data-tile-panel-drag-out]');
      if (marked && details.contains(marked) && !event.target.closest('button')) {
        event.preventDefault();
        drag = {
          key: marked.dataset.tilePanelDragOut,
          fromDetails: true,
          // (dragged out at once, by a finger too)
          held: true,
          startX: event.clientX,
          startY: event.clientY
        };
        capture(container, event);
        return;
      }
      const tile = event.target.closest('.tilePanelTile');
      if (!tile || !tilesElement.contains(tile)) return;
      drag = {
        key: tile.dataset.key,
        tile,
        pointerId: event.pointerId,
        sectionIndex: grids().indexOf(tile.parentElement),
        startX: event.clientX,
        startY: event.clientY,
        // a finger moves the tile once held (fingerHeld) or dragged sideways (fingerDragged);
        // until then it may scroll
        held: event.pointerType !== 'touch'
      };
      if (drag.held) {
        event.preventDefault();
        capture(tile, event);
      }
    });
    // a finger, told by the page, on the tile it pressed
    const isFingerOnPressedTile = down =>
      !!drag && !drag.held && !drag.fromDetails && drag.pointerId === down.pointerId;
    function fingerHeld(down) {
      if (!isFingerOnPressedTile(down)) return;
      drag.held = true;
      drag.tile.classList.add('held');
      capture(drag.tile, down);
    }
    function fingerDragged(fingerDrag) {
      if (!isFingerOnPressedTile(fingerDrag.down)) return;
      if (!fingerDrag.sideways) return endDrag(new PointerEvent('pointercancel'));
      drag.held = true;
      capture(drag.tile, fingerDrag.event);
    }
    // a finger held on a tile, or dragging one: the page does not scroll
    container.addEventListener(
      'touchmove',
      event => {
        if (drag && drag.held && event.cancelable) event.preventDefault();
      },
      { passive: false }
    );

    function rearrange(event) {
      const grid = grids()[drag.sectionIndex],
        moving = tileIn(grid, drag.key);
      if (!moving) return;
      if (!drag.rearranging) {
        drag.rearranging = true;
        drag.tilesAtStart = [...grid.children];
        const r = moving.getBoundingClientRect();
        drag.grabX = drag.startX - r.left;
        drag.grabY = drag.startY - r.top;
        ghost = moving.cloneNode(true);
        ghost.classList.add('tilePanelDragged');
        ghost.removeAttribute('tabindex');
        for (const [name, value] of Object.entries({
          'tilePanel-accent': options.colors.accent,
          'tilePanel-drag-surface': options.colors.dragSurface,
          'tilePanel-shadow': options.colors.shadow
        }))
          ghost.style.setProperty('--' + name, value);
        ghost.style.width = r.width + 'px';
        ghost.style.height = r.height + 'px';
        document.body.append(ghost);
        moving.classList.add('moving');
      }
      ghost.style.left = event.clientX - drag.grabX + 'px';
      ghost.style.top = event.clientY - drag.grabY + 'px';
      const under = document.elementFromPoint(event.clientX, event.clientY),
        tileUnder = under && under.closest && under.closest('.tilePanelTile');
      // the tile takes the place of the one it is over, in a row or in a column
      if (tileUnder && tileUnder !== moving && tileUnder.parentElement === grid) {
        const later = moving.compareDocumentPosition(tileUnder) & Node.DOCUMENT_POSITION_FOLLOWING;
        grid.insertBefore(moving, later ? tileUnder.nextSibling : tileUnder);
        capture(moving, event);
      }
    }
    // a rearranging drag that left the panel: the tiles go back as they were
    function undoRearranging(event) {
      const grid = grids()[drag.sectionIndex];
      if (grid && drag.tilesAtStart) {
        for (const t of drag.tilesAtStart) grid.append(t);
        const moving = tileIn(grid, drag.key);
        if (moving) {
          moving.classList.remove('moving');
          capture(moving, event);
        }
      }
      drag.rearranging = false;
      drag.tilesAtStart = null;
      removeGhost();
    }

    container.addEventListener('pointermove', event => {
      if (!drag) return;
      // (a finger not yet held or dragged sideways: the page tells, see fingerDragged)
      if (!drag.held) return;
      if (drag.draggedOut) return options.onDragOutMove(event);
      const inside = overTiles(event);
      if (!drag.fromDetails && inside && (drag.rearranging || movedFar(event)))
        return rearrange(event);
      if (movedFar(event) && (!inside || drag.fromDetails)) {
        if (drag.rearranging) undoRearranging(event);
        drag.draggedOut = true;
        options.onDragOutStart(drag.key, event);
      }
    });

    function endDrag(event) {
      if (!drag) return;
      const ended = drag;
      drag = null;
      for (const t of container.querySelectorAll('.tilePanelTile.held')) t.classList.remove('held');
      removeGhost();
      if (ended.draggedOut) return options.onDragOutEnd(event);
      if (ended.rearranging) {
        const grid = grids()[ended.sectionIndex];
        for (const t of grid.querySelectorAll('.moving')) t.classList.remove('moving');
        options.onReorder(
          ended.sectionIndex,
          [...grid.children].map(t => t.dataset.key)
        );
        return;
      }
      if (!ended.fromDetails && event.type !== 'pointercancel') options.onPick(ended.key);
    }
    container.addEventListener('pointerup', endDrag);
    container.addEventListener('pointercancel', endDrag);
    container.addEventListener('keydown', event => {
      const tile = event.target.closest('.tilePanelTile');
      if (tile && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        options.onAdd(tile.dataset.key);
      }
    });

    // the splitter above the details: dragged, or moved by the arrow keys
    let resizing = null;
    const resize = pixels => options.onDetailsResize(controls.setDetailsHeight(pixels));
    splitter.addEventListener('pointerdown', event => {
      resizing = { panelBottom: container.getBoundingClientRect().bottom };
      splitter.classList.add('active');
      splitter.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopPropagation();
    });
    splitter.addEventListener('pointermove', event => {
      if (resizing) resize(resizing.panelBottom - event.clientY);
    });
    const endResizing = () => {
      resizing = null;
      splitter.classList.remove('active');
    };
    splitter.addEventListener('pointerup', endResizing);
    splitter.addEventListener('pointercancel', endResizing);
    splitter.addEventListener('keydown', event => {
      const step = { ArrowUp: 20, ArrowDown: -20 }[event.key];
      if (!step) return;
      event.preventDefault();
      resize(details.getBoundingClientRect().height + step);
    });

    return controls;
  }
  return { create };
})();
