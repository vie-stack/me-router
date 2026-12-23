// OpenStreetMap's credit, always on the map, as its licence asks.
import { measureLine } from './measure';
import { FONT } from '../theme';
import { config } from '../store';
import { WIDTH } from '../env';

const SIZE = 9;

export function Attribution(props: { y: number }) {
  const w = measureLine(config.attribution, SIZE) + 12;
  return (
    <view x={Math.round((WIDTH - w) / 2)} y={props.y} w={w} h={14} radius={7} color="#ffffffcc">
      <text w={w} lineHeight={14} fontFamily={FONT} fontSize={SIZE} color="#1b2430" textAlign="center" maxLines={1}>
        {config.attribution}
      </text>
    </view>
  );
}

