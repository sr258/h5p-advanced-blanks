/**
 * Content as H5P stores it, in our format (2.20). See docs/architecture/content-format.md.
 * packages/player/semantics.json describes the same.
 */

export const exerciseModes = [
    'typing',
    'typingNumber',
    'selection',
    'selectionMultiple'
] as const;
export const blankModes = ['global', ...exerciseModes] as const;
export type BlankMode = (typeof blankModes)[number];

export interface StoredAnswer {
    /** Plain text, with special characters as HTML. A wrong answer without text stands for any other answer. */
    text: string;
    isCorrect: boolean;
    optionsIncorrect?: {
        /** HTML */
        incorrectAnswerFeedback?: string;
        showHighlight?: boolean;
        /** Position of the passage: -1 is the nearest before the blank, 1 after it */
        highlight?: number;
    };
}

export interface StoredBlank {
    mode: BlankMode;
    hint?: string;
    /** Like `highlight` */
    hintHighlight?: number;
    /** Only for numbers */
    tolerance?: number;
    alternativesList: StoredAnswer[];
}

export interface StoredSnippet {
    snippetName: string;
    /** HTML */
    snippetText: string;
}

export interface StoredBehaviour {
    mode: (typeof exerciseModes)[number];
    selectionSettings: {
        /** Options are the wrong answers of the blank, or the correct answers of all blanks */
        selectAlternatives: 'alternatives' | 'all';
        randomAnswers: boolean;
        /** 0 is no limit */
        selectAlternativeRestriction: number;
    };
    typingSettings: {
        spellingErrorBehaviour: 'accept' | 'warn' | 'mistake';
        caseSensitive: boolean;
    };
    autoCheck: boolean;
    /** Always there in our format, and unknown to older versions */
    afterCheck: 'correct' | 'lock';
    onlyFirstAnswerCounts: boolean;
    enableSolutionsButton: boolean;
    showSolutionsRequiresInput: boolean;
    enableRetry: boolean;
    hideRetryAfterFullScore: boolean;
    enableCheckButton: boolean;
    confirmCheckDialog: boolean;
    confirmRetryDialog: boolean;
}

export interface StoredContent {
    media: {
        type?: { library: string; [key: string]: unknown };
        disableImageZooming: boolean;
    };
    content: {
        /** HTML */
        task: string;
        /** HTML. Three or more underscores are a gap, `<mark>` is a passage. */
        blanksText: string;
        /** The n-th entry belongs to the n-th gap */
        blanksList: StoredBlank[];
    };
    snippets: StoredSnippet[];
    behaviour: StoredBehaviour;
    /** Labels and overall feedback, which are the same in all versions */
    [key: string]: unknown;
}
