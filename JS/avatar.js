import { createAvatarHelper } from './avatar-helper.js';

const artworkUrl = new URL('../images-and-files/interactive-avatar.svg', import.meta.url);
const svgNamespace = 'http://www.w3.org/2000/svg';

// Tweak movement timing here. Contextual hints live in avatar-hints.js.
const config = {
    pupilRadius: 5,
    gazeEasing: 0.18,
    blinkDelay: [3000, 6000],
    blinkTime: 150, // Keep in sync with avatar-blink in avatar.css.
    doubleBlinkChance: 0.2,
    waveTime: 1860
};

const expressions = {
    impressed: 'happy',
    excited: 'surprised',
    thinking: 'thinking'
};

const sectionGaze = {
    home: [0, -1],
    about: [-2.5, -2],
    projects: [-4, -1],
    contact: [-3, 0]
};

function createRig(source, name) {
    const svg = document.importNode(source, true);
    svg.classList.add('avatar-character');
    svg.dataset.pose = 'home';
    svg.dataset.expression = 'neutral';

    // Both inline copies need unique clip paths so each pupil stays inside its own eye.
    svg.querySelectorAll('[id]').forEach(layer => { layer.id = `${name}-${layer.id}`; });
    svg.querySelectorAll('[clip-path]').forEach(layer => {
        layer.setAttribute('clip-path', layer.getAttribute('clip-path').replace('url(#', `url(#${name}-`));
    });

    return { svg, pupils: Array.from(svg.querySelectorAll('[data-layer="pupils"]')), x: 0, y: 0 };
}

async function loadArtwork(url) {
    try {
        const response = await fetch(url);
        if (!response.ok) return;
        const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml').documentElement;
        if (svg.localName === 'svg' && svg.namespaceURI === svgNamespace &&
            svg.querySelectorAll('[data-layer="pupils"]').length === 2) return svg;
    } catch { /* Keep the static portrait if the interactive artwork cannot load. */ }
}

function midpoint(element) {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
}

export async function initAvatar(navigation) {
    const hero = document.querySelector('[data-avatar-hero]');
    const widget = document.querySelector('[data-avatar-widget]');
    const art = widget?.querySelector('[data-avatar-art]');
    const page = document.querySelector('[data-avatar-page]');
    if (!art || !('IntersectionObserver' in window)) return;

    const portrait = hero?.querySelector('[data-avatar-fallback]');
    const [source, heroSource] = await Promise.all([
        loadArtwork(artworkUrl),
        portrait?.src.endsWith('.svg') ? loadArtwork(portrait.src) : undefined
    ]);
    if (!source) return;
    const large = heroSource ? createRig(heroSource, 'hero') : undefined;
    const corner = createRig(source, 'widget');
    corner.svg.setAttribute('viewBox', '83 47 309 353');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let heroVisible = false;
    const projectSelector = '[data-reaction]';
    let scene;
    let pointer;
    let hovered;
    let focused;
    let explaining;
    let gazeFrame = 0;
    let blinkTimer;
    let blinkEnd;
    let waveTimer;
    let wavedOnLoad = false;

    const helper = createAvatarHelper(widget, navigation, panel => {
        explaining = panel;
        if (!panel) {
            hovered = undefined;
            focused = undefined;
        }
        updateExpression();
    });

    function visibleRigs() {
        return large && heroVisible ? [large, corner] : [corner];
    }

    function scheduleGaze() {
        if (!gazeFrame && !document.hidden && !motion.matches) gazeFrame = requestAnimationFrame(trackEyes);
    }

    function trackEyes() {
        gazeFrame = 0;
        if (motion.matches || document.hidden) return;

        const target = explaining || [hovered, focused].find(card => card?.isConnected);
        const point = target ? midpoint(target) : pointer;
        const poses = visibleRigs().map(rig => {
            if (!point) return { rig, goal: sectionGaze[scene] || sectionGaze.home };
            const { left, top, width, height } = rig.svg.getBoundingClientRect();
            const anchorX = rig === corner ? 0.38 : 0.5;
            const anchorY = rig === corner ? 0.38 : 0.39;
            const x = point.x - (left + width * anchorX);
            const y = point.y - (top + height * anchorY);
            const distance = Math.hypot(x, y) || 1;
            const amount = Math.min(config.pupilRadius, distance * 0.055);
            return { rig, goal: [x / distance * amount, y / distance * amount] };
        });

        let moving = false;
        for (const { rig, goal: [x, y] } of poses) {
            rig.x = Math.abs(x - rig.x) < 0.04 ? x : rig.x + (x - rig.x) * config.gazeEasing;
            rig.y = Math.abs(y - rig.y) < 0.04 ? y : rig.y + (y - rig.y) * config.gazeEasing;
            const transform = `translate(${rig.x.toFixed(2)} ${rig.y.toFixed(2)})`;
            rig.pupils.forEach(pupil => {
                if (pupil.getAttribute('transform') !== transform) pupil.setAttribute('transform', transform);
            });
            moving ||= rig.x !== x || rig.y !== y;
        }
        if (moving) scheduleGaze();
    }

    function queueBlink() {
        clearTimeout(blinkTimer);
        if (document.hidden || motion.matches) return;
        const [min, max] = config.blinkDelay;
        blinkTimer = setTimeout(() => blink(Math.random() < config.doubleBlinkChance), min + Math.random() * (max - min));
    }

    function blink(double) {
        if (document.hidden || motion.matches) return;
        const rigs = visibleRigs();
        rigs.forEach(({ svg }) => svg.classList.add('is-blinking'));
        blinkEnd = setTimeout(() => {
            rigs.forEach(({ svg }) => svg.classList.remove('is-blinking'));
            if (double) blinkTimer = setTimeout(() => blink(false), 110);
            else queueBlink();
        }, config.blinkTime);
    }

    function wave() {
        clearTimeout(waveTimer);
        corner.svg.classList.add('is-waving');
        waveTimer = setTimeout(() => {
            corner.svg.classList.remove('is-waving');
        }, config.waveTime);
    }

    function setScene(id) {
        if (scene === id) return;
        scene = id;
        corner.svg.classList.remove('is-waving');
        corner.svg.dataset.pose = id;
        if (id === 'home' && !wavedOnLoad && !motion.matches) {
            wavedOnLoad = true;
            wave();
        } else if (id === 'contact' && !motion.matches) wave();
        updateExpression();
    }

    function updateExpression() {
        const card = [hovered, focused].find(item => item?.isConnected);
        corner.svg.dataset.expression = explaining ? 'happy' : scene === 'projects' && card
            ? expressions[card.dataset.reaction] || 'neutral'
            : 'neutral';
        scheduleGaze();
    }

    const heroObserver = new IntersectionObserver(([entry]) => {
        heroVisible = entry.isIntersecting;
        large?.svg.classList.toggle('avatar-offscreen', !heroVisible);
    });

    function closestProject(node) {
        return node instanceof Element ? node.closest(projectSelector) : null;
    }

    document.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
        pointer = { x: event.clientX, y: event.clientY };
        scheduleGaze();
    }, { passive: true });
    document.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch') {
            pointer = undefined;
            hovered = undefined;
            updateExpression();
        }
    }, { passive: true });
    document.addEventListener('pointerout', event => {
        if (!event.relatedTarget) {
            pointer = undefined;
            scheduleGaze();
        }
        if (closestProject(event.target) !== hovered || closestProject(event.relatedTarget) === hovered) return;
        hovered = undefined;
        updateExpression();
    });
    document.addEventListener('pointerover', event => {
        if (event.pointerType === 'touch') return;
        const card = closestProject(event.target);
        if (card && card !== hovered) {
            hovered = card;
            updateExpression();
        }
    });
    document.addEventListener('focusin', event => {
        focused = closestProject(event.target);
        updateExpression();
    });
    document.addEventListener('focusout', event => {
        focused = closestProject(event.relatedTarget);
        updateExpression();
    });

    function stopMotion() {
        cancelAnimationFrame(gazeFrame);
        gazeFrame = 0;
        [blinkTimer, blinkEnd, waveTimer].forEach(clearTimeout);
        for (const rig of [large, corner].filter(Boolean)) {
            rig.svg.classList.remove('is-blinking', 'is-waving');
            if (motion.matches) {
                rig.x = 0;
                rig.y = 0;
                rig.pupils.forEach(pupil => pupil.removeAttribute('transform'));
            }
        }
    }

    document.addEventListener('visibilitychange', () => {
        document.documentElement.classList.toggle('avatar-paused', document.hidden);
        if (document.hidden) stopMotion();
        else {
            navigation.refresh();
            queueBlink();
            scheduleGaze();
        }
    });
    motion.addEventListener('change', () => {
        if (motion.matches) stopMotion();
        else {
            queueBlink();
            scheduleGaze();
        }
    });

    if (large) {
        large.svg.classList.add(...portrait.classList);
        portrait.replaceWith(large.svg);
        heroObserver.observe(hero);
    }
    art.append(corner.svg);
    const scrollOffset = navigation.scrollContainer().scrollTop;
    widget.hidden = false;
    document.documentElement.classList.add('avatar-dock-enabled');
    if (page && getComputedStyle(page).overflowY === 'auto') {
        page.scrollTop = scrollOffset;
        if (location.hash) navigation.goTo(location.hash.slice(1), 'instant');
    }
    navigation.subscribe(section => {
        if (!section || document.hidden) return;
        setScene(section.id);
        helper.updateSection(section);
    });
    navigation.refresh();
    document.documentElement.classList.toggle('avatar-paused', document.hidden);
    queueBlink();
}
