// Extras to keep pupils coming back: personal bests, badges, a 60-second sprint, speed shout-outs
// and a mute button. Nothing here changes the score, so homework codes are unaffected.
// Everything is remembered in this browser only; nothing is sent anywhere.
(() => {
    const BADGES = {
        first: ['🌱', 'First Byte', 'Get your first answer right'],
        fast: ['⚡', 'Lightning', 'Answer correctly in under 8 seconds'],
        streak: ['🔥', 'On Fire', '10 right in a row'],
        comeback: ['💪', 'Comeback', 'Get one right after getting it wrong'],
        solo: ['🧠', 'No Help Needed', '15 right in one go without a hint'],
        century: ['💯', 'Century', 'Score 100 points in one game'],
        sprinter: ['🏃', 'Sprinter', '8 right in a 60-second sprint'],
        allrounder: ['🌍', 'All-Rounder', 'Get one right in all five scoring games']
    };
    const GAMES = ['BinaryToDenary', 'DenaryToBinary', 'BinaryAddition', 'HexConversion', 'TurtleShapes'];

    // localStorage can be blocked or full, in which case nothing is remembered
    const load = () => { try { return JSON.parse(localStorage.getItem('engage')) || {}; } catch { return {}; } };
    const save = data => { try { localStorage.setItem('engage', JSON.stringify(data)); } catch {} };
    const data = Object.assign({ best: {}, sprint: {}, badges: [], played: [], mute: false }, load());
    const el = (tag, props, css) => {
        const node = Object.assign(document.createElement(tag), props);
        node.style.cssText = css || '';
        return node;
    };

    // ---- Mute (for a room full of bleeps) ----
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { this.muted = data.mute; return play.call(this); };
    const Context = window.AudioContext || window.webkitAudioContext;
    if (Context) { // explosions and earthquakes go through Web Audio
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) { if (!data.mute) start.apply(this, args); };
        const stop = AudioBufferSourceNode.prototype.stop;
        AudioBufferSourceNode.prototype.stop = function (...args) { if (!data.mute) stop.apply(this, args); };
    }

    function muteButton() {
        const button = el('button', { type: 'button', id: 'mute' },
            'position:fixed;right:12px;bottom:12px;z-index:40;width:44px;height:44px;margin:0;padding:0;border-radius:50%;border:1px solid #999;background:white;font-size:20px;cursor:pointer');
        const show = () => {
            button.textContent = data.mute ? '🔇' : '🔊';
            button.setAttribute('aria-label', data.mute ? 'Turn sound on' : 'Turn sound off');
        };
        button.addEventListener('click', () => { data.mute = !data.mute; save(data); show(); });
        show();
        document.body.append(button);
    }

    // ---- Small pop-up at the bottom of the screen ----
    function toast(text) {
        let stack = document.getElementById('toasts');
        if (!stack) {
            stack = el('div', { id: 'toasts' }, 'position:fixed;left:0;right:0;bottom:70px;z-index:48;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;font:bold 18px Arial,sans-serif');
            stack.setAttribute('role', 'status');
            document.body.append(stack);
        }
        const box = el('div', { textContent: text }, 'background:#081a33;color:white;border:2px solid #32CD32;border-radius:999px;padding:8px 20px;max-width:88vw;text-align:center');
        stack.append(box);
        while (stack.children.length > 2) stack.firstChild.remove();
        setTimeout(() => box.remove(), 3500);
    }

    function award(id) {
        if (data.badges.includes(id)) return;
        data.badges.push(id);
        save(data);
        const [icon, name] = BADGES[id];
        toast(`${icon} New badge: ${name}!`);
    }

    // ---- On a game page ----
    function game(page) {
        const score = () => Number(document.getElementById('score').textContent.replace(/\D/g, ''));
        const oldBest = data.best[page] || 0;
        let since = Date.now(), row = 0, solo = 0, missed = false, beaten = false, sprint = null;

        const label = el('div', {}, 'font-size:15px;color:#666;margin:2px 0');
        const showBest = () => label.textContent = data.best[page] ? `🏆 Best on this computer: ${data.best[page]}` : '';
        document.querySelector('.header').after(label);
        showBest();

        // the page writes the new score just after Stats returns, so look a moment later
        const scored = () => setTimeout(() => {
            const now = score();
            if (now >= 100) award('century');
            if (now <= (data.best[page] || 0)) return;
            data.best[page] = now;
            save(data);
            showBest();
            if (oldBest && now > oldBest && !beaten) {
                beaten = true;
                toast(`🏆 New personal best! You beat ${oldBest}`);
                if (typeof Boom !== 'undefined') Boom.fire(2);
            }
        });

        const wrap = (name, after) => {
            const original = Stats[name];
            Stats[name] = (...args) => {
                const result = original(...args);
                after(...args);
                return result;
            };
        };
        wrap('right', () => {
            const seconds = (Date.now() - since) / 1000;
            since = Date.now();
            award('first');
            if (!missed && seconds < 8) {
                award('fast');
                if (seconds < 5) toast(`⚡ Lightning fast: ${seconds.toFixed(1)} seconds`);
            }
            if (missed) award('comeback');
            row = missed ? 0 : row + 1;
            if (row >= 10) award('streak');
            if (++solo >= 15) award('solo');
            missed = false;
            if (!data.played.includes(page)) { data.played.push(page); save(data); }
            if (GAMES.every(g => data.played.includes(g))) award('allrounder');
            if (sprint) sprint.count++;
            scored();
        });
        wrap('wrong', () => { row = 0; missed = true; scored(); });
        wrap('quiz', scored);
        wrap('skip', () => { row = 0; missed = false; since = Date.now(); });
        wrap('hint', () => { solo = 0; });

        if (page === 'TurtleShapes') return; // shapes take too long for a sprint

        // ---- 60-second sprint ----
        if (typeof Quiz !== 'undefined') { // no bonus questions against the clock
            const bonus = Quiz.bonus;
            Quiz.bonus = topic => { if (!sprint) bonus(topic); };
        }
        const button = el('button', { type: 'button', textContent: '⏱ 60-second sprint' },
            'display:block;margin:16px auto 0;font-size:17px;padding:10px 18px;border:2px solid #c75000;border-radius:6px;background:white;color:#c75000;cursor:pointer');
        document.querySelector('.container .credit').before(button);
        button.addEventListener('click', () => {
            const best = data.sprint[page] || 0;
            const clock = el('div', {}, 'position:fixed;top:10px;right:10px;z-index:47;background:#c75000;color:white;border:3px solid white;border-radius:12px;padding:8px 16px;font:bold 22px Arial,sans-serif');
            document.body.append(clock);
            button.disabled = true;
            sprint = { count: 0, end: Date.now() + 60000 };
            since = Date.now();
            const tick = () => {
                const left = Math.max(0, Math.ceil((sprint.end - Date.now()) / 1000));
                clock.textContent = `⏱ ${left}s · ${sprint.count} right`;
                if (left) return setTimeout(tick, 200);
                const { count } = sprint;
                sprint = null;
                button.disabled = false;
                if (count >= 8) award('sprinter');
                if (count > best) { data.sprint[page] = count; save(data); }
                clock.textContent = count > best ? `🏁 ${count} right: new sprint record!` : `🏁 ${count} right (record ${best})`;
                setTimeout(() => clock.remove(), 6000);
            };
            tick();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // ---- On the menu ----
    function menu() {
        for (const page of GAMES) {
            const card = document.querySelector(`a.card[href="${page}.html"]`);
            if (card && data.best[page]) card.querySelector('span').append(` · 🏆 ${data.best[page]}`);
        }
        const shelf = el('details', {}, 'margin:18px auto 0;max-width:640px;text-align:center');
        shelf.append(el('summary', { textContent: `🎖️ My badges (${data.badges.length} of ${Object.keys(BADGES).length})` }, 'cursor:pointer;font-weight:bold;font-size:18px'));
        const list = el('div', {}, 'display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;margin-top:10px');
        for (const [id, [icon, name, how]] of Object.entries(BADGES)) {
            const got = data.badges.includes(id);
            const tile = el('div', {}, `border:2px solid ${got ? '#1e7b1e' : '#bbb'};border-radius:10px;padding:8px;background:${got ? '#eaf8ea' : '#f4f4f4'}`);
            tile.append(el('div', { textContent: got ? icon : '🔒' }, 'font-size:28px'), el('b', { textContent: name }, 'display:block'), el('small', { textContent: how }));
            list.append(tile);
        }
        const clear = el('button', { type: 'button', textContent: 'Clear my records' }, 'margin-top:10px;font-size:14px;cursor:pointer');
        clear.addEventListener('click', () => {
            if (!confirm('Clear the badges and best scores on this computer?')) return;
            try { localStorage.removeItem('engage'); } catch {}
            location.reload();
        });
        shelf.append(list, clear);
        document.querySelector('p.links').before(shelf);
    }

    document.addEventListener('DOMContentLoaded', () => {
        muteButton();
        const page = GAMES.find(g => document.querySelector(`script[data-page="${{ BinaryToDenary: 'b2d', DenaryToBinary: 'd2b', BinaryAddition: 'add', HexConversion: 'hex', TurtleShapes: 'turtle' }[g]}"]`));
        if (page) game(page);
        else if (document.querySelector('a.card')) menu();
    });
})();
