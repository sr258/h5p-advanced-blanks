interface EditorGlobal {
    widgets: Record<string, unknown>;
}

// Placeholder until the editor is written (P4). The H5P editor calls these methods.
class AdvancedBlanksWysiwyg {
    appendTo(): void {}

    validate(): boolean {
        return true;
    }

    remove(): void {}
}

const scope = globalThis as { H5PEditor?: EditorGlobal };
scope.H5PEditor ??= { widgets: {} };
scope.H5PEditor.widgets['advancedBlanksWysiwyg'] = AdvancedBlanksWysiwyg;
