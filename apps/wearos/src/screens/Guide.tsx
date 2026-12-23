// Turn by turn: the map follows you along the route; on top, the next turn's arrow, how far it is
// and the road it leads onto; below, what is left and the time of arrival, and Stop. The wrist
// buzzes before each turn (the core's guidance says when). The crown zooms.
import { arrivalClock, formatDistance, formatDuration, fromScreen, instruction } from '@me-router/core';
import { Match, Show, Switch, createMemo } from 'solid-js';
import { HEIGHT, WIDTH, chordAt, shape } from '../env';
import { t } from '../i18n';
import { endTrip, navigation, position, trip, zoom } from '../store';
import { COLORS, FONT, SIZES } from '../theme';
import { Arrow } from '../ui/Arrow';
import { Attribution } from '../ui/Attribution';
import { Button } from '../ui/Button';
import { MapView } from '../ui/MapView';
import { DEFAULT_CENTER } from '../defaults';

const ARROW = 42;

function distanceText(metres: number): string {
  const d = formatDistance(metres);
  return t(`units.${d.unit}`, { value: d.value });
}

function timeText(seconds: number): string {
  const d = formatDuration(seconds);
  return d.hours ? t('units.hm', d) : t('units.min', d);
}

export function Guide() {
    const g = () => trip().guidance;
  const here = () => g()?.snapped || position() || trip().destination || DEFAULT_CENTER;
  // you stand below the middle (at 60% of the height), clear of the panel and the attribution
  const center = () => fromScreen({ center: here(), zoom: zoom(), width: WIDTH, height: HEIGHT }, { x: WIDTH / 2, y: HEIGHT * 0.4 });
  // the panel's rows, inside the screen's circle
  const rowY = shape.round ? Math.round(HEIGHT * 0.1) : 6;
  const textY = rowY + ARROW + 2;
  // two lines of the instruction
  const panelH = textY + 36 + 4;
  const textW = chordAt(textY + 18, 14);
  // Stop low in the screen, what is left just above it, and you between them and the panel
  const stopH = 32;
  const bottomY = Math.round(HEIGHT - (shape.round ? HEIGHT * 0.1 : 8) - stopH);
  const stopW = 88;

  const text = createMemo(() => {
    const s = g();
    if (!s) return '';
    const i = instruction(s.next);
    return t(i.key, i.values);
  });
  const message = createMemo(() => {
    const s = trip();
    if (s.phase === 'locating') return t('guide.waiting');
    if (s.phase === 'routing') return t('guide.routing');
    if (s.phase === 'error') return t(`errors.${s.error || 'network'}`);
    return '';
  });

  return (
    <view w={WIDTH} h={HEIGHT}>
      <MapView
        w={WIDTH}
        h={HEIGHT}
        center={center()}
        zoom={zoom()}
        route={trip().route?.points}
        position={g()?.snapped || position()}
        destination={trip().destination}
      />
      <Switch>
        <Match when={trip().phase === 'guiding' && g()}>
          <view w={WIDTH} h={panelH} color={COLORS.panel} />
          <Arrow
            x={Math.round(WIDTH / 2 - ARROW - 6)}
            y={rowY}
            size={ARROW}
            maneuver={g()!.next.maneuver}
            color={g()!.status === 'offRoute' ? COLORS.muted : COLORS.text}
          />
          <text
            x={Math.round(WIDTH / 2 + 2)}
            y={rowY}
            w={WIDTH / 2 - 10}
            lineHeight={ARROW}
            fontFamily={FONT}
            fontSize={SIZES.big}
            fontWeight="700"
            color={COLORS.text}
            maxLines={1}
          >
            {distanceText(g()!.distanceToNext)}
          </text>
          <text
            x={Math.round((WIDTH - textW) / 2)}
            y={textY}
            w={textW}
            lineHeight={18}
            fontFamily={FONT}
            fontSize={SIZES.text}
            color={COLORS.text}
            textAlign="center"
            maxLines={2}
          >
            {trip().rerouting || g()!.status === 'offRoute' ? t('guide.rerouting') : text()}
          </text>
          <view x={(WIDTH - 150) / 2} y={bottomY - 26} w={150} h={22} radius={12} color={COLORS.panel}>
            <text w={150} lineHeight={22} fontFamily={FONT} fontSize={SIZES.small} color={COLORS.text} textAlign="center" maxLines={1}>
              {`${distanceText(g()!.distanceRemaining)} · ${timeText(g()!.timeRemaining)} · ${arrivalClock(new Date(), g()!.timeRemaining)}`}
            </text>
          </view>
          <Button x={(WIDTH - stopW) / 2} y={bottomY} w={stopW} h={stopH} label={t('guide.stop')} variant="danger" autofocus onPress={endTrip} />
        </Match>
        <Match when={trip().phase === 'arrived'}>
          <view w={WIDTH} h={panelH} color={COLORS.panel} />
          <Arrow x={Math.round((WIDTH - ARROW) / 2)} y={rowY} size={ARROW} maneuver={{ kind: 'arrive', direction: 'straight', location: here() }} color={COLORS.accent} />
          <text x={(WIDTH - textW) / 2} y={textY} w={textW} lineHeight={20} fontFamily={FONT} fontSize={SIZES.title} fontWeight="600" color={COLORS.text} textAlign="center" maxLines={2}>
            {`${t('guide.arrived')}\n${trip().destination?.name || ''}`}
          </text>
          <Button x={(WIDTH - stopW) / 2} y={bottomY} w={stopW} h={stopH} label="OK" variant="primary" autofocus onPress={endTrip} />
        </Match>
        <Match when={message()}>
          <view w={WIDTH} h={HEIGHT} color="#0b0f14b3" />
          <text x={(WIDTH - textW) / 2} y={HEIGHT / 2 - 50} w={textW} lineHeight={20} fontFamily={FONT} fontSize={SIZES.text} color={COLORS.text} textAlign="center" maxLines={3}>
            {message()}
          </text>
          <view focusGroup={{ topology: 'column' }}>
            <Show when={trip().phase === 'error'}>
              <Button x={(WIDTH - 130) / 2} y={HEIGHT / 2 - 6} w={130} h={40} label={t('errors.retry')} variant="primary" autofocus onPress={() => void navigation.retry()} />
            </Show>
            <Button x={(WIDTH - stopW) / 2} y={bottomY} w={stopW} h={stopH} label={t('guide.stop')} variant="danger" autofocus={trip().phase !== 'error'} onPress={endTrip} />
          </view>
        </Match>
      </Switch>
      <Attribution y={panelH + 4} />
    </view>
  );
}
