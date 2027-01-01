// Usage: node packages/harness/src/check-size.ts (after "npm run build")
import path from 'node:path';
import { checkSize } from './size.ts';

// Decided by Sebastian, 2027-01-01
const limit = 50_000;
const player = path.resolve(import.meta.dirname, '../../player');

const { size, fits } = checkSize(player, limit);
console.log(`Player: ${size} bytes gzipped, limit ${limit}`);
if (!fits) {
    console.error('The player is too big.');
    process.exitCode = 1;
}
