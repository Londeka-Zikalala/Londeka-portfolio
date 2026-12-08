export function initSectionNavigation() {
    const sections = Array.from(document.querySelectorAll('[data-section][id]'), (panel, index) => ({
        panel, index, id: panel.id, name: panel.dataset.section,
        content: panel.querySelector('[data-section-content]'),
        label: panel.dataset.sectionLabel || panel.dataset.section
    }));
    const page = document.querySelector('[data-avatar-page]');
    const links = Array.from(document.querySelectorAll('.nav-bar .links a[href^="#"]'));
    const menuButton = document.querySelector('.nav-toggle');
    const listeners = new Set();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame;
    let activeId;

    let debug;
    let debugLabel;
    if (new URLSearchParams(location.search).get('debug') === '1') {
        debug = document.createElement('div');
        debug.className = 'section-debug';
        debug.setAttribute('aria-hidden', 'true');
        debugLabel = document.createElement('span');
        debug.append(debugLabel);
        document.body.append(debug);
    }

    function scrollContainer() {
        if (page && getComputedStyle(page).overflowY === 'auto') return page;
        if (getComputedStyle(document.body).overflowY === 'auto') return document.body;
        return document.scrollingElement;
    }

    function readingLine() {
        return innerHeight * 0.35;
    }

    function getActiveSection(bounds) {
        const scroller = scrollContainer();
        const top = scroller.scrollTop;
        if (top <= 4) return sections[0];
        if (top + scroller.clientHeight >= scroller.scrollHeight - 4) return sections.at(-1);

        const line = readingLine();
        bounds ??= sections.map(({ panel }) => panel.getBoundingClientRect());
        const index = bounds.findIndex(rect => rect.top <= line && line < rect.bottom);
        if (index >= 0) return sections[index];
        return sections[Math.max(0, bounds.findLastIndex(rect => rect.top <= line))];
    }

    function updateSectionTransitions(bounds, viewportTop, viewportHeight) {
        const transitionDistance = Math.min(180, viewportHeight * 0.26);
        sections.forEach(({ content }, index) => {
            if (!content) return;
            const { top, bottom } = bounds[index];
            const distanceFromTop = bottom - viewportTop;
            const distanceFromBottom = viewportTop + viewportHeight - top;
            const visibleDistance = Math.min(distanceFromTop, distanceFromBottom);
            if (visibleDistance <= 0 || visibleDistance >= transitionDistance) {
                if (content.style.getPropertyValue('--section-opacity')) {
                    content.style.removeProperty('--section-opacity');
                    content.style.removeProperty('--section-translate');
                }
                return;
            }

            const fade = (1 - visibleDistance / transitionDistance) ** 2;
            const direction = distanceFromTop < distanceFromBottom ? -1 : 1;
            content.style.setProperty('--section-opacity', (1 - fade * 0.24).toFixed(3));
            content.style.setProperty('--section-translate', `0 ${(direction * fade * 14).toFixed(2)}px`);
        });
    }

    function update() {
        frame = undefined;
        const bounds = sections.map(({ panel }) => panel.getBoundingClientRect());
        const section = getActiveSection(bounds);
        if (!motion.matches) {
            const scroller = scrollContainer();
            const top = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
            updateSectionTransitions(bounds, top, scroller.clientHeight);
        }
        if (debug) {
            debug.style.top = readingLine() + 'px';
            debugLabel.textContent = section ? section.label + ' · 35% reading line' : 'No section';
        }
        if (activeId !== section?.id) {
            activeId = section?.id;
            for (const link of links) {
                if (link.hash === '#' + activeId) link.setAttribute('aria-current', 'location');
                else link.removeAttribute('aria-current');
            }
        }
        for (const listener of listeners) listener(section);
    }

    function refresh() {
        frame ??= requestAnimationFrame(update);
    }

    function subscribe(listener) {
        listeners.add(listener);
        listener(getActiveSection());
    }

    function goTo(id, behavior = motion.matches ? 'instant' : 'smooth') {
        sections.find(section => section.id === id)?.panel.scrollIntoView({ behavior, block: 'start' });
        refresh();
    }

    document.querySelectorAll('[data-scroll-to]').forEach(button => {
        button.addEventListener('click', () => goTo(button.dataset.scrollTo));
    });
    document.querySelectorAll('a[href^="#"], a[href="index.html"]').forEach(link => {
        const id = link.hash.slice(1) || 'home';
        if (!sections.some(section => section.id === id)) return;
        link.addEventListener('click', event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            goTo(id);
        });
    });

    if (menuButton) {
        const smallScreen = matchMedia('(max-width: 768px)');
        const menu = document.getElementById(menuButton.getAttribute('aria-controls'));
        const isOpen = () => menuButton.getAttribute('aria-expanded') === 'true';
        const setOpen = open => menuButton.setAttribute('aria-expanded', String(open));
        function syncMenu() {
            menuButton.hidden = !smallScreen.matches;
            if (smallScreen.matches && menu.contains(document.activeElement)) menuButton.focus({ preventScroll: true });
            setOpen(false);
        }
        menuButton.addEventListener('click', () => setOpen(!isOpen()));
        menu.addEventListener('click', event => {
            if (!smallScreen.matches || !event.target.closest('a')) return;
            menuButton.focus({ preventScroll: true });
            setOpen(false);
        });
        document.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || event.defaultPrevented || !isOpen()) return;
            setOpen(false);
            menuButton.focus({ preventScroll: true });
            event.preventDefault();
        });
        smallScreen.addEventListener('change', syncMenu);
        syncMenu();
    }

    document.addEventListener('scroll', refresh, { capture: true, passive: true });
    window.addEventListener('resize', refresh);
    window.addEventListener('hashchange', refresh);
    window.addEventListener('load', refresh);
    motion.addEventListener('change', refresh);
    if ('ResizeObserver' in window) {
        const resize = new ResizeObserver(refresh);
        sections.forEach(({ panel }) => resize.observe(panel));
        if (page) resize.observe(page);
    }
    update();

    return { sections, goTo, getActiveSection, scrollContainer, refresh, subscribe };
}
