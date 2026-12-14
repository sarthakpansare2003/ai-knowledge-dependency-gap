(function () {
  const btn = document.getElementById('menuBtn');
  const list = document.getElementById('menuList');

  function close() { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = list.hidden;
    list.hidden = !opening;
    btn.setAttribute('aria-expanded', String(opening));
  });
  document.addEventListener('click', (e) => { if (!list.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  list.querySelectorAll('a').forEach(a => a.addEventListener('click', close));

  document.getElementById('logout').addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login.html';
  });

  // Checklist progress shown next to the Checklist link
  function setBadge(done, total) {
    const link = list.querySelector('a[href="/dashboard#check"]');
    if (!link) return;
    let badge = link.querySelector('.menu-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'menu-badge';
      link.appendChild(badge);
    }
    badge.textContent = done + '/' + total;
    badge.classList.toggle('full', done === total);
  }
  window.setChecklistBadge = setBadge;

  fetch('/api/checklist')
    .then(r => r.ok ? r.json() : null)
    .then(d => { if (d) setBadge(d.items.length, 12); })
    .catch(() => {});
})();