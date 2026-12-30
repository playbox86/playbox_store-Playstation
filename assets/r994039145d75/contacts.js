import { loadContacts } from './data.js';
export class ContactsController {
    constructor(root) {
        this.loaded = false;
        this.root = root;
    }
    async show() {
        if (this.loaded)
            return;
        this.root.innerHTML = '<div class="loading-state"><span class="spinner"></span>Загружаю контакты…</div>';
        try {
            const data = await loadContacts();
            this.loaded = true;
            this.root.innerHTML = `<div class="section-hero compact"><span class="eyebrow">СВЯЗЬ С ПРОДАВЦОМ</span><h2>Playbox всегда на связи</h2><p>Выберите удобный способ связи.</p></div><div class="contact-grid">${data.items.map((x, i) => `<a href="${this.attr(x.href)}" ${x.href.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''}><span>${this.icon(x.label, i)}</span><strong>${this.esc(x.label)}</strong></a>`).join('')}</div>`;
        }
        catch {
            this.root.innerHTML = '<div class="empty-state">Не удалось загрузить контакты.</div>';
        }
    }
    icon(label, i) { const s = label.toLowerCase(); if (s.includes('telegram'))
        return '✈️'; if (s.includes('whatsapp'))
        return '💬'; if (s.includes('email'))
        return '✉️'; if (s.includes('avito'))
        return '🟣'; if (s.includes('вконт'))
        return '🔵'; if (s.includes('instagram'))
        return '📸'; if (s.includes('viber'))
        return '📞'; if (s.includes('max'))
        return 'Ⓜ️'; return ['🎮', '💬', '✉️'][i % 3]; }
    esc(v) { const d = document.createElement('div'); d.textContent = v; return d.innerHTML; }
    attr(v) { return this.esc(v).replace(/"/g, '&quot;'); }
}
