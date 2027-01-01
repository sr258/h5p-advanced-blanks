const entities: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#039;': "'",
    '&#39;': "'"
};

/** H5P stores special characters in plain texts as HTML. Learners see the characters. */
export const decodeText = (text: string): string =>
    text.replace(
        /&(amp|lt|gt|quot|#0?39);/g,
        (entity) => entities[entity] ?? entity
    );
