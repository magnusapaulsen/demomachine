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
  const PARTS = {
    mic: ['Mic', 'Picks up the whole table. It rests in the lid and is lifted out for a session.'],
    lid: ['Lid', 'Holds the mic. Air moves through the slots in the sides and under the mic.'],
    fan: ['Fan', 'Flat and speed controlled. The board turns it up only when the box works hard.'],
    heatsink: ['Heatsink', 'Spreads the heat from the computer over its fins.'],
    module: ['Computer', 'An Nvidia Jetson module. It runs the speech model and the language model that writes the summary.'],
    board: ['Main board', 'Our own board. It connects the computer to power, the laptop and the mics.'],
    ssd: ['Storage', 'Keeps the models and the recordings. They stay in the box.'],
    base: ['Tray', 'Holds everything in place. The case is about 125 \u00d7 120 \u00d7 63 mm.']
  };
  const INSIDE = ['Inside the box', 'Pick a part to see what it does. Press the lid to close the box.'];

  /* ---------- 3D setup ---------- */
  const canvas = $('view'), css = getComputedStyle(document.documentElement);
  const accent = new T.Color(css.getPropertyValue('--accent').trim());
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) {
    $('start').querySelector('p').textContent = 'This demo needs WebGL, which is turned off in this browser.';
    $('start').querySelector('.row').hidden = true;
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
  const boxFall = (half, r, reach) => blurred(128, (c, s) => {
    const im = c.createImageData(s, s), ext = half + reach;
    for (let i = 0; i < s * s; i++) {
      const x = Math.abs(((i % s) + .5) / s * 2 - 1) * ext - half + r, y = Math.abs((Math.floor(i / s) + .5) / s * 2 - 1) * ext - half + r;
      const d = Math.hypot(Math.max(x, 0), Math.max(y, 0)) + Math.min(Math.max(x, y), 0) - r;
      const v = Math.pow(1 - Math.min(1, Math.max(0, d / reach)), 2.6) * 255;
      im.data.set([v, v, v, 255], i * 4);
    }
    c.putImageData(im, 0, 0);
  });
  const ground = (size, material, y) => { const m = new T.Mesh(new T.PlaneGeometry(size, size).rotateX(-Math.PI / 2), material); m.position.y = y; scene.add(m); return m; };
  const table = ground(1500, new T.MeshStandardMaterial({ color: '#0c0d0e', roughness: .75, metalness: 0, transparent: true, alphaMap: radial([[0, 255], [.18, 170], [.42, 40], [.7, 0], [1, 0]]) }), 0);
  table.receiveShadow = true;
  const shadeMat = map => new T.MeshBasicMaterial({ color: '#000', alphaMap: map, transparent: true, opacity: .85, depthWrite: false });
  const glowMat = map => new T.MeshBasicMaterial({ color: accent, map, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
  const boxShade = ground(134 + 80, shadeMat(boxFall(67, 11, 40)), .15);
  const boxGlow = ground(134 + 280, glowMat(boxFall(67, 11, 140)), .3);
  const micShade = ground(54 + 36, shadeMat(boxFall(27, 27, 18)), .2);
  const micGlow = ground(54 + 200, glowMat(boxFall(27, 27, 100)), .4);

  // the phone lies in front of the box
  const PHONE_SPOT = [-22, 0, 126];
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
    const body = new T.Mesh(new T.BoxGeometry(17, h, w), mat), tip = new T.Mesh(new T.BoxGeometry(9, th, tw).translate(-12.5, 0, 0), tipMat);
    const reach = new T.Mesh(new T.BoxGeometry(30, 20, 21)); reach.visible = false;   // easier to press
    plug.add(body, tip, reach);
    [wire, body, tip].forEach(m => { m.castShadow = true; });
    [wire, body, tip, reach].forEach(m => { m.userData.part = 'cable-' + k; });
    const group = new T.Group(); group.add(plug, wire); scene.add(group);
    cables[k] = { group, plug, wire, mat, h, z: G.PORTS[k][0], on: true, at: 1, drawn: -1, base: mat.color.clone() };
  });
  // moves the plug and returns the point where the wire leaves it
  function placePlug(c) {
    const out = ease(0, .55, 1 - c.at), drop = ease(.45, 1, 1 - c.at);
    c.plug.position.set(G.W / 2 + 9 + 34 * out, mix(14, c.h / 2 + .2, drop), c.z);
    return c.plug.position.clone().add(v(8, 0, 0));
  }
  const ROUTES = {                          // from the plug to somewhere off the table
    power: [[150, 1.9, -62], [250, 1.9, -150], [470, 1.9, -330], [800, 1.9, -560]],
    laptop: [[155, 1.9, -22], [260, 1.9, -60], [480, 1.9, -190], [820, 1.9, -330]]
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
  const MIC_SPOT = v(118, 0, 128);          // where the mic stands on the table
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
      between([57, 71.5, 8], [e.x + 34, 1.9, 82], hump),
      between([79, 56, 18], [e.x + 26, 1.9, 60], hump * .5),
      between([e.x + 13, e.y + 11, c.z - 4], [e.x + 14, e.y - 5, c.z + 8], 0),
      e
    ]);
  }

  /* ---------- view ---------- */
  const controls = new T.OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: .07, enablePan: false, enableZoom: false, minPolarAngle: .35, maxPolarAngle: 1.5, rotateSpeed: .7 });
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // what each mode looks at: the centre, and how much room it needs
  const SHOTS = {
    start: { x: -2, y: 18, z: 38, w: 334, h: 235, polar: 1.0, turn: .74 },
    session: { x: 2, y: 14, z: 42, w: 334, h: 235, polar: .95, turn: .7 },
    inside: { x: 0, y: 192, z: 0, w: 250, h: 445, polar: 1.2, turn: .62 }
  };
  let mode = 'start', small = false, area = { x: 0, y: 0, w: 1, h: 1 }, shift = null;
  const look = { x: 0, y: 30, z: 0, dist: 700 };
  let swing = null;                          // camera turn in progress: {polar, turn}

  function goal() {
    const s = SHOTS[mode], f = Math.tan(camera.fov * Math.PI / 360) * 2;
    return { x: s.x, y: s.y, z: s.z, dist: Math.max(s.h / (f * area.h / innerHeight), s.w / (f * area.w / innerHeight)) };
  }
  // the free part of the screen, beside the text on a computer and above it on a phone
  function measure() {
    small = innerWidth <= 800;
    const visible = [...$('side').children].find(e => !e.hidden).getBoundingClientRect();
    area = small ? { x: 0, y: 8, w: innerWidth, h: Math.max(180, visible.top - 16) }
      : { x: visible.right + 10, y: 20, w: innerWidth - visible.right - 30, h: innerHeight - 40 };
    if (mode === 'inside') area.w -= small ? 96 : 60;   // room for the names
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
  let powered = false;
  let clock = 0, wordAt = 0, words = [], written = 0, micT = 0, picked = null, hovered = null;

  function setMode(m) {
    mode = m;
    ['start', 'session', 'inside'].forEach(id => { $(id).hidden = id !== m; });
    $('names').hidden = m !== 'inside'; $('lines').style.display = m === 'inside' ? '' : 'none';
    if (m !== 'session') phase = 'idle';
    if (m === 'inside') pick(null);
    hover(null); refresh();
    swing = { polar: SHOTS[m].polar, turn: SHOTS[m].turn };
    measure(); wake();
  }
  function listen() {
    phase = 'listening'; clock = 0; written = 0; wordAt = reduce ? .2 : 1.9;
    words = [];
    ROLES[role].talk.forEach(([who, line], i) => line.split(' ').forEach((w, j, all) => words.push({ w, who, first: !j, pause: j === all.length - 1 ? .75 : 0 })));
    const list = document.createElement('dl'); $('paper').replaceChildren(list); $('paper').className = '';
    $('state').textContent = 'Listening'; refresh(); $('stop').textContent = 'Stop and summarise'; $('stop').hidden = false;
    [...$('roles').children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.role === role)));
    if (mode !== 'session') setMode('session'); else wake();
  }
  function summarise() {
    phase = 'writing'; wordAt = clock + 1.6; $('state').textContent = 'Writing the summary'; $('stop').hidden = true; wake();
  }
  function showSummary() {
    phase = 'done';
    const list = document.createElement('dl');
    ROLES[role].summary.forEach(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; list.append(t, d); });
    $('paper').replaceChildren(list); $('paper').className = 'summary'; $('paper').scrollTop = 0;
    $('state').textContent = 'Summary ready'; $('stop').textContent = 'Start again'; $('stop').hidden = false; wake();
  }
  function writeWord() {
    const { w, who, first, pause } = words[written++], list = $('paper').firstChild;
    if (first) { const t = document.createElement('dt'); t.textContent = who; list.append(t, document.createElement('dd')); }
    list.lastChild.append((first ? '' : ' ') + w);
    $('paper').scrollTop = $('paper').scrollHeight;
    wordAt += .12 + w.length * .022 + pause;
    if (written === words.length) $('state').textContent = 'Conversation finished';
  }
  const talking = () => phase === 'listening' && cables.mic.on && clock > 1.7 && written < words.length;

  /* ---------- the box itself: power, cables, lid, mic ---------- */
  const say = text => { $('hint').textContent = text; };
  const usable = () => powered && cables.mic.on;
  // the next thing to press, used for the main button and the ring on the model
  function next() {
    if (!cables.power.on) return ['cable-power', 'Plug in the power'];
    if (!powered) return ['button', 'Turn it on'];
    if (!cables.mic.on) return ['cable-mic', 'Plug in the mic'];
    return ['mic', 'Start a conversation'];
  }
  function label(k) {                        // what a press on this part will do
    if (k === 'button') return powered ? 'Turn off' : 'Turn on';
    if (k.startsWith('cable-')) { const c = k.slice(6); return (cables[c].on ? 'Unplug the ' : 'Plug in the ') + c; }
    if (k === 'phone') return 'A normal phone, for scale';
    if (k === 'lid') return mode === 'inside' ? 'Close the box' : 'Open the box';
    if (mode === 'inside') return PARTS[k][0];
    return phase === 'listening' ? 'Stop and summarise' : 'Start a conversation';
  }
  function refresh() {
    $('go').textContent = next()[1];
    const cut = !cables.laptop.on; $('away').hidden = !cut; $('paper').hidden = cut;
    if (!cut) $('paper').scrollTop = phase === 'listening' ? $('paper').scrollHeight : 0;
    if (phase === 'listening') $('state').textContent = !cables.mic.on ? 'Mic unplugged, waiting' : words.length && written === words.length ? 'Conversation finished' : 'Listening';
    [...$('keys').children].forEach(b => { b.textContent = label(b.dataset.key); });
    wake();
  }
  function setPower(on, why) {
    const busy = mode === 'session';
    powered = on;
    if (!on && busy) setMode('start');
    say(on ? 'The box is on. Press the mic to start a conversation.' : why || (busy ? 'The box is off, so the conversation ended.' : 'The box is off.'));
    refresh();
  }
  function togglePlug(k) {
    const c = cables[k]; c.on = !c.on;
    if (k === 'power') {
      if (!c.on && powered) setPower(false, 'The box lost power and turned off. It has no battery.');
      else say(c.on ? 'Power is connected. Press the power button.' : 'The power cable is out.');
    } else if (k === 'laptop') say(c.on ? 'The laptop is connected. Transcripts and summaries show up there.' : 'The laptop is unplugged. The box still works, but you cannot see the text.');
    else say(c.on ? 'The mic is connected.' : 'The mic is unplugged. The box cannot hear anything.');
    refresh();
  }
  // everything that can be pressed ends up here, from the model, the buttons and the keyboard
  function press(k) {
    if (k === 'button') {
      if (!powered && !cables.power.on) say('Nothing happens. Plug in the power cable first.');
      else setPower(!powered);
    } else if (k.startsWith('cable-')) togglePlug(k.slice(6));
    else if (k === 'lid') {
      if (mode === 'inside') setMode('start');
      else if (phase === 'listening' || phase === 'writing') $('state').textContent = 'Stop the conversation before you open the box';
      else setMode('inside');
    } else if (k === 'mic') {
      if (phase === 'listening') summarise();
      else if (phase === 'writing') return;
      else if (usable()) listen();
      else { if (mode !== 'start') setMode('start'); say(!powered ? 'The mic needs the box to be on. ' + (cables.power.on ? 'Press the power button first.' : 'Plug in the power cable first.') : 'Plug in the mic cable first.'); }
    }
  }

  function pick(k) {
    picked = picked === k ? null : k;
    const [name, text] = picked ? PARTS[picked] : INSIDE;
    $('partName').textContent = name; $('detail').textContent = text;
    [...$('names').children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.part === picked)));
    wake();
  }

  $('roles').innerHTML = Object.entries(ROLES).map(([k, r]) => `<button data-role="${k}">${r.name}</button>`).join('');
  $('roles').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { role = b.dataset.role; if (usable()) listen(); else press('mic'); } });
  const order = [...G.parts].reverse();
  $('names').innerHTML = order.map(p => `<button data-part="${p.key}" aria-pressed="false">${PARTS[p.key][0]}</button>`).join('');
  $('names').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.part); });
  $('lines').innerHTML = order.map(() => '<path/>').join('');
  $('go').addEventListener('click', () => { press(next()[0]); if (mode === 'session') $('stop').focus({ preventScroll: true }); });
  $('keys').innerHTML = ['button', 'cable-power', 'cable-laptop', 'cable-mic'].map(k => `<button data-key="${k}"></button>`).join('');
  $('keys').addEventListener('click', e => { const b = e.target.closest('button'); if (b) press(b.dataset.key); });
  $('stop').addEventListener('click', () => press('mic'));
  $('quit').addEventListener('click', () => { setMode('start'); $('go').focus({ preventScroll: true }); });
  $('open').addEventListener('click', () => { setMode('inside'); $('shut').focus({ preventScroll: true }); });
  $('shut').addEventListener('click', () => { setMode('start'); $('open').focus({ preventScroll: true }); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode !== 'start') setMode('start'); });

  // clicks on the model
  const ray = new T.Raycaster(), at = new T.Vector2();
  const targets = [root, G.phone, ...Object.values(cables).map(c => c.group)];
  function hit(e) {
    at.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    ray.setFromCamera(at, camera);
    const found = ray.intersectObjects(targets, true).find(h => mode !== 'inside' || !['phone', 'cable-mic'].includes(h.object.userData.part));
    const k = found ? found.object.userData.part : null;
    if (mode === 'inside' || !k) return k;
    // closed: the tray does nothing, and whatever shows through the vents counts as the lid
    return k === 'base' ? null : byKey[k] && k !== 'mic' ? 'lid' : k;
  }
  function hover(k, e) {
    if (k !== hovered) { hovered = k; canvas.classList.toggle('point', !!k && k !== 'phone'); wake(); }
    $('tip').hidden = !k;
    if (!k) return;
    $('tip').textContent = label(k);
    const w = $('tip').offsetWidth, x = Math.min(e.clientX + 16, innerWidth - w - 8);
    $('tip').style.transform = `translate(${x}px,${Math.max(8, e.clientY - 40)}px)`;
  }
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; hover(null); });
  canvas.addEventListener('pointermove', e => { if (!e.buttons && e.pointerType === 'mouse') hover(hit(e), e); });
  canvas.addEventListener('pointerleave', () => hover(null));
  canvas.addEventListener('click', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const k = hit(e); hover(null);
    if (!k || k === 'phone') return;
    if (mode === 'inside' && PARTS[k] && k !== 'lid') pick(k); else press(k);
  });

  // ring around the next thing to press
  const spot = new T.Vector3();
  function placeMark() {
    const k = next()[0], show = mode === 'start' && open[1] < .02;
    $('mark').hidden = !show;
    if (!show) return;
    if (k === 'button') G.button.getWorldPosition(spot);
    else if (k === 'mic') spot.copy(G.body.position).setY(G.body.position.y + G.micHeight);
    else spot.copy(cables[k.slice(6)].plug.position);
    spot.project(camera);
    $('mark').style.transform = `translate(${(spot.x + 1) / 2 * innerWidth}px,${(1 - spot.y) / 2 * innerHeight}px)`;
  }

  /* ---------- names beside the open box ---------- */
  function placeNames(open) {
    const right = v(1, 0, 0).applyQuaternion(camera.quaternion), buttons = $('names').children, paths = $('lines').children;
    const mid = { mic: 6, lid: 48, fan: 50, heatsink: 38, module: 24, board: 13, ssd: 8, base: 14 };
    const half = { mic: 25, lid: 72, fan: 42, heatsink: 52, module: 54, board: 66, ssd: 32, base: 72 };
    const spots = order.map(p => {
      const c = v(0, mid[p.key] + p.group.position.y + (p.key === 'mic' ? G.micDock : 0), 0).addScaledVector(right, half[p.key]).project(camera);
      return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight];
    });
    const gap = small ? 34 : 40, x = Math.min(Math.max(...spots.map(s => s[0])) + (small ? 12 : 44), innerWidth - (small ? 96 : 120));
    let y = -1e9;
    const ys = spots.map(s => (y = Math.max(s[1], y + gap)));
    spots.forEach(([sx, sy], i) => {
      buttons[i].style.transform = `translate(${x}px,${ys[i]}px) translateY(-50%)`;
      paths[i].setAttribute('d', `M${sx} ${sy}L${x - 18} ${ys[i]}H${x - 2}`);
      paths[i].classList.toggle('on', order[i].key === picked);
    });
    $('names').style.opacity = $('lines').style.opacity = ease(.8, 1, open);
  }

  /* ---------- animation: runs only while something moves ---------- */
  const open = G.parts.map(() => 0), glow = { seam: 0, mic: 0 }, tint = new T.Color(), white = new T.Color('#fff'), offLight = new T.Color('#15181a');
  let last = 0, running = false, spin = 0;
  function wake() { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } }
  function frame(now) {
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    let busy = aim(dt);
    if (controls.update()) busy = true;

    // session
    if (phase === 'listening' || phase === 'writing') {
      busy = true; if (phase === 'writing' || cables.mic.on && written < words.length) clock += dt;
      while (phase === 'listening' && written < words.length && clock >= wordAt) writeWord();
      if (phase === 'writing' && clock >= wordAt) showSummary();
    }
    const secs = Math.floor(clock); $('clock').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

    // parts
    G.parts.forEach((p, i) => {
      const to = mode === 'inside' ? 1 : 0, lag = mode === 'inside' ? 2.4 + i * .5 : 5.5;
      const d = to - open[i]; open[i] = reduce || Math.abs(d) < .0005 ? to : open[i] + d * (1 - Math.exp(-dt * lag));
      if (open[i] !== to) busy = true;
      p.group.position.y = p.lift * open[i];
      const focus = picked || (mode === 'inside' && PARTS[hovered] ? hovered : null), lift = mode !== 'inside' && hovered === p.key ? 1.5 : 1, dim = mode === 'inside' && focus && focus !== p.key ? .3 : lift;
      if (Math.abs(dim - p.dim) > .004) { busy = true; p.dim += (dim - p.dim) * (reduce ? 1 : 1 - Math.exp(-dt * 10)); }
      else p.dim = dim;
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
      c.mat.color.copy(c.base).multiplyScalar(hovered === 'cable-' + k ? 3 : 1);
    }
    cables.mic.mat.transparent = opened > .001; cables.mic.mat.opacity = 1 - opened;
    cables.mic.group.visible = opened < .5;

    // mic
    const micTo = phase === 'listening' ? 1 : 0;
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
    G.buttonMat.color.copy(hovered === 'button' ? white : accent).multiplyScalar(hovered === 'button' ? 1 : powered ? .95 : .22);
    boxGlow.material.opacity = .13 * glow.seam * (1 - opened);
    micGlow.material.opacity = glow.mic * (.1 + .16 * voice) * ease(.7, 1, micT);
    const n = G.lights.count;
    for (let i = 0; i < n; i++) {
      const wave = voice ? clamp(.35 + voice * (.6 + .6 * Math.sin(i / n * Math.PI * 6 + t * 4) * Math.sin(i / n * Math.PI * 4 - t * 6))) : .4;
      G.lights.setColorAt(i, tint.copy(offLight).lerp(accent, glow.mic * wave).multiplyScalar(byKey.mic.dim));
    }
    G.lights.instanceColor.needsUpdate = true;
    const hint = hovered === 'mic' && mode !== 'inside';
    G.dot.material.color.copy(hint ? white : accent).multiplyScalar(hint ? 1 : !hears ? .08 : mix(.55, 1, glow.mic) * byKey.mic.dim);

    // fan
    const fanTo = powered && (opened > .02 || mode === 'session' && phase !== 'done') ? 9 : 0; spin += (fanTo - spin) * (1 - Math.exp(-dt * 1.5));
    if (!reduce && spin > .02) { G.rotor.rotation.y += spin * dt; busy = true; }

    renderer.render(scene, camera);
    placeMark();
    if (mode === 'inside') placeNames(open[open.length - 1]);
    if (busy) requestAnimationFrame(frame); else running = false;
  }

  camera.position.setFromSpherical(new T.Spherical(700, SHOTS.start.polar, SHOTS.start.turn));
  addEventListener('resize', resize);
  $('lines').style.display = 'none';
  refresh(); resize();
}
