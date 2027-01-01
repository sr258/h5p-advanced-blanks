/**
 * Earlier states of the list of untested requirements, from Git.
 */
import { execFileSync } from 'node:child_process';
import type { Snapshot } from './requirements.ts';

/** Git hooks set GIT_DIR and others, which would override the directory to work in. */
export function withoutGitVariables(): NodeJS.ProcessEnv {
    return Object.fromEntries(
        Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))
    );
}

/**
 * Where the branch left main, both the local one and origin's, because either can be older. The
 * commit before covers main itself.
 */
export function baseSnapshots(
    root: string,
    files: Record<'requirements' | 'untested', string>
): Snapshot[] {
    const git = (...args: string[]): string | undefined => {
        try {
            return execFileSync('git', args, {
                cwd: root,
                env: withoutGitVariables(),
                encoding: 'utf-8',
                stdio: ['ignore', 'pipe', 'ignore']
            });
        } catch {
            return undefined;
        }
    };

    return [
        git('merge-base', 'HEAD', 'main'),
        git('merge-base', 'HEAD', 'origin/main'),
        git('rev-parse', '--verify', 'HEAD^1')
    ].flatMap((output) => {
        const commit = output?.trim();
        const requirements =
            commit && git('show', `${commit}:${files.requirements}`);
        const untested = commit && git('show', `${commit}:${files.untested}`);
        // An empty file is a valid state, so test for undefined only
        return typeof requirements === 'string' && typeof untested === 'string'
            ? [{ requirements, untested }]
            : [];
    });
}
