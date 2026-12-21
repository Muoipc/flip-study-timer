const fs = require('fs');
const path = require('path');
const yauzl = require('yauzl');
const yazl = require('yazl');

const root = path.resolve(__dirname, '..');
const ver = require(path.join(root, 'node_modules', 'electron', 'package.json')).version;
const APP = 'Flip Study Timer';
const outDir = path.join(root, 'dist');
fs.mkdirSync(outDir, { recursive: true });

const icns = fs.readFileSync(path.join(root, 'assets', 'icon.icns'));

function walk(dir, base = dir, list = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walk(full, base, list);
    else list.push({ full, rel: path.relative(base, full).split(path.sep).join('/') });
  }
  return list;
}

const appFiles = [
  { full: path.join(root, 'main.js'), rel: 'main.js' },
  { full: path.join(root, 'preload.js'), rel: 'preload.js' },
  { full: path.join(root, 'package.json'), rel: 'package.json' },
  ...walk(path.join(root, 'renderer')).map((f) => ({ full: f.full, rel: 'renderer/' + f.rel })),
  ...walk(path.join(root, 'assets')).map((f) => ({ full: f.full, rel: 'assets/' + f.rel })),
];

function patchPlist(xml) {
  const setKey = (key, value) => {
    const re = new RegExp(`(<key>${key}</key>\\s*<string>)[^<]*(</string>)`);
    xml = re.test(xml) ? xml.replace(re, `$1${value}$2`) : xml;
  };
  setKey('CFBundleDisplayName', APP);
  setKey('CFBundleName', APP);
  setKey('CFBundleIdentifier', 'com.flipstudytimer.app');
  setKey('CFBundleIconFile', 'electron.icns');
  xml = xml.replace(/<key>ElectronAsarIntegrity<\/key>\s*<dict>[\s\S]*?<\/dict>\s*<\/dict>/, '');
  return xml;
}

const installCmd = `#!/bin/bash
# Double-click this file once to allow the app to run (it is not signed by Apple).
cd "$(dirname "$0")"
APP_PATH="./${APP}.app"
xattr -cr "$APP_PATH"
codesign --force --deep --sign - "$APP_PATH" 2>/dev/null
open "$APP_PATH"
`;

const readme = `Flip Study Timer (macOS)

1. Keep "${APP}.app" and this folder together (or drag the .app into Applications).
2. FIRST TIME ONLY: double-click "Mo-app-lan-dau.command".
   - If macOS blocks it: right-click it -> Open -> Open.
3. After that you can open "${APP}.app" normally.

If macOS says the app is damaged, open Terminal and run:
  xattr -cr "/path/to/${APP}.app"
`;

function build(arch) {
  return new Promise((resolve, reject) => {
    const src = path.join(__dirname, `electron-v${ver}-darwin-${arch}.zip`);
    const outPath = path.join(outDir, `Flip-Study-Timer-mac-${arch}.zip`);
    const zipOut = new yazl.ZipFile();
    zipOut.outputStream.pipe(fs.createWriteStream(outPath)).on('close', () => resolve(outPath));

    yauzl.open(src, { lazyEntries: true }, (err, zf) => {
      if (err) return reject(err);
      zf.readEntry();
      zf.on('entry', (entry) => {
        const name = entry.fileName;
        if (!name.startsWith('Electron.app/')) {
          zf.readEntry();
          return;
        }
        const newName = APP + '.app/' + name.slice('Electron.app/'.length);
        const mode = (entry.externalFileAttributes >>> 16) & 0xffff;
        if (name.endsWith('/')) {
          zipOut.addEmptyDirectory(newName, { mode: mode || 0o40755 });
          zf.readEntry();
          return;
        }
        zf.openReadStream(entry, (e, stream) => {
          if (e) return reject(e);
          const chunks = [];
          stream.on('data', (c) => chunks.push(c));
          stream.on('end', () => {
            let buf = Buffer.concat(chunks);
            const isLink = (mode & 0o170000) === 0o120000;
            if (!isLink) {
              if (name === 'Electron.app/Contents/Info.plist') {
                buf = Buffer.from(patchPlist(buf.toString('utf8')), 'utf8');
              } else if (name === 'Electron.app/Contents/Resources/electron.icns') {
                buf = icns;
              }
            }
            zipOut.addBuffer(buf, newName, {
              mode: mode || 0o100644,
              compress: !isLink,
            });
            zf.readEntry();
          });
        });
      });
      zf.on('end', () => {
        for (const f of appFiles) {
          zipOut.addBuffer(
            fs.readFileSync(f.full),
            `${APP}.app/Contents/Resources/app/${f.rel}`,
            { mode: 0o100644 }
          );
        }
        zipOut.addBuffer(Buffer.from(installCmd), 'Mo-app-lan-dau.command', { mode: 0o100755 });
        zipOut.addBuffer(Buffer.from(readme), 'README.txt', { mode: 0o100644 });
        zipOut.end();
      });
    });
  });
}

(async () => {
  for (const arch of ['arm64', 'x64']) {
    console.log('Building', arch);
    console.log(' ->', await build(arch));
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
