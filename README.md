# Meridian Express

A flying star train in three.js with custom shaders: a locomotive and ten walkable coaches, each larger inside than out.

## Run (no internet needed)

- **Windows:** double-click `START-WINDOWS.bat`. Nothing to install. Keep the black window open while you play.
- **Mac / Linux:** run `sh start-mac-linux.sh`, then open http://localhost:5173. Uses Node or Python 3.
- **With Node 18+:** `node serve.mjs` (or `node serve.mjs 8080` for another port).

Extract the zip first. Opening `index.html` directly will not work, because browsers block module loading from `file://`. Everything, including three.js, fonts, models and music, is in this folder.

## Controls

| | |
|---|---|
| Outside | Drag to orbit, wheel to zoom, click a coach to focus it, C for cameras |
| Board / leave | F |
| Inside | WASD to walk, Shift to run, mouse to look, E to interact or stand up |
| Fly it yourself | Tab toggles autopilot. WASD steers, R / V throttle, Space brakes |
| Other | H whistle, L headlamp, N navigate, M mute, U hide interface |
| Garage | Sit in a car: WASD, Space handbrake, C cockpit view, H horn |

## Where things are

- `src/config.js`: train name, coaches, destinations, music
- `src/core/`: flight simulation, renderer, audio, asset loading
- `src/ext/`: hull (`train.js`), particle wake (`stream.js`), planets and sky (`space.js`)
- `src/int/coaches/`: one definition per coach
- `src/int/kit.js`: interior materials, windows, doors, vaulted shell

## Credits

- Furniture, props, plants and surface scans: Poly Haven, CC0
- Concept car: Khronos glTF Sample Assets "CarConcept", CC BY 4.0 (recoloured, licence plates removed)
- Music: Kevin MacLeod (incompetech.com), licensed under Creative Commons Attribution 4.0, https://creativecommons.org/licenses/by/4.0/
- Steam whistle: "WWS SteamWhistle", Wikimedia Commons, CC BY 4.0 (converted to MP3)
- Earth maps: three.js examples
- Fonts: Marcellus and Jost, SIL Open Font License
- three.js: MIT
