export function norm(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[^a-zа-я0-9]+/gi, '');
}
export function formatRub(value) {
    if (value === null || value === undefined || !Number.isFinite(value))
        return 'Недоступно';
    return new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
}
export function parseRub(value) {
    var _a;
    if (!value)
        return null;
    const digits = ((_a = String(value).match(/\d+/g)) === null || _a === void 0 ? void 0 : _a.join('')) || '';
    return digits ? Number(digits) : null;
}
export function pageUrl(path) {
    return new URL(path.replace(/^\//, ''), document.baseURI).toString();
}
export function setHidden(el, hidden) {
    if (!el)
        return;
    el.hidden = hidden;
}
export function sanitizeHtml(source) {
    const template = document.createElement('template');
    template.innerHTML = source || '';
    template.content.querySelectorAll('script,style,iframe,object,embed,form').forEach(el => el.remove());
    template.content.querySelectorAll('*').forEach(el => {
        Array.from(el.attributes).forEach(attr => {
            const name = attr.name.toLowerCase();
            const value = attr.value.trim().toLowerCase();
            if (name.startsWith('on') || name === 'style')
                el.removeAttribute(attr.name);
            if ((name === 'href' || name === 'src') && value.startsWith('javascript:'))
                el.removeAttribute(attr.name);
        });
        if (el.tagName === 'A') {
            el.setAttribute('target', '_blank');
            el.setAttribute('rel', 'noopener noreferrer');
        }
    });
    return template.innerHTML;
}
export function debounce(fn, ms) {
    let timer = 0;
    return function (...args) {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => fn.apply(this, args), ms);
    };
}
export function nextFrame() {
    return new Promise(resolve => requestAnimationFrame(() => resolve()));
}
