const { test, expect } = require('@playwright/test');
const { pathToFileURL, fileURLToPath } = require('node:url');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { synchronize } = require('../scripts/sync-shared');

const pageUrl = (file) => pathToFileURL(path.resolve(__dirname, '..', file)).href;

test('homepage images load and contact form retains its destination', async ({ page }) => {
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

  const contact = page.locator('#contact-form');
  await expect(contact).toHaveAttribute('action', 'https://formsubmit.co/contact@kinelytic.com');
  await expect(contact).toHaveAttribute('method', 'POST');
  await expect(contact.getByRole('textbox', { name: 'Courriel' })).toBeVisible();
  await expect(contact.locator('[name="_honey"]')).toHaveAttribute('aria-hidden', 'true');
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
  const heading = topline.getByRole('heading', { name: /SportsFlow.*Kinelytic/ });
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

for (const file of ['index.html', 'qui-nous-sommes.html']) {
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
  await page.locator('header').getByRole('link', { name: 'Accueil', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Il est temps');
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
    await expect(storyPage.locator('#inscription')).toContainText('Inscription aux essais terrains');
  } finally {
    await noScript.close();
  }
});

test('watch mode updates the story when the homepage is saved', async ({}, testInfo) => {
  const fixture = testInfo.outputPath('shared-site');
  fs.mkdirSync(fixture, { recursive: true });
  for (const file of ['index.html', 'qui-nous-sommes.html']) {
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
  test(`signup is clearly unavailable and cannot submit data on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    const signup = page.locator('#inscription');
    await expect(signup).toContainText('sera bientôt ouverte');
    await expect(signup.getByLabel('Nom')).toBeDisabled();
    await expect(signup.getByLabel('Courriel')).toBeDisabled();
    await expect(signup.getByLabel('Vous êtes')).toBeDisabled();
    await expect(signup.getByLabel(/participer aux essais/i)).toBeDisabled();
    await expect(signup.getByLabel(/recevoir l.infolettre/i)).toBeDisabled();
    await expect(signup.getByRole('button')).toBeDisabled();
    await expect(signup.locator('form')).toHaveCount(0);
  });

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

test('trial CTA reaches the unavailable signup section', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  await page.getByRole('link', { name: 'Participer aux essais' }).click();
  await expect(page).toHaveURL(/#inscription$/);
  await expect(page.locator('#inscription')).toContainText(/hiver 2027–2028/i);
});

test('contact form submits the existing fields to FormSubmit', async ({ page }) => {
  await page.route('https://formsubmit.co/**', (route) => route.fulfill({ status: 200, body: 'test' }));
  await page.goto(pageUrl('index.html'));
  const form = page.locator('#contact-form');
  await form.getByLabel('Nom').fill('Test');
  await form.getByLabel('Courriel').fill('test@example.org');
  await form.getByLabel('Sujet').fill('Test');
  await form.getByLabel('Message').fill('Message de test');
  const request = page.waitForRequest((entry) => entry.url() === 'https://formsubmit.co/contact@kinelytic.com' && entry.method() === 'POST');
  await form.getByRole('button', { name: 'Envoyer le message' }).click();
  const submission = await request;
  expect(submission.postData()).toContain('email=test%40example.org');
  expect(submission.postData()).toContain('message=Message+de+test');
});
