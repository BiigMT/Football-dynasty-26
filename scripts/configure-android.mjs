import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const manifestPath = resolve('android/app/src/main/AndroidManifest.xml');
let manifest = readFileSync(manifestPath, 'utf8');

if (!manifest.includes('android:screenOrientation=')) {
  manifest = manifest.replace(
    /<activity\\b([^>]*)>/,
    (match, attributes) => `<activity${attributes} android:screenOrientation="landscape">`
  );
}

if (!manifest.includes('android:configChanges=')) {
  manifest = manifest.replace(
    /<activity\\b([^>]*)>/,
    (match, attributes) => `<activity${attributes} android:configChanges="orientation|screenSize|keyboardHidden">`
  );
}

writeFileSync(manifestPath, manifest);
console.log('Android manifest configured for landscape gameplay.');
