// Binary explosions. Boom.fire(0) is a small puff for a correct answer; 1 to 8 are the awards,
// each bigger than the last: Boom.fire(8) is Ruler of the Motherboard.
const Boom = (() => {
    //          digits, bursts, speed, size
    const TIERS = [[24, 1, 4, 18], [120, 3, 7, 22], [200, 5, 8, 24], [280, 7, 9, 26], [360, 9, 10, 28],
        [440, 11, 11, 30], [540, 13, 12, 32], [660, 15, 13, 34], [820, 17, 14, 38]];
    const COLOURS = [['#1e9e1e', '#32CD32'], ['#e0913c', '#8a4b12'], ['#c8d0da', '#5b6b80'], ['#ffd700', '#b8860b'], ['#7fe9ff', '#1565c0'],
        ['#39ff14', '#00c2ff'], ['#c77dff', '#ff4fd8'], ['#ff4fd8', '#00e5ff', '#ffe600'], ['#39ff14', '#ff3b30', '#ffe600', '#00e5ff', '#ff4fd8', '#ffffff']];
    let canvas, c, bits = [], rings = [], frame, last;

    function setup() {
        if (canvas?.isConnected) return;
        canvas = document.createElement('canvas');
        canvas.className = 'boom';
        canvas.setAttribute('aria-hidden', 'true');
        // over the page but under the pop-ups, and clicks go straight through
        canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;margin:0;padding:0;border:0;background:none;pointer-events:none;z-index:45';
        document.body.append(canvas);
        c = canvas.getContext('2d');
    }

    const random = (from, to) => from + Math.random() * (to - from);

    function burst(tier, x, y, count, delay) {
        const [, , speed, size] = TIERS[tier], colours = COLOURS[tier];
        rings.push({ x, y, wait: delay, age: 0, size: speed * 22, colour: colours[0] });
        for (let i = 0; i < count; i++) {
            const angle = random(0, 2 * Math.PI), push = random(0.25, 1) * speed;
            bits.push({
                x, y, dx: Math.cos(angle) * push, dy: Math.sin(angle) * push - speed * 0.25, wait: delay,
                age: 0, life: random(45, 70) + tier * 6, size: random(0.6, 1.3) * size,
                turn: random(-0.5, 0.5), spin: random(-0.08, 0.08),
                text: Math.random() < 0.5 ? '0' : '1', colour: colours[Math.floor(Math.random() * colours.length)]
            });
        }
    }

    // 0s and 1s pouring down, for the last two awards
    function rain(tier, count) {
        for (let i = 0; i < count; i++) {
            bits.push({
                x: random(0, innerWidth), y: random(-40, -10), dx: 0, dy: random(5, 11), wait: random(0, 120),
                age: 0, life: 140, size: random(16, 30), turn: 0, spin: 0,
                text: Math.random() < 0.5 ? '0' : '1', colour: COLOURS[tier][i % COLOURS[tier].length]
            });
        }
    }

    // each kind of digit is drawn once, then copied, so hundreds stay smooth on school machines
    const stamps = new Map();
    function stamp(text, colour) {
        let picture = stamps.get(text + colour);
        if (picture) return picture;
        picture = document.createElement('canvas');
        picture.width = picture.height = 64;
        const p = picture.getContext('2d');
        p.font = 'bold 52px monospace';
        p.textAlign = 'center';
        p.textBaseline = 'middle';
        p.lineJoin = 'round';
        p.lineWidth = 5; // a dark edge, so pale digits show on the white card
        p.strokeStyle = '#081a33';
        p.strokeText(text, 32, 34);
        p.fillStyle = colour;
        p.fillText(text, 32, 34);
        stamps.set(text + colour, picture);
        return picture;
    }

    function draw(now) {
        const step = Math.min(3, (now - last) / 16.7); // same speed on any screen
        last = now;
        c.clearRect(0, 0, innerWidth, innerHeight);
        rings = rings.filter(r => {
            if ((r.wait -= step) > 0) return true;
            r.age += step;
            if (r.age > 30) return false;
            c.globalAlpha = 1 - r.age / 30;
            c.strokeStyle = r.colour;
            c.lineWidth = 8 * (1 - r.age / 30) + 1;
            c.beginPath();
            c.arc(r.x, r.y, r.size * Math.sqrt(r.age / 30), 0, 2 * Math.PI);
            c.stroke();
            return true;
        });
        bits = bits.filter(b => {
            if ((b.wait -= step) > 0) return true;
            b.age += step;
            if (b.age > b.life) return false;
            b.dx *= 0.975 ** step;
            b.dy += 0.16 * step;
            b.x += b.dx * step;
            b.y += b.dy * step;
            b.turn += b.spin * step;
            c.save();
            c.translate(b.x, b.y);
            c.rotate(b.turn);
            c.globalAlpha = Math.min(1, (b.life - b.age) / 20);
            const side = b.size * 64 / 52;
            c.drawImage(stamp(b.text, b.colour), -side / 2, -side / 2, side, side);
            c.restore();
            return true;
        });
        if (bits.length || rings.length) frame = requestAnimationFrame(draw);
        else { frame = 0; canvas.remove(); }
    }

    // the games' own correct-answer bleep, once per burst: blee-blee-bleeeep!
    const bytes = fetch('success.wav').then(r => r.arrayBuffer()).catch(() => null);
    let audio, bleep;
    function bleeps(times) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        audio ||= new Context();
        audio.resume(); // straight away, while the click still counts
        bleep ||= bytes.then(data => data && audio.decodeAudioData(data)).catch(() => null);
        bleep.then(sound => {
            if (!sound) return;
            const now = audio.currentTime + 0.02;
            times.forEach((at, i) => {
                const source = audio.createBufferSource(), volume = audio.createGain();
                source.buffer = sound;
                source.connect(volume).connect(audio.destination);
                source.start(now + at);
                if (i === times.length - 1) return; // the last one rings out
                volume.gain.setValueAtTime(1, now + at + 0.14); // the others are clipped short
                volume.gain.linearRampToValueAtTime(0, now + at + 0.18);
                source.stop(now + at + 0.18);
            });
        });
    }

    // from: an element to burst out of, otherwise the middle of the screen
    function fire(tier, from) {
        // a question box sits on top of everything, so wait until it has closed
        if (document.querySelector('dialog[open]')) return void setTimeout(fire, 200, tier, from);
        tier = Math.max(0, Math.min(TIERS.length - 1, tier));
        const [digits, bursts] = TIERS[tier];
        // bursts are 12 frames (a fifth of a second) apart; a correct answer already has the game's own sound
        if (tier) {
            const times = Array.from({ length: bursts }, (_, i) => i * 0.2);
            if (tier === 8) times.push((bursts * 12 + 20) / 60); // the finale
            bleeps(times);
        }
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // sound only
        setup();
        const scale = window.devicePixelRatio > 1 ? 1.5 : 1;
        canvas.width = innerWidth * scale;
        canvas.height = innerHeight * scale;
        c.setTransform(scale, 0, 0, scale, 0, 0);

        const box = from?.getBoundingClientRect();
        const x = box ? box.left + box.width / 2 : innerWidth / 2;
        const y = box ? Math.max(40, Math.min(innerHeight - 40, box.top + box.height / 2)) : innerHeight * 0.45;
        const each = Math.round(digits / bursts);
        burst(tier, x, y, each, 0);
        // the rest get a strip of the page each, in a random order, so they reach right across it
        const strips = Array.from({ length: bursts - 1 }, (_, i) => (i + 0.5) / (bursts - 1));
        for (let i = strips.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [strips[i], strips[j]] = [strips[j], strips[i]];
        }
        strips.forEach((across, i) => burst(tier, (0.05 + 0.9 * across) * innerWidth, random(0.15, 0.7) * innerHeight, each, (i + 1) * 12));
        if (tier >= 7) rain(tier, tier === 8 ? 450 : 180);
        if (tier === 8) burst(tier, innerWidth / 2, innerHeight * 0.45, 400, bursts * 12 + 20); // the finale

        const card = document.querySelector('.container');
        if (tier >= 5 && card) { // shake the page
            const jolt = (tier - 4) * 3;
            card.animate(Array.from({ length: 14 }, (_, i) => ({ transform: i === 13 ? 'none' : `translate(${random(-jolt, jolt)}px, ${random(-jolt, jolt)}px)` })), 600);
        }
        if (tier >= 6) { // one soft flash, not a strobe
            const flash = document.createElement('div');
            flash.style.cssText = `position:fixed;inset:0;z-index:44;pointer-events:none;background:${COLOURS[tier][0]}`;
            document.body.append(flash);
            flash.animate([{ opacity: 0.45 }, { opacity: 0 }], 700).finished.then(() => flash.remove());
        }
        if (!frame) {
            last = performance.now();
            frame = requestAnimationFrame(draw);
        }
    }

    return { fire };
})();
