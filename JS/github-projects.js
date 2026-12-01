const githubApi = 'https://api.github.com';
const projectLimit = 5;
const pageSize = 100;
const introLength = 280;

async function githubRequest(path, accept = 'application/vnd.github+json') {
    const response = await fetch(githubApi + path, {
        headers: { Accept: accept },
        signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    return response;
}

async function listRepositories(account) {
    const repositories = [];
    for (let page = 1; ; page += 1) {
        const response = await githubRequest(
            `/users/${encodeURIComponent(account)}/repos?type=owner&per_page=${pageSize}&page=${page}`
        );
        const batch = await response.json();
        repositories.push(...batch);
        if (batch.length < pageSize) return repositories;
    }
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

async function describeRepository(account, repository) {
    const path = `/repos/${encodeURIComponent(account)}/${encodeURIComponent(repository.name)}/readme`;
    let introduction = '';

    try {
        const response = await githubRequest(path, 'application/vnd.github.html+json');
        introduction = readmeIntroduction(await response.text());
    } catch {
        // Repositories may omit a README or restrict access to it.
    }

    return {
        name: repository.name,
        language: repository.language,
        description: introduction || repository.description || '',
        homepage: repository.homepage
    };
}

export async function loadGithubProjects(account) {
    const excluded = new Set([account.toLowerCase(), 'londeka-portfolio']);
    const repositories = await listRepositories(account);
    const topProjects = repositories
        .filter(repo => !repo.fork && !repo.archived && !repo.disabled && !excluded.has(repo.name.toLowerCase()))
        .sort((a, b) => b.stargazers_count - a.stargazers_count || b.pushed_at.localeCompare(a.pushed_at))
        .slice(0, projectLimit);

    return Promise.all(topProjects.map(repository => describeRepository(account, repository)));
}
