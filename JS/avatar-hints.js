import { placeAvatarHint } from './avatar-hint-placement.js';

export function createAvatarHints(widget, navigation, { canShow, announce }) {
    const hint = widget.querySelector('[data-avatar-hint]');
    const avatar = widget.querySelector('[data-avatar-open]');
    const message = hint.querySelector('[data-avatar-hint-text]');
    const root = document.documentElement;
    let sectionId;
    let dismissed = false;

    function reserveSpace(enabled) {
        if (root.classList.contains('avatar-hint-reserved') === enabled) return;
        const previous = navigation.scrollContainer();
        const offset = previous.scrollTop;
        root.classList.toggle('avatar-hint-reserved', enabled);
        const next = navigation.scrollContainer();
        if (next !== previous) next.scrollTop = offset;
        navigation.refresh();
    }

    function hide() {
        hint.hidden = true;
        delete hint.dataset.hintSection;
        reserveSpace(false);
    }

    function refresh() {
        const current = navigation.getActiveSection()?.id;
        if (sectionId !== 'projects' || current !== sectionId || dismissed || !canShow()) {
            hide();
            return;
        }

        const wasHidden = hint.hidden;
        if (!placeAvatarHint(widget, hint)) {
            // The project instruction stays visible even when the page has no room for an overlay.
            reserveSpace(true);
            placeAvatarHint(widget, hint);
        }
        hint.dataset.hintSection = sectionId;
        if (wasHidden) announce(message.textContent);
    }

    function setSection(section) {
        if (section.id === sectionId) return;
        sectionId = section.id;
        dismissed = false;
    }

    function dismiss() {
        dismissed = true;
        if (hint.contains(document.activeElement)) avatar.focus({ preventScroll: true });
        hide();
    }

    widget.querySelector('[data-avatar-hint-close]').addEventListener('click', dismiss);

    return {
        setSection, refresh, hide, dismiss,
        openCurrent() {
            dismissed = false;
            refresh();
        }
    };
}
