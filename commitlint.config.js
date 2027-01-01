const conventional = require('@commitlint/config-conventional');

// Rules that are set here replace the ones of the extended configuration, so
// that the default types must be repeated.
const [level, applicable, types] = (conventional.default ?? conventional).rules[
    'type-enum'
];

module.exports = {
    extends: ['@commitlint/config-conventional'],
    rules: {
        'footer-max-line-length': [2, 'always', 250],
        // agents: instructions, skills and configuration for coding agents
        'type-enum': [level, applicable, [...types, 'agents']]
    }
};
