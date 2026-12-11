import type { BlueprintExhibit } from './curated-exhibits';

export type ExhibitImageKey = BlueprintExhibit['imageKey'];

export interface LayerMotionOffset {
  dx: number;
  dy: number;
  scale: number;
  rotateDeg?: number;
  opacity: number;
}

export interface ExplodedPartSpec {
  id: string;
  layerIndex: number;
  coversLayers?: number[];
  calloutCode?: string;
  calloutSide?: 'left' | 'right';
  url: string;
  bbox: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
  zIndex: number;
  assembled: LayerMotionOffset;
  exploded: LayerMotionOffset;
  emergeWindow?: [number, number];
}

export interface ExplodedExhibitConfig {
  axisXRatio: number;
  eggBeaconPos: {
    x: number;
    y: number;
  };
  parts: ExplodedPartSpec[];
}

export const EXPLODED_EXHIBITS: Record<ExhibitImageKey, ExplodedExhibitConfig> = {
  keyboard: {
    axisXRatio: 0.46,
    eggBeaconPos: { x: 450, y: 295 },
    parts: [
      {
        id: 'kb-p1',
        layerIndex: 0,
        calloutCode: 'L1',
        calloutSide: 'left',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/108c86165307.png',
        bbox: { x: 191, y: 58, w: 420, h: 265 },
        zIndex: 5,
        assembled: { dx: 0, dy: 164, scale: 1.0, opacity: 1.0 },
        exploded: { dx: 0, dy: -10, scale: 1.0, opacity: 1.0 },
      },
      {
        id: 'kb-p2',
        layerIndex: 1,
        calloutCode: 'L2',
        calloutSide: 'right',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/e1ded27f9f78.png',
        bbox: { x: 221, y: 177, w: 384, h: 181 },
        zIndex: 4,
        assembled: { dx: 0, dy: 110, scale: 0.96, opacity: 0.0 },
        exploded: { dx: 0, dy: 0, scale: 1.0, opacity: 1.0 },
        emergeWindow: [0.1, 0.36],
      },
      {
        id: 'kb-p3',
        layerIndex: 2,
        calloutCode: 'L3',
        calloutSide: 'left',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/2436ea142eec.png',
        bbox: { x: 196, y: 223, w: 408, h: 191 },
        zIndex: 3,
        assembled: { dx: 0, dy: 66, scale: 0.95, opacity: 0.0 },
        exploded: { dx: 0, dy: 4, scale: 1.0, opacity: 1.0 },
        emergeWindow: [0.14, 0.42],
      },
      {
        id: 'kb-p4',
        layerIndex: 3,
        calloutCode: 'L4',
        calloutSide: 'right',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/33ae188b3ab1.png',
        bbox: { x: 195, y: 279, w: 413, h: 226 },
        zIndex: 2,
        assembled: { dx: 0, dy: 0, scale: 1.0, opacity: 1.0 },
        exploded: { dx: 0, dy: 8, scale: 1.0, opacity: 1.0 },
      },
      {
        id: 'kb-p5',
        layerIndex: 4,
        calloutCode: 'L5',
        calloutSide: 'left',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/a0a996267717.png',
        bbox: { x: 197, y: 360, w: 414, h: 195 },
        zIndex: 1,
        assembled: { dx: 0, dy: -92, scale: 0.96, opacity: 1.0 },
        exploded: { dx: 0, dy: 14, scale: 1.0, opacity: 1.0 },
      },
    ],
  },
  walkman: {
    axisXRatio: 0.48,
    eggBeaconPos: { x: 645, y: 155 },
    parts: [
      {
        id: 'wm-p1',
        layerIndex: 0,
        calloutCode: 'L1',
        calloutSide: 'left',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/7b68dfc304b7.png',
        bbox: { x: 216, y: 57, w: 364, h: 247 },
        zIndex: 4,
        assembled: { dx: 4, dy: 190, scale: 0.99, opacity: 1.0 },
        exploded: { dx: 0, dy: -8, scale: 1.0, opacity: 1.0 },
      },
      {
        id: 'wm-p2',
        layerIndex: 1,
        calloutCode: 'L2',
        calloutSide: 'right',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/3172a7181dbc.png',
        bbox: { x: 219, y: 198, w: 357, h: 178 },
        zIndex: 3,
        assembled: { dx: 0, dy: 115, scale: 0.94, opacity: 0.0 },
        exploded: { dx: 0, dy: 0, scale: 1.0, opacity: 1.0 },
        emergeWindow: [0.1, 0.36],
      },
      {
        id: 'wm-p3',
        layerIndex: 2,
        calloutCode: 'L3',
        calloutSide: 'left',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/e87f75225316.png',
        bbox: { x: 212, y: 242, w: 375, h: 219 },
        zIndex: 2,
        assembled: { dx: 0, dy: 55, scale: 0.95, opacity: 0.0 },
        exploded: { dx: 0, dy: 4, scale: 1.0, opacity: 1.0 },
        emergeWindow: [0.15, 0.42],
      },
      {
        id: 'wm-p4',
        layerIndex: 3,
        coversLayers: [3, 4],
        calloutCode: 'L4',
        calloutSide: 'right',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/b39a0666e340.png',
        bbox: { x: 212, y: 320, w: 375, h: 221 },
        zIndex: 1,
        assembled: { dx: 0, dy: -24, scale: 1.0, opacity: 1.0 },
        exploded: { dx: 0, dy: 10, scale: 1.0, opacity: 1.0 },
      },
    ],
  },
  helmet: {
    axisXRatio: 0.5,
    eggBeaconPos: { x: 520, y: 250 },
    parts: [
      {
        id: 'hm-p1',
        layerIndex: 0,
        calloutCode: 'L1',
        calloutSide: 'right',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/9ff6f0449feb.png',
        bbox: { x: 291, y: 44, w: 220, h: 133 },
        zIndex: 4,
        assembled: { dx: -18, dy: 168, scale: 0.88, opacity: 0.96 },
        exploded: { dx: -8, dy: -12, scale: 1.0, opacity: 1.0 },
      },
      {
        id: 'hm-p2',
        layerIndex: 1,
        calloutCode: 'L2',
        calloutSide: 'left',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/f8c5d8a704bc.png',
        bbox: { x: 292, y: 172, w: 211, h: 156 },
        zIndex: 3,
        assembled: { dx: 0, dy: 58, scale: 1.02, opacity: 1.0 },
        exploded: { dx: 0, dy: -4, scale: 1.0, opacity: 1.0 },
      },
      {
        id: 'hm-p3',
        layerIndex: 2,
        calloutCode: 'L3',
        calloutSide: 'right',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/9dac39752868.png',
        bbox: { x: 301, y: 328, w: 192, h: 93 },
        zIndex: 2,
        assembled: { dx: -10, dy: -36, scale: 0.95, opacity: 0.98 },
        exploded: { dx: 0, dy: 4, scale: 1.0, opacity: 1.0 },
      },
      {
        id: 'hm-p4',
        layerIndex: 3,
        coversLayers: [3, 4],
        calloutCode: 'L4',
        calloutSide: 'left',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/d1acfe58b2a9.png',
        bbox: { x: 291, y: 416, w: 213, h: 137 },
        zIndex: 1,
        assembled: { dx: -4, dy: -132, scale: 1.05, opacity: 1.0 },
        exploded: { dx: 0, dy: 14, scale: 1.0, opacity: 1.0 },
      },
    ],
  },
  coffee: {
    axisXRatio: 0.5,
    eggBeaconPos: { x: 548, y: 492 },
    parts: [
      {
        id: 'cf-p1',
        layerIndex: 0,
        calloutCode: 'L1',
        calloutSide: 'right',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/dba8074066a1.png',
        bbox: { x: 300, y: 38, w: 202, h: 145 },
        zIndex: 6,
        assembled: { dx: 0, dy: 168, scale: 0.95, opacity: 1.0 },
        exploded: { dx: 0, dy: -12, scale: 1.0, opacity: 1.0 },
      },
      {
        id: 'cf-p2c',
        layerIndex: 1,
        calloutCode: 'L2',
        calloutSide: 'left',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/b2d91c72ee52.png',
        bbox: { x: 323, y: 159, w: 154, h: 89 },
        zIndex: 5,
        assembled: { dx: 0, dy: 66, scale: 0.44, opacity: 0.0 },
        exploded: { dx: 0, dy: -6, scale: 1.0, opacity: 1.0 },
        emergeWindow: [0.12, 0.44],
      },
      {
        id: 'cf-p2l',
        layerIndex: 1,
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/2cc03ed234ae.png',
        bbox: { x: 251, y: 193, w: 72, h: 235 },
        zIndex: 4,
        assembled: { dx: 108, dy: 10, scale: 0.35, rotateDeg: -28, opacity: 0.0 },
        exploded: { dx: -18, dy: -6, scale: 1.0, rotateDeg: 0, opacity: 1.0 },
        emergeWindow: [0.18, 0.54],
      },
      {
        id: 'cf-p2r',
        layerIndex: 1,
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/62a15e131b47.png',
        bbox: { x: 484, y: 232, w: 91, h: 183 },
        zIndex: 4,
        assembled: { dx: -110, dy: 0, scale: 0.35, rotateDeg: 28, opacity: 0.0 },
        exploded: { dx: 18, dy: -4, scale: 1.0, rotateDeg: 0, opacity: 1.0 },
        emergeWindow: [0.18, 0.54],
      },
      {
        id: 'cf-p3',
        layerIndex: 2,
        calloutCode: 'L3',
        calloutSide: 'right',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/7d8434328431.png',
        bbox: { x: 306, y: 234, w: 193, h: 191 },
        zIndex: 3,
        assembled: { dx: 0, dy: 16, scale: 1.0, opacity: 1.0 },
        exploded: { dx: 0, dy: 0, scale: 1.0, opacity: 1.0 },
      },
      {
        id: 'cf-p4',
        layerIndex: 3,
        coversLayers: [3, 4],
        calloutCode: 'L4',
        calloutSide: 'left',
        url: 'https://lf-aihub.douyinpic.com/obj/developer/card_7716815992799349504_ext/f12409e3eef1.png',
        bbox: { x: 312, y: 418, w: 171, h: 145 },
        zIndex: 2,
        assembled: { dx: 0, dy: -92, scale: 0.96, opacity: 1.0 },
        exploded: { dx: 0, dy: 12, scale: 1.0, opacity: 1.0 },
      },
    ],
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface ComputedPartStyle {
  left: string;
  top: string;
  width: string;
  height: string;
  zIndex: number;
  opacity: number;
  transform: string;
  pinLeftPx: number;
  pinTopPx: number;
}

export function computePartStyle(
  part: ExplodedPartSpec,
  depth: number,
  stageScale: number,
  activeLayerIdx: number,
  isManualInspect: boolean,
): ComputedPartStyle {
  const p = clamp(depth / 100, 0, 1);
  const dx = lerp(part.assembled.dx, part.exploded.dx, p) * stageScale;
  const dy = lerp(part.assembled.dy, part.exploded.dy, p) * stageScale;
  const baseScale = lerp(part.assembled.scale, part.exploded.scale, p);
  const matchesActive = part.coversLayers
    ? part.coversLayers.includes(activeLayerIdx)
    : activeLayerIdx === part.layerIndex;
  const isFocused = isManualInspect && matchesActive;
  const finalScale = isFocused ? baseScale * 1.055 : baseScale;
  const rot = lerp(part.assembled.rotateDeg ?? 0, part.exploded.rotateDeg ?? 0, p);

  let baseOpacity: number;
  if (part.emergeWindow) {
    const [lo, hi] = part.emergeWindow;
    const ep = clamp((p - lo) / Math.max(0.01, hi - lo), 0, 1);
    baseOpacity = lerp(part.assembled.opacity, part.exploded.opacity, ep);
  } else {
    baseOpacity = lerp(part.assembled.opacity, part.exploded.opacity, p);
  }

  const finalOpacity =
    isManualInspect && !matchesActive
      ? baseOpacity * 0.38
      : baseOpacity;
  const finalZIndex = isFocused ? part.zIndex + 3 : part.zIndex;

  const leftPx = part.bbox.x * stageScale;
  const topPx = part.bbox.y * stageScale;
  const widthPx = part.bbox.w * stageScale;
  const heightPx = part.bbox.h * stageScale;

  const rotSeg = Math.abs(rot) > 0.2 ? ` rotate(${rot.toFixed(1)}deg)` : '';
  const transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${finalScale.toFixed(3)})${rotSeg}`;

  const pinLeftPx =
    part.calloutSide === 'left'
      ? Math.max(4, leftPx + dx - 30)
      : Math.min(800 * stageScale - 30, leftPx + widthPx + dx + 4);
  const pinTopPx = clamp(topPx + heightPx * 0.45 + dy - 10, 6, 600 * stageScale - 24);

  return {
    left: `${leftPx.toFixed(1)}px`,
    top: `${topPx.toFixed(1)}px`,
    width: `${widthPx.toFixed(1)}px`,
    height: `${heightPx.toFixed(1)}px`,
    zIndex: finalZIndex,
    opacity: Number(finalOpacity.toFixed(3)),
    transform,
    pinLeftPx,
    pinTopPx,
  };
}
