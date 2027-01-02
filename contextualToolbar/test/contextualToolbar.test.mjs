/* The contextual toolbar module, on its sample: focusFirst() putting the focus on its first
   button that can be reached, and Shift+Tab there, and only there, taking it out; its buttons and a
   slider being dragged staying as it is shown again; and the toolbar keeping clear of what it is told to (keepOff). */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleContextualToolbarForSelectedComponent.js'], async opened => {
  page = opened;
});

/* Selects the sample's component as a person does, or unselects it with a press elsewhere: its
   toolbar shown, or hidden. */
const select = async selected => {
  await page.click(selected ? '#sampleComponent' : '#contextualToolbarSample h2');
  assert.strictEqual(await run(page, () => sampleToolbar.isShown()), selected);
};
const focused = () => run(page, () => document.activeElement.dataset.action ?? null);

test('focusFirst goes to the first button that can be reached, none while hidden', async () => {
  await select(false);
  const focusFirst = () => run(page, () => sampleToolbar.focusFirst());
  assert.deepStrictEqual([await focusFirst(), await focused()], [false, null]);
  await select(true);
  assert.deepStrictEqual([await focusFirst(), await focused()], [true, 'off']);
  await run(page, () => (sampleToolbar.button('off').disabled = true));
  assert.deepStrictEqual([await focusFirst(), await focused()], [true, 'on']);
  await run(page, () => (sampleToolbar.button('off').disabled = false));
});

test('Shift+Tab on the first button takes the focus out; on another it goes back one', async () => {
  await select(true);
  await run(page, () => sampleToolbar.focusFirst());
  await page.keyboard.press('ArrowRight');
  assert.strictEqual(await focused(), 'on');
  await page.keyboard.press('Shift+Tab');
  assert.strictEqual(await focused(), 'off');
  await page.keyboard.press('Shift+Tab');
  assert.strictEqual(await focused(), null);
  assert.strictEqual(await run(page, () => sampleToolbar.isShown()), true, 'still shown');
});

test("a button's panel: an element of the page's, focused on the one in use, closed by Escape or the page, its buttons as they are", async () => {
  await select(true);
  const isOpen = () => page.isVisible('#sampleToolbarColorPicker');
  await page.focus('#sampleToolbar [data-action="color"]');
  await page.keyboard.press('ArrowDown');
  const opened = await run(page, () => [
    document.activeElement.dataset.color,
    document.activeElement.offsetWidth,
    getComputedStyle(document.activeElement).borderTopWidth
  ]);
  await page.keyboard.press('Escape');
  const afterEscape = [await isOpen(), await focused()];
  await page.keyboard.press('Enter');
  await page.click('#sampleToolbarColorPicker [data-color="#178a3e"]');
  const chosen = [await isOpen(), await run(page, () => sampleComponent.color)];
  await page.keyboard.press('Escape');
  const closed = [await isOpen(), await focused()];
  await select(false);
  assert.deepStrictEqual(opened, ['#1240e0', 22, '0px']);
  assert.deepStrictEqual(afterEscape, [false, 'color']);
  assert.deepStrictEqual(chosen, [true, '#178a3e'], 'a color chosen leaves it open');
  assert.deepStrictEqual(closed, [false, 'color']);
});

test('shown again with the same buttons it keeps them, and a slider being dragged keeps its place', async () => {
  await select(true);
  const result = await run(page, () => {
    const on = sampleToolbar.button('on'),
      slider = sampleToolbar.element.querySelector('input[type=range]');
    on.click();
    const kept = sampleToolbar.button('on') === on && on.getAttribute('aria-pressed');
    const showLevel = level => {
      sampleComponent.level = level;
      showSampleComponent();
      return slider.value;
    };
    slider.value = '70';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    const whileDragged = showLevel(20);
    slider.dispatchEvent(new Event('change', { bubbles: true }));
    const letGo = showLevel(20);
    sampleComponent.state = 'off';
    showLevel(40);
    return [kept, whileDragged, letGo];
  });
  assert.deepStrictEqual(result, ['true', '70', '20']);
});

test('it moves aside, or below, rather than cover what it keeps off', async () => {
  const places = await run(page, () => {
    const target = { left: 580, right: 620, top: 300, bottom: 400 },
      area = { left: 0, top: 0, right: 1200, bottom: 800 },
      content = {
        label: 'Sample',
        rows: [{ kind: 'button', action: 'one', label: 'A button wide enough to slide', icon: '' }]
      },
      placed = keepOff => {
        sampleToolbar.show(content, { target, area, keepOff, stay: false });
        const r = sampleToolbar.element.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      };
    const centered = placed([]),
      strip = { top: 0, bottom: 299 };
    const result = {
      centered,
      aside: placed([{ ...strip, left: centered.left - 20, right: centered.left + 10 }]),
      otherSide: placed([{ ...strip, left: centered.right - 10, right: centered.right + 20 }]),
      below: placed([{ ...strip, left: 590, right: 610 }]),
      nowhere: placed([{ top: 0, bottom: 800, left: 590, right: 610 }])
    };
    sampleToolbar.hide();
    return result;
  });
  const { centered, aside, otherSide, below, nowhere } = places;
  assert.ok(centered.bottom < 300, 'above its target');
  assert.deepStrictEqual([Math.round(aside.left - centered.left), aside.top], [18, centered.top]);
  assert.deepStrictEqual(
    [Math.round(otherSide.left - centered.left), otherSide.top],
    [-18, centered.top]
  );
  assert.deepStrictEqual([below.left, below.top > 400], [centered.left, true]);
  assert.deepStrictEqual(nowhere, centered, 'no clear place: as with nothing to keep off');
});

test('a button focused from the keyboard looks hovered, pressed or not, with no ring', async () => {
  await select(true);
  const look = action =>
    page.locator(`#sampleToolbar [data-action="${action}"]`).evaluate(b => {
      const style = getComputedStyle(b);
      return { background: style.backgroundColor, ring: style.outlineStyle };
    });
  // Off is the sample's state, so pressed; On is not
  for (const [action, before, key] of [
    ['on', 'off', 'Tab'],
    ['off', 'on', 'Shift+Tab']
  ]) {
    await page.focus(`#sampleToolbar [data-action="${before}"]`);
    await page.mouse.move(0, 0);
    const atRest = await look(action);
    await page.keyboard.press(key);
    const withFocus = await look(action);
    await page.locator(`#sampleToolbar [data-action="${action}"]`).evaluate(b => b.blur());
    await page.hover(`#sampleToolbar [data-action="${action}"]`);
    assert.deepStrictEqual(withFocus, await look(action), action + ', focused as hovered');
    assert.notStrictEqual(withFocus.background, atRest.background, action + ' changes');
    assert.strictEqual(withFocus.ring, 'none', 'no ring');
  }
  await page.mouse.move(0, 0);
});

test('a list works from the keyboard: it opens on the one in use, Enter picks and leaves it open, Escape gives the focus back, Tab closes it', async () => {
  await select(true);
  // what has the focus, and whether the list is open
  const where = () =>
    run(page, () => [
      document.activeElement.getAttribute('data-choice') ||
        document.activeElement.getAttribute('data-action'),
      !document.querySelector('#sampleToolbar .contextualToolbarChoices').hidden
    ]);
  const press = async key => {
    await page.keyboard.press(key);
    return where();
  };
  await page.focus('#sampleToolbar [data-action="corners"]');
  assert.deepStrictEqual(await press('Enter'), ['corners:square', true], 'on the one in use');
  assert.deepStrictEqual(await press('ArrowDown'), ['corners:round', true]);
  assert.deepStrictEqual(await press('Enter'), ['corners:round', true], 'picked, left open');
  assert.strictEqual(await run(page, () => sampleComponent.corners), 'round');
  assert.deepStrictEqual(await press('Escape'), ['corners', false], 'Escape closes it');
  assert.deepStrictEqual(await press('Enter'), ['corners:round', true]);
  assert.strictEqual((await press('Tab'))[1], false, 'Tab closes it');
});

test('a button changes when hovered, pressed or not', async () => {
  await select(true);
  for (const [action, pressed] of [
    ['off', true],
    ['on', false]
  ]) {
    const button = page.locator(`#sampleToolbar [data-action="${action}"]`),
      background = () => button.evaluate(b => getComputedStyle(b).backgroundColor);
    await page.mouse.move(0, 0);
    const away = await background();
    await button.hover();
    assert.strictEqual(await button.evaluate(b => b.classList.contains('pressed')), pressed);
    assert.notStrictEqual(await background(), away, action);
  }
});

test('shown again where it was, it stays there when asked, while it covers none of its target; else it follows', async () => {
  await select(false);
  const places = await run(page, () => {
    const area = { left: 0, top: 0, right: 1200, bottom: 800 },
      content = {
        label: 'Sample',
        rows: [{ kind: 'button', action: 'one', label: 'One', icon: '' }]
      },
      placed = (target, stay) => {
        sampleToolbar.show(content, { target, area, keepOff: [], stay });
        const r = sampleToolbar.element.getBoundingClientRect();
        return [Math.round(r.left), Math.round(r.top)];
      },
      text = { left: 500, right: 600, top: 300, bottom: 340 },
      // the text made larger, and moved
      larger = { ...text, right: 680, bottom: 360 },
      first = placed(text, false);
    const result = { first, stayed: placed(larger, true), followed: placed(larger, false) };
    sampleToolbar.hide();
    return result;
  });
  assert.deepStrictEqual(places.stayed, places.first);
  assert.notDeepStrictEqual(places.followed, places.first);
});

test('Left, Right, Home and End go between its buttons, round the end', async () => {
  await select(true);
  await page.focus('#sampleToolbar [data-action="off"]');
  const order = [];
  for (const key of [
    'ArrowRight',
    'ArrowRight',
    'ArrowLeft',
    'End',
    'ArrowRight',
    'ArrowLeft',
    'Home'
  ]) {
    await page.keyboard.press(key);
    order.push(await focused());
  }
  assert.deepStrictEqual(order, ['on', 'schedule', 'on', 'properties', 'off', 'properties', 'off']);
});
