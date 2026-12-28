# TommyFlex Media

A personal media center app for Windows. One window for your movies, TV
shows, live TV, and game library — with your games launching through the
emulators you already use.

This is a hobby project, built for fun and shared as-is.

## What it does

- **Movies & TV Shows** — browse your own video folders with real posters,
  collections, genres, and studio/network pages. Built-in player with
  subtitles (English auto-on), skip intro, next episode, audio/track
  selection, and a pop-out player.
- **Live TV** — a cable-box style channel guide built from your own media,
  with smaller on-screen controls.
- **Games** — your game library organized system-first (NES, SNES, Genesis,
  PlayStation, Xbox, Switch, and many more), with box art, cases that open
  to show each system's cartridge/disc/card, and game detail pages with
  info and screenshots. Each system launches through **your own emulator**
  install — you set the emulator executable and launch arguments per
  system.
- **More sections** — Music, Music Videos, Audiobooks, Podcasts, Books,
  Gallery, and Verticals, each of which you can show or hide in Settings.
- **Themes** — gray/black by default (no purple), with more themes in
  Settings.

Nothing in your libraries is moved, renamed, or deleted — the app only
reads and scans the folders you point it at.

## Getting started

### Run from source

Requires Python 3.12 on Windows.

```
python tommyflex_media.py
```

The app uses [pywebview](https://pywebview.flowrl.com/) (WebView2) for its
window and `ffmpeg` for poster frames and playback helpers — make sure
ffmpeg is available on your PATH or next to the app.

### First run — point it at your stuff

The app ships with an **empty library**. Open **Settings** and set:

- Your **Movies** and **TV Shows** folders
- Your **Games** folder (scanned recursively; each system's folder is
  picked up as its own system)
- Folders for any of the extra sections you want to use
- The **emulator executable and launch arguments** for each game system
  you want to launch games with

Then let it scan — posters and box art are fetched and cached locally in
the app's data folder.

## Notes

- Windows only.
- The local server the UI runs on binds to 127.0.0.1 only; nothing is
  exposed on your network by default.
- Optional phone/Fire Stick companion apps connect over your home network
  only, with the host enabled in Settings.

## License

MIT — see [LICENSE](LICENSE).
