export function initSectionNavigation() {
    const sections = Array.from(document.querySelectorAll('.scroll-bar[data-section]'), bar => ({
        bar,
        panel: document.getElementById(bar.dataset.section)
    })).filter(({ panel }) => panel);

    if (!sections.length) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const nextButton = document.querySelector('.section-next');
    let activeIndex = 0;
    let updateFrame;

    function goToSection(index) {
        sections[index]?.panel.scrollIntoView({
            behavior: motion.matches ? 'instant' : 'smooth',
            block: 'start'
        });
    }

    function indexOfSection(id) {
        return sections.findIndex(({ panel }) => panel.id === id);
    }

    function updateActiveSection() {
        updateFrame = undefined;
        let closestDistance = Infinity;

        sections.forEach(({ panel }, index) => {
            const distance = Math.abs(panel.getBoundingClientRect().top);
            if (distance < closestDistance) {
                closestDistance = distance;
                activeIndex = index;
            }
        });

        if (nextButton) nextButton.hidden = activeIndex === sections.length - 1;
        sections.forEach(({ bar }, index) => bar.classList.toggle('active', index === activeIndex));
    }

    function scheduleUpdate() {
        updateFrame ??= requestAnimationFrame(updateActiveSection);
    }

    document.querySelectorAll('[data-scroll-to]').forEach(button => {
        button.addEventListener('click', () => goToSection(indexOfSection(button.dataset.scrollTo)));
    });

    document.querySelectorAll('a[href^="#"], a[href="index.html"]').forEach(link => {
        const index = indexOfSection(link.hash.slice(1) || 'home');
        if (index < 0) return;

        link.addEventListener('click', event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            goToSection(index);
        });
    });

    document.querySelector('.section-prev')?.addEventListener('click', () => goToSection(activeIndex - 1));
    nextButton?.addEventListener('click', () => goToSection(activeIndex + 1));
    sections.forEach(({ bar }, index) => bar.addEventListener('click', () => goToSection(index)));

    document.addEventListener('scroll', scheduleUpdate, { capture: true, passive: true });
    window.addEventListener('resize', scheduleUpdate);
    updateActiveSection();
}
