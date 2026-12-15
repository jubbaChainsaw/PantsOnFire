import test from 'node:test';
import assert from 'node:assert/strict';
import {
  audioCaptureResources,
  isTrustedGameDocument,
} from '../../nativeShell/webViewTrust.js';

test('trusted documents are the production origins, local dev, and the bundled or cached file trees', () => {
  assert.equal(isTrustedGameDocument('https://www.pantsonfire.app/play'), true);
  assert.equal(isTrustedGameDocument('https://pantsonfire.app/'), true);
  assert.equal(isTrustedGameDocument('https://evil.pantsonfire.app/'), false);
  assert.equal(isTrustedGameDocument('http://localhost:5173/'), true);
  assert.equal(isTrustedGameDocument('http://10.0.2.2:5173/'), true);
  assert.equal(isTrustedGameDocument('file:///android_asset/pof-web/index.html'), true);
  assert.equal(isTrustedGameDocument('file:///data/user/0/app/files/pof-cached-web/index.html'), true);
  assert.equal(isTrustedGameDocument('file:///android_asset/pof-web-evil/index.html'), false);
  assert.equal(isTrustedGameDocument('file:///android_asset/pof-web/../secret'), false);
  assert.equal(isTrustedGameDocument('https://user:pass@www.pantsonfire.app/'), false);
});

test('only audio capture is granted, and only the resource names that ask for it', () => {
  assert.deepEqual(
    audioCaptureResources(['android.webkit.resource.VIDEO_CAPTURE', 'android.webkit.resource.AUDIO_CAPTURE']),
    ['android.webkit.resource.AUDIO_CAPTURE'],
  );
  assert.deepEqual(audioCaptureResources(['android.webkit.resource.VIDEO_CAPTURE']), []);
});
