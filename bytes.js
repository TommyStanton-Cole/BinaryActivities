// Idle hints for the rows of 8 bit boxes, like a game character fidgeting when left alone.
// After a quiet spell it shows ONE idea (bit, nibble, byte, or the carry on the addition page),
// then waits for the next quiet spell. Pressing anything clears it.
// Nothing moves on the page, so a press always lands where the player aimed.
const IDLE_MS = 10000;  // how long with nothing pressed
const SHOW_MS = 7000;   // how long each hint stays

function byteHints(selector, carrySelector) {
    const style = document.createElement('style');
    style.textContent = `
        .byte-layer { position: absolute; left: 0; top: 0; z-index: 20; pointer-events: none; font-family: Arial, sans-serif; font-weight: bold; transition: opacity 0.9s; }
        .byte-layer div { position: absolute; box-sizing: border-box; text-align: center; white-space: nowrap; animation: byte-pop 0.65s both; }
        .byte-bit { color: #1565c0; font-size: 18px; line-height: 20px; }
        .byte-layer .byte-ring { border: 4px solid #1565c0; border-radius: 6px; animation: byte-hop 1.2s ease-in-out 2 both; }
        .byte-bracket { height: 24px; border: 3px solid; border-top: 0; border-radius: 0 0 10px 10px; font-size: 16px; line-height: 20px; }
        .byte-nibble { color: #d35400; }
        .byte-whole { color: #1e7b1e; }
        .byte-carry { color: #c62828; font-size: 16px; line-height: 19px; }
        .byte-carry-ring { border: 5px solid #c62828; border-radius: 6px; }
        .byte-layer .byte-one { width: 34px; height: 34px; line-height: 30px; border: 2px solid white; border-radius: 50%; background: #c62828; color: white; font-size: 20px; transition: left 1.6s ease-in-out, top 1.6s cubic-bezier(0.5, -0.6, 0.7, 1); }
        @keyframes byte-pop { from { opacity: 0; transform: scale(0.6); } to { opacity: 1; transform: none; } }
        @keyframes byte-hop { 0%, 100% { transform: none; } 40% { transform: translateY(-9px); } 60% { transform: none; } 75% { transform: translateY(-3px); } }`;
    document.head.append(style);

    const kinds = ['bit', 'nibble', 'byte'].concat(carrySelector ? ['carry'] : []);
    let next = 0, idle, timers = [], layer;

    const box = el => {
        const r = el.getBoundingClientRect();
        return { left: r.left + scrollX, right: r.right + scrollX, top: r.top + scrollY, width: r.width, height: r.height, bottom: r.bottom + scrollY };
    };

    function add(kind, x, y, width, text, delay = 0) {
        const el = document.createElement('div');
        el.className = kind;
        el.textContent = text;
        el.style.cssText = `left:${x}px; top:${y}px; animation-delay:${delay}s;` + (width ? `width:${width}px;` : '');
        layer.append(el);
        return el;
    }

    function show() {
        const found = [...document.querySelectorAll(selector)];
        if (document.hidden || found.length !== 8 || document.querySelector('dialog[open]')) return wait();
        const rects = found.map(box);
        const kind = kinds[next++ % kinds.length];
        layer = document.createElement('div');
        layer.className = 'byte-layer';
        layer.setAttribute('role', 'status');
        document.body.append(layer);

        const bracket = (from, to, type, text) =>
            add(`byte-bracket ${type}`, rects[from].left, rects[from].bottom + 1, rects[to].right - rects[from].left, text);

        if (kind === 'bit') {
            rects.forEach((r, i) => {
                add('byte-ring', r.left, r.top, r.width, '', i * 0.3).style.height = `${r.height}px`;
                add('byte-bit', r.left, r.top - 24, r.width, 'bit', i * 0.3);
            });
        } else if (kind === 'nibble') {
            bracket(0, 3, 'byte-nibble', 'nibble = 4 bits');
            bracket(4, 7, 'byte-nibble', 'nibble = 4 bits');
        } else if (kind === 'byte') {
            bracket(0, 7, 'byte-whole', 'byte = 8 bits');
        } else {
            // a 1 hops out of the left-hand column into the 9th bit
            const to = box(document.querySelector(carrySelector));
            const one = add('byte-one', rects[0].left + rects[0].width / 2 - 17, rects[0].top + 13, 0, '1');
            timers.push(setTimeout(() => { one.style.left = `${to.left + to.width / 2 - 17}px`; one.style.top = `${to.top - 20}px`; }, 800));
            timers.push(setTimeout(() => {
                add('byte-carry-ring', to.left, to.top, to.width, '').style.height = `${to.height}px`;
                add('byte-carry', Math.max(2, to.left + to.width / 2 - 70), to.bottom + 3, 140, '').innerHTML = 'carry bit<br>1 = overflow';
            }, 2400));
        }
        timers.push(setTimeout(() => layer.style.opacity = 0, SHOW_MS), setTimeout(() => { clear(); wait(); }, SHOW_MS + 900));
    }

    function clear() {
        timers.forEach(clearTimeout);
        timers = [];
        layer?.remove();
    }

    function wait() {
        clearTimeout(idle);
        idle = setTimeout(show, IDLE_MS);
    }

    function active() {
        clear();
        wait();
    }
    ['pointerdown', 'keydown', 'input'].forEach(type => addEventListener(type, active, true));
    addEventListener('resize', active);
    document.addEventListener('visibilitychange', active);
    wait();
}
