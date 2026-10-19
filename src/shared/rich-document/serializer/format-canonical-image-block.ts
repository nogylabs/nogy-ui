import type { RichImageAlign, RichImageCrop } from '../types';
import { hasActiveCrop, roundCropPercent } from '../image/rich-image-layout';
import { RICH_IMAGE_DEFAULT_WIDTH } from '../image/rich-image-layout';

function escapeAttr(value: string): string {
  return value.replace(/"/g, '&quot;').replace(/</g, '');
}

export function formatCanonicalImageBlock(params: {
  src: string;
  width?: number;
  alt: string;
  align: RichImageAlign;
  crop?: RichImageCrop | null;
}): string {
  const width = Math.round(params.width ?? RICH_IMAGE_DEFAULT_WIDTH);
  const alt = escapeAttr(params.alt.trim() || 'image');
  const src = escapeAttr(params.src.trim());
  const alignClass = `nogira-img-align-${params.align}`;

  const lines: string[] = [];
  lines.push(`<figure class="${alignClass}">`);
  lines.push('  <img');
  lines.push(`    src="${src}"`);
  lines.push(`    width="${width}"`);
  lines.push(`    alt="${alt}"`);
  if (params.crop && hasActiveCrop(params.crop)) {
    lines.push(`    data-nogira-crop-x="${roundCropPercent(params.crop.x)}"`);
    lines.push(`    data-nogira-crop-y="${roundCropPercent(params.crop.y)}"`);
    lines.push(`    data-nogira-crop-width="${roundCropPercent(params.crop.width)}"`);
    lines.push(`    data-nogira-crop-height="${roundCropPercent(params.crop.height)}"`);
  }
  lines.push('  />');
  lines.push('</figure>');

  return `\n\n${lines.join('\n')}\n\n`;
}
