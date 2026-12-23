/**
 * A small mutable object shared between the lesson player and the 3D tutor.
 * The player writes to it; the render loop reads it every frame, so nothing re-renders React.
 */
export type TutorControl = {
  /** Speech loudness, 0..1. Raised on every spoken word, then fades by itself. */
  energy: number;
  talking: boolean;
  /** Timestamps (performance.now) of the last requests; the render loop plays them once. */
  waveAt: number;
  nodAt: number;
};

export function createTutorControl(): TutorControl {
  return { energy: 0, talking: false, waveAt: 0, nodAt: 0 };
}

export const pulse = (c: TutorControl, amount = 1) => {
  c.energy = Math.min(1, Math.max(c.energy, amount));
};
