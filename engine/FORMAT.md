# Engine format, version 1 (first draft, not frozen)

## Angles
+Z is yaw 0 (pano centre), +Y is up. Positive yaw turns right (toward -X), positive pitch looks up.
Positions are unit vectors in memory. Scene files on disk are unchanged (yaw/pitch degrees).

## Scene
    { version, id, title, description, bearing, pano, markers[] }
    pano   { url, crop|null, levels[] }        no levels = single image
    crop   { x, y, width, height, fullWidth, fullHeight }
    level  { width, height, cols, rows, pattern, populated|null }
    marker { id, dir, distance, rotation, scale, visual{type,variant,text}, actions[], arrival|null }

distance, rotation and scale are defaults; nothing saves them yet.

## Renderer contract (proposed)
    load(pano)               -> Promise, resolves when drawn (tiled: base + tiles in view)
    setView({yaw,pitch,fov})
    putMarker(marker, state) add, or update in place by id. state {visible, highlighted} is never saved
    removeMarker(id)
    onInput(handler)         reports drag, zoom and marker select

The engine owns timing, fades and hops. Renderers only draw and report input.
