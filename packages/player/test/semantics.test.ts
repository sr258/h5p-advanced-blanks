import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    readContent,
    type StoredBehaviour,
    type StoredContent
} from '@advanced-blanks/core';

interface Field {
    name: string;
    type: string;
    default?: unknown;
    fields?: Field[];
    field?: Field;
    options?: ({ value: string } | string)[];
    tags?: string[];
}

const read = (file: string): unknown =>
    JSON.parse(
        readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf-8')
    );
const semantics = read('packages/player/semantics.json') as Field[];
/** Uses every field, and is saved by a Lumi server in packages/harness/e2e/harness.spec.ts */
const content = read('tests/content/all-fields/content.json') as StoredContent;

/** Names and types of all fields in the semantics, such as "content.blanksList[].mode" */
function fieldsOf(fields: Field[], path = ''): string[] {
    return fields.flatMap((field) => {
        const at = `${path}${field.name}`;
        return [at, ...childrenOf(field, at)];
    });
}
function childrenOf(field: Field, at: string): string[] {
    if (field.type === 'list' && field.field) {
        return childrenOf(field.field, `${at}[]`);
    }
    if (field.type !== 'group') {
        return [];
    }
    const [first, ...others] = field.fields ?? [];
    // H5P leaves out a group with only one field
    return first && others.length === 0
        ? childrenOf(first, at)
        : fieldsOf(field.fields ?? [], `${at}.`);
}
function pathsOf(value: unknown, path = ''): string[] {
    if (Array.isArray(value)) {
        return value.flatMap((entry) => pathsOf(entry, `${path}[]`));
    }
    if (typeof value !== 'object' || value === null || 'library' in value) {
        return [];
    }
    return Object.entries(value).flatMap(([name, child]) => {
        const at = path === '' ? name : `${path}.${name}`;
        return [at, ...pathsOf(child, at)];
    });
}
const sorted = (paths: string[]) => [...new Set(paths)].sort();

const defaultsOf = (fields: Field[]): object =>
    Object.fromEntries(
        fields.map((field) => [
            field.name,
            field.type === 'group'
                ? defaultsOf(field.fields ?? [])
                : field.default
        ])
    );
const behaviour = semantics.find(({ name }) => name === 'behaviour');

describe('semantics.json', () => {
    it('has the fields of the fixture with every field, and no others', () => {
        expect(sorted(pathsOf(content))).toEqual(sorted(fieldsOf(semantics)));
    });

    it('has the same defaults as the reader', () => {
        const nothing = {
            behaviour: { afterCheck: 'correct' } as StoredBehaviour
        };
        expect(readContent(nothing).behaviour).toEqual(
            defaultsOf(behaviour?.fields ?? [])
        );
    });

    it('REQ-CNT-01: allows the formatting of 1.1 and marks for passages', () => {
        const textOf = (fields: Field[]) =>
            fields
                .find(({ name }) => name === 'content')
                ?.fields?.find(({ name }) => name === 'blanksText');
        const old = textOf(read('legacy/semantics.json') as Field[]);
        const ours = textOf(semantics);
        expect(ours?.tags).toEqual([...(old?.tags ?? []), 'mark']);
        expect(ours).toMatchObject({
            font: (old as unknown as { font: object }).font
        });
    });
});

describe('the fixture with every field', () => {
    it('REQ-EDT-04: is read as it was written', () => {
        const exercise = readContent(content);
        expect(exercise).toMatchObject({
            passages: [
                'Every',
                'last year',
                'next week',
                'often',
                'one',
                'two'
            ],
            behaviour: content.behaviour,
            media: content.media,
            problems: [{ type: 'several options', entry: 4 }]
        });
        expect(exercise.blanks).toMatchObject([
            {
                mode: 'typing',
                correctAnswers: ['went', 'ran'],
                wrongAnswers: [
                    {
                        text: 'goed',
                        feedback: {
                            html: '<p>Look: <em>go, went, gone</em></p>',
                            passage: 0
                        }
                    },
                    { text: 'goes', feedback: { passage: 5 } }
                ],
                anyOtherAnswer: { html: '<p>It is an irregular verb.</p>' },
                hint: {
                    html: 'Past tense: <em>go, went, gone</em>',
                    passage: 1
                }
            },
            { mode: 'typingNumber', tolerance: 0.25 },
            { mode: 'typing', correctAnswers: ['km/h'] },
            { mode: 'selection', correctAnswers: ['three'] }
        ]);
    });
});
