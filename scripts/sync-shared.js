const fs = require('node:fs');
const path = require('node:path');

const sections = ['header', 'signup', 'footer'];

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

function storyHeader(header) {
  for (const name of ['home', 'story']) {
    const pattern = new RegExp(`<a\\b[^>]*\\bdata-page="${name}"[^>]*>`, 'g');
    const matches = header.match(pattern);
    if (!matches || matches.length !== 1) {
      throw new Error(`Expected one navigation link with data-page="${name}".`);
    }
    header = header.replace(pattern, (link) => {
      const cleanLink = link.replace(/\s+aria-current="page"/g, '');
      return name === 'story' ? cleanLink.replace(/>$/, ' aria-current="page">') : cleanLink;
    });
  }
  return header;
}

function synchronize(home, story) {
  for (const section of sections) {
    const source = bounds(home, section);
    const target = bounds(story, section);
    let content = home.slice(source.start, source.end);
    if (section === 'header') content = storyHeader(content);
    story = story.slice(0, target.start) + content + story.slice(target.end);
  }
  return story;
}

function syncFiles(check) {
  const homePath = path.join(process.cwd(), 'index.html');
  const storyPath = path.join(process.cwd(), 'qui-nous-sommes.html');
  const home = fs.readFileSync(homePath, 'utf8');
  const story = fs.readFileSync(storyPath, 'utf8');
  const updated = synchronize(home, story);
  if (updated !== story) {
    if (check) throw new Error('Shared sections are out of date. Run npm run sync.');
    fs.writeFileSync(storyPath, updated, 'utf8');
    console.log('Shared sections synchronized.');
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

module.exports = { synchronize };
