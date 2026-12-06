// ==============================================================================
// File: static/js/outfit_manager.js
// Description: 3-tab Outfit Manager—drag-and-drop square canvas, layer sidebar,
//              "Give me an outfit!" randomizer, flying save animation, & calendar.
// ==============================================================================
(function () {
    const shell = document.getElementById('outfitManagerShell');
    if (!shell) return;

    const csrfToken = shell.dataset.csrf;
    const allItems = JSON.parse(document.getElementById('om-items-data').textContent || '[]');
    let savedOutfits = JSON.parse(document.getElementById('om-outfits-data').textContent || '[]');
    const presets = JSON.parse(document.getElementById('om-presets-data').textContent || '{}');
    const baseMondayStr = JSON.parse(document.getElementById('om-current-monday').textContent || '""');
    const plansMap = JSON.parse(document.getElementById('om-plans-map').textContent || '{}');

    const subnavBtns = document.querySelectorAll('.subnav-tab-btn');
    const subviews = ['builderView', 'calendarView', 'savedView'];

    function switchSubView(targetId) {
        subnavBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.subview === targetId));
        subviews.forEach((id) => {
            document.getElementById(id).style.display = id === targetId ? 'flex' : 'none';
        });
        if (targetId === 'calendarView') renderWeeklyCalendar();
        if (targetId === 'savedView') renderSavedOutfits();
    }

    subnavBtns.forEach((btn) => {
        btn.addEventListener('click', () => switchSubView(btn.dataset.subview));
    });

    const canvasStage = document.getElementById('outfitCanvasStage');
    const canvasHint = document.getElementById('canvasEmptyHint');
    const layersList = document.getElementById('selectedLayersList');
    const shelfEl = document.getElementById('builderItemsShelf');

    let activeShelfCat = 'Top';
    let placedLayers = [];
    let selectedUid = null;
    let uidCounter = 1;

    function addItemToCanvas(item, customX, customY) {
        const w = canvasStage.clientWidth || 228;
        const h = canvasStage.clientHeight || 228;
        const maxX = Math.max(8, w - 84);
        const maxY = Math.max(8, h - 84);

        const defaultYByType = { Top: 10, Bottom: 74, Shoes: 136, Accessories: 18 };
        const x = typeof customX === 'number'
            ? customX
            : Math.min(maxX, Math.max(8, (maxX / 2) + (placedLayers.length * 6 - 10)));
        const y = typeof customY === 'number'
            ? customY
            : Math.min(maxY, defaultYByType[item.item_type] || 32);

        const uid = `layer_${uidCounter++}`;
        placedLayers.push({ uid, item, x, y });
        selectedUid = uid;
        renderCanvasAndLayers();
    }
    function renderCanvasAndLayers() {
        canvasStage.querySelectorAll('.canvas-placed-item').forEach((el) => el.remove());
        canvasHint.style.display = placedLayers.length ? 'none' : 'flex';
        layersList.innerHTML = '';

        placedLayers.forEach((layer) => {
            const el = document.createElement('div');
            el.className = 'canvas-placed-item' + (layer.uid === selectedUid ? ' is-selected' : '');
            el.style.left = `${layer.x}px`;
            el.style.top = `${layer.y}px`;
            el.innerHTML = `<img src="${layer.item.image_url}" alt="${layer.item.item_type}">`;

            let dragging = false;
            let startClientX = 0;
            let startClientY = 0;
            let startLeft = 0;
            let startTop = 0;

            el.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
                selectedUid = layer.uid;
                dragging = true;
                startClientX = e.clientX;
                startClientY = e.clientY;
                startLeft = layer.x;
                startTop = layer.y;
                el.setPointerCapture(e.pointerId);
                canvasStage.querySelectorAll('.canvas-placed-item').forEach((n) => n.classList.remove('is-selected'));
                el.classList.add('is-selected');
                renderLayersSidebar();
            });

            el.addEventListener('pointermove', (e) => {
                if (!dragging) return;
                const stageW = canvasStage.clientWidth || 228;
                const stageH = canvasStage.clientHeight || 228;
                const nx = Math.max(0, Math.min(stageW - 84, startLeft + (e.clientX - startClientX)));
                const ny = Math.max(0, Math.min(stageH - 84, startTop + (e.clientY - startClientY)));
                layer.x = nx;
                layer.y = ny;
                el.style.left = `${nx}px`;
                el.style.top = `${ny}px`;
            });

            el.addEventListener('pointerup', () => {
                dragging = false;
            });

            canvasStage.appendChild(el);
        });

        renderLayersSidebar();
    }

    function renderLayersSidebar() {
        layersList.innerHTML = '';
        placedLayers.forEach((layer) => {
            const card = document.createElement('div');
            card.className = 'layer-thumb-card' + (layer.uid === selectedUid ? ' is-selected' : '');
            card.innerHTML = `<img src="${layer.item.image_url}" alt="${layer.item.item_type}">`;

            card.addEventListener('click', () => {
                selectedUid = layer.uid;
                renderCanvasAndLayers();
            });

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn-remove-layer';
            delBtn.innerHTML = '&times;';
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                placedLayers = placedLayers.filter((l) => l.uid !== layer.uid);
                if (selectedUid === layer.uid) selectedUid = null;
                renderCanvasAndLayers();
            });

            card.appendChild(delBtn);
            layersList.appendChild(card);
        });
    }

    canvasStage.addEventListener('pointerdown', (e) => {
        if (e.target === canvasStage) {
            selectedUid = null;
            renderCanvasAndLayers();
        }
    });

    canvasStage.addEventListener('dragover', (e) => e.preventDefault());
    canvasStage.addEventListener('drop', (e) => {
        e.preventDefault();
        const itemId = Number(e.dataTransfer.getData('text/plain'));
        const item = allItems.find((i) => i.id === itemId);
        if (!item) return;
        const rect = canvasStage.getBoundingClientRect();
        const x = Math.max(0, Math.min(rect.width - 84, e.clientX - rect.left - 42));
        const y = Math.max(0, Math.min(rect.height - 84, e.clientY - rect.top - 42));
        addItemToCanvas(item, x, y);
    });

    function renderBuilderShelf() {
        shelfEl.innerHTML = '';
        const catItems = allItems.filter((i) => i.item_type === activeShelfCat);
        if (!catItems.length) {
            shelfEl.innerHTML = `<p class="empty-tags-centered" style="padding: 12px;">No ${activeShelfCat} items yet.</p>`;
            return;
        }
        catItems.forEach((item) => {
            const card = document.createElement('div');
            card.className = 'shelf-clothing-card';
            card.draggable = true;
            card.innerHTML = `<img src="${item.image_url}" alt="${item.item_type}">`;
            card.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('text/plain', String(item.id));
            });
            card.addEventListener('click', () => addItemToCanvas(item));
            shelfEl.appendChild(card);
        });
    }

    document.querySelectorAll('.builder-cat-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.builder-cat-btn').forEach((b) => b.classList.remove('is-active'));
            btn.classList.add('is-active');
            activeShelfCat = btn.dataset.cat;
            renderBuilderShelf();
        });
    });
    const randModal = document.getElementById('randomizeOutfitModal');
    const randFilters = { color: '', occasion: '', silhouette: '' };

    function buildRandChips(id, list, key) {
        const wrap = document.getElementById(id);
        (list || []).forEach((val) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'tag-chip';
            chip.textContent = val;
            chip.addEventListener('click', () => {
                const same = randFilters[key] === val;
                wrap.querySelectorAll('.tag-chip').forEach((c) => c.classList.remove('is-selected'));
                randFilters[key] = same ? '' : val;
                if (!same) chip.classList.add('is-selected');
            });
            wrap.appendChild(chip);
        });
    }

    buildRandChips('randColorChips', presets.colors, 'color');
    buildRandChips('randOccasionChips', presets.occasions, 'occasion');
    buildRandChips('randSilhouetteChips', presets.silhouettes, 'silhouette');

    document.getElementById('openRandomizeBtn').addEventListener('click', () => {
        randModal.style.display = 'flex';
    });
    document.getElementById('closeRandomizeBtn').addEventListener('click', () => {
        randModal.style.display = 'none';
    });
    document.getElementById('clearRandTagsBtn').addEventListener('click', () => {
        Object.assign(randFilters, { color: '', occasion: '', silhouette: '' });
        randModal.querySelectorAll('.tag-chip').forEach((c) => c.classList.remove('is-selected'));
    });

    document.getElementById('runRandomizeBtn').addEventListener('click', () => {
        randModal.style.display = 'none';
        placedLayers = [];
        selectedUid = null;

        const w = canvasStage.clientWidth || 228;
        const cx = Math.max(8, (w - 84) / 2);
        const slotY = { Top: 8, Bottom: 72, Shoes: 136, Accessories: 16 };
        const slotX = { Top: cx, Bottom: cx, Shoes: cx, Accessories: Math.min(w - 86, cx + 44) };

        ['Top', 'Bottom', 'Shoes', 'Accessories'].forEach((type) => {
            const pool = allItems.filter((it) => it.item_type === type);
            if (!pool.length) return;
            const matched = pool.filter((it) => {
                if (randFilters.color && it.color !== randFilters.color) return false;
                if (randFilters.occasion && it.occasion !== randFilters.occasion) return false;
                if (randFilters.silhouette && it.silhouette !== randFilters.silhouette) return false;
                return true;
            });
            const candidates = matched.length ? matched : pool;
            const chosen = candidates[Math.floor(Math.random() * candidates.length)];
            addItemToCanvas(chosen, slotX[type], slotY[type]);
        });
    });
    const saveModal = document.getElementById('saveOutfitModal');
    const saveErr = document.getElementById('saveOutfitError');
    const outfitNameInput = document.getElementById('outfitNameInput');

    document.getElementById('openSaveOutfitBtn').addEventListener('click', () => {
        saveErr.style.display = 'none';
        outfitNameInput.value = '';
        saveModal.style.display = 'flex';
        outfitNameInput.focus();
    });

    document.getElementById('cancelSaveOutfitBtn').addEventListener('click', () => {
        saveModal.style.display = 'none';
    });

    function animateOutfitFlyToSaved(onComplete) {
        const srcRect = canvasStage.getBoundingClientRect();
        const destRect = document.getElementById('savedSubnavTab').getBoundingClientRect();

        const flyer = document.createElement('div');
        flyer.className = 'flying-outfit-clone';
        flyer.style.left = `${srcRect.left}px`;
        flyer.style.top = `${srcRect.top}px`;
        flyer.style.width = `${srcRect.width}px`;
        flyer.style.height = `${srcRect.height}px`;
        document.body.appendChild(flyer);

        requestAnimationFrame(() => {
            flyer.style.left = `${destRect.left + destRect.width / 2 - 14}px`;
            flyer.style.top = `${destRect.top + destRect.height / 2 - 14}px`;
            flyer.style.width = '28px';
            flyer.style.height = '28px';
            flyer.style.opacity = '0.25';
        });

        setTimeout(() => {
            flyer.remove();
            if (onComplete) onComplete();
        }, 660);
    }

    document.getElementById('confirmSaveOutfitBtn').addEventListener('click', async () => {
        const name = outfitNameInput.value.trim();
        if (!name) {
            saveErr.textContent = 'Please give your outfit a name!';
            saveErr.style.display = 'block';
            return;
        }
        if (!placedLayers.length) {
            saveErr.textContent = 'Add at least one clothing item to the canvas first!';
            saveErr.style.display = 'block';
            return;
        }

        const stageW = canvasStage.clientWidth || 228;
        const stageH = canvasStage.clientHeight || 228;

        const layoutPayload = placedLayers.map((l) => ({
            item_id: l.item.id,
            x: Math.round(l.x),
            y: Math.round(l.y),
            x_pct: Number(((l.x / stageW) * 100).toFixed(1)),
            y_pct: Number(((l.y / stageH) * 100).toFixed(1))
        }));

        const autoOccasions = [...new Set(placedLayers.map((l) => l.item.occasion).filter(Boolean))];
        const autoColors = [...new Set(placedLayers.map((l) => l.item.color).filter(Boolean))];

        const res = await fetch('/api/outfits/save/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': csrfToken
            },
            body: JSON.stringify({
                name,
                canvas_layout: layoutPayload,
                tags: { colors: autoColors, occasions: autoOccasions }
            })
        });

        const data = await res.json();
        if (!res.ok) {
            saveErr.textContent = data.error || 'Could not save outfit.';
            saveErr.style.display = 'block';
            return;
        }

        saveModal.style.display = 'none';
        savedOutfits.unshift(data);

        animateOutfitFlyToSaved(() => {
            placedLayers = [];
            selectedUid = null;
            renderCanvasAndLayers();
            switchSubView('savedView');
        });
    });
    let activeSavedOutfit = null;

    function renderOutfitSnapshotInto(containerEl, outfit) {
        containerEl.innerHTML = '';
        const itemsById = Object.fromEntries((outfit.items || []).map((i) => [i.id, i]));
        const layout = outfit.canvas_layout || [];

        layout.forEach((entry, idx) => {
            const it = itemsById[entry.item_id];
            if (!it) return;
            const img = document.createElement('img');
            img.src = it.image_url;
            img.alt = it.item_type;
            const leftPct = typeof entry.x_pct === 'number'
                ? entry.x_pct
                : Math.min(62, ((entry.x || 20) / 228) * 100);
            const topPct = typeof entry.y_pct === 'number'
                ? entry.y_pct
                : Math.min(62, ((entry.y || 20) / 228) * 100);
            img.style.left = `${leftPct}%`;
            img.style.top = `${topPct}%`;
            img.style.zIndex = String(idx + 1);
            containerEl.appendChild(img);
        });
    }

    function renderSavedOutfits() {
        const vp = document.getElementById('savedOutfitsViewport');
        document.getElementById('savedCountLabel').textContent =
            `${savedOutfits.length} saved outfit${savedOutfits.length === 1 ? '' : 's'}`;
        vp.innerHTML = '';

        if (!savedOutfits.length) {
            vp.innerHTML = '<div class="empty-tags-centered" style="width:100%;">No saved outfits yet. Build one in Builder!</div>';
            document.getElementById('savedScrollTrack').style.display = 'none';
            return;
        }

        const pages = Math.ceil(savedOutfits.length / 4);
        for (let p = 0; p < pages; p++) {
            const page = document.createElement('div');
            page.className = 'cards-page';
            savedOutfits.slice(p * 4, (p + 1) * 4).forEach((outfit) => {
                const card = document.createElement('div');
                card.className = 'saved-outfit-card';

                const star = document.createElement('span');
                star.className = 'saved-star-badge' + (outfit.is_favorite ? ' is-fav' : '');
                star.innerHTML = outfit.is_favorite ? '&#9733;' : '&#9734;';
                card.appendChild(star);

                const miniCanvas = document.createElement('div');
                miniCanvas.className = 'saved-mini-canvas';
                renderOutfitSnapshotInto(miniCanvas, outfit);
                card.appendChild(miniCanvas);

                const pill = document.createElement('div');
                pill.className = 'saved-outfit-pill';
                pill.textContent = outfit.name;
                card.appendChild(pill);

                card.addEventListener('click', () => openSavedDetail(outfit));
                page.appendChild(card);
            });
            vp.appendChild(page);
        }

        const track = document.getElementById('savedScrollTrack');
        track.style.display = pages > 1 ? 'block' : 'none';
    }

    const savedDetailModal = document.getElementById('savedDetailModal');
    const savedStarBtn = document.getElementById('savedDetailStarBtn');

    function openSavedDetail(outfit) {
        activeSavedOutfit = outfit;
        document.getElementById('savedDetailTitle').textContent = outfit.name;
        savedStarBtn.innerHTML = outfit.is_favorite ? '&#9733;' : '&#9734;';
        savedStarBtn.style.color = outfit.is_favorite ? '#e6a800' : 'var(--mid-purple)';

        const box = document.getElementById('savedDetailPreviewBox');
        box.innerHTML = '';
        const itemsById = Object.fromEntries((outfit.items || []).map((i) => [i.id, i]));
        (outfit.canvas_layout || []).forEach((entry, idx) => {
            const it = itemsById[entry.item_id];
            if (!it) return;
            const img = document.createElement('img');
            img.src = it.image_url;
            const leftPct = typeof entry.x_pct === 'number'
                ? entry.x_pct
                : Math.min(62, ((entry.x || 20) / 228) * 100);
            const topPct = typeof entry.y_pct === 'number'
                ? entry.y_pct
                : Math.min(62, ((entry.y || 20) / 228) * 100);
            img.style.position = 'absolute';
            img.style.width = '37%';
            img.style.height = '37%';
            img.style.objectFit = 'contain';
            img.style.left = `${leftPct}%`;
            img.style.top = `${topPct}%`;
            img.style.zIndex = String(idx + 1);
            box.appendChild(img);
        });

        const tagsWrap = document.getElementById('savedDetailTagsWrap');
        const tagList = [
            ...(outfit.tags?.colors || []),
            ...(outfit.tags?.occasions || [])
        ];
        tagsWrap.innerHTML = tagList.map((t) => `<span class="carousel-tag-pill">${t}</span>`).join('');
        savedDetailModal.style.display = 'flex';
    }

    document.getElementById('closeSavedDetailBtn').addEventListener('click', () => {
        savedDetailModal.style.display = 'none';
        renderSavedOutfits();
    });

    savedStarBtn.addEventListener('click', async () => {
        if (!activeSavedOutfit) return;
        const res = await fetch(`/api/outfits/${activeSavedOutfit.id}/favorite/`, {
            method: 'POST',
            headers: { 'X-CSRFToken': csrfToken }
        });
        const data = await res.json();
        activeSavedOutfit.is_favorite = data.is_favorite;
        savedStarBtn.innerHTML = data.is_favorite ? '&#9733;' : '&#9734;';
        savedStarBtn.style.color = data.is_favorite ? '#e6a800' : 'var(--mid-purple)';
    });

    document.getElementById('deleteSavedOutfitBtn').addEventListener('click', async () => {
        if (!activeSavedOutfit) return;
        const res = await fetch(`/api/outfits/${activeSavedOutfit.id}/delete/`, {
            method: 'POST',
            headers: { 'X-CSRFToken': csrfToken }
        });
        const data = await res.json();
        if (data.deleted) {
            savedOutfits = savedOutfits.filter((o) => o.id !== activeSavedOutfit.id);
            savedDetailModal.style.display = 'none';
            renderSavedOutfits();
        }
    });
    let weekOffset = 0;
    const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

    function getMondayIso(offsetWeeks) {
        const parts = baseMondayStr.split('-').map(Number);
        const dt = new Date(parts[0], parts[1] - 1, parts[2]);
        dt.setDate(dt.getDate() + offsetWeeks * 7);
        return dt;
    }

    function formatIso(dt) {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function renderWeeklyCalendar() {
        const monday = getMondayIso(weekOffset);
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);

        document.getElementById('weekRangeLabel').textContent =
            `${monday.getMonth() + 1}/${monday.getDate()} - ${sunday.getMonth() + 1}/${sunday.getDate()}`;

        const wkKey = formatIso(monday);
        const weekData = plansMap[wkKey] || {};
        const board = document.getElementById('weeklyGridBoard');
        board.innerHTML = '';

        for (let d = 0; d < 7; d++) {
            const dayDate = new Date(monday);
            dayDate.setDate(monday.getDate() + d);

            const col = document.createElement('div');
            col.className = 'week-day-column';
            col.innerHTML = `
                <div class="week-day-head">
                    <span>${DAY_LETTERS[d]}</span>
                    <span class="week-day-date">${dayDate.getDate()}</span>
                </div>
            `;

            const slot = document.createElement('div');
            slot.className = 'week-day-slot';
            const assignedId = weekData[String(d)];
            const outfit = savedOutfits.find((o) => o.id === assignedId);

            if (outfit) {
                const stack = document.createElement('div');
                stack.className = 'day-outfit-stack';
                (outfit.items || []).slice(0, 3).forEach((it) => {
                    stack.innerHTML += `<img src="${it.image_url}" alt="${it.item_type}">`;
                });
                stack.innerHTML += `<span class="day-outfit-title">${outfit.name}</span>`;
                slot.appendChild(stack);
            } else {
                slot.innerHTML = '<span class="day-empty-plus">+</span>';
            }

            col.addEventListener('click', () => openCalendarPicker(d));
            col.appendChild(slot);
            board.appendChild(col);
        }
    }

    document.getElementById('prevWeekBtn').addEventListener('click', () => {
        weekOffset -= 1;
        renderWeeklyCalendar();
    });
    document.getElementById('nextWeekBtn').addEventListener('click', () => {
        weekOffset += 1;
        renderWeeklyCalendar();
    });

    const pickerModal = document.getElementById('calendarPickerModal');
    const pickerDaySelect = document.getElementById('pickerDaySelect');

    function openCalendarPicker(dayIdx) {
        pickerDaySelect.value = String(typeof dayIdx === 'number' ? dayIdx : 0);
        const listEl = document.getElementById('pickerOutfitList');
        listEl.innerHTML = '';

        if (!savedOutfits.length) {
            listEl.innerHTML = '<p class="manage-helper-text text-center">Save an outfit in Builder first!</p>';
        } else {
            savedOutfits.forEach((outfit) => {
                const row = document.createElement('div');
                row.className = 'picker-outfit-row';
                const thumbs = (outfit.items || []).slice(0, 3).map((i) => `<img src="${i.image_url}" alt="">`).join('');
                row.innerHTML = `<span>${outfit.name}</span><div class="picker-outfit-thumbs">${thumbs}</div>`;
                row.addEventListener('click', () => assignOutfitToDay(Number(pickerDaySelect.value), outfit.id));
                listEl.appendChild(row);
            });
        }

        pickerModal.style.display = 'flex';
    }

    document.getElementById('calendarAddOutfitBtn').addEventListener('click', () => openCalendarPicker(0));
    document.getElementById('closeCalendarPickerBtn').addEventListener('click', () => {
        pickerModal.style.display = 'none';
    });

    async function assignOutfitToDay(dayIdx, outfitId) {
        const wkKey = formatIso(getMondayIso(weekOffset));
        await fetch('/api/outfits/plan/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': csrfToken
            },
            body: JSON.stringify({
                week_start: wkKey,
                day_index: dayIdx,
                outfit_id: outfitId
            })
        });

        plansMap[wkKey] = plansMap[wkKey] || {};
        if (outfitId) plansMap[wkKey][String(dayIdx)] = outfitId;
        else delete plansMap[wkKey][String(dayIdx)];

        pickerModal.style.display = 'none';
        renderWeeklyCalendar();
    }

    document.getElementById('clearDayPlanBtn').addEventListener('click', () => {
        assignOutfitToDay(Number(pickerDaySelect.value), null);
    });

    renderBuilderShelf();
})();
