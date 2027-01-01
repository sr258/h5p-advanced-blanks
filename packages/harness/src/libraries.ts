/**
 * Checks H5P libraries and packs them into an .h5p file.
 */
import {
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    writeFileSync
} from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';

type Json = Record<string, unknown>;

const fieldTypes = [
    'text',
    'number',
    'boolean',
    'group',
    'list',
    'select',
    'library',
    'image',
    'video',
    'audio',
    'file'
];
// Present in a translation exactly if present in the semantics
const requiredTexts = ['label', 'description', 'placeholder', 'entity'];
// H5P runs or shows these if they are there, without being listed in library.json
const conventionalFiles = [
    'semantics.json',
    'upgrades.js',
    'presave.js',
    'icon.svg'
];
// The same pattern as Lumi's; the hidden English template isn't part of the package
const languageFile = /^\.?(-?[a-z]+){1,7}\.json$/i;
const dependencyLists = [
    'preloadedDependencies',
    'editorDependencies',
    'dynamicDependencies'
];
// May be left out
const optionalTexts = ['default', 'example', 'important', 'widgets'];

const isObject = (value: unknown): value is Json =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function readJson(file: string, errors: string[], name: string): unknown {
    if (!existsSync(file)) {
        errors.push(`${name}: missing`);
        return undefined;
    }
    try {
        return JSON.parse(readFileSync(file, 'utf-8'));
    } catch {
        errors.push(`${name}: is not valid JSON`);
        return undefined;
    }
}

/** The files that library.json asks H5P to load. */
export function assets(library: Json): string[] {
    return [...list(library['preloadedJs']), ...list(library['preloadedCss'])]
        .map((entry) => (isObject(entry) ? entry['path'] : undefined))
        .filter((file) => typeof file === 'string');
}

const isVersion = (value: unknown): boolean =>
    Number.isInteger(value) && Number(value) >= 0;

const isDependency = (value: unknown): boolean =>
    isObject(value) &&
    typeof value['machineName'] === 'string' &&
    isVersion(value['majorVersion']) &&
    isVersion(value['minorVersion']);

function checkLibraryJson(
    directory: string,
    library: Json,
    name: string
): string[] {
    const errors: string[] = [];
    const checkList = (
        key: string,
        fits: (entry: unknown) => boolean,
        shape: string
    ) => {
        const value = library[key];
        if (
            value !== undefined &&
            !(Array.isArray(value) && value.every(fits))
        ) {
            errors.push(`${name}: "${key}" must be a list of ${shape}`);
        }
    };
    for (const key of ['title', 'machineName']) {
        if (typeof library[key] !== 'string' || library[key] === '') {
            errors.push(`${name}: "${key}" must be a text`);
        }
    }
    if (!/^[\w.-]{1,255}$/.test(String(library['machineName']))) {
        errors.push(
            `${name}: "machineName" has characters that aren't allowed`
        );
    }
    for (const key of ['majorVersion', 'minorVersion', 'patchVersion']) {
        if (!isVersion(library[key])) {
            errors.push(`${name}: "${key}" must be a whole number`);
        }
    }
    if (library['runnable'] !== 0 && library['runnable'] !== 1) {
        errors.push(`${name}: "runnable" must be 0 or 1`);
    }
    const core = library['coreApi'];
    if (
        core !== undefined &&
        !(
            isObject(core) &&
            isVersion(core['majorVersion']) &&
            isVersion(core['minorVersion'])
        )
    ) {
        errors.push(`${name}: "coreApi" must have a major and a minor version`);
    }
    checkList(
        'embedTypes',
        (type) => type === 'iframe' || type === 'div',
        '"iframe" or "div"'
    );
    for (const key of dependencyLists) {
        checkList(key, isDependency, 'libraries with their versions');
    }
    for (const key of ['preloadedJs', 'preloadedCss']) {
        checkList(
            key,
            (entry) => isObject(entry) && typeof entry['path'] === 'string',
            'entries with a "path"'
        );
    }
    for (const file of assets(library)) {
        const resolved = path.resolve(directory, file);
        if (!resolved.startsWith(path.resolve(directory) + path.sep)) {
            errors.push(`${name}: ${file} is outside of the library`);
        } else if (!existsSync(resolved)) {
            errors.push(`${name}: ${file} is listed but doesn't exist`);
        }
    }
    return errors;
}

function checkOptions(options: unknown[], at: string, errors: string[]): void {
    if (options.length === 0) {
        errors.push(`${at}: a select needs "options"`);
    }
    const values = new Set<unknown>();
    for (const option of options) {
        if (
            !isObject(option) ||
            typeof option['value'] !== 'string' ||
            typeof option['label'] !== 'string'
        ) {
            errors.push(`${at}: every option needs a text "value" and "label"`);
            continue;
        }
        if (values.has(option['value'])) {
            errors.push(`${at}: the option "${option['value']}" is used twice`);
        }
        values.add(option['value']);
    }
}

function checkField(field: unknown, where: string, errors: string[]): void {
    if (!isObject(field) || typeof field['name'] !== 'string') {
        errors.push(`${where}: every field needs a "name"`);
        return;
    }
    const at = `${where}.${field['name']}`;
    const type = String(field['type']);
    if (!fieldTypes.includes(type)) {
        errors.push(`${at}: unknown type "${type}"`);
    }
    if (type === 'group') {
        if (list(field['fields']).length === 0) {
            errors.push(`${at}: a group needs "fields"`);
        }
        checkFields(list(field['fields']), at, errors);
    }
    if (type === 'list') {
        if (!isObject(field['field'])) {
            errors.push(`${at}: a list needs a "field"`);
        } else {
            checkField(field['field'], at, errors);
        }
    }
    if (type === 'select') {
        checkOptions(list(field['options']), at, errors);
    }
    // The libraries that may be chosen, such as "H5P.Image 1.1"
    if (type === 'library') {
        const options = list(field['options']);
        const named = (option: unknown) =>
            typeof option === 'string' && /^[\w.-]+ \d+\.\d+$/.test(option);
        if (options.length === 0 || !options.every(named)) {
            errors.push(
                `${at}: a library field needs "options" with names and versions`
            );
        }
    }
}

function checkFields(fields: unknown[], where: string, errors: string[]): void {
    const names = new Set<unknown>();
    for (const field of fields) {
        checkField(field, where, errors);
        const name = isObject(field) ? field['name'] : undefined;
        if (names.has(name)) {
            errors.push(`${where}: the name "${String(name)}" is used twice`);
        }
        names.add(name);
    }
}

/** H5P matches translations by position, so the shape must be the same. */
function compareEntry(
    field: Json,
    entry: unknown,
    where: string,
    errors: string[]
): void {
    if (!isObject(entry)) {
        errors.push(`${where}: must be an object`);
        return;
    }
    for (const key of requiredTexts) {
        // An empty text has nothing to translate, so it may be left out
        if (field[key] === '' && !(key in entry)) {
            continue;
        }
        if (key in field !== key in entry) {
            errors.push(
                `${where}: "${key}" ${key in field ? 'is missing' : 'is too much'}`
            );
        } else if (key in entry && typeof entry[key] !== 'string') {
            errors.push(`${where}: "${key}" must be a text`);
        }
    }
    const children = ['fields', 'field', 'options'];
    for (const key of Object.keys(entry)) {
        if (![...requiredTexts, ...optionalTexts, ...children].includes(key)) {
            errors.push(`${where}: "${key}" can't be translated`);
        }
    }
    const isSelect = field['type'] === 'select';
    for (const key of children) {
        const expected = key === 'options' ? isSelect : key in field;
        if (expected !== key in entry) {
            errors.push(
                `${where}: "${key}" ${expected ? 'is missing' : 'is too much'}`
            );
        }
    }
    if ('fields' in field) {
        compareList(
            list(field['fields']),
            entry['fields'],
            `${where}.fields`,
            errors
        );
    }
    const child = field['field'];
    if (isObject(child) && 'field' in entry) {
        compareEntry(child, entry['field'], `${where}.field`, errors);
    }
    if (isSelect) {
        const options = list(entry['options']);
        if (options.length !== list(field['options']).length) {
            errors.push(`${where}: has another number of options`);
        }
        options.forEach((option, index) => {
            const onlyLabel =
                isObject(option) &&
                typeof option['label'] === 'string' &&
                Object.keys(option).length === 1;
            if (!onlyLabel) {
                errors.push(
                    `${where}.options[${index}]: needs a "label" and no more`
                );
            }
        });
    }
}

function compareList(
    fields: unknown[],
    entries: unknown,
    where: string,
    errors: string[]
): void {
    if (!Array.isArray(entries) || entries.length !== fields.length) {
        errors.push(`${where}: must have ${fields.length} entries`);
        return;
    }
    fields.forEach((field, index) => {
        if (isObject(field)) {
            compareEntry(field, entries[index], `${where}[${index}]`, errors);
        }
    });
}

function checkLanguages(
    directory: string,
    semantics: unknown,
    name: string
): string[] {
    const errors: string[] = [];
    const folder = path.join(directory, 'language');
    const present = existsSync(folder) ? readdirSync(folder) : [];
    const files = present.filter((file) => languageFile.test(file));
    // Other hidden files, such as those of the system, are never packed
    const strays = present.filter(
        (file) => !languageFile.test(file) && !file.startsWith('.')
    );
    for (const file of strays) {
        errors.push(`${name}/${file}: H5P doesn't accept this file name`);
    }
    // Editor widgets have no semantics; their texts are compared with the English ones
    const widget = !existsSync(path.join(directory, 'semantics.json'));
    const english = !widget
        ? undefined
        : files.length > 0 &&
          readJson(path.join(folder, 'en.json'), errors, `${name}/en.json`);
    for (const file of files) {
        const where = `${name}/${file}`;
        const content = readJson(path.join(folder, file), errors, where);
        if (content === undefined) {
            continue;
        }
        const texts = isObject(content) ? content : {};
        if (Array.isArray(semantics)) {
            compareList(semantics, texts['semantics'], where, errors);
        } else if (isObject(english)) {
            const keys = (value: unknown) =>
                Object.keys(isObject(value) ? value : {})
                    .sort()
                    .join();
            if (
                keys(texts['libraryStrings']) !==
                keys(english['libraryStrings'])
            ) {
                errors.push(`${where}: has other texts than en.json`);
            }
        }
    }
    return errors;
}

function folderName(library: Json): string {
    return `${library['machineName']}-${library['majorVersion']}.${library['minorVersion']}`;
}

function inspect(directories: string[]) {
    const errors: string[] = [];
    const libraries = directories.flatMap((directory) => {
        const name = path.basename(directory);
        const json = readJson(
            path.join(directory, 'library.json'),
            errors,
            `${name}/library.json`
        );
        if (!isObject(json)) {
            if (json !== undefined) {
                errors.push(`${name}/library.json: must be an object`);
            }
            return [];
        }
        errors.push(
            ...checkLibraryJson(directory, json, `${name}/library.json`)
        );

        const file = path.join(directory, 'semantics.json');
        let semantics: unknown;
        if (existsSync(file) || json['runnable'] === 1) {
            semantics = readJson(file, errors, `${name}/semantics.json`);
            if (Array.isArray(semantics)) {
                checkFields(semantics, `${name}/semantics.json`, errors);
            } else if (semantics !== undefined) {
                errors.push(`${name}/semantics.json: must be a list`);
            }
        }
        errors.push(
            ...checkLanguages(directory, semantics, `${name}/language`)
        );
        return [{ directory, name, json }];
    });

    // Libraries that are packed together must ask for each other's versions
    for (const { name, json } of libraries) {
        for (const dependency of [
            ...list(json['preloadedDependencies']),
            ...list(json['editorDependencies'])
        ].filter(isObject)) {
            const wanted = folderName(dependency);
            const packed = libraries.find(
                (other) =>
                    other.json['machineName'] === dependency['machineName']
            );
            if (packed && folderName(packed.json) !== wanted) {
                errors.push(
                    `${name}/library.json: asks for ${wanted.replace('-', ' ')}, ` +
                        `but ${folderName(packed.json).replace('-', ' ')} is packed`
                );
            }
        }
    }
    return { errors, libraries };
}

export function checkLibraries(directories: string[]): string[] {
    return inspect(directories).errors;
}

export function packLibraries(directories: string[], target: string): void {
    const { errors, libraries } = inspect(directories);
    if (errors.length > 0) {
        throw new Error(errors.join('\n'));
    }
    const entries: Record<string, Uint8Array> = {};
    for (const { directory, json } of libraries) {
        const folder = path.join(directory, 'language');
        const files = [
            'library.json',
            ...conventionalFiles,
            ...(existsSync(folder) ? readdirSync(folder) : [])
                .filter((file) => !file.startsWith('.'))
                .map((file) => `language/${file}`),
            ...assets(json)
        ];
        for (const file of files) {
            if (existsSync(path.join(directory, file))) {
                entries[`${folderName(json)}/${path.posix.normalize(file)}`] =
                    readFileSync(path.join(directory, file));
            }
        }
    }
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, zipSync(entries));
}
