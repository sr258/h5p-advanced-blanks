import { describe, expect, it } from 'vitest';
import '../src/index.ts';

describe('editor', () => {
    it('registers the widget for the H5P editor', () => {
        const editor = (
            globalThis as { H5PEditor?: { widgets: Record<string, unknown> } }
        ).H5PEditor;
        expect(editor?.widgets['advancedBlanksWysiwyg']).toBeTypeOf('function');
    });
});
