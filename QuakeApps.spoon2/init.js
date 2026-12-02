"use strict"

const WINDOW_POLL_SECONDS = 0.1
const WINDOW_POLL_LIMIT = 100

const hotkeys = []
const pending = new Map()
let watching = false

const quake = module.exports = {
    apps: {},
    defaultWidth: 1,
    defaultHeight: 0.45,
    bindHotkeys,
    start,
    stop,
    toggle,
}

function fraction(value, defaultValue) {
    const number = Number(value)
    return Number.isFinite(number) && number > 0 ? Math.min(number, 1) : defaultValue
}

function windowFrame({ x, y, w, h }, cfg) {
    switch (cfg.placement) {
        case "fullScreen":
            return new HSRect(x, y, w, h)
        case "left":
            return new HSRect(x, y, Math.floor(w / 2), h)
        case "right": {
            const leftWidth = Math.floor(w / 2)
            return new HSRect(x + leftWidth, y, w - leftWidth, h)
        }
        case "middle": {
            const width = Math.floor(w * fraction(cfg.width, 0.6))
            return new HSRect(x + Math.floor((w - width) / 2), y, width, h)
        }
        case "topHalf":
            return new HSRect(x, y, w, Math.floor(h / 2))
        default: {
            const width = Math.floor(w * fraction(cfg.width, quake.defaultWidth))
            const height = Math.floor(h * fraction(cfg.height, quake.defaultHeight))
            const margin = Number(cfg.marginTop)
            return new HSRect(x + Math.floor((w - width) / 2), y + (Number.isFinite(margin) ? margin : 0), width, height)
        }
    }
}

function reportError(action, error) {
    console.error(`[QuakeApps] ${action}: ${error.message}`)
}

async function runHook(action, name, hook) {
    try {
        if (typeof hook === "function") {
            await hook()
        } else if (typeof hook === "string" && hook !== "") {
            const shell = hs.appinfo.environment.SHELL || "/bin/sh"
            await hs.task.runAsync(shell, ["-l", "-c", hook])
        }
    } catch (error) {
        reportError(`${action} ${name}`, error)
    }
}

function findApp(cfg) {
    return cfg.bundleID
        ? hs.application.matchingBundleID(cfg.bundleID)
        : hs.application.matchingName(cfg.app)
}

function matchesApp(cfg, app) {
    return cfg.bundleID ? cfg.bundleID === app.bundleID : cfg.app === app.name
}

function cancelShow(action) {
    pending.get(action)?.timer?.stop()
    pending.delete(action)
}

function placeWhenReady(action, request, remaining) {
    if (pending.get(action) !== request) return
    const { cfg } = request
    const app = findApp(cfg)
    const win = app && !app.isHidden ? app.mainWindow : null
    if (!win) {
        if (remaining > 0) {
            request.timer = hs.timer.doAfter(WINDOW_POLL_SECONDS, () => {
                placeWhenReady(action, request, remaining - 1)
            })
        } else {
            pending.delete(action)
            console.warn(`[QuakeApps] ${action}: no main window after 10 seconds`)
        }
        return
    }

    pending.delete(action)
    const namedScreen = cfg.screen && hs.screen.all().find(screen => screen.name === cfg.screen)
    const screen = namedScreen || win.screen || hs.screen.main()
    if (screen && !win.moveAndResize(windowFrame(screen.frame, cfg))) {
        console.warn(`[QuakeApps] ${action}: window rejected the requested frame`)
    }
    win.focus()
}

async function show(action, request) {
    const { cfg } = request
    try {
        if (cfg.bundleID) {
            if (!await hs.application.launchOrFocus(cfg.bundleID)) {
                throw new Error(`could not open ${cfg.bundleID}`)
            }
        } else {
            await hs.task.runAsync("/usr/bin/open", ["-a", cfg.app])
        }

        if (pending.get(action) === request) {
            placeWhenReady(action, request, WINDOW_POLL_LIMIT)
            void runHook(action, "onShow", cfg.onShow)
        }
    } catch (error) {
        if (pending.get(action) === request) pending.delete(action)
        reportError(action, error)
    }
}

function hide(action, cfg, app) {
    for (const [pendingAction, request] of pending) {
        if (matchesApp(request.cfg, app)) cancelShow(pendingAction)
    }
    app.hide()
    void runHook(action, "onHide", cfg.onHide)
}

function toggle(action) {
    const cfg = Object.hasOwn(quake.apps, action) ? quake.apps[action] : null
    if (!cfg) {
        hs.ui.alert(`QuakeApps: unknown action ${action}`).show()
        return quake
    }
    if (!cfg.bundleID && !cfg.app) {
        throw new Error(`[QuakeApps] ${action}: set bundleID or app`)
    }

    const app = findApp(cfg)
    if (app?.isActive && !app.isHidden) {
        hide(action, cfg, app)
    } else if (!pending.has(action)) {
        const request = { cfg, timer: null }
        pending.set(action, request)
        void show(action, request)
    }
    return quake
}

function onDeactivate(app) {
    if (!app?.isRunning || app.isHidden || app.isActive) return
    const match = Object.entries(quake.apps).find(([, cfg]) => matchesApp(cfg, app))
    if (!match) return
    const [action, cfg] = match
    if (cfg.autoHide !== false) hide(action, cfg, app)
}

function bindHotkeys() {
    for (const hotkey of hotkeys.splice(0)) hotkey.destroy()
    try {
        for (const [action, cfg] of Object.entries(quake.apps)) {
            if (!cfg.hotkey) continue
            const [mods, key] = cfg.hotkey
            const hotkey = hs.hotkey.bind(mods, key, () => toggle(action))
            if (!hotkey) throw new Error(`[QuakeApps] ${action}: could not bind ${[...mods, key].join("+")}`)
            hotkeys.push(hotkey)
        }
    } catch (error) {
        for (const hotkey of hotkeys.splice(0)) hotkey.destroy()
        throw error
    }
    return quake
}

function start() {
    stop()
    hs.application.on("didDeactivate", onDeactivate)
    watching = true
    try {
        return bindHotkeys()
    } catch (error) {
        stop()
        throw error
    }
}

function stop() {
    for (const hotkey of hotkeys.splice(0)) hotkey.destroy()
    if (watching) {
        hs.application.off("didDeactivate", onDeactivate)
        watching = false
    }
    for (const action of pending.keys()) cancelShow(action)
    return quake
}
