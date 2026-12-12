import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { importJsx } from '../helpers/renderJsx.mjs';

function installDom() {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true,
  });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.Node = dom.window.Node;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  if (dom.window.HTMLMediaElement?.prototype) {
    dom.window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  }
  return dom;
}

test('stinger calls onDismiss once from the fallback timer', async () => {
  installDom();
  const { default: IanRoundStinger } = await importJsx('src/components/IanRoundStinger.jsx');
  const calls = [];
  const root = createRoot(document.getElementById('root'));
  await act(async () => {
    root.render(React.createElement(IanRoundStinger, {
      roundTypeId: 'prompt',
      reducedMotion: false,
      onDismiss: () => calls.push('dismiss'),
    }));
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5400));
  });
  assert.equal(calls.length, 1);
  await act(async () => {
    root.unmount();
  });
});

test('stinger calls onDismiss when the video ends', async () => {
  installDom();
  const { default: IanRoundStinger } = await importJsx('src/components/IanRoundStinger.jsx');
  const calls = [];
  const root = createRoot(document.getElementById('root'));
  await act(async () => {
    root.render(React.createElement(IanRoundStinger, {
      roundTypeId: 'prompt',
      reducedMotion: false,
      onDismiss: () => calls.push('ended'),
    }));
  });
  const video = document.querySelector('[data-testid="round-stinger-video"]');
  assert.ok(video);
  await act(async () => {
    video.dispatchEvent(new window.Event('ended'));
  });
  assert.equal(calls.length, 1);
  await act(async () => {
    root.unmount();
  });
});
