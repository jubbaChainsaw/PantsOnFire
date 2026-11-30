# Picture clues sourcing plan (Flash Frame)

Date: 29 November 2026 (Europe/London)
Status: draft for Jubba review — no repo changes, no purchases, no pushes
Repo inspected: https://github.com/jubbaChainsaw/PantsOnFire `main` at `c404156`

This is practical rights guidance for a commercial mobile/web party game with IAP and DLC. It is not legal advice. A solicitor should review anything that uses a living person's likeness, a trademark-heavy scene, or paid-stock contract terms before a store launch.

## 1. Current state in the repo

Pants on Fire already has a picture-clue round type and an import pipeline. The gap is coverage and rights hygiene, not a missing format.

### Round types (exact names from `src/data/roundTypes.js`)

| id | On-screen name | Notes |
| --- | --- | --- |
| `prompt` | Hot Seat | Text prompts from the 50 category packs |
| `opinion` | Truth or Twisted | |
| `picture` | Flash Frame | Picture clues. Pass-the-phone ready |
| `nameblame` | Name and Blame | |
| `noise` | Sound Off | |
| `offtopic` | Off Topic Defense | |
| `chain` | Chain Reaction | |
| `grill` | Grill 'Em | |
| `sound` | Dodgy Audio | Online only |
| `video` | Clip Trap | Online only |

Flash Frame is the picture-clue mode this plan is about.

### All 50 Hot Seat categories (exact `id` / `name`)

From `src/data/packs/*/promptRoundData.js` and the inline packs in `src/data/packs/categoryPromptPacks.js`:

Sports, Food, Movies, Music, Places, Video Games, Animals, Weird & Wacky, Jobs, Celebrities, Tech & Internet, TV & Series, Anime, Cartoons, Comic Books / Manga, Historical Figures, Art, Books, Nerd Culture, Toys, Wrestling, UFC, Motorsport, Hobbies, Famous Brands, Science, Party Stuff, Internet Slang, Memes & Viral Moments, Travel Disasters, Fashion, Dating App Bios, School / Uni Life, Conspiracy Lite, Mythical Creatures, Cars & Motors, Roommate Chaos, Childhood Nostalgia, Mobile Apps, Board Games, Superstitions, Festivals & Holidays, Pic & Mix, Theatre, Musicals, Eurovision, Girl Bands vs Boy Bands, Comedy, Game Shows, Horror.

There are also 10 theme DLC packs (Beast Mode: Deceit, Ctrl+Alt+ELIEVE, Dark Arts & Krafty Lies, Drawn to Lie, Glitter & Suspects, Licence to Fib, Myth-Taken Identity, Rank & File (Mostly File), Wanted: Better Alibis, Ye Olde Baloney). Those are visual themes (hosts, cards, look), not Flash Frame category packs.

### How picture clues work today

- Source of truth: `public/assets/graphic-packs/picture/<pack-id>/manifest.json`
- Runtime registry: `npm run dlc:sync-picture-manifests` writes `src/data/generatedPictureDlcManifests.js`
- Lint: `npm run dlc:lint-picture-manifests` (required fields and media files on disk)
- New pack scaffold: `npm run dlc:new-picture-pack`
- Importer already exists: `npm run dlc:import-picture-pack` (`scripts/importPicturePackFromRoyaltyFree.cjs`) talks to Pexels (default) and Pixabay, then writes images, `manifest.json`, and `import-attribution.json`
- Each Flash Frame entry is a main / imposter pair, each with its own image (`mainMediaFile` / `imposterMediaFile`) plus optional `sourceMain` / `sourceImposter` (provider, contributor, source page, license, license URL)
- The game builds rounds in `buildPictureRoundsFromManifest()` (`src/data/pictureDlcManifests.js`) and shows `mainImageSrc` or `imposterImageSrc`
- Live pack format: landscape JPEG, typically 1280px wide, about 65–634 KB (average ~300 KB). The example schema mentions `.png` names; the importer actually writes `.jpg`
- Credits screen in `src/App.jsx` currently lists Pexels, Pixabay, OpenAI and Anthropic only. That is fine for Pixabay/Pexels (credit optional) but not enough if we add CC BY or CC BY-SA images

### What is already shipped

| Pack | Channel | Entries (pairs) | Groups | License metadata |
| --- | --- | --- | --- | --- |
| `core-v1` | base | 60 | Places 10, Animals 10, Foods 10, Pic & Mix 10, Sports 10, Travel 10 | Pixabay Content License on every image |
| `city-scenes-v1` | dlc | 2 | City | Pixabay |
| `coastal-v1` | dlc | 1 | Pic & Mix | Pixabay |
| `music-albums-complete-v1` | dlc | 17 | Music Albums Complete | None — 1024x1024 PNGs styled as album covers |

`core-v1` is about 35 MB of JPEGs. Coverage today maps to only a handful of the 50 text categories (Places, Animals, Food, Sports, plus Travel / Pic & Mix). Most categories have no Flash Frame images.

Some `core-v1` `celebrities-*` files were already retitled as puns (for example "Swift Bird in Flight" instead of a pop star). That instinct is right, but a few images still depict living or estate-controlled likenesses and should be reviewed before more celebrity pictures are added:

- `celebrities-05-main.jpg`, labelled "Pop Star Portrait", is a wax figure clearly resembling Rihanna
- `celebrities-03-imposter.jpg` is the bronze Cristiano Ronaldo statue in Madeira
- `celebrities-10-main.jpg` is a row of busts including Albert Einstein (the Hebrew University / GreenLight agency licenses Einstein's commercial likeness)
- `places-02` uses Times Square and Shibuya Crossing, which are typically packed with advertising and trademarks
- The current Eiffel Tower clue is a souvenir model on a map, not the real tower at night — that is a safer choice than a night-lit photo
- `music-albums-complete-v1` has no license fields and should be rights-reviewed separately before it is treated as a pattern to copy

## 2. Licensing and rights guide

A stock or Commons license usually clears the photographer's copyright. It does not automatically clear a celebrity's right of publicity, a trademark, a building's protected lighting design, or an estate's licensed likeness.

### Free sources that can work for a commercial game (with caveats)

| Source | Copyright position | Attribution | Watch-outs |
| --- | --- | --- | --- |
| Wikimedia Commons CC0 / Public Domain | Photographer or author rights waived or expired | Not required (credit is still good practice) | Still check publicity, trademarks, and whether the subject (a painting, a sculpture, a logo) is still protected |
| Wikimedia Commons CC BY | Commercial use allowed | Required (author, title, license link, note any changes) | Prefer this over ShareAlike when a free photo is otherwise equal |
| Wikimedia Commons CC BY-SA | Commercial use allowed | Required, and adaptations of that image must stay ShareAlike | Does not force the whole game to be open source, but the image and edits of it cannot be locked down as proprietary. Prefer CC0, PD or CC BY to keep the pipeline simple |
| Unsplash License | Commercial use allowed. Official license: https://unsplash.com/license | Not required (appreciated) | Do not resell the photo standalone. Photos published on Unsplash before 5 June 2017 were CC0; later ones use the Unsplash License. The Unsplash API has extra credit and hotlink rules; bundling a downloaded site image in the app is the Unsplash License, not the API terms |
| Pexels License | Commercial use allowed. Official page: https://www.pexels.com/license/ | Not required (appreciated) | No standalone resale; no trademark-as-product use; no offensive use of identifiable people. Pexels does not promise model or property releases — that remains on us. Already wired into the importer |
| Pixabay Content License | Commercial use allowed when the photo is part of a larger work (an app or game counts) | Not required (appreciated) | No standalone resale. Content showing trademarks or logos must not be used commercially in relation to goods and services. Identifiable people: get a model release or consent. Already used for `core-v1` |
| NASA imagery | US government NASA photos are generally not copyrighted in the US | Credit the listed credit line (for example NASA, ESA, Hubble Heritage Team) | Do not imply NASA endorsement. Do not treat NASA logos as free branding. Identifiable people and merchandise use have extra rules: https://www.nasa.gov/nasa-brand-center/images-and-media/ |
| Smithsonian Open Access (CC0-marked items only) | CC0 on items marked Open Access | Not required by CC0 | CC0 waives Smithsonian copyright only. Third-party publicity, trademark, and some 3D-scan rules can still apply. Confirm the item page is marked CC0 before use |
| Library of Congress / Public Domain Review | Many historical photos are public domain | Follow the item record | Always read the rights field on the specific record. "No known restrictions" is not always a full commercial clearance |
| Openverse | A search engine, not a license | Follow the underlying work's license | Treat each hit as Wikimedia, Flickr, or similar, and record that license |

### Paid royalty-free stock (Adobe Stock, Shutterstock, iStock / Getty)

Use these only if Jubba later approves a budget. Do not buy anything yet.

- Standard licenses typically allow in-app and mobile-application display. Adobe Stock's 500,000-copy cap does not apply when the work is displayed only on websites, social media, or mobile applications. That is usually enough for Flash Frame inside the app.
- Enhanced (Adobe and some Shutterstock tiers) mainly lifts viewer or copy caps. Less relevant if we are only bundling images in the app.
- Extended covers merchandise, templates, or products whose main value is the image itself (mugs, posters, T-shirts). We do not need Extended just to show a clue in the game. We would need it if we later sold merch of the same pictures.
- Editorial Use Only is a hard no for this game. Getty, iStock and others mark celebrity and newsworthy photos this way. Editorial covers news and documentary use, not a commercial party game, ads, or IAP/DLC packaging.

### Celebrities and right of publicity

A CC0 or Wikimedia photo of a living celebrity only clears the photographer's copyright. It does not clear the person's right of publicity (many US states) or a UK passing-off / false-endorsement claim if the game looks like the celebrity is attached to it. Stock agencies usually mark recognizable celebrity photos Editorial Use Only for exactly this reason.

Safe practical options for the Celebrities category:

1. Public-domain historical figures for picture clues, especially where photographer copyright has also expired (Shakespeare, Mozart, Darwin, Lincoln, Cleopatra-era art, Marie Curie portraits that are PD). The text pack can still name modern stars; the picture round does not have to show their faces.
2. Object, location and prop clues for living stars (stage props rather than Taylor Swift's face; a chef's kitchen rather than Gordon Ramsay's face). Avoid implying official endorsement.
3. Generic model-released stock of archetypes (a silhouetted performer, a footballer from behind) only where the person is not recognizable.
4. If Jubba genuinely wants living celebrity faces, that is talent / rights-of-publicity clearance through a licensing agency, usually expensive and slow for an indie game. It is not something a free-photo download can fix.

Estates to treat carefully even when the person is dead: Albert Einstein is licensed commercially by the Hebrew University of Jerusalem (GreenLight Rights). The current `core-v1` Einstein bust photo should not be used as a pattern. Picasso (d. 1973) and Frida Kahlo (d. 1954) artworks are still in copyright, so photos of those paintings are not free just because the photographer offered a CC license. The Historical Figures text pack already includes Einstein, Curie, Lincoln, Darwin, Picasso, Kahlo, MLK, Mandela and others — keep the text; be selective about photographs.

### Landmarks

Most public daytime photos of old landmarks are fine from a copyright point of view, if the photograph itself is properly licensed: Colosseum, Statue of Liberty, Taj Mahal, Big Ben, daytime Eiffel Tower, Grand Canyon, and similar.

Special cases:

- Eiffel Tower at night: SETE says daytime images are public domain and may be used freely. The tower's lighting (golden illumination, twinkling lights, beacon, event lighting) is protected. Professional use of the illuminated tower needs SETE authorization and may involve fees. Official page: https://www.toureiffel.paris/en/business/use-image-of-eiffel-tower
- Atomium (Brussels): the building is copyright-protected; Atomium asbl requires permission for image use, including commercial use. https://atomium.be/copyright?lang=en
- Hollywood Sign: the Hollywood Chamber of Commerce claims trademark rights in commercial use of the Sign or its likeness. https://hollywoodchamber.net/licensing-hollywood-brand/
- Sydney Opera House, Times Square, stadium interiors, shop-filled streets: often usable as a place photo, but crop or avoid prominent logos, ads, and trademarked signage where we can. Prefer a skyline or architectural view over a billboard wall.

## 3. Category-by-category visual clue mapping

Every Hot Seat category can have Flash Frame clues, but not every category should use a photo of the thing named in the text prompt (especially living people, logos, and copyrighted characters).

**Ready now (free photos, low drama):** Animals, Food, Places, Science, Historical Figures (PD portraits and objects), Hobbies, Jobs (generic model-released scenes), Fashion (garments, not logos), Cars & Motors (watch badges), Travel Disasters (watch airline marks), Party Stuff, Festivals & Holidays (generic decor, no trademarked characters), Superstitions, School / Uni Life, Roommate Chaos, Weird & Wacky, Art (public-domain works only), Books (PD portraits, books-as-objects, not modern covers), Pic & Mix.

**Use props, locations or silhouettes, not the IP itself:** Celebrities, Sports, Music, Movies, TV & Series, Video Games, Toys, Wrestling, UFC, Motorsport, Theatre, Musicals, Eurovision, Girl Bands vs Boy Bands, Comedy, Game Shows, Horror, Nerd Culture, Anime, Cartoons, Comic Books / Manga, Childhood Nostalgia, Board Games, Mythical Creatures, Conspiracy Lite, Dating App Bios, Internet Slang.

**Poor fit for literal photos:** Famous Brands (logos are trademarks), Mobile Apps (icons are trademarks), Memes & Viral Moments (famous meme images are usually copyrighted). For these, use unbranded objects, typography we design ourselves, or skip literal picture clues.

Suggested first-wave volume, if Jubba agrees: 10 new main/imposter pairs (20 images) per priority category, starting with Places (expand), Animals, Food, Science, Historical Figures, Jobs, Hobbies, Fashion, plus a redesigned Celebrities set that does not use living faces. That is roughly 160–200 new images, not 1,000 at once.

Row-by-row mapping for all 50 categories is on the Review Page.

## 4. Verified sample candidates

These pages were fetched live on 29 November 2026 (Europe/London). They are examples of the kind of image we can clear, not a commitment to ship these exact files.

1. Colosseum (Places) — https://commons.wikimedia.org/wiki/File:Rome_colesium_(Unsplash).jpg
   Photo by Jace Grandinetti, 2016, originally on Unsplash. License: CC0 1.0 (published before Unsplash's 5 June 2017 license change). Attribution not required.

2. Statue of Liberty (Places) — https://commons.wikimedia.org/wiki/File:Statue_of_Liberty_National_Monument_STLI2258.jpg
   National Park Service Digital Image Archives. License: US public domain (work of a US federal government employee). Do not imply National Park Service endorsement.

3. Taj Mahal (Places) — https://commons.wikimedia.org/wiki/File:Taj_Mahal_Mausoleum,_Agra,_India.jpg
   Photo by Vyacheslav Argenberg, 29 September 2007. License: CC BY 4.0. Required credit: "Taj Mahal Mausoleum, Agra, India" by Vyacheslav Argenberg, CC BY 4.0, with links to the file page and https://creativecommons.org/licenses/by/4.0/

4. Charles Darwin (Historical Figures / Science) — https://commons.wikimedia.org/wiki/File:Charles_Darwin_photograph_by_Julia_Margaret_Cameron,_1868.jpg
   Photograph by Julia Margaret Cameron, 1868. License: public domain (author died 1879; also PD in the United States). Attribution not legally required; credit the photographer as good practice.

5. Abraham Lincoln (Historical Figures) — https://commons.wikimedia.org/wiki/File:Abraham_Lincoln_O-77_matte_collodion_print.jpg
   Photograph by Alexander Gardner, 8 November 1863. License: public domain (author died 1882; published before 1931 in the United States). Also held by the Library of Congress under digital ID ppmsca.19301.

6. Marie Curie (Historical Figures / Science) — https://commons.wikimedia.org/wiki/File:Marie_Curie,_portrait,_1900.jpg
   Portrait circa 1900, unknown photographer. Public domain in the United States (published before 1931). The source museum asks that reuse keep the credit "Collection Guy et Marie José Pallardy". Country-of-origin status is noted on Commons as theoretically uncertain because the author is unknown; if we use this file, keep that credit and prefer a second PD portrait if a cleaner record is found.

7. Lion (Animals) — https://commons.wikimedia.org/wiki/File:Lion_waiting_in_Namibia.jpg
   Photo by Kevin Pluck, 2004 (Flickr, reviewed on Commons). License: CC BY 2.0. Required credit: "Lion waiting in Namibia" by Kevin Pluck, CC BY 2.0, with links to the file page and https://creativecommons.org/licenses/by/2.0/

8. Hubble Pillars of Creation (Science) — https://science.nasa.gov/asset/hubble/2014-hubble-wfc3uvis-image-of-m16/
   2014 Hubble WFC3/UVIS image of M16. Credit: NASA, ESA, and the Hubble Heritage Team (STScI/AURA). Follow NASA image-use guidelines; do not imply NASA endorsement; do not use NASA logos as branding.

9. Homemade pizza (Food) — https://commons.wikimedia.org/wiki/File:Pizza.jpg
   Photo by Jakob Dettner, 2004. License: CC BY-SA 2.0 Germany. Required credit plus ShareAlike on any adaptation of this image. Included as a verified food example; if we want to avoid ShareAlike in the first wave, swap it for a CC0, PD, CC BY, Unsplash, Pexels or Pixabay food photo.

10. Existing in-repo Eiffel clue (Places) — `core-v1` `places-01-main.jpg`, Pixabay Content License, source page https://pixabay.com/photos/eiffel-tower-france-landmark-map-1839974/
    A souvenir model on a map rather than the illuminated tower. Useful as a pattern for "recognizable without the night-lighting problem".

## 5. Proposed asset and attribution pipeline

Extend what already exists. Do not invent a second system.

1. Keep manifests at `public/assets/graphic-packs/picture/<pack-id>/manifest.json` and keep `sourceMain` / `sourceImposter` on every entry. Reject any new image that lacks a license, source URL and license URL.
2. Add a `licenseType` enum, for example: `cc0`, `public-domain`, `cc-by`, `cc-by-sa`, `unsplash`, `pexels`, `pixabay`, `nasa`, `paid-standard`, `paid-extended`. Refuse `editorial`.
3. Add a short rights checklist per image: identifiable person (yes/no, living/historical, model release or PD portrait); trademarks visible; landmark special case (night Eiffel, Atomium, Hollywood Sign); estate or artwork still in copyright.
4. Prefer CC0, public domain, CC BY, Unsplash, Pexels, Pixabay and NASA in that spirit. Use CC BY-SA only when the picture is clearly worth the extra credit and share-alike handling.
5. Keep the Pexels / Pixabay importer for bulk landscape photos. Add a manual import path (or documented checklist) for Wikimedia, NASA and Library of Congress files the APIs will not fetch.
6. Size budget: match today's pack — about 1280px on the long edge, JPEG or WebP, target under 300 KB. Optional WebP conversion could shrink the existing 35 MB `core-v1` set; that is a later optimisation, not a blocker.
7. Expand the in-app Credits screen so required credits (CC BY, CC BY-SA, NASA credit lines, requested museum credits) are actually listed. Optional credits for Pixabay / Pexels / Unsplash can stay as a short provider thank-you.
8. Add a verification script that: confirms each source URL is still live, confirms the media file exists, confirms required attribution text is present for BY / SA / NASA, flags missing `licenseType`, and flags Editorial or "no license" rows (including the current music-albums pack).
9. Phase 0 hygiene: review and, after Jubba's approval, replace or disable the Rihanna waxwork, Ronaldo statue, Einstein bust, and any other high-risk likeness still in `core-v1`. Review `music-albums-complete-v1` separately.

No implementation starts until Jubba approves this plan. Any later repo work goes through a cloud agent on a feature branch and waits for push approval.

## 6. Phased rollout and decisions for Jubba

Phase 0 — Hygiene. Review the existing risky likeness and trademark-heavy shots listed above. No new content.

Phase 1 — Easy free categories. About 10 pairs each for Places (expand), Animals, Food, Science, Historical Figures, Jobs, Hobbies, Fashion, and a redesigned Celebrities set that uses historical portraits, objects and locations rather than living faces. Roughly 160–200 images.

Phase 2 — Prop and location clues for the harder IP categories (entertainment, sport organisations, toys, memes, brands).

Phase 3 — Optional, only with a later budget approval: paid Standard stock for remaining gaps. Extended licenses only if merch is planned. Talent clearance only if Jubba insists on living celebrity faces.

### Decisions waiting on Jubba

1. Living celebrities: recommend skipping photos of living people (and reviewing the existing risky shots). Use historical figures, objects and locations for Celebrities picture clues instead. The Hot Seat text pack can still name Taylor Swift, Messi and the rest.
2. Sources and budget: recommend a free-first pipeline (CC0, public domain, CC BY, Unsplash, Pexels, Pixabay, NASA). Paid Standard stock only later, and only with a separate spend approval. Do not buy images now.
3. Volume: recommend 10 new pairs (20 images) per priority category in phase 1, rather than trying to cover all 50 categories at once.

If this plan is approved, the next step is a Superpowers implementation plan, then a cloud-agent build on a feature branch. Nothing is pushed, merged, deployed or purchased without Jubba's say-so.
