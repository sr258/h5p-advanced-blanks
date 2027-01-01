import { provideAll } from '../src/references.ts';

/** Once before all workers, so that they don't all build the same */
export default () => provideAll((name) => console.log(`Ready: ${name}`));
