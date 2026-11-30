type Control = 'left' | 'right' | 'up' | 'down' | 'a' | 'b' | 'start' | 'select';
type Held = Record<Control, boolean>;
type Dir = 'left' | 'right' | 'up' | 'down' | null;

export type InputFrame = {
  held: Held;
  edges: Pick<Held, 'a' | 'b' | 'start' | 'select'>;
};

const blank = (): Held => ({
  left: false,
  right: false,
  up: false,
  down: false,
  a: false,
  b: false,
  start: false,
  select: false,
});

const pad = blank();
const keys = blank();
const gp = blank();
let previous = blank();

const KEY_MAP: Record<string, Control> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyZ: 'a',
  Space: 'a',
  KeyX: 'b',
  Enter: 'start',
  NumpadEnter: 'start',
  ShiftLeft: 'select',
  ShiftRight: 'select',
};

function noteHardware() {
  document.body.classList.add('hardware');
}

function noteTouch() {
  document.body.classList.remove('hardware');
}

function read(): Held {
  return {
    left: pad.left || keys.left || gp.left,
    right: pad.right || keys.right || gp.right,
    up: pad.up || keys.up || gp.up,
    down: pad.down || keys.down || gp.down,
    a: pad.a || keys.a || gp.a,
    b: pad.b || keys.b || gp.b,
    start: pad.start || keys.start || gp.start,
    select: pad.select || keys.select || gp.select,
  };
}

function pollGamepad() {
  gp.left = gp.right = gp.up = gp.down = false;
  gp.a = gp.b = gp.start = gp.select = false;
  const list = navigator.getGamepads?.();
  if (!list) return;
  for (const gamepad of list) {
    if (!gamepad?.connected) continue;
    const ax = gamepad.axes[0] ?? 0;
    const ay = gamepad.axes[1] ?? 0;
    const dead = 0.35;
    const pressed = (index: number) => {
      const button = gamepad.buttons[index];
      return !!button && (button.pressed || button.value > 0.4);
    };
    gp.left = ax < -dead || pressed(14);
    gp.right = ax > dead || pressed(15);
    gp.up = ay < -dead || pressed(12);
    gp.down = ay > dead || pressed(13);
    gp.a = pressed(0);
    gp.b = pressed(1);
    gp.select = pressed(8);
    gp.start = pressed(9);
    if (gp.left || gp.right || gp.up || gp.down || gp.a || gp.b || gp.start || gp.select) noteHardware();
    break;
  }
}

export function takeEdges(): InputFrame {
  pollGamepad();
  const held = read();
  const edges = {
    a: held.a && !previous.a,
    b: held.b && !previous.b,
    start: held.start && !previous.start,
    select: held.select && !previous.select,
  };
  previous = { ...held };
  return { held, edges };
}

function must<T extends HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
}

function directionAt(el: HTMLElement, x: number, y: number): Dir {
  const rect = el.getBoundingClientRect();
  const dx = x - (rect.left + rect.width / 2);
  const dy = y - (rect.top + rect.height / 2);
  if (Math.hypot(dx, dy) < rect.width * 0.14) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

export function installControls() {
  const block = (event: Event) => event.preventDefault();
  document.addEventListener('touchmove', block, { passive: false });
  document.addEventListener('gesturestart', block);
  document.addEventListener('contextmenu', block);
  document.addEventListener('selectstart', block);

  const dpad = must<HTMLElement>('dpad');
  let dpadPointer: number | null = null;

  const paintDir = (dir: Dir) => {
    pad.left = dir === 'left';
    pad.right = dir === 'right';
    pad.up = dir === 'up';
    pad.down = dir === 'down';
    dpad.classList.remove('left', 'right', 'up', 'down');
    if (dir) dpad.classList.add(dir);
  };

  const onDpad = (event: PointerEvent) => {
    if (dpadPointer !== event.pointerId) return;
    paintDir(directionAt(dpad, event.clientX, event.clientY));
  };

  dpad.addEventListener('pointerdown', (event) => {
    if (dpadPointer !== null && dpadPointer !== event.pointerId) return;
    event.preventDefault();
    dpadPointer = event.pointerId;
    try {
      dpad.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic events and a few mobile browsers reject capture; moves still retarget while the finger stays on the pad.
    }
    noteTouch();
    paintDir(directionAt(dpad, event.clientX, event.clientY));
  });
  dpad.addEventListener('pointermove', onDpad);
  window.addEventListener('pointermove', onDpad);

  const endDpad = (event: PointerEvent) => {
    if (event.pointerId !== dpadPointer) return;
    dpadPointer = null;
    paintDir(null);
  };
  window.addEventListener('pointerup', endDpad);
  window.addEventListener('pointercancel', endDpad);

  const bindHold = (id: string, control: 'a' | 'b' | 'start' | 'select') => {
    const el = must<HTMLElement>(id);
    let pointer: number | null = null;
    const release = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      pad[control] = false;
      el.classList.remove('pressed');
    };
    el.addEventListener('pointerdown', (event) => {
      if (pointer !== null) return;
      event.preventDefault();
      pointer = event.pointerId;
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // See d-pad capture note.
      }
      pad[control] = true;
      el.classList.add('pressed');
      noteTouch();
    });
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  };

  bindHold('btn-a', 'a');
  bindHold('btn-b', 'b');
  bindHold('btn-start', 'start');
  bindHold('btn-select', 'select');

  window.addEventListener('keydown', (event) => {
    const control = KEY_MAP[event.code];
    if (!control) return;
    event.preventDefault();
    keys[control] = true;
    noteHardware();
  });
  window.addEventListener('keyup', (event) => {
    const control = KEY_MAP[event.code];
    if (!control) return;
    keys[control] = false;
  });

  window.addEventListener('blur', () => {
    Object.assign(keys, blank());
    Object.assign(pad, blank());
    dpadPointer = null;
    dpad.classList.remove('left', 'right', 'up', 'down');
    for (const id of ['btn-a', 'btn-b', 'btn-start', 'btn-select']) {
      document.getElementById(id)?.classList.remove('pressed');
    }
  });

  window.addEventListener('gamepadconnected', noteHardware);
}
