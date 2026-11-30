(() => {
  if (!/\.(md|markdown)$/.test(location.pathname) ||
      !['text/plain', 'text/markdown', 'text/x-markdown'].includes(document.contentType)) return;

  // Read Chrome's plain-text document, not a second (possibly different) response.
  const source = document.querySelector('body > pre');
  if (!source) return;
  marked.use({ renderer: {
    code(token) {
      const language = token.lang?.trim().split(/\s+/, 1)[0];
      if (!language || !hljs.getLanguage(language)) return false;
      const { value } = hljs.highlight(token.text, { language });
      return `<pre><code>${value.replace(/\n$/, '')}\n</code></pre>\n`;
    }
  } });
  const main = document.createElement('main');
  main.append(DOMPurify.sanitize(marked.parse(source.textContent), {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: 'a b blockquote br code del details em h1 h2 h3 h4 h5 h6 hr i img input kbd li ol p pre s span strong sub summary sup table tbody td th thead tr ul'.split(' '),
    ALLOWED_ATTR: 'href src alt title align start checked'.split(' '),
    ADD_ATTR: (attr, tag) => attr === 'class' && tag === 'span',
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false
  }));
  for (const box of main.querySelectorAll('input')) {
    box.type = 'checkbox';
    box.disabled = true;
  }
  const ids = new Set();
  for (const heading of main.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
    const base = heading.textContent.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
    let id = base;
    for (let i = 1; ids.has(id); i++) id = `${base}-${i}`;
    ids.add(id);
    heading.id = id;
  }

  const header = document.createElement('header');
  const name = document.createElement('span');
  const filename = location.pathname.split('/').pop();
  try { name.textContent = decodeURIComponent(filename); } catch { name.textContent = filename; }
  header.append(name);
  document.title = name.textContent;
  document.body.dataset.mdReader = '';
  document.body.replaceChildren(header, main);
  applyReaderTheme(header);
  if (location.hash) {
    let target = location.hash.slice(1);
    try { target = decodeURIComponent(target); } catch { /* A literal percent is valid text. */ }
    document.getElementById(target)?.scrollIntoView();
  }
})();
