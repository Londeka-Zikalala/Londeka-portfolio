import { loadGithubProjects } from './github-projects.js';

const cacheDuration = 30 * 60 * 1000;

function readCache(key) {
    try {
        const cache = JSON.parse(localStorage.getItem(key));
        return Array.isArray(cache?.projects) && cache.projects.length ? cache : null;
    } catch {
        return null;
    }
}

function saveCache(key, projects) {
    try {
        localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), projects }));
    } catch {
        // The Projects section also works with browser storage disabled.
    }
}

function homepageUrl(value) {
    if (!value) return null;
    try {
        const url = new URL(value.trim());
        return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
}

export async function initProjects() {
    const view = document.querySelector('.projects-repo-view[data-github-account]');
    if (!view) return;

    const account = view.dataset.githubAccount;
    const list = view.querySelector('.repo-file-list');
    const count = view.querySelector('.repo-count');
    const template = document.getElementById('repo-project-template');
    const key = `portfolio-github-projects-v1:${account}`;
    const cached = readCache(key);

    function render(projects) {
        const openProject = list.querySelector('details[open]')?.dataset.repository;
        const cards = projects.map(project => {
            const card = template.content.firstElementChild.cloneNode(true);
            card.dataset.repository = project.name;
            card.querySelector('.repo-project-title').textContent = project.name;
            card.querySelector('.repo-project-meta').textContent = project.language || '';

            const introduction = card.querySelector('p');
            if (project.description) introduction.textContent = project.description;
            else introduction.remove();

            const repositoryUrl = `https://github.com/${encodeURIComponent(account)}/${encodeURIComponent(project.name)}`;
            card.querySelector('.repo-github-link').href = repositoryUrl;

            const demo = card.querySelector('.repo-demo-link');
            const url = homepageUrl(project.homepage);
            if (url && url.replace(/\/$/, '') !== repositoryUrl) demo.href = url;
            else demo.remove();

            return card;
        });

        const expanded = cards.find(card => card.dataset.repository === openProject) || cards[0];
        if (expanded) expanded.open = true;
        list.replaceChildren(...cards);
        count.textContent = `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`;
    }

    if (cached) {
        render(cached.projects);
        if (Date.now() - cached.savedAt < cacheDuration) return;
    }

    try {
        const projects = await loadGithubProjects(account);
        if (!projects.length) return;

        saveCache(key, projects);
        if (JSON.stringify(projects) !== JSON.stringify(cached?.projects)) render(projects);
    } catch {
        // Keep the latest cached projects or the static cards when GitHub is unavailable.
    }
}
