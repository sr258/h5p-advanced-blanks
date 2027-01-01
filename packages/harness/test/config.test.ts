import path from 'node:path';
import { getFileInfo } from 'prettier';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '../../..');

describe('format check', () => {
    // Only a developer's global Git configuration may know about this file
    it('leaves local settings of coding agents alone', async () => {
        const info = await getFileInfo(
            path.join(root, '.claude/settings.local.json'),
            {
                ignorePath: [
                    path.join(root, '.gitignore'),
                    path.join(root, '.prettierignore')
                ]
            }
        );
        expect(info.ignored).toBe(true);
    });
});
