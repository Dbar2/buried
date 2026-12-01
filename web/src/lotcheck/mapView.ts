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
