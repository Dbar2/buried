/**
 * The map's view (spec 08 requirement 17.1, design "mapView.ts"). Pure.
 *
 * Content units are metres from the wider photograph's top-left corner: x east, y south. A view is a scale (screen
 * px per metre) and a translation: screen = content x scale + t. All map maths is in EPSG:26917 metres; nothing here
 * is lon/lat.
 */
import type { Pt, TileCorners } from '../block/sheetTransform';

export type View = { scale: number; tx: number; ty: number };
export type Size = { width: number; height: number };
export type Box = { minX: number; minY: number; maxX: number; maxY: number };
export type Limits = { min: number; max: number };

/** The closest zoom: 0.25 m per screen pixel. */
export const MAX_SCALE = 4;

/** EPSG:26917 bounds [minE, minN, maxE, maxN] give the content frame: its top-left is (minE, maxN). */
export type Frame = { e0: number; n1: number; width: number; height: number };
export const frameOf = (bounds: readonly [number, number, number, number]): Frame => ({ e0: bounds[0], n1: bounds[3], width: bounds[2] - bounds[0], height: bounds[3] - bounds[1] });

export const worldToContent = (f: Frame, [e, n]: Pt): Pt => [e - f.e0, f.n1 - n];
export const contentToWorld = (f: Frame, [x, y]: Pt): Pt => [x + f.e0, f.n1 - y];

export const toScreen = (v: View, [x, y]: Pt): Pt => [x * v.scale + v.tx, y * v.scale + v.ty];
export const toMap = (v: View, [sx, sy]: Pt): Pt => [(sx - v.tx) / v.scale, (sy - v.ty) / v.scale];

/** From the whole wider photograph in the window to 0.25 m per pixel. */
export function limitsFor(viewport: Size, frame: Pick<Frame, 'width' | 'height'>): Limits {
  const whole = Math.min(viewport.width / frame.width, viewport.height / frame.height);
  const min = Number.isFinite(whole) && whole > 0 ? Math.min(whole, MAX_SCALE) : MAX_SCALE / 16;
  return { min, max: MAX_SCALE };
}

export const clampScale = (s: number, l: Limits): number => Math.min(l.max, Math.max(l.min, Number.isFinite(s) ? s : l.min));

/** Zoom by `factor` about a screen point: the map point under it stays under it. The scale stays in its limits. */
export function zoomAbout(v: View, point: Pt, factor: number, l: Limits): View {
  const scale = clampScale(v.scale * factor, l);
  const [mx, my] = toMap(v, point);
  return { scale, tx: point[0] - mx * scale, ty: point[1] - my * scale };
}

export const panBy = (v: View, dx: number, dy: number): View => ({ ...v, tx: v.tx + dx, ty: v.ty + dy });

/** The block's centre on screen is "on screen" within this many px (so a clamped view is a fixed point despite rounding). */
const ON_SCREEN_EPS = 1e-6;

/**
 * The pan is clamped so the block can always be brought back: the block's centre stays inside the viewport. A view
 * that already has it inside is returned as it is.
 */
export function clampView(v: View, viewport: Size, block: Box): View {
  const [cx, cy] = toScreen(v, [(block.minX + block.maxX) / 2, (block.minY + block.maxY) / 2]);
  const inside = (c: number, size: number) => c >= -ON_SCREEN_EPS && c <= size + ON_SCREEN_EPS;
  if (inside(cx, viewport.width) && inside(cy, viewport.height)) return v;
  const nx = Math.min(viewport.width, Math.max(0, cx));
  const ny = Math.min(viewport.height, Math.max(0, cy));
  return { ...v, tx: v.tx + (nx - cx), ty: v.ty + (ny - cy) };
}

/** The view that shows `box` whole and centred, with `padPx` to spare on each side. */
export function fitView(viewport: Size, box: Box, l: Limits, padPx = 24): View {
  const w = Math.max(1, box.maxX - box.minX);
  const h = Math.max(1, box.maxY - box.minY);
  const scale = clampScale(Math.min((viewport.width - 2 * padPx) / w, (viewport.height - 2 * padPx) / h), l);
  return { scale, tx: viewport.width / 2 - ((box.minX + box.maxX) / 2) * scale, ty: viewport.height / 2 - ((box.minY + box.maxY) / 2) * scale };
}

/**
 * At the opening view the plans' outline nearly fills its room, with this margin on each side (session 062; it was
 * 80 per cent in session 061). The view never rotates, so the outline's extent on screen is the bounding box of its
 * points (the slanted map areas themselves, not the tiles' rectangles).
 */
export const OPENING_MARGIN = 0.06;
export const OPENING_FILL = 1 - 2 * OPENING_MARGIN;

/**
 * The opening view (session 061): the block at `fill` of the room it has, centred in the part of the frame that the
 * count card does not cover (`reserveRight` px kept free on the right).
 */
export function openingView(viewport: Size, box: Box, l: Limits, reserveRight = 0, fill = OPENING_FILL): View {
  const w = Math.max(1, box.maxX - box.minX);
  const h = Math.max(1, box.maxY - box.minY);
  const room = { width: Math.max(1, viewport.width - Math.max(0, reserveRight)), height: Math.max(1, viewport.height) };
  const scale = clampScale(fill * Math.min(room.width / w, room.height / h), l);
  return { scale, tx: room.width / 2 - ((box.minX + box.maxX) / 2) * scale, ty: room.height / 2 - ((box.minY + box.maxY) / 2) * scale };
}

/** The box on screen under a view. */
export const boxOnScreen = (v: View, box: Box): Box => ({ minX: box.minX * v.scale + v.tx, minY: box.minY * v.scale + v.ty, maxX: box.maxX * v.scale + v.tx, maxY: box.maxY * v.scale + v.ty });

/** Whether the whole box is inside the viewport (within half a pixel), so "Back to the block" is not needed. */
export function boxInView(v: View, viewport: Size, box: Box): boolean {
  const s = boxOnScreen(v, box);
  const eps = 0.5;
  return s.minX >= -eps && s.minY >= -eps && s.maxX <= viewport.width + eps && s.maxY <= viewport.height + eps;
}

/** The frame's least height on a desktop, and the share of the window it takes at least on a phone (session 061). */
export const FRAME_MIN_PX = 520;
export const FRAME_PHONE_SHARE = 0.6;
export const FRAME_BOTTOM_GAP_PX = 24;

/** The frame runs from its top (in page px, scrolled to the top) to 24 px above the window's bottom edge, with a floor. */
export function frameHeight(windowHeight: number, top: number, phone: boolean): number {
  const room = windowHeight - top - FRAME_BOTTOM_GAP_PX;
  const floor = phone ? FRAME_PHONE_SHARE * windowHeight : FRAME_MIN_PX;
  return Math.round(Math.max(floor, room));
}

/** Two taps make a double tap when this close in time (ms) and place (px). */
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_PX = 30;
export const isDoubleTap = (a: { t: number; p: Pt } | null, b: { t: number; p: Pt }): boolean =>
  a !== null && b.t - a.t >= 0 && b.t - a.t <= DOUBLE_TAP_MS && Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) <= DOUBLE_TAP_PX;

/** A touch held this long without moving more than `HOLD_SLOP_PX` shows the lens instead of panning (session 061). */
export const HOLD_MS = 250;
export const HOLD_SLOP_PX = 6;

/** A lit lot is at least this easy to hit on screen (px); a smaller one gets an invisible round target of this size. */
export const MIN_HIT_PX = 44;
/** The radius, in content metres, of the invisible target a lot needs at this scale, or 0 when its own shape is big enough. */
export function hitRadius(box: Box, scale: number): number {
  const small = Math.min(box.maxX - box.minX, box.maxY - box.minY) * scale < MIN_HIT_PX;
  return small && scale > 0 ? MIN_HIT_PX / 2 / scale : 0;
}

/** The CSS or SVG transform that lays a tile (`w` by `h` pixels, corners in EPSG:26917) in place in content metres. */
export function tileMatrix(f: Frame, corners: TileCorners, w: number, h: number): [number, number, number, number, number, number] {
  const tl = worldToContent(f, corners.top_left);
  const tr = worldToContent(f, corners.top_right);
  const bl = worldToContent(f, corners.bottom_left);
  return [(tr[0] - tl[0]) / w, (tr[1] - tl[1]) / w, (bl[0] - tl[0]) / h, (bl[1] - tl[1]) / h, tl[0], tl[1]];
}

export const boxOfPoints = (pts: readonly Pt[]): Box => ({
  minX: Math.min(...pts.map((p) => p[0])),
  minY: Math.min(...pts.map((p) => p[1])),
  maxX: Math.max(...pts.map((p) => p[0])),
  maxY: Math.max(...pts.map((p) => p[1])),
});
