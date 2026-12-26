
    function getCSRFToken() {
        const cookieValue = document.cookie
            .split('; ')
            .find(row => row.startsWith('csrftoken='))
            ?.split('=')[1];
        if (cookieValue) return cookieValue;
        const csrfInput = document.querySelector('[name=csrfmiddlewaretoken]');
        return csrfInput ? csrfInput.value : '';
    }

    function onAreaChange(selectEl) {
        const selectedOpt = selectEl.options[selectEl.selectedIndex];
        const cityName = selectedOpt ? selectedOpt.getAttribute('data-city') : '';
        const cityInput = document.getElementById('cityInput');
        if (cityName && cityInput && (!cityInput.value || cityInput.dataset.autoFilled === 'true' || cityInput.value === '')) {
            cityInput.value = cityName;
            cityInput.dataset.autoFilled = 'true';
        }

        // Filter subarea options based on selected area
        filterSubareaDropdown(selectEl.value);
    }

    function filterSubareaDropdown(areaId) {
        const subareaSelect = document.getElementById('subareaSelect');
        if (!subareaSelect) return;
        const options = subareaSelect.querySelectorAll('option');
        options.forEach(opt => {
            if (!opt.value) return; // Keep "Select Subarea"
            const optAreaId = opt.getAttribute('data-area-id');
            const isAllowed = !areaId || optAreaId === String(areaId);
            opt.disabled = !isAllowed;
            opt.hidden = !isAllowed;
            if (!isAllowed && opt.selected) {
                subareaSelect.value = '';
            }
        });
        if (typeof window.refreshERPSelect === 'function') {
            window.refreshERPSelect(subareaSelect, subareaSelect.value);
        }
    }

    // Modal 1: Submit New Area via AJAX
    function submitQuickArea(event) {
        event.preventDefault();
        const cityInput = document.getElementById('newAreaCity');
        const codeInput = document.getElementById('newAreaCode');
        const alertBox = document.getElementById('quickAreaAlert');
        const submitBtn = document.getElementById('saveAreaSubmitBtn');
        const spinner = document.getElementById('saveAreaSpinner');

        const city = cityInput.value.trim();
        const code = codeInput.value.trim();

        if (!city) {
            alertBox.textContent = 'City / Area Name is required.';
            alertBox.classList.remove('d-none');
            return;
        }

        alertBox.classList.add('d-none');
        submitBtn.disabled = true;
        spinner.classList.remove('d-none');

        const formData = new FormData();
        formData.append('city', city);
        formData.append('code', code);
        formData.append('ajax', '1');

        fetch("${window.customerFormConfig.areaCreateUrl}", {
            method: 'POST',
            headers: {
                'X-CSRFToken': getCSRFToken(),
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: formData
        })
        .then(response => response.json().then(data => ({ status: response.status, data })))
        .then(({ status, data }) => {
            submitBtn.disabled = false;
            spinner.classList.add('d-none');

            if (data.status === 'success' || (data.id && status < 400)) {
                // Add to main Area dropdown and select it
                const areaSelect = document.getElementById('areaSelect');
                const newOpt = document.createElement('option');
                newOpt.value = data.id;
                newOpt.textContent = data.city + (data.code ? ` [${data.code}]` : '');
                newOpt.setAttribute('data-city', data.city);
                newOpt.setAttribute('data-code', data.code || '');
                newOpt.selected = true;
                areaSelect.appendChild(newOpt);

                // Also add to Subarea modal parent area select
                const parentAreaSelect = document.getElementById('newSubareaParent');
                if (parentAreaSelect) {
                    const pOpt = document.createElement('option');
                    pOpt.value = data.id;
                    pOpt.textContent = data.city + (data.code ? ` [${data.code}]` : '');
                    parentAreaSelect.appendChild(pOpt);
                }

                // Trigger area change to fill city
                onAreaChange(areaSelect);

                // Close Modal
                const modalEl = document.getElementById('quickAreaModal');
                const modalInstance = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
                modalInstance.hide();

                // Reset modal form
                cityInput.value = '';
                codeInput.value = '';

                // Toast/Feedback
                if (typeof showERPToast === 'function') {
                    showERPToast(`Area "${data.city}" created and selected!`, 'success');
                }
            } else {
                alertBox.textContent = data.message || 'Error creating Area. Please check and try again.';
                alertBox.classList.remove('d-none');
            }
        })
        .catch(error => {
            submitBtn.disabled = false;
            spinner.classList.add('d-none');
            console.error('Error creating area:', error);
            alertBox.textContent = 'Server communication error. Please try again.';
            alertBox.classList.remove('d-none');
        });
    }

    // Modal 2: Submit New Subarea via AJAX
    function submitQuickSubarea(event) {
        event.preventDefault();
        const parentSelect = document.getElementById('newSubareaParent');
        const nameInput = document.getElementById('newSubareaName');
        const alertBox = document.getElementById('quickSubareaAlert');
        const submitBtn = document.getElementById('saveSubareaSubmitBtn');
        const spinner = document.getElementById('saveSubareaSpinner');

        const areaId = parentSelect.value;
        const name = nameInput.value.trim();

        if (!areaId || !name) {
            alertBox.textContent = 'Parent Area and Subarea Name are required.';
            alertBox.classList.remove('d-none');
            return;
        }

        alertBox.classList.add('d-none');
        submitBtn.disabled = true;
        spinner.classList.remove('d-none');

        const formData = new FormData();
        formData.append('area', areaId);
        formData.append('name', name);
        formData.append('ajax', '1');

        fetch("${window.customerFormConfig.subareaCreateUrl}", {
            method: 'POST',
            headers: {
                'X-CSRFToken': getCSRFToken(),
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: formData
        })
        .then(response => response.json().then(data => ({ status: response.status, data })))
        .then(({ status, data }) => {
            submitBtn.disabled = false;
            spinner.classList.add('d-none');

            if (data.status === 'success' || (data.id && status < 400)) {
                // Add to subarea dropdown and select it
                const subareaSelect = document.getElementById('subareaSelect');
                const newOpt = document.createElement('option');
                newOpt.value = data.id;
                newOpt.textContent = `${data.name} (${data.area_city || ''})`;
                newOpt.setAttribute('data-area-id', data.area_id);
                newOpt.selected = true;
                subareaSelect.appendChild(newOpt);

                // Close modal
                const modalEl = document.getElementById('quickSubareaModal');
                const modalInstance = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
                modalInstance.hide();

                // Reset modal form
                nameInput.value = '';

                // Toast/Feedback
                if (typeof showERPToast === 'function') {
                    showERPToast(`Subarea "${data.name}" created and selected!`, 'success');
                }
            } else {
                alertBox.textContent = data.message || 'Error creating Subarea. Please check and try again.';
                alertBox.classList.remove('d-none');
            }
        })
        .catch(error => {
            submitBtn.disabled = false;
            spinner.classList.add('d-none');
            console.error('Error creating subarea:', error);
            alertBox.textContent = 'Server communication error. Please try again.';
            alertBox.classList.remove('d-none');
        });
    }

    // Keyboard Shortcuts: Alt+A for Area Modal, Alt+S for Subarea Modal
    document.addEventListener('keydown', function(e) {
        if (e.altKey && (e.key === 'a' || e.key === 'A')) {
            e.preventDefault();
            const modalEl = document.getElementById('quickAreaModal');
            if (modalEl) {
                const modal = new bootstrap.Modal(modalEl);
                modal.show();
            }
        } else if (e.altKey && (e.key === 's' || e.key === 'S')) {
            e.preventDefault();
            const modalEl = document.getElementById('quickSubareaModal');
            if (modalEl) {
                const areaSelect = document.getElementById('areaSelect');
                const parentSelect = document.getElementById('newSubareaParent');
                if (areaSelect && parentSelect && areaSelect.value) {
                    parentSelect.value = areaSelect.value;
                }
                const modal = new bootstrap.Modal(modalEl);
                modal.show();
            }
        }
    });

    // When Subarea modal opens, sync current area
    document.getElementById('quickSubareaModal')?.addEventListener('show.bs.modal', function() {
        const areaSelect = document.getElementById('areaSelect');
        const parentSelect = document.getElementById('newSubareaParent');
        if (areaSelect && parentSelect && areaSelect.value) {
            parentSelect.value = areaSelect.value;
        }
    });

    // Auto focus inputs when modals open
    document.getElementById('quickAreaModal')?.addEventListener('shown.bs.modal', function() {
        document.getElementById('newAreaCity')?.focus();
    });
    document.getElementById('quickSubareaModal')?.addEventListener('shown.bs.modal', function() {
        document.getElementById('newSubareaName')?.focus();
    });

    // Initial filter on page load
    document.addEventListener('DOMContentLoaded', function() {
        const areaSelect = document.getElementById('areaSelect');
        if (areaSelect && areaSelect.value) {
            filterSubareaDropdown(areaSelect.value);
        }
    });
