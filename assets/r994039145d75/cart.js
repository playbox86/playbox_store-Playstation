import { formatRub } from './utils.js';
const STORAGE = 'playboxCartV2';
const LEGACY_STORAGE = 'playboxCartV1';
const DISCOUNT_STEP = 500;
const CONTACTS = {
    telegram: 'https://t.me/nohchinohchiev',
    whatsapp: '79899320930',
    vk: 'https://vk.com/im?sel=864901328',
    max: 'https://max.ru/u/f9LHodD0cOL485a96N5jGweOw5sX8B-hv-sYfWf_dqOIJJb0GiDYsm8j0oQ'
};
function isYear(item) {
    const t = `${item.title} ${item.duration || ''}`.toLowerCase();
    return t.includes('12') || t.includes('год');
}
function isEa(item) { return item.title.toLowerCase().includes('ea'); }
function isPs(item) {
    const t = item.title.toLowerCase();
    return t.includes('essential') || t.includes('extra') || t.includes('deluxe') || t.includes('ps plus') || t.includes('playstation plus');
}
export class CartController {
    constructor(panel, count, toast) {
        this.items = [];
        this.onChangeCallbacks = [];
        this.panel = panel;
        this.count = count;
        this.toast = toast;
        this.items = this.load();
        const floating = document.getElementById('cartFloat');
        if (floating) floating.addEventListener('click', () => this.open());
        this.bind();
        this.render();
    }
    onChange(cb) { this.onChangeCallbacks.push(cb); }
    has(id) { return this.items.some(item => item.id === id); }
    /** A game/region has one cart line; the selected price tier is its variant. */
    hasGameVariant(id, tier) {
        return this.items.some(item => item.id === id && item.type === 'game' &&
            (tier === 'ea' ? !!item.eaPlay : tier === 'psplus' ? !!item.psPlus : !item.eaPlay && !item.psPlus));
    }
    /** Switching normal / EA Play / PS Plus replaces the cart price, never removes by accident. */
    toggleGameVariant(item) {
        if (item.type !== 'game')
            return;
        const index = this.items.findIndex(existing => existing.id === item.id);
        const previous = index >= 0 ? this.items[index] : null;
        const sameTier = (previous === null || previous === void 0 ? void 0 : previous.type) === 'game' &&
            !!previous.eaPlay === !!item.eaPlay && !!previous.psPlus === !!item.psPlus;
        let title;
        if (index >= 0 && sameTier && (previous === null || previous === void 0 ? void 0 : previous.price) === item.price) {
            this.items.splice(index, 1);
            title = '↩️ Удалено из корзины';
        }
        else if (index >= 0) {
            this.items[index] = item;
            title = '✅ Цена в корзине изменена';
        }
        else {
            this.items.push(item);
            title = '✅ Добавлено в корзину';
        }
        this.persist();
        this.render();
        this.showToast(title, item.title);
        this.onChangeCallbacks.forEach(cb => cb());
    }
    // When the updater publishes new PS Plus / EA Play / normal prices, do not
    // keep charging a cached price from a previous visitor session.
    updateGamePrices(games) {
        const byId = new Map(games.map(game => [game.id, game]));
        let changed = false;
        for (const item of this.items) {
            if (item.type !== 'game' || !item.id.startsWith('game:'))
                continue;
            const split = item.id.lastIndexOf(':');
            if (split <= 5)
                continue;
            const region = item.id.slice(split + 1);
            if (!['ua', 'tr', 'us'].includes(region) || item.region !== region)
                continue;
            const game = byId.get(item.id.slice(5, split));
            if (!game)
                continue;
            const regular = game.prices[region];
            if (!(regular === null || regular === void 0 ? void 0 : regular.available) || !regular.current || regular.current <= 0)
                continue;
            let price = item.eaPlay ? game.memberPrices.ea[region] :
                item.psPlus ? game.memberPrices.psplus[region] : regular.current;
            if (!price || price <= 0) {
                price = regular.current;
                if (item.eaPlay || item.psPlus) {
                    item.eaPlay = false;
                    item.psPlus = false;
                    changed = true;
                }
            }
            if (price > 0 && item.price !== price) {
                item.price = price;
                changed = true;
            }
        }
        if (changed) {
            this.persist();
            this.render();
            this.onChangeCallbacks.forEach(cb => cb());
        }
    }
    // Keep previously saved subscription cart prices in sync with live subscriptions.json.
    // Especially important after a manual discount ends without a new updater scan.
    updateSubscriptionPrices(prices, regions) {
        let changed = false;
        for (const item of this.items) {
            if (item.type !== 'subscription')
                continue;
            // Older carts kept the correct country label even when the code was copied.
            const region = regions.find(r => r.name === item.regionName);
            if (region && item.duration && item.id.startsWith('sub:')) {
              const id = `sub:${region.id}:${item.title}:${item.duration}`;
              if (prices.has(id) && (item.id !== id || item.region !== region.id)) {
                item.id = id;
                item.region = region.id;
                changed = true;
              }
            }
            const current = prices.get(item.id);
            if (current === undefined || !Number.isFinite(current) || current <= 0)
                continue;
            if (item.price !== current) {
                item.price = current;
                changed = true;
            }
        }
        if (changed) {
            this.persist();
            this.render();
            this.onChangeCallbacks.forEach(cb => cb());
        }
    }
    toggle(item) {
        const index = this.items.findIndex(x => x.id === item.id);
        let added = true;
        if (index >= 0) {
            this.items.splice(index, 1);
            added = false;
        }
        else {
            if (item.type === 'subscription' && item.plan) {
                this.items = this.items.filter(x => !(x.type === 'subscription' && x.region === item.region && x.plan === item.plan));
            }
            this.items.push(item);
        }
        this.persist();
        this.render();
        this.showToast(added ? '✅ Добавлено в корзину' : '↩️ Удалено из корзины', item.title);
        this.onChangeCallbacks.forEach(cb => cb());
        return added;
    }
    remove(id) {
        this.items = this.items.filter(x => x.id !== id);
        this.persist();
        this.render();
        this.onChangeCallbacks.forEach(cb => cb());
    }
    clear() {
        this.items = [];
        try {
            localStorage.removeItem(LEGACY_STORAGE);
            localStorage.setItem(STORAGE, '[]');
        }
        catch { }
        this.render();
        this.onChangeCallbacks.forEach(cb => cb());
        this.showToast('🗑️ Корзина очищена', 'Все товары удалены');
    }
    open() { this.panel.classList.add('open'); document.body.classList.add('overlay-open'); }
    close() { this.panel.classList.remove('open'); document.body.classList.remove('overlay-open'); }
    load() {
        try {
            const own = localStorage.getItem(STORAGE);
            if (own)
                return JSON.parse(own);
            const legacy = localStorage.getItem(LEGACY_STORAGE);
            if (!legacy)
                return [];
            const parsed = JSON.parse(legacy);
            const out = [];
            ['ua', 'tr', 'us'].forEach(region => {
                (parsed[region] || []).forEach((item, i) => out.push({
                    id: `legacy:${region}:${item.title}:${i}`,
                    type: item.type === 'dlc' ? 'dlc' : 'game',
                    title: item.title || 'Товар', region, regionName: region === 'ua' ? 'Украина' : region === 'tr' ? 'Турция' : 'США',
                    price: Number(item.price || 0), eaPlay: !!item.eaPlay, psPlus: !!item.psPlus
                }));
            });
            (parsed.subs || []).forEach((item, i) => out.push({
                id: `legacy:sub:${i}`, type: 'subscription', title: item.title || 'Подписка', region: item.region || 'sub',
                regionName: item.regionName || 'Подписка', price: Number(item.price || 0), plan: item.plan, duration: item.duration
            }));
            return out;
        }
        catch {
            return [];
        }
    }
    persist() {
        try {
            localStorage.setItem(STORAGE, JSON.stringify(this.items));
        }
        catch { }
    }
    calcGameDiscount(items) { return Math.max(0, items.length - 1) * DISCOUNT_STEP; }
    calcSubDiscount(items) {
        const groups = new Map();
        items.filter(x => x.type === 'subscription' && isYear(x)).forEach(item => {
            const group = groups.get(item.region) || { ea: false, ps: false };
            if (isEa(item))
                group.ea = true;
            if (isPs(item))
                group.ps = true;
            groups.set(item.region, group);
        });
        let discount = 0;
        groups.forEach(g => { if (g.ea && g.ps)
            discount += 500; });
        return discount;
    }
    totals() {
        const games = this.items.filter(x => x.type !== 'subscription');
        const subs = this.items.filter(x => x.type === 'subscription');
        const byRegion = new Map();
        games.forEach(item => {
            const list = byRegion.get(item.region) || [];
            list.push(item);
            byRegion.set(item.region, list);
        });
        let subtotal = this.items.reduce((s, x) => s + x.price, 0);
        let discount = 0;
        byRegion.forEach(list => discount += this.calcGameDiscount(list));
        discount += this.calcSubDiscount(subs);
        return { subtotal, discount, total: Math.max(0, subtotal - discount), byRegion, subs };
    }
    buildOrderText() {
        const { subtotal, discount, total, byRegion, subs } = this.totals();
        const lines = ['Хочу оформить заказ на PlayStation.', ''];
        byRegion.forEach((items, region) => {
            var _a;
            lines.push(`Товары — регион: ${((_a = items[0]) === null || _a === void 0 ? void 0 : _a.regionName) || region}`, '');
            items.forEach((item, i) => {
                lines.push(`${i + 1}. ${item.title}`);
                if (item.type === 'dlc')
                    lines.push('   Тип: Дополнение (DLC)');
                if (item.eaPlay)
                    lines.push('   Вариант цены: с EA Play');
                if (item.psPlus)
                    lines.push('   Вариант цены: с PS Plus');
                lines.push(`   Цена: ${formatRub(item.price)}`);
            });
            const regionSubtotal = items.reduce((s, x) => s + x.price, 0);
            const regionDiscount = this.calcGameDiscount(items);
            lines.push('', `Сумма товаров по региону: ${formatRub(regionSubtotal)}`, `Скидка на товары: -${formatRub(regionDiscount)}`, `Итого по региону: ${formatRub(Math.max(0, regionSubtotal - regionDiscount))}`, '', '--------------------', '');
        });
        if (subs.length) {
            lines.push('Подписки', '');
            subs.forEach((item, i) => lines.push(`${i + 1}. ${item.title}${item.duration ? ` — ${item.duration}` : ''}`, `   Регион: ${item.regionName}`, `   Цена: ${formatRub(item.price)}`));
            const subSubtotal = subs.reduce((s, x) => s + x.price, 0), subDiscount = this.calcSubDiscount(subs);
            lines.push('', `Сумма подписок: ${formatRub(subSubtotal)}`);
            if (subDiscount)
                lines.push(`Скидка за годовые PS Plus + EA Play: -${formatRub(subDiscount)}`);
            lines.push(`Итого подписки: ${formatRub(subSubtotal - subDiscount)}`, '', '--------------------', '');
        }
        lines.push(`Общая сумма: ${formatRub(subtotal)}`, `Общая скидка: -${formatRub(discount)}`, `ИТОГО: ${formatRub(total)}`);
        return lines.join('\n');
    }
    bind() {
        this.panel.addEventListener('click', async (event) => {
            const target = event.target;
            if (target.closest('[data-cart-close]'))
                return this.close();
            const clearButton = target.closest('[data-cart-clear]');
            if (clearButton) {
                event.preventDefault();
                event.stopPropagation();
                this.clear();
                return;
            }
            const remove = target.closest('[data-cart-remove]');
            if (remove)
                return this.remove(remove.dataset.cartRemove || '');
            const copy = target.closest('[data-cart-copy]');
            if (copy) {
                await this.copyText(this.buildOrderText());
                this.showToast('📋 Заказ скопирован', 'Можно вставить сообщение продавцу');
            }
            const action = target.closest('[data-cart-action]');
            if (action) {
                const kind = action.dataset.cartAction || '';
                const order = this.buildOrderText();
                void this.copyText(order);
                if (kind === 'whatsapp')
                    window.open(`https://wa.me/${CONTACTS.whatsapp}?text=${encodeURIComponent(order)}`, '_blank', 'noopener');
                if (kind === 'telegram')
                    window.open(`${CONTACTS.telegram}?text=${encodeURIComponent(order)}`, '_blank', 'noopener');
                if (kind === 'vk')
                    window.open(CONTACTS.vk, '_blank', 'noopener');
                if (kind === 'max')
                    window.open(CONTACTS.max, '_blank', 'noopener');
            }
            if (target === this.panel)
                this.close();
        });
    }
    render() {
        const size = this.items.length;
        this.count.textContent = String(size);
        const floating = document.getElementById('cartFloat');
        const counter = document.getElementById('cartFloatCount');
        if (floating && counter) {
          const added = size > Number(counter.textContent);
          floating.hidden = size === 0;
          counter.textContent = String(size);
          floating.setAttribute('aria-label', 'Открыть корзину. Товаров: ' + size);
          if (added) {
            floating.classList.remove('pulse');
            void floating.offsetWidth;
            floating.classList.add('pulse');
          }
        }
        const body = this.panel.querySelector('[data-cart-body]');
        const clearButton = this.panel.querySelector('[data-cart-clear]');
        if (clearButton)
            clearButton.hidden = this.items.length === 0;
        if (!body)
            return;
        if (!this.items.length) {
            body.innerHTML = '<div class="empty-state">Корзина пока пустая.</div>';
            return;
        }
        const { subtotal, discount, total, byRegion, subs } = this.totals();
        let html = '';
        byRegion.forEach((items) => {
            var _a;
            html += `<section class="cart-group"><h3>${((_a = items[0]) === null || _a === void 0 ? void 0 : _a.regionName) || 'Регион'}</h3>`;
            items.forEach(item => html += `<div class="cart-line"><div><strong>${this.esc(item.title)}</strong><small>${item.type === 'dlc' ? 'DLC' : 'Игра'}${item.eaPlay ? ' · EA Play' : ''}${item.psPlus ? ' · PS Plus' : ''}</small></div><b>${formatRub(item.price)}</b><button type="button" data-cart-remove="${this.escAttr(item.id)}">Удалить</button></div>`);
            const sub = items.reduce((s, x) => s + x.price, 0), disc = this.calcGameDiscount(items);
            html += `<div class="cart-mini-total"><span>Скидка</span><b>-${formatRub(disc)}</b></div><div class="cart-mini-total"><span>Итого</span><b>${formatRub(sub - disc)}</b></div></section>`;
        });
        if (subs.length) {
            html += '<section class="cart-group"><h3>Подписки</h3>';
            subs.forEach(item => html += `<div class="cart-line"><div><strong>${this.esc(item.title)}</strong><small>${this.esc(item.duration || '')} · ${this.esc(item.regionName)}</small></div><b>${formatRub(item.price)}</b><button type="button" data-cart-remove="${this.escAttr(item.id)}">Удалить</button></div>`);
            html += '</section>';
        }
        html += `<section class="cart-summary"><div><span>Сумма</span><b>${formatRub(subtotal)}</b></div><div class="accent-warn"><span>Скидка</span><b>-${formatRub(discount)}</b></div><div class="accent-ok"><span>Итого</span><b>${formatRub(total)}</b></div></section>`;
        body.innerHTML = html;
    }
    async copyText(value) {
        var _a;
        try {
            if ((_a = navigator.clipboard) === null || _a === void 0 ? void 0 : _a.writeText) {
                await navigator.clipboard.writeText(value);
                return;
            }
        }
        catch { }
        const area = document.createElement('textarea');
        area.value = value;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        try {
            document.execCommand('copy');
        }
        catch { }
        area.remove();
    }
    showToast(title, subtitle) {
        this.toast.innerHTML = `<strong>${this.esc(title)}</strong><span>${this.esc(subtitle)}</span>`;
        this.toast.classList.add('show');
        window.setTimeout(() => this.toast.classList.remove('show'), 1700);
    }
    esc(v) { const d = document.createElement('div'); d.textContent = v; return d.innerHTML; }
    escAttr(v) { return this.esc(v).replace(/"/g, '&quot;'); }
}
