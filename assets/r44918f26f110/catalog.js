import { loadDlcIndex } from './data.js';
import { formatRub, norm } from './utils.js';
const REGIONS = ['ua', 'tr', 'us'];
const FLAG_URLS = { ua: 'images/flags/ua.svg', tr: 'images/flags/tr.svg', us: 'images/flags/us.svg' };
export class CatalogController {
    constructor(games, els, cart, details) {
        this.mode = 'all';
        this.query = '';
        this.genre = 'all';
        this.lang = 'all';
        this.coop = false;
        this.newest = false;
        this.member = 'all';
        this.included = 'all';
        this.renderLimit = 60;
        this.memberChoice = new Map();
        this.filtered = [];
        this.dlcIndex = null;
        this.dlcTimer = 0;
        this.onStateChange = () => { };
        this.games = games;
        this.grid = els.grid;
        this.count = els.count;
        this.loadMore = els.loadMore;
        this.empty = els.empty;
        this.dlcRoot = els.dlcRoot;
        this.cart = cart;
        this.details = details;
        this.bind();
    }
    setFavorites(f) { this.favorites = f; }
    setMode(mode) { this.mode = mode; this.renderLimit = 60; this.query = this.query || ''; this.render(); this.onStateChange(); }
    setQuery(q) { this.query = q; this.renderLimit = 60; this.render(); this.scheduleDlc(); }
    findGame(game) { this.mode = 'all'; this.query = game.title; this.genre = 'all'; this.lang = 'all'; this.coop = false; this.newest = false; this.member = 'all'; this.included = 'all'; this.renderLimit = 60; this.render(); this.onStateChange(); requestAnimationFrame(() => { var _a; return (_a = document.querySelector(`[data-game-id="${game.id}"]`)) === null || _a === void 0 ? void 0 : _a.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); }
    refresh() { this.render(); }
    bind() {
        this.loadMore.addEventListener('click', () => { this.renderLimit += 60; this.renderCards(); });
        this.grid.addEventListener('click', e => this.cardClick(e));
        this.dlcRoot.addEventListener('click', e => { const el = e.target.closest('[data-dlc-result]'); if (!el)
            return; void this.details.openDlcResult(el.dataset.detailKey || '', Number(el.dataset.addonIndex || 0)); });
    }
    currentPrice(game, region) {
        const choice = this.memberChoice.get(game.id);
        if (choice === 'ea') {
            const p = game.memberPrices.ea[region];
            if (p)
                return { price: p, ea: true, ps: false };
        }
        if (choice === 'psplus') {
            const p = game.memberPrices.psplus[region];
            if (p)
                return { price: p, ea: false, ps: true };
        }
        return { price: game.prices[region].current, ea: false, ps: false };
    }
    cardClick(e) {
        const t = e.target;
        const cardEl = t.closest('[data-game-id]');
        if (!cardEl)
            return;
        const game = this.games.find(g => g.id === cardEl.dataset.gameId);
        if (!game)
            return;
        if (t.closest('[data-game-description]')) {
            void this.details.openGame(game, 'description');
            return;
        }
        if (t.closest('[data-game-dlc]')) {
            void this.details.openGame(game, 'dlc');
            return;
        }
        if (t.closest('[data-favorite-toggle]')) {
            this.favorites.toggle(game);
            this.renderCards();
            return;
        }
        const member = t.closest('[data-member-choice]');
        if (member) {
            const value = (member.dataset.memberChoice || '');
            this.memberChoice.set(game.id, this.memberChoice.get(game.id) === value ? null : value);
            this.renderCards();
            return;
        }
        const add = t.closest('[data-game-add]');
        if (add) {
            const region = (add.dataset.region || '');
            const selected = this.currentPrice(game, region);
            if (!selected.price)
                return;
            this.cart.toggle({ id: `game:${game.id}:${region}`, type: 'game', title: game.title, region, regionName: game.prices[region].name, price: selected.price, eaPlay: selected.ea, psPlus: selected.ps });
            this.renderCards();
            return;
        }
    }
    render() { this.filtered = this.filter(); this.renderCards(); }
    filter() {
        const q = norm(this.query);
        const searching = q.length > 0;
        let list = this.games.filter(g => {
            // Outside search, preorders live strictly in the dedicated preorder section.
            // While typing, search is intentionally global across the whole site.
            if (!searching) {
                if (this.mode === 'all' && g.preorder)
                    return false;
                if (this.mode === 'discounts' && (!g.hasDiscount || g.preorder))
                    return false;
                if (this.mode === 'preorders' && !g.preorder)
                    return false;
                if (this.mode === 'portal' && (!g.portalUs || g.preorder))
                    return false;
                if (this.mode === 'vr2' && (g.genre !== 'VR' || g.preorder))
                    return false;
            }
            if (q && !g.searchNorm.includes(q))
                return false;
            if (this.genre !== 'all' && g.genre !== this.genre)
                return false;
            if (this.lang !== 'all' && g.lang !== this.lang)
                return false;
            if (this.coop && !g.coop)
                return false;
            if (this.member === 'ea' && !REGIONS.some(r => (g.memberPrices.ea[r] || 0) > 0))
                return false;
            if (this.member === 'psplus' && !REGIONS.some(r => (g.memberPrices.psplus[r] || 0) > 0))
                return false;
            if (this.included === 'ea' && !REGIONS.some(r => g.included.ea[r]))
                return false;
            if (this.included === 'psplus' && !REGIONS.some(r => g.included.psplus[r]))
                return false;
            return true;
        });
        if (searching) {
            list = list.slice().sort((a, b) => {
                const ar = this.searchRank(a, q), br = this.searchRank(b, q);
                if (ar !== br)
                    return ar - br;
                if (a.preorder !== b.preorder)
                    return a.preorder ? -1 : 1;
                return a.order - b.order;
            });
        }
        else if (this.newest && this.mode !== 'preorders') {
            list = list.slice().sort((a, b) => (b.year - a.year) || (a.order - b.order));
        }
        else {
            list = list.slice().sort((a, b) => a.order - b.order);
        }
        return list;
    }
    searchRank(game, q) {
        const title = norm(game.title);
        if (title === q)
            return 0;
        if (title.startsWith(q))
            return 1;
        if (title.split(/\s+/).some(word => word.startsWith(q)))
            return 2;
        if (title.includes(q))
            return 3;
        return 4;
    }
    renderCards() {
        const visible = this.filtered.slice(0, this.renderLimit);
        this.count.textContent = `Показано игр: ${visible.length} из ${this.filtered.length}`;
        this.empty.hidden = this.filtered.length > 0;
        this.loadMore.hidden = visible.length >= this.filtered.length;
        this.grid.textContent = '';
        const fragment = document.createDocumentFragment();
        visible.forEach((g, i) => fragment.appendChild(this.createCard(g, i)));
        this.grid.appendChild(fragment);
    }
    createCard(game, index) {
        var _a, _b;
        const article = document.createElement('article');
        article.className = 'game-card';
        article.dataset.gameId = game.id;
        article.dataset.gameTitle = game.title;
        const img = document.createElement('img');
        img.className = 'game-cover';
        img.alt = game.title;
        img.src = game.cover;
        img.loading = index < 6 ? 'eager' : 'lazy';
        img.decoding = 'async';
        if (index < 2)
            img.fetchPriority = 'high';
        article.appendChild(img);
        const body = document.createElement('div');
        body.className = 'game-body';
        const top = document.createElement('div');
        top.className = 'game-title-row';
        const h = document.createElement('h3');
        h.textContent = game.title;
        const fav = document.createElement('button');
        fav.type = 'button';
        fav.className = 'fav-btn' + (((_a = this.favorites) === null || _a === void 0 ? void 0 : _a.has(game.id)) ? ' active' : '');
        fav.dataset.favoriteToggle = '1';
        fav.textContent = ((_b = this.favorites) === null || _b === void 0 ? void 0 : _b.has(game.id)) ? '♥' : '♡';
        fav.setAttribute('aria-label', 'Избранное');
        top.append(h, fav);
        body.appendChild(top);
        const badges = document.createElement('div');
        badges.className = 'badges';
        if (game.preorder)
            badges.appendChild(this.badge('ПРЕДЗАКАЗ', 'yellow'));
        if (game.portalUs)
            badges.appendChild(this.badge('☁ PS Portal', 'cyan'));
        if (game.genre === 'VR')
            badges.appendChild(this.badge('VR2', 'purple'));
        if (game.year)
            badges.appendChild(this.badge(String(game.year), 'muted'));
        if (REGIONS.some(r => game.included.ea[r]))
            badges.appendChild(this.badge('EA Play', 'ea'));
        if (REGIONS.some(r => game.included.psplus[r]))
            badges.appendChild(this.badge('PS Plus', 'ps'));
        body.appendChild(badges);
        const prices = document.createElement('div');
        prices.className = 'game-prices';
        REGIONS.forEach(region => prices.appendChild(this.priceRow(game, region)));
        body.appendChild(prices);
        const memberChoices = document.createElement('div');
        memberChoices.className = 'member-choices';
        let anyMember = false;
        if (REGIONS.some(r => (game.memberPrices.ea[r] || 0) > 0)) {
            anyMember = true;
            memberChoices.appendChild(this.memberButton(game, 'ea', 'Цена EA Play'));
        }
        if (REGIONS.some(r => (game.memberPrices.psplus[r] || 0) > 0)) {
            anyMember = true;
            memberChoices.appendChild(this.memberButton(game, 'psplus', 'Цена PS Plus'));
        }
        if (anyMember)
            body.appendChild(memberChoices);
        if (game.discountNote) {
            const note = document.createElement('div');
            note.className = 'discount-note';
            note.textContent = game.discountNote;
            body.appendChild(note);
        }
        else if (game.releaseNote) {
            const note = document.createElement('div');
            note.className = 'release-note';
            note.textContent = game.releaseNote;
            body.appendChild(note);
        }
        const actions = document.createElement('div');
        actions.className = 'card-actions';
        if (game.video) {
            const a = document.createElement('a');
            a.href = game.video;
            a.target = '_blank';
            a.rel = 'noopener';
            a.className = 'video-action';
            a.textContent = '▶ Видео';
            actions.appendChild(a);
        }
        if (game.detailKeys.length) {
            const description = document.createElement('button');
            description.type = 'button';
            description.dataset.gameDescription = '1';
            description.textContent = '📖 Описание';
            actions.appendChild(description);
            const dlc = document.createElement('button');
            dlc.type = 'button';
            dlc.dataset.gameDlc = '1';
            dlc.textContent = '🎮 DLC';
            actions.appendChild(dlc);
        }
        body.appendChild(actions);
        article.appendChild(body);
        return article;
    }
    priceRow(game, region) {
        const row = document.createElement('div');
        row.className = 'price-line';
        const base = game.prices[region];
        const selected = this.currentPrice(game, region);
        const left = document.createElement('div');
        left.className = 'price-main';
        const label = document.createElement('span');
        label.className = 'region-label';
        const flag = document.createElement('img');
        flag.className = 'region-flag';
        flag.src = FLAG_URLS[region];
        flag.alt = '';
        flag.width = 18;
        flag.height = 12;
        const regionName = document.createElement('span');
        regionName.className = 'region-name';
        regionName.textContent = base.name;
        label.append(flag, regionName);
        const val = document.createElement('span');
        val.className = 'price-value';
        if (!base.available || selected.price === null) {
            val.textContent = 'Недоступно';
            val.classList.add('unavailable');
        }
        else if (!selected.ea && !selected.ps && base.old && base.current && base.old > base.current) {
            val.classList.add('discounted');
            const old = document.createElement('s');
            old.textContent = formatRub(base.old);
            const strong = document.createElement('strong');
            strong.textContent = formatRub(base.current);
            val.append(old, strong);
        }
        else {
            const strong = document.createElement('strong');
            strong.textContent = formatRub(selected.price);
            val.appendChild(strong);
        }
        left.append(label, val);
        if (base.note) {
            const small = document.createElement('small');
            small.textContent = base.note;
            left.appendChild(small);
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.gameAdd = '1';
        btn.dataset.region = region;
        btn.disabled = !base.available || selected.price === null;
        const cartId = `game:${game.id}:${region}`;
        btn.textContent = this.cart.has(cartId) ? '✓' : '🛒';
        btn.className = this.cart.has(cartId) ? 'added' : '';
        row.append(left, btn);
        return row;
    }
    memberButton(game, type, label) { const b = document.createElement('button'); b.type = 'button'; b.dataset.memberChoice = type; b.textContent = (this.memberChoice.get(game.id) === type ? '✓ ' : '') + label; b.className = (this.memberChoice.get(game.id) === type ? 'active ' : '') + type; return b; }
    badge(text, kind) { const s = document.createElement('span'); s.className = `badge ${kind}`; s.textContent = text; return s; }
    scheduleDlc() { window.clearTimeout(this.dlcTimer); const q = norm(this.query); if (q.length < 3) {
        this.dlcRoot.hidden = true;
        this.dlcRoot.innerHTML = '';
        return;
    } this.dlcTimer = window.setTimeout(() => void this.searchDlc(q), 420); }
    async searchDlc(q) { this.dlcRoot.hidden = false; this.dlcRoot.innerHTML = '<div class="loading-state slim"><span class="spinner"></span>Ищу дополнения…</div>'; try {
        if (!this.dlcIndex)
            this.dlcIndex = (await loadDlcIndex()).items;
        const matches = this.dlcIndex.filter(x => x.searchNorm.includes(q));
        const shown = matches.slice(0, 24);
        this.dlcRoot.innerHTML = `<div class="dlc-search-head"><h3>DLC / Дополнения</h3><span>${shown.length} из ${matches.length}</span></div>${shown.length ? `<div class="dlc-search-grid">${shown.map(x => `<button type="button" class="dlc-result" data-dlc-result data-detail-key="${x.detailKey}" data-addon-index="${x.addonIndex}"><span>🎮</span><div><strong>${this.esc(x.name)}</strong><small>${this.esc(x.parentTitle)}</small></div></button>`).join('')}</div>` : '<div class="empty-state">Дополнений по этому запросу не найдено.</div>'}`;
    }
    catch {
        this.dlcRoot.innerHTML = '<div class="empty-state">Не удалось загрузить поиск DLC.</div>';
    } }
    esc(v) { const d = document.createElement('div'); d.textContent = v; return d.innerHTML; }
}
