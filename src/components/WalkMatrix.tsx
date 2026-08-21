import type { CSSProperties } from 'react';
import { CLASS_BUILDINGS, walkBetween } from '../data/campus';

const CODES = Object.keys(CLASS_BUILDINGS) as (keyof typeof CLASS_BUILDINGS)[];

export function WalkMatrix({ winter }: { winter: boolean }) {
  return (
    <details className="panel">
      <summary>
        <h2>Walking times across North Campus{winter && ', by pedway'}</h2>
      </summary>
      <p className="muted small">
        Minutes from one classroom to the next. Orange cells are long walks. Hover a cell for the route.
      </p>
      <div className="matrix-scroll">
        <table className="matrix num">
          <thead>
            <tr>
              <td />
              {CODES.map((code) => (
                <th key={code} scope="col" title={CLASS_BUILDINGS[code]}>
                  {code}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CODES.map((from) => (
              <tr key={from}>
                <th scope="row" title={CLASS_BUILDINGS[from]}>
                  {from}
                </th>
                {CODES.map((to) => {
                  const walk = walkBetween(from, to, { winter })!;
                  if (from === to) return <td key={to} aria-label="same building" />;
                  return (
                    <td
                      key={to}
                      style={{ '--heat': `${Math.min(100, walk.minutes * 8)}%` } as CSSProperties}
                      title={`${walk.path.join(' → ')}, ${walk.outdoorMinutes} min outside`}
                    >
                      {walk.minutes}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Distances from © OpenStreetMap contributors.</p>
    </details>
  );
}
