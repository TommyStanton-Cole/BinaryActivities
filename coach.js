// "Let's work it out": after a wrong answer, asks small questions until the pupil reaches the right one.
// Used by the four number games. It cannot be skipped, and the corrected answer earns no points.
const Coach = (() => {
    const PLACES = [128, 64, 32, 16, 8, 4, 2, 1];
    const $ = id => document.getElementById(id);
    let waiting = false;

    const style = document.createElement('style');
    style.textContent = `
        .coach { width: min(600px, 94vw); box-sizing: border-box; padding: 16px 12px; border: 3px solid black; border-radius: 14px; background: white; color: black; text-align: center; font-family: Arial, sans-serif; }
        .coach::backdrop { background: rgba(0,0,0,0.6); }
        .coach h2 { margin: 0 0 8px; padding: 10px; border-radius: 8px; background: #c75000; color: white; font-size: 22px; }
        .coach .ask { font-size: 20px; line-height: 1.4; margin: 14px 4px; }
        .coach .row { display: flex; justify-content: center; gap: 4px; margin: 6px 0; }
        .coach .row span { flex: 0 1 46px; min-width: 0; height: 40px; line-height: 40px; border: 2px solid black; border-radius: 4px; font-size: 17px; white-space: pre; }
        .coach .row span.head { background: #FFFDD0; }
        .coach .row span.now { background: #1565c0; color: white; font-weight: bold; }
        .coach .answers { display: flex; justify-content: center; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
        .coach button, .coach input { font-family: Arial, sans-serif; font-size: 19px; margin: 0; padding: 9px 14px; border: 2px solid #1565c0; border-radius: 8px; }
        .coach button { background: white; color: #1565c0; cursor: pointer; }
        .coach input { width: 7ch; text-align: center; }
        .coach .tip { min-height: 24px; margin: 12px 4px 0; font-weight: bold; }`;
    document.head.append(style);

    // a row of boxes; `now` lists the ones being worked on
    const row = (cells, kind = '', now = []) => `<div class="row">${cells.map((c, i) => `<span class="${kind} ${now.includes(i) ? 'now' : ''}">${c}</span>`).join('')}</div>`;
    const places = now => row(PLACES, 'head', now);

    // Each step: { show, ask, tip, answer, choices? }. Without choices the pupil types the answer.
    function start(steps, fill) {
        if (waiting || !steps.length) return;
        waiting = true;
        document.body.inert = true; // no pressing Pass or Submit while the walkthrough is on its way
        const open = () => {
            if (document.querySelector('dialog[open]')) return setTimeout(open, 500);
            document.body.inert = false;
            run(steps, fill);
        };
        setTimeout(open, 900); // first let them see what was wrong
    }

    function run(steps, fill) {
        const box = document.createElement('dialog');
        box.className = 'coach';
        box.tabIndex = -1;
        document.body.append(box);
        let at = 0, done = false;

        // the box, not a choice, so a stray Enter does not pick an answer
        const focus = () => (box.querySelector('input') || box).focus();
        const show = () => {
            const step = steps[at];
            box.innerHTML = `<h2>🧭 Let's work it out</h2>${step ? step.show : ''}
                <p class="ask">${step ? step.ask : '🎉 You got there! Check the boxes, then press <b>Submit</b>.'}</p>
                <form class="answers">${!step ? '<button>Back to the game</button>'
                    : step.choices ? step.choices.map(c => `<button type="button" value="${c}">${c}</button>`).join('')
                    : '<input autocomplete="off" inputmode="numeric" aria-label="Your answer"> <button>Check</button>'}</form>
                <p class="tip" role="status"></p>`;
            focus();
        };
        const check = given => {
            const step = steps[at];
            if (String(given).replace(/\s/g, '') === String(step.answer).replace(/\s/g, '')) { at++; show(); }
            else box.querySelector('.tip').textContent = `Not quite. ${step.tip}`;
        };
        box.addEventListener('click', e => {
            const button = e.target.closest('button[value]');
            if (button && button.value) check(button.value);
        });
        box.addEventListener('submit', e => {
            e.preventDefault();
            if (at < steps.length) return check(box.querySelector('input')?.value.trim() ?? '');
            done = true;
            fill();
            box.close();
        });
        // Escape does not skip it
        box.addEventListener('cancel', e => e.preventDefault());
        box.addEventListener('keydown', e => { if (e.key === 'Escape') e.preventDefault(); });
        box.addEventListener('close', () => {
            if (!done) return box.showModal();
            box.remove();
            waiting = false;
        });
        show();
        box.showModal();
        focus();
    }

    // put the finished answer into a page's row of bit boxes
    const fillBits = text => () => [...$('answer').children].forEach((box, i) => {
        box.innerText = text[i];
        box.style.backgroundColor = '';
    });

    // Denary to binary: carry on from the first column that is wrong
    function d2b(target, given) {
        const right = target.toString(2).padStart(8, '0');
        const from = [...right].findIndex((bit, i) => bit !== given[i]);
        const done = [...right].map((bit, i) => i < from ? bit : '·');
        let left = target - PLACES.reduce((sum, place, i) => sum + (i < from && right[i] === '1' ? place : 0), 0);
        const steps = [];
        let next = from;
        const picture = now => places(now) + row(done, '') + `<p>Making <b>${target}</b>. Still to make: <b>${left}</b></p>`;
        while (left > 0) {
            const i = PLACES.findIndex((place, j) => j >= next && place <= left);
            steps.push({ show: picture(), ask: `What is the <b>biggest</b> column that fits into ${left}?`, choices: PLACES.slice(next), answer: PLACES[i],
                tip: `Find the largest number in the top row that is not more than ${left}.` });
            for (let j = next; j < i; j++) done[j] = '0';
            done[i] = '1';
            steps.push({ show: picture([i]), ask: `Put a 1 under ${PLACES[i]}. What is <b>${left} − ${PLACES[i]}</b>?`, answer: left - PLACES[i], tip: 'Try the subtraction again.' });
            left -= PLACES[i];
            next = i + 1;
        }
        if (next < 8) {
            steps.push({ show: picture(), ask: 'There is nothing left to make. What goes in the empty columns?', choices: ['0', '1'], answer: '0',
                tip: 'Adding any more would make the number too big.' });
        }
        start(steps, fillBits(right));
    }

    // Binary to denary: add up the columns one 1 at a time
    function b2d(bits) {
        const ones = [...bits].flatMap((bit, i) => bit === '1' ? [i] : []);
        const steps = [];
        let total = 0;
        ones.forEach((i, n) => {
            const show = places() + row([...bits]) + `<p>Total so far: <b>${total}</b></p>`;
            steps.push({ show, ask: n ? 'Which column has the <b>next</b> 1?' : 'Which is the first column, from the left, with a <b>1</b>?',
                choices: PLACES, answer: PLACES[i], tip: 'Look along the bottom row for the next 1, then read the number above it.' });
            steps.push({ show: places([i]) + row([...bits], '', [i]) + `<p>Total so far: <b>${total}</b></p>`,
                ask: `What is <b>${total} + ${PLACES[i]}</b>?`, answer: total + PLACES[i], tip: 'Try the addition again.' });
            total += PLACES[i];
        });
        if (!ones.length) steps.push({ show: places() + row([...bits]), ask: 'There are no 1s. What is the denary number?', answer: 0, tip: 'Only columns with a 1 count.' });
        start(steps, () => $('denaryAnswer').value = total);
    }

    // Binary addition: carry on from the first wrong column, working right to left
    function add(a, b, given) {
        const A = a.toString(2).padStart(8, '0'), B = b.toString(2).padStart(8, '0'), S = (a + b).toString(2).padStart(9, '0');
        const carries = []; // the carry coming into each column, counted from the right
        for (let c = 0, carry = 0; c < 9; c++) {
            carries[c] = carry;
            carry = (+(A[7 - c] || 0) + +(B[7 - c] || 0) + carry) >> 1;
        }
        let from = 0;
        while (from < 8 && S[8 - from] === given[8 - from]) from++;
        const steps = [];
        for (let c = from; c < 9; c++) {
            const i = 8 - c; // position in the 9 answer boxes
            const under = [...S].map((bit, j) => j > i ? bit : '·');
            const show = row([' ', ...A], '', [i]) + row([' ', ...B], '', [i]) + row(under, 'head', [i]) + `<p>Carried into this column: <b>${carries[c]}</b></p>`;
            if (c === 8) {
                steps.push({ show, ask: 'This is the extra 9th column. What goes in it?', choices: ['0', '1'], answer: S[0], tip: 'Only the carried digit goes here.' });
            } else {
                const x = +A[7 - c], y = +B[7 - c], total = x + y + carries[c];
                steps.push({ show, ask: `Add this column: <b>${x} + ${y} + ${carries[c]}</b> (carried). What do you do?`,
                    choices: ['Write 0, carry 0', 'Write 1, carry 0', 'Write 0, carry 1', 'Write 1, carry 1'],
                    answer: `Write ${total % 2}, carry ${total >> 1}`, tip: 'Remember: 1+1 = 10 and 1+1+1 = 11.' });
            }
        }
        start(steps, fillBits(S));
    }

    // Hexadecimal: only the parts that were wrong
    function hex(number, binaryOk, denaryOk) {
        const digits = number.toString(16).toUpperCase().padStart(2, '0');
        const values = [number >> 4, number % 16], bits = values.map(v => v.toString(2).padStart(4, '0'));
        const show = `<p>Converting <b>${digits}</b></p>` + row([8, 4, 2, 1], 'head');
        const steps = [];
        if (!binaryOk) {
            values.forEach((v, n) => steps.push({ show, ask: `Write the <b>${n ? 'second' : 'first'}</b> digit, <b>${digits[n]}</b>${v > 9 ? ` (which means ${v})` : ''}, as 4 bits.`,
                answer: bits[n], tip: `Which of 8, 4, 2 and 1 add up to ${v}?` }));
        }
        if (!denaryOk) {
            steps.push({ show, ask: `What is the first digit, <b>${digits[0]}</b>, multiplied by 16?`, answer: values[0] * 16, tip: 'A is 10, B is 11, up to F which is 15.' });
            steps.push({ show, ask: `Now add the second digit: <b>${values[0] * 16} + ${digits[1]}</b> = ?`, answer: number, tip: `${digits[1]} is worth ${values[1]}.` });
        }
        start(steps, () => {
            $('binary').value = bits.join('');
            $('denary').value = number;
        });
    }

    return { d2b, b2d, add, hex };
})();
