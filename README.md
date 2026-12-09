# Dream Music Studio

A walkable 3D room (Three.js + Vite) holding all of my gear: the Steinway grand
from [steinway-blender](https://github.com/TriMPham98/steinway-blender), five
electrics and the bass on a walnut slat wall, the acoustics on stands, the uke,
the Hot Rod Deluxe IV, and the pedalboard wired up in signal-chain order.

```sh
npm install
npm run dev   # first run downloads the Steinway GLB (~50 MB) and compresses it to ~17 MB
```

- Drag to orbit, scroll to zoom, WASD/arrow keys to walk (Q/E for down/up).
- Click any piece of gear, or pick it from the list, to fly to it.
- Steinway → **Play piano**: `Z`–`/` and `Q`–`]` are two octaves, ←/→ shift the octave,
  Space is the sustain pedal and Shift plays louder. You can also click the keys. Click the lid to open or close it.

`src/steinway/` is vendored from steinway-blender: model repair, key/hammer
animation, lid rig and sampled-grand audio. The guitars, amp and pedals are
procedural (`src/guitars.js`, `src/gear.js`).
