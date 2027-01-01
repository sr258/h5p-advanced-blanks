// Usage: node packages/harness/src/pack.ts (after "npm run build")
import path from 'node:path';
import { packLibraries } from './libraries.ts';

const root = path.resolve(import.meta.dirname, '../../..');
const target = path.join(root, 'out/H5P.AdvancedBlanks.h5p');

try {
    packLibraries(
        ['player', 'editor'].map((name) => path.join(root, 'packages', name)),
        target
    );
    console.log(`Packed ${path.relative(root, target)}`);
} catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
}
