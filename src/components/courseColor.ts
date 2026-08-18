import type { CSSProperties } from 'react';

/** Hues far enough apart to tell a full course load apart. */
const HUES = [155, 85, 250, 25, 310, 200, 120, 350];

/** Colour follows position in the selection, so a course looks the same everywhere. */
export function courseColor(selected: string[], code: string): CSSProperties {
  const index = Math.max(0, selected.indexOf(code));
  return { '--hue': HUES[index % HUES.length] } as CSSProperties;
}
