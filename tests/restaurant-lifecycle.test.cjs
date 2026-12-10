const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../web');
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'assets/data', name), 'utf8'));

test('public pages expose only Forbach and Betting restaurant choices', () => {
  for (const filename of fs.readdirSync(root).filter(name => name.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(root, filename), 'utf8');
    assert.doesNotMatch(html, /avold/i, filename);
    assert.doesNotMatch(html, /(?:restaurant|secteur)=(?!forbach|merlebach)[a-z-]+/i, filename);
  }
  for (const filename of ['menu.json', 'menu-autres.json']) {
    const menu = read(filename);
    assert.deepEqual(menu.secteurs.map(s => s.id), ['forbach', 'merlebach']);
    assert.equal(menu.secteurs.find(s => s.id === 'merlebach').nom, 'Betting');
  }
});

test('Betting retains its 44 historical products, prices, photos and options', () => {
  const menu = read('menu-autres.json');
  const digest = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
  assert.equal(digest(menu.categories), '3034fabf4a9b0205293adf76d8d45b47d778ba164018c0d10cb32b819dec0473');
  assert.equal(digest(menu.options), '9cf6e1b2f0d096116148110417b7f9a6af8913c6e1881de54c3b37c1266ed2de');
  assert.deepEqual(menu.restaurant_ids, ['merlebach']);
  const forbachIds = read('menu.json').categories.flatMap(c => c.items.map(p => p.id));
  const bettingIds = menu.categories.flatMap(c => c.items.map(p => p.id));
  assert.equal(forbachIds.length, 77);
  assert.equal(bettingIds.length, 44);
  assert.equal(new Set([...forbachIds, ...bettingIds]).size, 121);
  assert.ok(forbachIds.every(id => id.startsWith('forbach--')));
});
