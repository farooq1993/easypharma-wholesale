
async function submitQuickMaster(event, masterType) {
    event.preventDefault();
    const form = event.currentTarget;
    const config = {
        company: { alertId: 'quickCompanyAlert', modalId: 'quickCompanyModal', selectId: 'companySelect' },
        type: { alertId: 'quickTypeAlert', modalId: 'quickTypeModal', selectId: 'productTypeSelect' },
        drug: { alertId: 'quickDrugAlert', modalId: 'quickDrugModal', selectId: 'drugCompositionSelect' },
        tax: { alertId: 'quickTaxAlert', modalId: 'quickTaxModal', selectId: 'taxSlabSelect' },
        schedule: { alertId: 'quickScheduleAlert', modalId: 'quickScheduleModal', selectId: 'scheduleSelect' }
    }[masterType];
    const alertBox = document.getElementById(config.alertId);
    const submitButton = form.querySelector('button[type="submit"]');

    alertBox.textContent = '';
    alertBox.classList.add('d-none');
    submitButton.disabled = true;

    try {
        const response = await fetch(form.action, {
            method: 'POST',
            headers: {
                'X-CSRFToken': form.querySelector('[name="csrfmiddlewaretoken"]').value,
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: new FormData(form)
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.status !== 'success') {
            throw new Error(data.message || 'Unable to save. Please check the details and try again.');
        }

        const select = document.getElementById(config.selectId);
        const option = document.createElement('option');
        option.value = data.id;
        if (masterType === 'company') {
            option.textContent = data.name;
        } else if (masterType === 'type' || masterType === 'drug') {
            option.textContent = data.name;
        } else if (masterType === 'tax') {
            option.textContent = `${data.name} (${data.rate}%)`;
            option.dataset.rate = data.rate;
        } else {
            option.textContent = `${data.name} (${data.code}) ${data.requires_prescription ? '[Rx]' : '[OTC]'}`;
        }
        option.selected = true;
        select.appendChild(option);
        select.dispatchEvent(new Event('change', { bubbles: true }));

        bootstrap.Modal.getOrCreateInstance(document.getElementById(config.modalId)).hide();
        form.reset();
        if (typeof showERPToast === 'function') {
            showERPToast(`${data.name} added and selected.`, 'success');
        }
    } catch (error) {
        alertBox.textContent = error.message || 'Server communication error. Please try again.';
        alertBox.classList.remove('d-none');
    } finally {
        submitButton.disabled = false;
    }
}

document.addEventListener('keydown', function(event) {
    if (!event.ctrlKey || !event.altKey || event.shiftKey || event.metaKey) return;
    const shortcuts = { c: 'quickCompanyModal', t: 'quickTypeModal' };
    const modalId = shortcuts[event.key.toLowerCase()];
    if (!modalId) return;

    event.preventDefault();
    bootstrap.Modal.getOrCreateInstance(document.getElementById(modalId)).show();
});

document.addEventListener('shown.bs.modal', function(event) {
    const firstInput = event.target.querySelector('form input:not([type="hidden"]):not([type="checkbox"]), form select, form textarea');
    if (firstInput) firstInput.focus();
});

document.addEventListener('keydown', function(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.target.tagName === 'TEXTAREA') return;
    const form = event.target.closest('form[data-enter-navigation]');
    if (!form || !(event.target.matches('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select'))) return;

    const fields = Array.from(form.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]), select, textarea'))
        .filter(field => !field.disabled && field.getClientRects().length > 0);
    const currentIndex = fields.indexOf(event.target);
    if (currentIndex >= 0 && currentIndex < fields.length - 1) {
        event.preventDefault();
        fields[currentIndex + 1].focus();
    }
});
