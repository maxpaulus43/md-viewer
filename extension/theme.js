async function applyReaderTheme(header) {
  const body = header.closest('body[data-md-reader]');
  if (!body || header.querySelector('.md-appearance')) return;

  const key = 'mdReaderAppearance';
  const defaults = { mode: 'system', font: 'sans', size: '16', width: '860', text: '', background: '' };
  const settings = { ...defaults };
  const menu = document.createElement('details');
  menu.className = 'md-appearance';
  const toggle = document.createElement('summary');
  toggle.textContent = 'Appearance';
  const panel = document.createElement('div');
  menu.append(toggle, panel);
  header.append(menu);

  let saved = {};
  try {
    saved = (await chrome.storage.local.get(key))[key] || {};
  } catch (error) {
    console.warn('Could not load reader settings.', error);
  }
  function add(name, labelText, options) {
    if (options) {
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = labelText;
      group.append(legend);
      for (const [value, title] of options) {
        const label = document.createElement('label');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = name;
        radio.value = value;
        label.append(radio, title);
        group.append(label);
        if (value === saved[name]) settings[name] = value;
      }
      panel.append(group);
    } else {
      const label = document.createElement('label');
      const color = document.createElement('input');
      color.type = 'color';
      color.name = name;
      label.append(labelText, color);
      panel.append(label);
      if (/^#[\da-f]{6}$/i.test(saved[name])) settings[name] = saved[name];
    }
  }
  panel.addEventListener('input', ({ target }) => {
    settings[target.name] = target.value;
    render();
  });
  panel.addEventListener('change', save);
  add('mode', 'Theme', [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]);
  add('font', 'Typeface', [['sans', 'Sans serif'], ['serif', 'Serif'], ['mono', 'Monospace']]);
  add('size', 'Font size', ['14', '16', '18', '20', '24'].map(n => [n, `${n} px`]));
  add('width', 'Page width', [['680', 'Narrow'], ['860', 'Standard'], ['1120', 'Wide']]);
  add('text', 'Text color');
  add('background', 'Background');
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Reset appearance';
  panel.append(reset);
  reset.addEventListener('click', () => {
    Object.assign(settings, defaults);
    render();
    save();
  });
  const system = matchMedia('(prefers-color-scheme: dark)');
  function render() {
    const dark = settings.mode === 'dark' || (settings.mode === 'system' && system.matches);
    body.dataset.mdScheme = dark ? 'dark' : 'light';
    body.dataset.mdFont = settings.font;
    body.style.setProperty('--md-size', `${settings.size}px`);
    body.style.setProperty('--md-width', `${settings.width}px`);
    const text = settings.text || (dark ? '#e6edf3' : '#1f2328');
    const background = settings.background || (dark ? '#0d1117' : '#ffffff');
    body.style.setProperty('--md-text', text);
    body.style.setProperty('--md-paper', background);
    for (const radio of panel.querySelectorAll('input[type=radio]')) radio.checked = radio.value === settings[radio.name];
    panel.querySelector('[name=text]').value = text;
    panel.querySelector('[name=background]').value = background;
  }
  async function save() {
    try {
      await chrome.storage.local.set({ [key]: { ...settings } });
    } catch (error) {
      console.warn('Could not save reader settings.', error);
    }
  }
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      menu.open = false;
      toggle.focus();
    }
  });
  system.addEventListener('change', render);
  render();
}
