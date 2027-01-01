import { MACHINE_NAME } from '@advanced-blanks/core';
import './style.css';

/** The parts of H5P's jQuery wrapper that are used here. */
interface Container {
    addClass(name: string): unknown;
}

// Placeholder until the player is written (P3)
class AdvancedBlanks {
    attach($container: Container): void {
        $container.addClass(MACHINE_NAME.toLowerCase().replace('.', '-'));
    }
}

const scope = globalThis as { H5P?: Record<string, unknown> };
scope.H5P ??= {};
scope.H5P['AdvancedBlanks'] = AdvancedBlanks;
