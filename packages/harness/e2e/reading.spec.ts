import { differences, intendedFor, kindsOf } from '../src/compare.ts';
import { fixtureNames, playableIn, readFixture } from '../src/fixtures.ts';
import { readRecording } from '../src/recordings.ts';
import { minorOf, upgrade } from '../src/upgrade.ts';
import { expect, test } from './harness.ts';

// Here and not in a unit test, because it needs the upgrades.js of the old versions
test('REQ-EDT-04: content that NDLA has upgraded is read the same', async () => {
    const all = fixtureNames().flatMap((name) => {
        const fixture = readFixture(name);
        return playableIn(fixture.format)
            .filter((version) => minorOf(version) !== fixture.format)
            .map((version) => ({ ...fixture, version }));
    });
    const read: Record<string, string[]> = {};
    const expected: typeof read = {};
    // At the same time, because H5P's code waits between its steps
    await Promise.all(
        all.map(async ({ name, content, format, version }) => {
            const recording = readRecording(name, version);
            if (recording) {
                const upgraded = await upgrade(content, format, version);
                const id = `${name} in ${version}`;
                read[id] = kindsOf(differences(upgraded, recording));
                expected[id] = intendedFor(name, version);
            }
        })
    );
    // The upgrade to 1.5 has already lost the answer that 1.5 doesn't show
    expected['several-answers-select in 1.5.1'] = [];
    expect(Object.keys(read).length).toBeGreaterThan(100);
    expect(read).toEqual(expected);
});
