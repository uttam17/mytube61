# MyTube61 preview QA runbook

Use this checklist before sharing a preview or production URL. Do not deploy Firebase Hosting or change Firestore/Storage rules as part of QA.

Every layout bug or QA gap found on a preview should be added here so the next share cannot skip it.

## 1. Local automated checks

```bash
npm test
npm run lint
npm run build
npm run validate:seeded
```

All three commands must finish with zero errors and zero warnings.

`npm test` covers:

- Mocked YouTube player behavior in `MainPlayer`: Play/Pause, Stop, clip-end advance, Skip/Prev, unavailable-clip skip, AirPlay tip dismiss, and TV Mode exit
- `/hour` share-bar regression: `min-w-0` / wrapping / truncation classes so a long preview URL cannot push Copy Link off a 390px screen
- Bulk URL / ID / timestamp parsing, duplicate skipping, and 61-clip capping
- Playlist `list=` extraction from playlist and watch URLs
- Slot fill (`fill-empty` vs `replace`) including leftover imports
- Dead-clip validation state, progress, and unavailable slot indexes
- Catalog clip search filtering by title, channel, and hour name
- Catalog search hydrates missing Firestore titles/channels and exposes YouTube thumbnails
- Bulk paste counts a plain invalid line such as `not a youtube link` as 1 invalid entry while still extracting multiple URLs on one line
- Seeded catalog integrity: 30+ hours, unique IDs, 11-character YouTube IDs, real titles/channels, valid category slugs, and no empty hours
- Seeded + Firestore catalog merging without duplicate IDs
- Drink calculator math for players × duration × oz per sip
- Category slug lookup and `/power-hours/[slug]` filtering
- Power hour filter chips keep crawlable `/power-hours/<slug>` hrefs, filter by category, and reset with **All**
- Sip/beer counter math, sip size presets (Light 0.5 oz, Standard 1 oz, Heavy 1.5 oz, Water / NA), and milestone callouts at clips 15, 30, 45, 60, and 61
- YouTube title cleaner (`parseTrackForLyrics`) across common music video title formats
- AI Builder local prompt scoring, deduplication, and 61-clip capping, plus Gemini JSON validation that rejects unknown or hallucinated video IDs
- AI Builder era/genre priority: `"2000s college tailgate with hip-hop"` ranks 2000s / hip-hop catalog tracks ahead of 80s rock
- Lyrics panel docked layout keeps `min-h-[160px] max-h-[260px]` on the standard-view scroll body; TV Mode stays an overlay
- Standard-view Lyrics renders outside the player's overflow-hidden video/card so Play/Prev/Skip and Sips stay reachable

## 2. Preview URL checks

Point the Playwright script at any live or preview origin:

```bash
PREVIEW_URL=https://your-preview-host.example npm run qa:preview
```

Optional: `HOUR_ID=<publicHourId>` if you also want a Firestore hour checked. The home catalog now includes curated seeded hours even when Firestore is empty.

The script checks mobile `390x844` and desktop `1280x800`, plus extra Lyrics/Sips layout passes at `1280x720` and `1440x1000`:

- `/` loads the hero and public catalog after Firestore hour links appear
- `/hour?id=...` shows tracklist titles, YouTube thumbnails, Share, and Copy Link
- Mobile `/hour` at 390px: Play Power Hour, Share, Copy Link, and the share URL box must stay inside the viewport (`rect.right <= 390 + 1`). Do not rely on `documentElement.scrollWidth` alone — `overflow-x: hidden` can hide clipped controls
- `/editor` (new session, edit mode) shows **Bulk Add**, **Search**, **Check Clips**, and **AI Builder**. At 390px and 1280px those triggers must stay inside the viewport. Each panel opens and Escape closes it
- **AI Builder**: open the modal, generate a preview from a sample prompt such as `90s pop sing-alongs`, confirm real titles and thumbnails, confirm the mode badge reads **Local Verified Catalog** or **Gemini**, then Escape-close. The modal must stay inside the viewport at 390px and 1280px. Apply with **Fill empty slots** or **Replace from clip #1**
- Player **Sips** / Beer Counter toggle works in standard view and TV Mode, shows running sips and beer equivalents, and does not crowd or clip mobile controls
- Player **Lyrics** toggle works in standard view and TV Mode, closes with Escape or toggling off, never blocks Play/Skip, and does not overflow at 390px. Missing lyrics show “No lyrics found for this clip”
- At **1280x800** and **390x844**, with **both Sips and Lyrics open** in standard player view, the lyrics scroll body (`[data-testid="lyrics-scroll"]`) must have visible height `>= 120px` (`rect.height >= 120`) so desktop 1280x800 clipping cannot hide the lyric lines. TV Mode may keep the overlay layout
- With both Sips and Lyrics open at 1280×800 and 1280×720, Play/Prev/Skip and Sips controls remain unclipped and clickable while Lyrics stays >=120px tall. Standard-view Lyrics must render outside the player's `overflow-hidden` card (beside the player on desktop, below it on smaller screens) so those controls cannot be pushed out of bounds
- Bulk Paste: paste mixed YouTube URLs/IDs, confirm parsed / duplicate / invalid counts, then Fill empty slots vs Replace from clip #1
- Playlist Import: with `NEXT_PUBLIC_YOUTUBE_API_KEY` set, preview a `list=` URL and apply up to 61 items. Without a key, confirm the friendly note and **Switch to Bulk Paste**
- Clip Search: catalog search works with no API key and can Add a public-hour clip to the selected empty slot or next open slot. YouTube Search appears only when the API key is set; otherwise **Open YouTube Search** is offered
- Editor Search must show real song titles and compact YouTube thumbnails (`i.ytimg.com/vi/<id>/mqdefault.jpg`), not generic `Clip from ...` placeholders. On a public hour whose clips have no stored Firestore titles (for example Kyle's Bach), searching a song name such as `Metallica` or `Sandman` must match after noembed hydration
- Bulk Paste: a single invalid line `not a youtube link` must count as 1 invalid entry, not 4
- Check Clips: run the checker, confirm progress, DEAD badges on the filmstrip, and one-click **Remove** or **Jump to Slot**
- Desktop keyboard shortcuts (when not typing in an input): Space play/pause, ArrowRight next clip, ArrowLeft previous clip, `f` toggles TV Mode
- `/editor?id=...&play=1` loads guest watch mode and exercises Skip/Prev, TV Mode enter/exit, and AirPlay tip open/close. Guest watch mode hides Bulk Add / Search / Check Clips
- Stop must clear **POWER HOUR ACTIVE** and dismiss any **Tap to Start Power Hour** overlay
- Play/Pause is a pass only if **Pause** appears. If YouTube shows a datacenter bot check such as “Sign in to confirm you’re not a bot”, log that as **BLOCKED** rather than a silent pass
- No horizontal overflow or clipped off-screen controls
- `/community` shows curated hours and decade/genre filter pills; tapping **90s** still lists matching hours
- `/power-hours` lists the curated catalog with Play and Tracklist links
- `/power-hours` category chips keep real `/power-hours/<slug>` hrefs; wait until the chips are hydrated (`data-hydrated="true"`) before clicking **90s**, then confirm the hour grid narrows in place without a full reload, and **All** restores every curated hour
- `/power-hours/90s` (and the other category slugs) show unique intros, matching hours, the same in-place chips, and cross-links to `/rules`
- `/rules` shows standard / MyTube61 / Century Club variants, FAQ copy, responsible-drinking link, and a working drink calculator
- Seeded `/hour?id=seed-90s-hits` shows real titles, channels, `mqdefault` thumbnails, Share, Copy Link, and Play
- `/community`, `/terms`, `/privacy`, `/responsible-drinking`, `/rules`, `/power-hours`, `/robots.txt`, `/sitemap.xml`, and `/og-image.png` load

## 3. Manual iPhone Safari pass

Automated browsers often cannot play YouTube embeds from datacenter IPs. Real playback, Play-Pause, Stop-pauses-audio, and Wake Lock must be confirmed on iPhone Safari when YouTube gates the test runner.

On a real iPhone:

1. Open a public hour from `/hour` and confirm Copy Link is fully visible at phone width, even with a long preview URL.
2. Tap **Play Power Hour**.
3. If autoplay is blocked, tap **Tap to Start Power Hour**.
4. Confirm Play becomes Pause, the countdown moves, Skip/Prev work, and Stop actually pauses audio.
5. Open the AirPlay tip, close it with `×`, then enter and exit TV Mode.
6. Toggle **Sips** and **Lyrics** in standard view and TV Mode. Confirm the counter and lyrics panel stay usable at phone width, several lyric lines are visible with both panels open, and Escape closes lyrics.
7. Confirm the phone does not dim during playback.
8. In the editor, open **AI Builder**, generate a preview, and apply it if you are signed in to edit.

## 4. Share criteria

Share the preview only after local tests, lint, build, `qa:preview`, and the iPhone pass all succeed. Environment-blocked YouTube playback in `qa:preview` is not a substitute for the iPhone check.
