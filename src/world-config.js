export const WORLD = Object.freeze({
  TRUNK_HEIGHT: 96,
  SUMMIT_Y: 96.8,
  BOSS_Y: 96.5,
  FIRST_CHECKPOINT_Y: 13.9,
  FALL_SAFE_DROP: 8,
});

export function trunkRadiusAt(y) {
  return 10.5 - Math.min(1, Math.max(0, y / WORLD.TRUNK_HEIGHT)) * 2;
}
