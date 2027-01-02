/**
 * Plays an exercise the way a learner does and writes down what happens. Works with every old version.
 */
import type { Locator, Page, Request, Response } from '@playwright/test';
import type { Step } from './fixtures.ts';
import { decodeText } from './text.ts';
import type { Params } from './upgrade.ts';

export interface Blank {
    value: string;
    mark: 'correct' | 'wrong' | 'try again' | 'solution' | null;
    /** The input can't be changed */
    locked: boolean;
    /** Options of a dropdown: sorted if their order is random, and only their number if they are random too */
    options?: string[] | number;
    /** The (i) button that opens the feedback can be seen */
    feedbackButton: boolean;
    /** Label of the button for the hint, if it can be used */
    hintButton: string | null;
    /** The right answer that is shown next to the learner's answer */
    solution?: string;
}

/** What doesn't change while the learner works */
export interface Exercise {
    task: string | null;
    /** HTML of the text, with a number for each blank */
    text: string;
    image?: { alt: string; canZoom: boolean };
    /** Names of the files */
    video?: string[];
    audio?: string[];
}

/** A step that wasn't possible, so nothing has changed */
export interface Skipped {
    after: Step;
    notPossible: true;
}

export interface Moment {
    after: Step | 'start';
    /** Some of the blanks are locked or don't have such an option */
    notPossible?: true;
    /** `null` if it wasn't asked for */
    score: number | null;
    maxScore: number;
    answerGiven: boolean;
    blanks: Blank[];
    /** HTML of the feedback or hint that is open */
    message: string | null;
    highlighted: string[];
    buttons: string[];
    overallFeedback: string | null;
    scoreBar: string | null;
    dialog: string | null;
    /** Number of the blank or label of the button that has the focus */
    focus: number | string | null;
    savedState: unknown;
    /** xAPI statements "answered" since the last moment, without ids, times and the learner */
    answered: unknown[];
    /** Errors in the browser since the last moment */
    errors?: string[];
}

interface Statement {
    verb: { id: string };
    object: { definition: { extensions?: Record<string, unknown> } };
    result: Record<string, unknown>;
    context?: { extensions?: unknown };
}

const field = '.h5p-text-input';

/** The exercise stops with an error before it shows anything. */
export class DoesNotStart extends Error {
    readonly errors: string[];

    constructor(errors: string[]) {
        super(`The exercise doesn't start: ${errors.join(', ')}`);
        this.errors = errors;
    }
}

/** Runs in the page */
function describe(container: Element): Exercise {
    const text = container.querySelector('.h5p-question-content');
    const copy = text?.cloneNode(true) as Element;
    copy.querySelectorAll('.blank').forEach((blank, index) =>
        blank.replaceWith(`[${index}]`)
    );
    for (const element of copy.querySelectorAll('[id]')) {
        // Some versions use random ids
        element.removeAttribute('id');
    }
    const image = container.querySelector('.h5p-question-image img');
    const files = (kind: 'video' | 'audio') =>
        [
            ...container.querySelectorAll<HTMLMediaElement | HTMLSourceElement>(
                `.h5p-question-${kind} ${kind}[src], .h5p-question-${kind} source`
            )
        ].map(({ src }) => src.split('/').pop() ?? '');
    const video = files('video');
    const audio = files('audio');
    return {
        task:
            container.querySelector('.h5p-question-introduction')?.innerHTML ??
            null,
        text: copy.innerHTML,
        ...(video.length > 0 && { video }),
        ...(audio.length > 0 && { audio }),
        ...(image && {
            image: {
                alt: image.getAttribute('alt') ?? '',
                canZoom: image.closest('.h5p-question-image-scalable') !== null
            }
        })
    };
}

/** Runs in the page */
function look(
    container: Element,
    askForScore: boolean
): Omit<Moment, 'after' | 'answered' | 'errors'> {
    const visible = (element: Element | null): element is HTMLElement =>
        element instanceof HTMLElement &&
        element.checkVisibility({ visibilityProperty: true });
    const text = (selector: string) => {
        const element = container.querySelector(selector);
        return visible(element)
            ? element.innerText.replace(/\s+/g, ' ').trim()
            : null;
    };
    const marks = {
        correct: 'correct',
        error: 'wrong',
        retry: 'try again',
        'showing-solution': 'solution'
    } as const;

    const blanks = [...container.querySelectorAll('.blank')].map((blank) => {
        const input = blank.querySelector<HTMLInputElement | HTMLSelectElement>(
            '.h5p-text-input'
        );
        const mark = (Object.keys(marks) as (keyof typeof marks)[]).find(
            (name) => blank.classList.contains(name)
        );
        const hint = blank.querySelector(
            '.h5p-tip-container button, button.joubel-tip-container'
        );
        const solution = blank.querySelector('.correct-answer');
        return {
            value:
                input instanceof HTMLSelectElement
                    ? [...input.selectedOptions]
                          .map((option) => option.value)
                          .join(' + ')
                    : (input?.value ?? ''),
            mark: mark ? marks[mark] : null,
            locked: input?.disabled ?? true,
            ...(input instanceof HTMLSelectElement && {
                options: [...input.options].map(
                    (option) => option.textContent ?? ''
                )
            }),
            feedbackButton: visible(blank.querySelector('.h5p-notification')),
            hintButton:
                visible(hint) && !hint.matches(':disabled')
                    ? (hint.getAttribute('aria-label') ??
                      hint
                          .querySelector('[aria-label]')
                          ?.getAttribute('aria-label') ??
                      '')
                    : null,
            ...(visible(solution) && { solution: solution.innerText })
        };
    });
    const buttons = [
        ...container.querySelectorAll<HTMLElement>(
            '.h5p-question-buttons button'
        )
    ].filter(visible);
    const dialog = document.querySelector(
        '.h5p-confirmation-dialog-popup:not(.hidden) .h5p-confirmation-dialog-header-text'
    );

    const active = document.activeElement;
    const blank = active?.closest('.blank');
    const instance = (
        window as unknown as {
            H5P: {
                instances: {
                    contentId: string;
                    getScore(): number;
                    getMaxScore(): number;
                    getAnswerGiven(): boolean;
                    getCurrentState(): unknown;
                }[];
            };
        }
    ).H5P.instances.find(
        ({ contentId }) =>
            String(contentId) === container.getAttribute('data-content-id')
    );
    if (!instance) {
        throw new Error('The exercise did not start');
    }
    return {
        score: askForScore ? instance.getScore() : null,
        maxScore: instance.getMaxScore(),
        answerGiven: instance.getAnswerGiven(),
        blanks,
        message:
            container.querySelector(
                '.joubel-speech-bubble.show .joubel-speech-bubble-text'
            )?.innerHTML ?? null,
        highlighted: [...container.querySelectorAll('.highlighted')].map(
            (element) => element.textContent ?? ''
        ),
        buttons: buttons.map((button) => button.innerText.trim()),
        overallFeedback: text('.h5p-question-feedback-content-text'),
        scoreBar: text('.h5p-joubelui-score-bar'),
        dialog: dialog?.textContent?.trim() ?? null,
        focus: blank
            ? [...container.querySelectorAll('.blank')].indexOf(blank)
            : active instanceof HTMLButtonElement
              ? active.innerText.trim()
              : null,
        savedState: instance.getCurrentState()
    };
}

/**
 * Opens a page of the harness with all its scripts. Chromium drops requests when the network of the computer
 * changes, for example because a container starts, so it tries again. `ready` waits for more than the page.
 */
export async function load(
    page: Page,
    url: string,
    {
        ready = async () => {},
        again = () => {}
    }: { ready?: () => Promise<void>; again?: () => void } = {}
): Promise<void> {
    for (let left = 2; ; left--) {
        const missing: string[] = [];
        const isScript = (request: Request) =>
            request.resourceType() === 'script';
        const onFailed = (request: Request) => {
            if (isScript(request)) {
                missing.push(
                    `${request.url()} (${request.failure()?.errorText})`
                );
            }
        };
        const onResponse = (response: Response) => {
            if (response.status() >= 400 && isScript(response.request())) {
                missing.push(`${response.url()} (${response.status()})`);
            }
        };
        page.on('requestfailed', onFailed);
        page.on('response', onResponse);
        try {
            await page.goto(url);
            if (missing.length === 0) {
                await ready();
            }
        } catch (error) {
            if (missing.length === 0 && !/ERR_NETWORK/.test(String(error))) {
                throw error;
            }
            missing.push((error as Error).message);
        } finally {
            page.off('requestfailed', onFailed);
            page.off('response', onResponse);
        }
        if (missing.length === 0) {
            return;
        }
        if (left === 0) {
            throw new Error(`Not loaded: ${missing.join(', ')}`);
        }
        again();
    }
}

/** Prepares a page before it is opened: the same "random" numbers each time, and a clock we control */
export async function preparePage(page: Page): Promise<void> {
    // Tall, because H5P's dialogs expect that the whole exercise can be seen
    await page.setViewportSize({ width: 1280, height: 3000 });
    await page.clock.install({ time: new Date('2027-01-01T12:00:00Z') });
    await page.clock.pauseAt(new Date('2027-01-01T12:00:01Z'));
    await page.addInitScript(() => {
        let seed = 1;
        Math.random = () => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };
    });
}

/** NDLA's versions have a setting for it, which moved into a group in 1.5. In 1.1 the order is always random. */
function hasFixedOrder(content: Params): boolean {
    const behaviour = content['behaviour'] as {
        randomAnswers?: boolean;
        selectionSettings?: { randomAnswers?: boolean };
    };
    return (
        (behaviour.selectionSettings?.randomAnswers ??
            behaviour.randomAnswers) === false
    );
}

/** Lets all animations and delays pass. Otherwise the time stands still, so nothing changes by itself. */
const settle = (page: Page) => page.clock.runFor(2000);

export class Player {
    readonly #page: Page;
    readonly #container: Locator;
    readonly #content: Params;
    readonly #randomOptions: boolean;
    readonly #askForScore: boolean;
    #errors: string[] = [];

    /**
     * `nth` is the position of the exercise on the page. 1.0 must be played without `askForScore`,
     * because there asking is the same as pressing "Check".
     */
    constructor(
        page: Page,
        content: Params,
        options: {
            nth?: number;
            randomOptions?: boolean | undefined;
            askForScore?: boolean;
        } = {}
    ) {
        this.#page = page;
        this.#container = page.locator('.h5p-content').nth(options.nth ?? 0);
        this.#content = content;
        this.#randomOptions = options.randomOptions ?? false;
        this.#askForScore = options.askForScore ?? true;
        page.on('pageerror', ({ message }) => this.#errors.push(message));
    }

    async open(url: string): Promise<void> {
        await load(this.#page, url, {
            again: () => this.#errors.splice(0)
        });
        // Playwright only clicks what stands still, and the (i) button wiggles for seconds
        await this.#page.addStyleTag({
            content: `
                * { animation: none !important; }
                /* H5P moves the focus when one of these ends, and they take real time */
                .h5p-confirmation-dialog-background,
                .h5p-confirmation-dialog-background * { transition: none !important; }
            `
        });
        try {
            await settle(this.#page);
        } catch (error) {
            // An error in a timer of the page also ends up here
            this.#errors.push(
                (error as Error).message
                    .split('\n')[0]
                    ?.replace(/^clock\.runFor: (Error: )?/, '') ?? ''
            );
        }
        const started = await this.#page.evaluate(() => {
            const { H5P } = window as unknown as {
                H5P: { instances: unknown[] };
            };
            return H5P.instances.length > 0;
        });
        if (!started) {
            throw new DoesNotStart(this.#errors.splice(0));
        }
    }

    #blank(index: number): Locator {
        return this.#container.locator('.blank').nth(index);
    }

    /** Clicks it if a learner could */
    async #click(target: Locator): Promise<boolean> {
        if (!(await target.isVisible()) || !(await target.isEnabled())) {
            return false;
        }
        if (await this.#page.locator('.joubel-speech-bubble').count()) {
            // It can cover the button. Learners click next to it to close it.
            await this.#page.mouse.click(1, 1);
            await settle(this.#page);
        }
        await target.click();
        return true;
    }

    async #type(input: Locator, text: string): Promise<void> {
        await input.selectText();
        if (text === '') {
            await input.press('Backspace');
        }
        for (const character of text) {
            await input.pressSequentially(character);
            // Learners need time to type, and some versions react to single keys
            await this.#page.clock.runFor(100);
        }
    }

    async #answer(index: number, answer: string | string[]): Promise<boolean> {
        const input = this.#blank(index).locator(field);
        if (!(await input.isVisible()) || (await input.isDisabled())) {
            return false;
        }
        await input.focus();
        if (await input.evaluate((element) => element.tagName === 'SELECT')) {
            // By position, because options can have the same text
            const texts = (await input.locator('option').allTextContents()).map(
                (text) => text.trim()
            );
            const wanted = [answer].flat().map((text) => texts.indexOf(text));
            if (wanted.includes(-1)) {
                return false;
            }
            await input.selectOption(
                wanted.map((position) => ({ index: position }))
            );
        } else {
            await this.#type(input, String(answer));
        }
        await input.blur();
        return true;
    }

    /** H5P saves the answers when the learner leaves the page, but only if they have changed */
    async #save(): Promise<void> {
        const saved = this.#page
            .waitForResponse(
                (response) =>
                    response.url().includes('/contentUserData/') &&
                    response.request().method() === 'POST'
            )
            .catch((error: Error) => error);
        const isSaving = await this.#page.evaluate(() => {
            window.dispatchEvent(new Event('pagehide'));
            const { H5P } = window as unknown as {
                H5P: { jQuery: { active: number } };
            };
            return H5P.jQuery.active > 0;
        });
        if (isSaving) {
            const result = await saved;
            if (result instanceof Error) {
                throw result;
            }
        }
    }

    /** Does a step and says whether it was possible */
    async #do(step: Step): Promise<boolean> {
        const button = (name: string) => {
            const label = decodeText(String(this.#content[name])).trim();
            // The whole text, because one label can be part of another
            return this.#container
                .locator('.h5p-question-buttons button')
                .filter({
                    hasText: new RegExp(`^\\s*${RegExp.escape(label)}\\s*$`)
                })
                .first();
        };
        const dialogButton = (name: 'confirm' | 'cancel') =>
            this.#page
                .locator(
                    '.h5p-confirmation-dialog-popup:not(.hidden) .h5p-confirmation-dialog-buttons button'
                )
                [name === 'confirm' ? 'last' : 'first']();
        switch (step) {
            case 'check':
                return this.#click(button('checkAnswer'));
            case 'solution':
                return this.#click(button('showSolutions'));
            case 'retry':
                return this.#click(button('tryAgain'));
            case 'confirm':
            case 'cancel':
                return this.#click(dialogButton(step));
            case 'reload':
                await this.#save();
                await this.open(this.#page.url());
                return true;
        }
        if ('answer' in step) {
            let possible = true;
            for (const [index, answer] of step.answer.entries()) {
                if (answer !== null) {
                    possible = (await this.#answer(index, answer)) && possible;
                }
            }
            return possible;
        }
        if ('open' in step) {
            return this.#click(
                this.#blank(step.open).locator('.h5p-notification')
            );
        }
        if ('hint' in step) {
            return this.#click(
                this.#blank(step.hint).locator(
                    '.h5p-tip-container button, button.joubel-tip-container'
                )
            );
        }
        const input = this.#blank(Object.values(step)[0] as number).locator(
            field
        );
        if (!(await input.isVisible()) || (await input.isDisabled())) {
            return false;
        }
        await input.focus();
        if ('enter' in step) {
            if (step.text !== undefined) {
                await this.#type(input, step.text);
            }
            await input.press('Enter');
        } else if ('escape' in step) {
            await input.press('Escape');
        }
        return true;
    }

    /** Describes what a learner and the platform get now */
    async look(after: Moment['after']): Promise<Moment> {
        const answered = await this.#page.evaluate(() => {
            const { statements } = window as unknown as {
                statements: Statement[];
            };
            return statements
                .splice(0)
                .filter(({ verb }) => verb.id.endsWith('/answered'))
                .map(({ object, result, context }) => {
                    delete result['duration'];
                    delete object.definition.extensions?.[
                        'http://h5p.org/x-api/h5p-local-content-id'
                    ];
                    return {
                        result,
                        definition: object.definition,
                        ...(context?.extensions !== undefined && {
                            extensions: context.extensions
                        })
                    };
                });
        });
        const now = await this.#container.evaluate(look, this.#askForScore);
        for (const blank of now.blanks) {
            if (!Array.isArray(blank.options)) {
                continue;
            }
            if (this.#randomOptions) {
                blank.options = blank.options.length;
            } else if (!hasFixedOrder(this.#content)) {
                blank.options.sort();
            }
        }
        const errors = this.#errors.splice(0);
        return {
            after,
            ...now,
            answered,
            ...(errors.length > 0 && { errors })
        };
    }

    async describe(): Promise<Exercise> {
        return this.#container.evaluate(describe);
    }

    /** Plays the steps and returns how it looks at the start and after each step */
    async play(steps: Step[]): Promise<(Moment | Skipped)[]> {
        const moments: (Moment | Skipped)[] = [];
        let last = await this.look('start');
        moments.push(last);
        for (const step of steps) {
            const possible = await this.#do(step);
            await settle(this.#page);
            const now = await this.look(step);
            const changed =
                JSON.stringify({ ...now, after: null }) !==
                JSON.stringify({ ...last, after: null, answered: [] });
            if (possible) {
                moments.push(now);
            } else {
                moments.push(
                    changed
                        ? { ...now, notPossible: true }
                        : { after: step, notPossible: true }
                );
            }
            last = now;
        }
        return moments;
    }
}
