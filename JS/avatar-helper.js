import { createAvatarHints } from './avatar-hints.js';
import { loadProjectData, visitProjectHomepage, visitReadmeIntro } from './project-data.js';
import { repoUrl, webUrl } from './project-readme.mjs';

const cardSelector = 'a[data-repo]';

export function createAvatarHelper(widget, navigation, onExplain) {
    const find = selector => widget.querySelector(selector);
    const avatar = find('[data-avatar-open]');
    const previous = find('[data-avatar-prev]');
    const next = find('[data-avatar-next]');
    const menu = find('[data-avatar-menu]');
    const readHint = find('[data-avatar-read-hint]');
    const live = find('[data-avatar-live]');
    const sectionLive = find('[data-avatar-section-live]');
    const panel = find('[data-project-panel]');
    const title = find('[data-project-title]');
    const intro = find('[data-project-intro]');
    const stack = find('[data-project-stack]');
    const loading = find('[data-project-loading]');
    const liveLink = find('[data-project-live]');
    const codeLink = find('[data-project-code]');
    const noLive = find('[data-project-no-live]');
    const nextProject = find('[data-project-next]');
    let activeSection;
    let announceSection;
    let activeCard;
    let request = 0;

    const hints = createAvatarHints(widget, navigation, {
        canShow: () => !widget.hidden && panel.hidden && menu.hidden,
        announce: message => { live.textContent = message; }
    });

    function updateSection(section) {
        if (section.id !== activeSection?.id) {
            activeSection = section;
            const { id, index } = section;
            widget.hidden = id !== 'projects' && id !== 'contact';
            if (widget.hidden) {
                closeMenu(false);
                closePanel(false);
            }
            previous.disabled = index === 0;
            next.disabled = index === navigation.sections.length - 1;
            if (readHint) readHint.hidden = id !== 'projects';
            menu.querySelectorAll('.avatar-menu-list [data-avatar-jump]').forEach(button => {
                if (button.dataset.avatarJump === id) button.setAttribute('aria-current', 'location');
                else button.removeAttribute('aria-current');
            });
            clearTimeout(announceSection);
            announceSection = setTimeout(() => {
                if (navigation.getActiveSection()?.id === id) sectionLive.textContent = section.label;
            }, 120);
            if (panel.hidden) live.textContent = '';
            hints.setSection(section);
            closeInactivePanel(section);
        }
        hints.refresh();
    }

    function closeMenu(restore = true) {
        if (menu.hidden) return;
        menu.hidden = true;
        avatar.setAttribute('aria-expanded', 'false');
        avatar.setAttribute('aria-label', 'Open portfolio helper');
        if (restore) {
            avatar.focus({ preventScroll: true });
        }
        hints.refresh();
    }

    function closePanel(restore = true) {
        if (panel.hidden) return;
        const card = activeCard;
        activeCard = undefined;
        request += 1;
        panel.hidden = true;
        live.textContent = '';
        if (restore) (card?.isConnected ? card : avatar).focus({ preventScroll: true });
        onExplain(null);
        hints.refresh();
    }

    function closeInactivePanel(section = navigation.getActiveSection()) {
        if (panel.hidden || section?.id === 'projects' || panel.matches(':hover')) return;
        const focused = document.activeElement;
        if (focused !== panel && panel.contains(focused)) return;
        if (focused === panel) avatar.focus({ preventScroll: true });
        closePanel(false);
    }

    function showMetadata(data) {
        title.textContent = data.name;
        stack.replaceChildren(...data.stack.map(value => {
            const tag = document.createElement('li');
            tag.textContent = value;
            return tag;
        }));
        showLiveLink(data.live);
        codeLink.href = data.code;
    }

    function showLiveLink(url) {
        liveLink.hidden = !url;
        noLive.hidden = Boolean(url);
        if (url) liveLink.href = url;
        else liveLink.removeAttribute('href');
    }

    function projectCards() {
        return Array.from(document.querySelectorAll(cardSelector)).filter(card => !card.closest('[hidden]'));
    }

    async function openProject(card) {
        const { repo, name, stack: technologies, live: demo, intro: description } = card.dataset;
        const code = repoUrl(repo);
        if (!code) return;
        const current = ++request;
        activeCard = card;
        closeMenu(false);
        hints.hide();
        const fallback = description || 'View the repository for project details.';
        const data = { name: name || repo.split('/')[1], stack: (technologies || '').split(',').map(tag => tag.trim()).filter(Boolean), live: webUrl(demo), code };

        showMetadata(data);
        intro.textContent = fallback;
        loading.hidden = card.dataset.private === 'true';
        panel.hidden = false;
        nextProject.disabled = projectCards().length < 2;
        onExplain(panel);
        panel.focus({ preventScroll: true });

        const catalog = await loadProjectData();
        if (current !== request) return;
        const local = catalog.get(repo.toLowerCase());
        const localIntro = local?.intro || fallback;
        intro.textContent = localIntro;
        if (local?.private || card.dataset.private === 'true') {
            loading.hidden = true;
            live.textContent = data.name + '. ' + localIntro;
            return;
        }

        visitProjectHomepage(repo).then(homepage => {
            if (current === request && homepage !== undefined) showLiveLink(homepage);
        });
        const excerpt = await visitReadmeIntro(repo);
        if (current !== request) return;
        loading.hidden = true;
        intro.textContent = excerpt || localIntro;
        live.textContent = data.name + '. ' + intro.textContent;
    }

    avatar.addEventListener('click', () => {
        if (!menu.hidden) {
            closeMenu();
            return;
        }
        closePanel(false);
        hints.hide();
        menu.hidden = false;
        avatar.setAttribute('aria-expanded', 'true');
        avatar.setAttribute('aria-label', 'Close portfolio helper');
        menu.querySelector('button')?.focus({ preventScroll: true });
    });
    menu.querySelectorAll('[data-avatar-jump]').forEach(button => {
        button.addEventListener('click', () => {
            closeMenu();
            navigation.goTo(button.dataset.avatarJump);
        });
    });
    function moveSection(direction) {
        const current = navigation.getActiveSection();
        if (current) navigation.goTo(navigation.sections[current.index + direction]?.id);
    }

    previous.addEventListener('click', () => moveSection(-1));
    next.addEventListener('click', () => moveSection(1));
    readHint?.addEventListener('click', () => {
        closeMenu();
        hints.openCurrent();
    });
    find('[data-project-close]').addEventListener('click', () => closePanel());
    panel.addEventListener('pointerleave', () => closeInactivePanel());
    panel.addEventListener('focusout', () => queueMicrotask(() => closeInactivePanel()));
    nextProject.addEventListener('click', () => {
        const cards = projectCards();
        if (cards.length > 1) openProject(cards[(cards.indexOf(activeCard) + 1) % cards.length]);
    });

    document.addEventListener('click', event => {
        if (widget.hidden || !(event.target instanceof Element)) return;
        const card = event.target.closest(cardSelector);
        if (!card || !repoUrl(card.dataset.repo) || event.defaultPrevented || event.button !== 0 ||
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openProject(card);
    });
    document.addEventListener('pointerdown', event => {
        if (!panel.hidden && !panel.contains(event.target) && !avatar.contains(event.target)) closePanel();
        if (!menu.hidden && !menu.contains(event.target) && !avatar.contains(event.target)) closeMenu(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if (!panel.hidden) closePanel();
        else if (!menu.hidden) closeMenu();
        else if (!find('[data-avatar-hint]').hidden) hints.dismiss();
        else return;
        event.preventDefault();
    });
    return { updateSection };
}
