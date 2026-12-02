import { repoUrl } from './project-readme.mjs';

const bundledPins = new URL('../data/pinned-repositories.json', import.meta.url);

async function readPins(url, account) {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Pinned repository data returned ${response.status}`);
    const { account: profile, projects } = await response.json();
    if (profile !== account || !Array.isArray(projects) || projects.some(project => !repoUrl(project?.fullName))) {
        throw new Error('Invalid pinned repository data');
    }
    return projects;
}

export async function loadGithubProjects(account, useBundledPins = true) {
    const livePins = `https://raw.githubusercontent.com/${encodeURIComponent(account)}/Londeka-portfolio/gh-pages/data/pinned-repositories.json`;
    return readPins(livePins, account).catch(error => {
        if (!useBundledPins) throw error;
        return readPins(bundledPins, account);
    });
}
