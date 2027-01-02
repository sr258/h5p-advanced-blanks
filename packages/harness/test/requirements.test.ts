import { describe, expect, it } from 'vitest';
import {
    checkRequirements,
    listedTests,
    ranTests
} from '../src/requirements.ts';

const requirements = '### REQ-AA-1 One 🟢\n\ntext\n\n### REQ-AA-10 Ten 🆕\n';
const check = (
    testNames: string[],
    untested: string,
    base?: { untested: string }
) =>
    checkRequirements({
        requirements,
        testNames,
        untested,
        ...(base && { bases: [{ requirements, ...base }] })
    }).join('\n');

describe('checkRequirements', () => {
    it('accepts requirements that are tested or listed', () => {
        expect(check(['REQ-AA-1: works'], '# comment\n\nREQ-AA-10\n')).toBe('');
    });

    it('reports a requirement that is neither', () => {
        expect(check(['REQ-AA-1: works'], '')).toMatch(/REQ-AA-10 has no test/);
    });

    it('does not take one id for another that starts the same', () => {
        expect(check(['REQ-AA-10: works'], '')).toMatch(/REQ-AA-1 has no test/);
    });

    it('reports a listed requirement that has a test', () => {
        expect(
            check(['group REQ-AA-1 > works'], 'REQ-AA-1\nREQ-AA-10')
        ).toMatch(/REQ-AA-1 has a test/);
    });

    it('reports unknown ids in the list and in test names', () => {
        const result = check(
            ['REQ-BB-1: works'],
            'REQ-AA-1\nREQ-AA-10\nREQ-CC-1'
        );
        expect(result).toMatch(/REQ-BB-1 doesn't exist/);
        expect(result).toMatch(/REQ-CC-1 doesn't exist/);
    });

    it('reports an id that is listed twice', () => {
        expect(check([], 'REQ-AA-1\nREQ-AA-1\nREQ-AA-10')).toMatch(
            /REQ-AA-1 is listed twice/
        );
    });

    it('accepts a requirement that is partly tested and says what is missing', () => {
        expect(
            check(
                ['REQ-AA-1: reads it'],
                'REQ-AA-1 partly: the player\nREQ-AA-10',
                { untested: 'REQ-AA-1\nREQ-AA-10' }
            )
        ).toBe('');
    });

    it.each(['partly', 'partly:', 'the player'])(
        'reports an id with %j, because it does not say what is missing',
        (rest) => {
            expect(
                check(['REQ-AA-1: reads it'], `REQ-AA-1 ${rest}\nREQ-AA-10`)
            ).toMatch(
                /"REQ-AA-1.*" should be "<id>" or "<id> partly: <what is missing>"/
            );
        }
    );

    it('reports a requirement that is called partly tested without a test', () => {
        expect(check([], 'REQ-AA-1 partly: the player\nREQ-AA-10')).toMatch(
            /REQ-AA-1 has no test, but is listed as partly tested/
        );
    });

    it('reports a requirement that had more tests before', () => {
        const before = { untested: 'REQ-AA-1 partly: the player\nREQ-AA-10' };
        expect(check([], 'REQ-AA-1\nREQ-AA-10', before)).toMatch(
            /REQ-AA-1 was added/
        );
        expect(
            check(
                ['REQ-AA-1: reads it'],
                'REQ-AA-1 partly: the player\nREQ-AA-10',
                { untested: 'REQ-AA-10' }
            )
        ).toMatch(/REQ-AA-1 was added/);
    });

    it('reports an id that is put back on the list', () => {
        const result = check([], 'REQ-AA-1\nREQ-AA-10', {
            untested: 'REQ-AA-10'
        });
        expect(result).toMatch(/REQ-AA-1 was added/);
        expect(result).not.toMatch(/REQ-AA-10 was added/);
    });

    it('allows listing a requirement that is new', () => {
        const result = checkRequirements({
            requirements,
            testNames: [],
            untested: 'REQ-AA-1\nREQ-AA-10',
            bases: [{ requirements: '### REQ-AA-1 One', untested: 'REQ-AA-1' }]
        });
        expect(result).toEqual([]);
    });
});

describe('ranTests', () => {
    it('leaves out skipped and planned tests', () => {
        const results = [
            'passed',
            'failed',
            'skipped',
            'todo',
            'pending',
            'disabled'
        ].map((status) => ({ fullName: status, status }));
        expect(
            ranTests({ testResults: [{ assertionResults: results }] })
        ).toEqual(['passed', 'failed']);
    });
});

describe('listedTests', () => {
    const spec = (title: string, expectedStatus = 'passed') => ({
        title,
        tests: [{ expectedStatus }]
    });

    it('names tests with their groups and leaves out skipped ones', () => {
        expect(
            listedTests([
                {
                    title: 'player.spec.ts',
                    specs: [spec('a'), spec('b', 'skipped')],
                    suites: [
                        {
                            title: 'REQ-AA-1',
                            specs: [spec('c'), spec('d', 'skipped')]
                        }
                    ]
                }
            ])
        ).toEqual(['player.spec.ts a', 'player.spec.ts REQ-AA-1 c']);
    });
});
