// Liars still seated are caught only when they tie for the most votes.
// A liar who has already left cannot be voted for. Leaving counts as caught
// so the rest of the room can still catch whoever remains.

export function caughtLiarIds({ players = [], liarIds = [], tally = {} } = {}) {
  const seated = new Set(
    (Array.isArray(players) ? players : [])
      .map((player) => player?.id)
      .filter(Boolean),
  );
  const ids = Array.isArray(liarIds) ? liarIds : [];
  const votes = tally && typeof tally === 'object' ? tally : {};
  const voteValues = Object.values(votes).map((value) => Number(value) || 0);
  const topVotes = voteValues.length ? Math.max(0, ...voteValues) : 0;
  const departed = ids.filter((id) => !seated.has(id));
  const caughtSeated = ids.filter((id) => {
    if (!seated.has(id)) return false;
    const count = Number(votes[id] || 0);
    return count > 0 && count === topVotes;
  });
  return [...departed, ...caughtSeated];
}
