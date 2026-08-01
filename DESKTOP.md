# Asset Finder Desktop

This is a lightweight Electron shell for the existing Asset Finder web app.

## Run locally

```bash
npm install
npm run desktop
```

## Build a Windows app

```bash
npm run desktop:dist:win
```

The desktop app keeps the same UI as the website, with a few desktop conveniences:

- close button hides the app to the tray instead of quitting;
- tray icon can show, hide, pin “Always on Top”, or quit;
- `Ctrl + Alt + A` toggles the window;
- copy buttons use a desktop clipboard bridge inside Electron, while the website keeps using the browser clipboard.

For the most reliable Windows installer build, run the Windows build command on Windows or in a Windows GitHub Actions runner.
