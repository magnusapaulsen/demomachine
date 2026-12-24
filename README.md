# WarpDancer gadget demo

An interactive 3D demo of the gadget. Everything on the model can be pressed: the power button, the three cables, the lid and the mic. Drag to turn it.

There is no text on the screen until you press the mic. A part that breathes with light is the next one to press. The three dots under the conversation switch between the physiotherapist, the lawyer and the journalist.

The model is to scale (1 unit is 0.932 mm). The case is about 112 x 78 x 57 mm and fits around:

- an Nvidia Jetson T2000, about 87 x 50 mm. Nvidia has not published drawings yet, so its 15 mm height, connector and markings are assumptions
- a 60 x 60 x 10 mm fan, a heatsink, an M.2 2280 drive and a carrier board of about 104 x 71 mm
- an iPhone 18 Pro next to it, 150.0 x 71.9 x 8.75 mm

Open `index.html` in a browser. There is nothing to install or build.

- `index.html`: page and styles
- `app.js`: the demo itself. The sample conversations are at the top.
- `gadget.js`: the 3D model
- `vendor/three.js`: three.js 0.187.0 with OrbitControls, bundled into one file so that the page also works when opened directly from disk
- `svg-version.html`: the earlier SVG version, with the module choice and price estimates

To rebuild `vendor/three.js` with another version, put these two lines in `entry.js`:

```js
export * from 'three';
export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
```

Then run:

```sh
npm install three@0.187.0 esbuild
npx esbuild entry.js --bundle --minify --format=iife --global-name=THREE --legal-comments=inline --outfile=vendor/three.js
```
