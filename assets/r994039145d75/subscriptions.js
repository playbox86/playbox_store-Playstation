import { loadSubscriptions } from './data.js';
import { formatRub } from './utils.js';
export class SubscriptionsController {
    constructor(root, cart) {
        this.regions = [];
        this.loaded = false;
        this.active = 'ua';
        this.loadTask = null;
        this.root = root;
        this.cart = cart;
        this.root.addEventListener('click', e => this.click(e));
        this.cart.onChange(() => this.syncCartState());
        // If the user leaves this tab open overnight, refresh the offer when they
        // return without a full reload or another PlayStation Store scan.
        document.addEventListener('visibilitychange', () => {
            var _a;
            if (document.visibilityState !== 'visible' || !this.loaded)
                return;
            this.repriceCart();
            if (!((_a = document.getElementById('subscriptionsSection')) === null || _a === void 0 ? void 0 : _a.hidden))
                this.render();
        });
    }
    // Preload just the tiny JSON so existing cart entries always use current prices
    // even when a visitor opens the cart before visiting the subscriptions page.
    async preload() {
        if (this.loaded)
            return;
        if (!this.loadTask) {
            this.loadTask = loadSubscriptions().then(data => {
                var _a;
                this.regions = data.regions;
                this.loaded = true;
                this.active = ((_a = this.regions[0]) === null || _a === void 0 ? void 0 : _a.id) || 'ua';
                this.repriceCart();
            }).finally(() => { this.loadTask = null; });
        }
        await this.loadTask;
    }
    async show() {
        if (!this.loaded) {
            this.root.innerHTML = '<div class="loading-state"><span class="spinner"></span>Загружаю подписки…</div>';
            try {
                await this.preload();
            }
            catch {
                this.root.innerHTML = '<div class="empty-state">Не удалось загрузить подписки.</div>';
                return;
            }
        }
        this.repriceCart();
        this.render();
    }
    discountEndDate(value) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
        if (!m)
            return null;
        const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
        const date = new Date(year, month - 1, day, 23, 59, 59, 999);
        if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
            return null;
        return date;
    }
    effectiveOption(o) {
        const old = Number(o.oldPrice || 0);
        const sale = Number(o.price);
        const end = this.discountEndDate(o.discountEndDate);
        if (old > sale && sale > 0 && end) {
            if (end.getTime() >= Date.now()) {
                const [year, month, day] = (o.discountEndDate || '').split('-');
                return { price: sale, old, endLabel: `${day}.${month}.${year}` };
            }
            // Promotion expired. Prices in the JSON are not destructively overwritten,
            // but the display, cart and order use the original full price immediately.
            return { price: old, old: null, endLabel: '' };
        }
        return { price: sale, old: null, endLabel: '' };
    }
    repriceCart() {
        const prices = new Map();
        for (const region of this.regions) {
            for (const plan of region.plans) {
                for (const opt of plan.options) {
                    prices.set(this.subscriptionCartId(region, plan, opt), this.effectiveOption(opt).price);
                }
            }
        }
        this.cart.updateSubscriptionPrices(prices, this.regions);
    }
    render() {
        const tabs = this.regions.map(r => `<button type="button" class="tab-btn ${r.id === this.active ? 'active' : ''}" data-sub-region="${r.id}"><span class="pb-sub-region-code">${this.flag(r.id)}</span> ${this.esc(r.name)}</button>`).join('');
        const region = this.regions.find(r => r.id === this.active) || this.regions[0];
        const plans = ((region === null || region === void 0 ? void 0 : region.plans) || []).map((plan, pIndex) => {
            const kind = this.planKind(plan.title);
            const featured = /(deluxe|premium)/i.test(plan.title);
            const popular = /extra/i.test(plan.title);
            const badge = popular ? '<div class="pb-sub-badge pb-badge-popular">🔥 Популярно</div>' : featured ? '<div class="pb-sub-badge pb-badge-best">👑 Лучший выбор</div>' : '';
            const features = plan.features.length ? `<ul class="pb-sub-features">${plan.features.map(f => `<li><span aria-hidden="true" class="pb-feature-icon">${this.featureIcon(f)}</span><span>${this.esc(this.stripIcon(f))}</span></li>`).join('')}</ul>` : '';
            const options = plan.options.map((o, oIndex) => {
                const added = this.cart.has(this.subscriptionCartId(region, plan, o));
                const info = this.effectiveOption(o);
                const priceHtml = info.old !== null
                    ? `<span class="pb-sub-price-stack"><s class="pb-sub-price-old">${formatRub(info.old)}</s><strong class="pb-sub-price pb-sub-price-sale">${formatRub(info.price)}</strong><small class="pb-sub-discount-until">Скидка до ${this.esc(info.endLabel)}</small></span>`
                    : `<span class="pb-sub-price">${formatRub(info.price)}</span>`;
                return `<div class="playbox-sub-inline-row price pb-sub-price-row"><span class="playbox-sub-inline-text"><span class="pb-sub-duration">${this.esc(o.duration)}</span>${priceHtml}</span><button class="playbox-add-sub-inline-btn${added ? ' added' : ''}" type="button" data-sub-add="${pIndex}:${oIndex}" aria-pressed="${added ? 'true' : 'false'}">${added ? '✓ В корзине' : '🛒 В корзину'}</button></div>`;
            }).join('');
            const customGameList = plan.gameListLink;
            const listLink = customGameList && /^https?:\/\//i.test(customGameList.href) && customGameList.text
              ? customGameList : this.listLink(plan.title, (region === null || region === void 0 ? void 0 : region.id) || 'ua');
            const titleIcon = /ea/i.test(plan.title) ? '<span class="pb-sub-title-icon ea"><b>EA</b></span>' : '<span class="pb-sub-title-icon psplus" aria-label="PS Plus"><i class="h"></i><i class="v"></i><i class="d d1"></i><i class="d d2"></i><i class="d d3"></i><i class="d d4"></i></span>';
            return `<div class="section-sub pb-sub-card pb-sub-${kind}${popular ? ' pb-sub-popular' : ''}${featured ? ' pb-sub-featured' : ''}" data-plan-style="${kind}">
        <div class="pb-sub-art" style="background-image:url('./images/subscriptions/${this.artFor(kind)}')"></div>${badge}
        <h2 class="pb-sub-card-title">${titleIcon}<span>${this.esc(plan.title)}</span></h2>
        <p class="pb-sub-card-subtitle">${this.esc(plan.subtitle)}</p>${features}${options}
        ${listLink ? `<a class="pb-sub-list-link" href="${this.esc(listLink.href).replace(/"/g, '&quot;')}" target="_blank" rel="noopener">${this.esc(listLink.text)}</a>` : ''}
      </div>`;
        }).join('');
        this.root.innerHTML = `<div class="playbox-premium-subs" id="subs">
      <div class="pb-subs-hero"><div class="pb-subs-kicker">PLAYBOX STORE • PLAYSTATION</div><h2 class="pb-subs-title"><span>Подписки </span><strong>PlayStation</strong></h2><p class="pb-subs-subtitle">Больше игр. Больше впечатлений. Всегда с тобой.</p><div class="pb-subs-symbols" aria-hidden="true">△ ○ × □</div></div>
      <div class="pb-subs-shell"><div class="tabs">${tabs}</div><div class="pb-subs-region-note">🌐 Выберите регион — цены и состав подписок меняются автоматически</div><div class="content active ${(region === null || region === void 0 ? void 0 : region.plans.length) === 1 ? 'pb-single-plan' : ''}" data-pb-region="${this.active}">${plans}</div>
      <div class="pb-subs-benefits"><div class="pb-benefit"><span>🛡️</span><div><strong>Официальные подписки</strong><small>Надёжная активация</small></div></div><div class="pb-benefit"><span>⚡</span><div><strong>Моментальная доставка</strong><small>После оформления заказа</small></div></div><div class="pb-benefit"><span>🎮</span><div><strong>Поддержка</strong><small>Поможем с активацией</small></div></div><div class="pb-benefit"><span>⭐</span><div><strong>Playbox Store</strong><small>Игры и подписки</small></div></div></div></div>
    </div>`;
    }
    click(e) {
        const t = e.target;
        const region = t.closest('[data-sub-region]');
        if (region) {
            this.active = region.dataset.subRegion || this.active;
            this.render();
            return;
        }
        const add = t.closest('[data-sub-add]');
        if (!add)
            return;
        const [pi, oi] = (add.dataset.subAdd || '').split(':').map(Number);
        const reg = this.regions.find(r => r.id === this.active);
        const plan = reg === null || reg === void 0 ? void 0 : reg.plans[pi];
        const opt = plan === null || plan === void 0 ? void 0 : plan.options[oi];
        if (!reg || !plan || !opt)
            return;
        this.cart.toggle({ id: this.subscriptionCartId(reg, plan, opt), type: 'subscription', title: plan.title, region: reg.id, regionName: reg.name, price: this.effectiveOption(opt).price, plan: plan.title, duration: opt.duration });
        this.syncCartState();
    }
    subscriptionCartId(reg, plan, opt) {
        return `sub:${reg.id}:${plan.title}:${opt.duration}`;
    }
    syncCartState() {
        if (!this.loaded)
            return;
        const reg = this.regions.find(r => r.id === this.active);
        if (!reg)
            return;
        this.root.querySelectorAll('[data-sub-add]').forEach(btn => {
            const [pi, oi] = (btn.dataset.subAdd || '').split(':').map(Number);
            const plan = reg.plans[pi];
            const opt = plan === null || plan === void 0 ? void 0 : plan.options[oi];
            if (!plan || !opt)
                return;
            const added = this.cart.has(this.subscriptionCartId(reg, plan, opt));
            btn.classList.toggle('added', added);
            btn.setAttribute('aria-pressed', String(added));
            btn.textContent = added ? '✓ В корзине' : '🛒 В корзину';
        });
    }
    flag(id) { return id === 'ua' ? 'UA' : id === 'tr' ? 'TR' : id === 'us' ? 'US' : 'GB'; }
    planKind(title) { const s = title.toLowerCase(); if (s.includes('ea'))
        return 'ea'; if (s.includes('essential'))
        return 'essential'; if (s.includes('extra'))
        return 'extra'; if (s.includes('deluxe'))
        return 'deluxe'; return 'premium'; }
    artFor(kind) { return kind === 'essential' ? 'essential.webp' : kind === 'extra' ? 'extra.webp' : kind === 'ea' ? 'ea.webp' : 'premium.webp'; }
    stripIcon(v) { return v.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D％➕]+\s*/u, '').trim(); }
    featureIcon(v) { const s = v.toLowerCase(); if (s.includes('онлайн'))
        return '🌐'; if (s.includes('скид'))
        return '🏷️'; if (s.includes('облач'))
        return '☁️'; if (s.includes('класс'))
        return '🎮'; if (s.includes('проб'))
        return '⏱️'; if (s.includes('каталог') || s.includes('библиот'))
        return '🎮'; if (s.includes('преимуществ'))
        return '➕'; if (s.includes('контент'))
        return '💎'; if (s.includes('наград'))
        return '🎁'; if (s.includes('игр'))
        return '🎁'; return '✦'; }
    listLink(title, region) {
        if (/ea/i.test(title)) {
            const locale = region === 'tr' ? 'en-tr' : region === 'us' ? 'en-us' : 'ru-ua';
            return { href: `https://store.playstation.com/${locale}/category/74d4e266-5c64-4c61-a7e3-1b6e78f643e6/1`, text: 'Список игр, которые входят в подписку EA Play' };
        }
        if (/deluxe|premium/i.test(title))
            return { href: 'https://www.playstation.com/ru-ua/ps-plus/games/#game-cat-a-z', text: /deluxe/i.test(title) ? 'Список игр, которые входят в подписку PS Plus Extra и Deluxe' : 'Список игр, которые входят в подписку PS Plus PREMIUM' };
        return null;
    }
    esc(v) { const d = document.createElement('div'); d.textContent = v; return d.innerHTML; }
}
