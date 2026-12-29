# Kinelytic Sport website

The website is static: open `index.html` in a browser to preview it locally.
The home, story and privacy pages share `style.css`. Edit the marked header,
signup, and footer sections in `index.html`, then run `npm run sync` to update
the other pages (the privacy page has no signup section). Alternatively, run `npm run sync:watch` while editing to synchronize
automatically on save; stop it with Ctrl+C. The copies of these
sections are generated and should not be edited directly. The active navigation
link is set separately for each page.
The site has no form, so it collects and stores nothing itself. It uses `mailto:`
links: contact@kinelytic.com for questions, essais@kinelytic.com for trial signup,
and loi25@kinelytic.com for privacy requests.

The privacy policy is `confidentialite.html`. Text inside
`<mark class="to-confirm">` is an unconfirmed fact or legal choice: resolve every
one before publishing the page. `grep -n to-confirm confidentialite.html` lists
them. `docs/CONFIDENTIALITE.md` (in French) explains the choices and what is left
to confirm.

## Adjusting images

Each image has `--image-x` and `--image-y` values in its HTML. Change them in
pixels to shift the picture within its box: positive values move it right or
down, and negative values move it left or up. The homepage hero background
uses the same controls on `.hero-media`. For the shared header and footer,
edit `index.html` and synchronize as described above.

The header and footer logo is `assets/logos/ks-2-couleurs-fond-fonce.svg`, the
two-colour KS symbol with a transparent background. Use it on dark backgrounds only.

The "Créé pour le mouvement" image also has `--image-ratio: 16 / 9`. Change
the ratio to control its shape (for example, `2 / 1` is shorter and `4 / 3`
is taller). Large offsets can expose empty space, especially for images that
are shown in full rather than cropped. Check the result on desktop and mobile.

## Browser tab icon

The tab icon is `assets/logos/icone-onglet.svg`: the KS symbol with thicker ski tracks,
so that it stays readable at 16 px. Use it for small icons only, not as the logo.
`icone-onglet-96.png` is the same icon for browsers and search engines that do not
accept SVG icons, and `icone-ecran-accueil-180.png` is the version for phone home
screens. If the SVG changes, export both PNG files again. Each page links the three
files in its own `<head>`, which `npm run sync` does not copy: add the links to every new page.

## Accenting words

Wrap the words in `<em>`; the style depends on where they are.

- In an `h1`, `h2` or `h3`, they become blue, with two chalk-like ski tracks underneath.
  Accent one title per section at most, and keep the accent to a few words.
- In a paragraph, they become bold charcoal.

Blue text without ski tracks is for links, so do not use it to accent words in a
paragraph. A new section with a dark or blue background must be added to the
`traces-ski-bleu-glacier.svg` rule in `style.css`.

## Automated tests

Install Node.js 20 or newer, then run:

```text
npm ci
npx playwright install chromium
npm test
```

Tests check that shared sections are synchronized, use local files, and do not
contact external form services. Visitors need neither Node.js nor JavaScript to view
the site. The fonts are stored in `assets/fonts/`, come from Fontsource 6.0.1
under the SIL Open Font License, and work offline.
