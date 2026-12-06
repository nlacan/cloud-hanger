// ==============================================================================
// File: static/js/tag_picker.js
// Description: Shared custom tag dropdown renderer, duplicate tag/option validator,
//              and inline option creator/deleter for all 3 tagging screens.
// ==============================================================================
(function () {
    const schemaEl = document.getElementById('custom-schema-data');
    if (!schemaEl) return;

    let schema = JSON.parse(schemaEl.textContent || '{}');
    const selectedEl = document.getElementById('selected-custom-tags-data');
    const selectedTags = selectedEl ? JSON.parse(selectedEl.textContent || '{}') : {};

    const container = document.getElementById('tagScreenContainer');
    const csrfToken = container ? container.dataset.csrf : '';

    const openEditModalBtn = document.getElementById('openEditTagsModalBtn');
    const editTagsModal = document.getElementById('editTagsModal');
    const closeEditModalBtn = document.getElementById('closeEditTagsModalBtn');
    const doneEditModalBtn = document.getElementById('doneEditTagsModalBtn');

    const popupError = document.getElementById('tagPopupError');
    const newCatInput = document.getElementById('newCatNameInput');
    const addTagBtn = document.getElementById('saveNewCatBtn');

    const customScrollBody = document.getElementById('customTagsScrollBody');
    const editTagsList = document.getElementById('editTagsScrollList');
    const hiddenJsonInput = document.getElementById('customTagsJson');

    let activeOptCategory = null;

    function syncHiddenInput() {
        hiddenJsonInput.value = JSON.stringify(selectedTags);
    }

    function showModalError(msg) {
        popupError.textContent = msg;
        popupError.style.display = 'block';
    }

    function clearModalError() {
        popupError.style.display = 'none';
    }

    openEditModalBtn.addEventListener('click', () => {
        clearModalError();
        newCatInput.value = '';
        activeOptCategory = null;
        renderEditModalList();
        editTagsModal.style.display = 'flex';
    });

    function closeEditModal() {
        editTagsModal.style.display = 'none';
        renderDropdownGrid();
    }

    closeEditModalBtn.addEventListener('click', closeEditModal);
    doneEditModalBtn.addEventListener('click', closeEditModal);
    editTagsModal.addEventListener('click', (e) => {
        if (e.target === editTagsModal) closeEditModal();
    });

    addTagBtn.addEventListener('click', () => {
        clearModalError();
        const catRaw = newCatInput.value.trim();

        if (!catRaw) {
            showModalError('Please enter a tag name first!');
            return;
        }

        const existingCatKey = Object.keys(schema).find(
            (k) => k.toLowerCase() === catRaw.toLowerCase()
        );
        if (existingCatKey) {
            showModalError(`Tag "${existingCatKey}" already exists!`);
            return;
        }

        schema[catRaw] = [];
        activeOptCategory = catRaw;
        newCatInput.value = '';
        renderEditModalList();
        renderDropdownGrid();
    });

    async function syncBackendDelete(payload) {
        if (!csrfToken) return;
        try {
            await fetch('/api/tags/manage/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': csrfToken
                },
                body: JSON.stringify(payload)
            });
        } catch (err) {
            // Keep UI responsive
        }
    }

    function renderEditModalList() {
        editTagsList.innerHTML = '';
        const cats = Object.keys(schema);
        if (cats.length === 0) {
            editTagsList.innerHTML = '<p class="empty-tags-centered">No custom tags added yet.</p>';
            return;
        }

        cats.forEach((cat) => {
            const card = document.createElement('div');
            card.className = 'edit-cat-card';

            const top = document.createElement('div');
            top.className = 'edit-cat-header';
            top.innerHTML = `<span class="edit-cat-name">${cat}</span>`;

            const actions = document.createElement('div');
            actions.className = 'edit-cat-actions';

            const plusOptBtn = document.createElement('button');
            plusOptBtn.type = 'button';
            plusOptBtn.className = 'btn-add-opt-mini';
            plusOptBtn.textContent = '+ Option';
            plusOptBtn.addEventListener('click', () => {
                clearModalError();
                activeOptCategory = activeOptCategory === cat ? null : cat;
                renderEditModalList();
            });

            const delCatBtn = document.createElement('button');
            delCatBtn.type = 'button';
            delCatBtn.className = 'btn-del-cat-mini';
            delCatBtn.textContent = 'Delete';
            delCatBtn.addEventListener('click', async () => {
                delete schema[cat];
                delete selectedTags[cat];
                if (activeOptCategory === cat) activeOptCategory = null;
                syncHiddenInput();
                renderEditModalList();
                renderDropdownGrid();
                await syncBackendDelete({ action: 'delete_category', category: cat });
            });

            actions.appendChild(plusOptBtn);
            actions.appendChild(delCatBtn);
            top.appendChild(actions);
            card.appendChild(top);

            if (activeOptCategory === cat) {
                const optRow = document.createElement('div');
                optRow.className = 'inline-opt-adder';

                const optInput = document.createElement('input');
                optInput.type = 'text';
                optInput.className = 'inline-opt-input';
                optInput.placeholder = `New ${cat} option...`;

                const optSaveBtn = document.createElement('button');
                optSaveBtn.type = 'button';
                optSaveBtn.className = 'btn-inline-opt-save';
                optSaveBtn.textContent = 'Add';
                optSaveBtn.addEventListener('click', () => {
                    clearModalError();
                    const optVal = optInput.value.trim();
                    if (!optVal) {
                        showModalError('Please enter an option name!');
                        return;
                    }
                    const dupOpt = schema[cat].find(
                        (o) => o.toLowerCase() === optVal.toLowerCase()
                    );
                    if (dupOpt) {
                        showModalError(`"${dupOpt}" already exists under "${cat}"!`);
                        return;
                    }
                    schema[cat].push(optVal);
                    selectedTags[cat] = [optVal];
                    syncHiddenInput();
                    renderEditModalList();
                    renderDropdownGrid();
                });

                optRow.appendChild(optInput);
                optRow.appendChild(optSaveBtn);
                card.appendChild(optRow);
                setTimeout(() => optInput.focus(), 20);
            }

            const optsWrap = document.createElement('div');
            optsWrap.className = 'edit-opts-wrap';

            schema[cat].forEach((opt) => {
                const pill = document.createElement('div');
                pill.className = 'edit-opt-pill';
                pill.innerHTML = `<span>${opt}</span>`;

                const delOptBtn = document.createElement('button');
                delOptBtn.type = 'button';
                delOptBtn.title = 'Delete option';
                delOptBtn.innerHTML = '&times;';
                delOptBtn.addEventListener('click', async () => {
                    schema[cat] = schema[cat].filter((x) => x !== opt);
                    if (selectedTags[cat]) {
                        selectedTags[cat] = selectedTags[cat].filter((x) => x !== opt);
                        if (selectedTags[cat].length === 0) delete selectedTags[cat];
                    }
                    syncHiddenInput();
                    renderEditModalList();
                    renderDropdownGrid();
                    await syncBackendDelete({ action: 'delete_option', category: cat, option: opt });
                });

                pill.appendChild(delOptBtn);
                optsWrap.appendChild(pill);
            });

            card.appendChild(optsWrap);
            editTagsList.appendChild(card);
        });
    }

    function renderDropdownGrid() {
        customScrollBody.innerHTML = '';
        const cats = Object.keys(schema).filter((c) => schema[c].length > 0);

        if (cats.length === 0) {
            customScrollBody.innerHTML = '<div class="empty-tags-centered">No custom tags added yet</div>';
            return;
        }

        const grid = document.createElement('div');
        grid.className = 'custom-dropdown-grid';

        cats.forEach((cat) => {
            const group = document.createElement('div');
            group.className = 'select-group';

            const label = document.createElement('label');
            label.className = 'mini-pill-label';
            label.textContent = cat;

            const select = document.createElement('select');
            select.className = 'pill-select';

            const noneOpt = document.createElement('option');
            noneOpt.value = '';
            noneOpt.textContent = 'Any / None';
            select.appendChild(noneOpt);

            const currentVal = (selectedTags[cat] && selectedTags[cat][0]) || '';

            schema[cat].forEach((optVal) => {
                const opt = document.createElement('option');
                opt.value = optVal;
                opt.textContent = optVal;
                if (optVal === currentVal) opt.selected = true;
                select.appendChild(opt);
            });

            select.addEventListener('change', () => {
                if (select.value) {
                    selectedTags[cat] = [select.value];
                } else {
                    delete selectedTags[cat];
                }
                syncHiddenInput();
            });

            group.appendChild(label);
            group.appendChild(select);
            grid.appendChild(group);
            });
            customScrollBody.appendChild(grid);
            }
            syncHiddenInput();
            renderDropdownGrid();
})();