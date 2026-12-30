// Where everything sits in the 600 x 628 drawing.
export const SERVERS = ["api-1", "api-2", "api-3"];
export const LB = { x: 20, y: 86, width: 560, height: 118 };
export const SLOT = { y: 46, width: 172, height: 60 };
export const SERVER = { y: 246, height: 150 };
export const STORE_Y = 436;

const LEFT = 20;
const GAP = 10;
const EVEN = 180;
const NARROW = 120;
const WIDE = 300;

export const slotX = (i: number) => 14 + i * 180;
export const slotCenter = (i: number) => LB.x + slotX(i) + SLOT.width / 2;

// The server handling the request opens up, and the others make room.
export function serverBoxes(open?: string) {
  let x = LEFT;
  return SERVERS.map((name) => {
    const width = open ? (name === open ? WIDE : NARROW) : EVEN;
    const box = { name, x, width, center: x + width / 2 };
    x += width + GAP;
    return box;
  });
}
