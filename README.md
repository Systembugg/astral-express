# Meridian Express

A flying star train in three.js with custom shaders: a locomotive and thirteen walkable coaches, each larger inside than out.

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
| Inside | WASD to walk, Shift to run, mouse to look, E to interact |
| Stand up, leave a car, stop playing | Q (or the button at the bottom of the screen) |
| Boost | Hold Shift outside or at the helm. B keeps it on |
| Warp | J jumps straight to the next world. N opens the star chart to choose one |
| Station | G docks, and G again departs |
| Fly it yourself | Tab toggles autopilot. WASD steers, R / V throttle, Space brakes |
| Other | H whistle, L headlamp, M mute, U hide interface |
| Garage | Sit in a car: WASD, Space handbrake, C cockpit view, H horn, Q to step out |

## Where things are

- `src/config.js`: train name, coaches, destinations, music
- `src/core/`: flight simulation, renderer, audio, asset loading
- `src/ext/`: hull (`train.js`), particle wake (`stream.js`), planets, sky and warp (`space.js`), the terminus (`station.js`)
- `src/int/coaches/`: one definition per coach
- `assets/windows/`: photographs of each finished coach, taken through its own windows and shown on the outside of the train. After changing a room, open `?dev`, run `await A.shoot(index)` in the console and save the result as `<coach id>.webp`
- `src/int/kit.js`: interior materials, windows, doors, vaulted shell

## Credits

- Furniture, props, plants and surface scans: Poly Haven, CC0
- Concept car: Khronos glTF Sample Assets "CarConcept", CC BY 4.0 (recoloured, licence plates removed)
- Music: Kevin MacLeod (incompetech.com), licensed under Creative Commons Attribution 4.0, https://creativecommons.org/licenses/by/4.0/
- Steam whistle: "WWS SteamWhistle", Wikimedia Commons, CC BY 4.0 (converted to MP3)
- Train running sound: "Train passing by in the Wirikuta Desert", Wikimedia Commons, CC0
- Earth maps: three.js examples
- Fonts: Marcellus and Jost, SIL Open Font License
- three.js: MIT
