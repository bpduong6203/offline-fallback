// Runs inside the page script after the library access check.
export const clientLibrary = String.raw`
    (function () {
      if (homeLibrary.hidden) return;
      const list = document.getElementById('gameList');
      const open = document.getElementById('openGameSearch');
      const close = document.getElementById('closeGameSearch');
      const query = document.getElementById('gameQuery');
      const status = document.getElementById('gameMatches');
      const collator = new Intl.Collator('vi', { sensitivity: 'accent', numeric: true });
      const fold = value => value.toLowerCase().normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
      const entries = Array.from(list.querySelectorAll('a.tab'), link => {
        const name = link.querySelector('b').textContent;
        const description = link.querySelector('small')?.textContent || '';
        const keywords = link.dataset.keywords || '';
        return { link, name, text: fold(name + ' ' + description + ' ' + keywords) };
      }).sort((a, b) => collator.compare(a.name, b.name));
      list.append(...entries.map(entry => entry.link));

      function filter() {
        const words = fold(query.value).split(' ').filter(Boolean).sort((a, b) => b.length - a.length);
        let count = 0;
        for (const entry of entries) {
          // Match longer terms first and never reuse the same letters for a second term.
          let remaining = entry.text;
          entry.link.hidden = !words.every(word => {
            if (!remaining.includes(word)) return false;
            remaining = remaining.replace(word, ' ');
            return true;
          });
          if (!entry.link.hidden) count++;
        }
        status.hidden = !words.length;
        status.textContent = count ? count + ' trò chơi phù hợp' : 'Không tìm thấy trò chơi. Hãy thử từ khóa khác.';
      }
      function toggle(active) {
        open.hidden = active;
        open.setAttribute('aria-expanded', String(active));
        query.hidden = close.hidden = !active;
        if (active) {
          query.focus();
          query.select();
          query.scrollIntoView({ block: 'nearest' });
        } else {
          query.value = '';
          filter();
          open.focus();
        }
      }
      open.onclick = () => toggle(true);
      close.onclick = () => toggle(false);
      query.oninput = filter;
      query.onkeydown = e => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          entries.find(entry => !entry.link.hidden)?.link.click();
        }
      };
      document.addEventListener('keydown', e => {
        if (homeLibrary.hidden || e.isComposing || e.defaultPrevented || document.querySelector('dialog[open]')) return;
        if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          toggle(true);
        } else if (e.key === 'Escape' && !query.hidden) {
          e.preventDefault();
          toggle(false);
        }
      });
    })();
`;
