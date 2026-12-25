# MyTube61 preview QA runbook

Use this checklist before sharing a preview or production URL. Do not deploy Firebase Hosting or change Firestore/Storage rules as part of QA.

## 1. Local automated checks

```bash
npm test
npm run lint
npm run build
```

All three commands must finish with zero errors and zero warnings.

`npm test` covers the mocked YouTube player in `MainPlayer`: Play/Pause, Stop, clip-end advance, Skip/Prev, unavailable-clip skip, AirPlay tip dismiss, and TV Mode exit.

## 2. Preview URL checks

Point the Playwright script at any live or preview origin:

```bash
PREVIEW_URL=https://your-preview-host.example npm run qa:preview
```

Optional: `HOUR_ID=<publicHourId>` if the home catalog is empty.

The script checks mobile `390x844` and desktop `1280x800`:

- `/` loads the hero and public catalog
- `/hour?id=...` shows tracklist titles, YouTube thumbnails, Share, and Copy Link
- `/editor?id=...&play=1` loads guest watch mode and exercises Play/Pause, Stop, Skip/Prev, TV Mode enter/exit, and AirPlay tip open/close
- No horizontal overflow on mobile
- `/community`, `/terms`, `/privacy`, `/responsible-drinking`, `/robots.txt`, `/sitemap.xml`, and `/og-image.png` load

## 3. Manual iPhone Safari pass

On a real iPhone:

1. Open a public hour from `/hour` with **Play Power Hour**.
2. If autoplay is blocked, tap **Tap to Start Power Hour**.
3. Confirm Play becomes Pause, the countdown moves, Skip/Prev work, and Stop actually pauses audio.
4. Open the AirPlay tip, close it with `×`, then enter and exit TV Mode.
5. Confirm the phone does not dim during playback.

## 4. Share criteria

Share the preview only after local tests, lint, build, `qa:preview`, and the iPhone pass all succeed.
