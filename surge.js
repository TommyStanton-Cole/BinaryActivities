// Surge: flip switches so the current that gets through adds up to the number on the chip.
(() => {
    // ---- Pace: change the feel of the game here ----
    const PACE = {
        fourBits: 4,                       // how many 4-bit chips before the 8-bit ones
        // Seconds to answer: a base, plus some for every bit that needs flipping
        four: { base: 1.8, perBit: 0.7 },  // 1 bit 2.5s, 2 bits 3.2s, 3 bits 3.9s, 4 bits 4.6s
        eight: { base: 4, perBit: 1 },     // 2 bits 6s, 4 bits 8s, 7 bits 11s
        fourExtra: [2, 1.3, 0.7],          // extra seconds for the first few 4-bit chips
        eightExtra: [3, 2, 1],             // and for the first few 8-bit chips
        faster: 0.02,                      // after those, each 8-bit chip has 2% less time
        fastest: 0.7,                      // down to 70% of the full time
        // how far the current has got (0 to 1) when a share of the time (0 to 1) has gone
        fourCurve: x => 0.75 * x + 0.25 * x * x,
        eightCurve: x => 0.42 * x + 0.58 * x * x * x,  // creeps at first, then races at the end
        surge: 620                         // speed once the switches lock
    };
    // ---- Health, out of 100 ----
    const HEALTH = {
        least: 10, most: 90,               // lost for a near miss, and for being as far off as possible
        healFrom: 3,                       // healing starts at this many right in a row
        heal: 5, healMore: 10, moreFrom: 6 // health back per chip, and from six in a row
    };
    const damage = (off, n) => Math.round(HEALTH.least + (HEALTH.most - HEALTH.least) * off / ((1 << n) - 1));
    const healing = streak => streak >= HEALTH.moreFrom ? HEALTH.healMore : streak >= HEALTH.healFrom ? HEALTH.heal : 0;

    function seconds(s) {
        const eights = s.i - PACE.fourBits, bits = ones(s.target);
        if (eights < 0) return PACE.four.base + PACE.four.perBit * bits + (PACE.fourExtra[s.i] || 0);
        const speed = Math.max(PACE.fastest, 1 - PACE.faster * Math.max(0, eights - PACE.eightExtra.length + 1));
        return (PACE.eight.base + PACE.eight.perBit * bits) * speed + (PACE.eightExtra[eights] || 0);
    }

    const $ = id => document.getElementById(id);
    const canvas = $('board'), g = canvas.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const load = key => { try { return localStorage.getItem(key); } catch { return null; } };
    const keep = (key, value) => { try { localStorage.setItem(key, value); } catch {} };

    // real circuit boards come in these colours: [board, tracks, dark, name]
    const BOARDS = [['#12664a', '#1c7d5c', '#0b4532', 'Green'], ['#15549a', '#216bb9', '#0d3869', 'Blue'],
        ['#a32a35', '#bd3e49', '#701a23', 'Red'], ['#5b3596', '#7049ae', '#3b2068', 'Purple'], ['#2b2f36', '#3f454f', '#17191d', 'Black']];
    const CHIPS_PER_BOARD = 6;
    const HOT = '#ffd84a', COPPER = '#d39a45', INK = '#0a1512';

    let W, H, K, FLOW, GAP;                 // size in game units, pixels per unit, where the current sits, run-up
    let mode = 'demo', stages, front, next, score, chips, from = 0, bits = [], pops = [], shake = 0, clock = 0, think = 0, banner = 0, bannerText = '';
    let best = Number(load('surgeBest')) || 0, sound = load('surgeSound') !== 'off', lastTarget = 0, overAt = 0, ended = null;
    let health = 100, streak = 0, bestBefore = 0, verdict = null, glow = '', glowFor = 0;

    function size() {
        const w = $('game').clientWidth, h = $('game').clientHeight, short = h < 520 && w > h, tall = h > w, d = Math.min(2, devicePixelRatio || 1), k = Math.min(h / (short ? 440 : 620), w / 350);
        W = w / k; H = h / k; K = k * d;
        canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
        $('game').classList.toggle('short', short);
        $('game').classList.toggle('tall', tall);
        $('game').style.setProperty('--k', Math.max(0.86, k).toFixed(3));
        const hud = ($('hud').hidden ? 150 * k : $('hud').offsetTop + $('hud').offsetHeight) / k;
        FLOW = H - (short ? 40 : tall ? 130 : 100);
        GAP = Math.min(430, FLOW - hud - 82);
    }

    // ---- Chips and switches ----
    const ones = n => { let count = 0; for (; n; n >>= 1) count += n & 1; return count; };
    const value = (s, i) => 1 << (s.n - 1 - i);
    const total = s => s.on.reduce((sum, on, i) => sum + (on ? value(s, i) : 0), 0);
    const column = s => Math.min(s.n === 4 ? 82 : 62, (W - 6) / s.n);
    const X = (s, i) => W / 2 + (i - (s.n - 1) / 2) * column(s);
    const Y = u => FLOW - (u - front);
    const current = () => stages.find(s => !s.lock);

    function target(i, n) {
        const eights = i - PACE.fourBits;
        const [low, high] = i === 0 ? [1, 1] : i === 1 ? [2, 2] : n === 4 ? [2, 4] : eights < 2 ? [2, 3] : eights < 5 ? [3, 4] : [2, 7];
        let t;
        do t = 1 + Math.floor(Math.random() * ((1 << n) - 1)); while (ones(t) < low || ones(t) > high || t === lastTarget);
        return lastTarget = t;
    }
    function add() {
        const i = next++, n = i < PACE.fourBits ? 4 : 8, last = stages[stages.length - 1], u = last ? last.end : 0, at = u + GAP;
        stages.push({ i, n, target: target(i, n), u, fan: at - 145, at, stop: at - 38, join: at + 52, end: at + 165, on: Array(n).fill(false), time: 0, lock: false, done: false });
    }
    function begin(start, playing) {
        from = start; front = 0; next = start; stages = []; score = 0; chips = 0; bits = []; pops = []; shake = 0; banner = 0;
        health = 100; streak = 0; verdict = null; glow = ''; bestBefore = best;
        mode = playing ? 'play' : 'demo';
        show(playing ? null : 'start');
        size();
        while (stages.length < 3) add();
        if (playing) { Sound.wake(); $('game').scrollIntoView({ block: 'nearest' }); }
        update();
    }

    function flip(s, i) {
        if (!s || s.lock || i < 0 || i >= s.n) return;
        s.on[i] = !s.on[i];
        burst(X(s, i), Y(s.at), s.on[i] ? HOT : '#c9d6d0', 9);
        if (s.on[i]) pops.push({ x: X(s, i), y: Y(s.at) - 52, text: '+' + value(s, i), life: 0.7 });
        Sound.flip(s.on[i], i / s.n);
        update();
    }
    function send() {
        const s = current();
        if (mode !== 'play' || verdict || !s || s.i === 0 && total(s) !== s.target || stages.some(q => q.lock && !q.done)) return;
        s.early = Math.floor(Math.max(0, seconds(s) - s.time));
        s.lock = true;
        Sound.send();
        update();
    }

    function step(dt) {
        clock += dt; shake = Math.max(0, shake - dt); banner = Math.max(0, banner - dt);
        for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 380 * dt; b.life -= dt; }
        bits = bits.filter(b => b.life > 0);
        for (const p of pops) { p.y -= 48 * dt; p.life -= dt; }
        pops = pops.filter(p => p.life > 0);
        if (glowFor > 0 && (glowFor -= dt) <= 0) { glow = ''; update(); }
        if (mode === 'over') return;
        if (verdict) {                          // hold everything still while they read what went wrong
            if ((verdict.time -= dt) <= 0) { verdict = null; update(); }
            return;
        }

        const running = stages.find(s => s.lock && !s.done);
        if (running) {                          // the switches are locked: everything rushes through
            front = Math.min(running.end - 30, front + PACE.surge * dt);
            if (front >= running.end - 30) arrive(running);
            return;
        }
        const s = current(), begins = s.i === from ? 0 : s.u - 30;
        s.time += dt;
        const share = Math.min(1, s.time / seconds(s));
        front = begins + (s.stop - begins) * (s.n === 4 ? PACE.fourCurve : PACE.eightCurve)(share);
        if (mode === 'demo') {
            think -= dt;
            if (think <= 0) {
                think = 0.6;
                const i = s.on.findIndex((on, k) => !on && s.target & value(s, k));
                if (i >= 0) flip(s, i);
            }
        }
        // the very first chip waits until it is right, so nobody crashes while finding out what to do
        if (share >= 1 && !(s.i === 0 && total(s) !== s.target)) { s.early = 0; s.lock = true; Sound.send(); update(); }
    }

    function arrive(s) {
        s.done = true;
        const sent = total(s), y = Y(s.end);
        if (sent !== s.target) {
            burst(W / 2, y, '#ff5a3c', 90); shake = 0.45; Sound.crash();
            if (mode === 'demo') return begin(2, false);
            const off = Math.abs(sent - s.target), lost = Math.min(health, damage(off, s.n));
            health -= lost; streak = 0; feel('hurt');
            if (!health) {
                mode = 'over'; ended = s; overAt = performance.now() + 1100;
                setTimeout(gameOver, 1100);
                return update();
            }
            verdict = { time: 2.8, lines: [`Sent ${sent}, needed ${s.target}`, `${off} off: -${lost} health`, `${s.target} = ${parts(s).join('+')}`] };
        } else {
            chips++; streak++; score += 10 + s.early;
            if (mode === 'play' && score > best) { best = score; keep('surgeBest', best); }
            burst(W / 2, y, HOT, 60); shake = 0.14; Sound.power(chips);
            pops.push({ x: W / 2, y: y - 60, text: s.early ? `+10  +${s.early} early` : '+10', life: 1.1, big: true });
            const gain = Math.min(100 - health, healing(streak));
            if (gain && mode === 'play') {
                health += gain; feel('heal');
                pops.push({ x: W / 2, y: y - 100, text: `${streak} in a row: +${gain} health`, life: 1.8, colour: '#8dff9b' });
            }
        }
        const before = look(s.i), after = look(s.i + 1);
        if (s.i + 1 === PACE.fourBits) say('Now 8 bits!');
        else if (after !== before) say(after[3] + ' board!');
        else if (s.n === 8 && s.i % 5 === 0 && s.i < 20) say('Getting faster!');
        if (stages[0] !== s) stages.shift();
        while (stages.length < 4) add();
        update();
    }
    const feel = kind => { glow = kind; glowFor = 1.8; };
    const parts = s => s.on.map((_, i) => s.target & value(s, i)).filter(Boolean);
    const say = text => { bannerText = text; banner = 1.6; };
    const look = i => BOARDS[Math.floor(i / CHIPS_PER_BOARD) % BOARDS.length];

    // ---- Words around the game ----
    function show(id) {
        for (const s of ['start', 'over', 'paused']) $(s).hidden = s !== id;
        $('hud').hidden = id === 'start';
        $('send').hidden = id !== null;
        $('bestLine').textContent = best ? `Best score on this device: ${best}` : '';
        document.activeElement?.blur();
    }
    function update() {
        if (mode === 'demo') return;
        const s = verdict || mode === 'over' ? [...stages].reverse().find(q => q.done) : stages.find(q => !q.done), sum = total(s), left = s.target - sum;
        const used = s.on.map((on, i) => on ? value(s, i) : 0).filter(Boolean);
        $('make').textContent = `Make ${s.target}`;
        $('score').innerHTML = `Score ${score}<br>Best ${Math.max(best, score)}`;
        $('sum').textContent = used.length ? `${used.join('+')} = ${sum}` : '';
        $('sum').className = used.length > 4 ? 'longer' : used.length > 3 ? 'long' : '';
        $('points').textContent = `\u2764\uFE0F ${health}`;
        $('life').style.width = $('lost').style.width = `${health}%`;
        $('life').className = health > 50 ? '' : health > 25 ? 'mid' : 'low';
        $('tank').setAttribute('aria-label', `Health ${health} out of 100`);
        const wait = HEALTH.healFrom - 1 - streak;
        $('health').className = glow;
        $('healNote').textContent = health === 100 ? 'Full health' : wait > 0 ? `${wait + 1} more to heal` : `Next: +${Math.min(100 - health, healing(streak + 1))}`;
        $('left').textContent = left > 0 ? `${left} to go!` : left ? `${-left} too many!` : 'Spot on!';
        $('left').className = (left > 0 ? '' : left ? 'over' : 'yes') + (used.length > 4 ? ' small' : '');
    }
    function gameOver() {
        if (mode !== 'over') return;
        const s = ended, record = score > bestBefore;
        $('overTitle').textContent = record ? `New best: ${score}!` : `Score: ${score}`;
        $('overWhy').innerHTML = `You sent <b>${total(s)}</b>. The chip needed <b>${s.target}</b>.`;
        $('overBits').innerHTML = s.on.map((on, i) => `<div>${value(s, i)}<b class="${on !== !!(s.target & value(s, i)) ? 'bad' : on ? 'on' : ''}">${on ? 1 : 0}</b></div>`).join('');
        $('overSum').innerHTML = `<b>${s.target} = ${parts(s).join(' + ')}</b><br><span class="small">Red switches needed flipping. Chips powered: ${chips}</span>`;
        show('over');
        update();
    }
    function pause() { if (mode === 'play') { mode = 'paused'; show('paused'); } }
    function resume() { if (mode === 'paused') { mode = 'play'; show(null); Sound.wake(); } }

    // ---- Sound: made here, so there are no files to load ----
    const Sound = (() => {
        let a, out, music, noise, beat = 0, when = 0;
        const hz = n => 440 * 2 ** ((n - 69) / 12);
        function tone(n, t, length, type, volume, to, bus = out, cut = 0) {
            const o = a.createOscillator(), v = a.createGain();
            o.type = type; o.frequency.setValueAtTime(hz(n), t);
            if (to) o.frequency.exponentialRampToValueAtTime(hz(to), t + length);
            v.gain.setValueAtTime(volume, t); v.gain.exponentialRampToValueAtTime(0.0008, t + length);
            if (cut) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f).connect(v); } else o.connect(v);
            v.connect(bus); o.start(t); o.stop(t + length + 0.02);
        }
        function hiss(t, length, volume, high, bus = out) {
            const s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain();
            s.buffer = noise; f.type = 'highpass'; f.frequency.value = high;
            v.gain.setValueAtTime(volume, t); v.gain.exponentialRampToValueAtTime(0.0008, t + length);
            s.connect(f).connect(v).connect(bus); s.start(t, Math.random() * 0.4, length + 0.02);
        }
        const on = () => sound && a && a.state === 'running' && mode !== 'demo';
        const ROOTS = [40, 40, 43, 38];
        return {
            wake() {
                try {
                    if (!a) {
                        a = new (window.AudioContext || window.webkitAudioContext)();
                        out = a.createDynamicsCompressor(); out.connect(a.destination);
                        music = a.createGain(); music.gain.value = 0.42; music.connect(out);
                        noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
                        const d = noise.getChannelData(0);
                        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
                    }
                    if (a.state !== 'running') a.resume().catch(() => {});
                } catch { a = null; }
            },
            flip(up, place) { if (on()) tone(up ? 76 - place * 12 : 55, a.currentTime, 0.09, 'square', 0.12, up ? 83 - place * 12 : 50); },
            send() { if (on()) { tone(45, a.currentTime, 0.4, 'sawtooth', 0.18, 81, out, 3000); hiss(a.currentTime, 0.35, 0.15, 2500); } },
            power(n) { if (on()) [0, 4, 7, 12].forEach((k, i) => tone(64 + n % 6 + k, a.currentTime + i * 0.05, 0.35, 'square', 0.1)); },
            crash() { if (on()) { hiss(a.currentTime, 0.7, 0.5, 200); tone(50, a.currentTime, 0.6, 'sawtooth', 0.3, 20); } },
            // the beat speeds up as the current closes in
            tick() {
                if (!on() || mode !== 'play' || verdict) { when = 0; return; }
                if (when < a.currentTime) when = a.currentTime + 0.03;
                while (when < a.currentTime + 0.12) {
                    const s = current(), near = s ? Math.min(1, s.time / seconds(s)) : 1, st = beat % 16, root = ROOTS[Math.floor(beat / 16) % 4];
                    if (st % 4 === 0) tone(48, when, 0.15, 'sine', 0.9, 26, music);
                    if (st % 8 === 4) hiss(when, 0.12, 0.3, 1500, music);
                    if (st % 2) hiss(when, 0.03, 0.08 + near * 0.12, 7000, music);
                    if (st % 4) tone(root, when, 0.13, 'sawtooth', 0.35, 0, music, 400 + near * 1400);
                    if (near > 0.5 || st % 4 === 2) tone(root + 24 + [0, 7, 12, 15, 12, 7, 10, 7][st % 8], when, 0.12, 'square', 0.09, 0, music, 2600);
                    beat++;
                    when += 60 / (112 + Math.min(24, chips * 1.5) + near * near * 26) / 4;
                }
            }
        };
    })();

    // ---- Drawing ----
    function burst(x, y, colour, count) {
        for (let i = 0; i < count && bits.length < 260; i++) {
            const angle = Math.random() * 6.3, v = 50 + Math.random() * 280, life = 0.4 + Math.random() * 0.4;
            bits.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 50, life, colour: Math.random() < 0.3 ? 'white' : colour, size: 3 + Math.random() * 4 });
        }
    }
    function box(x, y, w, h, r, colour) { g.fillStyle = colour; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); }
    function write(text, x, y, px, colour, align = 'center') { g.font = `bold ${px}px Arial, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = colour; g.fillText(text, x, y); }
    function line(points, colour, width, dash) {
        g.strokeStyle = colour; g.lineWidth = width; g.lineJoin = g.lineCap = 'round';
        g.setLineDash(dash || []); g.lineDashOffset = dash ? -clock * (calm ? 30 : 130) : 0;
        g.beginPath(); for (const [x, u] of points) g.lineTo(x, Y(u)); g.stroke(); g.setLineDash([]);
    }
    const route = (s, i) => { const x = X(s, i); return [[W / 2, s.u], [W / 2, s.fan], [x, s.fan + 55], [x, s.join], [W / 2, s.join + 50], [W / 2, s.end]]; };
    function upTo(points, u) { // the part of a track the current has reached
        const out = [];
        for (let i = 0; i < points.length; i++) {
            if (points[i][1] <= u) { out.push(points[i]); continue; }
            if (i) { const [ax, au] = points[i - 1], [bx, bu] = points[i], k = (u - au) / (bu - au); out.push([ax + (bx - ax) * k, u]); }
            break;
        }
        return out;
    }
    function scenery(look) {
        g.fillStyle = look[0]; g.fillRect(0, 0, W, H);
        const far = front * 0.55, first = Math.floor((far - 200) / 120);
        for (let r = first; r < first + H / 120 + 4; r++) {
            const y = H - (r * 120 - far), seed = ((r * 7919) % 101 + 101) % 101;
            for (let c = -1; c < W / 170 + 1; c++) {
                const kind = (seed + c * 37 + 370) % 5, x = c * 170 + seed * 1.3;
                g.strokeStyle = g.fillStyle = look[1]; g.lineWidth = 5; g.lineJoin = g.lineCap = 'round';
                g.beginPath(); g.moveTo(x, y + 60); g.lineTo(x, y + 14); g.lineTo(x + 26, y - 12); g.lineTo(x + 26, y - 60); g.stroke();
                if (kind === 0) { box(x + 48, y - 14, 58, 34, 4, look[2]); for (let p = 0; p < 4; p++) { box(x + 54 + p * 13, y - 21, 6, 7, 1, look[1]); box(x + 54 + p * 13, y + 20, 6, 7, 1, look[1]); } }
                else if (kind === 1) { g.fillStyle = look[2]; g.beginPath(); g.arc(x + 74, y, 21, 0, 7); g.fill(); g.fillStyle = look[1]; g.beginPath(); g.arc(x + 74, y, 15, 0, 7); g.fill(); }
                else if (kind === 2) { g.beginPath(); g.moveTo(x + 40, y); g.lineTo(x + 112, y); g.stroke(); box(x + 54, y - 9, 44, 18, 8, look[2]); for (let p = 0; p < 3; p++) box(x + 62 + p * 11, y - 9, 5, 18, 0, look[1]); }
                else { g.beginPath(); g.arc(x + 26, y - 60, 9, 0, 7); g.fill(); g.fillStyle = look[0]; g.beginPath(); g.arc(x + 26, y - 60, 4, 0, 7); g.fill(); }
            }
        }
    }
    function draw() {
        const playing = current() || stages[0], colours = look(playing.i);
        g.setTransform(K, 0, 0, K, 0, 0);
        g.save();
        if (shake && !calm) g.translate((Math.random() - 0.5) * shake * 34, (Math.random() - 0.5) * shake * 34);
        scenery(colours);
        for (const s of stages) {
            const width = s.n === 8 ? 7 : 9;
            for (let i = 0; i < s.n; i++) line(route(s, i), colours[2], width + 6);
            for (let i = 0; i < s.n; i++) line(route(s, i), COPPER, width);
        }
        // the stream: every path as far as its switch, and on through the ones switched on
        line([[W / 2, front - 300], [W / 2, Math.min(front, stages[0].u)]], HOT, 14);
        for (const s of stages) {
            if (s.u > front) continue;
            const paths = s.on.map((on, i) => upTo(route(s, i), Math.min(front, on && s.lock ? s.end : s.stop))).filter(p => p.length > 1);
            for (const p of paths) line(p, 'rgba(255,216,74,0.35)', s.n === 8 ? 17 : 23);
            for (const p of paths) line(p, HOT, s.n === 8 ? 9 : 12);
            for (const p of paths) line(p, 'white', 5, [0.1, 16]);
        }
        for (const s of stages) { switches(s, s === playing); chip(s); }
        for (const b of bits) { g.globalAlpha = Math.min(1, b.life * 3); g.fillStyle = b.colour; g.fillRect(b.x, b.y, b.size, b.size); }
        for (const p of pops) { g.globalAlpha = Math.min(1, p.life * 3); g.lineWidth = 6; g.strokeStyle = INK; g.lineJoin = 'round'; g.font = `bold ${p.big ? 30 : 25}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(p.text, p.x, p.y); write(p.text, p.x, p.y, p.big ? 30 : 25, p.colour || HOT); }
        g.globalAlpha = 1;
        if (verdict) {
            const y = H * 0.5, w = Math.min(W - 16, 330);
            box(W / 2 - w / 2, y - 66, w, 132, 14, '#8e1b1b');
            write(verdict.lines[0], W / 2, y - 40, 25, 'white');
            write(verdict.lines[1], W / 2, y - 3, 30, HOT);
            write(verdict.lines[2], W / 2, y + 38, verdict.lines[2].length > 24 ? 16 : 21, 'white');
        } else if (banner && mode !== 'demo') { g.globalAlpha = Math.min(1, banner * 3); box(-20, H * 0.5 - 32, W + 40, 64, 0, INK); write(bannerText, W / 2, H * 0.5, 34, 'white'); g.globalAlpha = 1; }
        g.restore();
    }
    function switches(s, active) {
        const y = Y(s.at), w = Math.min(62, column(s) - 4);
        if (y < -60 || y > H + 60) return;
        const hint = mode === 'play' && active && s.i < 2 ? s.on.findIndex((on, i) => !on && s.target & value(s, i)) : -1;
        for (let i = 0; i < s.n; i++) {
            const x = X(s, i), on = s.on[i];
            if (i === hint) { const z = 4 + (calm ? 1 : Math.sin(clock * 9) * 2.5); box(x - w / 2 - z, y - 37 - z, w + 2 * z, 74 + 2 * z, 13, 'white'); }
            box(x - w / 2, y - 37, w, 74, 9, INK);
            box(x - w / 2 + 3, on ? y - 34 : y + 1, w - 6, 33, 7, on ? HOT : '#a9b5b0');
            write(on ? '1' : '0', x, on ? y - 17 : y + 18, 22, INK);
            write(value(s, i), x, on ? y + 19 : y - 17, w < 42 ? 17 : 21, 'white');
            if (i === hint) { box(x - 27, y + 48, 54, 26, 8, 'white'); write('TAP', x, y + 62, 18, INK); }
        }
    }
    function chip(s) {
        const y = Y(s.end);
        if (y < -60 || y > H + 60) return;
        const good = s.done && total(s) === s.target, burnt = s.done && !good;
        g.fillStyle = '#d5dad7';
        for (let i = 0; i < 4; i++) g.fillRect(W / 2 - 72, y - 28 + i * 16, 144, 8);
        box(W / 2 - 60, y - 37, 120, 74, 8, good ? HOT : burnt ? '#5a1712' : INK);
        write(good ? 'Powered' : 'Needs', W / 2, y - 20, 15, good ? INK : 'white');
        write(s.target, W / 2, y + 11, 36, good ? INK : 'white');
    }

    // ---- Controls ----
    canvas.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (mode !== 'play' || verdict) return;
        Sound.wake();
        const at = canvas.getBoundingClientRect(), x = (e.clientX - at.left) / at.width * W, y = (e.clientY - at.top) / at.height * H;
        const s = stages.find(q => !q.lock && Math.abs(Y(q.at) - y) < 78);
        if (s) flip(s, Math.round((x - W / 2) / column(s) + (s.n - 1) / 2));
    });
    addEventListener('keydown', e => {
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        const n = Number(e.key), go = e.code === 'Space' || e.code === 'Enter';
        if (mode === 'play') {
            if (n >= 1 && n <= 8 && !verdict) flip(current(), n - 1);
            else if (go) { e.preventDefault(); send(); }
            else if (e.code === 'Escape' || e.code === 'KeyP') pause();
        } else if (go && e.target === document.body) {
            e.preventDefault();
            if (mode === 'over') { if (performance.now() > overAt + 300) begin(from, true); }
            else if (mode === 'paused') resume(); else begin(0, true);
        } else if (mode === 'paused' && e.code === 'Escape') resume();
    });
    for (const b of document.querySelectorAll('[data-from]')) b.addEventListener('click', () => begin(Number(b.dataset.from), true));
    // pointerdown, so a quick press on a phone counts straight away
    $('send').addEventListener('pointerdown', e => { e.preventDefault(); Sound.wake(); send(); });
    $('again').addEventListener('click', () => begin(from, true));
    $('toStart').addEventListener('click', () => begin(2, false));
    $('quit').addEventListener('click', () => begin(2, false));
    $('resume').addEventListener('click', resume);
    $('pauseButton').addEventListener('click', pause);
    const soundLabel = () => { $('soundButton').textContent = sound ? '\u{1F50A}' : '\u{1F507}'; $('soundButton').setAttribute('aria-label', sound ? 'Turn sound off' : 'Turn sound on'); };
    $('soundButton').addEventListener('click', () => { sound = !sound; keep('surgeSound', sound ? 'on' : 'off'); soundLabel(); $('soundButton').blur(); });
    addEventListener('blur', pause);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    // Phones open in full screen. Checked by touch and screen size, as a phone showing "desktop sites" reports a wide page.
    function full(on) { document.body.classList.toggle('full', on); size(); }
    $('enterFull').addEventListener('click', () => { full(true); $('enterFull').blur(); });
    $('exitFull').addEventListener('click', () => { full(false); $('exitFull').blur(); });
    if (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 600) document.body.classList.add('full');
    new ResizeObserver(size).observe($('game'));

    let last = 0;
    function loop(now) {
        const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
        last = now;
        if (mode !== 'paused') step(dt);
        Sound.tick(); draw();
        requestAnimationFrame(loop);
    }
    soundLabel(); begin(2, false); requestAnimationFrame(loop);
    if (location.hash === '#test') window.SurgeTest = { state: () => ({ mode, stages, front, score, chips, FLOW, W, H, GAP, y: s => Y(s.at), x: X, s: current() }), step, value, total, flip, send, seconds, damage, info: () => ({ health, streak, verdict, best }) };
})();
