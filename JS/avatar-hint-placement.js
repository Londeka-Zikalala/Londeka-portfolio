const margin = 16;
const gap = 9;
const controls = [
    'input', 'textarea', 'select', 'button', 'a[href]', 'label', 'summary',
    '[data-avatar-protect]', '.nav-bar'
].join(',');
const protectedText = [
    'h1', 'h2', 'h3', 'h4', 'p', 'li', 'td',
    '.tech-stack-strip span', '.tech-stack-heading span', '.tech-bar-row > span'
].join(',');

function overlaps(box, rect) {
    return box.left < rect.right && box.right > rect.left &&
        box.top < rect.bottom && box.bottom > rect.top;
}

function visibleBlockers(widget) {
    const range = document.createRange();
    const visible = rect => rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
    return Array.from(document.querySelectorAll(`${controls},${protectedText}`)).flatMap(element => {
        if (widget.contains(element) || !visible(element.getBoundingClientRect())) return [];
        if (element.matches(controls)) return [element.getBoundingClientRect()];

        // Headings and paragraphs can take up the whole row, even where there is no text.
        range.selectNodeContents(element);
        return Array.from(range.getClientRects()).filter(visible);
    });
}

export function placeAvatarHint(widget, hint) {
    const avatar = widget.querySelector('[data-avatar-open]').getBoundingClientRect();
    const dock = widget.querySelector('.avatar-dock').getBoundingClientRect();
    const centerX = avatar.left + avatar.width / 2;
    const centerY = avatar.top + avatar.height / 2;
    hint.classList.add('avatar-hint--measuring');
    hint.classList.remove('avatar-hint--narrow');
    hint.dataset.side = 'above';
    hint.hidden = false;

    if (matchMedia('(max-width: 700px)').matches ||
        document.documentElement.classList.contains('avatar-hint-reserved')) {
        // The dock has its own row in these layouts, outside the scrollable content.
        const rect = hint.getBoundingClientRect();
        hint.style.setProperty('--hint-tail-x', Math.max(12, Math.min(rect.width - 12, centerX - rect.left)) + 'px');
        hint.classList.remove('avatar-hint--measuring');
        return true;
    }

    const blockers = visibleBlockers(widget);

    function trySide(side) {
        const { width, height } = hint.getBoundingClientRect();
        const left = side === 'above'
            ? Math.max(margin, Math.min(dock.right - width, innerWidth - width - margin))
            : dock.left - gap - width;
        const top = side === 'above'
            ? dock.top - gap - height
            : Math.min(innerHeight - margin - height, Math.max(margin, centerY - height / 2));
        const box = { left, top, right: left + width, bottom: top + height };
        if (left < margin || top < margin || box.right > innerWidth - margin || box.bottom > innerHeight - margin ||
            blockers.some(rect => overlaps(box, rect))) return false;

        hint.dataset.side = side;
        hint.style.setProperty('--hint-x', left + 'px');
        hint.style.setProperty('--hint-y', top + 'px');
        hint.style.setProperty('--hint-tail-x', Math.max(12, Math.min(width - 12, centerX - left)) + 'px');
        hint.style.setProperty('--hint-tail-y', Math.max(10, Math.min(height - 10, centerY - top)) + 'px');
        return true;
    }

    let placed = trySide('above') || trySide('left');
    if (!placed) {
        hint.classList.add('avatar-hint--narrow');
        placed = trySide('above') || trySide('left');
    }
    hint.hidden = !placed;
    hint.classList.remove('avatar-hint--measuring');
    return placed;
}
