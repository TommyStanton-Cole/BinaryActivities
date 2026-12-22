// A short opening animation over a row of 8 bit boxes: bit, then nibble, then byte.
// carrySelector is the 9th answer box on the addition page, which gets an extra step.
function byteIntro(selector, carrySelector) {
    const boxes = [...document.querySelectorAll(selector)];
    if (boxes.length !== 8) return;
    const row = boxes[0].parentElement;
    const carry = carrySelector && document.querySelector(carrySelector);

    const style = document.createElement('style');
    style.textContent = `
        .byte-room { margin-top: 78px !important; margin-bottom: 118px !important; }
        .byte-layer { position: absolute; left: 0; top: 0; z-index: 20; pointer-events: none; font-family: Arial, sans-serif; transition: opacity 0.9s; }
        .byte-layer div { position: absolute; box-sizing: border-box; text-align: center; white-space: nowrap; font-weight: bold; animation: byte-pop 0.65s both; }
        .byte-bit { color: #1565c0; font-size: 18px; }
        .byte-carry-room { margin-bottom: 140px !important; }
        .byte-carry { color: #c62828; }
        .byte-carry-ring { border: 5px solid #c62828; border-radius: 6px; }
        .byte-layer .byte-hop { width: 34px; height: 34px; line-height: 30px; border: 2px solid white; border-radius: 50%; background: #c62828; color: white; font-size: 20px; transition: left 1.6s ease-in-out, top 1.6s cubic-bezier(0.5, -0.6, 0.7, 1); }
        .byte-ring { border: 4px solid #1565c0; border-radius: 6px; }
        .byte-bracket { height: 36px; border: 4px solid; border-top: 0; border-radius: 0 0 10px 10px; font-size: 18px; line-height: 30px; }
        .byte-nibble { color: #d35400; }
        .byte-whole { color: #1e7b1e; }
        .byte-caption { left: 50%; font-size: 24px; color: black; background: #FFFDD0; border: 2px solid black; border-radius: 8px; padding: 6px 16px; translate: -50% 0; }
        @keyframes byte-pop { from { opacity: 0; transform: translateY(8px) scale(0.85); } to { opacity: 1; transform: none; } }`;
    document.head.append(style);

    row.classList.add('byte-room');
    carry?.parentElement.classList.add('byte-carry-room');
    const layer = document.createElement('div');
    layer.className = 'byte-layer';
    layer.setAttribute('role', 'status');
    document.body.append(layer);

    const rects = boxes.map(box => {
        const r = box.getBoundingClientRect();
        return { left: r.left + scrollX, right: r.right + scrollX, top: r.top + scrollY, bottom: r.bottom + scrollY };
    });
    const top = rects[0].top, bottom = rects[0].bottom;
    const middle = (rects[0].left + rects[7].right) / 2;

    function add(kind, x, y, width, text, delay = 0) {
        const el = document.createElement('div');
        el.className = kind;
        el.textContent = text;
        el.style.cssText = `left:${x}px; top:${y}px; animation-delay:${delay}s;` + (width ? `width:${width}px;` : '');
        layer.append(el);
        return el;
    }
    const caption = text => {
        layer.querySelector('.byte-caption')?.remove();
        add('byte-caption', middle, top - 74, 0, text);
    };

    // 1: every digit is a bit
    caption('Each 0 or 1 is a bit');
    rects.forEach((r, i) => {
        add('byte-ring', r.left, r.top, r.right - r.left, '', i * 0.3).style.height = `${r.bottom - r.top}px`;
        add('byte-bit', r.left, r.top - 24, r.right - r.left, 'bit', i * 0.3);
    });

    const timers = [
        // 2: half of them make a nibble
        setTimeout(() => {
            caption('4 bits is a nibble');
            [0, 4].forEach(i => add('byte-bracket byte-nibble', rects[i].left, bottom + 6, rects[i + 3].right - rects[i].left, 'nibble'));
        }, 3900),
        // 3: all of them make a byte
        setTimeout(() => {
            caption('8 bits is a byte');
            add('byte-bracket byte-whole', rects[0].left, bottom + 52, rects[7].right - rects[0].left, 'byte');
        }, 7500),
        setTimeout(() => layer.style.opacity = 0, carry ? 20500 : 11700),
        setTimeout(finish, carry ? 21400 : 12600)
    ];
    // 4 (addition only): a carry hops out of the left-hand column into the 9th bit
    if (carry) {
        const r = carry.getBoundingClientRect();
        const x = r.left + scrollX, y = r.top + scrollY;
        timers.push(setTimeout(() => {
            const one = add('byte-hop', (rects[0].left + rects[0].right) / 2 - 17, top + 13, 0, '1');
            timers.push(setTimeout(() => { one.style.left = `${x + r.width / 2 - 17}px`; one.style.top = `${y - 20}px`; }, 800));
        }, 11000), setTimeout(() => {
            add('byte-carry-ring', x, y, r.width, '').style.height = `${r.height}px`;
            add('byte-carry', x - 10, y + r.height + 6, r.width + 20, 'carry bit');
            const note = add('byte-caption', middle, y + r.height + 36, 0, '');
            note.innerHTML = 'The 9th bit holds the final carry.<br>If it is 1, the answer does not fit in 8 bits: <span class="byte-carry">overflow error</span>';
        }, 13500));
    }

    // a click anywhere skips it
    function finish() {
        timers.forEach(clearTimeout);
        layer.remove();
        row.classList.remove('byte-room');
        carry?.parentElement.classList.remove('byte-carry-room');
        removeEventListener('click', finish);
        removeEventListener('resize', finish);
    }
    addEventListener('click', finish);
    addEventListener('resize', finish);
}
