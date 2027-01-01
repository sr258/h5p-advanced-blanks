// Usage: node packages/harness/src/harness.ts [--only <version>] [--port <number>]
import { parseArgs } from 'node:util';
import { versions } from './references.ts';
import { startHarness } from './server.ts';
import { exitOnSignals } from './temporary.ts';

const { values } = parseArgs({
    options: {
        only: { type: 'string' },
        port: { type: 'string', default: '8090' }
    }
});
const only = versions.find((version) => version === values.only);

exitOnSignals();
if (!/^\d{1,5}$/.test(values.port) || Number(values.port) > 65535) {
    console.error(`${values.port} is no port`);
    process.exitCode = 1;
} else if (values.only !== undefined && !only) {
    console.error(
        `There is no version ${values.only}. Choose from ${versions.join(', ')}.`
    );
    process.exitCode = 1;
} else {
    const harness = await startHarness({
        port: Number(values.port),
        ...(only && { versions: [only] })
    }).catch((error: NodeJS.ErrnoException) => {
        console.error(
            error.code === 'EADDRINUSE'
                ? `Port ${values.port} is in use. Choose another one with --port.`
                : error
        );
        process.exit(1);
    });
    console.log(`${only ?? 'All versions'}: ${harness.url}`);
}
