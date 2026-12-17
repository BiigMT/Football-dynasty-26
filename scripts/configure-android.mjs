import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const manifestPath = resolve('android/app/src/main/AndroidManifest.xml');
let manifest = readFileSync(manifestPath, 'utf8');

if (!manifest.includes('<activity')) {
  throw new Error('Android manifest has no activity element.');
}

manifest = manifest.replace(/<activity\b([^>]*)>/, (_match, attributes) => {
  const next = attributes
    .replace(/\sandroid:screenOrientation="[^"]*"/, '')
    .replace(/\sandroid:configChanges="[^"]*"/, '');
  return `<activity${next} android:screenOrientation="landscape" android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboardHidden">`;
});

writeFileSync(manifestPath, manifest);
console.log('Android manifest configured for landscape gameplay.');
