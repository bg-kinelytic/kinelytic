const { test, expect } = require('@playwright/test');
const { pathToFileURL, fileURLToPath } = require('node:url');
const fs = require('node:fs');
const path = require('node:path');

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
  await expect(page.locator('header').getByRole('link', { name: 'Contact' })).toBeInViewport();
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

test('all audience descriptions are visible without interaction', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const audiences = page.locator('.audience');
  await expect(audiences).toHaveCount(3);
  for (const audience of await audiences.all()) {
    await expect(audience.getByRole('heading', { level: 3 })).toBeVisible();
    await expect(audience.locator('p')).toBeVisible();
  }
  await expect(page.locator('.audience-grid summary')).toHaveCount(0);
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
  await page.locator('header').getByRole('link', { name: 'Accueil', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Il est temps');
});

for (const file of ['index.html', 'qui-nous-sommes.html']) {
  test(`signup is clearly unavailable and cannot submit data on ${file}`, async ({ page }) => {
    await page.goto(pageUrl(file));
    const signup = page.locator('#inscription');
    await expect(signup).toContainText('n’est pas encore ouverte');
    await expect(signup.getByLabel('Nom')).toBeDisabled();
    await expect(signup.getByLabel('Courriel')).toBeDisabled();
    await expect(signup.getByLabel('Vous êtes')).toBeDisabled();
    await expect(signup.getByLabel('Participer aux essais')).toBeDisabled();
    await expect(signup.getByLabel('Recevoir l’infolettre')).toBeDisabled();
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
  await expect(page.locator('#inscription')).toContainText('hiver 2027–2028');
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
