(() => {
  'use strict';
  const root = document.getElementById('awardNominees');
  const dialog = document.getElementById('nomineeDialog');
  if (!root || !dialog) return;
  const content = document.getElementById('nomineeDetails');
  const stamp = document.getElementById('nomineeUpdated');
  const categories = ['ff', 'fs', 'ef', 'es'];
  const DEFAULT_QUOTA = { ff: 2, fs: 3, ef: 3, es: 1 };
  const DEFAULT_POLLS = {
    ff: 'https://t.me/franchru/20275',
    fs: 'https://t.me/franchru/20276',
    ef: 'https://t.me/franchru/20278',
    es: 'https://t.me/franchru/20279',
  };
  const localPhotoIds = new Set([2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29]);
  let data = null, activeId = null, trigger = null;

  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };

  function plural(n, one, few, many) {
    const mod10 = n % 10, mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} ${one}`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} ${few}`;
    return `${n} ${many}`;
  }

  function photo(n, cls) {
    const box = el('div', null, cls);
    const initials = n.name.split(/\s+/).slice(0, 2).map(x => x[0] || '').join('');
    box.append(el('span', initials, 'nominee-initials'));
    const hasLocal = localPhotoIds.has(n.id);
    const remote = n.photo && n.photo.startsWith('https://api.frgu.ru/award/photos/') ? n.photo : null;
    if (hasLocal || remote) {
      const image = el('img');
      image.src = hasLocal ? 'award-photos/nominee-' + n.id + '.jpg?v=20261206' : remote;
      image.alt = n.name;
      image.loading = 'eager';
      image.decoding = 'async';
      let triedRemote = !hasLocal;
      image.addEventListener('error', () => {
        if (!triedRemote && remote) { triedRemote = true; image.src = remote; return; }
        image.remove();
        box.dataset.photoRetry = String(n.id);
      });
      box.append(image);
    }
    return box;
  }

  function linkBtn(label, url, cls = 'btn btn-red') {
    const a = el('a', label, cls);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  }

  function sortedByCategory(cat) {
    return data.nominees
      .filter(n => n.category === cat)
      .slice()
      .sort((a, b) => ((b.votes || 0) - (a.votes || 0)) || ((b.respects || 0) - (a.respects || 0)) || (a.id - b.id));
  }

  function details(n) {
    content.replaceChildren();
    const rows = sortedByCategory(n.category);
    const rank = rows.findIndex(x => x.id === n.id) + 1;
    const quota = (data.winners_quota && data.winners_quota[n.category]) || DEFAULT_QUOTA[n.category] || 1;
    const pollUrl = (data.poll_urls && data.poll_urls[n.category]) || DEFAULT_POLLS[n.category];
    const votes = Number(n.votes || 0);

    const head = el('div', null, 'nominee-dialog-head');
    head.append(photo(n, 'nominee-dialog-photo'));
    const meta = el('div');
    meta.append(el('p', data.categories[n.category], 'nominee-category'), el('h3', n.name));
    meta.lastChild.id = 'nomineeDialogTitle';
    meta.append(el('p', n.company, 'nominee-company'), el('p', n.position));
    const statLine = rank > 0
      ? `#${rank} в рейтинге · ${plural(votes, 'голос', 'голоса', 'голосов')}` + (rank <= quota ? ' · в зоне награды 🏆' : '')
      : plural(votes, 'голос', 'голоса', 'голосов');
    meta.append(el('p', statLine, 'nominee-respects'));
    head.append(meta);
    content.append(head);

    content.append(el('h4', 'За что предлагают вручить премию'), el('p', n.reason, 'nominee-reason'));
    content.append(el('h4', 'Кто выдвинул'), el('p', n.nominator.name + (n.self_nomination ? ' · самовыдвижение' : '')));
    content.append(el('h4', 'Кто поддержал выдвижение · ' + n.respects));
    if (n.supporters.length) {
      const list = el('ul', null, 'nominee-supporters');
      n.supporters.forEach(p => list.append(el('li', p.name)));
      content.append(list);
    } else {
      content.append(el('p', 'Поддержка собиралась на этапе выдвижения.'));
    }
    if (pollUrl) {
      content.append(linkBtn('Проголосовать в Telegram ↗', pollUrl));
    }
    content.append(el('p', 'Открытое голосование в @franchru идёт до 10 декабря 23:59 МСК. Рейтинг на странице обновляется каждую минуту.', 'nominee-note'));
  }

  function open(n, button) {
    activeId = n.id;
    trigger = button;
    details(n);
    dialog.showModal();
  }

  document.getElementById('closeNominee').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    }
  });
  dialog.addEventListener('close', () => {
    activeId = null;
    if (trigger && trigger.isConnected) trigger.focus();
  });

  function render(next) {
    if (!next || !Array.isArray(next.nominees) || !next.categories) throw new Error('Invalid nominees');
    next.nominees.forEach(n => {
      if (!Number.isInteger(n.id) || !categories.includes(n.category) || n.support_url !== 'https://t.me/rusfranch_bot?start=award_n_' + n.id || !Array.isArray(n.supporters) || n.respects !== n.supporters.length) {
        throw new Error('Invalid nominee');
      }
    });
    const unchanged = data && JSON.stringify(data.nominees) === JSON.stringify(next.nominees);
    data = next;

    if (!unchanged) {
      root.replaceChildren();
      categories.forEach(cat => {
        const quota = (data.winners_quota && data.winners_quota[cat]) || DEFAULT_QUOTA[cat] || 1;
        const pollUrl = (data.poll_urls && data.poll_urls[cat]) || DEFAULT_POLLS[cat];
        const rows = sortedByCategory(cat);
        const maxVotes = Math.max(1, ...rows.map(r => Number(r.votes || 0)));

        const group = el('section', null, 'nominee-cohort');
        const headRow = el('div', null, 'cohort-head');
        const headLeft = el('div', null, 'cohort-title-wrap');
        const catVoters = data.category_voters && data.category_voters[cat] ? Number(data.category_voters[cat]) : 0;
        const quotaLabel = `Топ-${quota} ${quota === 1 ? 'получает' : 'получают'} награду` + (catVoters ? ` · ${catVoters} проголосовало` : '');
        headLeft.append(
          el('h3', data.categories[cat]),
          el('span', quotaLabel, 'cohort-quota')
        );
        headRow.append(headLeft);
        if (pollUrl) {
          headRow.append(linkBtn('Голосовать в Telegram ↗', pollUrl, 'cohort-vote-btn'));
        }
        group.append(headRow);

        const grid = el('div', null, 'nominee-grid');
        rows.forEach((n, idx) => {
          const rank = idx + 1;
          const votes = Number(n.votes || 0);
          const isLeaderZone = votes > 0 && rank <= quota;
          const pct = votes > 0 ? Math.max(8, Math.round((votes / maxVotes) * 100)) : 0;

          const card = el('article', null, 'nominee-card' + (isLeaderZone ? ' is-leader' : ''));
          const badgeText = isLeaderZone
            ? (rank === 1 ? '#1 · Лидер 🏆' : `#${rank} · В топе`)
            : `#${rank}`;
          card.append(el('div', badgeText, 'nominee-rank' + (isLeaderZone ? ' leader' : '')));
          card.append(photo(n, 'nominee-photo'));

          const text = el('div', null, 'nominee-card-text');
          text.append(el('h4', n.name), el('p', n.company, 'nominee-org'));

          const voteWrap = el('div', null, 'nominee-vote-box');
          voteWrap.append(el('div', plural(votes, 'голос', 'голоса', 'голосов'), 'nominee-votes-count'));
          const bar = el('div', null, 'nominee-vote-bar');
          const fill = el('div', null, 'nominee-vote-fill');
          fill.style.width = pct + '%';
          bar.append(fill);
          voteWrap.append(bar);
          text.append(voteWrap);

          const button = el('button', 'Подробнее', 'nom-btn');
          button.type = 'button';
          button.setAttribute('aria-label', 'Подробнее: ' + n.name);
          button.addEventListener('click', () => open(n, button));
          text.append(button);

          card.append(text);
          grid.append(card);
        });

        if (rows.length) group.append(grid);
        else group.append(el('p', 'Здесь пока нет номинантов.', 'nominee-empty'));
        root.append(group);
      });

      if (data.total_votes) {
        const banner = el('div', null, 'vote-cta-banner');
        const left = el('div', null, 'vote-cta-copy');
        const numFormatted = new Intl.NumberFormat('ru-RU').format(data.total_votes);
        const statRow = el('div', null, 'vote-cta-stat');
        statRow.append(
          el('span', 'Проголосовало ', 'vote-cta-prefix'),
          el('strong', numFormatted, 'vote-cta-num'),
          el('span', ' человек', 'vote-cta-suffix')
        );
        left.append(
          statRow,
          el('p', 'Голосование скоро завершится — не жди, голосуй!', 'vote-cta-sub')
        );
        banner.append(left, linkBtn('Проголосовать ↗', 'https://t.me/franchru/20274', 'btn btn-red vote-cta-btn'));
        root.append(banner);
      }

      if (dialog.open) {
        const n = data.nominees.find(n => n.id === activeId);
        if (n) details(n);
        else dialog.close();
      }
    }

    [root, content].forEach(container => container.querySelectorAll('[data-photo-retry]').forEach(box => {
      const n = data.nominees.find(item => item.id === Number(box.dataset.photoRetry));
      if (n) box.replaceWith(photo(n, box.className));
    }));

    const date = new Date(data.updated_at);
    const ts = date.toLocaleString('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const summary = data.total_votes
      ? `● Live-рейтинг из опросов @franchru · ${plural(data.total_votes, 'голос', 'голоса', 'голосов')} · обновлено ${ts} МСК`
      : `Данные обновлены ${ts} МСК`;
    stamp.textContent = summary;
  }

  async function load(url) {
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error('Unavailable');
    render(await r.json());
  }

  (async () => {
    try { await load('award-nominees.json?v=20261206'); } catch (_) {}
    try { await load('https://api.frgu.ru/award/nominees.json'); } catch (_) {
      if (!data) stamp.textContent = 'Список временно недоступен. Все номинанты и голосование — в @franchru.';
    }
  })();

  setInterval(() => {
    if (!document.hidden) load('https://api.frgu.ru/award/nominees.json').catch(() => {});
  }, 60000);
})();
