import { loadGames } from './data.js';
import { debounce } from './utils.js';
import { CartController } from './cart.js';
import { DetailsController } from './details.js';
import { CatalogController } from './catalog.js';
import { FavoritesController } from './favorites.js';
import { SubscriptionsController } from './subscriptions.js';
import { ContactsController } from './contacts.js';
async function boot() {
    var _a, _b, _c;
    const loading = document.getElementById('bootLoading');
    const app = document.getElementById('app');
    try {
        const payload = await loadGames();
        const cart = new CartController(document.getElementById('cartOverlay'), document.getElementById('cartCount'), document.getElementById('toast'));
        cart.updateGamePrices(payload.games);
        const details = new DetailsController(document.getElementById('detailOverlay'), cart);
        const catalog = new CatalogController(payload.games, { grid: document.getElementById('gameGrid'), count: document.getElementById('catalogCount'), loadMore: document.getElementById('loadMore'), empty: document.getElementById('catalogEmpty'), dlcRoot: document.getElementById('dlcSearchResults') }, cart, details);
        const fav = new FavoritesController(document.getElementById('favoritesOverlay'), document.getElementById('favCount'), payload.games, g => { showSection('catalog'); catalog.findGame(g); syncMode('all'); syncSearch(g.title); }, () => catalog.refresh());
        catalog.setFavorites(fav);
        const subs = new SubscriptionsController(document.getElementById('subscriptionsRoot'), cart);
        // Refresh prices in persisted subscription cart entries even before the user
        // opens the subscriptions tab. A expired manual sale reverts automatically.
        void subs.preload().catch(() => { });
        const contacts = new ContactsController(document.getElementById('contactsRoot'));
        const search = document.getElementById('globalSearch');
        const mobileSearch = document.getElementById('mobileSearch');
        const genre = document.getElementById('genreFilter');
        const lang = document.getElementById('langFilter');
        const coop = document.getElementById('coopFilter');
        const newest = document.getElementById('newestFilter');
        const heading = document.getElementById('catalogHeading');
        const modeHero = document.getElementById('modeHero');
        const filterPanel = document.getElementById('filterPanel');
        [...new Set(payload.games.map(g => g.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru')).forEach(value => { const o = document.createElement('option'); o.value = value; o.textContent = value === 'VR' ? 'PS VR2' : value; genre.appendChild(o); });
        function syncSearch(value) {
            if (search.value !== value)
                search.value = value;
            if (mobileSearch.value !== value)
                mobileSearch.value = value;
            catalog.setQuery(value);
        }
        const searchApply = debounce((v) => {
            const catalogSection = document.getElementById('catalogSection');
            if (catalogSection.hidden) {
                showSection('catalog');
                syncMode('all');
            }
            if (search.value !== v)
                search.value = v;
            if (mobileSearch.value !== v)
                mobileSearch.value = v;
            catalog.setQuery(v);
        }, 36);
        search.addEventListener('input', () => searchApply(search.value));
        mobileSearch.addEventListener('input', () => searchApply(mobileSearch.value));
        // Mobile: once the catalog search reaches the top of the viewport, keep only
        // that search field pinned. The surrounding quick filters / filter panel
        // continue scrolling away normally. A tiny anchor preserves the search's
        // original space so the page does not jump when it becomes fixed.
        const mobileSearchBox = mobileSearch.closest('.mobile-catalog-search');
        const mobileSearchAnchor = document.createElement('div');
        mobileSearchAnchor.className = 'mobile-search-anchor';
        mobileSearchBox === null || mobileSearchBox === void 0 ? void 0 : mobileSearchBox.before(mobileSearchAnchor);
        const mobileSearchMedia = window.matchMedia('(max-width:900px), (max-width:1024px) and (max-height:600px)');
        let mobileSearchTick = false;
        const syncMobileStickySearch = () => {
            mobileSearchTick = false;
            if (!mobileSearchBox) {
                return;
            }
            const catalogSection = document.getElementById('catalogSection');
            const enabled = mobileSearchMedia.matches && !catalogSection.hidden;
            if (!enabled) {
                mobileSearchBox.classList.remove('is-sticky');
                mobileSearchAnchor.style.height = '0px';
                return;
            }
            const shouldStick = mobileSearchAnchor.getBoundingClientRect().top <= 0 && window.scrollY > 0;
            if (shouldStick) {
                if (!mobileSearchBox.classList.contains('is-sticky')) {
                    const css = getComputedStyle(mobileSearchBox);
                    const outerHeight = mobileSearchBox.offsetHeight + (parseFloat(css.marginTop) || 0) + (parseFloat(css.marginBottom) || 0);
                    mobileSearchAnchor.style.height = `${outerHeight}px`;
                    mobileSearchBox.classList.add('is-sticky');
                }
            }
            else {
                mobileSearchBox.classList.remove('is-sticky');
                mobileSearchAnchor.style.height = '0px';
            }
        };
        const scheduleMobileStickySearch = () => {
            if (mobileSearchTick)
                return;
            mobileSearchTick = true;
            requestAnimationFrame(syncMobileStickySearch);
        };
        window.addEventListener('scroll', scheduleMobileStickySearch, { passive: true });
        window.addEventListener('resize', scheduleMobileStickySearch, { passive: true });
        (_a = mobileSearchMedia.addEventListener) === null || _a === void 0 ? void 0 : _a.call(mobileSearchMedia, 'change', scheduleMobileStickySearch);
        genre.addEventListener('change', () => { catalog.genre = genre.value; catalog.render(); });
        lang.addEventListener('change', () => { catalog.lang = lang.value; catalog.render(); });
        coop.addEventListener('change', () => { catalog.coop = coop.checked; catalog.render(); });
        newest.addEventListener('change', () => { catalog.newest = newest.checked; catalog.render(); });
        document.querySelectorAll('[data-member-filter]').forEach(btn => btn.addEventListener('click', () => { const v = (btn.dataset.memberFilter || 'all'); catalog.member = catalog.member === v ? 'all' : v; document.querySelectorAll('[data-member-filter]').forEach(b => { const active = b.dataset.memberFilter === catalog.member; b.classList.toggle('active', active); b.setAttribute('aria-pressed', String(active)); }); catalog.render(); }));
        document.querySelectorAll('[data-included-filter]').forEach(btn => btn.addEventListener('click', () => { const v = (btn.dataset.includedFilter || 'all'); catalog.included = catalog.included === v ? 'all' : v; document.querySelectorAll('[data-included-filter]').forEach(b => { const active = b.dataset.includedFilter === catalog.included; b.classList.toggle('active', active); b.setAttribute('aria-pressed', String(active)); }); catalog.render(); }));
        (_b = document.getElementById('filterToggle')) === null || _b === void 0 ? void 0 : _b.addEventListener('click', () => filterPanel.classList.toggle('open'));
        function resetFilters() { catalog.genre = 'all'; catalog.lang = 'all'; catalog.coop = false; catalog.newest = false; catalog.member = 'all'; catalog.included = 'all'; genre.value = 'all'; lang.value = 'all'; coop.checked = false; newest.checked = false; document.querySelectorAll('[data-member-filter],[data-included-filter]').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); }); }
        function syncMode(mode) {
            var _a, _b;
            document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
            catalog.setMode(mode);
            const names = { all: 'Все игры для PlayStation', discounts: 'Игры со скидками', preorders: 'Предзаказы', portal: 'Игры для PS Portal', vr2: 'PS VR2 игры' };
            heading.textContent = names[mode];
            (_a = newest.closest('label')) === null || _a === void 0 ? void 0 : _a.classList.toggle('hidden-control', mode === 'preorders');
            (_b = document.getElementById('subscriptionQuickFilters')) === null || _b === void 0 ? void 0 : _b.classList.toggle('is-hidden', mode === 'preorders');
            modeHero.innerHTML = mode === 'portal' ? '<div class="section-hero portal"><span class="hero-icon">☁️</span><div><span class="eyebrow">PLAYSTATION PORTAL</span><h2>Облачные игры для PS Portal</h2><p>Игры, отмеченные для облачного запуска через PS Plus Premium (США).</p></div><div class="portal-device"><i></i><b>PS</b><i></i></div></div>' : mode === 'vr2' ? '<div class="section-hero vr"><span class="hero-icon">🥽</span><div><span class="eyebrow">PLAYSTATION VR2</span><h2>Игры для PS VR2</h2><p>Отдельная подборка VR-игр из каталога Playbox.</p></div></div>' : '';
            modeHero.hidden = !modeHero.innerHTML;
        }
        function showSection(section) {
            document.getElementById('catalogSection').hidden = section !== 'catalog';
            document.getElementById('subscriptionsSection').hidden = section !== 'subs';
            document.getElementById('contactSection').hidden = section !== 'contact';
            requestAnimationFrame(scheduleMobileStickySearch);
        }
        document.getElementById('pbxMainNav').addEventListener('click', e => {
            const b = e.target.closest('[data-mode]');
            if (!b)
                return;
            const mode = b.dataset.mode || '';
            resetFilters();
            if (['all', 'discounts', 'preorders', 'portal', 'vr2'].includes(mode)) {
                showSection('catalog');
                syncMode(mode);
                search.placeholder = 'Поиск игр и DLC…';
            }
            if (mode === 'subs') {
                showSection('subs');
                document.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('active', x.dataset.mode === 'subs'));
                void subs.show();
                search.placeholder = 'Поиск игр и DLC…';
            }
            if (mode === 'contact') {
                showSection('contact');
                document.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('active', x.dataset.mode === 'contact'));
                void contacts.show();
                search.placeholder = 'Поиск игр и DLC…';
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        document.getElementById('cartButton').addEventListener('click', () => cart.open());
        (_c = document.getElementById('menuButton')) === null || _c === void 0 ? void 0 : _c.addEventListener('click', () => { var _a; return (_a = document.getElementById('pbxMainNav')) === null || _a === void 0 ? void 0 : _a.classList.toggle('menu-collapsed'); });
        document.getElementById('favoritesButton').addEventListener('click', () => fav.open());
        window.addEventListener('playbox-find-favorite', (event) => {
            var _a;
            const id = String(((_a = event.detail) === null || _a === void 0 ? void 0 : _a.id) || '');
            if (!id || id.startsWith('dlc:'))
                return;
            const game = payload.games.find(g => g.title === id);
            if (game) {
                showSection('catalog');
                resetFilters();
                syncMode('all');
                syncSearch(game.title);
                requestAnimationFrame(() => { var _a; return (_a = document.querySelector(`[data-game-id="${game.id}"]`)) === null || _a === void 0 ? void 0 : _a.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
            }
        });
        const backToTop = document.getElementById('backToTop');
        if (backToTop) {
            let scrollTick = false;
            const syncBackToTop = () => { backToTop.classList.toggle('visible', window.scrollY > 520); scrollTick = false; };
            window.addEventListener('scroll', () => { if (scrollTick)
                return; scrollTick = true; requestAnimationFrame(syncBackToTop); }, { passive: true });
            backToTop.addEventListener('click', () => window.scrollTo({ top: 0, left: 0, behavior: 'smooth' }));
            syncBackToTop();
        }
        cart.onChange(() => catalog.refresh());
        const m = payload.meta;
        document.getElementById('catalogMeta').textContent = `${m.gameCount} игр · ${m.dlcCount} DLC · ${m.portalCount} для PS Portal · ${m.vr2Count} PS VR2`;
        syncMode('all');
        catalog.render();
        loading.remove();
        app.hidden = false;
        requestAnimationFrame(scheduleMobileStickySearch);
    }
    catch (e) {
        loading.innerHTML = `<div class="fatal-error"><strong>Не удалось запустить каталог.</strong><span>${e instanceof Error ? e.message : 'Ошибка загрузки данных'}</span><button onclick="location.reload()">Повторить</button></div>`;
    }
}
void boot();
