// A screen's list: buttons and small headings in a column that scrolls by a drag, and follows the
// focus when the crown or the keys move it. On a round screen it is narrower and starts lower,
// so its first and last rows are not cut by the edge.
import type { Node } from '@js-stack/renderer';
import { For, Show, createMemo, createSignal, onSettled, untrack } from 'solid-js';
import { HEIGHT, WIDTH, insets } from '../env';
import { addTarget } from '../pointer';
import { COLORS, FONT, SIZES } from '../theme';
import { Button, type Variant } from './Button';

export interface ListItem {
  key: string;
  /** A heading is text only; it takes no focus. */
  heading?: boolean;
  label: string;
  detail?: string;
  variant?: Variant;
  onPress?: () => void;
}

const GAP = 8;
const HEADING = 26;

export function List(props: { items: ListItem[]; title?: string }) {
  const inset = insets();
  const w = WIDTH - inset.list * 2;
  const top = inset.top;
  const bottom = inset.top;
  const titleH = () => (props.title ? 30 : 0);
  const [scroll, setScroll] = createSignal(0);
  const rows = createMemo(() => {
    let y = titleH();
    return props.items.map((item) => {
      const h = item.heading ? HEADING : item.detail ? 52 : SIZES.button;
      const row = { item, y, h };
      y += h + GAP;
      return row;
    });
  });
  const height = () => {
    const r = rows();
    const last = r[r.length - 1];
    return last ? last.y + last.h : titleH();
  };
  const maxScroll = () => Math.max(0, height() - (HEIGHT - top - bottom));
  const clamp = (v: number) => Math.max(0, Math.min(maxScroll(), v));
  // called by the focus engine, also while the renderer adds the rows: a one-off read. Scrolls
  // only as far as the row needs, with the next row's top in sight
  const reveal = (y: number, h: number) => {
    const view = HEIGHT - top - bottom;
    const s = scroll();
    if (y - GAP < s) setScroll(clamp(y - GAP - 12));
    else if (y + h + GAP > s + view) setScroll(clamp(y + h + GAP + 12 - view));
  };
  let area!: Node;
  onSettled(() =>
    addTarget({
      node: area,
      onDrag: (_dx, dy) => setScroll((s) => clamp(s - dy)),
    }),
  );
  return (
    <view ref={area} w={WIDTH} h={HEIGHT}>
      <view x={inset.list} y={top - scroll()} w={w} h={height()} focusGroup={{ topology: 'column', memory: true }}>
        <text
          w={w}
          lineHeight={26}
          fontFamily={FONT}
          fontSize={SIZES.title}
          fontWeight="600"
          color={COLORS.text}
          textAlign="center"
          maxLines={1}
          hidden={!props.title}
        >
          {props.title || ''}
        </text>
        <For each={rows()} keyed={(r) => r.item.key}>
          {(row, i) => (
            <Show
              when={!row().item.heading}
              fallback={
                <text
                  x={6}
                  y={row().y}
                  w={w - 12}
                  lineHeight={HEADING}
                  fontFamily={FONT}
                  fontSize={SIZES.small}
                  color={COLORS.muted}
                  maxLines={1}
                >
                  {row().item.label}
                </text>
              }
            >
              <Button
                y={row().y}
                w={w}
                h={row().h}
                label={row().item.label}
                detail={row().item.detail}
                variant={row().item.variant}
                align={row().item.detail ? 'left' : 'center'}
                autofocus={i() === rows().findIndex((r) => !r.item.heading)}
                focusOrder={i()}
                onPress={() => row().item.onPress?.()}
                onFocus={() => untrack(() => reveal(row().y, row().h))}
              />
            </Show>
          )}
        </For>
      </view>
    </view>
  );
}
