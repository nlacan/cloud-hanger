// ==============================================================================
// File: static/js/closet.js
// Description: Main Closet controller—2x2 overview & 3x5 zoomed grid, staggered
//              tile animations, multi-tag filtering, carousel, & Level 2 modals.
// ==============================================================================

(function () {
    const shell = document.getElementById('closetShell');
    if (!shell) return;

    let allItems = JSON.parse(document.getElementById('closet-items-data').textContent || '[]');
    const presets = JSON.parse(document.getElementById('closet-presets-data').textContent || '{}');
    let customSchema = JSON.parse(document.getElementById('closet-custom-schema').textContent || '{}');
    const csrfToken = shell.dataset.csrf;

    const CATEGORIES = ['Top', 'Bottom', 'Shoes', 'Accessories'];
    const TITLES = { Top: 'Tops', Bottom: 'Bottoms', Shoes: 'Shoes', Accessories: 'Accessories' };
    const filters = { favOnly: false, color: '', texture: '', silhouette: '', occasion: '', custom: {} };

    let activeZoomCat = null;
    let carouselItems = [];
    let carouselIdx = 0;
    let isManagingTags = false;

    function filteredItems() {
        return allItems.filter((it) => {
            if (filters.favOnly && !it.is_favorite) return false;
            if (filters.color && it.color !== filters.color) return false;
            if (filters.texture && it.texture !== filters.texture) return false;
            if (filters.silhouette && it.silhouette !== filters.silhouette) return false;
            if (filters.occasion && it.occasion !== filters.occasion) return false;
            for (const [k, v] of Object.entries(filters.custom)) {
                if (v && (!it.custom_tags || !it.custom_tags[k] || !it.custom_tags[k].includes(v))) return false;
            }
            return true;
        });
    }

    function updateFilterBadge() {
        let count = (filters.favOnly ? 1 : 0)
            + (filters.color ? 1 : 0) + (filters.texture ? 1 : 0)
            + (filters.silhouette ? 1 : 0) + (filters.occasion ? 1 : 0)
            + Object.values(filters.custom).filter(Boolean).length;

        const badge = document.getElementById('filterCountBadge');
        const strip = document.getElementById('activeFilterStrip');
        badge.style.display = count ? 'inline-flex' : 'none';
        badge.textContent = count;
        strip.style.display = count ? 'flex' : 'none';
        document.getElementById('activeFilterLabel').textContent = `${count} filter${count > 1 ? 's' : ''} active`;
    }

    const logWornBtn = document.getElementById('carouselLogWornBtn');
    const wornStatus = document.getElementById('wornLoggedStatus');
    if (logWornBtn && wornStatus) {
        logWornBtn.addEventListener('click', () => {
            wornStatus.style.display = 'inline-block';
            setTimeout(() => {
                wornStatus.style.display = 'none';
            }, 1800);
        });
    }

    const sorterModal = document.getElementById('closetSorterModal');
    const sorterBadge = document.getElementById('sorterActionBadge');
    const openSorterBtn = document.getElementById('openSorterBtn');
    const closeSorterBtn = document.getElementById('closeSorterBtn');

    if (openSorterBtn && sorterModal) {
        openSorterBtn.addEventListener('click', () => {
            sorterBadge.textContent = 'Ready to Sort';
            sorterBadge.className = 'sorter-swipe-badge';
            sorterModal.style.display = 'flex';
        });
        closeSorterBtn.addEventListener('click', () => {
            sorterModal.style.display = 'none';
        });
        document.getElementById('sorterLeftBtn').addEventListener('click', () => {
            sorterBadge.textContent = 'Marked for Donate!';
            sorterBadge.className = 'sorter-swipe-badge is-donate';
        });
        document.getElementById('sorterRightBtn').addEventListener('click', () => {
            sorterBadge.textContent = 'Kept in Closet!';
            sorterBadge.className = 'sorter-swipe-badge is-keep';
        });
    }

    function renderOverview() {
        const list = filteredItems();
        CATEGORIES.forEach((cat) => {
            const grid = document.getElementById(`grid-${cat}`);
            grid.innerHTML = '';
            const catItems = list.filter((i) => i.item_type === cat);

            if (!catItems.length) {
                grid.innerHTML = '<div class="empty-card-hint">Empty</div>';
                return;
            }

            catItems.slice(0, 9).forEach((item, idx) => {
                const tile = document.createElement('div');
                tile.className = 'mini-item-tile';
                tile.style.animationDelay = `${0.14 + idx * 0.055}s`;
                tile.innerHTML = `<img src="${item.image_url}" alt="${cat}">` +
                    (item.is_favorite ? '<span class="mini-heart-dot">&#9829;</span>' : '');
                tile.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openCarousel(catItems, idx);
                });
                grid.appendChild(tile);
            });
        });
        updateScrollbar('cardsViewport', 'overviewScrollThumb');

    }

    function openZoom(cat) {
        activeZoomCat = cat;
        const catItems = filteredItems().filter((i) => i.item_type === cat);
        document.getElementById('categoryOverviewSection').style.display = 'none';
        document.getElementById('zoomedCategorySection').style.display = 'flex';
        document.getElementById('zoomedCategoryTitle').textContent = TITLES[cat] || cat;
        document.getElementById('zoomedItemCount').textContent = `${catItems.length} item${catItems.length === 1 ? '' : 's'}`;

        const vp = document.getElementById('zoomedViewport');
        vp.innerHTML = '';
        const pages = Math.max(1, Math.ceil(catItems.length / 15));

        for (let p = 0; p < pages; p++) {
            const page = document.createElement('div');
            page.className = 'zoomed-grid-3x5';
            const slice = catItems.slice(p * 15, (p + 1) * 15);

            if (!slice.length) {
                page.innerHTML = '<p class="empty-zoom-msg">No items in this category yet!</p>';
            } else {
                slice.forEach((item, i) => {
                    const globalIdx = p * 15 + i;
                    const cell = document.createElement('button');
                    cell.type = 'button';
                    cell.className = 'zoomed-item-cell';
                    cell.style.animationDelay = `${0.05 + i * 0.035}s`;
                    cell.innerHTML = `<img src="${item.image_url}" alt="${cat}">` +
                        (item.is_favorite ? '<span class="mini-heart-dot">&#9829;</span>' : '');
                    cell.addEventListener('click', () => openCarousel(catItems, globalIdx));
                    page.appendChild(cell);
                });

            }
            vp.appendChild(page);
        }
        vp.scrollLeft = 0;
        setTimeout(() => updateScrollbar('zoomedViewport', 'zoomScrollThumb'), 30);
    }

    document.querySelectorAll('.category-card').forEach((card) => {
        card.addEventListener('click', () => openZoom(card.dataset.category));
    });

    document.getElementById('exitZoomBtn').addEventListener('click', () => {
        activeZoomCat = null;
        document.getElementById('zoomedCategorySection').style.display = 'none';
        document.getElementById('categoryOverviewSection').style.display = 'flex';
        renderOverview();
    });
    const modal = document.getElementById('itemCarouselModal');
    const track = document.getElementById('itemCarouselTrack');
    const editTagsLink = document.getElementById('carouselEditTagsLink');

    function openCarousel(items, startIdx) {
        if (!items.length) return;
        carouselItems = items;
        carouselIdx = startIdx;
        track.innerHTML = '';

        items.forEach((item) => {
            const badges = [item.item_type, item.color, item.texture, item.silhouette, item.occasion].filter(Boolean);
            if (item.custom_tags) {
                Object.entries(item.custom_tags).forEach(([k, vals]) => vals.forEach((v) => badges.push(`${k}: ${v}`)));
            }
            const slide = document.createElement('div');
            slide.className = 'carousel-slide';
            slide.innerHTML = `
                <div class="carousel-img-box"><img src="${item.image_url}" alt="${item.item_type}"></div>
                <div class="carousel-tags-wrap">${badges.map((b) => `<span class="carousel-tag-pill">${b}</span>`).join('')}</div>
            `;
            track.appendChild(slide);
        });

        modal.style.display = 'flex';
        requestAnimationFrame(() => {
            track.scrollLeft = startIdx * track.clientWidth;
            syncCarousel();
        });
    }

    function syncCarousel() {
        const w = track.clientWidth || 1;
        carouselIdx = Math.max(0, Math.min(Math.round(track.scrollLeft / w), carouselItems.length - 1));
        const cur = carouselItems[carouselIdx];
        document.getElementById('carouselCounter').textContent = `${carouselIdx + 1} / ${carouselItems.length}`;
        if (cur) editTagsLink.href = `/closet/item/${cur.id}/edit/`;

        const favBtn = document.getElementById('carouselFavBtn');
        favBtn.innerHTML = cur && cur.is_favorite ? '&#9829;' : '&#9825;';
        favBtn.classList.toggle('is-fav', Boolean(cur && cur.is_favorite));

        const thumb = document.getElementById('carouselScrollThumb');
        const total = carouselItems.length;
        if (total <= 1) {
            thumb.parentElement.style.display = 'none';
        } else {
            thumb.parentElement.style.display = 'block';
            const pctWidth = Math.max(20, 100 / total);
            const pctLeft = (carouselIdx / (total - 1)) * (100 - pctWidth);
            thumb.style.width = `${pctWidth}%`;
            thumb.style.left = `${pctLeft}%`;
        }
    }

    track.addEventListener('scroll', syncCarousel);
    document.getElementById('closeCarouselBtn').addEventListener('click', () => {
        modal.style.display = 'none';
        activeZoomCat ? openZoom(activeZoomCat) : renderOverview();
    });

    document.getElementById('carouselFavBtn').addEventListener('click', async () => {
        const cur = carouselItems[carouselIdx];
        if (!cur) return;
        const res = await fetch(`/closet/item/${cur.id}/favorite/`, {
            method: 'POST',
            headers: { 'X-CSRFToken': csrfToken }
        });
        const data = await res.json();
        cur.is_favorite = data.is_favorite;
        const master = allItems.find((i) => i.id === cur.id);
        if (master) master.is_favorite = data.is_favorite;
        syncCarousel();
    });

    document.getElementById('carouselDeleteBtn').addEventListener('click', async () => {
        const cur = carouselItems[carouselIdx];
        if (!cur) return;
        const res = await fetch(`/closet/item/${cur.id}/delete/`, {
            method: 'POST',
            headers: { 'X-CSRFToken': csrfToken }
        });
        const data = await res.json();
        if (data.deleted) {
            allItems = allItems.filter((i) => i.id !== cur.id);
            carouselItems.splice(carouselIdx, 1);
            if (!carouselItems.length) {
                modal.style.display = 'none';
                activeZoomCat ? openZoom(activeZoomCat) : renderOverview();
            } else {
                openCarousel(carouselItems, Math.max(0, carouselIdx - 1));
            }
        }
    });

    function updateScrollbar(viewportId, thumbId) {
        const vp = document.getElementById(viewportId);
        const thumb = document.getElementById(thumbId);
        if (!vp || !thumb) return;

        const trackEl = thumb.parentElement;
        const maxScroll = vp.scrollWidth - vp.clientWidth;
        if (maxScroll <= 2) {
            trackEl.style.display = 'none';
            return;
        }
        trackEl.style.display = 'block';
        const visibleRatio = vp.clientWidth / vp.scrollWidth;
        const thumbWidth = Math.max(24, visibleRatio * 100);
        const scrollRatio = vp.scrollLeft / maxScroll;
        const thumbLeft = scrollRatio * (100 - thumbWidth);

        thumb.style.width = `${thumbWidth}%`;
        thumb.style.left = `${thumbLeft}%`;
    }

    document.getElementById('cardsViewport').addEventListener('scroll', () => {
        updateScrollbar('cardsViewport', 'overviewScrollThumb');
    });
    document.getElementById('zoomedViewport').addEventListener('scroll', () => {
        updateScrollbar('zoomedViewport', 'zoomScrollThumb');
    });
    const filterModal = document.getElementById('filterDrawerModal');
    const filterTabBody = document.getElementById('filterTabBody');
    const manageTagsTabBody = document.getElementById('manageTagsTabBody');
    const filterDrawerFooter = document.getElementById('filterDrawerFooter');
    const toggleManageBtn = document.getElementById('toggleManageTagsBtn');
    const drawerTitle = document.getElementById('drawerModalTitle');

    let pendingTagAction = null;
    const actionBox = document.getElementById('inAppTagActionBox');
    const actionTitle = document.getElementById('inAppActionTitle');
    const renameInput = document.getElementById('inAppRenameInput');
    const confirmActionBtn = document.getElementById('inAppConfirmBtn');

    function openInAppAction({ title, showInput, initialVal, confirmLabel, isDanger, payload }) {
        pendingTagAction = payload;
        actionTitle.textContent = title;
        renameInput.style.display = showInput ? 'block' : 'none';
        renameInput.value = initialVal || '';
        confirmActionBtn.textContent = confirmLabel || 'Save';
        confirmActionBtn.classList.toggle('is-danger', Boolean(isDanger));
        actionBox.style.display = 'flex';
        if (showInput) renameInput.focus();
    }

    document.getElementById('inAppCancelBtn').addEventListener('click', () => {
        actionBox.style.display = 'none';
        pendingTagAction = null;
    });

    confirmActionBtn.addEventListener('click', async () => {
        if (!pendingTagAction) return;
        const payload = { ...pendingTagAction };
        if (renameInput.style.display !== 'none') {
            const val = renameInput.value.trim();
            if (!val) return;
            if (payload.action === 'rename_category') payload.new_category = val;
            if (payload.action === 'rename_option') payload.new_option = val;
        }
        actionBox.style.display = 'none';
        pendingTagAction = null;
        await sendTagManageAction(payload);
    });

    function setDrawerMode(manageMode) {
        isManagingTags = manageMode;
        actionBox.style.display = 'none';
        filterTabBody.style.display = manageMode ? 'none' : 'flex';
        filterDrawerFooter.style.display = manageMode ? 'none' : 'flex';
        manageTagsTabBody.style.display = manageMode ? 'flex' : 'none';
        drawerTitle.textContent = manageMode ? 'Manage Tags' : 'Filter Closet';
        toggleManageBtn.textContent = manageMode ? 'Back to Filter' : 'Manage Tags';
        if (manageMode) renderManageTagsList();
        else renderCustomFilterChips();
    }

    toggleManageBtn.addEventListener('click', () => setDrawerMode(!isManagingTags));

    document.getElementById('openFilterBtn').addEventListener('click', () => {
        setDrawerMode(false);
        filterModal.style.display = 'flex';
    });

    document.getElementById('closeFilterBtn').addEventListener('click', () => {
        filterModal.style.display = 'none';
        if (isManagingTags) window.location.reload();
    });

    async function sendTagManageAction(payload) {
        const res = await fetch('/api/tags/manage/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfToken },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.custom_schema) {
            customSchema = data.custom_schema;
            renderManageTagsList();
        }
    }

    function renderManageTagsList() {
        const container = document.getElementById('manageCustomTagsList');
        container.innerHTML = '';
        const cats = Object.keys(customSchema);
        if (!cats.length) {
            container.innerHTML = '<p class="manage-helper-text">No custom tags yet. Add some when tagging an item!</p>';
            return;
        }

        cats.forEach((cat) => {
            const box = document.createElement('div');
            box.className = 'manage-cat-card';

            const top = document.createElement('div');
            top.className = 'manage-cat-header';
            top.innerHTML = `<span class="manage-cat-title">${cat}</span>`;

            const catActions = document.createElement('div');
            catActions.className = 'manage-btn-group';

            const renameCatBtn = document.createElement('button');
            renameCatBtn.type = 'button';
            renameCatBtn.className = 'btn-tiny-rename';
            renameCatBtn.textContent = 'Rename';
            renameCatBtn.addEventListener('click', () => {
                openInAppAction({
                    title: `Rename "${cat}" to:`,
                    showInput: true,
                    initialVal: cat,
                    confirmLabel: 'Save',
                    payload: { action: 'rename_category', category: cat }
                });
            });

            const delCatBtn = document.createElement('button');
            delCatBtn.type = 'button';
            delCatBtn.className = 'btn-tiny-danger';
            delCatBtn.textContent = 'Delete';
            delCatBtn.addEventListener('click', () => {
                openInAppAction({
                    title: `Delete "${cat}" from all items?`,
                    showInput: false,
                    confirmLabel: 'Delete',
                    isDanger: true,
                    payload: { action: 'delete_category', category: cat }
                });
            });

            catActions.appendChild(renameCatBtn);
            catActions.appendChild(delCatBtn);
            top.appendChild(catActions);
            box.appendChild(top);

            const optsWrap = document.createElement('div');
            optsWrap.className = 'manage-opts-wrap';

            customSchema[cat].forEach((opt) => {
                const pill = document.createElement('div');
                pill.className = 'manage-opt-pill';
                pill.innerHTML = `<span>${opt}</span>`;

                const editOpt = document.createElement('button');
                editOpt.type = 'button';
                editOpt.title = 'Rename option';
                editOpt.innerHTML = '&#9998;';
                editOpt.addEventListener('click', () => {
                    openInAppAction({
                        title: `Rename "${opt}" to:`,
                        showInput: true,
                        initialVal: opt,
                        confirmLabel: 'Save',
                        payload: { action: 'rename_option', category: cat, option: opt }
                    });
                });

                const delOpt = document.createElement('button');
                delOpt.type = 'button';
                delOpt.title = 'Delete option';
                delOpt.innerHTML = '&times;';
                delOpt.addEventListener('click', () => {
                    openInAppAction({
                        title: `Delete "${opt}" from ${cat}?`,
                        showInput: false,
                        confirmLabel: 'Delete',
                        isDanger: true,
                        payload: { action: 'delete_option', category: cat, option: opt }
                    });
                });

                pill.appendChild(editOpt);
                pill.appendChild(delOpt);
                optsWrap.appendChild(pill);
            });

            box.appendChild(optsWrap);
            container.appendChild(box);
        });
    }

    document.getElementById('filterFavChip').addEventListener('click', function () {
        filters.favOnly = !filters.favOnly;
        this.classList.toggle('is-selected', filters.favOnly);
    });

    function buildChips(id, vals, key) {
        const wrap = document.getElementById(id);
        (vals || []).forEach((v) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tag-chip';
            btn.textContent = v;
            btn.addEventListener('click', () => {
                const same = filters[key] === v;
                wrap.querySelectorAll('.tag-chip').forEach((c) => c.classList.remove('is-selected'));
                filters[key] = same ? '' : v;
                if (!same) btn.classList.add('is-selected');
            });
            wrap.appendChild(btn);
        });
    }

    buildChips('filterColorChips', presets.colors, 'color');
    buildChips('filterTextureChips', presets.textures, 'texture');
    buildChips('filterSilhouetteChips', presets.silhouettes, 'silhouette');
    buildChips('filterOccasionChips', presets.occasions, 'occasion');

    function renderCustomFilterChips() {
        const sec = document.getElementById('filterCustomSection');
        const customContainer = document.getElementById('filterCustomGroups');
        customContainer.innerHTML = '';
        const customCats = Object.keys(customSchema);

        if (!customCats.length) {
            sec.style.display = 'none';
            return;
        }
        sec.style.display = 'flex';
        customCats.forEach((cat) => {
            const row = document.createElement('div');
            row.className = 'custom-cat-row';
            row.innerHTML = `<span class="cat-name">${cat}:</span>`;
            const chips = document.createElement('div');
            chips.className = 'chips-wrap';

            customSchema[cat].forEach((val) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'tag-chip' + (filters.custom[cat] === val ? ' is-selected' : '');
                btn.textContent = val;
                btn.addEventListener('click', () => {
                    const same = filters.custom[cat] === val;
                    chips.querySelectorAll('.tag-chip').forEach((c) => c.classList.remove('is-selected'));
                    if (same) delete filters.custom[cat];
                    else {
                        filters.custom[cat] = val;
                        btn.classList.add('is-selected');
                    }
                });
                chips.appendChild(btn);
            });
            row.appendChild(chips);
            customContainer.appendChild(row);
        });
    }

    renderCustomFilterChips();
    document.getElementById('applyFiltersBtn').addEventListener('click', () => {
        filterModal.style.display = 'none';
        updateFilterBadge();
        activeZoomCat ? openZoom(activeZoomCat) : renderOverview();
    });

    function resetFilters() {
        Object.assign(filters, { favOnly: false, color: '', texture: '', silhouette: '', occasion: '', custom: {} });
        document.querySelectorAll('#filterDrawerModal .tag-chip').forEach((c) => c.classList.remove('is-selected'));
        updateFilterBadge();
        activeZoomCat ? openZoom(activeZoomCat) : renderOverview();
    }

    document.getElementById('resetFiltersBtn').addEventListener('click', resetFilters);
    document.getElementById('clearFiltersQuickBtn').addEventListener('click', resetFilters);
    renderOverview();
})();