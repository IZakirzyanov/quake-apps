# QuakeApps

Turn macOS apps into Quake-style drop-downs. Press a
hotkey to open or focus the app and position its window. Press it again to
hide the app. By default, switching to another app also hides it.

## Quick start

Requires [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2/releases)
1.0.0-beta.5 or newer and Accessibility permission for Hammerspoon 2 in
**System Settings → Privacy & Security → Accessibility**.

Add this to your Hammerspoon 2 `init.js` (usually
`~/.config/Hammerspoon2/init.js`), then choose **Reload Config** from the
Hammerspoon menu. Press **⌃⌥T** for Terminal.

```js
hs.spoons.use("QuakeApps", {
    source: "IZakirzyanov/quake-apps",
    ref: "v0.2.0",
    config: {
        apps: {
            terminal: {
                bundleID: "com.apple.Terminal",
                hotkey: [["ctrl", "alt"], "t"],
                placement: "topHalf",
            },
        },
    },
    start: true,
}).catch(error => console.error(`QuakeApps: ${error.message}`))
```

Add entries under `config.apps` to give other apps their own shortcuts and
placements. For example, this entry makes **⌃⌥S** summon a centered Safari window
that stays visible when you switch away.

```js
safari: {
    app: "Safari",
    hotkey: [["ctrl", "alt"], "s"],
    placement: "middle",
    autoHide: false,
},
```

## Configuration

| App option | Behavior |
| --- | --- |
| `bundleID` or `app` | Select an app by bundle ID or display name. The bundle ID takes precedence. |
| `hotkey` | A `[modifiers, key]` pair. Omit it if you plan to call `toggle()` yourself. |
| `placement` | `topHalf`, `middle`, `fullScreen`, `left`, or `right`. Omit it for a window centered horizontally at the top. |
| `width`, `height` | Fractions of the usable display area for the default placement. `middle` uses `width` only and defaults to 60% width and full height. |
| `marginTop` | Top offset in points for the default placement. Defaults to zero. |
| `screen` | Display name. If omitted or unavailable, QuakeApps uses the window's display, then the main display. |
| `autoHide` | Defaults to `true`. Set to `false` to keep the app visible when you switch away. |
| `onShow`, `onHide` | Optional JavaScript functions or login-shell command strings. `onShow` runs once the app opens or activates, possibly before its window appears. `onHide` runs when QuakeApps hides the app. |

`config.defaultWidth` and `config.defaultHeight` set the default placement's
dimensions across all apps. They default to `1` and `0.45`, respectively.
`fullScreen` fills the usable display area. App window-size limits still apply.
QuakeApps waits up to 10 seconds
for an app's main window to appear.

Use `hs.spoons.QuakeApps.toggle("terminal")` to trigger an action from your
config. `stop()` unbinds the shortcuts, disables auto-hide, and cancels pending
window placement. Call `start()` to apply updated shortcut settings.

## Manual installation

Download `QuakeApps.spoon2.zip` from the [latest release](https://github.com/IZakirzyanov/quake-apps/releases/latest),
unzip it, then double-click `QuakeApps.spoon2`. Use the same configuration from
Quick start and reload Hammerspoon. The installed copy will be used on reload.

## License

[MIT](LICENSE)
