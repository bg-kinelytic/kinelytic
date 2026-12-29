const { test, expect } = require('@playwright/test');
const { pathToFileURL, fileURLToPath } = require('node:url');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { synchronize, pages } = require('../scripts/sync-shared');

const pageUrl = (file) => pathToFileURL(path.resolve(__dirname, '..', file)).href;

test('homepage images load', async ({ page }) => {
  await page.goto(pageUrl('index.html'));

  const images = page.locator('img');
  for (let index = 0; index < await images.count(); index++) {
    await images.nth(index).scrollIntoViewIfNeeded();
    await expect(images.nth(index)).toHaveJSProperty('complete', true);
    expect(await images.nth(index).evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  }

  expect(await page.locator('.hero-media').evaluate(async (element) => {
    const url = getComputedStyle(element).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
    if (!url) return false;
    const image = new Image();
    image.src = url;
    await image.decode();
    return image.naturalWidth > 0;
  })).toBe(true);
});

test('homepage fits on a narrow screen and navigation remains keyboard accessible', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(pageUrl('index.html'));
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('header').getByRole('link', { name: 'Kinelytic Sport - Accueil' })).toBeFocused();
  await expect(page.locator('header').getByRole('link', { name: 'Qui nous sommes' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test('homepage introduction and founder note include their photographs', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto(pageUrl('index.html'));
  const intro = page.locator('#decouvrir');
  const image = intro.getByRole('img', { name: 'Deux fondeurs sur une piste enneigée' });
  await expect(image).toBeVisible();
  const label = intro.getByText('Créé pour le mouvement');
  const heading = intro.getByRole('heading', { level: 2 });
  await expect(heading).toContainText('capteur électronique');
  expect((await image.boundingBox()).x + (await image.boundingBox()).width).toBeLessThan((await heading.boundingBox()).x);
  expect((await label.boundingBox()).y).toBeLessThan((await heading.boundingBox()).y);
  await expect(page.getByRole('img', { name: 'Simon Gauthier en tenue de ski' })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  expect((await image.boundingBox()).y + (await image.boundingBox()).height).toBeLessThan((await label.boundingBox()).y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

for (const file of ['index.html', 'qui-nous-sommes.html']) {
  test(`image offsets move each picture within its box on ${file}`, async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto(pageUrl(file));
    await page.evaluate(() => document.fonts.ready);
    for (const image of await page.locator('img').all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((element) => element.decode());
      const settings = await image.evaluate((element) => [
        element.style.getPropertyValue('--image-x'),
        element.style.getPropertyValue('--image-y'),
      ]);
      expect(settings.every(Boolean)).toBe(true);
      const box = await image.boundingBox();
      const before = await image.screenshot();
      await image.evaluate((element) => {
        element.style.setProperty('--image-x', '19px');
        element.style.setProperty('--image-y', '-13px');
      });
      await expect(image).toHaveCSS('object-position', 'calc(50% + 19px) calc(50% - 13px)');
      const after = await image.screenshot();
      const movedBox = await image.boundingBox();
      expect(before.equals(after), `Image did not move: ${await image.getAttribute('src')}`).toBe(false);
      expect(movedBox.width).toBeCloseTo(box.width, 1);
      expect(movedBox.height).toBeCloseTo(box.height, 1);
    }
  });
}

test('hero image offsets work on desktop and mobile', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const hero = page.locator('.hero-media');
  for (const { width, position } of [
    { width: 1200, position: 'calc(50% + 19px) calc(42% - 13px)' },
    { width: 375, position: 'calc(58% + 19px) calc(50% - 13px)' },
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await hero.evaluate((element) => {
      element.style.setProperty('--image-x', '0px');
      element.style.setProperty('--image-y', '0px');
    });
    const before = await hero.screenshot();
    await hero.evaluate((element) => {
      element.style.setProperty('--image-x', '19px');
      element.style.setProperty('--image-y', '-13px');
    });
    await expect(hero).toHaveCSS('background-position', position);
    expect(before.equals(await hero.screenshot())).toBe(false);
  }
});

test('introduction image has an adjustable responsive aspect ratio', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const image = page.locator('.intro-layout > img');
  for (const width of [1200, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await image.evaluate((element) => element.style.setProperty('--image-ratio', '16 / 9'));
    const initial = await image.boundingBox();
    expect(initial.width / initial.height).toBeCloseTo(16 / 9, 2);
    await image.evaluate((element) => element.style.setProperty('--image-ratio', '2 / 1'));
    const shorter = await image.boundingBox();
    expect(shorter.width / shorter.height).toBeCloseTo(2, 2);
    expect(shorter.height).toBeLessThan(initial.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
});

test('all audience descriptions are visible without interaction', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const audiences = page.locator('.audience');
  await expect(audiences).toHaveCount(3);
  for (const audience of await audiences.all()) {
    await expect(audience.getByRole('heading')).toBeVisible();
    await expect(audience.locator('p')).toBeVisible();
  }
  await expect(page.locator('.audience-grid summary')).toHaveCount(0);
});

test('SportsFlow heading is right-aligned on desktop and mobile', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const topline = page.locator('.steps .section-topline');
  const heading = topline.getByRole('heading', { name: "Kinelytic s'intègre à votre SportsFlow", exact: true });
  for (const width of [1200, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(heading).toBeVisible();
    const containerBox = await topline.boundingBox();
    const headingBox = await heading.boundingBox();
    expect(containerBox.x + containerBox.width - (headingBox.x + headingBox.width)).toBeLessThan(1);
    await expect(heading).toHaveCSS('text-align', 'right');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
});

for (const file of ['index.html', 'qui-nous-sommes.html', 'confidentialite.html']) {
  test(`footer shows the image credit alongside the copyright on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    const metadata = page.locator('.site-footer .footer-meta');
    await expect(metadata.getByText('Images : Michel Richer photos')).toBeVisible();
    await expect(metadata.getByText('© 2026 Kinelytic Sport')).toBeVisible();
    for (const width of [1200, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    }
  });
}

test('story hero displays its background image on desktop and mobile', async ({ page }) => {
  await page.goto(pageUrl('qui-nous-sommes.html'));
  const hero = page.locator('.story-intro');
  const image = await hero.evaluate(async (element) => {
    const url = getComputedStyle(element).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
    if (!url) return null;
    const image = new Image();
    image.src = url;
    await image.decode();
    return { url, width: image.naturalWidth };
  });
  expect(image).not.toBeNull();
  expect(image.url).toContain('assets/images/ski8.jpg');
  expect(image.width).toBeGreaterThan(0);
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(hero.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
});

test('story links connect both pages and story images load', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  await page.getByRole('link', { name: /En savoir plus sur notre histoire/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Créé par des fondeurs');
  await expect(page.getByText('Le point déclencheur')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  for (const image of await page.locator('img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveJSProperty('complete', true);
    expect(await image.evaluate((element) => element.naturalWidth)).toBeGreaterThan(0);
  }
  await page.locator('header').getByRole('link', { name: 'Kinelytic Sport - Accueil' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Skier');
});

test('founders section shows the joint photograph at desktop and mobile sizes', async ({ page }) => {
  await page.goto(pageUrl('qui-nous-sommes.html'));
  const figure = page.locator('.founders-photo');
  const photo = figure.getByRole('img', { name: 'Simon Gauthier et Benjamin Girard' });
  await expect(figure.locator('img')).toHaveCount(1);
  await expect(photo).toHaveAttribute('src', 'assets/images/deuxCofondateurs.jpg');
  await photo.scrollIntoViewIfNeeded();
  await expect(photo).toHaveJSProperty('complete', true);
  expect(await photo.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(figure.locator('figcaption')).toContainText('Simon Gauthier');
  await expect(figure.locator('figcaption')).toContainText('Benjamin Girard');
  for (const width of [1200, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const box = await photo.boundingBox();
    expect(box.width / box.height).toBeCloseTo(4898 / 3265, 2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
});

test('story shows its narrative before the question and its race photograph', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto(pageUrl('qui-nous-sommes.html'));
  const origin = page.locator('.origin');
  const label = origin.getByText('Le point déclencheur');
  const narrative = origin.getByText(/22 novembre 2024/);
  const question = origin.getByRole('heading', { level: 2 });
  const photograph = origin.getByRole('img', { name: /Simon Gauthier.*Beitostølen/ });
  expect((await label.boundingBox()).y).toBeLessThan((await narrative.boundingBox()).y);
  expect((await narrative.boundingBox()).x + (await narrative.boundingBox()).width).toBeLessThan((await question.boundingBox()).x);
  await expect(photograph).toBeVisible();
  await page.setViewportSize({ width: 320, height: 812 });
  expect((await narrative.boundingBox()).y).toBeLessThan((await question.boundingBox()).y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test('shared sections synchronize and preserve the current-page navigation', async ({ page, browser }) => {
  await page.goto(pageUrl('index.html'));
  await expect(page.locator('header a[aria-current="page"]')).toHaveText('Accueil');
  await page.goto(pageUrl('qui-nous-sommes.html'));
  await expect(page.locator('header a[aria-current="page"]')).toHaveText('Qui nous sommes');

  const home = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
  const story = fs.readFileSync(path.resolve(__dirname, '..', 'qui-nous-sommes.html'), 'utf8');
  const changedHome = home.replace('Faisons progresser le ski ensemble.', 'Restons en contact.');
  expect(synchronize(changedHome, story)).toContain('Restons en contact.');
  expect(() => synchronize(home.replace('<!-- shared:footer:end -->', ''), story)).toThrow(/shared footer markers/);

  const noScript = await browser.newContext({ javaScriptEnabled: false });
  try {
    const storyPage = await noScript.newPage();
    await storyPage.goto(pageUrl('qui-nous-sommes.html'));
    await expect(storyPage.getByRole('link', { name: 'Qui nous sommes' }).first()).toBeVisible();
    await expect(storyPage.locator('#inscription')).toContainText('Écrivez-nous pour participer');
  } finally {
    await noScript.close();
  }
});

test('watch mode updates the story when the homepage is saved', async ({}, testInfo) => {
  const fixture = testInfo.outputPath('shared-site');
  fs.mkdirSync(fixture, { recursive: true });
  for (const file of ['index.html', ...pages.map((entry) => entry.file)]) {
    fs.copyFileSync(path.resolve(__dirname, '..', file), path.join(fixture, file));
  }
  const script = path.resolve(__dirname, '..', 'scripts', 'sync-shared.js');
  const storyPath = path.join(fixture, 'qui-nous-sommes.html');
  fs.writeFileSync(storyPath, fs.readFileSync(storyPath, 'utf8').replace('Faisons progresser le ski ensemble.', 'Section périmée.'), 'utf8');
  const stale = spawnSync(process.execPath, [script, '--check'], { cwd: fixture });
  expect(stale.status).toBe(1);
  expect(fs.readFileSync(storyPath, 'utf8')).toContain('Section périmée.');
  const watcher = spawn(process.execPath, [script, '--watch'], { cwd: fixture });
  try {
    await new Promise((resolve, reject) => {
      watcher.once('error', reject);
      watcher.stdout.on('data', (data) => {
        if (data.toString().includes('Watching index.html')) resolve();
      });
      watcher.once('exit', (code) => reject(new Error(`Watcher exited early: ${code}`)));
    });
    const homePath = path.join(fixture, 'index.html');
    const home = fs.readFileSync(homePath, 'utf8');
    fs.writeFileSync(homePath, home.replace('Faisons progresser le ski ensemble.', 'Restons en contact.'), 'utf8');
    await expect.poll(() => fs.readFileSync(storyPath, 'utf8')).toContain('Restons en contact.');
    const check = spawnSync(process.execPath, [script, '--check'], { cwd: fixture });
    expect(check.status).toBe(0);
  } finally {
    watcher.kill();
  }
});

for (const file of ['index.html', 'qui-nous-sommes.html']) {
  test(`trial signup opens a prepared email and explains the collection on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    const signup = page.locator('#inscription');
    const link = new URL(await signup.getByRole('link', { name: /Participer par courriel/ }).getAttribute('href'));
    expect(link.protocol).toBe('mailto:');
    expect(link.pathname).toBe('essais@kinelytic.com');
    expect(link.searchParams.get('subject')).toBe('Participation aux essais Kinelytic');
    const body = link.searchParams.get('body');
    for (const text of ['Nom :', 'athlète, coach, équipe, autre', '14 ans ou plus']) expect(body).toContain(text);
    expect(body).not.toContain('nouvelles');
    const healthNotice = 'Merci de ne pas inclure de renseignements de santé dans ce courriel.';
    expect(body.indexOf(healthNotice)).toBeGreaterThan(-1);
    expect(body.indexOf(healthNotice)).toBeLessThan(body.indexOf('Nom :'));
    await expect(signup.getByText(healthNotice)).toBeVisible();
    await expect(signup.getByRole('link', { name: 'essais@kinelytic.com' })).toBeVisible();
    await expect(signup.getByRole('link', { name: 'politique de confidentialité' })).toHaveAttribute('href', 'confidentialite.html');
  });

  test(`no form collects data on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    await expect(page.locator('form, input, textarea, select')).toHaveCount(0);
  });
}

for (const file of ['index.html', 'qui-nous-sommes.html', 'confidentialite.html']) {
  test(`local links and mobile layout work on ${file}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 812 });
    await page.goto(pageUrl(file));
    const links = await page.locator('a[href]').evaluateAll((elements) => elements.map((element) => element.getAttribute('href')));
    for (const href of links) {
      const target = new URL(href, pageUrl(file));
      if (target.protocol !== 'file:') continue;
      expect(fs.existsSync(fileURLToPath(target))).toBe(true);
      if (target.pathname === new URL(pageUrl(file)).pathname && target.hash) {
        expect(await page.evaluate((id) => document.getElementById(id) !== null, decodeURIComponent(target.hash.slice(1)))).toBe(true);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
}

test('trial CTA reaches the signup section', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  await page.getByRole('link', { name: 'Participer aux essais' }).click();
  await expect(page).toHaveURL(/#inscription$/);
  await expect(page.locator('#inscription')).toContainText(/hiver 2027–2028/i);
});

test('contact section shows the address and links to the policy', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const contact = page.locator('#contact');
  await expect(contact.getByRole('link', { name: 'contact@kinelytic.com' })).toBeVisible();
  await expect(contact.getByRole('link', { name: /Nous écrire/ })).toHaveAttribute('href', 'mailto:contact@kinelytic.com');
  await contact.getByRole('link', { name: 'politique de confidentialité' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Politique de confidentialité');
});

test('privacy policy is reachable from the footer and covers the expected topics', async ({ page }) => {
  await page.goto(pageUrl('qui-nous-sommes.html'));
  await page.locator('footer').getByRole('link', { name: 'Politique de confidentialité' }).click();
  await expect(page).toHaveURL(/confidentialite\.html$/);
  await expect(page.locator('header a[aria-current="page"]')).toHaveCount(0);
  for (const name of [
    'Qui est responsable de vos renseignements',
    'Ce que nous recueillons et pourquoi',
    'À qui nous les communiquons',
    'Combien de temps nous les conservons',
    'Vos droits',
  ]) {
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
  }
  await expect(page.getByText(/Demandes liées à vos renseignements personnels.*24 mois après la fermeture de la demande/)).toBeVisible();
  await expect(page.getByText('Dernière modification : ajout de la durée de conservation des demandes envoyées à loi25@kinelytic.com.')).toBeVisible();
});

test('story page shows the skiing panels between the founders and the trial signup', async ({ page }) => {
  await page.goto(pageUrl('qui-nous-sommes.html'));
  const panels = page.locator('section').filter({ hasText: 'Pistes fraîchement damées.' });
  await expect(panels).toHaveCount(1);
  await expect(panels).toContainText('Liberté.');
  const top = async (locator) => (await locator.boundingBox()).y;
  const founders = page.getByRole('heading', { name: 'Une vision commune.' });
  const signup = page.getByRole('heading', { name: 'Faisons progresser le ski ensemble.' });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await top(founders)).toBeLessThan(await top(panels));
    expect(await top(panels)).toBeLessThan(await top(signup));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
});

for (const file of ['index.html', 'qui-nous-sommes.html', 'confidentialite.html']) {
  test(`${file} serves its fonts locally and contacts no other host`, async ({ page }) => {
    const externalRequests = [];
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) externalRequests.push(request.url());
    });
    await page.goto(pageUrl(file), { waitUntil: 'load' });
    const loaded = await page.evaluate(async () => {
      const fonts = ['500 16px "Lora"', '600 16px "Lora"', '500 16px "Oswald"'];
      const faces = await Promise.all(fonts.map((font) => document.fonts.load(font, 'é')));
      return faces.map((matches) => matches.length === 1 && matches[0].status === 'loaded');
    });
    expect(loaded).toEqual([true, true, true]);
    expect(externalRequests).toEqual([]);
  });
}

test('hero slogan stays on two lines from the narrowest phones up', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  await page.evaluate(() => document.fonts.ready);
  const heading = page.getByRole('heading', { level: 1 });
  for (const width of [320, 360, 390, 480, 481, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const lines = await heading.evaluate((element) =>
      Math.round(element.getBoundingClientRect().height / parseFloat(getComputedStyle(element).lineHeight)));
    expect(lines, `Slogan lines at ${width}px`).toBe(2);
  }
});

test('step photographs fill their cards without an empty band', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const images = page.locator('.step img');
  await expect(images).toHaveCount(3);
  for (const width of [320, 360, 390, 768, 801, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      // Distance left uncovered on each side once the photo is scaled to cover
      // its card and shifted by its --image-x and --image-y offsets.
      const gaps = await image.evaluate(async (element) => {
        await element.decode();
        const card = element.closest('.step').getBoundingClientRect();
        const scale = Math.max(card.width / element.naturalWidth, card.height / element.naturalHeight);
        const probe = document.createElement('div');
        element.parentElement.append(probe);
        const [x, y] = ['x', 'y'].map((axis) => {
          const size = axis === 'x' ? card.width - element.naturalWidth * scale : card.height - element.naturalHeight * scale;
          // Resolve calc(50% + offset) against the free space, as object-position does.
          probe.style.cssText = `position: absolute; width: 0; margin-left: ${getComputedStyle(element).getPropertyValue(`--image-${axis}`)};`;
          return { start: size / 2 + parseFloat(getComputedStyle(probe).marginLeft), size };
        });
        probe.remove();
        const box = element.getBoundingClientRect();
        return {
          photo: Math.max(x.start, y.start, x.size - x.start, y.size - y.start),
          box: Math.max(Math.abs(box.width - card.width), Math.abs(box.height - card.height)),
        };
      });
      expect(gaps.photo, `Empty band at ${width}px`).toBeLessThan(1);
      expect(gaps.box, `Image box at ${width}px`).toBeLessThan(1);
    }
  }
});

test('step cards sit side by side on desktop and stack on phones, with aligned labels', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const boxes = async (selector) => Promise.all((await page.locator(selector).all()).map((item) => item.boundingBox()));
  const near = (values) => Math.max(...values) - Math.min(...values);

  for (const width of [801, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const cards = await boxes('.step');
    expect(near(cards.map((card) => card.y))).toBeLessThan(1);
    expect(cards[0].x + cards[0].width).toBeLessThan(cards[1].x);
    expect(cards[1].x + cards[1].width).toBeLessThan(cards[2].x);
  }
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    const cards = await boxes('.step');
    expect(near(cards.map((card) => card.x))).toBeLessThan(1);
    expect(cards[0].y + cards[0].height).toBeLessThan(cards[1].y);
    expect(cards[1].y + cards[1].height).toBeLessThan(cards[2].y);
  }
  for (const width of [320, 768, 801, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const cards = await boxes('.step');
    const labels = await boxes('.step-label');
    expect(near(labels.map((label, index) => label.y - cards[index].y))).toBeLessThan(1);
    labels.forEach((label, index) => {
      expect(label.x + label.width).toBeLessThan(cards[index].x + cards[index].width);
    });
  }
});

test('card headings use the brand heading font without default margins', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const headings = page.locator('.step h4, .audience h4');
  await expect(headings).toHaveCount(6);
  for (const heading of await headings.all()) {
    await expect(heading).toHaveCSS('font-family', /^"?Oswald/);
    await expect(heading).toHaveCSS('font-weight', '500');
    await expect(heading).toHaveCSS('margin', '0px');
  }
});

test('sections use tighter vertical spacing on phones', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(pageUrl('index.html'));
  for (const section of await page.locator('.section-space').all()) {
    await expect(section).toHaveCSS('padding-top', '56px');
    await expect(section).toHaveCSS('padding-bottom', '56px');
  }
});

for (const file of ['index.html', 'qui-nous-sommes.html', 'confidentialite.html']) {
  test(`header keeps the logo and navigation on one row on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    await page.evaluate(() => document.fonts.ready);
    const brand = page.locator('.brand');
    const home = page.locator('.nav-links').getByRole('link', { name: 'Accueil', exact: true });
    const story = page.locator('.nav-links').getByRole('link', { name: 'Qui nous sommes' });
    const middle = (box) => box.y + box.height / 2;
    for (const width of [320, 360, 390, 480, 481, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const brandBox = await brand.boundingBox();
      const storyBox = await story.boundingBox();
      expect(Math.abs(middle(brandBox) - middle(storyBox)), `Row at ${width}px`).toBeLessThan(1);
      expect(brandBox.x + brandBox.width, `Overlap at ${width}px`).toBeLessThan(storyBox.x);
      expect(storyBox.x + storyBox.width).toBeLessThanOrEqual(width);
      // On phones the logo is the only link to the homepage.
      if (width <= 480) await expect(home).toBeHidden();
      else await expect(home).toBeVisible();
    }
  });

  test(`header and footer show the sharp two-colour logo on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    const marks = page.locator('.brand-mark');
    await expect(marks).toHaveCount(2);
    for (const { width, height } of [{ width: 360, height: 48 }, { width: 1440, height: 56 }]) {
      await page.setViewportSize({ width, height: 800 });
      for (const mark of await marks.all()) {
        await expect(mark).toHaveAttribute('src', 'assets/logos/ks-2-couleurs-fond-fonce.svg');
        const box = await mark.boundingBox();
        expect(box.height).toBeCloseTo(height, 0);
        expect(box.width / box.height).toBeCloseTo(1140 / 1158, 1);
      }
    }
  });

  test(`footer keeps the privacy policy in the small print on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    const footer = page.locator('.site-footer');
    await expect(footer.locator('.footer-nav')).toHaveCount(2);
    await expect(footer.getByText('Politiques', { exact: true })).toHaveCount(0);
    const policy = footer.locator('.footer-meta').getByRole('link', { name: 'Politique de confidentialité' });
    await expect(policy).toHaveAttribute('href', 'confidentialite.html');
    await expect(footer.getByRole('link', { name: 'Politique de confidentialité' })).toHaveCount(1);
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(policy).toBeVisible();
      expect((await policy.boundingBox()).height).toBeGreaterThanOrEqual(24);
    }
  });
}

const deepBlueAccent = { track: 'bleu-profond', colour: 'rgb(47, 90, 168)', loaded: true, fontStyle: 'normal' };
const glacierAccent = { track: 'bleu-glacier', colour: 'rgb(164, 193, 244)', loaded: true, fontStyle: 'normal' };
for (const [file, expectedAccents] of [
  ['index.html', [glacierAccent, deepBlueAccent, glacierAccent, deepBlueAccent, glacierAccent]],
  ['qui-nous-sommes.html', [glacierAccent]],
  ['confidentialite.html', [deepBlueAccent]],
]) {
  test(`accented title words match the blue of their ski tracks on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    const accents = await page.locator('h1 em, h2 em, h3 em').evaluateAll((elements) => Promise.all(elements.map(async (element) => {
      const style = getComputedStyle(element);
      const image = new Image();
      image.src = style.backgroundImage.slice(5, -2);
      const loaded = await image.decode().then(() => true, () => false);
      return {
        track: style.backgroundImage.match(/traces-ski-(.+)\.svg/)?.[1],
        colour: style.color,
        loaded,
        fontStyle: style.fontStyle,
      };
    })));
    expect(accents).toEqual(expectedAccents);
  });
}

for (const file of ['index.html', 'qui-nous-sommes.html']) {
  test(`accented words in running text are bold charcoal, unlike links, on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    const accents = page.locator('p em');
    expect(await accents.count()).toBeGreaterThan(0);
    for (const accent of await accents.all()) {
      await expect(accent).toHaveCSS('color', 'rgb(30, 35, 41)');
      await expect(accent).toHaveCSS('font-weight', '600');
      await expect(accent).toHaveCSS('font-style', 'normal');
      await expect(accent).toHaveCSS('background-image', 'none');
    }
    await expect(page.locator('.email-panel p a').first()).toHaveCSS('color', 'rgb(47, 90, 168)');
  });
}

test('titles with ski tracks leave room for them above the next line', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const ratios = await page.locator(':is(h1, h2, h3):has(em)').evaluateAll((elements) => elements.map((element) => {
    const style = getComputedStyle(element);
    return parseFloat(style.lineHeight) / parseFloat(style.fontSize);
  }));
  expect(ratios).toHaveLength(5);
  for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(1.19);
});

for (const file of ['index.html', 'qui-nous-sommes.html', 'confidentialite.html']) {
  test(`browser tab and phone home screen icons load on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    const icons = await page.locator('head link[rel="icon"], head link[rel="apple-touch-icon"]').evaluateAll((links) => Promise.all(links.map(async (link) => {
      const image = new Image();
      image.src = link.href;
      await image.decode();
      return { rel: link.rel, href: link.getAttribute('href'), type: link.type, square: image.naturalWidth === image.naturalHeight, width: image.naturalWidth };
    })));
    expect(icons).toEqual([
      { rel: 'icon', href: 'assets/logos/icone-onglet-96.png', type: 'image/png', square: true, width: 96 },
      { rel: 'icon', href: 'assets/logos/icone-onglet.svg', type: 'image/svg+xml', square: true, width: expect.any(Number) },
      { rel: 'apple-touch-icon', href: 'assets/logos/icone-ecran-accueil-180.png', type: '', square: true, width: 180 },
    ]);
  });
}
