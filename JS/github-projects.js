const githubApi = 'https://api.github.com';
const introLength = 280;
const bundledPins = new URL('../data/pinned-repositories.json', import.meta.url);
const repositoryName = /^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/;

async function githubRequest(path, accept = 'application/vnd.github+json') {
    const response = await fetch(githubApi + path, {
        headers: { Accept: accept },
        signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    return response;
}

async function readPins(url, account) {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Pinned repository data returned ${response.status}`);
    const { account: profile, projects } = await response.json();
    if (profile !== account || !Array.isArray(projects) ||
        projects.some(project => !repositoryName.test(project?.fullName))) {
        throw new Error('Invalid pinned repository data');
    }
    return projects;
}

function readmeIntroduction(html) {
    const template = document.createElement('template');
    template.innerHTML = html;

    // Extract plain text from an inert template. GitHub's markup stays out of the page.
    for (const paragraph of template.content.querySelectorAll('p')) {
        if (paragraph.closest('li, table, blockquote, details')) continue;

        const text = paragraph.textContent.replace(/\s+/g, ' ').trim();
        if (!text || Array.from(paragraph.childNodes).every(node =>
            !node.textContent.trim() || node.nodeName === 'A'
        )) continue;

        if (text.length <= introLength) return text;
        const excerpt = text.slice(0, introLength);
        return `${excerpt.replace(/\s+\S*$/, '') || excerpt}…`;
    }
    return '';
}

async function describeRepository(repository) {
    const [owner, name] = repository.fullName.split('/');
    const path = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/readme`;
    let introduction = '';

    try {
        const response = await githubRequest(path, 'application/vnd.github.html+json');
        introduction = readmeIntroduction(await response.text());
    } catch {
        // Repositories may omit a README or restrict access to it.
    }

    return {
        fullName: repository.fullName,
        name,
        url: `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`,
        language: repository.language,
        description: introduction || repository.description || '',
        homepage: repository.homepage
    };
}

export async function loadGithubProjects(account, useBundledPins = true) {
    // Read the branch directly so data-only sync commits do not need a Pages rebuild.
    const livePins = `https://raw.githubusercontent.com/${encodeURIComponent(account)}/Londeka-portfolio/gh-pages/data/pinned-repositories.json`;
    const repositories = await readPins(livePins, account).catch(error => {
        if (!useBundledPins) throw error;
        return readPins(bundledPins, account);
    });

    return Promise.all(repositories.map(describeRepository));
}
