'use strict';
// Rejoue dans un vrai navigateur les cas de perte de données. Lancer : npm install && npx playwright install chromium && npm test
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const RACINE = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
let serveur, nav, U;

before(async () => {
  serveur = http.createServer((q, r) => {
    const nom = new URL(q.url, 'http://x').pathname.slice(1) || 'index.html';
    if (!['index.html', 'sw.js', 'manifest.json', 'icone.png'].includes(nom)) { r.writeHead(404).end('introuvable'); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(nom)] }).end(fs.readFileSync(path.join(RACINE, nom)));
  });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  U = `http://127.0.0.1:${serveur.address().port}/`;
  nav = await chromium.launch();
});
after(async () => { await nav.close(); serveur.close(); });

const ouvre = async (c) => { const p = await c.newPage(); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(e.message)); await p.goto(U); await p.waitForFunction(() => pret); return p; };
const cas = (nom, f, opt) => test(nom, { timeout: 30000 }, async () => {
  const c = await nav.newContext({ serviceWorkers: 'block', ...opt });
  try { const p = await ouvre(c); await f(p, c); assert.deepEqual(p.erreurs, []); } finally { await c.close(); }
});
const noms = (p) => p.evaluate(() => db.nodes.map((n) => n.name));
const enBase = (p) => p.evaluate(async () => { await file; return (await tx('etat', 'readonly', (s) => s.get('db'))).nodes.map((n) => n.name); });
const ajoute = async (p, nom) => { await p.fill('#enfant', nom); await p.press('#enfant', 'Enter'); };
const attendNom = (p, nom) => p.waitForFunction((x) => db.nodes.some((n) => n.name === x), nom);
const toast = (p, t) => p.waitForFunction((x) => !$('#toast').hidden && $('#toast').textContent.includes(x), t);
const restaure = async (p, d) => { await p.setInputFiles('#fichier', { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'racines', ...d })) }); await p.click('#oui'); };
const telecharge = async (p) => { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#ok')]); return fs.readFileSync(await d.path()); };
const partage = (p, erreur) => p.evaluate((nom) => { Object.defineProperty(navigator, 'canShare', { value: () => true }); Object.defineProperty(navigator, 'share', { value: () => (nom ? Promise.reject(new DOMException('x', nom)) : Promise.resolve()) }); }, erreur);
const TEL = { isMobile: true, hasTouch: true, viewport: { width: 390, height: 800 } };

describe('Racines', { concurrency: 4 }, () => {
  // 1. Sauvegarde sur téléphone
  cas('partage refusé : le fichier est téléchargé', async (p) => {
    await ajoute(p, 'A'); await partage(p, 'NotAllowedError'); await p.evaluate(() => sauver());
    assert.deepEqual(JSON.parse(await telecharge(p)).nodes.map((n) => n.name), ['Départ', 'A']); await toast(p, 'Sauvegarde faite');
  }, TEL);
  cas('partage annulé : rien n’est marqué comme sauvegardé', async (p) => {
    await ajoute(p, 'A'); await partage(p, 'AbortError'); await p.evaluate(() => sauver()); await p.click('#ok'); await p.waitForTimeout(100);
    assert.deepEqual(await p.evaluate(() => [db.saved, dlg.open, !!db.dirty]), [0, true, true]);
  }, TEL);
  cas('partage réussi : sauvegarde notée', async (p) => {
    await ajoute(p, 'A'); await partage(p, null); await p.evaluate(() => sauver()); await p.click('#ok'); await toast(p, 'Sauvegarde faite');
    assert.equal(await p.evaluate(() => db.dirty), 0);
  }, TEL);

  // 2. Lecture ratée au démarrage
  const panne = (fois) => { const g = IDBObjectStore.prototype.get; let k = 0; IDBObjectStore.prototype.get = function (...a) { if (k++ < fois) throw new Error('panne'); return g.apply(this, a); }; };
  cas('panne passagère : l’arbre est relu', async (p, c) => {
    await ajoute(p, 'Précieux'); await p.evaluate(() => ecris());
    const q = await c.newPage(); await q.addInitScript(panne, 2); await q.goto(U); await attendNom(q, 'Précieux');
  });
  cas('panne durable : écran d’erreur et rien n’est écrasé', async (p, c) => {
    await ajoute(p, 'Précieux'); await p.evaluate(() => ecris());
    const q = await c.newPage(); await q.addInitScript(panne, 999); await q.goto(U); await q.waitForFunction(() => $('#panne').open);
    assert.equal(await q.evaluate(async () => { cree('r', 'Intrus'); return ecris(); }), false);
    assert.deepEqual(await enBase(p), ['Départ', 'Précieux']);
  });

  // 3. Plusieurs onglets
  cas('deux onglets : chacun voit les ajouts de l’autre', async (p, c) => {
    const q = await ouvre(c); await ajoute(p, 'Un'); await attendNom(q, 'Un'); await ajoute(q, 'Deux'); await attendNom(p, 'Deux');
    assert.deepEqual(await enBase(p), ['Départ', 'Un', 'Deux']); assert.deepEqual(q.erreurs, []);
  });
  cas('deux onglets : modifications simultanées fusionnées', async (p, c) => {
    await p.evaluate(() => { cree('r', 'A', { id: 'a' }); cree('r', 'B', { id: 'b' }); refais(); return ecris(); });
    const q = await ouvre(c); await q.evaluate(() => { canal.onmessage = null; }); await p.evaluate(() => { canal.onmessage = null; });
    await p.evaluate(() => { N.a.note = 'note p'; N.a.tasks.push({ id: 'tp', n: 'p', f: 0 }); cree('r', 'P'); refais(); return ecris(); });
    await q.evaluate(() => { N.a.st = 2; N.a.tasks.push({ id: 'tq', n: 'q', f: 0 }); cree('r', 'Q'); supprime('b'); return ecris(); });
    assert.deepEqual(await q.evaluate(() => [N.a.note, N.a.st, N.a.tasks.map((t) => t.id).sort(), db.nodes.map((n) => n.name).sort()]), ['note p', 2, ['tp', 'tq'], ['A', 'Départ', 'P', 'Q']]);
    await p.evaluate(() => synchro()); assert.deepEqual((await noms(p)).sort(), ['A', 'Départ', 'P', 'Q']); assert.deepEqual(q.erreurs, []);
  });
  cas('deux onglets : fiche ajoutée sous une branche supprimée ailleurs', async (p, c) => {
    await p.evaluate(() => { cree('r', 'A', { id: 'a' }); refais(); return ecris(); });
    const q = await ouvre(c); await q.evaluate(() => { canal.onmessage = null; });
    await p.evaluate(() => { supprime('a'); return ecris(); }); await q.evaluate(() => { cree('a', 'Enfant'); refais(); return ecris(); });
    assert.ok((await enBase(p)).includes('Enfant')); await q.reload(); await attendNom(q, 'Enfant'); assert.deepEqual(q.erreurs, []);
  });
  cas('deux onglets : un brouillon et le curseur sont gardés', async (p, c) => {
    const q = await ouvre(c); await q.click('[data-v=idees]'); await q.fill('#idee', 'en cours'); await ajoute(p, 'Un'); await attendNom(q, 'Un');
    assert.deepEqual(await q.evaluate(() => [$('#idee').value, document.activeElement.id]), ['en cours', 'idee']);
  });
  cas('deux onglets : changement reçu pendant qu’une fenêtre est ouverte', async (p, c) => {
    await p.evaluate(() => { cree('r', 'A', { id: 'a' }); cree('r', 'B', { id: 'b' }); refais(); return ecris(); });
    const q = await ouvre(c); await q.evaluate(() => { ouvreFiche('a'); actions.relier(); });
    await ajoute(p, 'Autre'); await p.evaluate(() => ecris()); await q.waitForTimeout(200); await q.click('#pl button'); await attendNom(q, 'Autre');
    await q.evaluate(() => ecris()); await p.waitForFunction(() => N.a.links.includes('b')); assert.deepEqual(q.erreurs, []);
  });
  cas('deux onglets : tout effacer se propage', async (p, c) => {
    await ajoute(p, 'A'); await p.evaluate(() => ecris()); const q = await ouvre(c);
    await p.evaluate(() => actions.zero()); await p.click('#oui'); await q.waitForFunction(() => db.nodes.length === 1); assert.deepEqual(await enBase(q), ['Départ']);
  });

  // 4. Annuler
  cas('annuler une suppression garde les ajouts faits depuis', async (p) => {
    await p.evaluate(() => { cree('r', 'A', { id: 'a' }); cree('a', 'A1', { id: 'a1' }); cree('r', 'B', { id: 'b', links: ['a1'] }); refais(); rendu(); supprime('a'); });
    assert.deepEqual(await noms(p), ['Départ', 'B']); await ajoute(p, 'Ajout'); await p.click('#toast button');
    assert.deepEqual(await noms(p), ['Départ', 'A', 'A1', 'B', 'Ajout']); assert.deepEqual(await p.evaluate(() => N.b.links), ['a1']);
  });
  cas('annuler quand le parent a disparu entre-temps', async (p) => {
    await p.evaluate(() => { cree('r', 'A', { id: 'a' }); cree('a', 'A1', { id: 'a1' }); refais(); supprime('a1'); window.annule = $('#toast button').onclick; supprime('a'); annule(); });
    assert.deepEqual(await p.evaluate(() => [N.a1.p, !!N.a1.c]), ['r', true]);
  });

  // 5. Messages honnêtes
  cas('photo illisible : la sauvegarde le dit', async (p) => {
    await p.evaluate(() => { cree('r', 'A', { photos: ['manque'] }); refais(); return sauver(); });
    assert.match(await p.textContent('#dlg'), /photo est illisible/); await telecharge(p); await toast(p, 'sans une photo illisible'); assert.ok(await p.evaluate(() => db.dirty));
  });
  for (const [nom, agit, message] of [['restauration', (p) => restaure(p, { nodes: [{ id: 'r' }, { id: 'x', p: 'r', name: 'X' }] }), 'Rien n’a été remplacé'], ['effacement', async (p) => { await p.evaluate(() => actions.zero()); await p.click('#oui'); }, 'Rien n’a été effacé']])
    cas(`${nom} : écriture ratée, l’arbre actuel reste`, async (p) => {
      await ajoute(p, 'A'); await p.evaluate(async () => { await ecris(); IDBObjectStore.prototype.put = () => { throw new Error('plein'); }; });
      await agit(p); await toast(p, message); assert.deepEqual(await noms(p), ['Départ', 'A']); assert.deepEqual(await enBase(p), ['Départ', 'A']);
    });
  cas('sauvegarde puis restauration : aller-retour complet', async (p) => {
    const img = 'data:image/png;base64,iVBORw0KGgo=';
    await p.evaluate(async (d) => { await tx('photos', 'readwrite', (s) => s.put(d, 'ph')); cree('r', 'A', { id: 'a', note: '[[B]]', st: 2, photos: ['ph'], tasks: [{ id: 't', n: 'x', f: 1 }] }); cree('a', 'B', { id: 'b', links: ['a'] }); db.ideas.push({ id: 'i', n: 'idée' }); refais(); await ecris(); await sauver(); }, img);
    const f = JSON.parse(await telecharge(p)); await p.evaluate(() => actions.zero()); await p.click('#oui'); await toast(p, 'Tout est effacé');
    await restaure(p, f); await toast(p, 'Arbre restauré'); await p.reload(); await attendNom(p, 'B');
    assert.deepEqual(await p.evaluate(() => db.nodes), f.nodes); assert.deepEqual(await p.evaluate(() => db.ideas), f.ideas); assert.equal(await p.evaluate(() => litPhoto('ph')), img);
  });

  // 7. Données abîmées
  cas('base abîmée : l’appli démarre, répare et garde l’original', async (p) => {
    await p.evaluate(async () => { cree('r', 'A', { id: 'a' }); db.nodes.push({ id: 'z', p: 'absent', name: 'Perdue' }, null, { id: 'c1', p: 'c2', name: 'C1' }, { id: 'c2', p: 'c1', name: 'C2' }); await tx('etat', 'readwrite', (s) => s.put(db, 'db')); });
    await p.reload(); await toast(p, 'réparées'); assert.deepEqual((await noms(p)).sort(), ['A', 'C1', 'C2', 'Départ', 'Perdue']);
    await p.click('[data-v=reglages]'); await p.click('[data-a=brut]'); assert.equal(JSON.parse(await telecharge(p)).nodes.length, 6);
    await p.reload(); await attendNom(p, 'Perdue'); assert.equal(await p.evaluate(() => $('#toast').hidden), true);
  });
  cas('sauvegarde trafiquée : pas de plantage ni d’injection', async (p) => {
    const x = '"><img src=x onerror="window.PWN=1">';
    await restaure(p, { nodes: [{ id: 'r', name: x }, { id: 'a', p: 'constructor', name: x, note: `${x} [[${x}]]`, links: ['toString', x], tasks: [{ id: x, n: x }, { id: 't', n: x }], st: 'length', c: x }, JSON.parse('{"id":"__proto__","p":"a","name":"P"}')], ideas: [{ id: 'i', n: x }], photos: { x } });
    await toast(p, 'Arbre restauré'); await p.evaluate(() => { ouvreFiche('a'); ['fiches', 'idees', 'taches', 'reglages', 'arbre'].forEach(va); });
    assert.deepEqual(await p.evaluate(() => [window.PWN || 0, N.a.p, N.a.st, N.a.links]), [0, 'r', 0, []]);
  });

  // Une fiche rangée à plusieurs endroits
  const arbre4 = (p) => p.evaluate(() => { cree('r', '1', { id: 'n1' }); cree('r', '2', { id: 'n2' }); cree('n1', '4', { id: 'n4' }); cree('n4', '5', { id: 'n5' }); refais(); ouvreFiche('n4'); });
  const ranges = (p, id) => p.evaluate((i) => (N[i] ? parents(N[i]) : null), id);
  const partage4 = async (p) => { await arbre4(p); await p.click('[data-a=aussi]'); await p.click('#pl [data-c=n2]'); assert.deepEqual(await ranges(p, 'n4'), ['n1', 'n2']); };
  cas('4 rangé sous 1 et 2 : un seul point entre les deux, visible dans les deux listes', async (p) => {
    await partage4(p); await p.click('[data-a=voir]'); await p.waitForTimeout(100);
    assert.equal(await p.evaluate(() => Object.keys(ecran).filter((k) => N[k].name === '4').length), 1);
    assert.ok(await p.evaluate(() => { const d = (a, b) => Math.hypot(...[0, 1, 2].map((i) => V[a].but[i] - V[b].but[i])); return d('n4', 'n1') < d('n1', 'n2') && d('n4', 'n2') < d('n1', 'n2'); }));
    assert.equal(await p.evaluate(() => couleurs('n4').length), 2);
    await p.click('[data-v=fiches]'); const t = await p.locator('.noeud').allInnerTexts(); assert.equal(t.filter((x) => /aussi dans « [12] »/.test(x)).length, 2);
    assert.equal(t.length, 5); await p.locator('.pli[data-id*="/"]').click(); assert.equal(await p.locator('.noeud').count(), 6);
    await p.evaluate(() => ecris()); await p.reload(); await attendNom(p, '4'); assert.deepEqual(await ranges(p, 'n4'), ['n1', 'n2']);
  });
  cas('retirer d’un endroit garde la fiche dans l’autre, et s’annule', async (p) => {
    await partage4(p); await p.click('[data-a=retirer][data-id=n1]'); assert.deepEqual(await ranges(p, 'n4'), ['n2']); assert.equal(await p.locator('[data-a=retirer]').count(), 0);
    await p.click('#toast button'); assert.deepEqual(await ranges(p, 'n4'), ['n1', 'n2']);
  });
  cas('supprimer 1 garde 4 dans 2 ; annuler remet tout', async (p) => {
    await partage4(p); await p.evaluate(() => { ouvreFiche('n1'); actions.supprimer(); }); assert.match(await p.textContent('#dlg'), /seront gardées/); await p.click('#oui');
    assert.deepEqual([await ranges(p, 'n4'), await ranges(p, 'n5'), await ranges(p, 'n1')], [['n2'], ['n4'], null]);
    await p.click('#toast button'); assert.deepEqual([await ranges(p, 'n4'), await ranges(p, 'n1')], [['n1', 'n2'], ['r']]);
  });
  cas('supprimer partout enlève la fiche et son contenu', async (p) => {
    await partage4(p); await p.click('[data-a=supprimer]'); assert.match(await p.textContent('#dlg'), /« 1 » et « 2 »/); await p.click('#oui'); assert.deepEqual(await noms(p), ['Départ', '1', '2']);
    await p.click('#toast button'); assert.deepEqual(await ranges(p, 'n4'), ['n1', 'n2']);
  });
  cas('impossible de ranger une fiche dans ce qu’elle contient', async (p) => {
    await partage4(p); await p.evaluate(() => { ouvreFiche('n2'); actions.aussi(); }); assert.deepEqual(await p.locator('#pl [data-c]').evaluateAll((l) => l.map((b) => b.dataset.c)), ['n1']);
    await p.click('#dlg [data-ferme]'); await p.evaluate(() => actions.deplacer()); assert.deepEqual(await p.locator('#pl [data-c]').evaluateAll((l) => l.map((b) => b.dataset.c)), ['n1']);
  });
  cas('sauvegarde : boucles et rangements invalides nettoyés, les bons gardés', async (p) => {
    await restaure(p, { nodes: [{ id: 'r' }, { id: 'a', p: 'r', name: 'A', q: ['b'] }, { id: 'b', p: 'r', name: 'B', q: ['a', 'x', 'b', 'r', 5] }, { id: 'c', p: 'a', name: 'C', q: ['b', 'b', 'a'] }] });
    await toast(p, 'Arbre restauré'); assert.deepEqual([await ranges(p, 'a'), await ranges(p, 'b'), await ranges(p, 'c')], [['r', 'b'], ['r'], ['a', 'b']]);
  });
  cas('deux onglets : rangements croisés en même temps, sans boucle', async (p, c) => {
    await p.evaluate(() => { cree('r', 'A', { id: 'a' }); cree('r', 'B', { id: 'b' }); refais(); return ecris(); });
    const q = await ouvre(c); await q.evaluate(() => { canal.onmessage = null; });
    await p.evaluate(() => { N.a.q = ['b']; refais(); change(); return ecris(); }); await q.evaluate(() => { N.b.q = ['a']; refais(); change(); return ecris(); });
    assert.equal(await q.evaluate(() => sain(db) && parents(N.a).length + parents(N.b).length), 3); assert.deepEqual(q.erreurs, []);
  });

  // 8. Noms en double, 9. vitesse
  cas('un nom déjà pris reçoit un numéro et les liens gardent leur cible', async (p) => {
    await p.evaluate(() => { cree('r', 'Guitare', { id: 'g' }); cree('r', 'Cours', { id: 'c' }); cree('r', 'Note', { id: 'n', note: '[[Cours]]' }); refais(); ouvreFiche('c'); });
    await p.fill('#titre', 'guitare'); await p.press('#titre', 'Enter'); await toast(p, 'existe déjà');
    assert.deepEqual(await p.evaluate(() => [N.c.name, N.n.note, liensDe('n')]), ['guitare 2', '[[guitare 2]]', ['c']]);
    await p.click('[data-v=arbre]'); await p.evaluate(() => { ui.sel = 'r'; rendu(); }); await ajoute(p, 'Guitare'); assert.ok((await noms(p)).includes('Guitare 3'));
  });
  cas('3 000 fiches restent rapides', async (p) => {
    const t = await p.evaluate(() => { for (let i = 0; i < 3000; i++) db.nodes.push({ id: 'x' + i, p: i < 8 ? 'r' : 'x' + Math.floor((i - 8) / 5), name: 'Fiche ' + i, note: `[[Fiche ${i * 7 % 3000}]] [[Fiche ${i * 13 % 3000}]]`, c: PAL[i % 8], ...(i > 100 && i % 10 === 0 ? { q: ['x' + (i % 90)] } : {}) }); verifie(); const m = (f) => { const a = performance.now(); f(); return Math.round(performance.now() - a); }; return { refais: m(refais), ouvrir: m(() => ouvreFiche('x5')), renommer: m(() => renomme(N.x5, 'Neuf')), image: m(dessine) }; });
    console.log(JSON.stringify(t)); assert.ok(Math.max(...Object.values(t)) < 1000, JSON.stringify(t));
  });

  // Enregistrement en quittant la page
  cas('ce qui vient d’être tapé survit à une fermeture immédiate', async (p, c) => {
    await p.evaluate(() => { cree('r', 'A', { id: 'a' }); refais(); ouvreFiche('a'); }); await p.fill('#note', 'dernier mot'); await p.goto('about:blank');
    const q = await ouvre(c); assert.equal(await q.evaluate(() => N.a.note), 'dernier mot');
    await q.evaluate(() => file); assert.equal(await q.evaluate(async () => (await tx('etat', 'readonly', (s) => s.get('db'))).nodes[1].note), 'dernier mot');
    await q.waitForFunction(() => !secours().length);
  });
  cas('une copie de secours ne fait pas revenir ce qui a été effacé', async (p, c) => {
    await ajoute(p, 'A'); await p.goto('about:blank'); const q = await ouvre(c); assert.deepEqual(await noms(q), ['Départ', 'A']);
    await q.evaluate(() => actions.zero()); await q.click('#oui'); await toast(q, 'Tout est effacé'); await q.reload(); await q.waitForFunction(() => pret);
    assert.deepEqual(await noms(q), ['Départ']);
  });

  // 6. Hors ligne
  test('ouvrir l’icône ne casse pas le mode hors ligne', { timeout: 30000 }, async () => {
    const c = await nav.newContext();
    try {
      const p = await c.newPage(); await p.goto(U); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
      for (const f of ['icone.png', 'manifest.json', 'absent']) await p.goto(U + f);
      await c.setOffline(true);
      for (const f of ['', 'index.html', '?source=accueil', 'absent']) { await p.goto(U + f); assert.equal(await p.evaluate(() => !!document.querySelector('#nav')), true, f); }
      await p.goto(U + 'icone.png'); assert.equal(await p.evaluate(() => document.contentType), 'image/png');
    } finally { await c.close(); }
  });
});
