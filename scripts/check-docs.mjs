/**
 * Checks agent files and docs. Adapted from check-agent-files.ts in
 * h5p-nodejs-library.
 *
 * - CLAUDE.md imports AGENTS.md; skills are valid, listed and linked.
 * - Relative links in Markdown files lead to existing files.
 * - Requirement ids are unique, and ids used elsewhere exist.
 * - Every decision is in the index with the same status.
 *
 * Usage: node scripts/check-docs.mjs [root directory]
 */
import {
    existsSync,
    lstatSync,
    readFileSync,
    readdirSync,
    readlinkSync
} from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? '.');
const errors = [];
const read = (file) => readFileSync(path.join(root, file), 'utf-8');
const list = (dir) =>
    existsSync(path.join(root, dir)) ? readdirSync(path.join(root, dir)) : [];

// Skills
const productTerms =
    /\$ARGUMENTS|subagent_type|\b(SendMessage|WebSearch|WebFetch|AskUserQuestion|TodoWrite)\b|\.claude\/|CLAUDE\.md/;
const agentsMd = read('AGENTS.md');
if (!/^@AGENTS\.md$/m.test(read('CLAUDE.md'))) {
    errors.push('CLAUDE.md: must contain the line "@AGENTS.md"');
}
const skills = list('.agents/skills');
for (const skill of skills) {
    const file = `.agents/skills/${skill}/SKILL.md`;
    if (!existsSync(path.join(root, file))) {
        errors.push(`${file}: missing`);
        continue;
    }
    const text = read(file);
    const head = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? '';
    if (/^name: (.*)$/m.exec(head)?.[1] !== skill) {
        errors.push(`${file}: "name" must be "${skill}"`);
    }
    const description = /^description: (.*)$/m.exec(head)?.[1] ?? '';
    if (
        !description ||
        description.length > 1024 ||
        /: | #/.test(description)
    ) {
        errors.push(
            `${file}: "description" is missing, too long or needs quotes`
        );
    }
    const term = productTerms.exec(text);
    if (term) {
        errors.push(`${file}: "${term[0]}" is specific to one agent`);
    }
    if (!agentsMd.includes(`- \`${skill}\`:`)) {
        errors.push(`AGENTS.md: skill "${skill}" isn't listed`);
    }
    const link = path.join(root, '.claude/skills', skill);
    const target = `../../.agents/skills/${skill}`;
    const isLink =
        list('.claude/skills').includes(skill) &&
        lstatSync(link).isSymbolicLink();
    if (!isLink || readlinkSync(link) !== target) {
        errors.push(`.claude/skills/${skill}: must be a symlink to ${target}`);
    }
}
for (const name of list('.claude/skills')) {
    if (!skills.includes(name)) {
        errors.push(
            `.claude/skills/${name}: has no counterpart in .agents/skills`
        );
    }
}

// Links and requirement ids
const markdown = [
    'AGENTS.md',
    ...readdirSync(path.join(root, 'docs'), { recursive: true })
        .filter((file) => file.endsWith('.md'))
        .map((file) => path.join('docs', file))
];
const defined = [
    ...read('docs/REQUIREMENTS.md').matchAll(/^### (REQ-[A-Z0-9]+-\d+)/gm)
].map((match) => match[1]);
for (const id of new Set(
    defined.filter((id, index) => defined.indexOf(id) !== index)
)) {
    errors.push(`docs/REQUIREMENTS.md: ${id} is defined twice`);
}
for (const file of markdown) {
    const text = read(file);
    for (const [, target] of text.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
        if (
            !/^[a-z]+:/.test(target) &&
            !existsSync(path.join(root, path.dirname(file), target))
        ) {
            errors.push(`${file}: broken link ${target}`);
        }
    }
    for (const [id] of text.matchAll(/REQ-[A-Z0-9]+-\d+/g)) {
        if (!defined.includes(id)) {
            errors.push(`${file}: ${id} doesn't exist`);
        }
    }
}

// Decisions
const index = read('docs/decisions/README.md');
for (const file of list('docs/decisions').filter((name) =>
    /^\d{4}-/.test(name)
)) {
    const status = /^Status: (\w+)/m.exec(read(`docs/decisions/${file}`))?.[1];
    const row = index.split('\n').find((line) => line.includes(`(${file})`));
    if (!row) {
        errors.push(`docs/decisions/README.md: ${file} isn't listed`);
    } else if (!status || !row.includes(`| ${status}`)) {
        errors.push(`docs/decisions/${file}: status differs from the index`);
    }
}

if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exit(1);
}
console.log(
    `Docs are fine (${skills.length} skills, ${defined.length} requirements).`
);
