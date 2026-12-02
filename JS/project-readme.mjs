const repoPattern = /^[a-z\d-]+\/[a-z\d_.-]+$/i;
const introLimit = 280;

export function repoUrl(repo) {
    if (!repoPattern.test(repo)) return '';
    return 'https://github.com/' + repo.split('/').map(encodeURIComponent).join('/');
}

export function webUrl(value) {
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
}

function plainText(markdown) {
    return markdown
        .replace(/\[!\[[^\]]*\]\([^\n]*?\)\]\([^\n]*?\)/g, '')
        .replace(/!\[[^\]]*\](?:\([^\n]*?\)|\[[^\]]*\])?/g, '')
        .replace(/\[([^\]]+)\](?:\([^\n]*?\)|\[[^\]]*\])/g, '$1')
        .replace(/<[^>]+>/g, '')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*{1,3}([^*]+)\*{1,3}|_{1,3}([^_]+)_{1,3}/g, '$1$2')
        .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (_, key) =>
            ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" })[key])
        .replace(/\s+/g, ' ').trim();
}

export function readmeIntro(markdown) {
    const cleaned = markdown.replace(/\r\n?/g, '\n')
        .replace(/^---\n[\s\S]*?\n---\s*\n/, '')
        .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[^\S\n]*(?=\n|$)/gm, '\n')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(script|style|pre|code|svg|picture|details)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
        .replace(/^\s*[^\n]+\n[=-]{2,}\s*$/m, '\n')
        .replace(/^\s{0,3}#{1,6}\s+[^\n]*$/gm, '\n')
        .replace(/<(?:br\s*\/?|\/?(?:p|div|section|article))\b[^>]*>/gi, '\n\n');

    const paragraphs = cleaned.split(/\n\s*\n/).flatMap(block => {
        const lines = block.split('\n').filter(line => {
            if (/^(?: {4}|\t|\s{0,3}(?:[-+*]\s|\d+\.\s|[>|]|\[[^\]]+\]:))/.test(line)) return false;
            return !/^\s*!?\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])\s*$/.test(line);
        });
        const text = plainText(lines.join(' '));
        return text.length >= 20 && /\p{L}/u.test(text) ? [text] : [];
    });

    const intro = paragraphs.slice(0, 2).join(' ');
    if (intro.length <= introLimit) return intro;
    const cut = intro.slice(0, introLimit - 1);
    const sentenceEnd = [...cut.matchAll(/[.!?]["'”’)\]]*(?=\s|$)/g)].at(-1);
    const excerpt = sentenceEnd ? cut.slice(0, sentenceEnd.index + sentenceEnd[0].length) : cut.replace(/\s+\S*$/, '') || cut;
    return excerpt + '…';
}

export async function fetchReadmeIntro(repo) {
    if (!repoUrl(repo)) return '';
    const path = repo.split('/').map(encodeURIComponent).join('/');
    const sources = [
        [`https://api.github.com/repos/${path}/readme`, { Accept: 'application/vnd.github.raw' }],
        [`https://raw.githubusercontent.com/${path}/HEAD/README.md`, {}]
    ];
    for (const [url, headers] of sources) {
        try {
            const response = await fetch(url, { headers, signal: AbortSignal.timeout(4500) });
            if (!response.ok) continue;
            let markdown = await response.text();
            if (response.headers.get('content-type')?.includes('json')) {
                // Some GitHub caches return the Contents API's base64 representation.
                const { content, encoding } = JSON.parse(markdown);
                if (!content || encoding !== 'base64') continue;
                markdown = new TextDecoder().decode(Uint8Array.from(atob(content), character => character.charCodeAt(0)));
            }
            const intro = readmeIntro(markdown);
            if (intro) return intro;
        } catch { /* The next source or the local project data is available. */ }
    }
    return '';
}
