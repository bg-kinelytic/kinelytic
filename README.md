# Kinelytic Sport website

The website is static: open `index.html` in a browser to preview it locally.
The home and story pages share `style.css`. Their navigation and signup
sections are maintained in both HTML files and should remain consistent.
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

Tests use local files and do not submit the contact form. The site itself has
no build step. Google Fonts requires a network connection; fallback fonts are
available offline.
