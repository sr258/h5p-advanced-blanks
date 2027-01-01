/**
 * Every requirement is named by a test, or listed as untested. The list only shrinks.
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

const listedIds = (list: string) =>
    list
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '' && !line.startsWith('#'));

export function checkRequirements({
    requirements,
    untested,
    testNames,
    bases = []
}: Input): string[] {
    const errors: string[] = [];
    const defined = new Set(definedIds(requirements));
    const listed = listedIds(untested);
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
    listed.forEach((id, index) => {
        if (listed.indexOf(id) !== index) {
            errors.push(`${id} is listed twice`);
        } else if (!defined.has(id)) {
            errors.push(`${id} doesn't exist, but is listed as untested`);
        } else if (tested.has(id)) {
            errors.push(
                `${id} has a test. Remove it from the list of untested requirements.`
            );
        }
    });
    for (const id of tested) {
        if (!defined.has(id)) {
            errors.push(`${id} doesn't exist, but a test names it`);
        }
    }
    for (const id of new Set(listed)) {
        const added = bases.some(
            (base) =>
                definedIds(base.requirements).includes(id) &&
                !listedIds(base.untested).includes(id)
        );
        if (added) {
            errors.push(`${id} was added to the list of untested requirements`);
        }
    }
    return errors;
}
