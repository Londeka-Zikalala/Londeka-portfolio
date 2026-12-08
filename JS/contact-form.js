(function initContactForm() {
    const endpoint = 'https://portfolio-server-yhj6.onrender.com/contact';
    const form = document.querySelector('#contact-form form');
    if (!form) return;

    const button = form.querySelector('button[type="submit"]');
    const status = document.getElementById('form-status');
    const fields = [
        [form.elements.name, 'Enter your name.'],
        [form.elements.email, 'Enter your email address.'],
        [form.elements.message, 'Enter a message.']
    ];

    function validate(field, requiredMessage) {
        const message = !field.value.trim()
            ? requiredMessage
            : field.validity.typeMismatch ? 'Enter a valid email address, such as name@example.com.' : '';
        const error = document.getElementById(field.getAttribute('aria-describedby'));
        error.textContent = message;
        error.hidden = !message;
        if (message) field.setAttribute('aria-invalid', 'true');
        else field.removeAttribute('aria-invalid');
        return !message;
    }

    function setStatus(state, message) {
        status.dataset.state = state;
        status.textContent = message;
    }

    function showFailure() {
        setStatus('error', 'Your message could not be sent. Please try again.');
        const address = document.querySelector('[data-contact-email]');
        if (address?.getAttribute('href')?.startsWith('mailto:')) {
            const link = address.cloneNode(true);
            link.removeAttribute('data-contact-email');
            status.append(' You can also email ', link, '.');
        } else {
            status.append(' Direct email: [TODO: Add your email address.]');
        }
    }

    for (const [field, requiredMessage] of fields) {
        field.addEventListener('blur', () => validate(field, requiredMessage));
        field.addEventListener('input', () => {
            if (field.hasAttribute('aria-invalid')) validate(field, requiredMessage);
        });
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (button.disabled) return;

        setStatus('', '');
        const invalid = fields.filter(([field, message]) => !validate(field, message));
        if (invalid.length) {
            invalid[0][0].focus();
            setStatus('error', 'Check the highlighted fields and try again.');
            return;
        }

        button.disabled = true;
        button.textContent = 'Sending…';
        form.setAttribute('aria-busy', 'true');
        setStatus('', 'Sending your message…');

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(Object.fromEntries(new FormData(form))),
                signal: AbortSignal.timeout(30000)
            });
            const result = await response.json();
            if (!response.ok || result?.status !== 'success') {
                showFailure();
                return;
            }

            form.reset();
            setStatus('success', 'Your message was sent. Thanks for reaching out!');
        } catch {
            showFailure();
        } finally {
            form.removeAttribute('aria-busy');
            button.disabled = false;
            button.textContent = 'Send message';
        }
    });

    form.noValidate = true;
    button.disabled = false;
})();
