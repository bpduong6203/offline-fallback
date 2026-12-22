import { paintScene } from './art.js';
import { setAtlas } from './pond-art.js';

let canvas;
self.onmessage = ({ data }) => {
  if (data.atlas) return setAtlas(data.atlas);
  if (data.canvas) canvas = data.canvas;
  const { size, ratio, room, point, now, settings } = data;
  paintScene(canvas, size, ratio, room, point, now, settings);
  self.postMessage('painted');
};
