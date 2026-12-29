const fs = require('node:fs');
const path = require('node:path');

// Pages generated in part from index.html. `current` is the data-page value of
// the navigation link for that page, or null when it has none.
const pages = [
  { file: 'qui-nous-sommes.html', sections: ['header', 'signup', 'footer'], current: 'story' },
  { file: 'confidentialite.html', sections: ['header', 'footer'], current: null },
];

function bounds(document, section) {
  const start = `<!-- shared:${section}:start -->`;
  const end = `<!-- shared:${section}:end -->`;
  const startIndex = document.indexOf(start);
  const endIndex = document.indexOf(end);
  if (startIndex < 0 || endIndex < 0 || startIndex >= endIndex ||
      document.indexOf(start, startIndex + start.length) !== -1 ||
      document.indexOf(end, endIndex + end.length) !== -1) {
    throw new Error(`Expected one ordered pair of shared ${section} markers.`);
  }
  return { start: startIndex + start.length, end: endIndex };
}

function headerFor(header, current) {
  for (const name of ['home', 'story']) {
    const pattern = new RegExp(`<a\\b[^>]*\\bdata-page="${name}"[^>]*>`, 'g');
    const matches = header.match(pattern);
    if (!matches || matches.length !== 1) {
      throw new Error(`Expected one navigation link with data-page="${name}".`);
    }
    header = header.replace(pattern, (link) => {
      const cleanLink = link.replace(/\s+aria-current="page"/g, '');
      return name === current ? cleanLink.replace(/>$/, ' aria-current="page">') : cleanLink;
    });
  }
  return header;
}

function synchronize(home, target, { sections, current } = pages[0]) {
  for (const section of sections) {
    const source = bounds(home, section);
    const destination = bounds(target, section);
    let content = home.slice(source.start, source.end);
    if (section === 'header') content = headerFor(content, current);
    target = target.slice(0, destination.start) + content + target.slice(destination.end);
  }
  return target;
}

function syncFiles(check) {
  const home = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  for (const page of pages) {
    const pagePath = path.join(process.cwd(), page.file);
    const content = fs.readFileSync(pagePath, 'utf8');
    const updated = synchronize(home, content, page);
    if (updated === content) continue;
    if (check) throw new Error(`Shared sections are out of date in ${page.file}. Run npm run sync.`);
    fs.writeFileSync(pagePath, updated, 'utf8');
    console.log(`Shared sections synchronized in ${page.file}.`);
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && !['--check', '--watch'].includes(args[0]))) {
    throw new Error('Usage: node scripts/sync-shared.js [--check | --watch]');
  }
  syncFiles(args[0] === '--check');
  if (args[0] === '--watch') {
    const homePath = path.join(process.cwd(), 'index.html');
    fs.watchFile(homePath, { interval: 500 }, () => syncFiles(false));
    console.log('Watching index.html for shared-section changes. Press Ctrl+C to stop.');
  }
}

module.exports = { synchronize, pages };
