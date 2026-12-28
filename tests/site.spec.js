const { test, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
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
});

test('homepage fits on a narrow screen and navigation remains keyboard accessible', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(pageUrl('index.html'));
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('header').getByRole('link', { name: 'Kinelytic Sport - Accueil' })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test('audience descriptions open and close with keyboard and pointer', async ({ page }) => {
  await page.goto(pageUrl('index.html'));
  const athletes = page.locator('details').filter({ hasText: 'Pour les athlètes' });
  const coaches = page.locator('details').filter({ hasText: 'Pour les coachs' });
  await expect(athletes.locator('p')).toBeHidden();
  await athletes.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(athletes.locator('p')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(athletes.locator('p')).toBeHidden();
  await coaches.locator('summary').click();
  await expect(coaches.locator('p')).toBeVisible();
});
