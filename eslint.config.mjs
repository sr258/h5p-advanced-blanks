import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
    { ignores: ['legacy/', 'tests/', '.vitest/', '**/dist/', 'out/'] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        languageOptions: { globals: globals.node },
        rules: {
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_' }
            ]
        }
    },
    {
        files: ['commitlint.config.js'],
        rules: { '@typescript-eslint/no-require-imports': 'off' }
    },
    prettier
);
