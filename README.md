# Kinelytic Sport website

The website is static: open `index.html` in a browser to preview it locally.
The existing contact form sends real messages through FormSubmit; do not submit
it during local checks without authorization.

## Automated tests

Install Node.js, then run:

```text
npm ci
npx playwright install chromium
npm test
```

Tests use local files and do not submit the contact form. The site itself has
no build step. Google Fonts requires a network connection; fallback fonts are
available offline.
