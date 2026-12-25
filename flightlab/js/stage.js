// Picks the stage: 3D where the device can draw it, the flat one otherwise.
import { Arena } from './arena.js';
import { Stage3D, canDraw3D } from './stage3d.js';

export function createStage(canvas) {
  if (canDraw3D()) {
    try {
      return new Stage3D(canvas);
    } catch {
      // A canvas that tried 3D cannot be reused for flat drawing: swap in a fresh one.
      const fresh = canvas.cloneNode();
      canvas.replaceWith(fresh);
      canvas = fresh;
    }
  }
  return new Arena(canvas);
}
