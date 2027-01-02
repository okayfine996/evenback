// The language menu works without this; it only closes like a menu should.
const menu = document.querySelector('.langs');
addEventListener('pointerdown', e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
menu.addEventListener('focusout', e => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false; });
