import { readFileSync } from 'node:fs';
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

describe('CI', () => {
    const workflow = readFileSync(
        path.join(root, '.github/workflows/ci.yml'),
        'utf-8'
    );
    const jobs = workflow
        .slice(workflow.indexOf('\njobs:'))
        .split(/\n {4}(?=[\w-]+:\n)/);

    // A push in a fork runs nothing here; a branch of this repository mustn't run twice
    it('checks pull requests from forks, and only those', () => {
        expect(workflow).toMatch(/^ {4}pull_request:/m);
        expect(jobs.slice(1)).toHaveLength(6);
        for (const job of jobs.slice(1)) {
            expect(job).toContain(
                'github.event.pull_request.head.repo.full_name != github.repository'
            );
        }
    });
});
