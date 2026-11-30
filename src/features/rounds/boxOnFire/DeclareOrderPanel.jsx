import { getDeclareHintText } from '../../../rounds/boxOnFire/boxOnFireCopy.js';

export default function DeclareOrderPanel({ players = [], declareOrder = [], liarCountHint = 'one' }) {
  const byId = new Map(players.map((player) => [player.id, player]));
  const ordered = declareOrder.map((id) => byId.get(id)).filter(Boolean);
  return (
    <section className="rounded-[1.6rem] border border-white/15 bg-black/30 p-4 text-left text-white">
      <h3 className="text-lg font-black uppercase text-yellow-300">Declare your box, in this order</h3>
      <p className="mt-1 text-sm text-white/80">Say what was in your box. Then the room grills you.</p>
      <ol className="mt-3 space-y-1">
        {ordered.map((player, index) => <li key={player.id} className="font-bold">{`${index + 1}. ${player.name}`}</li>)}
      </ol>
      <p className="mt-3 text-sm font-semibold text-fuchsia-200">{getDeclareHintText(liarCountHint)}</p>
    </section>
  );
}
