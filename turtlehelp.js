// Turtle page: a speech bubble that takes the pupil through their mistakes one at a time.
// It points at the box in the code and at the matching spot on the graph, asks a question,
// and moves on once the pupil has typed the fix themselves.
const TurtleHelp = (() => {
    const style = document.createElement('style');
    style.textContent = `
        .th-bubble { position: absolute; z-index: 40; box-sizing: border-box; padding: 10px 14px 12px; border: 3px solid #c62828; border-radius: 16px; background: white; color: black; font: 17px/1.35 Arial, sans-serif; text-align: center; box-shadow: 4px 4px 12px rgba(0,0,0,0.35); }
        .th-bubble b.head { display: block; margin: 0 28px 6px; color: #c62828; }
        .th-bubble p { margin: 4px 0; }
        .th-bubble .note { font-weight: bold; min-height: 20px; }
        .th-bubble button.shut { position: absolute; top: 4px; right: 4px; width: 28px; height: 28px; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #c62828; color: white; font-size: 15px; cursor: pointer; box-shadow: none; }
        .th-pointers { position: absolute; left: 0; top: 0; z-index: 39; pointer-events: none; }
        .th-pointers circle { fill: none; stroke: #c62828; stroke-width: 4; animation: th-pulse 1s ease-in-out infinite alternate; }
        @keyframes th-pulse { to { stroke-width: 9; opacity: 0.5; } }`;
    document.head.append(style);

    let queue = [], total = 0, current, bubble, pointers, timer;

    const isWrong = key => {
        try { return match(execute(true, key).lines) < 100; }
        catch { return true; }
    };

    // where on the graph (turtle coordinates) this blank has its effect
    function spot(key) {
        const events = [];
        run(program, v => typeof v === 'number' ? v : v.b, (command, from, to) => events.push({ command, from, to }));
        const found = events.filter(({ command: [word, arg] }, i) =>
            events[i].command === key || arg === key || arg?.step === key || (word === 'goto' && arg.includes(key)));
        // the spiral's growth first shows on its second side
        const event = found[0]?.command[1]?.step === key ? found[1] : found[0];
        const xs = target.flatMap(l => [l[0], l[2]]), ys = target.flatMap(l => [l[1], l[3]]);
        // a repeat count is about the whole shape
        if (!event || event.command[0] === 'for') return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
        if (event.command[0] === 'goto') return start;
        return [(event.from[0] + event.to[0]) / 2, (event.from[1] + event.to[1]) / 2];
    }

    // the question that leads to this particular fix
    function question(key, box) {
        const line = box.parentElement.textContent.trim();
        if (box.classList.contains('word')) {
            if (key[0] === 'penup') return 'The turtle is about to move to the second square without drawing. Which command lifts the pen?';
            if (key[0] === 'pendown') return 'The turtle has arrived and needs to draw again. Which command puts the pen back?';
            return 'The turtle is facing up and needs to tilt towards the point of the roof. Is that a left turn or a right turn?';
        }
        if (line.startsWith('for ')) return name === 'staircase' ? 'How many steps can you count in the staircase?'
            : name === 'spiral' ? 'How many straight lines can you count in the spiral?'
            : 'How many sides does this shape have? The turtle draws one each time round.';
        if (line.startsWith('goto')) {
            const x = program[1][1][0] === key;
            return `Look at the red Start point. What is its <b>${x ? 'x (across)' : 'y (up and down)'}</b> number?`;
        }
        if (line.startsWith('forward')) {
            if (line.includes('i *')) return 'Look at the first two sides. How many steps <b>longer</b> is the second one?';
            if (name === 'two squares' && program[5]?.[1] === key) return 'How far is it from the start of the first square to the start of the second? Count the small squares: each is 20.';
            return 'Find the orange number next to this side. How many steps long is it?';
        }
        if (name === 'star') return 'A star goes round <b>twice</b>, which is 720 degrees, using 5 equal turns. What is 720 ÷ 5?';
        if (name === 'house') return key.b === 30 ? 'The turtle is facing straight up (90°). The roof slopes at 60°. How many degrees must it turn?'
            : 'The roof is a triangle with equal sides. It turns through 360 in 3 corners. What is 360 ÷ 3?';
        const sides = { pentagon: 5, hexagon: 6, octagon: 8, triangle: 3, square: 4 }[name];
        if (sides) return `All the way round is 360 degrees, shared between ${sides} corners. What is 360 ÷ ${sides}?`;
        return 'Look at this corner. It is a square corner: how many degrees is that?';
    }

    function close() {
        clearTimeout(timer);
        bubble?.remove();
        pointers?.remove();
        bubble = pointers = current = null;
        queue = [];
    }

    // keys: the wrong blanks, in the order they appear in the code
    function show(keys) {
        close();
        queue = [...keys];
        total = keys.length;
        keys.forEach(key => blanks.get(key).classList.add('bad'));
        next();
    }

    function next() {
        bubble?.remove();
        current = queue.shift();
        bubble = document.createElement('div');
        bubble.className = 'th-bubble';
        bubble.setAttribute('role', 'status');
        const box = current && blanks.get(current);
        bubble.innerHTML = `<button type="button" class="shut" aria-label="Close">✕</button>` + (box
            ? `<b class="head">Mistake ${total - queue.length} of ${total}</b><p>${question(current, box)}</p><p><small>Type your answer in the red box.</small></p><p class="note"></p>`
            : `<b class="head">🎉 All fixed!</b><p>Now press <b>Run code</b>.</p>`);
        bubble.querySelector('.shut').addEventListener('click', close);
        document.body.append(bubble);
        place(true);
    }

    // page position of an element
    const area = element => {
        const r = element.getBoundingClientRect();
        return { left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY };
    };
    const centre = r => [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
    const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

    function place(scroll) {
        if (!bubble) return;
        pointers?.remove();
        const wide = document.documentElement.clientWidth, tall = document.documentElement.scrollHeight;
        bubble.style.width = `${Math.min(300, wide - 16)}px`;
        bubble.style.left = bubble.style.top = '0px';
        const w = bubble.offsetWidth, h = bubble.offsetHeight;

        const box = current ? blanks.get(current) : document.querySelector('button.run');
        const tips = [centre(area(box))], avoid = [[area(box), 60]];
        if (current) {
            const c = area($('canvas')), scale = (c.right - c.left) / 640;
            const at = ([x, y]) => [c.left + X(x) * scale, c.top + Y(y) * scale];
            const [sx, sy] = at(spot(current));
            tips.push([sx, sy]);
            const xs = target.flatMap(l => [l[0], l[2]]), ys = target.flatMap(l => [l[1], l[3]]);
            const [left, top] = at([Math.min(...xs) - 30, Math.max(...ys) + 30]), [right, bottom] = at([Math.max(...xs) + 30, Math.min(...ys) - 30]);
            avoid.push([{ left, top, right, bottom }, 6], [area($('code')), 2], [{ left: sx - 40, top: sy - 40, right: sx + 40, bottom: sy + 40 }, 60]);
        }

        // try places all round both targets and keep the one that covers least, with short pointers
        const ys = tips.map(t => t[1]), from = Math.max(0, Math.min(...ys) - h - 120), to = Math.min(tall - h, Math.max(...ys) + 120);
        let best;
        for (let y = from; y <= to; y += 12) {
            for (let x = 8; x <= wide - w - 8; x += 12) {
                const r = { left: x, top: y, right: x + w, bottom: y + h }, [mx, my] = centre(r);
                let cost = avoid.reduce((sum, [other, weight]) => sum + overlap(r, other) * weight, 0);
                for (const [tx, ty] of tips) cost += Math.hypot(tx - mx, ty - my) * 25;
                if (!best || cost < best.cost) best = { x, y, cost };
            }
        }
        best ||= { x: 8, y: from };
        bubble.style.left = `${best.x}px`;
        bubble.style.top = `${best.y}px`;

        // a tail from the middle of the bubble (hidden underneath it) to each target
        const [mx, my] = [best.x + w / 2, best.y + h / 2];
        // stop at the edge of the box and the ring, so the tail never hides the number
        const stop = ([cx, cy], halfW, halfH) => {
            const t = Math.min(1, halfW / (Math.abs(mx - cx) || 1), halfH / (Math.abs(my - cy) || 1));
            return [cx + (mx - cx) * t, cy + (my - cy) * t];
        };
        const size = box.getBoundingClientRect();
        const ends = tips.map((tip, i) => i ? stop(tip, 13, 13) : stop(tip, size.width / 2, size.height / 2));
        const tails = ends.map(([tx, ty]) => {
            const length = Math.hypot(tx - mx, ty - my) || 1, nx = -(ty - my) / length * 16, ny = (tx - mx) / length * 16;
            return `<polygon fill="#c62828" points="${mx + nx},${my + ny} ${tx},${ty} ${mx - nx},${my - ny}"/>`;
        }).join('');
        const ring = tips[1] ? `<circle cx="${tips[1][0]}" cy="${tips[1][1]}" r="16"/>` : '';
        document.body.insertAdjacentHTML('beforeend', `<svg class="th-pointers" width="${wide}" height="${tall}" aria-hidden="true">${tails}${ring}</svg>`);
        pointers = document.body.lastElementChild;

        if (scroll) {
            const top = Math.min(best.y, ...tips.map(t => t[1] - 30)), bottom = Math.max(best.y + h, ...tips.map(t => t[1] + 30));
            // centre it all; if it cannot all fit, keep the bubble and the code box on screen
            const goal = bottom - top <= innerHeight ? (top + bottom - innerHeight) / 2 : Math.min(best.y, tips[0][1] - 40);
            scrollTo({ top: goal, behavior: 'smooth' });
        }
    }

    // move on as soon as the box they are on is right
    function check(tell) {
        if (!current) return;
        const box = blanks.get(current), wrong = isWrong(current);
        box.classList.toggle('bad', wrong);
        if (!wrong) return next();
        if (tell) bubble.querySelector('.note').textContent = 'Not quite yet. Look where the arrows point.';
        place(false);
    }
    $('code').addEventListener('input', e => {
        if (!current || e.target !== blanks.get(current)) return;
        clearTimeout(timer);
        timer = setTimeout(check, 700);
    });
    $('code').addEventListener('change', e => {
        if (!current || e.target !== blanks.get(current)) return;
        clearTimeout(timer);
        check(true);
    });
    addEventListener('resize', () => place(false));

    return { show, close };
})();
