'use client';

import type { Target } from '@/lib/contracts';
import { targetStyle } from '@/lib/spotlight';

/**
 * The analyzed screenshot with an optional AI-estimated pointer: yellow outline, dimmed surroundings, and a label with an arrow.
 * The box is normalized to the image, so it stays on the element at any size or aspect ratio. Rendered only when `target` is given;
 * the caller decides (and must hide it for stale pictures, covered areas, stops or uncertainty).
 */
export function SpotlightShot({ url, alt, target, maxH = '68vh' }: { url: string; alt: string; target?: Target; maxH?: string }) {
  const below = !!target && target.box[0] < 140;     // not enough room above: put the label under the box
  const right = !!target && target.box[1] > 600;     // near the right edge: right-align the label
  return (
    <div className="relative inline-block max-w-full overflow-hidden rounded-2xl border border-line align-top" data-testid="spotlight-wrap">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} style={{ maxHeight: maxH }} className="block h-auto w-auto max-w-full" data-testid="spotlight-img" />
      {target && (
        <div
          data-testid="spotlight-box"
          data-box={target.box.join(',')}
          aria-hidden="true"
          className="pointer-events-none absolute rounded-md"
          style={{ ...targetStyle(target.box), outline: '4px solid #ffd600', boxShadow: '0 0 0 2px #111, 0 0 0 9999px rgba(0,0,0,.45)' }}
        >
          <span
            className="absolute whitespace-nowrap rounded-lg bg-[#ffd600] px-2 py-1 text-sm font-extrabold text-black shadow"
            style={{ [below ? 'top' : 'bottom']: 'calc(100% + 10px)', [right ? 'right' : 'left']: 0 }}
          >
            {below ? '▲ ' : ''}{target.label}{below ? '' : ' ▼'}
          </span>
        </div>
      )}
    </div>
  );
}
