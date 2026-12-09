import { loadGithubProjects } from './github-pins.js';
import { loadProjectData, projectLiveUrl } from './project-data.js';
import { repoUrl } from './project-readme.mjs';

const cacheDuration = 30 * 60 * 1000;
const featuredLimit = 4;
const reactions = ['impressed', 'excited', 'thinking'];
const placeholder = { file: 'project-preview-placeholder.svg', width: 900, height: 600 };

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
    } catch { /* Project cards also work with browser storage disabled. */ }
}

export async function initProjects() {
    const view = document.querySelector('.projects-repo-view[data-github-account]');
    if (!view) return;

    const account = view.dataset.githubAccount;
    const featured = view.querySelector('[data-featured-projects]');
    const other = view.querySelector('[data-other-projects]');
    const toggle = view.querySelector('[data-more-projects]');
    const template = document.getElementById('repo-project-template');
    const key = `portfolio-github-pins-v2:${account}`;
    const cached = readCache(key);
    other.hidden = true;
    toggle.hidden = other.childElementCount === 0;
    toggle.addEventListener('click', () => {
        other.hidden = !other.hidden;
        toggle.setAttribute('aria-expanded', String(!other.hidden));
    });

    const catalog = await loadProjectData();
    function render(projects) {
        const ranked = projects.map(project => ({
            project, metadata: catalog.get(project.fullName.toLowerCase())
        })).sort((a, b) => (a.metadata?.order ?? Infinity) - (b.metadata?.order ?? Infinity));
        const cards = ranked.map(({ project, metadata }, index) => {
            const card = template.content.firstElementChild.cloneNode(true);
            const repo = project.fullName;
            const url = repoUrl(repo);
            const name = metadata?.name || repo.split('/')[1];
            const stack = metadata?.stack || (project.language ? [project.language] : []);
            const live = projectLiveUrl(project.homepage, url);
            const title = card.querySelector('.project-title');
            card.dataset.reaction = reactions[index % reactions.length];
            Object.assign(title.dataset, {
                repo, name, live, stack: stack.join(','), intro: metadata?.intro || project.description || ''
            });
            if (metadata?.private) title.dataset.private = 'true';
            title.href = url;
            title.textContent = name;
            title.setAttribute('aria-label', `${name}, project details`);

            const image = card.querySelector('img');
            const preview = metadata?.image || placeholder;
            image.src = './images-and-files/' + encodeURIComponent(preview.file);
            image.width = preview.width;
            image.height = preview.height;
            image.alt = preview.alt || '';
            const problem = card.querySelector('.project-problem');
            problem.textContent = metadata?.problem || project.description || '';
            problem.hidden = !problem.textContent;
            const role = card.querySelector('.project-role');
            role.hidden = !metadata?.role;
            role.querySelector('span').textContent = metadata?.role || '';
            const sourceNote = card.querySelector('.project-source');
            if (metadata?.sourceNote) {
                sourceNote.hidden = false;
                sourceNote.textContent = metadata.sourceNote;
            }
            const tags = card.querySelector('.project-stack');
            tags.hidden = !stack.length;
            tags.replaceChildren(...stack.map(value => {
                const tag = document.createElement('li');
                tag.textContent = value;
                return tag;
            }));
            const demo = card.querySelector('[data-card-live]');
            demo.hidden = !live;
            card.querySelector('[data-card-no-live]').hidden = Boolean(live);
            if (live) {
                demo.href = live;
                demo.setAttribute('aria-label', `${name}, live demo`);
            }
            const code = card.querySelector('[data-card-code]');
            code.href = url;
            code.setAttribute('aria-label', `${name}, view code`);
            return card;
        });
        featured.replaceChildren(...cards.slice(0, featuredLimit));
        other.replaceChildren(...cards.slice(featuredLimit));
        toggle.hidden = other.childElementCount === 0;
    }

    const canRender = () => !view.contains(document.activeElement) &&
        !document.querySelector('[data-project-panel]:not([hidden])');
    if (cached?.projects.length && canRender()) {
        render(cached.projects);
        if (Date.now() - cached.savedAt < cacheDuration) return;
    }

    try {
        const projects = await loadGithubProjects(account, !cached?.projects.length);
        if (!projects.length) return;
        saveCache(key, projects);
        if (canRender() && JSON.stringify(projects) !== JSON.stringify(cached?.projects)) render(projects);
    } catch { /* Keep the cached pins or the cards in the HTML. */ }
}
