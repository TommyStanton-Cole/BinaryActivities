// "Show me how": a short animated walkthrough for each activity.
// Every tutorial uses its own example, so it never gives away the question on screen.
(() => {
    const page = document.currentScript.dataset.page;
    const PLACES = [128, 64, 32, 16, 8, 4, 2, 1];
    const STEP_MS = 4500;

    // ---- little picture builders -------------------------------------------
    // A row of boxes. Boxes in `lit` glow; they all pop in one after another.
    const row = (values, { lit = [], kind = '', red = [] } = {}) =>
        `<div class="t-row">${values.map((v, i) => `<span class="t-box ${kind} ${lit.includes(i) ? 'lit' : ''} ${red.includes(i) ? 'red' : ''}" style="animation-delay:${i * 90}ms">${v}</span>`).join('')}</div>`;
    const places = (lit = []) => row(PLACES, { kind: 'head', lit });
    const bits = (text, opts) => row([...text], opts);
    const sum = (text, delay = 900) => `<div class="t-sum" style="animation-delay:${delay}ms">${text}</div>`;

    // turtle: lines drawn one after another on a small grid
    const turtle = (lines, note = '') => `<svg viewBox="0 0 220 160" class="t-turtle" aria-hidden="true">
        ${lines.map(([a, b, c, d], i) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" pathLength="1" style="animation-delay:${i * 600}ms"/>`).join('')}
        <circle cx="60" cy="130" r="4"/></svg>${note ? sum(note, lines.length * 600) : ''}`;
    const SQUARE = [[60, 130, 160, 130], [160, 130, 160, 30], [160, 30, 60, 30], [60, 30, 60, 130]];
    const code = (lines, lit) => `<pre class="t-code">${lines.map((l, i) => `<span class="${i === lit ? 'lit' : ''}">${l}</span>`).join('\n')}</pre>`;

    // ---- the tutorials: [what to say, what to show] -------------------------
    const TUTORIALS = {
        b2d: [
            ['Each column has a place value. Start at 1 on the right and double each time you move left.', places()],
            ['Write the binary number underneath. We will convert 01001101.', places() + bits('01001101')],
            ['The first 1 is in the 64 column, so start the total at 64. Ignore the columns with a 0.', places([1]) + bits('01001101', { lit: [1] }) + sum('Total: <b>64</b>')],
            ['The next 1 is in the 8 column. Add 8.', places([4]) + bits('01001101', { lit: [4] }) + sum('64 + 8 = <b>72</b>')],
            ['The next 1 is in the 4 column. Add 4.', places([5]) + bits('01001101', { lit: [5] }) + sum('72 + 4 = <b>76</b>')],
            ['The last 1 is in the 1 column. Add 1, and that is the answer.', places([7]) + bits('01001101', { lit: [7] }) + sum('76 + 1 = <b>77</b>')]
        ],
        d2b: [
            ['Write out the place values. We will convert the denary number 77.', places() + sum('Target: <b>77</b>')],
            ['Start on the left. 128 is bigger than 77, so put a 0.', places([0]) + bits('0·······', { lit: [0] })],
            ['64 fits into 77, so put a 1 and take it away.', places([1]) + bits('01······', { lit: [1] }) + sum('77 − 64 = <b>13</b> left')],
            ['32 and 16 are too big for 13, so put 0s.', places([2, 3]) + bits('0100····', { lit: [2, 3] }) + sum('Still <b>13</b> left')],
            ['8 fits into 13, so put a 1 and take it away.', places([4]) + bits('01001···', { lit: [4] }) + sum('13 − 8 = <b>5</b> left')],
            ['4 fits into 5, so put a 1 and take it away.', places([5]) + bits('010011··', { lit: [5] }) + sum('5 − 4 = <b>1</b> left')],
            ['2 is bigger than 1, so put a 0.', places([6]) + bits('0100110·', { lit: [6] }) + sum('Still <b>1</b> left')],
            ['1 fits into 1, so put a 1. Nothing is left, so we are done.', places([7]) + bits('01001101', { lit: [7] }) + sum('1 − 1 = 0, so 77 = <b>01001101</b>')]
        ],
        add: [
            ['Line the two numbers up. Add one column at a time, starting on the right.', bits('10110110') + bits('01010011') + sum('The rules: 0+0 = 0, &nbsp;0+1 = 1, &nbsp;1+1 = 10, &nbsp;1+1+1 = 11')],
            ['0 + 1 = 1. Write 1 underneath.', bits('10110110', { lit: [7] }) + bits('01010011', { lit: [7] }) + bits('·······1', { lit: [7] })],
            ['1 + 1 = 10. Write 0 and carry 1 to the next column.', bits('10110110', { lit: [6] }) + bits('01010011', { lit: [6] }) + bits('······01', { lit: [6] }) + sum('Carry <b>1</b> ⬅')],
            ['1 + 0 + the carried 1 = 10. Write 0 and carry 1 again.', bits('10110110', { lit: [5] }) + bits('01010011', { lit: [5] }) + bits('·····001', { lit: [5] }) + sum('Carry <b>1</b> ⬅')],
            ['Keep going, column by column, carrying whenever you need to.', bits('10110110') + bits('01010011') + bits('00001001', { lit: [0, 1, 2, 3, 4] })],
            ['There is still a 1 to carry, so it needs a 9th bit. In an 8-bit register this is an overflow error.', bits('·10110110') + bits('·01010011') + bits('100001001', { red: [0] }) + sum('182 + 83 = <b>265</b>, more than 255')]
        ],
        hex: [
            ['Hexadecimal counts to 15 in one digit, using letters after 9.', sum('0 1 2 3 4 5 6 7 8 9 <b>A</b>=10 <b>B</b>=11 <b>C</b>=12 <b>D</b>=13 <b>E</b>=14 <b>F</b>=15', 0)],
            ['To convert 5D, split it into two digits. Each digit is one nibble (4 bits).', sum('<b>5</b> &nbsp;|&nbsp; <b>D</b> (13)', 0)],
            ['Convert each digit using the columns 8 4 2 1.', row([8, 4, 2, 1, 8, 4, 2, 1], { kind: 'head' }) + bits('01011101', { lit: [1, 3, 4, 5, 7] }) + sum('5 = 0101 &nbsp; D = 1101')],
            ['Put the two nibbles side by side to make the byte.', bits('01011101') + sum('5D = <b>01011101</b>')],
            ['For denary, multiply the first digit by 16 and add the second.', sum('(5 × 16) + 13 = <b>93</b>', 100)]
        ],
        image: [
            ['A bitmap image is a grid of pixels. Each pixel is stored as a binary number.', row(['0', '1', '1', '0']) + row(['1', '0', '0', '1']) + row(['1', '1', '1', '1'])],
            ['Resolution is the number of pixels: width × height. Higher resolution means more detail.', sum('4 wide × 3 high = <b>12 pixels</b>', 100)],
            ['Colour depth is the number of bits for each pixel. More bits means more colours.', sum('1 bit = 2 colours<br>2 bits = 4 colours<br>3 bits = 8 colours', 100)],
            ['File size = width × height × colour depth. Divide by 8 to get bytes.', sum('4 × 3 × 1 = 12 bits = <b>1.5 bytes</b>', 100)],
            ['Now move the sliders and watch the picture, the map of bits and the file size change. Metadata is extra data about the image, such as its width and height.', sum('⬅ sliders ➡', 100)]
        ],
        sound: [
            ['Sound is a smooth (analogue) wave. A computer has to turn it into numbers.', '<svg viewBox="0 0 220 90" class="t-turtle" aria-hidden="true"><path pathLength="1" d="M5 45 Q32 0 60 45 T115 45 T170 45 T215 45"/></svg>'],
            ['It measures the height (amplitude) of the wave at regular points. This is sampling.', row([8, 13, 14, 8, 3, 2, 8, 13]) + sum('Sample rate = samples per second (Hz)')],
            ['Bit depth is the number of bits used to store each sample.', row(['1000', '1101', '1110', '1000']) + sum('4 bits = 16 possible levels')],
            ['A higher sample rate and bit depth sound closer to the original, but make a bigger file.', sum('File size (bits) = sample rate × duration × bit depth', 100)],
            ['For example, 4,000 Hz for 2 seconds at 4 bits:', sum('4,000 × 2 × 4 = 32,000 bits = <b>4,000 bytes</b>', 300)]
        ],
        text: [
            ['Computers store each character as a number. A character set says which number means which character.', row(['H', 'i']) + sum('H = 72 &nbsp; i = 105')],
            ['Each number is then stored in binary. Here is H in Extended ASCII, using 8 bits.', places([1, 4]) + bits('01001000', { lit: [1, 4] }) + sum('64 + 8 = <b>72</b>')],
            ['File size = number of characters × bits per character.', sum('"Hi" = 2 × 8 = 16 bits = <b>2 bytes</b>', 100)],
            ['Unicode-16 uses 16 bits per character, so it can store many more characters, but the file is bigger.', sum('"Hi" = 2 × 16 = 32 bits = <b>4 bytes</b>', 100)],
            ['Now type your own message and watch the binary and file size change. Spaces count as characters too.', row(['A', ' ', 'z', '!'])]
        ],
        turtle: [
            ['The turtle starts in the middle, at (0, 0), facing right. goto() moves it to the start point. Lift the pen first so no line is drawn.', code(['penup()', 'goto(-40, -50)', 'pendown()'], 1)],
            ['forward() draws a line. The number is the length of the side, shown on the picture.', code(['forward(100)']) + turtle(SQUARE.slice(0, 1))],
            ['left() turns the turtle without moving it. Then draw the next side.', code(['forward(100)', 'left(90)', 'forward(100)'], 1) + turtle(SQUARE.slice(0, 2))],
            ['A for loop repeats the same lines. A square is 4 sides, so repeat 4 times.', code(['for i in range(4):', '    forward(100)', '    left(90)'], 0) + turtle(SQUARE)],
            ['For a regular shape, turn 360 divided by the number of sides. You can type the sum into the box.', code(['for i in range(6):', '    forward(60)', '    left(360/6)'], 2) + turtle([[60, 130, 120, 130], [120, 130, 150, 78], [150, 78, 120, 26], [120, 26, 60, 26], [60, 26, 30, 78], [30, 78, 60, 130]])]
        ]
    };
    const steps = TUTORIALS[page];
    if (!steps) return;

    function open() {
        const box = document.createElement('dialog');
        box.className = 'tut';
        box.innerHTML = `<h2>🎓 How to do it</h2>
            <p class="t-count"></p><p class="t-say" aria-live="polite"></p><div class="t-show"></div>
            <div class="t-nav"><button type="button" data-do="back">⬅ Back</button><button type="button" data-do="play"></button><button type="button" data-do="next"></button></div>
            <button type="button" class="shut" data-do="close" aria-label="Close">✕</button>`;
        document.body.append(box);
        const find = s => box.querySelector(s);
        let at = 0, playing = false, timer; // nothing moves on until Next or Play is pressed

        const show = () => {
            clearTimeout(timer);
            const last = at === steps.length - 1;
            if (last) playing = false;
            find('.t-count').textContent = `Step ${at + 1} of ${steps.length}`;
            find('.t-say').textContent = steps[at][0];
            find('.t-show').innerHTML = steps[at][1];
            find('[data-do=back]').disabled = at === 0;
            find('[data-do=next]').textContent = last ? '✔ Got it' : 'Next ➡';
            find('[data-do=play]').textContent = playing ? '⏸ Pause' : last ? '↺ Replay' : '▶ Play';
            if (playing) timer = setTimeout(() => { at++; show(); }, STEP_MS + steps[at][0].length * 20); // longer text, longer pause
        };
        box.addEventListener('click', e => {
            const action = e.target.closest('button')?.dataset.do;
            if (!action) return;
            const last = at === steps.length - 1;
            if (action === 'close' || (action === 'next' && last)) return box.close();
            if (action === 'next') { at++; playing = false; }
            if (action === 'back') { at--; playing = false; }
            if (action === 'play') { if (last) at = 0; playing = !playing; }
            show();
        });
        box.addEventListener('close', () => { clearTimeout(timer); box.remove(); });
        show();
        box.showModal();
    }

    document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = `
            .tut-open { display: block; margin: 0 auto 16px; font-size: 18px; font-weight: bold; padding: 8px 18px; border: 2px solid #6f42c1; border-radius: 8px; background: #6f42c1; color: white; cursor: pointer; }
            .tut { width: min(640px, 94vw); box-sizing: border-box; padding: 16px 12px; border: 3px solid black; border-radius: 14px; background: white; color: black; text-align: center; font-family: Arial, sans-serif; }
            .tut::backdrop { background: rgba(0,0,0,0.6); }
            .tut h2 { margin: 0 44px; }
            .tut .t-count { margin: 6px 0 0; color: #555; font-size: 14px; }
            .tut .t-say { font-size: 19px; line-height: 1.4; min-height: 4.2em; margin: 8px 6px; }
            .tut .t-show { min-height: 210px; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 8px; }
            .t-row { display: flex; gap: 4px; justify-content: center; width: 100%; }
            .t-box { flex: 0 1 52px; min-width: 0; height: 44px; line-height: 44px; border: 2px solid black; border-radius: 4px; font-size: 18px; background: white; white-space: pre; animation: t-pop 0.35s both; }
            .t-box.head { background: #FFFDD0; }
            .t-box.lit { background: #32CD32; color: white; font-weight: bold; transform: scale(1.08); }
            .t-box.red { background: #c62828; color: white; font-weight: bold; }
            .t-sum { font-size: 21px; line-height: 1.5; animation: t-pop 0.5s both; }
            .t-sum b { color: #1565c0; }
            .t-code { text-align: left; background: #1e1e2e; color: white; padding: 10px 14px; border-radius: 8px; font-size: 15px; line-height: 1.5; margin: 0; }
            .t-code span.lit { background: #ffd54f; color: black; }
            .t-turtle { width: min(260px, 70vw); fill: #c62828; }
            .t-turtle line, .t-turtle path { fill: none; stroke: #1565c0; stroke-width: 4; stroke-linecap: round; stroke-dasharray: 1; animation: t-draw 0.6s linear both; }
            .t-turtle path { animation-duration: 2s; }
            .tut .t-nav { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
            .tut button { font-family: Arial, sans-serif; font-size: 17px; margin: 0; padding: 9px 16px; border: 2px solid #1565c0; border-radius: 8px; background: white; color: #1565c0; cursor: pointer; }
            .tut button[data-do=next] { background: #1565c0; color: white; }
            .tut button:disabled { opacity: 0.4; cursor: default; }
            .tut button.shut { position: absolute; top: 10px; right: 10px; width: 44px; height: 44px; padding: 0; font-size: 22px; font-weight: bold; background: #c62828; border-color: #c62828; color: white; }
            @keyframes t-pop { from { opacity: 0; scale: 0.5; } }
            @keyframes t-draw { from { stroke-dashoffset: 1; } }
            @media (prefers-reduced-motion: reduce) { .tut * { animation: none !important; } }`;
        document.head.append(style);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'tut-open';
        button.textContent = '🎓 Show me how';
        button.addEventListener('click', open);
        document.querySelector('.title').after(button);
    });
})();
