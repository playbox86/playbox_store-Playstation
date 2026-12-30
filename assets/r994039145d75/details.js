import { loadDetail } from './data.js';
import { formatRub, parseRub, sanitizeHtml } from './utils.js';
import { dlcFavoriteId, isServerFavorite, serverApiAvailable, toggleServerFavorite } from './server-auth.js';
const REGION_NAMES = { ua: 'Украина', tr: 'Турция', us: 'США' };
const REGION_FLAGS = { ua: '🇺🇦', tr: '🇹🇷', us: '🇺🇸' };
export class DetailsController {
    constructor(overlay, cart) {
        this.detail = null;
        this.detailKeys = [];
        this.selectedKey = '';
        this.addonLimit = 36;
        this.focusAddon = null;
        this.overlay = overlay;
        this.cart = cart;
        this.overlay.addEventListener('click', e => this.handleClick(e));
    }
    async openGame(game, tab = 'description') {
        if (!game.detailKeys.length) {
            this.openShell(game.title);
            this.setBody(tab === 'dlc'
                ? '<div class="empty-state">Для этой игры DLC не найдено.</div>'
                : '<div class="empty-state">Для этой карточки описание пока не найдено.</div>');
            return;
        }
        this.detailKeys = game.detailKeys.slice();
        this.focusAddon = null;
        await this.openKey(this.detailKeys[0], game.title, tab);
    }
    async openDlcResult(detailKey, addonIndex) {
        this.detailKeys = [detailKey];
        this.focusAddon = addonIndex;
        await this.openKey(detailKey, 'DLC / Дополнения', 'dlc');
    }
    openShell(title) {
        this.overlay.classList.add('open');
        document.body.classList.add('overlay-open');
        const t = this.overlay.querySelector('[data-detail-title]');
        if (t)
            t.textContent = title;
    }
    close() { this.overlay.classList.remove('open'); document.body.classList.remove('overlay-open'); this.detail = null; }
    setBody(html) { const body = this.overlay.querySelector('[data-detail-body]'); if (body)
        body.innerHTML = html; }
    async openKey(key, fallbackTitle, tab) {
        this.selectedKey = key;
        this.addonLimit = 36;
        this.openShell(fallbackTitle);
        this.setBody('<div class="loading-state"><span class="spinner"></span>Загружаю описание и дополнения…</div>');
        try {
            const detail = await loadDetail(key);
            if (!detail)
                throw new Error('Данные не найдены');
            this.detail = detail;
            if (this.focusAddon !== null)
                this.addonLimit = Math.max(36, this.focusAddon + 1);
            const t = this.overlay.querySelector('[data-detail-title]');
            if (t)
                t.textContent = detail.title || fallbackTitle;
            this.render(tab);
        }
        catch (e) {
            this.setBody(`<div class="empty-state">Не удалось загрузить данные. ${e instanceof Error ? e.message : ''}</div>`);
        }
    }
    render(tab) {
        var _a, _b;
        if (!this.detail)
            return;
        const detail = this.detail;
        const variants = this.detailKeys.length > 1 ? `<div class="detail-variants">${this.detailKeys.map((k, i) => `<button type="button" class="chip ${k === this.selectedKey ? 'active' : ''}" data-detail-variant="${k}">Версия ${i + 1}</button>`).join('')}</div>` : '';
        const tabs = `<div class="detail-tabs"><button type="button" data-detail-tab="description" class="${tab === 'description' ? 'active' : ''}">📖 Описание</button><button type="button" data-detail-tab="dlc" class="${tab === 'dlc' ? 'active' : ''}">🎮 DLC <span>${detail.addons.length}</span></button></div>`;
        let content = '';
        if (tab === 'description') {
            const html = ((_a = detail.description) === null || _a === void 0 ? void 0 : _a.html) ? sanitizeHtml(detail.description.html) : `<p>${this.escape(((_b = detail.description) === null || _b === void 0 ? void 0 : _b.text) || 'Описание отсутствует.')}</p>`;
            content = `<article class="description-content">${html}</article>`;
        }
        else {
            content = this.renderAddons();
        }
        this.setBody(variants + tabs + content);
        if (tab === 'dlc' && this.focusAddon !== null) {
            requestAnimationFrame(() => { var _a; return (_a = this.overlay.querySelector(`[data-addon-index="${this.focusAddon}"]`)) === null || _a === void 0 ? void 0 : _a.scrollIntoView({ block: 'center' }); });
        }
    }
    renderAddons() {
        if (!this.detail)
            return '';
        const addons = this.detail.addons || [];
        if (!addons.length)
            return '<div class="empty-state">Для этой игры DLC не найдено.</div>';
        const shown = addons.slice(0, this.addonLimit);
        const cards = shown.map((addon, index) => this.addonCard(addon, index)).join('');
        const more = addons.length > shown.length ? `<button type="button" class="load-more" data-dlc-more>Показать ещё ${Math.min(36, addons.length - shown.length)} из ${addons.length}</button>` : '';
        return `<div class="dlc-grid">${cards}</div>${more}`;
    }
    addonCard(addon, index) {
        var _a;
        const rows = ['ua', 'tr', 'us'].map(region => {
            var _a, _b;
            const data = (_a = addon.regions) === null || _a === void 0 ? void 0 : _a[region];
            const p = data === null || data === void 0 ? void 0 : data.price;
            const current = this.addonPrice(addon, region);
            const old = (_b = p === null || p === void 0 ? void 0 : p.rubBaseValue) !== null && _b !== void 0 ? _b : parseRub(p === null || p === void 0 ? void 0 : p.base);
            const disabled = !(data === null || data === void 0 ? void 0 : data.available) || current === null;
            const sale = !disabled && p && p.hasDiscount && old !== null && current !== null && old > current;
            const rawDate = sale && p && p.discountEndDate ? p.discountEndDate.trim() : '';
            const date = rawDate.replace(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/, (_, day, month, year) =>
              day.padStart(2, '0') + '.' + month.padStart(2, '0') + '.' + year);
            const note = date ? `<small class="dlc-sale-end">Скидка до ${this.escape(date)}</small>` : '';
            const priceHtml = sale
              ? `<s>${formatRub(old)}</s><strong>${formatRub(current)}</strong>`
              : `<strong>${disabled ? 'Недоступно' : formatRub(current)}</strong>`;
            return `<div class="dlc-price"><span>${REGION_FLAGS[region]} ${REGION_NAMES[region]}</span><span class="dlc-amounts${sale ? ' discounted' : ''}">${priceHtml}</span>${note}<button type="button" ${disabled ? 'disabled' : ''} data-addon-add="${index}" data-region="${region}">🛒</button></div>`;
        }).join('');
        const cover = addon.cover ? `<img loading="lazy" decoding="async" src="${this.escapeAttr(addon.cover)}" alt="" class="dlc-cover">` : `<div class="dlc-cover placeholder">🎮</div>`;
        const favId = dlcFavoriteId(((_a = this.detail) === null || _a === void 0 ? void 0 : _a.title) || '', addon.name);
        const fav = serverApiAvailable() ? `<button type="button" class="dlc-fav-btn ${isServerFavorite(favId) ? 'active' : ''}" data-addon-favorite="${index}" aria-label="Избранное">${isServerFavorite(favId) ? '♥' : '♡'}</button>` : '';
        return `<article class="dlc-card" data-addon-index="${index}" data-pb-dlc-favorite-id="${this.escapeAttr(favId)}" data-pb-dlc-title="${this.escapeAttr(addon.name)}"><div class="dlc-fav-title-wrap">${cover}</div><div class="dlc-card-body"><div class="dlc-title-row"><h4>${this.escape(addon.name)}</h4>${fav}</div>${rows}</div></article>`;
    }
    addonPrice(addon, region) {
        var _a, _b, _c, _d;
        const p = (_b = (_a = addon.regions) === null || _a === void 0 ? void 0 : _a[region]) === null || _b === void 0 ? void 0 : _b.price;
        if (!p)
            return null;
        return (_d = (_c = p.rubCurrentValue) !== null && _c !== void 0 ? _c : parseRub(p.discounted || p.current)) !== null && _d !== void 0 ? _d : parseRub(p.base);
    }
    handleClick(event) {
        const target = event.target;
        if (target.closest('[data-detail-close]') || target === this.overlay)
            return this.close();
        const tab = target.closest('[data-detail-tab]');
        if (tab)
            return this.render(tab.dataset.detailTab || 'description');
        const variant = target.closest('[data-detail-variant]');
        if (variant === null || variant === void 0 ? void 0 : variant.dataset.detailVariant) {
            this.focusAddon = null;
            void this.openKey(variant.dataset.detailVariant, 'Описание', 'description');
            return;
        }
        if (target.closest('[data-dlc-more]')) {
            this.addonLimit += 36;
            this.render('dlc');
            return;
        }
        const fav = target.closest('[data-addon-favorite]');
        if (fav && this.detail) {
            const idx = Number(fav.dataset.addonFavorite), addon = this.detail.addons[idx];
            if (addon) {
                const id = dlcFavoriteId(this.detail.title, addon.name);
                void toggleServerFavorite(id, addon.name).then(() => this.render('dlc')).catch(() => { });
            }
            return;
        }
        const add = target.closest('[data-addon-add]');
        if (add && this.detail) {
            const idx = Number(add.dataset.addonAdd), region = (add.dataset.region || '');
            const addon = this.detail.addons[idx];
            if (!addon)
                return;
            const price = this.addonPrice(addon, region);
            if (price === null)
                return;
            this.cart.toggle({ id: `dlc:${this.detail.key}:${idx}:${region}`, type: 'dlc', title: addon.name, region, regionName: REGION_NAMES[region], price });
        }
    }
    escape(v) { const d = document.createElement('div'); d.textContent = v; return d.innerHTML; }
    escapeAttr(v) { return this.escape(v).replace(/"/g, '&quot;'); }
}
