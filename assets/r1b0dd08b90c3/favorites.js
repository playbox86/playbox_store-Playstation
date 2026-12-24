import { isServerFavorite, openServerFavorites, serverApiAvailable, serverFavorites, subscribeServerAuth, toggleServerFavorite } from './server-auth.js';
export class FavoritesController {
    constructor(overlay, count, games, onFind, onChange) {
        this.ids = new Set();
        this.overlay = overlay;
        this.count = count;
        this.games = games;
        this.onFind = onFind;
        this.onChange = onChange;
        this.load();
        this.bind();
        subscribeServerAuth(() => { this.render(); this.onChange(); });
        this.render();
    }
    has(id) { const game = this.games.find(g => g.id === id); if (game && serverApiAvailable())
        return isServerFavorite(game.title); return this.ids.has(id); }
    toggle(game) {
        if (serverApiAvailable()) {
            void toggleServerFavorite(game.title, game.title).then(() => { this.render(); this.onChange(); }).catch(() => { });
            return;
        }
        this.ids.has(game.id) ? this.ids.delete(game.id) : this.ids.add(game.id);
        this.save();
        this.render();
        this.onChange();
    }
    open() { if (openServerFavorites())
        return; this.render(); this.overlay.classList.add('open'); document.body.classList.add('overlay-open'); }
    close() { this.overlay.classList.remove('open'); document.body.classList.remove('overlay-open'); }
    load() { try {
        const raw = localStorage.getItem('playboxFavoritesV2');
        if (raw)
            JSON.parse(raw).forEach(x => this.ids.add(x));
    }
    catch { } }
    save() { try {
        localStorage.setItem('playboxFavoritesV2', JSON.stringify([...this.ids]));
    }
    catch { } }
    bind() { this.overlay.addEventListener('click', e => { const t = e.target; if (t.closest('[data-fav-close]') || t === this.overlay)
        return this.close(); const find = t.closest('[data-fav-find]'); if (find) {
        const g = this.games.find(x => x.id === find.dataset.favFind);
        if (g) {
            this.close();
            this.onFind(g);
        }
    } const rm = t.closest('[data-fav-remove]'); if (rm) {
        const g = this.games.find(x => x.id === rm.dataset.favRemove);
        if (g)
            this.toggle(g);
    } }); }
    render() {
        if (serverApiAvailable()) {
            this.count.textContent = String(serverFavorites().length);
        }
        else {
            this.count.textContent = String(this.ids.size);
        }
        const body = this.overlay.querySelector('[data-fav-body]');
        if (!body)
            return;
        const items = this.games.filter(g => this.has(g.id));
        body.innerHTML = items.length ? items.map(g => `<div class="fav-line"><img loading="lazy" src="${this.attr(g.cover)}" alt=""><div><strong>${this.esc(g.title)}</strong><small>${g.year || ''} · ${this.esc(g.genre)}</small></div><button data-fav-find="${g.id}">Найти</button><button data-fav-remove="${g.id}" aria-label="Удалить">×</button></div>`).join('') : '<div class="empty-state">В избранном пока ничего нет.</div>';
    }
    esc(v) { const d = document.createElement('div'); d.textContent = v; return d.innerHTML; }
    attr(v) { return this.esc(v).replace(/"/g, '&quot;'); }
}
