/** NG-517 — width snap and crop helpers (editor-agnostic). */

export const RICH_IMAGE_DEFAULT_WIDTH = 700;
export const RICH_IMAGE_MIN_WIDTH = 100;
export const RICH_IMAGE_MAX_WIDTH = 1600;
export const RICH_IMAGE_WIDTH_STEP = 50;

export function snapImageWidth(width: number): number {
  const clamped = Math.max(RICH_IMAGE_MIN_WIDTH, Math.min(RICH_IMAGE_MAX_WIDTH, width));
  return Math.round(clamped / RICH_IMAGE_WIDTH_STEP) * RICH_IMAGE_WIDTH_STEP;
}

export function roundCropPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10));
}

export function hasActiveCrop(crop: { x: number; y: number; width: number; height: number }): boolean {
  return !(crop.x <= 0 && crop.y <= 0 && crop.width >= 99.9 && crop.height >= 99.9);
}

export function cropToObjectPosition(crop: {
  x: number;
  y: number;
  width: number;
  height: number;
}): string {
  const cx = crop.x + crop.width / 2;
  const cy = crop.y + crop.height / 2;
  return `${cx}% ${cy}%`;
}
