// A button: a pill that a tap, Enter or the crown's press activates. The mouse over it changes its
// background; focus from keys or the crown draws a ring outside it; nothing scales.
import type { Node } from '@js-stack/renderer';
import { createSignal, onSettled } from 'solid-js';
import { addTarget, focusVisible } from '../pointer';
import { COLORS, FONT, SIZES } from '../theme';

export type Variant = 'primary' | 'plain' | 'danger';

const FILL: Record<Variant, { color: string; hover: string; text: string }> = {
  primary: { color: COLORS.accent, hover: COLORS.accentHover, text: COLORS.accentText },
  plain: { color: COLORS.surface, hover: COLORS.surfaceHover, text: COLORS.text },
  danger: { color: COLORS.danger, hover: COLORS.dangerHover, text: COLORS.text },
};

export interface ButtonProps {
  x?: number;
  y?: number;
  w: number;
  h?: number;
  label: string;
  /** A second, smaller line under the label. */
  detail?: string;
  variant?: Variant;
  align?: 'center' | 'left';
  autofocus?: boolean;
  focusOrder?: number;
  onPress: () => void;
  onFocus?: () => void;
}

export function Button(props: ButtonProps) {
  const [focused, setFocused] = createSignal(false);
  const [hover, setHover] = createSignal(false);
  const [pressed, setPressed] = createSignal(false);
  const h = () => props.h ?? SIZES.button;
  const fill = () => FILL[props.variant || 'plain'];
  const radius = () => Math.min(SIZES.radius, h() / 2);
  const pad = 14;
  const out = SIZES.ring + SIZES.ringGap;
  let node!: Node;
  onSettled(() =>
    addTarget({
      node,
      onTap: () => props.onPress(),
      onHover: setHover,
      onPress: setPressed,
    }),
  );
  return (
    <view
      ref={node}
      x={props.x ?? 0}
      y={props.y ?? 0}
      w={props.w}
      h={h()}
      focusable
      autofocus={props.autofocus}
      focusOrder={props.focusOrder}
      onFocusChange={(on) => {
        setFocused(on);
        if (on) props.onFocus?.();
      }}
      onAction={(action) => {
        if (action !== 'enter') return false;
        props.onPress();
        return true;
      }}
    >
      {/* the focus ring, outside the button with a gap */}
      <view
        x={-out}
        y={-out}
        w={props.w + out * 2}
        h={h() + out * 2}
        radius={radius() + out}
        border={{ width: SIZES.ring, color: COLORS.ring }}
        hidden={!(focused() && focusVisible())}
      />
      <view w={props.w} h={h()} radius={radius()} color={pressed() ? COLORS.pressed : hover() ? fill().hover : fill().color} />
      <text
        x={pad}
        y={props.detail ? 6 : 0}
        w={props.w - pad * 2}
        lineHeight={props.detail ? 20 : h()}
        fontFamily={FONT}
        fontSize={SIZES.text}
        fontWeight={props.variant === 'primary' ? '600' : '400'}
        color={fill().text}
        textAlign={props.align === 'left' ? 'left' : 'center'}
        maxLines={1}
      >
        {props.label}
      </text>
      <text
        x={pad}
        y={26}
        w={props.w - pad * 2}
        lineHeight={16}
        fontFamily={FONT}
        fontSize={SIZES.small}
        color={COLORS.muted}
        textAlign={props.align === 'left' ? 'left' : 'center'}
        maxLines={1}
        hidden={!props.detail}
      >
        {props.detail || ''}
      </text>
    </view>
  );
}
