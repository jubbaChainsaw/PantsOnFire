export function liarAnnouncementNames(players = [], round = {}) {
  const ids = Array.isArray(round?.imposterIds) ? round.imposterIds : [];
  const seated = new Map(
    (Array.isArray(players) ? players : [])
      .filter((player) => player?.id)
      .map((player) => [player.id, String(player.name || '').trim()]),
  );
  const departed = new Map(
    (Array.isArray(round?.departedPlayers) ? round.departedPlayers : [])
      .filter((player) => player?.id)
      .map((player) => [player.id, String(player.name || '').trim()]),
  );
  return ids.map((id) => seated.get(id) || departed.get(id) || 'A player who left');
}
