import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fetchReadmeIntro, repoUrl } from '../JS/project-readme.mjs';

// Edit the project list in data/projects.config.json, then run:
// node scripts/generate-projects.mjs [input.json] [output.json]
const input = process.argv[2] ? resolve(process.argv[2]) : new URL('../data/projects.config.json', import.meta.url);
const output = process.argv[3] ? resolve(process.argv[3]) : new URL('../data/projects.json', import.meta.url);
const configuration = JSON.parse(await readFile(input, 'utf8'));
const previous = JSON.parse(await readFile(output, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return '[]';
    throw error;
}));
const previousIntros = new Map(previous.map(project => [project.repo.toLowerCase(), project.intro]));

if (!Array.isArray(configuration) || configuration.some(project => !repoUrl(project?.repo))) {
    throw new Error('Expected an array of projects with owner/repository names.');
}

const projects = [];
for (const project of configuration) {
    const { repo, name, intro, stack, live, order, problem, role, image, sourceNote, private: isPrivate = false } = project;
    const fetched = isPrivate ? '' : await fetchReadmeIntro(repo);
    if (!fetched && !isPrivate) console.log(`${repo} uses a local introduction.`);
    projects.push({
        name,
        intro: isPrivate ? intro || '' : fetched || previousIntros.get(repo.toLowerCase()) || intro || '',
        stack,
        live,
        repo,
        order,
        problem,
        role,
        image,
        sourceNote,
        ...(isPrivate ? { private: true } : {})
    });
}

await writeFile(output, JSON.stringify(projects, null, 2) + '\n', 'utf8');
console.log(`Wrote ${projects.length} projects.`);
