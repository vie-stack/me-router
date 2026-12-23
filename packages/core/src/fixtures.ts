// A small route for the tests, as an OSRM service answers it: north along one street for about
// 500 m, right onto another for about 300 m, then the arrival. Made with the encoder, so the test
// asks no server.
import { type LatLng, destinationPoint, encodePolyline } from './geo';

export const START: LatLng = { lat: 10.7725, lon: 106.698 };
export const CORNER = destinationPoint(START, 0, 500);
export const END = destinationPoint(CORNER, 90, 300);

const line = (a: LatLng, b: LatLng, n = 10): LatLng[] => {
  const out: LatLng[] = [];
  for (let i = 0; i <= n; i++) out.push({ lat: a.lat + ((b.lat - a.lat) * i) / n, lon: a.lon + ((b.lon - a.lon) * i) / n });
  return out;
};

const at = (p: LatLng): [number, number] => [p.lon, p.lat];

export const osrmAnswer = {
  code: 'Ok',
  routes: [
    {
      distance: 800,
      duration: 120,
      geometry: encodePolyline([START, CORNER, END], 6),
      legs: [
        {
          steps: [
            { name: 'Đồng Khởi', distance: 500, duration: 75, geometry: encodePolyline(line(START, CORNER), 6), maneuver: { type: 'depart', location: at(START) } },
            { name: 'Lê Lợi', distance: 300, duration: 45, geometry: encodePolyline(line(CORNER, END, 6), 6), maneuver: { type: 'turn', modifier: 'right', location: at(CORNER) } },
            { name: 'Lê Lợi', distance: 0, duration: 0, geometry: encodePolyline([END, END], 6), maneuver: { type: 'arrive', location: at(END) } },
          ],
        },
      ],
    },
  ],
};
