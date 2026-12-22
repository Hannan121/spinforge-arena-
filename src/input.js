// Keyboard, mouse and controller feed one set of actions. Gameplay reads actions only.
const KEYMAP = {
  confirm: ['Space', 'Enter'],
  back: ['Backspace'],
  pause: ['Escape', 'KeyP'],
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  rotL: ['KeyQ'], rotR: ['KeyE'],
  mode: ['KeyM'], setup: ['KeyC'], fast: ['KeyF'], tipSet: ['KeyT'], height: ['KeyH'], axis: ['KeyX'],
};
const PADMAP = { confirm: [0], back: [1], pause: [9], up: [12], down: [13], left: [14], right: [15], rotL: [4], rotR: [5], mode: [3], setup: [2], fast: [7], tipSet: [6], axis: [2] };
// typing in a text box (a build's name) is not a game action
const typing = (e) => e.target instanceof HTMLElement && ((e.target.tagName === 'INPUT' && e.target.type !== 'range') || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable);

export function createInput(canvas, onFirstInput) {
  const keys = new Set();
  let prev = {}, cur = {};
  const mouse = { x: 0, y: 0, nx: 0, ny: 0, clicked: false, moved: false };
  const state = { device: 'keyboard', stick: { x: 0, y: 0 }, stickR: { x: 0, y: 0 } };
  let stickEdge = { up: false, down: false, left: false, right: false };
  let lastPadButtons = [];

  addEventListener('keydown', (e) => {
    if (typing(e)) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].includes(e.code)) e.preventDefault();
    keys.add(e.code); state.device = 'keyboard'; onFirstInput();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.nx = (e.clientX / innerWidth) * 2 - 1; mouse.ny = -(e.clientY / innerHeight) * 2 + 1;
    mouse.moved = true; state.device = e.pointerType === 'touch' ? 'touch' : 'keyboard';
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.nx = (e.clientX / innerWidth) * 2 - 1; mouse.ny = -(e.clientY / innerHeight) * 2 + 1;
    mouse.clicked = true; state.device = e.pointerType === 'touch' ? 'touch' : 'keyboard'; onFirstInput();
  });
  // iOS only lets sound start inside a real tap, so listen for every kind
  for (const ev of ['pointerdown', 'touchend', 'click']) addEventListener(ev, (e) => {
    if (e.pointerType === 'touch' || ev === 'touchend') state.device = 'touch';
    onFirstInput();
  }, { passive: true });

  function deadzone(x, y) {
    const m = Math.hypot(x, y);
    if (m < 0.15) return { x: 0, y: 0 };
    const k = Math.min(1, (m - 0.15) / 0.85) / m;
    return { x: x * k, y: y * k };
  }

  return {
    state, mouse,
    // call once per frame before reading
    poll() {
      prev = cur; cur = {};
      for (const [a, codes] of Object.entries(KEYMAP)) cur[a] = codes.some((c) => keys.has(c));
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let pad = null;
      for (const p of pads) if (p && p.mapping === 'standard') { pad = p; break; }
      state.stick = { x: 0, y: 0 }; state.stickR = { x: 0, y: 0 };
      if (pad) {
        const pressedNow = pad.buttons.map((b) => b.pressed);
        if (pressedNow.some((b, i) => b && !lastPadButtons[i] && i !== 16)) { state.device = 'pad'; onFirstInput(); }
        lastPadButtons = pressedNow;
        for (const [a, idx] of Object.entries(PADMAP)) if (idx.some((i) => pad.buttons[i]?.pressed)) cur[a] = true;
        state.stick = deadzone(pad.axes[0] || 0, pad.axes[1] || 0);
        state.stickR = deadzone(pad.axes[2] || 0, pad.axes[3] || 0);
        if (Math.hypot(pad.axes[0] || 0, pad.axes[1] || 0) > 0.5) state.device = 'pad';
        // stick as d-pad for menus, with an edge so it steps once per push
        const sx = state.stick.x, sy = state.stick.y;
        const want = { up: sy < -0.6, down: sy > 0.6, left: sx < -0.6, right: sx > 0.6 };
        for (const d of Object.keys(want)) { if (want[d]) cur[d + 'Stick'] = true; }
        stickEdge = want;
      }
      state.pad = pad;
    },
    held: (a) => !!cur[a],
    pressed: (a) => (!!cur[a] && !prev[a]) || (!!cur[a + 'Stick'] && !prev[a + 'Stick']),
    // swallow presses still held from before (e.g. the button that closed a menu)
    flush() { prev = { ...cur }; mouse.clicked = false; },
    takeClick() { const c = mouse.clicked; mouse.clicked = false; return c; },
    rumble(strong = 0.6, weak = 0.3, ms = 120) {
      state.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch?.(() => {});
    },
  };
}
