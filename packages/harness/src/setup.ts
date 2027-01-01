// Usage: node packages/harness/src/setup.ts
import { cacheFolder, provideAll } from './references.ts';

try {
    await provideAll((name) => console.log(`Ready: ${name}`));
    console.log(`The old versions are in ${cacheFolder()}`);
} catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
}
