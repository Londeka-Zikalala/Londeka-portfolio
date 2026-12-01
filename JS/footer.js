export function initFooter() {
    const year = document.getElementById('current-year');
    if (year) year.textContent = new Date().getFullYear();

    const columns = document.querySelectorAll('.footer-column');
    const mobile = window.matchMedia('(max-width: 640px)');

    function updateDisclosures() {
        columns.forEach((column, index) => {
            column.open = !mobile.matches || index === 0;
        });
    }

    updateDisclosures();
    mobile.addEventListener('change', updateDisclosures);
}
