// The next maneuver's arrow, drawn from the core's shapes on a small canvas texture.
import { createDynamicTexture } from '@js-stack/renderer/dynamic-texture';
import { type Maneuver, arrowShape, drawArrow } from '@me-router/core';
import { createEffect } from 'solid-js';
import { RATIO } from '../env';

export function Arrow(props: { x?: number; y?: number; size: number; maneuver: Maneuver; color: string }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.round(props.size * RATIO);
  const texture = createDynamicTexture(canvas);
  createEffect(
    () => ({ m: props.maneuver, color: props.color }),
    ({ m, color }) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawArrow(ctx as never, arrowShape(m), 0, 0, canvas.width, color);
      texture.update();
    },
  );
  return <view x={props.x ?? 0} y={props.y ?? 0} w={props.size} h={props.size} texture={texture} />;
}
