// The map: OpenStreetMap's raster tiles as image nodes, the route's line on a canvas texture over
// them, the position and the destination as dots. North is up (the renderer draws no rotation).
import type { Node } from '@js-stack/renderer';
import { createDynamicTexture } from '@js-stack/renderer/dynamic-texture';
import { type Fix, type LatLng, TILE_SIZE, lineOnScreen, tilesFor, toScreen } from '@me-router/core';
import { For, Show, createEffect, createMemo, onSettled } from 'solid-js';
import { RATIO } from '../env';
import { addTarget } from '../pointer';
import { config } from '../store';
import { COLORS } from '../theme';

export interface MapViewProps {
  w: number;
  h: number;
  center: LatLng;
  zoom: number;
  route?: LatLng[];
  position?: Fix;
  destination?: LatLng;
  /** A drag on the map (the screen pans it). */
  onPan?: (dx: number, dy: number, end: boolean) => void;
}

const DOT = 18;
const PIN = 16;

export function MapView(props: MapViewProps) {
  const view = createMemo(() => ({ center: props.center, zoom: props.zoom, width: props.w, height: props.h }));
  const tiles = createMemo(() => tilesFor(view(), config.tileUrl, config.tileSubdomains));

  // the route's line: drawn again when the view or the route changes, at the screen's own pixels
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(props.w * RATIO);
  canvas.height = Math.round(props.h * RATIO);
  const texture = createDynamicTexture(canvas);
  createEffect(
    () => ({ v: view(), route: props.route }),
    ({ v, route }) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (route && route.length > 1) {
        const pts = lineOnScreen(v, route);
        ctx.setTransform(RATIO, 0, 0, RATIO, 0, 0);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const path = () => {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        };
        // a white casing, then the line, so it reads on any tile
        path();
        ctx.strokeStyle = COLORS.routeCasing;
        ctx.lineWidth = 10;
        ctx.stroke();
        path();
        ctx.strokeStyle = COLORS.route;
        ctx.lineWidth = 6;
        ctx.stroke();
      }
      texture.update();
    },
  );

  const at = (p: LatLng | undefined) => (p ? toScreen(view(), p) : { x: -100, y: -100 });

  let node!: Node;
  onSettled(() => addTarget({ node, onDrag: (dx, dy, end) => props.onPan?.(dx, dy, end) }));

  return (
    <view ref={node} w={props.w} h={props.h} clip color="#d9d4cb">
      <For each={tiles()} keyed={(t) => t.key}>
        {(tile) => <view x={tile().left} y={tile().top} w={TILE_SIZE} h={TILE_SIZE} src={tile().url} color="#d9d4cb" />}
      </For>
      <view w={props.w} h={props.h} texture={texture} />
      <Show when={props.destination}>
        <view
          x={at(props.destination).x - PIN / 2}
          y={at(props.destination).y - PIN / 2}
          w={PIN}
          h={PIN}
          radius={PIN / 2}
          color={COLORS.destination}
          border={{ width: 3, color: '#ffffff' }}
        />
      </Show>
      <Show when={props.position}>
        <view
          x={at(props.position).x - DOT / 2}
          y={at(props.position).y - DOT / 2}
          w={DOT}
          h={DOT}
          radius={DOT / 2}
          color={COLORS.position}
          border={{ width: 3, color: '#ffffff' }}
          shadow={{ color: '#00000066', blur: 6 }}
        />
      </Show>
    </view>
  );
}
