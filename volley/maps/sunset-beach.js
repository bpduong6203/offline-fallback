import { createBeach } from '../beach.js';

// Metres from the net, in the camera-facing half of the scenery.
// The same layout is mirrored for both teams.
export const sunsetBeach = {
  name: 'Bãi biển hoàng hôn',
  createLandscape: createBeach,
  sky: ['#7656ad', '#d779ba', '#ff9978', '#ffda88'],
  sea: ['#627aca', '#39bbcc', '#96ead7'],
  sand: ['#ffe2a3', '#f5bf82', '#e79767'],
  line: '#164773',
  ball: ['#ffffbf', '#ffee29', '#ff9417'],
  shore: 18,
  sun: 0.665,
  // Shared sprite, horizontal position, depth, height, mirror.
  props: [
    ['palm', -14, 16, 6.6], ['palm', -11.6, 15, 5.5, true],
    ['palm', 12.3, 16, 6.9, true], ['palm', 15.8, 15, 5.8],
    ['palm', -18.5, 14, 7.6], ['palm', 20, 14, 7.4, true],
    ['palm', -10.8, 3, 5.7], ['palm', 11.7, 1, 5.8, true],
    ['hut', -9.2, 13.9, 4.1], ['board', 5.65, 13.6, 2.9],
    ['umbrella', 9.25, 12.6, 3.2], ['parasol', -15.8, 11.7, 3.25],
    ['parasol', 10.1, 6.4, 2.9], ['umbrella', -9.5, 6.5, 2.9],
    ['chair', 8.35, 0, 3.65], ['parasol', -10.1, -3.6, 3.3],
    ['umbrella', 10.5, -5.4, 3.35]
  ],
  audience: [
    { x: -8.05, z: 9.4, dx: 0, dz: -1.28, count: 14 },
    { x: 8.05, z: 10.4, dx: 0, dz: -1.32, count: 7 },
    { x: 8.05, z: -2.1, dx: 0, dz: -1.32, count: 6 },
    { x: -6.2, z: 12.6, dx: 1.05, dz: 0, count: 4 },
    { x: 2.65, z: 12.6, dx: 1.05, dz: 0, count: 2 }
  ]
};
