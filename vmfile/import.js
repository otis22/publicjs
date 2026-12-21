(function () {
    // Match the entire hostname, including exactly one clinic label.
    const clinicHost = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:vetmanager\.ru|vetmanager2\.ru|vetmanager\.cloud|drcloudy\.com)|vm2\.alfavet\.by)$/i;

    function getClinicHost(address) {
        // A pasted CRM URL may include a path, query or fragment. Never forward them.
        const host = address.trim().replace(/^https:\/\//i, '').split(/[/?#]/, 1)[0];
        return clinicHost.test(host) ? host.toLowerCase() : null;
    }

    function importFile(button, host) {
        const target = new URL('https://' + host + '/import_content.php');
        target.searchParams.set('type', button.dataset.type);
        target.searchParams.set('url', button.dataset.url);
        window.open(target.href, '_blank', 'noopener,noreferrer');
    }

    function askForAddress(button) {
        const dialog = document.createElement('dialog');
        dialog.style.cssText = 'width: min(440px, 90vw); padding: 24px; border: 0; border-radius: 8px; margin: auto;';
        dialog.innerHTML = `
            <form>
                <label for="popup-url">Введите полный адрес вашей CRM</label>
                <input id="popup-url" type="text" required autofocus
                    style="display: block; width: 100%; margin: 12px 0;"
                    placeholder="https://clinic.vetmanager.ru">
                <button type="submit">Импортировать</button>
                <button type="button">Отмена</button>
            </form>`;
        const input = dialog.querySelector('input');
        input.addEventListener('input', () => input.setCustomValidity(''));
        dialog.querySelector('form').addEventListener('submit', event => {
            event.preventDefault();
            const host = getClinicHost(input.value);
            if (!host) {
                input.setCustomValidity('Проверьте адрес CRM. Укажите домен целиком, например clinic.vetmanager.ru');
                input.reportValidity();
                return;
            }
            importFile(button, host);
            dialog.close();
        });
        dialog.querySelector('[type="button"]').addEventListener('click', () => dialog.close());
        dialog.addEventListener('close', () => dialog.remove());
        document.body.appendChild(dialog);
        dialog.showModal();
    }

    document.addEventListener('click', event => {
        const button = event.target.closest('.vm-import-button');
        if (!button) return;
        event.preventDefault();

        const params = new URLSearchParams(window.location.search);
        const addresses = params.getAll(params.has('host') ? 'host' : 'domain');
        const address = button.dataset.domain || (addresses.length === 1 ? addresses[0] : '');
        const host = getClinicHost(address);
        if (host) {
            importFile(button, host);
        } else {
            askForAddress(button);
        }
    });
})();

