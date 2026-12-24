/* The 3D model of the gadget. Lengths are in units of 0.932 mm; use MM to convert from mm.
   buildGadget() returns the parts, bottom to top, and the pieces that app.js moves or lights up. */
function buildGadget(T, accent) {
  const MM = 1 / .932;
  // The case fits around a Jetson T2000 (about 87 x 50 mm), its ports, a 60 mm fan and the mic:
  // about 112 x 78 x 57 mm. The height of the T2000 is not published yet, so 15 mm is assumed, as on the larger T4000.
  const W = 120, D = 84, H = 61;       // case footprint and height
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
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => base.add(new T.CylinderGeometry(2.7, 2.7, 8, 6).translate(x * 51.5, 8, z * 33.5), gold(base)));
  // light seam, set back a little so that it reads as a gap
  base.add(skin(W - .6, D - .6, R - .3, [[0, SPLIT], [0, SPLIT + SEAM]]), seamMat, false);
  // power button on the front
  const button = new T.Group(); button.position.set(W / 2 - 16, 13.5, D / 2);
  const cap = new T.Mesh(new T.CylinderGeometry(4.4, 4.6, 1.2, 40).rotateX(PI / 2), base.mat('cap', '#33363b', .4, .4));
  const halo = new T.Mesh(new T.RingGeometry(2.1, 2.7, 40).translate(0, 0, .65), buttonMat);
  // invisible and larger than the button, so that it is easy to press
  const reach = new T.Mesh(new T.CylinderGeometry(9, 9, 3, 16).rotateX(PI / 2)); reach.visible = false;
  [cap, halo, reach].forEach(m => { m.userData.part = 'button'; button.add(m); });
  base.group.add(button);
  // ports on the right: power, laptop, mic (USB-C), mic (USB-A), as [z, width, height, y]
  const PORTS = { power: [-28, 9, 3.6, 15.9], laptop: [-12, 9, 3.6, 15.9], spare: [4, 9, 3.6, 15.9], mic: [22, 13.4, 5.5, 16.9] };
  Object.values(PORTS).forEach(([z, w, h, y]) => {
    const r = h > 5 ? .6 : h / 2 - .05, x = W / 2;
    const ring = rounded(T.Shape, w + 1.4, h + 1.4, r + .6);
    base.add(new T.ShapeGeometry(ring).rotateY(PI / 2).translate(x + .08, y, z), metal(base), false);
    base.add(new T.ShapeGeometry(rounded(T.Shape, w, h, r)).rotateY(PI / 2).translate(x + .16, y, z), dark(base), false);
  });

  /* ---------- details shared by the parts ---------- */
  // A flat print (circuit board, sticker, engraving) drawn on a canvas. draw() works in model units, centred.
  function print(p, w, d, x, y, z, draw, { roughness = .6, metalness = 0, transparent = false } = {}) {
    const k = Math.min(16, 2048 / Math.max(w, d)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(d * k);
    const g = c.getContext('2d'); g.scale(k, k); g.translate(w / 2, d / 2); draw(g);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const m = new T.MeshStandardMaterial({ map, roughness, metalness, transparent, depthWrite: !transparent });
    p.mats.push({ m, base: m.color.clone() });
    return p.add(new T.PlaneGeometry(w, d).rotateX(-PI / 2).translate(x, y, z), m, false);
  }
  // Many copies of one shape, as [x, y, z, turn]
  const spot = new T.Matrix4(), turnM = new T.Matrix4();
  function many(p, geometry, material, places) {
    const m = new T.InstancedMesh(geometry, material, places.length);
    places.forEach(([x, y, z, a = 0], i) => m.setMatrixAt(i, spot.makeTranslation(x, y, z).multiply(turnM.makeRotationY(a))));
    m.castShadow = m.receiveShadow = true; m.raycast = () => {}; p.group.add(m);   // too small to press
  }
  // Small ceramic capacitors and resistors: a body with two tinned ends
  function passives(p, y, places) {
    many(p, new T.BoxGeometry(1.1, .8, 1), p.mat('ceramic', '#8d745a', .6), places.filter((_, i) => i % 3).map(([x, z, a]) => [x, y + .4, z, a]));
    many(p, new T.BoxGeometry(1.1, .5, 1), p.mat('resistor', '#101113', .5), places.filter((_, i) => !(i % 3)).map(([x, z, a]) => [x, y + .25, z, a]));
    const ends = places.flatMap(([x, z, a = 0]) => [-1, 1].map(s => [x + s * .8 * Math.cos(a), y + .4, z - s * .8 * Math.sin(a), a]));
    many(p, new T.BoxGeometry(.5, .84, 1.04), p.mat('tin', '#c8ccd2', .3, 1), ends);
  }
  const row = (n, x, z, dx, dz, a = 0) => Array.from({ length: n }, (_, i) => [x + i * dx, z + i * dz, a]);
  function ic(p, x, y, z, w, d, h = 1.3) {
    p.add(box(w, h, d, x, y, z), chip(p));
    p.add(new T.CircleGeometry(.4, 14).rotateX(-PI / 2).translate(x - w / 2 + 1.1, y + h + .03, z - d / 2 + 1.1), p.mat('mark', '#6b7076', .7), false);
  }
  function screw(p, x, y, z, r = 2.4) {
    p.add(new T.CylinderGeometry(r, r, 1.3, 28).translate(x, y + .65, z), metal(p));
    p.add(new T.CylinderGeometry(r * .48, r * .48, .1, 6).translate(x, y + 1.32, z), dark(p), false);
  }

  /* ---------- storage: an M.2 2280 NVMe drive, 80 x 22 mm ---------- */
  const ssd = part('ssd', 34);
  {
    const L = 80 * MM, B = 22 * MM, x0 = -6, y = 7, top = y + .86;
    const card = new T.Shape();
    card.moveTo(-L / 2, -B / 2); card.lineTo(L / 2, -B / 2); card.lineTo(L / 2, B / 2 - 7.2); card.lineTo(L / 2 - 3.8, B / 2 - 7.2); card.lineTo(L / 2 - 3.8, B / 2 - 5.9); card.lineTo(L / 2, B / 2 - 5.9);
    card.lineTo(L / 2, B / 2); card.lineTo(-L / 2, B / 2); card.lineTo(-L / 2, 1.9); card.absarc(-L / 2, 0, 1.9, PI / 2, -PI / 2, true); card.closePath();
    ssd.add(slab(card, y, .86).translate(x0, 0, 0), ssd.mat('board', '#101c2c', .5, .1));
    const fingers = Array.from({ length: 34 }, (_, i) => -B / 2 + 1.1 + i * .66).filter(z => Math.abs(-z - (B / 2 - 6.55)) > 1);
    many(ssd, new T.BoxGeometry(2.6, .06, .42), gold(ssd), fingers.map(z => [x0 + L / 2 - 1.5, top + .02, z]));
    ic(ssd, x0 + 25, top, 0, 12, 12, 1.2);              // controller
    ic(ssd, x0 + 12, top, 5, 8, 9, 1.1);                // memory
    [[-7, 15], [-26, 15]].forEach(([x, w]) => ic(ssd, x0 + x, top, 0, w, 19, 1.3));   // flash
    passives(ssd, top, [...row(6, x0 + 9, -8.5, 2.6, 0), ...row(5, x0 + 34.5, -8, 0, 3.4, PI / 2), ...row(3, x0 + 14, -5, 2.6, 0)]);
    print(ssd, 36, 16, x0 - 16.5, top + 1.55, 0, g => {
      g.fillStyle = '#e4e6e9'; g.fillRect(-18, -8, 36, 16); g.fillStyle = '#16181b';
      g.font = '700 3.6px system-ui, sans-serif'; g.fillText('NVMe SSD', -16, -3); g.font = '500 2.6px system-ui, sans-serif'; g.fillText('1 TB   M.2 2280', -16, 1);
      for (let i = 0; i < 46; i++) if ((i * 7) % 5 > 1) g.fillRect(-16 + i * .42, 3, .28, 3.4);
    });
  }

  /* ---------- carrier board, 104 x 71 mm ---------- */
  const board = part('board', 72);
  const BW = 112, BD = 76, BY = 12, BT = 13.7;          // size, underside and top
  const HOLES = [[-51.5, -33.5], [51.5, -33.5], [-51.5, 33.5], [51.5, 33.5]];
  const MX = -7;                                        // centre of the computer, clear of the ports
  {
    const plate = rounded(T.Shape, BW, BD, 5);
    HOLES.forEach(([x, z]) => { const h = new T.Path(); h.absarc(x, -z, 1.7, 0, PI * 2, true); plate.holes.push(h); });
    board.add(slab(plate, BY, BT - BY), board.mat('edge', '#1a3a2a', .6));
    print(board, BW, BD, 0, BT + .02, 0, g => {
      g.beginPath(); g.roundRect(-BW / 2, -BD / 2, BW, BD, 5); g.clip();
      g.fillStyle = '#0c3a26'; g.fillRect(-BW / 2, -BD / 2, BW, BD);
      // copper traces under the solder mask: bundles from the socket to the ports and along the edges
      g.strokeStyle = '#14513a'; g.lineWidth = .34; g.lineJoin = 'round';
      const trace = pts => { g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); };
      Object.values(PORTS).forEach(([z]) => { for (let i = 0; i < 6; i++) { const o = (i - 2.5) * .8, s = z * .32 + o; trace([[18, s], [28 + o, s], [28 + o + Math.abs(z + o - s) * .5, z + o], [44, z + o]]); } });
      for (let i = 0; i < 12; i++) { trace([[-34 + i * 3, 10], [-34 + i * 3, 18 + i * .5], [-40 + i * 3.4, 25], [-40 + i * 3.4, 36]]); trace([[-30 + i * 2.6, -10], [-30 + i * 2.6, -19], [-37 + i * 3.6, -26], [-37 + i * 3.6, -36]]); }
      for (let i = 0; i < 9; i++) trace([[-40, -8 + i * 1.6], [-47 - i * .6, -8 + i * 1.6 - 3], [-47 - i * .6, -24 + i]]);
      g.fillStyle = '#2f6b50'; for (let i = 0; i < 150; i++) { const x = ((i * 37.7) % 108) - 54, z = ((i * 23.3) % 72) - 36; g.beginPath(); g.arc(x, z, .32, 0, 7); g.fill(); }
      g.fillStyle = '#c99a3a'; HOLES.forEach(([x, z]) => { g.beginPath(); g.arc(x, z, 3.4, 0, 7); g.fill(); });
      // white print
      g.strokeStyle = g.fillStyle = 'rgba(235,240,238,.8)'; g.lineWidth = .25;
      g.strokeRect(MX - 87 * MM / 2 - 1, -50 * MM / 2 - 1, 87 * MM + 2, 50 * MM + 2);
      g.font = '600 2px system-ui, sans-serif'; g.fillText('WarpDancer', 4, 37.4);
      g.font = '500 1.7px system-ui, sans-serif';
      [['PWR', -28], ['PC', -12], ['MIC1', 4], ['MIC2', 22]].forEach(([t, z]) => g.fillText(t, 41.5, z - 6));
    }, { roughness: .42, transparent: true });
    HOLES.forEach(([x, z]) => screw(board, x, BT, z));
    // board-to-board socket for the computer
    board.add(box(58, 2, 20, MX, BT, 0), chip(board));
    board.add(box(60, 2.7, 1, MX, BT, -10.5), chip(board)); board.add(box(60, 2.7, 1, MX, BT, 10.5), chip(board));
    const pins = []; for (let r = 0; r < 10; r++) for (let c = 0; c < 36; c++) pins.push([MX - 26.6 + c * 1.52, BT + 2.05, -8.1 + r * 1.8]);
    many(board, new T.BoxGeometry(.5, .2, .9), gold(board), pins);
    // power: coils, solid capacitors, switching chips
    [[-38, 32.4], [-28.5, 32.4], [-19, 32.4]].forEach(([x, z]) => {
      board.add(slab(rounded(T.Shape, 7.4, 7.4, 1.2), BT + .3, 4.2).translate(x, 0, z), board.mat('coil', '#55585e', .75, .3));
      board.add(box(8, .5, 3, x, BT, z), metal(board));
    });
    [[-10, 33], [-3, 33], [4, 33], [38, -33.2]].forEach(([x, z]) => {
      board.add(box(6.6, .8, 6.6, x, BT, z), dark(board));
      board.add(new T.CylinderGeometry(2.9, 2.9, 6, 32).translate(x, BT + 3.8, z), metal(board));
      board.add(new T.CircleGeometry(2.7, 24, 0, PI * .62).rotateX(-PI / 2).translate(x, BT + 6.83, z), board.mat('stripe', '#26282c', .6), false);
    });
    [[-45.5, 22, 5, 6], [-45.5, 12, 5, 5], [12.5, 33, 5, 5], [20.5, 32.6, 6, 6], [-30, -32.5, 7, 7], [-18, -33, 5, 5], [-4, -32.6, 9, 6.5], [10, -33, 5, 5], [38, -21, 4, 4], [38, -4, 5, 5], [38, 13, 4, 4], [30, 33, 5, 4]].forEach(([x, z, w, d]) => ic(board, x, BT, z, w, d));
    // clock battery in its holder
    board.add(new T.CylinderGeometry(6.7, 6.7, 2.2, 48).translate(26, BT + 1.6, -30.6), metal(board));
    board.add(box(15.5, 1, 4, 26, BT, -30.6), dark(board)); board.add(box(3, 3.2, 4.6, 33.4, BT, -30.6), metal(board));
    // fan socket
    board.add(box(9, 5, 4, -48, BT, -12), board.mat('nylon', '#e7e3d6', .6)); board.add(box(7.6, .1, 2.4, -48, BT + 5, -12), dark(board));
    passives(board, BT, [...row(8, -43, 26.6, 3, 0, PI / 2), ...row(9, -13, 28.3, 2.7, 0, PI / 2), ...row(7, 14, 28.3, 2.7, 0, PI / 2), ...row(10, -44, -28.2, 0, 2.4), ...row(9, -23, -28.3, 2.6, 0, PI / 2),
      ...row(6, 4, -28.3, 2.6, 0, PI / 2), ...row(4, 40, -26.6, 0, 2.2), ...row(4, 40, -10.4, 0, 2.2), ...row(5, 40, 6, 0, 2.2), ...row(4, 40, 17.5, 0, 2.2), ...row(6, 25, 28.3, 2.6, 0, PI / 2), ...row(5, -49, 3, 0, 2.4), ...row(4, -40, -35.6, 2.6, 0)]);
    // the ports: real shells with a tongue inside
    Object.values(PORTS).forEach(([z, w, h, y]) => {
      const usbA = h > 5, len = usbA ? 14 * MM : 7.6 * MM, r = usbA ? .5 : h / 2 - .06;
      const ring = rounded(T.Shape, w + .8, h + .8, r + .4); ring.holes.push(rounded(T.Path, w, h, r));
      const place = g => g.rotateY(PI / 2).translate(W / 2 - WALL - len, y, z);
      board.add(place(new T.ExtrudeGeometry(ring, { depth: len, bevelEnabled: false, curveSegments: 10 })), metal(board));
      board.add(place(new T.ShapeGeometry(rounded(T.Shape, w, h, r)).translate(0, 0, .4)), dark(board), false);
      board.add(box(len - 1.4, usbA ? 1.9 : .75, w - (usbA ? 1.6 : 2.6), W / 2 - WALL - len / 2 - .7, y + (usbA ? .5 : -.38), z), usbA ? board.mat('tongue', '#23262b', .5) : dark(board));
    });
  }

  /* ---------- computer: Jetson T2000, 87 x 50 mm ---------- */
  const module = part('module', 106);
  {
    const L = 87 * MM, B = 50 * MM, y = 17;
    module.add(box(56, 1.4, 18, MX, y - 1.5, 0), chip(module));     // connector underneath
    const pcbShape = rounded(T.Shape, L, B, 2);
    module.add(slab(pcbShape, y, 1.6).translate(MX, 0, 0), module.mat('board', '#0c0f0e', .5, .1));
    // memory and power parts that show at the edge, below the metal plate
    [-32, -16, 16, 32].forEach(x => [-1, 1].forEach(s => module.add(box(12, 1.3, 5, MX + x, y + 1.6, s * 22.2), chip(module))));
    passives(module, y + 1.6, [...row(30, MX - 42, 25.7, 2.9, 0), ...row(30, MX - 42, -25.7, 2.9, 0), ...row(15, MX - 45.4, -21, 0, 3, PI / 2), ...row(15, MX + 45.4, -21, 0, 3, PI / 2)]);
    // heat plate that covers the chips
    const PL = L - 5, PB = B - 5, top = 31;
    const alu = module.mat('plate', '#aeb3ba', .38, .9);
    module.add(box(PL - 8, 2.4, PB - 10, MX, y + 1.6, 0), dark(module));
    module.add(skin(PL, PB, 3, [[.6, 20.6], [0, 21.2], [0, top - .7], [.7, top]]).translate(MX, 0, 0), alu);
    module.add(flat(rounded(T.Shape, PL - 1.4, PB - 1.4, 2.3), top).translate(MX, 0, 0), alu);
    module.add(flat(rounded(T.Shape, PL - 1.2, PB - 1.2, 2.4), 20.6).translate(MX, 0, 0), alu);
    print(module, PL - 14, PB - 6, MX, top + .04, 0, g => {
      g.strokeStyle = 'rgba(40,44,50,.45)'; g.lineWidth = .3; g.strokeRect(-20, -15, 40, 30);
      g.fillStyle = 'rgba(30,33,38,.85)'; g.textAlign = 'center';
      g.font = '700 6.4px system-ui, sans-serif'; g.fillText('NVIDIA', 0, -2); g.font = '600 3.9px system-ui, sans-serif'; g.fillText('JETSON T2000', 0, 5);
      g.font = '500 1.8px ui-monospace, monospace'; g.fillText('16GB LPDDR5X', 0, 10);
      for (let i = 0; i < 100; i++) if ((i * 13) % 7 > 2) g.fillRect(24.6 + (i % 10) * .7, 11 + Math.floor(i / 10) * .7, .7, .7);
    }, { transparent: true, roughness: .7 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => screw(module, MX + sx * (PL / 2 - 4.2), top - .9, sz * (PB / 2 - 4.2), 2));
  }

  /* ---------- heatsink ---------- */
  const heatsink = part('heatsink', 140);
  {
    const fin = heatsink.mat('fin', '#a2a7ae', .4, .8), L = 90, B = 50;
    heatsink.add(slab(rounded(T.Shape, L, B, 2), 31.3, 2.8).translate(MX, 0, 0), fin);
    heatsink.add(box(60, .4, 38, MX, 30.95, 0), heatsink.mat('pad', '#8f97a3', .9));
    for (let i = 0; i < 25; i++) { const z = -24 + i * 2, side = Math.abs(z) > 17; heatsink.add(box(side ? L - 17 : L, 8.7, .55, MX, 34.1, z), fin); }
    // spring screws in the corners
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const x = MX + sx * (L / 2 - 4.2), z = sz * (B / 2 - 4.2);
      const coil = Array.from({ length: 61 }, (_, i) => new T.Vector3(x + 1.7 * Math.cos(i / 60 * PI * 8), 34.2 + i / 60 * 4.6, z + 1.7 * Math.sin(i / 60 * PI * 8)));
      heatsink.add(new T.TubeGeometry(new T.CatmullRomCurve3(coil), 90, .32, 6), metal(heatsink));
      heatsink.add(new T.CylinderGeometry(1, 1, 5, 16).translate(x, 36.5, z), metal(heatsink));
      screw(heatsink, x, 38.8, z, 2.5);
    });
  }

  /* ---------- fan, 60 x 60 x 10 mm ---------- */
  const fan = part('fan', 172);
  const FS = 60 * MM, FY = 43.2, FH = 10 * MM;
  const rotor = new T.Group(); rotor.position.y = FY + FH / 2; fan.group.add(rotor);
  {
    const plastic = fan.mat('frame', '#1b1d20', .48), blades = fan.mat('blade', '#2c2f34', .36, .1);
    const outline = rounded(T.Shape, FS, FS, 4); outline.holes.push(circle(T.Path, 30));
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [x * 25 * MM, z * 25 * MM]);
    corners.forEach(([x, z]) => { const h = new T.Path(); h.absarc(x, z, 2.3, 0, PI * 2, true); outline.holes.push(h); });
    // top and bottom flange with a round duct between them
    [FY, FY + FH - 1.8].forEach(y => fan.add(slab(outline, y, 1.8), plastic));
    fan.add(new T.CylinderGeometry(31.6, 31.6, FH - 2, 72, 1, true).translate(0, FY + FH / 2, 0), plastic);
    fan.add(new T.CylinderGeometry(30, 30, FH, 72, 1, true).translate(0, FY + FH / 2, 0), plastic);
    corners.forEach(([x, z]) => fan.add(new T.CylinderGeometry(3.6, 3.6, FH - 2, 20, 1, true).translate(x, FY + FH / 2, z), plastic));
    // struts that hold the motor, under the blades
    fan.add(new T.CylinderGeometry(13, 13, 1.2, 40).translate(0, FY + .6, 0), plastic);
    [0, 1, 2, 3].forEach(i => fan.add(new T.BoxGeometry(18, 1.2, 1.8).translate(21.5, FY + .6, 0).rotateY(i * PI / 2 + .5), plastic));
    // swept, twisted blades
    const N = 9, seg = 10, geo = new T.BufferGeometry(), pos = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, r = 12 + u * 17.2, sweep = .5 * u * u, chord = .52 - .06 * u, pitch = 3.7 - 1.2 * u;
      for (let j = 0; j <= 6; j++) { const c = j / 6 - .5, a = sweep + c * chord * 1.35; pos.push(r * Math.cos(a), -c * pitch * 1.9 + (.25 - c * c) * 1.3, r * Math.sin(a)); }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < 6; j++) { const a = i * 7 + j; idx.push(a, a + 1, a + 7, a + 1, a + 8, a + 7); }
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    for (let i = 0; i < N; i++) { const m = new T.Mesh(geo, blades); m.rotation.y = i / N * PI * 2; m.castShadow = m.receiveShadow = true; m.userData.part = 'fan'; rotor.add(m); }
    const cap = [[0, 4.2], [10.6, 4.2], [11.7, 3.7], [12.2, 2.6], [12.2, -3.6]].map(p => new T.Vector2(...p));
    const hub = new T.Mesh(new T.LatheGeometry(cap, 56), blades); hub.userData.part = 'fan'; hub.castShadow = true; rotor.add(hub);
    rotor.add(print(fan, 17, 17, 0, 4.26, 0, g => {
      g.beginPath(); g.arc(0, 0, 8.4, 0, 7); g.fillStyle = '#c9ccd1'; g.fill(); g.fillStyle = '#1a1c1f'; g.textAlign = 'center';
      g.font = '700 2.7px system-ui, sans-serif'; g.fillText('DC 12V', 0, -1.4); g.font = '500 2px system-ui, sans-serif'; g.fillText('60 x 60 x 10', 0, 1.8); g.fillText('PWM', 0, 4.8);
    }, { transparent: true }));
    // four wires and their plug
    ['#17181a', '#b7a12a', '#2d7a43', '#2b5a9e'].forEach((c, i) => fan.add(new T.TubeGeometry(new T.CatmullRomCurve3([[-30, FY + 1.2, -14 + i], [-36, FY - .5, -13.6 + i], [-42, FY - 6, -13.3 + i * .9], [-46, FY - 12, -13.2 + i * .9]].map(p => new T.Vector3(...p))), 24, .42, 6), fan.mat('wire' + i, c, .55)));
    fan.add(box(4, 5, 5, -46.4, FY - 17, -11.9), fan.mat('nylon', '#e7e3d6', .6));
  }

  /* ---------- lid ---------- */
  const lid = part('lid', 226);
  const y0 = SPLIT + SEAM, y1 = H - FILLET;
  lid.add(skin(W, D, R, topFillet(H, FILLET)), shell(lid));
  const cover = rounded(T.Shape, W - 2 * FILLET, D - 2 * FILLET, R - FILLET); cover.holes.push(circle(T.Path, POCKET + 1));
  lid.add(flat(cover, H), shell(lid));
  // walls with real vent slots, so that you can see into the box
  const wall = (len, turn, dist, vents) => {
    const s = new T.Shape();
    s.moveTo(-len / 2, y0); s.lineTo(len / 2, y0); s.lineTo(len / 2, y1); s.lineTo(-len / 2, y1); s.closePath();
    const count = vents ? Math.floor((len - 8) / 4.6) : 0;
    for (let i = 0; i < count; i++) s.holes.push(rounded(T.Path, 2.3, 17, 1.14, (i - (count - 1) / 2) * 4.6, 41));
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
  word.position.set(-W / 2 + R + 32, 47, D / 2 + .1); word.userData.part = 'lid'; lid.group.add(word);

  /* ---------- mic ---------- */
  const mic = part('mic', 280);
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
  grille.raycast = () => {}; body.add(grille);
  micAdd(new T.CylinderGeometry(6, 6.2, .8, 64).translate(0, MH + .3, 0), mic.mat('key', '#383b41', .38, .4), false);
  // light ring: separate segments that follow the voice
  const LIGHTS = 72, lightGeo = new T.RingGeometry(21.9, 23, 3, 1, 0, 2 * PI / LIGHTS * .72).rotateX(-PI / 2).translate(0, MH + .08, 0);
  const lights = new T.InstancedMesh(lightGeo, new T.MeshBasicMaterial({ toneMapped: false }), LIGHTS);
  for (let i = 0; i < LIGHTS; i++) { lights.setMatrixAt(i, mx.makeRotationY(i / LIGHTS * 2 * PI)); lights.setColorAt(i, new T.Color('#222')); }
  lights.raycast = () => {}; body.add(lights);
  const dot = new T.Mesh(new T.CircleGeometry(1.1, 24).rotateX(-PI / 2).translate(0, MH + .75, 0), new T.MeshBasicMaterial({ toneMapped: false }));
  body.add(dot);
  body.traverse(o => { o.userData.part = 'mic'; });

  /* ---------- iPhone 18 Pro, for scale ---------- */
  // Measured from the top left corner, seen from the back, in mm. The top points to -z, the left to -x.
  const phone = new T.Group(), phoneMats = [];
  {
    const PW = 71.85, PL = 150.01, h = 8.75 * MM, X = l => (l - PW / 2) * MM, Z = t => (t - PL / 2) * MM;
    const mat = (color, roughness, metalness) => { const m = new T.MeshStandardMaterial({ color, roughness, metalness }); phoneMats.push(m); return m; };
    const put = (g, m, shadow = true) => { const mesh = new T.Mesh(g, m); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.userData.part = 'phone'; phone.add(mesh); return mesh; };
    const alu = mat('#8b8e93', .36, .55), glass = mat('#83868b', .22, .1), line = mat('#4c4e52', .6, .2), rim = mat('#9a9da3', .2, 1);
    const black = mat('#050608', .08, .3), inner = mat('#15181f', .25, .5), iris = mat('#1a2140', .06, .7), deep = mat('#020203', .05, .2), band = mat('#75787d', .6, 0);
    // aluminium body
    const F = 2.9;
    put(skin(PW * MM, PL * MM, 13.4 * MM, [...bottomFillet(F), ...topFillet(h, F)]), alu);
    put(flat(rounded(T.Shape, PW * MM - 2 * F, PL * MM - 2 * F, 13.4 * MM - F), h), alu);
    // camera plateau: rises softly from the body
    const pl = 3.1, pt = 3.1, pw = PW - 2 * pl, ph = 41.8, rise = 2.78 * MM, py = h + rise, cx = X(pl + pw / 2), cz = Z(pt + ph / 2), PR = 11.4 * MM;
    const slope = [[-1.5, h - .02], [-.9, h + .12], [-.4, h + .45], [-.1, h + .95], ...topFillet(py, 1.3)];
    put(skin(pw * MM, ph * MM, PR, slope).translate(cx, 0, cz), alu);
    put(flat(rounded(T.Shape, pw * MM - 2.6, ph * MM - 2.6, PR - 1.3), py).translate(cx, 0, cz), alu);
    // back glass, in the colour of the body
    const gt = 48.6, gb = PL - 4.6, gl = 4.6, gw = (PW - 2 * gl) * MM, gh = (gb - gt) * MM, gz = Z((gt + gb) / 2);
    put(flat(rounded(T.Shape, gw + .5, gh + .5, 9.6), h + .03).translate(0, 0, gz), line, false);
    put(flat(rounded(T.Shape, gw, gh, 9.3), h + .07).translate(0, 0, gz), glass, false);
    // three cameras on the left: main, ultra wide, telephoto
    const LR = 16.58 / 2 * MM, lh = 2.11 * MM;
    [[14.37, 33.61], [14.37, 14.37], [32.49, 23.99]].forEach(([l, t]) => {
      const at = g => g.translate(X(l), 0, Z(t)), lathe = pts => at(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 72));
      put(lathe([[LR + .5, py], [LR + .25, py + .3], [LR, py + .5], [LR, py + lh - .4], [LR - .4, py + lh], [LR - 1.1, py + lh], [LR - 1.2, py + lh - .25]]), rim);
      put(at(new T.CircleGeometry(LR - 1.1, 64).rotateX(-PI / 2).translate(0, py + lh - .2, 0)), black, false);
      put(at(new T.RingGeometry(4.5, 5.6, 64).rotateX(-PI / 2).translate(0, py + lh - .16, 0)), inner, false);
      put(at(new T.CircleGeometry(4.1, 48).rotateX(-PI / 2).translate(0, py + lh - .15, 0)), iris, false);
      put(at(new T.CircleGeometry(2.1, 40).rotateX(-PI / 2).translate(0, py + lh - .12, 0)), deep, false);
    });
    // flash, microphone and LiDAR on the right
    const disc = (l, t, d, m, y = .05) => put(new T.CircleGeometry(d / 2 * MM, 48).rotateX(-PI / 2).translate(X(l), py + y, Z(t)), m, false);
    disc(58.03, 13.82, 7.4, line, .03); disc(58.03, 13.82, 6.9, mat('#e9e2cf', .45, 0)); disc(58.03, 13.82, 3.6, mat('#f6eeb8', .4, 0), .08);
    disc(58.03, 23.99, 1.4, deep);
    disc(58.03, 34.16, 7.4, line, .03); disc(58.03, 34.16, 6.9, black);
    // antenna bands and buttons on the sides
    const sideX = PW / 2 * MM;
    [[-1, 47.2], [1, 47.2], [-1, 140], [1, 140]].forEach(([s, t]) => put(new T.BoxGeometry(.12, h - 2 * F + .6, 1.1).translate(s * (sideX + .01), h / 2, Z(t)), band, false));
    const key = (s, t, len) => put(new T.CapsuleGeometry(1.35, (len - 2.5) * MM, 6, 14).rotateX(PI / 2).scale(.42, 1, 1).translate(s * sideX, h / 2, Z(t)), alu);
    key(1, 37, 8); key(1, 52, 12); key(1, 67, 12);        // action button and volume
    key(-1, 58, 18); key(-1, 99, 18);                      // side button and Camera Control
  }

  return {
    W, D, H, parts, rotor, button, phone, phoneMats, body, lights, dot, seamMat, buttonMat, PORTS, drawWord,
    micHeight: MH, micRadius: MR, micDock: H - POCKET_DEPTH
  };
}
