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
 * Where the branch left main, both the local one and origin's, because either can be older. On main
 * itself that is HEAD, so main before the last merge is added.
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

    const head = git('rev-parse', 'HEAD');
    const forks = ['main', 'origin/main'].map((branch) =>
        git('merge-base', 'HEAD', branch)
    );
    // After a merge commit on main, its first parent is main as it was. Other commits before HEAD
    // are steps of a branch, which may add a requirement first and list it later.
    const merged =
        forks.includes(head) &&
        git('rev-parse', '--verify', 'HEAD^2') !== undefined;
    const before = merged ? git('rev-parse', '--verify', 'HEAD^1') : undefined;

    return [...forks, before].flatMap((output) => {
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
