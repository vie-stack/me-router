// The map around you: the crown zooms, a drag pans (then "My location" comes back to you), and
// "Where to?" opens the destinations.
import { panBy } from '@me-router/core';
import { Show } from 'solid-js';
import { HEIGHT, WIDTH, insets } from '../env';
import { t } from '../i18n';
import { center, follow, go, locationOff, position, setCenter, setFollow, zoom } from '../store';
import { COLORS, FONT, SIZES } from '../theme';
import { Attribution } from '../ui/Attribution';
import { Button } from '../ui/Button';
import { MapView } from '../ui/MapView';
import { DEFAULT_CENTER } from '../defaults';

export function Home() {
  const inset = insets();
  const mapCenter = () => (follow() ? position() || center() || DEFAULT_CENTER : center() || position() || DEFAULT_CENTER);
  const whereW = Math.min(150, WIDTH - inset.square * 2);
  const status = () => (locationOff() ? t('map.noLocation') : position() ? '' : t('map.locating'));
  return (
    <view w={WIDTH} h={HEIGHT}>
      <MapView
        w={WIDTH}
        h={HEIGHT}
        center={mapCenter()}
        zoom={zoom()}
        position={position()}
        onPan={(dx, dy) => {
          setCenter(panBy({ center: mapCenter(), zoom: zoom(), width: WIDTH, height: HEIGHT }, dx, dy));
          setFollow(false);
        }}
      />
      <Show when={status()}>
        <view x={(WIDTH - 170) / 2} y={inset.top} w={170} h={26} radius={13} color={COLORS.panel}>
          <text w={170} lineHeight={26} fontFamily={FONT} fontSize={SIZES.small} color={COLORS.text} textAlign="center" maxLines={1}>
            {status()}
          </text>
        </view>
      </Show>
      <view focusGroup={{ topology: 'column' }}>
        <Show when={!follow()}>
          <Button
            x={(WIDTH - 130) / 2}
            y={inset.top + (status() ? 32 : 0)}
            w={130}
            h={34}
            label={t('map.myLocation')}
            onPress={() => {
              setFollow(true);
              setCenter(undefined);
            }}
          />
        </Show>
        <Button
          x={(WIDTH - whereW) / 2}
          y={HEIGHT - inset.top - 14 - 8 - SIZES.button}
          w={whereW}
          label={t('map.whereTo')}
          variant="primary"
          autofocus
          onPress={() => go('menu')}
        />
      </view>
      <Attribution y={HEIGHT - inset.top - 14} />
    </view>
  );
}
