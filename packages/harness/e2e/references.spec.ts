import { fixtureNames, playableIn, readFixture } from '../src/fixtures.ts';
import { Player, preparePage } from '../src/play.ts';
import {
    addRecording,
    readRecording,
    type Recording
} from '../src/recordings.ts';
import { expect, test } from './harness.ts';

const isRecording = process.env['RECORD'] === '1';

// The titles name no requirements: this tests the old versions, not ours
for (const name of fixtureNames()) {
    const fixture = readFixture(name);
    for (const version of playableIn(fixture.format)) {
        test(`${name} in ${version} plays as recorded`, async ({
            page,
            harness
        }) => {
            await preparePage(page);
            const player = new Player(page, fixture.content, fixture);
            const id = await harness.addFixture(fixture, version);
            await player.open(`${harness.url}/exercise/${id}`);
            const played: Recording = {
                exercise: await player.describe(),
                moments: await player.play(fixture.steps)
            };

            const recorded = readRecording(name, version);
            if (!recorded && isRecording) {
                addRecording(name, version, played);
                return;
            }
            expect(
                recorded,
                'There is no recording. Run "npm run record" and check the new file.'
            ).toBeDefined();
            expect(played).toEqual(recorded);
        });
    }
}
