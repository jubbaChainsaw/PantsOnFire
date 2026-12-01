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

export function computeBoxLayout(render) {
  if (!render) return [];
  const items = [];
  if (render.background) {
    items.push(item('background', render.background, { left: 0, top: 0, width: STAGE_W, height: STAGE_H }, { filter: 'none', fit: 'cover' }));
  }
  const ct = render.container;
  const sb = render.subject;
  if (!ct || !sb) return items;
  const cw = (ct.widthFrac || 0.5) * STAGE_W;
  const ch = cw * aspect(ct);
  const ctBox = { left: (STAGE_W - cw) / 2, top: CONTAINER_BOTTOM - ch, width: cw, height: ch };
  items.push(item('container', ct, ctBox));
  const seat = { x: ctBox.left + ct.seat.x * cw, y: ctBox.top + ct.seat.y * ch };
  const sh = (sb.heightFrac || 0.5) * STAGE_H;
  const sw = sh / aspect(sb);
  const sbBox = { left: seat.x - sb.anchors.base.x * sw, top: seat.y - sb.anchors.base.y * sh, width: sw, height: sh };
  const subjectFilter = render.tintFilter ? `${render.tintFilter} ${STICKER_FILTER}` : STICKER_FILTER;
  items.push(item('subject', sb, sbBox, { filter: subjectFilter }));
  for (const [key, anchorName] of [['headwear', 'head'], ['held', 'hold']]) {
    const layer = render[key];
    if (!layer) continue;
    const anchor = sb.anchors[anchorName];
    const point = { x: sbBox.left + anchor.x * sw, y: sbBox.top + anchor.y * sh };
    items.push(item(key, layer, attach(layer, point, sw), { rotateDeg: anchor.angle || 0, origin: layer.grip }));
  }
  if (ct.frontSrc) items.push(item('container-front', ct, ctBox, { src: ct.frontSrc, filter: 'none' }));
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
