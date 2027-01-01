import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { baseSnapshots, withoutGitVariables } from '../src/history.ts';

let root: string;

// Hooks set GIT_DIR, which would send these commands into the real repository
const git = (...args: string[]) =>
    execFileSync(
        'git',
        [
            '-c',
            'user.name=t',
            '-c',
            'user.email=t@example.org',
            '-c',
            'commit.gpgsign=false'
        ].concat(args),
        { cwd: root, env: withoutGitVariables(), stdio: 'pipe' }
    );

function commit(list: string): void {
    writeFileSync(path.join(root, 'list.txt'), list);
    git('add', '-A');
    git('commit', '--allow-empty', '--no-verify', '-qm', 'x');
}

const lists = () =>
    baseSnapshots(root, { requirements: 'docs.md', untested: 'list.txt' }).map(
        (snapshot) => snapshot.untested
    );

beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'history-'));
    mkdirSync(root, { recursive: true });
    git('init', '-q', '-b', 'main');
    writeFileSync(path.join(root, 'docs.md'), '');
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('baseSnapshots', () => {
    it('finds nothing in a repository without a list', () => {
        git('add', '-A');
        git('commit', '--no-verify', '-qm', 'x');
        expect(lists()).toEqual([]);
    });

    it('compares with local main even if origin/main is older', () => {
        commit('old');
        git('update-ref', 'refs/remotes/origin/main', 'HEAD');
        commit('new');
        git('switch', '-qc', 'work');
        commit('work');
        expect(lists()).toContain('new');
    });

    it('leaves out the commit before on a branch, so that a new requirement can follow', () => {
        commit('main');
        git('switch', '-qc', 'work');
        commit('requirement');
        commit('list');
        expect(lists()).toEqual(['main']);
    });

    it('compares with the commit before when on main itself', () => {
        commit('before');
        commit('after');
        expect(lists()).toContain('before');
    });
});
