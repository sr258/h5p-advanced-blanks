/**
 * Every requirement is named by a test, or listed as untested or as partly tested. The list only shrinks.
 */
export interface Snapshot {
    /** Content of docs/REQUIREMENTS.md */
    requirements: string;
    /** Content of the list of untested requirements */
    untested: string;
}

export interface Input extends Snapshot {
    testNames: string[];
    /** Earlier states to compare with, such as that of the main branch */
    bases?: Snapshot[];
}

interface TestReport {
    testResults: { assertionResults: { fullName: string; status: string }[] }[];
}

/** The names of the tests in a Vitest report that really ran. */
export function ranTests(report: TestReport): string[] {
    return report.testResults
        .flatMap((file) => file.assertionResults)
        .filter((test) => test.status === 'passed' || test.status === 'failed')
        .map((test) => test.fullName);
}

export interface PlaywrightSuite {
    title: string;
    specs?: { title: string; tests: { expectedStatus: string }[] }[];
    suites?: PlaywrightSuite[];
}

/** The names of the end-to-end tests in Playwright's list, without those marked as skipped. */
export function listedTests(suites: PlaywrightSuite[]): string[] {
    return suites.flatMap(({ title, specs = [], suites: inner = [] }) => [
        ...specs
            .filter(({ tests }) =>
                tests.some(({ expectedStatus }) => expectedStatus !== 'skipped')
            )
            .map((spec) => `${title} ${spec.title}`),
        ...listedTests(inner).map((name) => `${title} ${name}`)
    ]);
}

const definedIds = (markdown: string) =>
    [...markdown.matchAll(/^### (REQ-[A-Z0-9]+-\d+)/gm)].map(
        (match) => match[1] ?? ''
    );

interface Entry {
    id: string;
    /** It has a test, but not for everything */
    isPartly: boolean;
    line: string;
    isValid: boolean;
}

/** Each line is "REQ-ABC-01" or "REQ-ABC-01 partly: what is missing" */
const entriesOf = (list: string): Entry[] =>
    list
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '' && !line.startsWith('#'))
        .map((line) => {
            const [id = '', ...rest] = line.split(/\s+/);
            const isPartly = /^partly: \S/.test(rest.join(' '));
            return { id, isPartly, line, isValid: isPartly || !rest.length };
        });

export function checkRequirements({
    requirements,
    untested,
    testNames,
    bases = []
}: Input): string[] {
    const errors: string[] = [];
    const defined = new Set(definedIds(requirements));
    const entries = entriesOf(untested);
    const listed = entries.map(({ id }) => id);
    const tested = new Set(
        testNames.flatMap((name) => name.match(/REQ-[A-Z0-9]+-\d+/g) ?? [])
    );

    for (const id of defined) {
        if (!tested.has(id) && !listed.includes(id)) {
            errors.push(
                `${id} has no test. Write one that names it in its title.`
            );
        }
    }
    entries.forEach(({ id, isPartly, line, isValid }, index) => {
        if (!isValid) {
            errors.push(
                `"${line}" should be "<id>" or "<id> partly: <what is missing>"`
            );
        } else if (listed.indexOf(id) !== index) {
            errors.push(`${id} is listed twice`);
        } else if (!defined.has(id)) {
            errors.push(`${id} doesn't exist, but is listed as untested`);
        } else if (tested.has(id) && !isPartly) {
            errors.push(
                `${id} has a test. Remove it from the list of untested requirements, or write "${id} partly: <what is missing>".`
            );
        } else if (!tested.has(id) && isPartly) {
            errors.push(`${id} has no test, but is listed as partly tested`);
        }
    });
    for (const id of tested) {
        if (!defined.has(id)) {
            errors.push(`${id} doesn't exist, but a test names it`);
        }
    }
    for (const { id, isPartly } of entries) {
        const added = bases.some((base) => {
            const before = entriesOf(base.untested).filter(
                (entry) => entry.id === id
            );
            return (
                definedIds(base.requirements).includes(id) &&
                // From untested to partly tested is progress, the other way isn't
                !before.some((entry) => isPartly || !entry.isPartly)
            );
        });
        if (added) {
            errors.push(`${id} was added to the list of untested requirements`);
        }
    }
    return errors;
}
