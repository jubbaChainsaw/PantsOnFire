import MysteryBoxStage from './MysteryBoxStage.jsx';
import { EMPTY_BOX_LABEL } from '../../../rounds/boxOnFire/boxOnFireCopy.js';

const FACE = 'flex w-full items-center justify-center rounded-2xl';

export default function MysteryBox({ open = false, box = null }) {
  let inside = <div className={`${FACE} bg-[#d6009f] text-7xl font-black text-white`} style={{ aspectRatio: '4 / 3' }}>?</div>;
  if (open && box && !box.empty) inside = <MysteryBoxStage box={box} />;
  if (open && (!box || box.empty)) {
    inside = (
      <div className={`${FACE} bg-black/75`} style={{ aspectRatio: '4 / 3' }} role="img" aria-label={EMPTY_BOX_LABEL}>
        <span className="text-sm font-black uppercase tracking-[0.3em] text-white/60">{EMPTY_BOX_LABEL}</span>
      </div>
    );
  }
  return (
    <div
      data-lid-clearance={open ? 'open' : 'closed'}
      className={`relative mx-auto w-full max-w-[26rem] ${open ? 'mt-36' : 'mt-8'}`}
    >
      <div
        aria-hidden="true"
        className={`absolute -top-6 left-[-2%] z-10 h-9 w-[104%] rounded-xl border-4 border-white bg-[#f500c8] transition-transform duration-700 ${open ? '-translate-y-6 -rotate-6' : ''}`}
      />
      <div className="relative rounded-[1.6rem] border-4 border-white bg-[#b8008f] p-3 shadow-[0_12px_28px_rgba(0,0,0,0.45)]">
        {inside}
      </div>
    </div>
  );
}
