{
  const T = THREE, $ = id => document.getElementById(id);

  /* ---------- content: edit the text here ---------- */
  const ROLES = {
    physio: {
      name: 'Physiotherapist',
      talk: [
        ['Physio', 'So, how has the knee been since last week?'],
        ['Patient', 'Better. Stairs are fine now, but it still aches after I run.'],
        ['Physio', 'How far do you get before it starts?'],
        ['Patient', 'About three kilometres. Then it hurts on the outside.'],
        ['Physio', 'Okay. We keep the strength exercises and hold the runs at two kilometres for two weeks.']
      ],
      summary: [
        ['Since last time', 'Knee is better. Stairs no longer hurt.'],
        ['Still a problem', 'Pain on the outside of the knee after about 3 km of running.'],
        ['Plan', 'Continue strength exercises. Runs of at most 2 km for two weeks.']
      ]
    },
    lawyer: {
      name: 'Lawyer',
      talk: [
        ['Lawyer', 'When did you first tell the landlord about the leak?'],
        ['Client', 'On the third of March, by email. I have the email.'],
        ['Lawyer', 'And did they reply?'],
        ['Client', 'A week later. They said they would send someone, but nobody came.'],
        ['Lawyer', 'Good. Send me both emails and the photos, and I will write to them on Friday.']
      ],
      summary: [
        ['Matter', 'Water leak in a rented home that the landlord has not repaired.'],
        ['Key facts', 'Reported by email on 3 March. The landlord replied a week later and promised a visit. Nobody came.'],
        ['Next steps', 'Client sends both emails and the photos. Lawyer writes to the landlord on Friday.']
      ]
    },
    journalist: {
      name: 'Journalist',
      talk: [
        ['Journalist', 'Why did the council close the ferry route?'],
        ['Source', 'They said it was the cost. But nobody showed us the numbers.'],
        ['Journalist', 'Did you ask for them?'],
        ['Source', 'Twice. We are forty families out here, and we found out from the timetable.'],
        ['Journalist', 'Can I quote you on that?'],
        ['Source', 'Yes, you can.']
      ],
      summary: [
        ['Main point', 'Residents say the council closed the ferry route without showing them the costs.'],
        ['Quote, approved', '\u201cWe are forty families out here, and we found out from the timetable.\u201d'],
        ['To check', 'The cost figures, and the two requests the residents made for them.']
      ]
    }
  };
  /* ---------- 3D setup ---------- */
  const canvas = $('view'), css = getComputedStyle(document.documentElement);
  const accent = new T.Color(css.getPropertyValue('--accent').trim());
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) {
    $('paper').textContent = 'This demo needs WebGL, which is turned off in this browser.'; $('talk').className = 'on';
    throw e;
  }
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color('#000');
  const camera = new T.PerspectiveCamera(28, 1, 10, 6000);

  // studio: soft boxes that the case reflects
  {
    const room = new T.Scene();
    const panel = (w, h, x, y, z, power) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(power, power, power), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    panel(7, 5, -2, 7, -3, 7);
    panel(2, 7, -9, 3, 2, 5);
    panel(4, 7, 10, 2.5, 0, 5);
    panel(11, 3.2, 0, 2.4, 10, 3.4);
    room.add(new T.Mesh(new T.SphereGeometry(30), new T.MeshBasicMaterial({ color: '#0c0d0f', side: T.BackSide })));
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(room, .03).texture;
    pmrem.dispose();
  }
  const key = new T.DirectionalLight('#fff', 2.2);
  key.position.set(-170, 420, 150); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = .8; key.shadow.bias = -.0004;
  Object.assign(key.shadow.camera, { left: -260, right: 260, top: 330, bottom: -260, near: 10, far: 1100 });
  key.target.position.set(0, 60, 0);
  scene.add(key, key.target);
  const fill = new T.DirectionalLight('#fff', .9); fill.position.set(400, 120, 160); scene.add(fill);

  const G = buildGadget(T, accent);
  const root = new T.Group(); scene.add(root);
  G.parts.forEach(p => root.add(p.group));
  const byKey = Object.fromEntries(G.parts.map(p => [p.key, p]));
  if (document.fonts) document.fonts.load('600 84px Lora').then(() => { G.drawWord(); wake(); }).catch(() => {});

  // soft textures drawn once: the pool of light on the table, contact shadows, glow
  const blurred = (size, draw) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size); return new T.CanvasTexture(c);
  };
  const radial = stops => blurred(256, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    stops.forEach(([at, v]) => g.addColorStop(at, `rgb(${v},${v},${v})`)); c.fillStyle = g; c.fillRect(0, 0, s, s);
  });
  // distance to a rounded box, turned into a falloff
  const boxFall = (halfX, halfZ, r, reach) => blurred(128, (c, s) => {
    const im = c.createImageData(s, s);
    for (let i = 0; i < s * s; i++) {
      const x = Math.abs(((i % s) + .5) / s * 2 - 1) * (halfX + reach) - halfX + r, y = Math.abs((Math.floor(i / s) + .5) / s * 2 - 1) * (halfZ + reach) - halfZ + r;
      const d = Math.hypot(Math.max(x, 0), Math.max(y, 0)) + Math.min(Math.max(x, y), 0) - r;
      const v = Math.pow(1 - Math.min(1, Math.max(0, d / reach)), 2.6) * 255;
      im.data.set([v, v, v, 255], i * 4);
    }
    c.putImageData(im, 0, 0);
  });
  const ground = (w, d, material, y) => { const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), material); m.position.y = y; scene.add(m); return m; };
  const table = ground(1500, 1500, new T.MeshStandardMaterial({ color: '#0c0d0e', roughness: .75, metalness: 0, transparent: true, alphaMap: radial([[0, 255], [.18, 170], [.42, 40], [.7, 0], [1, 0]]) }), 0);
  table.receiveShadow = true;
  const shadeMat = map => new T.MeshBasicMaterial({ color: '#000', alphaMap: map, transparent: true, opacity: .85, depthWrite: false });
  const glowMat = map => new T.MeshBasicMaterial({ color: accent, map, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
  const patch = (halfX, halfZ, r, reach, make, y) => ground(2 * (halfX + reach), 2 * (halfZ + reach), make(boxFall(halfX, halfZ, r, reach)), y);
  const boxShade = patch(G.W / 2, G.D / 2, 11, 40, shadeMat, .15);
  const boxGlow = patch(G.W / 2, G.D / 2, 11, 140, glowMat, .3);
  const micShade = patch(27, 27, 27, 18, shadeMat, .2);
  const micGlow = patch(27, 27, 27, 100, glowMat, .4);

  // the phone lies in front of the box
  const PHONE_SPOT = [-20, 0, 108];
  G.phone.rotation.y = Math.PI / 2;
  G.phone.position.set(...PHONE_SPOT); scene.add(G.phone);

  /* ---------- cables ---------- */
  const v = (x, y, z) => new T.Vector3(x, y, z);
  const tube = pts => new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'centripetal'), 90, 1.7, 10);
  // Each cable has a plug that slides out of its port and drops to the table. at: 1 is plugged in, 0 is out.
  const cables = {};
  const tipMat = new T.MeshStandardMaterial({ color: '#b9bec6', roughness: .32, metalness: 1 });
  Object.entries({ power: [11, 6, 9, 3], laptop: [11, 6, 9, 3], mic: [14, 7.6, 12, 4.6] }).forEach(([k, [w, h, tw, th]]) => {
    const mat = new T.MeshStandardMaterial({ color: '#17181a', roughness: .6 });
    const plug = new T.Group(), wire = new T.Mesh(new T.BufferGeometry(), mat);
    const body = new T.Mesh(new T.BoxGeometry(17, h, w), mat), tip = new T.Mesh(new T.BoxGeometry(1, th, tw), tipMat);
    const reach = new T.Mesh(new T.BoxGeometry(30, 20, 21)); reach.visible = false;   // easier to press
    plug.add(body, tip, reach);
    [wire, body, tip].forEach(m => { m.castShadow = true; });
    [wire, body, tip, reach].forEach(m => { m.userData.part = 'cable-' + k; });
    const group = new T.Group(); group.add(plug, wire); scene.add(group);
    cables[k] = { group, plug, tip, wire, mat, h, z: G.PORTS[k][0], y: G.PORTS[k][3], on: true, at: 1, drawn: -1, base: mat.color.clone() };
  });
  // moves the plug and returns the point where the wire leaves it
  function placePlug(c) {
    const out = ease(0, .55, 1 - c.at), drop = ease(.45, 1, 1 - c.at);
    c.plug.position.set(G.W / 2 + 9 + 34 * out, mix(c.y, c.h / 2 + .2, drop), c.z);
    // the metal tip never reaches past the wall, so it does not show inside the open box
    const len = Math.min(8.5, c.plug.position.x - 8.5 - (G.W / 2 - 2.5));
    c.tip.scale.x = len; c.tip.position.x = -8.5 - len / 2;
    return c.plug.position.clone().add(v(8, 0, 0));
  }
  const ROUTES = {                          // from the plug to somewhere off the table
    power: [[142, 1.9, -46], [242, 1.9, -134], [470, 1.9, -330], [800, 1.9, -560]],
    laptop: [[147, 1.9, -17], [252, 1.9, -55], [480, 1.9, -190], [820, 1.9, -330]]
  };
  function placeCable(k) {
    const c = cables[k];
    if (c.drawn === c.at) return;
    c.drawn = c.at;
    const t = placePlug(c);
    c.wire.geometry.dispose();
    c.wire.geometry = tube([t, v(t.x + 12, Math.max(1.9, t.y - 3), c.z), ...ROUTES[k].map((p, i) => v(p[0] + (i ? 0 : 18 * (1 - c.at)), p[1], p[2]))]);
  }

  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const MIC_SPOT = v(106, 0, 108);          // where the mic stands on the table
  let cableAt = '';
  function placeMic(t) {
    const rise = ease(0, .3, t), go = ease(.18, .78, t), down = ease(.62, 1, t), c = cables.mic;
    const p = G.body.position;
    p.set(MIC_SPOT.x * go, mix(G.micDock, 0, down) + 34 * rise * (1 - down), MIC_SPOT.z * go);
    G.body.rotation.y = Math.PI / 2 * go;
    micShade.position.x = micGlow.position.x = p.x; micShade.position.z = micGlow.position.z = p.z;
    micShade.material.opacity = .85 * down;
    if (cableAt === t + '/' + c.at) return;
    cableAt = t + '/' + c.at;
    // the wire leaves the mic on the right when it is stored, and at the back when it is on the table
    const a = Math.PI / 2 * (1 + go), out = r => v(p.x + Math.sin(a) * r, p.y + 4 + 5 * (1 - go), p.z + Math.cos(a) * r);
    const e = placePlug(c), hump = 60 * Math.sin(Math.PI * go);
    const between = (s, f, h) => v(mix(s[0], f[0], go), Math.max(1.9, mix(s[1], f[1], go) + h), mix(s[2], f[2], go));
    c.wire.geometry.dispose();
    c.wire.geometry = tube([
      out(G.micRadius - 1), out(G.micRadius + 9),
      between([58, 65.5, 5], [e.x + 28, 1.9, 66], hump),
      between([76, 58, 11], [e.x + 24, 1.9, 46], hump * .5),
      between([e.x + 11, e.y + 14, c.z - 4], [e.x + 13, Math.max(1.9, e.y - 7), c.z + 9], 0),
      e
    ]);
  }

  /* ---------- view ---------- */
  const controls = new T.OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: .07, enablePan: false, enableZoom: false, minPolarAngle: .35, maxPolarAngle: 1.5, rotateSpeed: .7 });
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // what each mode looks at: the centre, and how much room it needs
  const SHOTS = {
    start: { x: 0, y: 8, z: 44, w: 305, h: 250, polar: 1.0, turn: .74 },
    session: { x: 0, y: 8, z: 46, w: 305, h: 250, polar: .95, turn: .7 },
    inside: { x: 0, y: 172, z: 0, w: 215, h: 400, polar: 1.2, turn: .62 }
  };
  const MIDDLE = { base: 13, ssd: 8, board: 15, module: 24, heatsink: 37, fan: 48, lid: 44, mic: 62 };   // heights, for close-ups
  let mode = 'start', area = { x: 0, y: 0, w: 1, h: 1 }, shift = null;
  const look = { x: 0, y: 30, z: 0, dist: 700 };
  let swing = null;                          // camera turn in progress: {polar, turn}

  function goal() {
    const s = picked ? { x: 0, y: MIDDLE[picked] + byKey[picked].lift, z: 0, w: 170, h: 135 } : SHOTS[mode], f = Math.tan(camera.fov * Math.PI / 360) * 2;
    return { x: s.x, y: s.y, z: s.z, dist: Math.max(s.h / (f * area.h / innerHeight), s.w / (f * area.w / innerHeight)) };
  }
  // the free part of the screen: all of it, or what the conversation leaves
  function measure() {
    const small = innerWidth <= 800, text = $('talk').getBoundingClientRect();
    area = { x: 0, y: 12, w: innerWidth, h: innerHeight - 24 };
    if (mode === 'session') area = small ? { x: 0, y: 8, w: innerWidth, h: Math.max(180, text.top - 12) }
      : { x: text.right + 10, y: 20, w: innerWidth - text.right - 30, h: innerHeight - 40 };
  }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    measure(); Object.assign(look, goal()); shift = null; wake();
  }
  function aim(dt) {
    const k = reduce ? 1 : 1 - Math.exp(-dt * 3.6), g = goal();
    let moving = 0;
    for (const n of ['x', 'y', 'z', 'dist']) { moving += Math.abs(g[n] - look[n]); look[n] += (g[n] - look[n]) * k; }
    const to = { x: innerWidth / 2 - area.x - area.w / 2, y: innerHeight / 2 - area.y - area.h / 2 };
    shift = shift || { ...to };
    for (const n of ['x', 'y']) { moving += Math.abs(to[n] - shift[n]); shift[n] += (to[n] - shift[n]) * k; }
    camera.setViewOffset(innerWidth, innerHeight, shift.x, shift.y, innerWidth, innerHeight);
    const s = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    if (swing) {
      const d = Math.atan2(Math.sin(swing.turn - s.theta), Math.cos(swing.turn - s.theta));
      s.theta += d * k; s.phi += (swing.polar - s.phi) * k;
      if (Math.abs(d) + Math.abs(swing.polar - s.phi) < .002) swing = null; else moving++;
    }
    s.radius = look.dist;
    controls.target.set(look.x, look.y, look.z);
    camera.position.setFromSpherical(s).add(controls.target);
    return moving > .5;
  }
  controls.addEventListener('start', () => { swing = null; wake(); });
  controls.addEventListener('change', () => wake());

  /* ---------- modes ---------- */
  let role = 'physio', phase = 'idle';       // idle, listening, writing, done
  let powered = false, micOut = false;         // micOut: taken out by hand, without a conversation
  let clock = 0, wordAt = 0, words = [], written = 0, micT = 0, picked = null, hovered = null;

  function setMode(m) {
    mode = m;
    $('talk').classList.toggle('on', m === 'session');
    if (m !== 'session') phase = 'idle';
    if (m === 'inside') micOut = false;
    picked = null; hovered = null;
    swing = { polar: SHOTS[m].polar, turn: SHOTS[m].turn };
    measure(); refresh();
  }
  function listen() {
    phase = 'listening'; clock = 0; written = 0; wordAt = reduce ? .2 : 1.9;
    words = [];
    ROLES[role].talk.forEach(([who, line]) => line.split(' ').forEach((w, j, all) => words.push({ w, who, first: !j, pause: j === all.length - 1 ? .75 : 0 })));
    const list = document.createElement('dl'); $('paper').replaceChildren(list); $('paper').classList.remove('summary');
    [...$('roles').children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.role === role)));
    if (mode !== 'session') setMode('session'); else refresh();
    tell('Listening');
  }
  function summarise() {
    phase = 'writing'; micOut = false; wordAt = clock + 1.6; refresh(); tell('Writing the summary');
  }
  function showSummary() {
    phase = 'done';
    const list = document.createElement('dl');
    ROLES[role].summary.forEach(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; list.append(t, d); });
    $('paper').replaceChildren(list); $('paper').classList.add('summary'); refresh(); tell('Summary ready');
  }
  function writeWord() {
    const { w, who, first, pause } = words[written++], list = $('paper').firstChild;
    if (first) { const t = document.createElement('dt'); t.textContent = who; list.append(t, document.createElement('dd')); }
    list.lastChild.append((first ? '' : ' ') + w);
    $('paper').scrollTop = $('paper').scrollHeight;
    wordAt += .12 + w.length * .022 + pause;
  }
  const talking = () => phase === 'listening' && cables.mic.on && clock > 1.7 && written < words.length;

  /* ---------- the gadget itself: power, cables, lid, mic ---------- */
  const tell = text => { $('status').textContent = text; };   // for screen readers only
  const usable = () => powered && cables.mic.on;
  // the next thing to press; its light breathes on the model
  const next = () => !cables.power.on ? 'cable-power' : !powered ? 'button' : !cables.mic.on ? 'cable-mic' : 'mic';
  // blinks a part, in answer to a press that needs something else first
  let blink = { key: null, left: 0 };
  function point(k) { blink = { key: k, left: reduce ? .6 : 1.2 }; wake(); }

  function label(k) {
    if (k === 'button') return powered ? 'Turn off' : 'Turn on';
    if (k === 'lid') return mode === 'inside' ? 'Close the box' : 'Open the box';
    if (k === 'mic') return phase === 'listening' ? 'Stop and summarise' : usable() ? 'Start a conversation' : micOut ? 'Put the mic back' : 'Take the mic out';
    const c = k.slice(6); return (cables[c].on ? 'Unplug the ' : 'Plug in the ') + c + ' cable';
  }
  function refresh() {
    $('paper').classList.toggle('away', !cables.laptop.on);     // the text lives on the laptop
    $('paper').scrollTop = phase === 'listening' ? $('paper').scrollHeight : 0;
    [...$('keys').children].forEach(b => { b.textContent = label(b.dataset.key); });
    wake();
  }
  function setPower(on) {
    powered = on;
    if (!on && mode === 'session') { micOut = phase === 'listening'; setMode('start'); }   // the mic stays where it is
    refresh(); tell(on ? 'The box is on' : 'The box is off');
  }
  // every press ends up here, from the model or the keyboard
  function press(k) {
    if (k === 'button') {
      if (!powered && !cables.power.on) point('cable-power'); else setPower(!powered);
    } else if (k.startsWith('cable-')) {
      const c = cables[k.slice(6)]; c.on = !c.on;
      if (k === 'cable-power' && !c.on && powered) setPower(false); else refresh();
    } else if (k === 'lid') {
      if (mode === 'inside') setMode('start');
      else if (phase === 'listening' || phase === 'writing') point('mic');   // finish the conversation first
      else setMode('inside');
    } else if (k === 'mic') {
      if (phase === 'listening') summarise();
      else if (phase === 'writing') return;
      else if (!usable()) { micOut = !micOut; refresh(); tell(micOut ? 'The mic is on the table' : 'The mic is back in the lid'); }
      else { listen(); if (!cables.laptop.on) point('cable-laptop'); }
    }
  }

  $('roles').innerHTML = Object.entries(ROLES).map(([k, r]) => `<button data-role="${k}" aria-label="${r.name}"></button>`).join('');
  $('roles').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    role = b.dataset.role; if (usable()) listen(); else point(next());
  });
  $('keys').innerHTML = ['button', 'mic', 'lid', 'cable-power', 'cable-laptop', 'cable-mic'].map(k => `<button data-key="${k}"></button>`).join('');
  $('keys').addEventListener('click', e => { const b = e.target.closest('button'); if (b) press(b.dataset.key); });
  $('keys').addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) hover(e.target.dataset.key); });
  $('keys').addEventListener('focusout', () => hover(null));
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode !== 'start') setMode('start'); });

  // clicks on the model
  const ray = new T.Raycaster(), at = new T.Vector2();
  const around = [G.phone, ...Object.values(cables).map(c => c.group)];
  const shut = ['lid', 'mic', 'base'].map(k => byKey[k].group).concat(around), opened = [root, ...around];   // skips what the case hides
  function hit(e) {
    at.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    ray.setFromCamera(at, camera);
    const found = ray.intersectObjects(mode === 'inside' ? opened : shut, true).find(h => mode !== 'inside' || !['phone', 'cable-mic'].includes(h.object.userData.part));
    const k = found ? found.object.userData.part : null;
    if (mode === 'inside' || !k) return k;
    // closed: the tray does nothing, and whatever shows through the vents counts as the lid
    return k === 'base' ? null : byKey[k] && k !== 'mic' ? 'lid' : k;
  }
  function hover(k) {
    if (k === 'phone') k = null;
    if (k !== hovered) { hovered = k; canvas.classList.toggle('point', !!k); wake(); }
  }
  // moves in on one part of the open box, or back out again
  function closeUp(k) {
    picked = k; hovered = null;
    swing = { polar: k ? .92 : SHOTS.inside.polar, turn: SHOTS.inside.turn }; wake();
  }
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; hover(null); });
  canvas.addEventListener('pointermove', e => { if (!e.buttons && e.pointerType === 'mouse') hover(hit(e)); });
  canvas.addEventListener('pointerleave', () => hover(null));
  canvas.addEventListener('click', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const k = hit(e); if (e.pointerType !== 'mouse') hover(null);
    if (picked) closeUp(null);                                   // any press leaves the close-up
    else if (mode === 'inside' && byKey[k] && k !== 'lid') closeUp(k);
    else if (k && k !== 'phone') press(k);
  });

  /* ---------- animation: runs only while something moves ---------- */
  const open = G.parts.map(() => 0), glow = { seam: 0, mic: 0 }, tint = new T.Color(), white = new T.Color('#fff'), offLight = new T.Color('#15181a');
  let last = 0, running = false, spin = 0;
  function wake() { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } }
  const lit = k => blink.left > 0 && blink.key === k && (reduce || blink.left % .4 > .18);
  function frame(now) {
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    let busy = aim(dt);
    if (blink.left > 0) { blink.left -= dt; busy = true; }
    // the part to press next breathes slowly
    const waiting = mode === 'start' || phase === 'done' ? next() : null;
    const breath = reduce ? 1 : .5 - .5 * Math.cos(now / 1000 * 2.6);
    if (waiting && !reduce) busy = true;
    if (controls.update()) busy = true;

    // session
    if (phase === 'listening' || phase === 'writing') {
      busy = true; if (phase === 'writing' || cables.mic.on && written < words.length) clock += dt;
      while (phase === 'listening' && written < words.length && clock >= wordAt) writeWord();
      if (phase === 'writing' && clock >= wordAt) showSummary();
    }

    // parts
    G.parts.forEach((p, i) => {
      const to = mode === 'inside' ? 1 : 0, lag = mode === 'inside' ? 2.4 + i * .5 : 5.5;
      const d = to - open[i]; open[i] = reduce || Math.abs(d) < .0005 ? to : open[i] + d * (1 - Math.exp(-dt * lag));
      if (open[i] !== to) busy = true;
      p.group.position.y = p.lift * open[i];
      const dim = picked && picked !== p.key ? .1 : picked ? 1.25 : hovered === p.key || lit(p.key) ? 1.6 : 1;
      if (Math.abs(dim - p.dim) > .004) { busy = true; p.dim += (dim - p.dim) * (reduce ? 1 : 1 - Math.exp(-dt * 10)); }
      else p.dim = dim;
      p.group.visible = !(picked && p.dim < .16 && i > G.parts.indexOf(byKey[picked]));   // nothing above blocks a close-up
      p.mats.forEach(({ m, base }) => m.color.copy(base).multiplyScalar(p.dim));
    });
    const opened = open[1];
    G.phone.visible = opened < .98;
    G.phoneMats.forEach(m => { m.transparent = opened > .001; m.opacity = 1 - opened; });

    // cables
    for (const [k, c] of Object.entries(cables)) {
      const to = c.on ? 1 : 0;
      if (c.at !== to) { busy = true; c.at = reduce ? to : clamp(c.at + (to ? 1 : -1) * dt / .7); }
      if (k !== 'mic') placeCable(k);
      c.mat.color.copy(c.base).multiplyScalar(lit('cable-' + k) ? 9 : hovered === 'cable-' + k ? 3 : waiting === 'cable-' + k ? 1 + 3 * breath : 1);
    }
    cables.mic.mat.transparent = opened > .001; cables.mic.mat.opacity = 1 - opened;
    cables.mic.group.visible = opened < .5;

    // mic
    const micTo = phase === 'listening' || micOut ? 1 : 0;
    if (micT !== micTo) { busy = true; micT = reduce ? micTo : clamp(micT + (micTo ? 1 : -1) * dt / 1.7); }
    placeMic(micT);

    // lights
    const t = now / 1000, voice = talking() ? .45 + .3 * Math.sin(t * 9) * Math.sin(t * 3.7) + .25 * Math.sin(t * 17) : 0;
    const seamTo = phase === 'listening' ? 1 : phase === 'writing' ? .55 + .45 * Math.sin(t * 7) : phase === 'done' ? .7 : powered ? .5 : 0;
    const hears = powered && cables.mic.on, micLight = !hears ? 0 : phase === 'listening' ? 1 : phase === 'writing' ? .4 : 0;
    const fade = reduce ? 1 : 1 - Math.exp(-dt * 6);
    if (Math.abs(seamTo - glow.seam) + Math.abs(micLight - glow.mic) > .004) busy = true;
    glow.seam += (seamTo - glow.seam) * fade; glow.mic += (micLight - glow.mic) * fade;
    G.seamMat.color.copy(accent).multiplyScalar((.05 + .95 * glow.seam) * (mode === 'inside' ? byKey.base.dim : 1));
    const pushing = hovered === 'button' || lit('button');
    G.buttonMat.color.copy(pushing ? white : accent).multiplyScalar(pushing || powered ? 1 : waiting === 'button' ? .15 + .85 * breath : .15);
    boxGlow.material.opacity = .13 * glow.seam * (1 - opened);
    micGlow.material.opacity = glow.mic * (.1 + .16 * voice) * ease(.7, 1, micT);
    const n = G.lights.count;
    for (let i = 0; i < n; i++) {
      const wave = voice ? clamp(.35 + voice * (.6 + .6 * Math.sin(i / n * Math.PI * 6 + t * 4) * Math.sin(i / n * Math.PI * 4 - t * 6))) : .4;
      G.lights.setColorAt(i, tint.copy(offLight).lerp(accent, Math.max(glow.mic * wave, waiting === 'mic' ? .55 * breath : 0)).multiplyScalar(byKey.mic.dim));
    }
    G.lights.instanceColor.needsUpdate = true;
    const hint = mode !== 'inside' && (hovered === 'mic' || lit('mic'));
    G.dot.material.color.copy(hint ? white : accent).multiplyScalar(hint ? 1 : !hears ? .08 : mix(.55, 1, glow.mic) * byKey.mic.dim);

    // fan
    const fanTo = powered && (opened > .02 || mode === 'session' && phase !== 'done') ? 9 : 0; spin += (fanTo - spin) * (1 - Math.exp(-dt * 1.5));
    if (!reduce && spin > .02) { G.rotor.rotation.y += spin * dt; busy = true; }

    renderer.render(scene, camera);
    if (busy) requestAnimationFrame(frame); else running = false;
  }

  camera.position.setFromSpherical(new T.Spherical(700, SHOTS.start.polar, SHOTS.start.turn));
  addEventListener('resize', resize);
  refresh(); resize();
}
