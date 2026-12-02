import { fetchReadmeIntro, repoUrl, webUrl } from './project-readme.mjs';

const projectFile = new URL('../data/projects.json', import.meta.url);
const readmes = new Map();
const homepages = new Map();
let projectData;

export function projectLiveUrl(homepage, code) {
    const url = webUrl(homepage);
    return url.replace(/\/$/, '').toLowerCase() === code.toLowerCase() ? '' : url;
}

export function visitProjectHomepage(repo) {
    const key = repo.toLowerCase();
    if (!homepages.has(key)) {
        const code = repoUrl(repo);
        if (!code) return Promise.resolve(undefined);
        const path = repo.split('/').map(encodeURIComponent).join('/');
        homepages.set(key, fetch(`https://api.github.com/repos/${path}`, { signal: AbortSignal.timeout(4500) })
            .then(async response => {
                if (!response.ok) return undefined;
                const { homepage } = await response.json();
                return projectLiveUrl(homepage, code);
            })
            .catch(() => undefined));
    }
    return homepages.get(key);
}

export function loadProjectData() {
    projectData ??= fetch(projectFile, { signal: AbortSignal.timeout(4500) })
        .then(response => {
            if (!response.ok) return [];
            return response.json();
        })
        .then(projects => new Map((Array.isArray(projects) ? projects : [])
            .filter(project => repoUrl(project.repo))
            .map(project => [project.repo.toLowerCase(), project])))
        .catch(() => new Map());
    return projectData;
}

export function visitReadmeIntro(repo) {
    const normalized = repo.toLowerCase();
    if (!readmes.has(normalized)) {
        const key = 'portfolio-readme-v1:' + normalized;
        readmes.set(normalized, (async () => {
            try {
                const cached = sessionStorage.getItem(key);
                if (cached !== null) return cached;
            } catch { /* The in-memory cache still works. */ }

            const intro = await fetchReadmeIntro(repo);
            try {
                sessionStorage.setItem(key, intro);
            } catch { /* The in-memory cache still works. */ }
            return intro;
        })());
    }
    return readmes.get(normalized);
}
