import MysteryBoxStage from './MysteryBoxStage.jsx';
import { EMPTY_GALLERY_STAMP, VOIDED_ROUND_LINE } from '../../../rounds/boxOnFire/boxOnFireCopy.js';

export default function BoxGallery({ players = [], round }) {
  const boxes = round?.boxesByPlayerId || {};
  const shown = players.filter((player) => boxes[player.id]);
  return (
    <section className="space-y-3">
      {round?.voided ? <p className="rounded-2xl bg-red-500/20 p-3 text-center font-black text-white">{VOIDED_ROUND_LINE}</p> : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((player) => {
          const box = boxes[player.id];
          return (
            <figure key={player.id} className="rounded-[1.4rem] border border-white/15 bg-black/30 p-2 text-white">
              {box.empty ? (
                <div className="relative flex w-full items-center justify-center rounded-2xl bg-black/75" style={{ aspectRatio: '4 / 3' }}>
                  <span className="-rotate-6 rounded-lg border-4 border-red-400 px-3 py-1 text-base font-black uppercase text-red-300">{EMPTY_GALLERY_STAMP}</span>
                </div>
              ) : (
                <MysteryBoxStage box={box} />
              )}
              <figcaption className="mt-2 text-sm">
                <span className="font-black text-yellow-300">{player.name}</span>
                <span>{box.empty ? ' had an empty box' : ` ${box.caption}`}</span>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
