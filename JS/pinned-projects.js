import { loadGithubProjects } from './github-pins.js';
import { loadProjectData, projectLiveUrl } from './project-data.js';
import { repoUrl } from './project-readme.mjs';

const cacheDuration = 30 * 60 * 1000;
// Pins react in profile order: happy, surprised, thinking, then repeat.
const projectReactions = ['impressed', 'excited', 'thinking'];

function readCache(key) {
    try {
        const cache = JSON.parse(localStorage.getItem(key));
        return Array.isArray(cache?.projects) ? cache : null;
    } catch {
        return null;
    }
}

function saveCache(key, projects) {
    try {
        localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), projects }));
    } catch { /* The Projects section also works with browser storage disabled. */ }
}

export async function initProjects() {
    const view = document.querySelector('.projects-repo-view[data-github-account]');
    if (!view) return;

    const account = view.dataset.githubAccount;
    const list = view.querySelector('.repo-file-list');
    const count = view.querySelector('.repo-count');
    const template = document.getElementById('repo-project-template');
    const key = `portfolio-github-pins-v2:${account}`;
    const cached = readCache(key);
    const catalog = await loadProjectData();

    function render(projects) {
        const cards = projects.map((project, index) => {
            const card = template.content.firstElementChild.cloneNode(true);
            const repo = project.fullName;
            const url = repoUrl(repo);
            const metadata = catalog.get(repo.toLowerCase());
            const name = metadata?.name || repo.split('/')[1];
            const stack = metadata?.stack || (project.language ? [project.language] : []);
            Object.assign(card.dataset, {
                repo, name, live: projectLiveUrl(project.homepage, url),
                stack: stack.join(','),
                intro: metadata?.intro || project.description || '',
                reaction: projectReactions[index % projectReactions.length]
            });
            if (metadata?.private) card.dataset.private = 'true';
            card.href = url;
            card.querySelector('.repo-project-title').textContent = name;
            card.querySelector('.repo-project-meta').textContent = stack[0] || '';
            return card;
        });
        list.replaceChildren(...cards);
        count.textContent = `${cards.length} ${cards.length === 1 ? 'project' : 'projects'}`;
    }

    if (cached && document.activeElement?.closest('.repo-file-list') == null) {
        render(cached.projects);
        if (Date.now() - cached.savedAt < cacheDuration) return;
    }

    try {
        const projects = await loadGithubProjects(account, !cached);
        saveCache(key, projects);
        // Avoid replacing a link while it is the dialog's focus return target.
        if (!document.querySelector('[data-project-panel]:not([hidden])') &&
            !list.contains(document.activeElement) &&
            JSON.stringify(projects) !== JSON.stringify(cached?.projects)) render(projects);
    } catch { /* Keep the cached pins or the links in the HTML. */ }
}
