// "Share results": counts how a game is going and makes a picture of it for pasting into slides.
// Nothing is stored or sent anywhere. The name is only drawn onto the picture.
const Stats = (() => {
    const s = { right: 0, wrong: 0, streak: 0, best: 0, hints: 0, skips: 0, quizzes: 0, quizFirst: 0 };

    const api = {
        right() { s.right++; s.best = Math.max(s.best, ++s.streak); },
        wrong() { s.wrong++; s.streak = 0; },
        hint() { s.hints++; },
        skip() { s.skips++; s.streak = 0; },
        quiz(firstTime) { s.quizzes++; if (firstTime) s.quizFirst++; }
    };

    const text = id => (document.getElementById(id)?.textContent || '').replace(/^[^:]*:\s*/, '');

    const clock = secs => secs < 60 ? `${+secs.toFixed(1)} sec` : `${Math.floor(secs / 60)} min ${Math.round(secs) % 60} sec`;

    function picture(name, when, score, seconds) {
        const canvas = document.createElement('canvas');
        canvas.width = 1200; canvas.height = 675; // same shape as a widescreen slide
        const c = canvas.getContext('2d');
        const write = (str, x, y, size, colour = 'black', weight = 'bold', max = 1100) => {
            c.fillStyle = colour;
            c.font = `${weight} ${size}px Arial, sans-serif`;
            c.fillText(str, x, y, max);
        };
        c.textAlign = 'center';
        c.fillStyle = 'white'; c.fillRect(0, 0, 1200, 675);
        c.fillStyle = '#081a33'; c.fillRect(0, 0, 1200, 150);
        write(document.querySelector('.title').textContent.trim(), 600, 72, 48, 'white');
        write(`${name || 'Name: ____________'}   |   ${when}`, 600, 122, 28, '#bfe8c0', 'normal');

        c.fillStyle = '#FFFDD0'; c.fillRect(60, 190, 360, 420);
        c.strokeStyle = 'black'; c.lineWidth = 4; c.strokeRect(60, 190, 360, 420);
        write('SCORE', 240, 295, 40);
        write(score, 240, 480, 150, '#1e7b1e', 'bold', 320);

        const tries = s.right + s.wrong;
        // a page can bring its own rows (the turtle page does)
        const rows = window.shareRows ? window.shareRows(seconds, clock) : [
            ['Total time taken', clock(seconds)],
            ['Average time per correct answer', s.right ? clock(seconds / s.right) : '-'],
            ['Correct answers', s.right],
            ['Wrong attempts', s.wrong],
            ['Accuracy', tries ? `${Math.round(100 * s.right / tries)}%` : '-'],
            ['Best streak', s.best],
            ['Hints used', s.hints],
            ...(document.querySelector('#skip, #passButton') ? [['Skipped', s.skips]] : []), // only games with a skip button
            ['Second chance questions correct', s.quizzes ? `${s.quizFirst} of ${s.quizzes}` : 'None needed']
        ];
        const height = 420 / rows.length;
        rows.forEach(([label, value], i) => {
            const y = 190 + i * height, baseline = y + height / 2 + 11;
            c.fillStyle = i % 2 ? 'white' : '#eef3fa'; c.fillRect(460, y, 680, height);
            c.textAlign = 'left'; write(label, 484, baseline, 30, 'black', 'normal', 440);
            c.textAlign = 'right'; write(String(value), 1116, baseline, 32, '#1565c0', 'bold', 180);
        });
        c.textAlign = 'center';
        write('stanton-cole.netlify.app  •  Mr Stanton-Cole', 600, 650, 22, 'gray', 'normal');
        return canvas;
    }

    function open() {
        // fixed at the moment of pressing Share, so typing a name does not change them
        const when = new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
        const score = text('score');
        const seconds = text('timer').split(':').reduce((total, part) => total * 60 + Number(part), 0);
        const box = document.createElement('dialog');
        box.className = 'share';
        box.innerHTML = `<h2>Your results</h2>
            <label>Your name: <input class="name" maxlength="30" autocomplete="off"></label>
            <img alt="Picture of your results">
            <div><button type="button" class="copy">Copy picture</button>
                <a download="results.png">Download picture</a></div>
            <p role="status">Copy, then paste into your Digital Workbook.</p>
            <button type="button" class="shut" aria-label="Close" title="Close">&#10005;</button>`;
        document.body.append(box);
        const input = box.querySelector('.name'), status = box.querySelector('p');
        let blob;
        const redraw = () => {
            const canvas = picture(input.value.trim(), when, score, seconds);
            box.querySelector('img').src = box.querySelector('a').href = canvas.toDataURL('image/png');
            canvas.toBlob(b => blob = b, 'image/png');
        };
        input.addEventListener('input', redraw);
        box.querySelector('.copy').addEventListener('click', async () => {
            try {
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                status.textContent = 'Copied! Now paste into your Digital Workbook.';
            } catch {
                status.textContent = 'Could not copy. Right-click the picture and choose "Copy image", or download it.';
            }
        });
        box.querySelector('.shut').addEventListener('click', () => box.close());
        box.addEventListener('close', () => box.remove());
        redraw();
        box.showModal();
    }

    document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = `
            .share-open, .share button, .share a { display: inline-block; font-size: 18px; margin: 8px 6px 0; padding: 10px 20px; cursor: pointer; border: 2px solid #1565c0; border-radius: 6px; background: white; color: #1565c0; text-decoration: none; }
            .share-open { margin: 20px auto 30px; display: block; }
            .share button.copy { background: #1565c0; color: white; }
            .share { width: min(720px, 94vw); box-sizing: border-box; border: 3px solid black; border-radius: 14px; padding: 18px; text-align: center; font-family: Arial, sans-serif; color: black; background: white; }
            .share::backdrop { background: rgba(0,0,0,0.6); }
            .share h2 { margin: 0 0 10px; padding: 0 44px; }
            .share button.shut { position: absolute; top: 10px; right: 12px; margin: 0; width: 44px; height: 44px; padding: 0; font-size: 24px; font-weight: bold; line-height: 1; background: #c62828; border-color: #c62828; color: white; }
            .share input.name { font-size: 18px; padding: 4px 8px; }
            .share img { display: block; width: 100%; margin: 12px 0 4px; border: 1px solid #888; }
            .share p { margin: 10px 0 0; font-weight: bold; }`;
        document.head.append(style);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'share-open';
        button.innerHTML = '&#128203; Share results';
        button.addEventListener('click', open);
        document.querySelector('.container .credit').before(button);
    });

    return api;
})();
