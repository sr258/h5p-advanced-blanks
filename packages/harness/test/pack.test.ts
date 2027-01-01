import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkLibraries, packLibraries } from '../src/libraries.ts';

let root: string;
let player: string;
let editor: string;

const semantics = [
    { name: 'task', type: 'text', label: 'Task', default: 'Fill in' },
    {
        name: 'behaviour',
        type: 'group',
        label: 'Behaviour',
        fields: [
            {
                name: 'mode',
                type: 'select',
                label: 'Mode',
                options: [{ value: 'a', label: 'A' }]
            }
        ]
    },
    {
        name: 'snippets',
        type: 'list',
        label: 'Snippets',
        entity: 'snippet',
        field: { name: 'snippet', type: 'text', label: 'Snippet' }
    }
];
const translation = () => [
    { label: 'Aufgabe', default: 'Ausfüllen' },
    {
        label: 'Verhalten',
        fields: [{ label: 'Modus', options: [{ label: 'A' }] }]
    },
    { label: 'Bausteine', entity: 'Baustein', field: { label: 'Baustein' } }
];

function write(file: string, content: unknown): void {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(
        file,
        typeof content === 'string' ? content : JSON.stringify(content)
    );
}

const library = (name: string, extra: object) => ({
    title: name,
    machineName: name,
    majorVersion: 2,
    minorVersion: 20,
    patchVersion: 0,
    runnable: 0,
    ...extra
});

const playerJson = (extra: object = {}) =>
    library('H5P.Demo', {
        runnable: 1,
        preloadedJs: [{ path: 'dist/player.js' }],
        editorDependencies: [
            { machineName: 'H5PEditor.Demo', majorVersion: 2, minorVersion: 20 }
        ],
        ...extra
    });

const errors = () => checkLibraries([player, editor]).join('\n');

beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'pack-'));
    player = path.join(root, 'player');
    editor = path.join(root, 'editor');
    write(path.join(player, 'library.json'), playerJson());
    write(path.join(player, 'semantics.json'), semantics);
    write(path.join(player, 'language/de.json'), { semantics: translation() });
    write(path.join(player, 'dist/player.js'), '');
    write(path.join(player, 'src/index.ts'), '');
    write(
        path.join(editor, 'library.json'),
        library('H5PEditor.Demo', { preloadedJs: [{ path: 'dist/editor.js' }] })
    );
    write(path.join(editor, 'language/en.json'), {
        libraryStrings: { add: 'Add' }
    });
    write(path.join(editor, 'language/de.json'), {
        libraryStrings: { add: 'Neu' }
    });
    write(path.join(editor, 'dist/editor.js'), '');
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('checkLibraries', () => {
    it('accepts valid libraries', () => {
        expect(errors()).toBe('');
    });

    it.each([
        ['broken JSON', '{', 'player/library.json: is not valid JSON'],
        ['a missing field', playerJson({ title: undefined }), '"title"'],
        [
            'a version as text',
            playerJson({ minorVersion: '20' }),
            '"minorVersion"'
        ],
        [
            'a bad machine name',
            playerJson({ machineName: 'H5P Demo' }),
            '"machineName"'
        ],
        [
            'a missing file',
            playerJson({ preloadedCss: [{ path: 'dist/x.css' }] }),
            'dist/x.css'
        ],
        [
            'a file outside of the library',
            playerJson({ preloadedJs: [{ path: '../editor/dist/editor.js' }] }),
            'outside'
        ],
        [
            'another version of a packed library',
            playerJson({
                editorDependencies: [
                    {
                        machineName: 'H5PEditor.Demo',
                        majorVersion: 2,
                        minorVersion: 19
                    }
                ]
            }),
            'H5PEditor.Demo 2.19'
        ]
    ])('reports library.json with %s', (_case, content, message) => {
        write(path.join(player, 'library.json'), content);
        expect(errors()).toContain(message);
    });

    it.each([
        ['null', 'null'],
        ['a list', '[]'],
        ['a text', '"x"']
    ])(
        'reports library.json that holds %s instead of an object',
        (_case, content) => {
            write(path.join(player, 'library.json'), content);
            expect(errors()).toContain(
                'player/library.json: must be an object'
            );
        }
    );

    it.each([
        [
            'a dependency without versions',
            'preloadedDependencies',
            [{ machineName: 'H5P.X' }]
        ],
        ['a dependency as text', 'preloadedDependencies', ['H5P.X 1.0']],
        ['dependencies that are no list', 'editorDependencies', {}],
        ['scripts that are no list', 'preloadedJs', { path: 'dist/player.js' }],
        ['a script without path', 'preloadedJs', [{}]],
        ['another value for runnable', 'runnable', 5],
        ['a negative version', 'patchVersion', -1],
        [
            'a core version as text',
            'coreApi',
            { majorVersion: '1', minorVersion: 6 }
        ],
        ['embed types that are no list', 'embedTypes', 'iframe'],
        ['an unknown embed type', 'embedTypes', ['frame']]
    ])('reports library.json with %s', (_case, key, value) => {
        write(path.join(player, 'library.json'), playerJson({ [key]: value }));
        expect(errors()).toContain(`"${key}"`);
    });

    it('requires semantics.json for runnable libraries', () => {
        rmSync(path.join(player, 'semantics.json'));
        expect(errors()).toContain('player/semantics.json: missing');
    });

    it.each([
        ['no list', {}, 'must be a list'],
        ['a field without name', [{ type: 'text' }], '"name"'],
        [
            'an unknown type',
            [{ name: 'a', type: 'string' }],
            'unknown type "string"'
        ],
        [
            'a name used twice',
            [
                { name: 'a', type: 'text' },
                { name: 'a', type: 'text' }
            ],
            'used twice'
        ],
        ['a group without fields', [{ name: 'a', type: 'group' }], '"fields"'],
        ['a list without field', [{ name: 'a', type: 'list' }], '"field"'],
        [
            'a select without options',
            [{ name: 'a', type: 'select' }],
            '"options"'
        ],
        [
            'a broken nested field',
            [{ name: 'a', type: 'list', field: { name: 'b' } }],
            'unknown type'
        ]
    ])('reports semantics.json with %s', (_case, content, message) => {
        write(path.join(player, 'semantics.json'), content);
        write(path.join(player, 'language/de.json'), { semantics: [] });
        expect(errors()).toContain(message);
    });

    it.each([
        [
            'an option without value',
            [{ label: 'A' }],
            'text "value" and "label"'
        ],
        [
            'an option without label',
            [{ value: 'a' }],
            'text "value" and "label"'
        ],
        [
            'a number as value',
            [{ value: 1, label: 'A' }],
            'text "value" and "label"'
        ],
        [
            'a value used twice',
            [
                { value: 'a', label: 'A' },
                { value: 'a', label: 'B' }
            ],
            'used twice'
        ]
    ])('reports a select with %s', (_case, options, message) => {
        write(path.join(player, 'semantics.json'), [
            { name: 'a', type: 'select', options }
        ]);
        expect(errors()).toContain(message);
    });

    it.each([[undefined], [[]], [['H5P.Image']]])(
        'reports a library field with the options %j',
        (options) => {
            write(path.join(player, 'semantics.json'), [
                { name: 'a', type: 'library', options }
            ]);
            expect(errors()).toContain('"options"');
        }
    );

    it.each([
        ['a missing entry', (t: ReturnType<typeof translation>) => t.slice(1)],
        [
            'a missing label',
            (t: ReturnType<typeof translation>) => [{}, t[1], t[2]]
        ],
        [
            'a missing nested field',
            (t: ReturnType<typeof translation>) => [
                t[0],
                { label: 'x', fields: [] },
                t[2]
            ]
        ],
        [
            'a missing option',
            (t: ReturnType<typeof translation>) => [
                t[0],
                { label: 'x', fields: [{ label: 'y', options: [] }] },
                t[2]
            ]
        ],
        [
            'no list field',
            (t: ReturnType<typeof translation>) => [
                t[0],
                t[1],
                { label: 'x', entity: 'y' }
            ]
        ],
        [
            'a key that is not translatable',
            (t: ReturnType<typeof translation>) => [
                { label: 'x', name: 'task' },
                t[1],
                t[2]
            ]
        ]
    ])('reports a language file with %s', (_case, change) => {
        write(path.join(player, 'language/de.json'), {
            semantics: change(translation())
        });
        expect(errors()).toContain('player/language/de.json');
    });

    it('reports only the broken file if semantics.json can not be read', () => {
        write(path.join(player, 'semantics.json'), '[');
        expect(errors()).toBe('player/semantics.json: is not valid JSON');
    });

    it.each([[null], [{}], [{ label: 1 }], [{ label: 'A', value: 'a' }]])(
        'reports the option translation %j',
        (option) => {
            const texts = translation();
            texts[1] = {
                label: 'x',
                fields: [{ label: 'y', options: [option as never] }]
            };
            write(path.join(player, 'language/de.json'), { semantics: texts });
            expect(errors()).toContain('options[0]');
        }
    );

    it('reports a label that is not a text', () => {
        write(path.join(player, 'language/de.json'), {
            semantics: [{ label: 1, default: 'x' }, ...translation().slice(1)]
        });
        expect(errors()).toContain('"label" must be a text');
    });

    it.each([['de_DE.json'], ['notes.txt']])(
        'reports the language file %s',
        (file) => {
            write(path.join(player, 'language', file), {
                semantics: translation()
            });
            expect(errors()).toContain(
                `player/language/${file}: H5P doesn't accept this file name`
            );
        }
    );

    // 1.1 translations leave out descriptions that are empty
    it.each([
        ['left out', {}],
        ['repeated', { description: '' }]
    ])('accepts an empty text that is %s', (_case, extra) => {
        write(path.join(player, 'semantics.json'), [
            { name: 'a', type: 'text', label: 'A', description: '' }
        ]);
        write(path.join(player, 'language/de.json'), {
            semantics: [{ label: 'A', ...extra }]
        });
        expect(errors()).toBe('');
    });

    it('ignores hidden files that are no translations', () => {
        write(path.join(player, 'language/.DS_Store'), 'x');
        expect(errors()).toBe('');
    });

    it('checks the English template too', () => {
        write(path.join(player, 'language/.en.json'), { semantics: [] });
        expect(errors()).toContain('player/language/.en.json');
    });

    it('reports editor texts that differ from the English ones', () => {
        write(path.join(editor, 'language/de.json'), {
            libraryStrings: { remove: 'Weg' }
        });
        expect(errors()).toContain('editor/language/de.json');
    });
});

describe('packLibraries', () => {
    it('packs each library into a folder named after its version, without sources', () => {
        const file = path.join(root, 'out/demo.h5p');
        packLibraries([player, editor], file);
        expect(Object.keys(unzipSync(readFileSync(file))).sort()).toEqual([
            'H5P.Demo-2.20/dist/player.js',
            'H5P.Demo-2.20/language/de.json',
            'H5P.Demo-2.20/library.json',
            'H5P.Demo-2.20/semantics.json',
            'H5PEditor.Demo-2.20/dist/editor.js',
            'H5PEditor.Demo-2.20/language/de.json',
            'H5PEditor.Demo-2.20/language/en.json',
            'H5PEditor.Demo-2.20/library.json'
        ]);
    });

    it('packs the upgrade scripts and the icon, but no hidden files', () => {
        for (const file of ['upgrades.js', 'presave.js', 'icon.svg']) {
            write(path.join(player, file), '');
        }
        write(path.join(player, 'language/.en.json'), {
            semantics: translation()
        });
        const file = path.join(root, 'demo.h5p');
        packLibraries([player, editor], file);
        const names = Object.keys(unzipSync(readFileSync(file)));
        expect(names).toEqual(
            expect.arrayContaining([
                'H5P.Demo-2.20/upgrades.js',
                'H5P.Demo-2.20/presave.js',
                'H5P.Demo-2.20/icon.svg'
            ])
        );
        expect(names).not.toContain('H5P.Demo-2.20/language/.en.json');
    });

    it('names files in the package without "./"', () => {
        const preloadedJs = [{ path: './dist/player.js' }];
        write(path.join(player, 'library.json'), playerJson({ preloadedJs }));
        const file = path.join(root, 'demo.h5p');
        packLibraries([player, editor], file);
        const names = Object.keys(unzipSync(readFileSync(file)));
        expect(names).toContain('H5P.Demo-2.20/dist/player.js');
    });

    it('writes nothing if a check fails', () => {
        rmSync(path.join(player, 'dist/player.js'));
        const file = path.join(root, 'out/demo.h5p');
        expect(() => packLibraries([player, editor], file)).toThrow(
            'dist/player.js'
        );
        expect(() => readFileSync(file)).toThrow();
    });
});
