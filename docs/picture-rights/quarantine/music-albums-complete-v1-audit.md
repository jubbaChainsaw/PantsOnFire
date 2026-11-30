# Audit: music-albums-complete-v1

Pack path before quarantine: `public/assets/graphic-packs/picture/music-albums-complete-v1/`.

The manifest has 17 entries (`albums-complete-01` through `albums-complete-17`) and 17 PNG files. No entry has a `sourceMain` or `sourceImposter` block. Every PNG is larger than 800 KB, so the pack would also fail the shipped-file size check. Each file was opened and compared with its manifest title.

Audit rule, in order:

1. If an image is, or is substantially, a real album cover, or no free-source license can be truthfully recorded, it cannot stay in `public/assets/graphic-packs/picture/`.
2. An image is recorded as original Pants-on-Fire parody only when it has no unlicensed third-party artwork or likeness. That case still leaves the shipping folder. No Pixabay or CC license was invented for any file.

None of the 17 images meets rule 2. Each one is a drawn recreation of a commercial album cover: the same cover composition, the band or album title as design text, and performer likenesses and/or trademarks. They are not photographs of a physical sleeve, and they are not independent parody art. No free-source license can be recorded. Outcome for the pack: move it to this quarantine folder and do not ship it.

## Images

| File | Bytes | What the frame shows | Outcome |
| --- | ---: | --- | --- |
| `the-beatles---sgt-peppers-lonely-hearts-club-band.png` | 1992590 | Drawn copy of the Sgt. Pepper cover: four uniformed likenesses, the bass drum reading "SGT PEPPERS LONELY HEARTS CLUB BAND", flower letters spelling BEATLES, and a crowd of portrait likenesses. | Substantially the real cover, with likenesses. Quarantine. |
| `the-beach-boys---pet-sounds.png` | 1401261 | Drawn copy of Pet Sounds: five band likenesses feeding goats, the track list, and two Capitol Records logos. | Substantially the real cover, with likenesses and a label trademark. Quarantine. |
| `blur---parklife.png` | 1432231 | Two racing greyhounds and the yellow "blur" wordmark over "PARKLIFE". | Substantially the Parklife cover, with the band wordmark. Quarantine. |
| `oasis---definitely-maybe.png` | 1828843 | Drawn copy of the Definitely Maybe living-room scene, the "oasis" logo, "Definitely Maybe", and band likenesses including a framed portrait. | Substantially the real cover, with likenesses and the band logo. Quarantine. |
| `radiohead---ok-computer.png` | 1231070 | Highway, statue, and overpass illustration in the OK Computer layout, labeled "OK COMPUTER" and "RADIOHEAD". | Substantially the real cover artwork. Quarantine. |
| `nirvana---nevermind.png` | 1303818 | Underwater baby reaching for a dollar bill on a hook, labeled "NIRVANA" and "NEVERMIND". | Substantially the Nevermind cover, including that cover's infant likeness. Quarantine. |
| `the-clash---london-calling.png` | 1288475 | Bassist smashing a guitar, pink "LONDON", green "CALLING", and "The Clash". | Substantially the London Calling cover and its photograph's composition, with a performer likeness. Quarantine. |
| `the-rolling-stones---let-it-bleed.png` | 1386373 | Layered cake on a record player with band figurines, labeled "ROLLING STONES" and "LET IT BLEED". | Substantially the Let It Bleed cover sculpture, with the band name. Quarantine. |
| `metallica---master-of-puppets.png` | 1659327 | Graveyard crosses on puppet strings, the Metallica logo, and "MASTER OF PUPPETS". | Substantially the real cover, with the band's logo. Quarantine. |
| `slipknot---slipknot.png` | 1722492 | Nine masked figures in red jumpsuits under the Slipknot logo. | Substantially the self-titled cover, with band masks and the logo. Quarantine. |
| `no-doubt---tragic-kingdom.png` | 1570516 | Orange-crate label with a blonde woman in a red dress, band members in the circle, "NO DOUBT", and "Tragic Kingdom". | Substantially the Tragic Kingdom cover, with performer likenesses. Quarantine. |
| `blondie---parallel-lines.png` | 1197579 | Six suited figures and a blonde woman in a white dress on black-and-white stripes, with the "Blondie" script and "PARALLEL LINES". | Substantially the Parallel Lines cover, with band likenesses. Quarantine. |
| `aqua---aquarium.png` | 1459931 | Four cartoon band members under "AQUA" / "AQUARIUM", plus "UNIVERSAL MUSIC PRESENTS" and an Aquascope badge. | Substantially the Aquarium cover, with likenesses and a label name. Quarantine. |
| `the-smashing-pumpkins---mellon-collie-and-the-infinite-sadness.png` | 1304473 | Woman riding a star, with the Smashing Pumpkins name and "Mellon Collie and the Infinite Sadness" lettering. | Substantially the Mellon Collie cover illustration. Quarantine. |
| `2pac---all-eyez-on-me.png` | 1294628 | Close portrait of Tupac Shakur with jewelry and arm tattoos, labeled "2PAC" and "all eyez on me". | Substantially the All Eyez on Me cover, with a performer likeness. Quarantine. |
| `robbie-williams---escapology.png` | 1650457 | Man hanging upside down from a rope above a skyline, labeled "Robbie Williams" and "Escapology". | Substantially the Escapology cover, with a performer likeness. Quarantine. |
| `limp-bizkit---significant-other.png` | 1893864 | Red-capped figure reaching toward the viewer, the Limp Bizkit flame logo, "significant other", and a Parental Advisory sticker. | Substantially the Significant Other cover, with a likeness, the band logo, and the advisory mark. Quarantine. |

## Manifest entries

Each entry pairs two of the files above and has no source block.

| Entry | Main | Imposter |
| --- | --- | --- |
| `albums-complete-01` | the Beatles - Sgt Peppers Lonely Hearts Club Band | the Beach Boys - Pet Sounds |
| `albums-complete-02` | the Beach Boys - Pet Sounds | the Beatles - Sgt Peppers Lonely Hearts Club Band |
| `albums-complete-03` | Blur - Parklife | Oasis - Definitely Maybe |
| `albums-complete-04` | Oasis - Definitely Maybe | Blur - Parklife |
| `albums-complete-05` | Radiohead - OK Computer | Nirvana - Nevermind |
| `albums-complete-06` | Nirvana - Nevermind | Radiohead - OK Computer |
| `albums-complete-07` | the Clash - London Calling | the Rolling Stones - Let It Bleed |
| `albums-complete-08` | the Rolling Stones - Let It Bleed | the Clash - London Calling |
| `albums-complete-09` | Metallica - Master of Puppets | Slipknot - Slipknot |
| `albums-complete-10` | Slipknot - Slipknot | Limp Bizkit - Significant Other |
| `albums-complete-11` | No Doubt - Tragic Kingdom | Blondie - Parallel Lines |
| `albums-complete-12` | Blondie - Parallel Lines | No Doubt - Tragic Kingdom |
| `albums-complete-13` | Aqua - Aquarium | Robbie Williams - Escapology |
| `albums-complete-14` | the Smashing Pumpkins - Mellon Collie and the Infinite Sadness | Radiohead - OK Computer |
| `albums-complete-15` | 2Pac - All Eyez on Me | Robbie Williams - Escapology |
| `albums-complete-16` | Robbie Williams - Escapology | 2Pac - All Eyez on Me |
| `albums-complete-17` | Limp Bizkit - Significant Other | Metallica - Master of Puppets |

## places-02 note

This audit file is for the album pack. The same Times Square photograph also shipped as `core-v1` `places-02-main.jpg` and `city-scenes-v1` `city-01-main.jpg`. Both copies were replaced. The matching umbrella file was kept in both packs and retitled, because the frame is the umbrella and the background lights are not the subject.
