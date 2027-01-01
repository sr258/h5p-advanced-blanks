/**
 * Upgrades content with the browser code of H5P core and the upgrades.js of the old versions,
 * the way a platform does it.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { folderOf, references, type Version } from './references.ts';

export type Params = Record<string, unknown>;

interface Library {
    name: string;
    semantics: unknown;
    upgradesScript: boolean;
}
type Done<T> = (error: unknown, result?: T) => void;
type UpgradeProcess = new (
    name: string,
    from: unknown,
    to: unknown,
    params: string,
    id: string,
    load: (name: string, version: string, next: Done<Library>) => void,
    done: Done<string>
) => unknown;

const libraryName = 'H5P.AdvancedBlanks';

/** 1.1 for 1.1.0 */
export const minorOf = (version: string): string =>
    version.split('.').slice(0, 2).join('.');

export const pinnedFolder = (
    group: keyof typeof references,
    name: string
): string => {
    const pin = references[group][name];
    if (!pin) {
        throw new Error(`references.json has no ${name}`);
    }
    return folderOf(name, pin);
};

export async function upgrade(
    params: Params,
    from: string,
    to: Version
): Promise<Params> {
    if (from === minorOf(to)) {
        return params;
    }
    const context = vm.createContext({ setTimeout, console, H5P: {} });
    const load = (file: string) =>
        vm.runInContext(readFileSync(file, 'utf-8'), context, {
            filename: file
        });
    const core = path.join(pinnedFolder('core', 'core'), 'js');
    load(path.join(core, 'h5p-version.js'));
    load(path.join(core, 'h5p-content-upgrade-process.js'));
    const { ContentUpgradeProcess, Version: CoreVersion } = context[
        'H5P'
    ] as unknown as {
        ContentUpgradeProcess: UpgradeProcess;
        Version: new (version: string) => unknown;
    };

    const result = await new Promise<string>((resolve, reject) => {
        new ContentUpgradeProcess(
            libraryName,
            new CoreVersion(from),
            new CoreVersion(minorOf(to)),
            JSON.stringify({ params, metadata: {} }),
            'content',
            (name, version, next) => {
                try {
                    const folder =
                        name === libraryName
                            ? pinnedFolder('versions', to)
                            : pinnedFolder('libraries', `${name}-${version}`);
                    const script = path.join(folder, 'upgrades.js');
                    if (existsSync(script)) {
                        load(script);
                    }
                    next(null, {
                        name,
                        semantics: JSON.parse(
                            readFileSync(
                                path.join(folder, 'semantics.json'),
                                'utf-8'
                            )
                        ),
                        upgradesScript: existsSync(script)
                    });
                } catch (error) {
                    next(error);
                }
            },
            (error, upgraded) =>
                error || upgraded === undefined
                    ? reject(
                          error instanceof Error
                              ? error
                              : new Error(JSON.stringify(error))
                      )
                    : resolve(upgraded)
        );
    });
    return (JSON.parse(result) as { params: Params }).params;
}
