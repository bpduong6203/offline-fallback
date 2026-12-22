export const reelConfig = Object.freeze({
  version: 8,
  bandMultiplier: 0.7,
  fps: 60,
  acceleration: 1.6,
  insideMultiplier: 0.6,
  maxVelocity: 1.1,
  bottomBounce: 0.35,
  topBounce: 0.15,
  minimumBounceVelocity: 0.08,
  fishSmoothing: 0.2,
  fishApproach: 4,
  fishSpeedMultiplier: 0.52,
  networkHz: 20,
  inputWindowMs: 150,
  maxReplaySteps: 60,
  maxFrameSteps: 6,
  inputBatch: 12,
});

// Thường, Khá hiếm, Hiếm, Sử thi, Huyền thoại.
export const reelDifficulty = [
  { speed: 0.54, gain: 13, loss: 9 },
  { speed: 0.55, gain: 12, loss: 10 },
  { speed: 0.56, gain: 11, loss: 11 },
  { speed: 0.56, gain: 10, loss: 12 },
  { speed: 0.56, gain: 9, loss: 13 },
];

export const calmerFish = Object.freeze({
  speedMultiplier: 0.94,
  segmentMultiplier: 1.25,
  v6SegmentMultiplier: 1.12,
});

// Fixed additions preserve the same upgrade benefit at every difficulty.
const widthBonus = [0.14, 0.105, 0.07, 0.035, 0];
export function reelBandHeight(height, version = reelConfig.version, rank = 4) {
  if (version >= 8) return height * reelConfig.bandMultiplier + widthBonus[rank];
  return version >= 5 ? height * reelConfig.bandMultiplier : height;
}
