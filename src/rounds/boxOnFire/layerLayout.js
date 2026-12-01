export const STAGE_ASPECT = 4 / 3;
const STAGE_W = 100;
const STAGE_H = 75;
const CONTAINER_BOTTOM = 0.96 * STAGE_H;
export const STICKER_FILTER = 'drop-shadow(0 0 0.12rem #fff) drop-shadow(0 0 0.08rem #fff) drop-shadow(0 0.35rem 0.45rem rgba(0,0,0,0.45))';

const aspect = (layer) => (layer.height || 1) / (layer.width || 1);

function item(key, layer, box, { src = layer.src, rotateDeg = 0, origin = { x: 0.5, y: 0.5 }, filter = STICKER_FILTER, fit = 'contain' } = {}) {
  return {
    key,
    src,
    leftPct: (box.left / STAGE_W) * 100,
    topPct: (box.top / STAGE_H) * 100,
    widthPct: (box.width / STAGE_W) * 100,
    heightPct: (box.height / STAGE_H) * 100,
    rotateDeg,
    originXPct: origin.x * 100,
    originYPct: origin.y * 100,
    filter,
    fit,
  };
}

function attach(layer, point, parentWidth) {
  const width = (layer.scale || 0.3) * parentWidth;
  const height = width * aspect(layer);
  return { left: point.x - layer.grip.x * width, top: point.y - layer.grip.y * height, width, height };
}

function fittedHeight(layer, baseY, desired, minTop = 4) {
  const base = layer.anchors?.base?.y || 0.96;
  return Math.max(16, Math.min(desired, (baseY - minTop) / base));
}

function placeSubject(layer, baseX, baseY, height) {
  const sw = height / aspect(layer);
  const base = layer.anchors?.base || { x: 0.5, y: 0.96 };
  return { left: baseX - base.x * sw, top: baseY - base.y * height, width: sw, height };
}

function placePair(leftLayer, rightLayer, centerX, baseY, maxHeight, maxWidth) {
  let height = fittedHeight(leftLayer, baseY, maxHeight);
  height = Math.min(height, fittedHeight(rightLayer, baseY, height));
  let left = placeSubject(leftLayer, 0, baseY, height);
  let right = placeSubject(rightLayer, 0, baseY, height);
  const gap = 4;
  const span = left.width + right.width + gap;
  if (span > maxWidth) {
    height *= maxWidth / span;
    left = placeSubject(leftLayer, 0, baseY, height);
    right = placeSubject(rightLayer, 0, baseY, height);
  }
  const total = left.width + right.width + gap;
  const start = centerX - total / 2;
  left.left = start;
  right.left = start + left.width + gap;
  return [left, right];
}

function addAccessories(items, render, hostLayer, hostBox) {
  for (const [key, anchorName] of [['headwear', 'head'], ['held', 'hold']]) {
    const layer = render[key];
    if (!layer) continue;
    const anchor = hostLayer.anchors?.[anchorName] || { x: 0.5, y: 0.4 };
    const point = { x: hostBox.left + anchor.x * hostBox.width, y: hostBox.top + anchor.y * hostBox.height };
    items.push(item(key, layer, attach(layer, point, hostBox.width), { rotateDeg: anchor.angle || 0, origin: layer.grip }));
  }
}

export function computeBoxLayout(render) {
  if (!render) return [];
  const items = [];
  if (render.background) {
    items.push(item('background', render.background, { left: 0, top: 0, width: STAGE_W, height: STAGE_H }, { filter: 'none', fit: 'cover' }));
  }
  const sb = render.subject;
  if (!sb) return items;
  const companion = render.companion;
  const ct = render.container;
  const subjectFilter = render.tintFilter ? `${render.tintFilter} ${STICKER_FILTER}` : STICKER_FILTER;
  let host = sb;
  let hostBox = null;

  if (ct) {
    const cw = (ct.widthFrac || 0.5) * STAGE_W;
    const ch = cw * aspect(ct);
    const ctBox = { left: (STAGE_W - cw) / 2, top: CONTAINER_BOTTOM - ch, width: cw, height: ch };
    items.push(item('container', ct, ctBox));
    const seat = { x: ctBox.left + ct.seat.x * cw, y: ctBox.top + ct.seat.y * ch };
    if (companion) {
      const [left, right] = placePair(sb, companion, seat.x, seat.y, 36, cw * 0.92);
      items.push(item('subject', sb, left, { filter: subjectFilter }));
      items.push(item('companion', companion, right, { filter: subjectFilter }));
      host = companion;
      hostBox = right;
    } else {
      const sh = fittedHeight(sb, seat.y, (sb.heightFrac || 0.5) * STAGE_H);
      hostBox = placeSubject(sb, seat.x, seat.y, sh);
      items.push(item('subject', sb, hostBox, { filter: subjectFilter }));
    }
    if (ct.frontSrc) items.push(item('container-front', ct, ctBox, { src: ct.frontSrc, filter: 'none' }));
  } else if (companion) {
    const [left, right] = placePair(sb, companion, STAGE_W / 2, 66, 40, 90);
    items.push(item('subject', sb, left, { filter: subjectFilter }));
    items.push(item('companion', companion, right, { filter: subjectFilter }));
    host = companion;
    hostBox = right;
  } else {
    const baseY = 68;
    const sh = fittedHeight(sb, baseY, 50);
    hostBox = placeSubject(sb, STAGE_W / 2, baseY, sh);
    items.push(item('subject', sb, hostBox, { filter: subjectFilter }));
  }

  if (!companion || render.held || render.headwear) addAccessories(items, render, host, hostBox);
  if (ct?.frontSrc) {
    const front = items.find((entry) => entry.key === 'container-front');
    if (front) {
      items.splice(items.indexOf(front), 1);
      items.push(front);
    }
  }
  return items;
}

export function layerToStyle(drawItem) {
  return {
    position: 'absolute',
    left: `${drawItem.leftPct}%`,
    top: `${drawItem.topPct}%`,
    width: `${drawItem.widthPct}%`,
    height: `${drawItem.heightPct}%`,
    objectFit: drawItem.fit,
    transform: drawItem.rotateDeg ? `rotate(${drawItem.rotateDeg}deg)` : undefined,
    transformOrigin: `${drawItem.originXPct}% ${drawItem.originYPct}%`,
    filter: drawItem.filter,
    pointerEvents: 'none',
    userSelect: 'none',
  };
}

export function collectBoxImageSources(boxes) {
  const list = Array.isArray(boxes) ? boxes : Object.values(boxes || {});
  const sources = new Set();
  for (const box of list) {
    if (!box || box.empty || !box.render) continue;
    for (const drawItem of computeBoxLayout(box.render)) sources.add(drawItem.src);
  }
  return [...sources];
}
