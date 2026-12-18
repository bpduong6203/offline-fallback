import { paintScene } from './art.js';

let canvas;
self.onmessage = ({ data }) => {
  if (data.canvas) canvas = data.canvas;
  const { size, ratio, room, point, now, settings } = data;
  paintScene(canvas, size, ratio, room, point, now, settings);
  self.postMessage('painted');
};
