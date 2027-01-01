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
    /** State of the main branch, if there is one to compare with */
    base?: Snapshot;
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
    base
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
    if (base) {
        const known = new Set(definedIds(base.requirements));
        const before = new Set(listedIds(base.untested));
        for (const id of new Set(listed)) {
            if (known.has(id) && !before.has(id)) {
                errors.push(
                    `${id} was added to the list of untested requirements`
                );
            }
        }
    }
    return errors;
}
