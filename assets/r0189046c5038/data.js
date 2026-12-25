import { pageUrl } from './utils.js';
let gamesPromise = null;
let dlcIndexPromise = null;
let subscriptionsPromise = null;
let contactsPromise = null;
let manifestPromise = null;
const chunkCache = new Map();
async function getJson(path) {
    const response = await fetch(pageUrl(path), { cache: 'no-cache' });
    if (!response.ok)
        throw new Error(`Не удалось загрузить ${path}: ${response.status}`);
    return response.json();
}
export function loadGames() {
    return gamesPromise || (gamesPromise = getJson('data/games.json'));
}
export function loadDlcIndex() {
    return dlcIndexPromise || (dlcIndexPromise = getJson('data/dlc-index.json'));
}
export function loadSubscriptions() {
    return subscriptionsPromise || (subscriptionsPromise = getJson('data/subscriptions.json'));
}
export function loadContacts() {
    return contactsPromise || (contactsPromise = getJson('data/contacts.json'));
}
async function loadManifest() {
    return manifestPromise || (manifestPromise = getJson('data/details-manifest.json'));
}
export async function loadDetail(key) {
    const manifest = await loadManifest();
    const chunkNo = manifest.map[key];
    if (chunkNo === undefined)
        return null;
    let promise = chunkCache.get(chunkNo);
    if (!promise) {
        promise = getJson(`data/details/chunk-${String(chunkNo).padStart(2, '0')}.json`);
        chunkCache.set(chunkNo, promise);
    }
    const chunk = await promise;
    return chunk.games[key] || null;
}
