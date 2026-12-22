/* The 3D model of the gadget. Sizes are in the units of the SVG version (1 unit is about 0.93 mm).
   buildGadget() returns the parts, bottom to top, and the pieces that app.js moves or lights up. */
function buildGadget(T, accent) {
  const W = 134, D = 129, H = 68;      // case footprint and height
  const R = 11, WALL = 3;              // corner radius, wall thickness
  const SPLIT = 26, SEAM = 2;          // top of the tray, height of the light seam above it
  const FILLET = 5;                    // rounding of the top edge
  const POCKET = 29.4, POCKET_DEPTH = 5;
  const PI = Math.PI;

  /* ---------- helpers ---------- */
  // A rounded rectangle swept along a profile of [inset, y] points, with exact normals.
  function skin(w, d, r, profile) {
    const ring = [], pos = [], nor = [], idx = [], steps = 10;
    for (let c = 0; c < 4; c++) for (let i = 0; i <= steps; i++) {
      const a = (c + i / steps) * PI / 2;
      const sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1;
      ring.push([sx * (w / 2 - r), sz * (d / 2 - r), Math.cos(a), Math.sin(a)]);
    }
    const n = ring.length;
    profile.forEach(([inset, y], j) => {
      const a = profile[Math.max(0, j - 1)], b = profile[Math.min(profile.length - 1, j + 1)];
      let out = b[1] - a[1], up = b[0] - a[0];
      const len = Math.hypot(out, up); out /= len; up /= len;
      ring.forEach(([cx, cz, nx, nz]) => {
        pos.push(cx + (r - inset) * nx, y, cz + (r - inset) * nz);
        nor.push(nx * out, up, nz * out);
      });
    });
    for (let j = 0; j < profile.length - 1; j++) for (let k = 0; k < n; k++) {
      const a = j * n + k, b = j * n + (k + 1) % n;
      idx.push(a, a + n, b, b, a + n, b + n);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  }
  // Quarter-circle profile points, from vertical wall to flat top (or the reverse at the bottom).
  const topFillet = (y, f, i0 = 0) => Array.from({ length: 9 }, (_, i) => {
    const a = i / 8 * PI / 2; return [i0 + f * (1 - Math.cos(a)), y - f + f * Math.sin(a)];
  });
  const bottomFillet = f => Array.from({ length: 7 }, (_, i) => {
    const a = i / 6 * PI / 2; return [f * (1 - Math.sin(a)), f * (1 - Math.cos(a))];
  });
  function rounded(P, w, h, r, x = 0, y = 0) {
    const p = new P(), a = w / 2, b = h / 2;
    p.moveTo(x - a + r, y - b);
    p.lineTo(x + a - r, y - b); p.absarc(x + a - r, y - b + r, r, -PI / 2, 0, false);
    p.lineTo(x + a, y + b - r); p.absarc(x + a - r, y + b - r, r, 0, PI / 2, false);
    p.lineTo(x - a + r, y + b); p.absarc(x - a + r, y + b - r, r, PI / 2, PI, false);
    p.lineTo(x - a, y - b + r); p.absarc(x - a + r, y - b + r, r, PI, PI * 1.5, false);
    return p;
  }
  const circle = (P, r) => { const p = new P(); p.absarc(0, 0, r, 0, PI * 2, false); return p; };
  const flat = (shape, y) => new T.ShapeGeometry(shape, 32).rotateX(-PI / 2).translate(0, y, 0);
  const slab = (shape, y, h) => new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 32 }).rotateX(-PI / 2).translate(0, y, 0);
  const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z);

  /* ---------- parts and materials ---------- */
  const parts = [];
  // Every part has its own materials, so that one part can be dimmed on its own.
  function part(key, lift) {
    const group = new T.Group(), mats = {};
    const p = {
      key, lift, group, dim: 1, mats: [],
      mat(name, color, roughness, metalness = 0) {
        if (!mats[name]) {
          mats[name] = new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
          p.mats.push({ m: mats[name], base: mats[name].color.clone() });
        }
        return mats[name];
      },
      add(geometry, material, shadow = true) {
        const mesh = new T.Mesh(geometry, material);
        mesh.castShadow = shadow; mesh.receiveShadow = true;
        mesh.userData.part = key; group.add(mesh); return mesh;
      }
    };
    parts.push(p);
    return p;
  }
  const shell = p => p.mat('shell', '#2a2c30', .5, .25);
  const dark = p => p.mat('dark', '#060607', .8);
  const metal = p => p.mat('metal', '#b9bec6', .32, 1);
  const pcb = p => p.mat('pcb', '#0d3322', .55, .1);
  const chip = p => p.mat('chip', '#17191c', .45, .1);
  const gold = p => p.mat('gold', '#c99a3a', .35, 1);
  const seamMat = new T.MeshBasicMaterial({ color: accent, toneMapped: false });
  const buttonMat = new T.MeshBasicMaterial({ color: accent, toneMapped: false });

  /* ---------- tray ---------- */
  const base = part('base', 0);
  base.add(skin(W, D, R, [...bottomFillet(3), [0, SPLIT]]), shell(base));
  base.add(skin(W - 2 * WALL, D - 2 * WALL, R - WALL, [[0, 4], [0, SPLIT]]), shell(base));
  base.add(flat(rounded(T.Shape, W - 2 * WALL, D - 2 * WALL, R - WALL), 4), shell(base));
  const rim = rounded(T.Shape, W, D, R); rim.holes.push(rounded(T.Path, W - 2 * WALL, D - 2 * WALL, R - WALL));
  base.add(flat(rim, SPLIT), shell(base));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => base.add(new T.CylinderGeometry(2.6, 2.6, 8, 20).translate(x * 55, 8, z * 52), metal(base)));
  // light seam, set back a little so that it reads as a gap
  base.add(skin(W - .6, D - .6, R - .3, [[0, SPLIT], [0, SPLIT + SEAM]]), seamMat, false);
  // power button on the front
  const button = new T.Group(); button.position.set(W / 2 - 17, 13.5, D / 2);
  const cap = new T.Mesh(new T.CylinderGeometry(4.4, 4.6, 1.2, 40).rotateX(PI / 2), base.mat('cap', '#33363b', .4, .4));
  const halo = new T.Mesh(new T.RingGeometry(2.1, 2.7, 40).translate(0, 0, .65), buttonMat);
  // invisible and larger than the button, so that it is easy to press
  const reach = new T.Mesh(new T.CylinderGeometry(9, 9, 3, 16).rotateX(PI / 2)); reach.visible = false;
  [cap, halo, reach].forEach(m => { m.userData.part = 'button'; button.add(m); });
  base.group.add(button);
  // ports on the right: power, laptop, mic (USB-C), mic (USB-A), as [z, width, height]
  const PORTS = { power: [-42, 9, 3.6], laptop: [-17, 9, 3.6], spare: [8, 9, 3.6], mic: [35, 13, 6] };
  Object.values(PORTS).forEach(([z, w, h]) => {
    const r = h > 5 ? .6 : h / 2 - .05, x = W / 2;
    const ring = rounded(T.Shape, w + 1.4, h + 1.4, r + .6);
    base.add(new T.ShapeGeometry(ring).rotateY(PI / 2).translate(x + .08, 14, z), metal(base), false);
    base.add(new T.ShapeGeometry(rounded(T.Shape, w, h, r)).rotateY(PI / 2).translate(x + .16, 14, z), dark(base), false);
  });
  // names printed above the ports
  const portCanvas = document.createElement('canvas'); portCanvas.width = 2048; portCanvas.height = 96;
  {
    const c = portCanvas.getContext('2d'); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '600 62px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    [['Power', 'power'], ['Laptop', 'laptop'], ['Mic', 'spare'], ['Mic', 'mic']].forEach(([t, k]) => c.fillText(t, (.5 - PORTS[k][0] / 108) * 2048, 50));
  }
  const portTexture = new T.CanvasTexture(portCanvas); portTexture.anisotropy = 8; portTexture.colorSpace = T.SRGBColorSpace;
  const portNames = new T.Mesh(new T.PlaneGeometry(108, 108 * 96 / 2048).rotateY(PI / 2), new T.MeshBasicMaterial({ map: portTexture, transparent: true, opacity: .62, depthWrite: false }));
  portNames.position.set(W / 2 + .1, 21.8, 0); portNames.userData.part = 'base'; base.group.add(portNames);

  /* ---------- storage ---------- */
  const ssd = part('ssd', 34);
  ssd.add(box(80, 1.2, 22, 0, 7, -8), pcb(ssd));
  [[-25, 22], [5, 16], [27, 14]].forEach(([x, w]) => ssd.add(box(w, 1.8, 16, x, 8.2, -8), chip(ssd)));
  ssd.add(box(3.4, 1.35, 20, 38.4, 7, -8), gold(ssd));

  /* ---------- main board ---------- */
  const board = part('board', 78);
  const plate = rounded(T.Shape, 122, 117, 5);
  [[-55, -52], [55, -52], [-55, 52], [55, 52]].forEach(([x, y]) => { const h = new T.Path(); h.absarc(x, y, 1.8, 0, PI * 2, true); plate.holes.push(h); });
  board.add(slab(plate, 12, 2.4), pcb(board));
  board.add(box(70, 2, 24, -8, 14.4, 12), chip(board));
  for (let r = 0; r < 5; r++) board.add(box(64, .3, 1.3, -8, 16.4, 4 + r * 4), gold(board), false);
  [[34, -48], [20, -48]].forEach(([x, z]) => board.add(box(10, 5, 10, x, 14.4, z), metal(board)));
  [[4, -48, 10, 8], [-10, -48, 7, 7], [36, 8, 8, 14], [-52, 20, 8, 12], [-52, 38, 7, 7], [-20, 46, 14, 8], [12, 46, 10, 6], [30, 47, 6, 6]].forEach(([x, z, w, d]) => board.add(box(w, 1.8, d, x, 14.4, z), chip(board)));
  board.add(new T.CylinderGeometry(6, 6, 2.6, 40).translate(-51, 15.7, -12), metal(board));
  Object.values(PORTS).forEach(([z, w, h]) => board.add(box(13, h, w, 54.5, 14.4, z), metal(board)));

  /* ---------- computer ---------- */
  const module = part('module', 114);
  module.add(box(94, 2, 100, 0, 17, 0), pcb(module));
  module.add(slab(rounded(T.Shape, 90, 96, 3), 19, 11.4), metal(module));
  const etched = rounded(T.Shape, 58, 58, 5); etched.holes.push(rounded(T.Path, 56.6, 56.6, 4.4));
  module.add(flat(etched, 30.5), module.mat('etched', '#6c7178', .6, 1), false);

  /* ---------- heatsink ---------- */
  const heatsink = part('heatsink', 150);
  const fin = heatsink.mat('fin', '#9a9fa7', .42, .75);
  heatsink.add(box(88, 3, 94, 0, 31, 0), fin);
  for (let i = 0; i < 20; i++) heatsink.add(box(1.4, 10, 94, -42.75 + i * 4.5, 34, 0), fin);

  /* ---------- fan ---------- */
  const fan = part('fan', 188);
  const frame = rounded(T.Shape, 74, 74, 6); frame.holes.push(circle(T.Path, 32));
  fan.add(slab(frame, 45, 10), fan.mat('frame', '#1c1e21', .5));
  const rotor = new T.Group(); rotor.position.y = 50; fan.group.add(rotor);
  const bladeMat = fan.mat('blade', '#3a3e44', .4);
  const blade = new T.Shape();
  blade.moveTo(9, -3); blade.quadraticCurveTo(20, -4, 30, 4); blade.lineTo(28.5, 9.5); blade.quadraticCurveTo(18, 3, 9, 4);
  for (let i = 0; i < 11; i++) {
    const m = new T.Mesh(new T.ExtrudeGeometry(blade, { depth: 1, bevelEnabled: false }).rotateX(-PI / 2 + .22), bladeMat);
    m.rotation.y = i / 11 * PI * 2; m.castShadow = true; m.userData.part = 'fan'; rotor.add(m);
  }
  const hub = new T.Mesh(new T.CylinderGeometry(11, 11, 8, 48), chip(fan)); hub.userData.part = 'fan'; hub.castShadow = true; rotor.add(hub);
  [[-1, 0], [1, 0], [0, 1]].forEach(([x, z]) => fan.add(box(x ? 24 : 2.4, 1.4, z ? 24 : 2.4, x * 22, 45, z * 22), chip(fan)));

  /* ---------- lid ---------- */
  const lid = part('lid', 250);
  const y0 = SPLIT + SEAM, y1 = H - FILLET;
  lid.add(skin(W, D, R, topFillet(H, FILLET)), shell(lid));
  const cover = rounded(T.Shape, W - 2 * FILLET, D - 2 * FILLET, R - FILLET); cover.holes.push(circle(T.Path, POCKET + 1));
  lid.add(flat(cover, H), shell(lid));
  // walls with real vent slots, so that you can see into the box
  const wall = (len, turn, dist, vents) => {
    const s = new T.Shape();
    s.moveTo(-len / 2, y0); s.lineTo(len / 2, y0); s.lineTo(len / 2, y1); s.lineTo(-len / 2, y1); s.closePath();
    const count = vents ? Math.floor((len - 8) / 4.6) : 0;
    for (let i = 0; i < count; i++) s.holes.push(rounded(T.Path, 2.3, 17, 1.14, (i - (count - 1) / 2) * 4.6, 42));
    lid.add(new T.ExtrudeGeometry(s, { depth: WALL, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, dist - WALL).rotateY(turn), shell(lid));
  };
  wall(W - 2 * R, 0, D / 2, false); wall(W - 2 * R, PI, D / 2, true);
  wall(D - 2 * R, PI / 2, W / 2, true); wall(D - 2 * R, -PI / 2, W / 2, true);
  [[1, 1, 0], [1, -1, PI / 2], [-1, -1, PI], [-1, 1, -PI / 2]].forEach(([x, z, a]) =>
    lid.add(new T.CylinderGeometry(R, R, y1 - y0, 10, 1, true, a, PI / 2).translate(x * (W / 2 - R), (y0 + y1) / 2, z * (D / 2 - R)), shell(lid)));
  // pocket that holds the mic, with slots over the fan
  const edge = [[POCKET, H - POCKET_DEPTH], [POCKET, H - 1]];
  for (let i = 1; i <= 5; i++) { const a = i / 5 * PI / 2; edge.push([POCKET + 1 - Math.cos(a), H - 1 + Math.sin(a)]); }
  lid.add(new T.LatheGeometry(edge.map(p => new T.Vector2(...p)), 96), shell(lid));
  const floor = circle(T.Shape, POCKET);
  for (let i = -4; i <= 4; i++) { const y = i * 5, w = 2 * Math.sqrt(25 * 25 - y * y); floor.holes.push(rounded(T.Path, w, 2.2, 1.09, 0, y)); }
  lid.add(slab(floor, H - POCKET_DEPTH - 1.5, 1.5).rotateY(PI / 4), shell(lid));
  // wordmark on the front
  const wordCanvas = document.createElement('canvas'); wordCanvas.width = 1024; wordCanvas.height = 128;
  const wordTexture = new T.CanvasTexture(wordCanvas); wordTexture.anisotropy = 8; wordTexture.colorSpace = T.SRGBColorSpace;
  const drawWord = () => {
    const c = wordCanvas.getContext('2d'); c.clearRect(0, 0, 1024, 128);
    c.fillStyle = '#fff'; c.font = '600 84px Lora, Georgia, serif'; c.textBaseline = 'middle'; c.letterSpacing = '3px';
    c.fillText('WarpDancer', 4, 66); wordTexture.needsUpdate = true;
  };
  drawWord();
  const word = new T.Mesh(new T.PlaneGeometry(64, 8), new T.MeshBasicMaterial({ map: wordTexture, transparent: true, opacity: .8, depthWrite: false }));
  word.position.set(-W / 2 + R + 34, 51, D / 2 + .1); word.userData.part = 'lid'; lid.group.add(word);

  /* ---------- mic ---------- */
  const mic = part('mic', 306);
  const MR = 27, MH = 12, body = new T.Group();
  mic.group.add(body);
  const micAdd = (g, m, shadow = true) => { const mesh = mic.add(g, m, shadow); body.add(mesh); return mesh; };
  const side = [[0, 0], [MR - 1.5, 0], [MR, 1.5], [MR, MH - 2.5]];
  for (let i = 1; i <= 7; i++) { const a = i / 7 * PI / 2; side.push([MR - 2.5 + 2.5 * Math.cos(a), MH - 2.5 + 2.5 * Math.sin(a)]); }
  micAdd(new T.LatheGeometry(side.map(p => new T.Vector2(...p)), 96), shell(mic));
  micAdd(flat(circle(T.Shape, MR - 2.5), MH), shell(mic));
  // grille
  const holes = [];
  for (let ring = 0; ring < 5; ring++) { const r = 9.6 + ring * 2.35, n = Math.round(r * 2.55); for (let i = 0; i < n; i++) holes.push([r * Math.cos(i / n * 2 * PI), r * Math.sin(i / n * 2 * PI)]); }
  const grille = new T.InstancedMesh(new T.CircleGeometry(.68, 12).rotateX(-PI / 2), dark(mic), holes.length);
  const mx = new T.Matrix4(); holes.forEach(([x, z], i) => grille.setMatrixAt(i, mx.makeTranslation(x, MH + .06, z)));
  body.add(grille);
  micAdd(new T.CylinderGeometry(6, 6.2, .8, 64).translate(0, MH + .3, 0), mic.mat('key', '#383b41', .38, .4), false);
  // light ring: separate segments that follow the voice
  const LIGHTS = 72, lightGeo = new T.RingGeometry(21.9, 23, 3, 1, 0, 2 * PI / LIGHTS * .72).rotateX(-PI / 2).translate(0, MH + .08, 0);
  const lights = new T.InstancedMesh(lightGeo, new T.MeshBasicMaterial({ toneMapped: false }), LIGHTS);
  for (let i = 0; i < LIGHTS; i++) { lights.setMatrixAt(i, mx.makeRotationY(i / LIGHTS * 2 * PI)); lights.setColorAt(i, new T.Color('#222')); }
  body.add(lights);
  const dot = new T.Mesh(new T.CircleGeometry(1.1, 24).rotateX(-PI / 2).translate(0, MH + .75, 0), new T.MeshBasicMaterial({ toneMapped: false }));
  body.add(dot);
  body.traverse(o => { o.userData.part = 'mic'; });

  /* ---------- a phone, for scale: about 150 x 72 x 8 mm ---------- */
  const phone = new T.Group(), phoneMats = [];
  {
    const L = 160.5, B = 76.7, h = 8.9, r = 15;
    const mat = (color, roughness, metalness) => { const m = new T.MeshStandardMaterial({ color, roughness, metalness }); phoneMats.push(m); return m; };
    const put = (g, m) => { const mesh = new T.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.part = 'phone'; phone.add(mesh); };
    const frameMat = mat('#8d9096', .34, .9), glass = mat('#85888e', .4, .1), lensRing = mat('#8f9298', .25, 1), lens = mat('#07080c', .12, .2), flash = mat('#f3ecd9', .5, 0), iris = mat('#1b2440', .1, .6);
    put(skin(L, B, r, [...bottomFillet(1.8), ...topFillet(h, 1.8)]), frameMat);
    put(flat(rounded(T.Shape, L - 3.6, B - 3.6, r - 1.8), h), glass);
    const cx = -L / 2 + 25, cz = -B / 2 + 25, top = h + 1.9;
    put(skin(41, 41, 11, [[0, h], ...topFillet(top, .9)]).translate(cx, 0, cz), glass);
    put(flat(rounded(T.Shape, 39.2, 39.2, 10.1), top).translate(cx, 0, cz), glass);
    [[-9, 9.5], [-9, -9.5], [8.5, 0]].forEach(([x, z]) => {
      put(new T.CylinderGeometry(8, 8.2, 1.8, 48).translate(cx + x, top + .9, cz + z), lensRing);
      put(new T.CylinderGeometry(6.8, 6.8, .2, 48).translate(cx + x, top + 1.9, cz + z), lens);
      put(new T.CylinderGeometry(2.6, 2.6, .1, 32).translate(cx + x, top + 2.05, cz + z), iris);
    });
    put(new T.CylinderGeometry(2.6, 2.6, .3, 24).translate(cx + 11, top + .1, cz - 14), flash);
  }

  return {
    W, D, H, parts, rotor, button, phone, phoneMats, body, lights, dot, seamMat, buttonMat, PORTS, drawWord,
    micHeight: MH, micRadius: MR, micDock: H - POCKET_DEPTH
  };
}
