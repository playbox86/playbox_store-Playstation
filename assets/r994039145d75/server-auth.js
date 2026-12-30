let cached = { user: null, favorites: [] };
const listeners = new Set();
function readApiState() {
    try {
        const api = window.PlayboxServerAuth;
        if (api) {
            const state = api.getState();
            if (state && Array.isArray(state.favorites))
                cached = state;
        }
    }
    catch { }
    return cached;
}
function notify() { listeners.forEach(fn => { try {
    fn();
}
catch { } }); }
window.addEventListener('playbox-auth-state', (event) => {
    const detail = event.detail;
    if (detail && Array.isArray(detail.favorites))
        cached = detail;
    notify();
});
export function subscribeServerAuth(fn) {
    listeners.add(fn);
    readApiState();
    return () => listeners.delete(fn);
}
export function serverApiAvailable() {
    return !!window.PlayboxServerAuth;
}
export function serverUserLoggedIn() {
    return !!readApiState().user;
}
export function serverFavorites() {
    return readApiState().favorites || [];
}
export function isServerFavorite(id) {
    return serverFavorites().some(f => f.game_id === id);
}
export function openServerFavorites() {
    const api = window.PlayboxServerAuth;
    if (!api)
        return false;
    const state = readApiState();
    if (!state.user) {
        api.openLogin();
        return true;
    }
    api.openFavorites();
    return true;
}
export async function toggleServerFavorite(id, title) {
    const api = window.PlayboxServerAuth;
    if (!api)
        return 'unavailable';
    const state = readApiState();
    if (!state.user) {
        api.openLogin();
        return 'login';
    }
    const result = await api.toggleFavorite(id, title, 1);
    try {
        cached = api.getState();
    }
    catch { }
    notify();
    return result.added ? 'added' : 'removed';
}
function fnv1a32(text, seed) {
    const bytes = new TextEncoder().encode(text);
    let h = seed >>> 0;
    for (const b of bytes) {
        h ^= b;
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}
export function dlcFavoriteId(gameTitle, dlcTitle) {
    const raw = `${gameTitle}\n${dlcTitle}`;
    const a = fnv1a32(raw, 0x811c9dc5).toString(16).padStart(8, '0');
    const b = fnv1a32(raw, 0x9e3779b9).toString(16).padStart(8, '0');
    return `dlc:${a}${b}`;
}
