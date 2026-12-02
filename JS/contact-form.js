(function initContactForm() {
    const contactEndpoint = 'https://portfolio-server-yhj6.onrender.com/contact';
    const successMessage = 'Your message was sent successfully. Thanks for reaching out!';

    const contactForm = document.getElementById('contact-form');
    const form = contactForm?.querySelector('form');
    if (!form) return;

    const submitButton = form.querySelector('.submit-button');
    const loader = document.getElementById('form-loader');
    const formMessage = document.getElementById('form-message');
    const resendContainer = document.getElementById('resend-container');
    const resendButton = document.getElementById('resend-button');
    const persistentMessage = document.getElementById('success-message-persistent');
    let errorTimeout;

    function clearError() {
        window.clearTimeout(errorTimeout);
        formMessage.classList.remove('active', 'error');
    }

    function showError(message) {
        formMessage.textContent = message;
        formMessage.classList.add('active', 'error');
        errorTimeout = window.setTimeout(clearError, 3000);
    }

    function setSubmitted(submitted) {
        contactForm.classList.toggle('hidden', submitted);
        resendContainer.hidden = !submitted;
        persistentMessage.textContent = submitted ? successMessage : '';
        persistentMessage.classList.toggle('success', submitted);
    }

    resendButton.addEventListener('click', () => {
        clearError();
        setSubmitted(false);
        form.elements.name.focus({ preventScroll: true });
    });

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (submitButton.disabled) return;

        clearError();
        const formData = Object.fromEntries(new FormData(form));
        loader.classList.add('active');
        submitButton.disabled = true;
        form.setAttribute('aria-busy', 'true');

        try {
            const response = await fetch(contactEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const data = await response.json();

            if (response.ok && data?.status === 'success') {
                form.reset();
                setSubmitted(true);
                persistentMessage.focus({ preventScroll: true });
            } else {
                showError(data?.message || 'Something went wrong. Please try again.');
            }
        } catch {
            showError('Oops! Something went wrong. Please try again later.');
        } finally {
            loader.classList.remove('active');
            submitButton.disabled = false;
            form.removeAttribute('aria-busy');
        }
    });
    submitButton.disabled = false;
})();
