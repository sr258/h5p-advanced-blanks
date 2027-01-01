/**
 * A Lumi server with old versions of Advanced Blanks. It starts empty and keeps nothing.
 */
import { createReadStream, existsSync, mkdirSync, readdirSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import {
    contentUserDataExpressRouter,
    h5pAjaxExpressRouter
} from '@lumieducation/h5p-express';
import {
    escapeHtml,
    fs as createEditor,
    fsImplementations,
    H5PConfig,
    H5PPlayer,
    serializeForInlineScript,
    type IContentMetadata,
    type IPlayerModel,
    type IUser
} from '@lumieducation/h5p-server';
import express, { type Request } from 'express';
import fileUpload from 'express-fileupload';
import {
    fixtureNames,
    playableIn,
    readFixture,
    type Fixture
} from './fixtures.ts';
import {
    provideAll,
    references,
    versions as allVersions,
    type Version
} from './references.ts';
import { removeFolder, temporaryFolder } from './temporary.ts';
import { minorOf, pinnedFolder, upgrade, type Params } from './upgrade.ts';

const user: IUser = {
    id: '1',
    name: 'Harness',
    email: 'harness@example.com',
    type: 'local'
};

export interface Harness {
    url: string;
    /** Stores content and returns its id. `library` is for example "H5P.AdvancedBlanks 1.1". */
    add(params: Params, library: string, files?: string): Promise<string>;
    /** Stores a fixture, upgraded to a version */
    addFixture(fixture: Fixture, version: Version): Promise<string>;
    /** Installs the libraries of an .h5p file and returns their names and versions */
    install(file: string): Promise<string[]>;
    close(): Promise<void>;
}

/** Shows the exercise like most platforms: in a frame that is as tall as its content. Dialogs need that. */
const framed = (address: string) => `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Advanced Blanks harness</title>
<style>body { margin: 1rem; } iframe { border: 0; width: 100%; }</style></head>
<body>
<iframe src="${escapeHtml(address)}" title="Exercise"></iframe>
<script>
const frame = document.querySelector('iframe');
frame.addEventListener('load', () => {
    const exercises = [...frame.contentDocument.querySelectorAll('.h5p-content')];
    const grow = new ResizeObserver(() => {
        frame.style.height = exercises.at(-1).getBoundingClientRect().bottom + 'px';
    });
    exercises.forEach((exercise) => grow.observe(exercise));
});
</script>
</body>
</html>`;

/** Like Lumi's own page, but for several exercises, and without waiting for anything else. */
function page(models: IPlayerModel[]): string {
    const all = (key: 'styles' | 'scripts') => [
        ...new Set(models.flatMap((model) => model[key]))
    ];
    const integration = {
        ...models[0]?.integration,
        contents: Object.assign(
            {},
            ...models.map((model) => model.integration.contents)
        )
    };
    return `<!doctype html>
<html class="h5p-iframe" lang="en">
<head>
<meta charset="utf-8">
<title>Advanced Blanks harness</title>
<script>window.H5PIntegration = ${serializeForInlineScript(integration)};</script>
${all('styles')
    .map((file) => `<link rel="stylesheet" href="${escapeHtml(file)}">`)
    .join('\n')}
${all('scripts')
    .map((file) => `<script src="${escapeHtml(file)}"></script>`)
    .join('\n')}
<script>
// Before the exercise starts, so that nothing it sends is missed
window.statements = [];
H5P.externalDispatcher.on('xAPI', (event) => window.statements.push(JSON.parse(JSON.stringify(event.data.statement))));
</script>
</head>
<body>
${models
    .map(
        ({ contentId }) =>
            `<div class="h5p-content" data-content-id="${escapeHtml(String(contentId))}"></div>`
    )
    .join('\n')}
</body>
</html>`;
}

function overview(versions: Version[]): string {
    const rows = fixtureNames().map((name) => {
        const fixture = readFixture(name);
        const cells = versions.map((version) =>
            playableIn(fixture.format).includes(version)
                ? `<td><a href="/fixture/${name}/${version}/play">play</a> <a href="/fixture/${name}/${version}/edit">edit</a></td>`
                : '<td>–</td>'
        );
        return `<tr><th scope="row">${name}</th>${cells.join('')}<td>${escapeHtml(fixture.shows)}</td></tr>`;
    });
    return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Advanced Blanks harness</title>
<style>
body { font: 16px/1.5 system-ui, sans-serif; margin: 2rem; }
th, td { padding: .25rem .75rem; text-align: left; border-bottom: 1px solid #ccc; }
</style></head>
<body>
<h1>Advanced Blanks harness</h1>
${
    versions.length > 1
        ? '<p>The editor upgrades content to the newest version that is installed. To edit with an old one, start with <code>--only 1.1.0</code>.</p>'
        : ''
}
<table>
<thead><tr><th scope="col">Fixture</th>${versions.map((version) => `<th scope="col">${version}</th>`).join('')}<th scope="col">Shows</th></tr></thead>
<tbody>${rows.join('\n')}</tbody>
</table>
</body>
</html>`;
}

export async function startHarness(
    options: { versions?: Version[]; port?: number } = {}
): Promise<Harness> {
    await provideAll();
    const data = temporaryFolder('h5p-harness-');
    try {
        return await start(data, options.versions ?? allVersions, options.port);
    } catch (error) {
        removeFolder(data);
        throw error;
    }
}

async function start(
    data: string,
    versions: Version[],
    port = 0
): Promise<Harness> {
    const folder = (name: string) => {
        mkdirSync(path.join(data, name));
        return path.join(data, name);
    };
    const config = new H5PConfig(undefined, {
        contentHubEnabled: false,
        // Only leaving the page saves the answers, so nothing depends on time
        contentUserStateSaveInterval: 3_600_000,
        contentUserDataUrl: '/contentUserData',
        fetchingDisabled: 1,
        sendUsageStatistics: false,
        setFinishedEnabled: false
    });
    const userData = new fsImplementations.FileContentUserDataStorage(
        folder('user-data')
    );
    const editor = createEditor(
        config,
        folder('libraries'),
        folder('temporary'),
        folder('content'),
        userData
    );
    const player = new H5PPlayer(
        editor.libraryStorage,
        editor.contentStorage,
        config,
        undefined,
        undefined,
        undefined,
        undefined,
        userData
    ).setRenderer((model) => model);

    for (const name of Object.keys(references.libraries)) {
        await editor.libraryManager.installFromDirectory(
            pinnedFolder('libraries', name)
        );
    }
    for (const version of versions) {
        await editor.libraryManager.installFromDirectory(
            pinnedFolder('versions', version)
        );
    }

    const add: Harness['add'] = async (params, library, files) => {
        const metadata = {
            title: 'Harness',
            language: 'en',
            defaultLanguage: 'en',
            license: 'U',
            mainLibrary: library.split(' ')[0],
            embedTypes: ['div'],
            preloadedDependencies: []
        } as unknown as IContentMetadata;
        const id = await editor.saveOrUpdateContent(
            // Lumi accepts a missing id for new content, its type doesn't
            undefined as unknown as string,
            structuredClone(params),
            metadata,
            library,
            user
        );
        // Saving decodes &#039; and the like, but content of other platforms has it
        await editor.contentManager.createOrUpdateContent(
            await editor.contentManager.getContentMetadata(id, user),
            params,
            user,
            id
        );
        for (const file of files && existsSync(files)
            ? readdirSync(files, { recursive: true, withFileTypes: true })
            : []) {
            const full = path.join(file.parentPath, file.name);
            const name = path.relative(files ?? '', full);
            if (file.isFile() && name.includes(path.sep)) {
                await editor.contentManager.addContentFile(
                    id,
                    name.replaceAll(path.sep, '/'),
                    createReadStream(full),
                    user
                );
            }
        }
        return String(id);
    };
    const addFixture: Harness['addFixture'] = async (fixture, version) =>
        add(
            await upgrade(fixture.content, fixture.format, version),
            `H5P.AdvancedBlanks ${minorOf(version)}`,
            fixture.folder
        );

    const app = express();
    app.use(express.json({ limit: '50mb' }));
    app.use(express.urlencoded({ extended: true }));
    app.use(fileUpload());
    app.use((request, _response, next) => {
        (request as Request & { user: IUser }).user = user;
        next();
    });
    app.use(
        config.contentUserDataUrl,
        contentUserDataExpressRouter(editor.contentUserDataManager, config)
    );
    app.get(
        `${config.baseUrl}${config.paramsUrl}/:id`,
        async ({ params }, response) => {
            const content = await editor.getContent(params.id, user);
            response.json({
                h5p: content.h5p,
                library: content.library,
                params: {
                    metadata: content.params.metadata,
                    params: content.params.params
                }
            });
        }
    );
    app.use(
        config.baseUrl,
        h5pAjaxExpressRouter(
            editor,
            pinnedFolder('core', 'core'),
            pinnedFolder('core', 'editor'),
            undefined,
            'en'
        )
    );
    // Several ids, separated by commas, are shown on one page
    app.get('/exercise/:ids', async ({ params }, response) => {
        const models: IPlayerModel[] = [];
        for (const id of params.ids.split(',')) {
            models.push(await player.render(id, user, 'en'));
        }
        response.send(page(models));
    });
    app.get('/play/:ids', ({ params }, response) => {
        response.send(framed(`/exercise/${params.ids}`));
    });
    // Lumi's editor page goes here after saving
    app.get(`${config.baseUrl}${config.playUrl}/:id`, ({ params }, response) =>
        response.redirect(`/play/${params.id}`)
    );
    app.get('/edit/:id', async ({ params }, response) => {
        response.send(await editor.render(params.id, 'en', user));
    });
    app.post('/edit/:id', async ({ params, body }, response) => {
        const contentId = await editor.saveOrUpdateContent(
            params.id,
            body.params.params,
            body.params.metadata,
            body.library,
            user
        );
        // The editor page parses the answer itself, so it must arrive as text
        response.type('text').send(JSON.stringify({ contentId }));
    });
    app.get(
        '/fixture/:name/:version/:action',
        async ({ params: { name, version, action } }, response) => {
            const fixture = fixtureNames().includes(name)
                ? readFixture(name)
                : undefined;
            const known = versions.find(
                (other) =>
                    other === version &&
                    fixture &&
                    playableIn(fixture.format).includes(other)
            );
            if (!fixture || !known || !['play', 'edit'].includes(action)) {
                response
                    .status(404)
                    .send('There is no such fixture for this version');
                return;
            }
            const id = await addFixture(fixture, known);
            response.redirect(`/${action}/${id}`);
        }
    );
    app.all('/hub/:path', (_request, response) => {
        response.json({
            uuid: 'harness',
            contentTypes: [],
            // The editor reports an error for each of these that is missing
            disciplines: [],
            languages: [],
            levels: [],
            licenses: []
        });
    });
    app.get('/', (_request, response) => {
        response.send(overview(versions));
    });

    const server = app.listen(port, '127.0.0.1');
    await new Promise<void>((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
    });
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    // Lumi's editor registers at the H5P Hub and asks it for content types. Nothing may leave the machine.
    config.hubRegistrationEndpoint = `${url}/hub/sites`;
    config.hubContentTypesEndpoint = `${url}/hub/content-types`;
    config.contentHubMetadataEndpoint = `${url}/hub/metadata`;
    config.contentHubContentEndpoint = `${url}/hub/contents`;
    return {
        url,
        add,
        addFixture,
        install: async (file) =>
            (await editor.packageImporter.installLibrariesFromPackage(file))
                .filter(({ type }) => type !== 'none')
                .map(({ newVersion }) =>
                    newVersion
                        ? `${newVersion.machineName} ${newVersion.majorVersion}.${newVersion.minorVersion}`
                        : ''
                ),
        close: async () => {
            server.closeAllConnections();
            await new Promise((resolve) => server.close(resolve));
            removeFolder(data);
        }
    };
}
