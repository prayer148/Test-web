# Mood Wallpaper

A minimalist local wallpaper studio for Windows. Choose a mood, preview an HD wallpaper from a curated source pool, play yoga, temple, spa, nature, or piano soundscapes, and apply the current mood image as your PC wallpaper.

## Run

```powershell
npm start
```

Then open:

```text
http://localhost:4173
```

## Notes

- `Set PC wallpaper` downloads the selected image to `Pictures\MoodWallpapers` and applies it with the Windows wallpaper API.
- The app uses a local Node server and plain HTML/CSS/JS. No npm dependencies are required.
