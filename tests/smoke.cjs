// Run: node tests/smoke.cjs (NODE_PATH may point to existing playwright-core modules;
// CHROMIUM_PATH may point to an existing Chromium or Chrome for Testing executable.)
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');

const root = path.resolve(__dirname, '..');
const sample = `const html = "<b>A &amp; B</b>";
  console.log(html);`;
const fixtures = new Map([
  ['/docs/read.md', ['text/plain', `# Smoke reader

**Rendered** [Next](next.markdown?view=raw)

${['js', '', 'not-a-language'].map(lang => `~~~${lang}\n${sample}\n~~~`).join('\n\n')}

<script type="text/plain">inert fixture</script>

<a href="javascript:void(0)" onclick="void(0)">Blocked link</a>`]],
  ['/docs/next.markdown?view=raw', ['text/markdown', '# Next document']],
  ['/html.md', ['text/html', '<!doctype html><body><pre># Leave intact</pre></body>']],
]);

async function run() {
  const tmp = path.join(root, 'tmp');
  await fs.mkdir(tmp, { recursive: true });
  const work = await fs.mkdtemp(path.join(tmp, 'smoke-'));
  const server = http.createServer((req, res) => {
    const fixture = fixtures.get(req.url);
    res.writeHead(fixture ? 200 : 404, { 'Content-Type': `${fixture?.[0] || 'text/plain'}; charset=utf-8` });
    res.end(fixture?.[1]);
  });
  let context;
  try {
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const extension = path.join(root, 'extension');
    context = await chromium.launchPersistentContext(path.join(work, 'profile'), {
      channel: 'chromium', executablePath: process.env.CHROMIUM_PATH, headless: true,
      artifactsDir: work, colorScheme: 'light',
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    });
    context.setDefaultTimeout(8000);
    const page = context.pages()[0];
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${origin}/docs/read.md`);
    const main = page.locator('body[data-md-reader] main');
    assert.equal(await main.locator('h1').innerText(), 'Smoke reader');
    assert.equal(await main.locator('strong').innerText(), 'Rendered');
    assert.equal(await main.locator('script, [onclick]').count(), 0);
    assert.equal(await main.getByText('Blocked link', { exact: true }).getAttribute('href'), null);

    const fences = main.locator('pre > code');
    assert.deepEqual(await fences.allTextContents(), Array(3).fill(`${sample}\n`));
    assert.equal(await fences.locator('b').count(), 0, 'code markup must stay inert');
    for (const i of [1, 2]) assert.equal(await fences.nth(i).locator('*').count(), 0, 'plain fence');

    const js = fences.first();
    assert.equal(await js.locator('.hljs-keyword').count(), 1, 'expected highlighted JS keyword');
    assert.equal(await js.locator('.hljs-keyword').textContent(), 'const');
    assert.equal(await js.locator('.hljs-string').textContent(), '"<b>A &amp; B</b>"');
    async function tokenColors() {
      const colors = await Promise.all([js, js.locator('.hljs-keyword'), js.locator('.hljs-string')]
        .map(locator => locator.evaluate(el => getComputedStyle(el).color)));
      assert.equal(new Set(colors).size, 3, 'plain text, keyword and string need distinct colors');
      return colors.slice(1);
    }
    const lightColors = await tokenColors();
    const toggle = page.locator('header summary');
    await toggle.click();
    const panel = page.locator('header details');
    const radio = (group, name) => panel.getByRole('group', { name: group, exact: true })
      .and(panel.locator('fieldset')).getByRole('radio', { name, exact: true });
    const choices = [
      ['Theme', 'Dark', 'System'], ['Typeface', 'Serif', 'Sans serif'],
      ['Font size', '20 px', '16 px'], ['Page width', 'Narrow', 'Standard'],
    ];
    for (const [group, name] of choices) await radio(group, name).check();
    assert.equal(await panel.locator('select, [role="combobox"]').count(), 0);
    async function assertAppearance(changed) {
      for (const [group, choice, fallback] of choices) {
        assert.ok(await radio(group, changed ? choice : fallback).isChecked(), group);
      }
      const style = await main.evaluate(el => {
        const { colorScheme, fontFamily, fontSize, width } = getComputedStyle(el);
        return [colorScheme, fontFamily.split(',').pop().trim(), fontSize, width];
      });
      assert.deepEqual(style, changed ? ['dark', 'serif', '20px', '680px'] : ['light', 'sans-serif', '16px', '860px']);
    }
    await assertAppearance(true);
    assert.notDeepEqual(await tokenColors(), lightColors, 'dark theme must switch syntax colors');
    await toggle.click();
    await main.getByRole('link', { name: 'Next' }).click();
    assert.equal(await main.locator('h1').innerText(), 'Next document');
    assert.equal(page.url(), `${origin}/docs/next.markdown?view=raw`);
    await toggle.click();
    await assertAppearance(true);
    await panel.getByRole('button', { name: 'Reset appearance', exact: true }).click();
    await assertAppearance(false);
    await page.reload();
    await toggle.click();
    await assertAppearance(false);

    await page.goto(`${origin}/html.md`);
    assert.equal(await page.locator('body > pre').innerText(), '# Leave intact');
    assert.equal(await page.locator('body[data-md-reader], main, header').count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS: Markdown rendering, syntax colors, code preservation, plain fences, sanitization, relative query link, appearance controls, persistence and reset, HTML skip');
  } finally {
    try { await context?.close(); } finally {
      server.close();
      await fs.rm(work, { recursive: true, force: true });
    }
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
