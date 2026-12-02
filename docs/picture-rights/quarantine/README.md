# Picture-rights quarantine

This folder holds unshipped audit copies of picture packs that must not ship from `public/assets/graphic-packs/picture/`.

The copies stay in the repository so the audit can be reviewed. They are not part of the game build, and `scripts/syncPictureDlcManifests.cjs` does not read this folder when it writes `src/data/generatedPictureDlcManifests.js`.
