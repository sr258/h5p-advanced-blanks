import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { assets } from './libraries.ts';

/** The compressed size of everything that H5P loads for a library. */
export function checkSize(
    library: string,
    limit: number
): { size: number; fits: boolean } {
    const json = JSON.parse(
        readFileSync(path.join(library, 'library.json'), 'utf-8')
    );
    let size = 0;
    for (const file of assets(json as Record<string, unknown>)) {
        const full = path.join(library, file);
        if (!existsSync(full)) {
            throw new Error(`${file} is missing; run "npm run build" first`);
        }
        size += gzipSync(readFileSync(full), { level: 9 }).length;
    }
    return { size, fits: size <= limit };
}
