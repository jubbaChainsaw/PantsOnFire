import { computeBoxLayout, layerToStyle } from '../../../rounds/boxOnFire/layerLayout.js';
import { EMPTY_BOX_LABEL } from '../../../rounds/boxOnFire/boxOnFireCopy.js';

export default function MysteryBoxStage({ box, className = '' }) {
  const items = box && !box.empty ? computeBoxLayout(box.render) : [];
  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl bg-black/40 ${className}`}
      style={{ aspectRatio: '4 / 3' }}
      role="img"
      aria-label={box && !box.empty ? box.altText : EMPTY_BOX_LABEL}
    >
      {items.map((item) => (
        <img key={item.key} src={item.src} alt="" draggable={false} data-layer={item.key} style={layerToStyle(item)} />
      ))}
    </div>
  );
}
