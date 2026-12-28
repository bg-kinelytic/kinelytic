# Kinelytic Sport website

The website is static: open `index.html` in a browser to preview it locally.
The home and story pages share `style.css`. Edit the marked header, signup,
and footer sections in `index.html`, then run `npm run sync` to update the
story page. Alternatively, run `npm run sync:watch` while editing to synchronize
automatically on save; stop it with Ctrl+C. The story-page copies of these
sections are generated and should not be edited directly. The active navigation
link is set separately for each page.
The existing contact form sends real messages through FormSubmit; do not submit
it during local checks without authorization.

The trial and newsletter signup is a disabled design only. It does not collect
or send information; a provider and approved privacy/consent process are needed
before enabling it.

## Automated tests

Install Node.js 20 or newer, then run:

```text
npm ci
npx playwright install chromium
npm test
```

Tests check that shared sections are synchronized, use local files, and do not
submit the contact form. Visitors need neither Node.js nor JavaScript to view
the site. Google Fonts requires a network connection; fallback fonts are
available offline.
