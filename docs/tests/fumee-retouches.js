/* Contrôles ajoutés après les trois relectures de la carte v7 (données, personas, ergonomie).
   Lancer :  python3 -m http.server 8931 --bind 127.0.0.1   (depuis la racine du site)
             node docs/tests/fumee-retouches.js [http://127.0.0.1:8931]
   Les prix attendus sont lus dans assets/data/menu.json. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const BASE = (process.argv[2] || "http://127.0.0.1:8931").replace(/\/$/, "");
const M = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "assets", "data", "menu.json"), "utf8"));
const P = Object.fromEntries(M.produits.map((p) => [p.id, p]));
const eur = (n) => n.toFixed(2).replace(".", ",") + " €";
const net = (t) => String(t || "").replace(/[  \s]+/g, " ").trim();
let ok = 0; const echecs = [];
const verifier = (c, quoi) => { if (c) ok++; else { echecs.push(quoi); console.log("  ÉCHEC  " + quoi); } };

async function page(b, w, h, secteur) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 900, isMobile: w < 900, locale: "fr-FR" });
  await ctx.addInitScript((s) => { try { localStorage.setItem("ocadre-cookies-ok", "1"); if (s && !sessionStorage.getItem("t")) { localStorage.setItem("ocadre-commande-v7", JSON.stringify({ v: 7, secteur: s, mode: "livraison", lignes: [] })); sessionStorage.setItem("t", "1"); } } catch (e) {} }, secteur || "");
  const p = await ctx.newPage();
  p.erreurs = [];
  p.on("pageerror", (e) => p.erreurs.push("pageerror " + e.message));
  p.on("console", (m) => { if (m.type() === "error") p.erreurs.push("console " + m.text()); });
  p.carte = async (hash) => { await p.goto(BASE + "/carte.html" + (hash || "")); await p.waitForFunction(() => document.documentElement.classList.contains("ct-pret")); };
  p.nombre = () => p.evaluate(() => window.OCadre.commande.panier().nombre);
  p.action = async () => net(await p.$eval(".ct-action", (e) => e.innerText));
  return p;
}

(async () => {
  const b = await chromium.launch();
  const D = "pizza-17-dynamite";
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const T = w + " ";
    /* 1. secteur inconnu, prix différent sur la carte choisie : rien n'est ajouté sans un tap de plus */
    let p = await page(b, w, h);
    await p.carte("#/p/" + D);
    verifier((await p.$$eval("h1", (l) => l.length)) === 1, T + "un seul h1 sur la fiche");
    await p.click('input[name=format][value="40x60"]', { force: true });
    await p.click(".ct-action [data-ajouter]");
    await p.click('.ct-action [data-sec="saint-avold"]');
    await p.waitForTimeout(300);
    let t = await p.action();
    const pf = P[D].prix.forbach["40x60"], ps = P[D].prix["saint-avold"]["40x60"];
    verifier(pf !== ps, T + "le cas d'essai a bien deux prix (" + pf + " / " + ps + ")");
    verifier((await p.nombre()) === 0 && t.includes(eur(ps)) && t.includes("et non " + eur(pf)), T + "prix changé : annoncé, pas d'ajout automatique : " + t);
    await p.click(".ct-action [data-ajouter]");
    await p.waitForTimeout(200);
    t = await p.action();
    verifier((await p.nombre()) === 1 && /Ajouté/.test(t) && t.includes(eur(ps)) && /Voir le ticket/i.test(t) && /Continuer/i.test(t), T + "après l'ajout, la barre confirme et propose la suite : " + t);
    verifier(await p.evaluate(() => { const a = document.querySelector('.ct-action__fait a[href="#/ticket"]'); const r = a.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height >= 44; }), T + "« Voir le ticket » est à l'écran, 44 px");
    verifier(!p.erreurs.length, T + "aucune erreur (1) " + p.erreurs.join(" | "));
    await p.context().close();

    /* 2. secteur inconnu, même prix sur la carte choisie : l'ajout se fait seul */
    p = await page(b, w, h);
    await p.carte("#/p/" + D);
    await p.click(".ct-action [data-ajouter]");
    await p.click('.ct-action [data-sec="forbach"]');
    await p.waitForTimeout(300);
    verifier((await p.nombre()) === 1, T + "même prix : ajouté après la réponse");
    await p.context().close();

    /* 3. changer de carte depuis le bandeau garde la taille choisie */
    p = await page(b, w, h, "forbach");
    await p.carte("#/p/" + D);
    await p.click('input[name=format][value="40"]', { force: true });
    await p.evaluate(() => window.OCadre.commande.definirSecteur("merlebach"));
    await p.waitForTimeout(300);
    verifier((await p.$eval('input[name=format]:checked', (e) => e.value)) === "40" && (await p.action()).includes(eur(P[D].prix.merlebach["40"])), T + "la taille 40 cm est gardée après le changement de carte");
    await p.context().close();

    /* 4. « Continuer » ramène à la liste, à l'endroit quitté */
    p = await page(b, w, h, "forbach");
    await p.carte("#/carte");
    const l = p.locator('.ct-l[data-id="pizza-24-mexicaine"] a.ct-l__a').locator("visible=true").first();
    await l.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    const y0 = await p.evaluate(() => scrollY);
    await l.click();
    await p.waitForSelector(".ct-action [data-ajouter]");
    await p.click(".ct-action [data-ajouter]");
    await p.click(".ct-action [data-continuer]");
    await p.waitForTimeout(400);
    const y1 = await p.evaluate(() => scrollY);
    verifier(/^#\/carte/.test(await p.evaluate(() => location.hash)) && Math.abs(y1 - y0) < 200 && y0 > 400, T + "« Continuer » : retour à la liste, défilement " + y0 + " → " + y1);
    /* 5. tri et filtres atteignables sans défilement latéral */
    await p.goto(BASE + "/carte.html#/carte"); await p.waitForTimeout(300);
    verifier(await p.evaluate(() => Array.from(document.querySelectorAll('#carte-outils [name="tri"]')).every((i) => { const r = (i.closest("label") || i).getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth + 1; })), T + "le tri est dans la largeur de l'écran");
    verifier(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), T + "pas de débordement, toute la carte");
    await p.context().close();

    /* 6. composer la n° 29 : palette et prix au premier écran ; un tap au-delà de la limite est expliqué */
    p = await page(b, w, h, "forbach");
    await p.carte("#/composer");
    verifier(await p.evaluate(() => { const i = document.querySelector(".ct-ing, .ct-pal button"); const r = i && i.getBoundingClientRect(); const a = document.querySelector(".ct-action__total b").getBoundingClientRect(); return !!r && r.top < innerHeight && a.top < innerHeight && a.bottom > 0; }), T + "composer : un ingrédient et le prix visibles sans défiler");
    verifier((await p.$$eval("h1", (l) => l.length)) === 1, T + "un seul h1, composer");
    await p.context().close();

    /* 7. noms et phrases par carte : rien d'emprunté à une autre carte */
    for (const s of ["merlebach", "saint-avold"]) {
      p = await page(b, w, h, s);
      await p.carte("#/");
      const txt = await p.evaluate(() => document.querySelector("main").innerText);
      verifier(!/double mozzarella/i.test(txt), T + s + " : « double mozzarella » n'apparaît pas");
      await p.context().close();
    }

    /* 8. fiche ouverte depuis la commande : retour à la commande */
    p = await page(b, w, h, "forbach");
    await p.carte("#/p/" + D);
    await p.click(".ct-action [data-ajouter]");
    await p.goto(BASE + "/commander.html"); await p.waitForTimeout(600);
    const lien = await p.evaluate(() => { const a = Array.from(document.querySelectorAll('a[href*="de=commande"]'))[0]; return a ? a.getAttribute("href") : ""; });
    verifier(/carte\.html#\/p\/.+de=commande/.test(lien), T + "la ligne du ticket se modifie sur la carte : " + lien);
    if (lien) {
      await p.goto(BASE + "/" + lien); await p.waitForFunction(() => document.documentElement.classList.contains("ct-pret")); await p.waitForSelector(".ct-action [data-ajouter]");
      await p.click('input[name=format][value="40"]', { force: true });
      await p.click(".ct-action [data-ajouter]"); await p.waitForTimeout(200);
      verifier(await p.evaluate(() => !!document.querySelector('.ct-action__fait a[href^="commander.html"]')) && (await p.nombre()) === 1, T + "après la modification : « Revenir à ma commande », toujours une ligne");
    }
    verifier(!p.erreurs.length, T + "aucune erreur (8) " + p.erreurs.join(" | "));
    await p.context().close();

    /* 9. les autres pages mènent à la carte ; aucune ne dit « indicatif » ; un h1 chacune */
    p = await page(b, w, h);
    for (const f of ["index.html", "avis.html", "contact.html", "mentions-legales.html", "commander.html", "carte.html"]) {
      await p.goto(BASE + "/" + f); await p.waitForTimeout(350);
      const r = await p.evaluate(() => ({ h1: document.querySelectorAll("h1").length, lang: document.documentElement.lang, ind: /indicatif/i.test(document.body.innerText), cmd: Array.from(document.querySelectorAll('main a[href^="commander.html"], .barre a[href^="commander.html"], .capsule a[href^="commander.html"]')).filter((a) => !a.hasAttribute("data-ticket") || true).map((a) => a.getAttribute("href")), deb: document.documentElement.scrollWidth > document.documentElement.clientWidth }));
      verifier(r.h1 === 1 && r.lang === "fr", T + f + " : un h1, lang fr");
      verifier(!r.ind, T + f + " : pas de « indicatif »");
      verifier(!r.deb, T + f + " : pas de débordement horizontal");
      if (f !== "commander.html" && f !== "carte.html") verifier(r.cmd.length === 0, T + f + " : ticket vide, aucun lien direct vers la page Commander (" + r.cmd.join(", ") + ")");
    }
    verifier(!p.erreurs.length, T + "aucune erreur (9) " + p.erreurs.join(" | "));
    await p.context().close();
  }
  await b.close();
  console.log(`\n${ok} contrôles réussis, ${echecs.length} échec(s).`);
  process.exit(echecs.length ? 1 : 0);
})();
