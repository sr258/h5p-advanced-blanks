import { defineConfig } from 'vite';

// H5P loads plain scripts, so the result is a single non-module file
export default defineConfig({
    build: {
        lib: {
            entry: 'src/index.ts',
            formats: ['iife'],
            name: 'AdvancedBlanksPlayer',
            fileName: () => 'player.js',
            cssFileName: 'player'
        }
    }
});
