// "Share results": counts how a game is going and makes a picture of it for pasting into slides.
// Nothing is stored or sent anywhere. The name is only drawn onto the picture.
const Stats = (() => {
    const s = { right: 0, wrong: 0, streak: 0, best: 0, hints: 0, skips: 0, quizzes: 0, quizFirst: 0, score: 0 };
    let helped = false, goes = 0; // on the current question: hint used, wrong goes

    // ---- Awards and pop-ups ----
    const AWARDS = [[50, '🥉', 'Bronze'], [100, '🥈', 'Silver'], [200, '🥇', 'Gold'], [300, '💎', 'Platinum'],
        [400, '🤖', 'Cyborg'], [500, '🧙', 'Binary Wizard'], [750, '🦄', 'Mythical Byte'], [1000, '🌌', 'Ruler of the Motherboard']];
    let reached = -1; // the highest award so far
    const BONUS_EVERY = 4; // correct answers between bonus rounds
    let recent = []; // points from the last five correct answers

    function popup(title, line, colour, stay = false) {
        let stack = document.getElementById('popups');
        if (!stack) {
            stack = document.createElement('div');
            stack.id = 'popups';
            stack.setAttribute('role', 'status');
            stack.style.cssText = 'position:fixed;top:14px;left:0;right:0;z-index:50;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;font-family:Arial,sans-serif';
            document.body.append(stack);
        }
        const box = document.createElement('div');
        box.className = 'popup';
        box.style.cssText = `background:${colour};color:white;border:3px solid white;border-radius:14px;padding:12px 26px;max-width:88vw;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,0.4)`;
        box.innerHTML = `<div style="font-size:26px;font-weight:bold">${title}</div><div style="font-size:17px">${line}</div>`;
        const go = () => box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished.then(() => box.remove());
        if (stay) { // awards stay longer and can be closed
            stack.querySelector('.stay')?.remove();
            box.classList.add('stay');
            box.style.position = 'relative';
            box.style.padding = '16px 56px';
            box.style.pointerEvents = 'auto';
            const shut = document.createElement('button');
            shut.type = 'button';
            shut.textContent = '\u2715';
            shut.setAttribute('aria-label', 'Close');
            shut.style.cssText = 'position:absolute;top:6px;right:6px;width:40px;height:40px;margin:0;padding:0;border:2px solid white;border-radius:8px;background:#c62828;color:white;font-size:20px;font-weight:bold;cursor:pointer';
            shut.addEventListener('click', () => box.remove());
            box.append(shut);
        }
        stack.append(box);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            box.animate([{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1 }, { transform: 'scale(1)' }], 350);
        }
        setTimeout(go, stay ? 8000 : 2600);
    }

    function level(score) {
        let now = reached;
        while (now + 1 < AWARDS.length && score >= AWARDS[now + 1][0]) now++;
        if (now === reached) return;
        reached = now;
        showLevel();
        Boom.fire(now + 1);
        const [, icon, name] = AWARDS[now], after = AWARDS[now + 1];
        popup(`${icon} ${name} award!`, after ? `Well done! Next: ${after[2]} at ${after[0]} points` : 'Well done! You have reached the very top!', '#6f42c1', true);
    }

    const levelName = () => `${AWARDS[reached][1]} ${AWARDS[reached][2]}`;

    // the badge beside the score, once there is an award to show
    function showLevel() {
        const badge = document.getElementById('level');
        if (!badge) return;
        badge.hidden = reached < 0;
        if (reached >= 0) badge.textContent = levelName();
    }

    // returns true when this streak earns a bonus
    function streak(count, bonus) {
        const fifth = count % 5 === 0;
        if (count === 3) popup('🔥 3 in a row!', 'You are on a roll', '#c75000');
        else if (count && fifth) popup(`⚡ ${count} in a row!`, bonus ? `Streak bonus +${bonus} points` : 'Brilliant streak', '#c75000');
        return fifth;
    }

    const api = {
        // 10 points on your own, 5 with a hint, 5 extra for every fifth in a row, and nothing once
        // you have had a wrong go (so the red boxes cannot be used to farm points). Returns the new score.
        right(times = 1) { // times: harder Turtle levels are worth double or quadruple
            s.right++;
            const before = reached;
            const earned = (goes ? 0 : helped ? 5 : 10) * times;
            s.score += earned;
            recent = [...recent, earned].slice(-5);
            s.streak = helped ? 0 : s.streak + 1;
            s.best = Math.max(s.best, s.streak);
            // Turtle's streak bonus is the average of those five, so harder shapes give a bigger one
            const bonus = window.averageBonus ? Math.round(recent.reduce((a, b) => a + b, 0) / 5) : 5;
            if (s.streak && streak(s.streak, bonus)) s.score += bonus;
            helped = false;
            goes = 0;
            level(s.score);
            if (reached === before) Boom.fire(0, document.getElementById('score')); // a new award has its own
            // a bonus round every few correct answers, on pages that have the questions
            if (s.right % BONUS_EVERY === 0 && typeof Quiz !== 'undefined') {
                Quiz.bonus(document.getElementById('passButton') ? 'addition' : document.getElementById('skip') ? 'hex' : null);
            }
            return s.score;
        },
        // The first wrong go costs nothing. A second on the same question costs 5, once only,
        // and the score never drops below 0 (no racing for the biggest negative number).
        // parts: how many halves of a two-part answer (Hexadecimal) were right, paid on the first go only
        wrong(parts = 0) {
            if (parts && !goes) {
                s.score += parts * (helped ? 5 : 10);
                level(s.score);
            }
            s.wrong++;
            s.streak = 0;
            helped = true;
            if (++goes === 2) s.score = Math.max(0, s.score - 5);
            return s.score;
        },
        hint(free) { s.hints++; if (!free) helped = true; }, // Hexadecimal's table costs no points
        skip() { s.skips++; s.streak = 0; helped = false; goes = 0; },
        quiz(firstTime) {
            s.quizzes++;
            if (!firstTime) return;
            s.quizFirst++;
            s.score += 10;
            document.getElementById('score').textContent = `Score: ${s.score}`;
            level(s.score);
        },
        // for a game with its own pop-ups (Surge): notes the award for this score, and returns it if it is a new one
        reach(score) {
            const before = reached, now = AWARDS.filter(([points]) => score >= points).length - 1;
            if (score && now <= before) return null; // losing points never takes an award away; 0 starts again
            reached = now;
            if (now <= before) return null;
            return { tier: reached + 1, icon: AWARDS[reached][1], name: AWARDS[reached][2], at: AWARDS[reached][0], next: AWARDS[reached + 1] };
        },
        level, streak
    };

    const text = id => (document.getElementById(id)?.textContent || '').replace(/^[^:]*:\s*/, '');

    const clock = secs => secs < 60 ? `${+secs.toFixed(1)} sec` : `${Math.floor(secs / 60)} min ${Math.round(secs) % 60} sec`;

    function picture(name, when, score, seconds, homework) {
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
        write(score, 240, 460, 150, '#1e7b1e', 'bold', 320);
        if (reached >= 0) write(`${AWARDS[reached][1]} ${AWARDS[reached][2]}`, 240, 560, 34, '#6f42c1', 'bold', 330);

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
            ['Bonus questions correct', s.quizzes ? `${s.quizFirst} of ${s.quizzes}` : 'None yet']
        ];
        rows.push(['Level reached', reached < 0 ? 'No award yet' : levelName()]);
        if (homework) rows.push(['Homework code', homework.code || `${homework.need} more points to unlock`]);
        const height = 420 / rows.length;
        rows.forEach(([label, value], i) => {
            const y = 190 + i * height, baseline = y + height / 2 + 11;
            c.fillStyle = i % 2 ? 'white' : '#eef3fa'; c.fillRect(460, y, 680, height);
            if (homework && label === 'Homework code') { // green once unlocked
                c.fillStyle = homework.code ? '#1e7b1e' : '#e4e4e4'; c.fillRect(460, y, 680, height);
                const ink = homework.code ? 'white' : '#666';
                c.textAlign = 'left'; write(label, 474, baseline - 3, 21, ink, 'bold', 160);
                c.textAlign = 'right';
                c.fillStyle = ink; c.font = 'bold 19px monospace'; c.fillText(value, 1128, baseline - 3, 490);
                return;
            }
            c.textAlign = 'left'; write(label, 484, baseline, 30, 'black', 'normal', 440);
            const used = Math.min(c.measureText(label).width, 440); // the value gets the rest of the row
            c.textAlign = 'right'; write(String(value), 1116, baseline, 32, '#1565c0', 'bold', 610 - used);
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
        // made once, so the code stays the same while this box is open
        const homework = typeof Homework === 'undefined' ? null : Homework.make(Number(score), seconds, s.right, s.wrong);
        const box = document.createElement('dialog');
        box.className = 'share';
        box.innerHTML = `<h2>Your results</h2>
            <label>Your name: <input class="name" maxlength="30" autocomplete="off"></label>
            <img alt="Picture of your results">
            <div><button type="button" class="copy">Copy picture</button>
                <a download="results.png">Download picture</a>
                ${homework ? '<button type="button" class="homework">Copy homework code</button>' : ''}</div>
            <p role="status">Copy, then paste into your Digital Workbook.</p>
            <button type="button" class="shut" aria-label="Close" title="Close">&#10005;</button>`;
        document.body.append(box);
        const input = box.querySelector('.name'), status = box.querySelector('p');
        let blob;
        const redraw = () => {
            const canvas = picture(input.value.trim(), when, score, seconds, homework);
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
        const code = box.querySelector('.homework');
        if (code) {
            code.disabled = !homework.code;
            if (!homework.code) code.title = `Score ${homework.need} more points to unlock`;
            code.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(homework.code);
                    status.textContent = 'Homework code copied! Paste it into the Google Form.';
                } catch {
                    status.textContent = `Could not copy. Select and copy this code: ${homework.code}`;
                    status.style.userSelect = 'all';
                }
            });
        }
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
            .share button.homework { background: #1e7b1e; border-color: #1e7b1e; color: white; }
            .share button.homework:disabled { background: #ddd; border-color: #aaa; color: #777; cursor: not-allowed; box-shadow: none; }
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

        const badge = document.createElement('span');
        badge.id = 'level';
        badge.style.cssText = 'margin:0 auto 0 10px;align-self:center;min-width:0;padding:4px 12px;border-radius:999px;background:#6f42c1;color:white;font-size:clamp(13px,2.6vw,18px);font-weight:bold;line-height:1.3';
        document.getElementById('score')?.after(badge);
        showLevel();
    });

    return api;
})();
