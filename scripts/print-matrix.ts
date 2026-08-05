// Prints the walking matrix as Markdown. Pass --winter for pedway routing.
import { CLASS_BUILDINGS, walkBetween } from '../src/data/campus';

const winter = process.argv.includes('--winter');
const codes = Object.keys(CLASS_BUILDINGS);

console.log(`| | ${codes.join(' | ')} |`);
console.log(`|---|${codes.map(() => ':-:').join('|')}|`);
for (const from of codes) {
  const cells = codes.map((to) => {
    if (from === to) return '·';
    const walk = walkBetween(from, to, { winter })!;
    return winter ? `${walk.minutes} (${walk.outdoorMinutes})` : `${walk.minutes}`;
  });
  console.log(`| **${from}** | ${cells.join(' | ')} |`);
}
