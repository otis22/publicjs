(function () {
    // Match the entire hostname, including exactly one clinic label.
    const clinicHost = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:vetmanager\.ru|vetmanager2\.ru|vetmanager\.cloud|drcloudy\.com)|vm2\.alfavet\.by)$/i;

    function getClinicHost(address) {
        // A pasted CRM URL may include a path, query or fragment. Never forward them.
        const host = address.trim().replace(/^https:\/\//i, '').split(/[/?#]/, 1)[0];
        return clinicHost.test(host) ? host.toLowerCase() : null;
    }

    function importUrl(button, host) {
        const target = new URL('https://' + host + '/import_content.php');
        target.searchParams.set('type', button.dataset.type);
        target.searchParams.set('url', button.dataset.url);
        return target.href;
    }

    // Temporary compatibility for CRM versions that send only the clinic name.
    async function importByName(button, name) {
        // Open during the click so a slow lookup does not trigger a popup blocker.
        const tab = window.open('about:blank', '_blank');
        if (tab) {
            tab.opener = null;
            tab.document.body.textContent = 'Ищем адрес клиники…';
        }
        try {
            const response = await fetch('https://billing-api.vetmanager.cloud/host/' + name, {
                signal: AbortSignal.timeout(10000),
                referrerPolicy: 'no-referrer'
            });
            if (!response.ok) throw new Error('Clinic lookup failed');
            const data = await response.json();
            const host = typeof data.url === 'string' ? data.url.toLowerCase() : '';
            const clinic = host === 'vm2.alfavet.by' ? 'alfavet' : host.split('.')[0];
            if (data.success === false || data.protocol !== 'https' || !clinicHost.test(host) || clinic !== name) {
                throw new Error('Unexpected clinic address');
            }
            if (tab && tab.closed) return;
            const target = importUrl(button, host);
            if (tab) tab.location.replace(target);
            else window.location.assign(target);
        } catch {
            if (tab && tab.closed) return;
            if (tab) tab.close();
            askForAddress(button, 'Не удалось определить адрес клиники. Введите полный адрес CRM.');
        }
    }

    function startImport(button, address, allowShortName) {
        const host = getClinicHost(address);
        if (host) {
            window.open(importUrl(button, host), '_blank', 'noopener,noreferrer');
            return true;
        }
        const name = address.trim().toLowerCase();
        if (allowShortName && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(name)) {
            importByName(button, name);
            return true;
        }
        return false;
    }

    function askForAddress(button, message = 'Введите адрес CRM или короткое имя клиники') {
        const dialog = document.createElement('dialog');
        dialog.style.cssText = 'width: min(440px, 90vw); padding: 24px; border: 0; border-radius: 8px; margin: auto;';
        dialog.innerHTML = `
            <form>
                <label for="popup-url"></label>
                <input id="popup-url" type="text" required autofocus
                    style="display: block; width: 100%; margin: 12px 0;"
                    placeholder="https://clinic.vetmanager.ru">
                <button type="submit">Импортировать</button>
                <button type="button">Отмена</button>
            </form>`;
        dialog.querySelector('label').textContent = message;
        const input = dialog.querySelector('input');
        input.addEventListener('input', () => input.setCustomValidity(''));
        dialog.querySelector('form').addEventListener('submit', event => {
            event.preventDefault();
            if (!startImport(button, input.value, true)) {
                input.setCustomValidity('Проверьте адрес CRM. Пример — clinic.vetmanager.ru или clinic.');
                input.reportValidity();
                return;
            }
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
        const hosts = params.getAll('host');
        if (hosts.length === 1 && startImport(button, hosts[0], false)) return;

        const domains = params.getAll('domain');
        const legacy = button.dataset.domain || (!hosts.length && domains.length === 1 ? domains[0] : '');
        if (!startImport(button, legacy, true)) askForAddress(button);
    });
})();

