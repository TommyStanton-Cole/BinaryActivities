// Bonus round: every few correct answers, a multiple-choice question with a picture.
// Right first time earns extra points. The player has to get it right before carrying on.
const Quiz = (() => {
    const style = document.createElement('style');
    style.textContent = `
        .quiz { border: 3px solid black; border-radius: 14px; padding: 22px; width: min(560px, 92vw); box-sizing: border-box; text-align: center; font-family: Arial, sans-serif; color: black; background: white; }
        .quiz::backdrop { background: rgba(0,0,0,0.6); }
        .quiz h2 { margin: 0 0 16px; font-size: 24px; }
        .quiz-row { display: flex; justify-content: center; gap: 4px; }
        .quiz-row span { flex: 0 1 44px; min-width: 0; height: 44px; line-height: 44px; border: 2px solid black; background: #FFFDD0; font-size: 18px; }
        .quiz-row span.red { border: 4px solid #c62828; line-height: 40px; }
        .quiz-braces { display: flex; justify-content: center; gap: 4px; margin-top: 3px; }
        .quiz-braces span { flex: 0 1 188px; border: 3px solid #d35400; border-top: 0; border-radius: 0 0 10px 10px; color: #d35400; font-weight: bold; font-size: 15px; }
        .quiz .quiz-choice { font-size: 22px; min-width: 110px; margin: 18px 6px 0; padding: 10px 18px; cursor: pointer; border: 2px solid #1565c0; border-radius: 6px; background: white; color: #1565c0; }
        .quiz .quiz-choice.right { background: #1e7b1e; border-color: #1e7b1e; color: white; }
        .quiz .quiz-choice.wrong { background: #f8d7da; border-color: #c62828; color: #c62828; cursor: default; }
        .quiz p { min-height: 24px; margin: 14px 0 0; font-weight: bold; font-size: 18px; }`;
    document.head.append(style);

    const row = (cells, red) => `<div class="quiz-row">${cells.map((c, i) => `<span${i === red ? ' class="red"' : ''}>${c}</span>`).join('')}</div>`;
    const bits = '10110010'.split('');
    const halves = '<div class="quiz-braces"><span>nibble</span><span>nibble</span></div>';

    // answer is the correct choice, written exactly as it appears in choices
    const COMMON = [
        { q: 'How many bits are in a byte?', choices: ['4', '8', '16'], answer: '8', picture: row(bits) },
        { q: 'How many bits are in a nibble?', choices: ['2', '4', '8'], answer: '4', picture: row(bits.slice(0, 4)) },
        { q: 'How many nibbles are in a byte?', choices: ['1', '2', '4'], answer: '2', picture: row(bits) + halves },
        { q: 'Which digits can a bit be?', choices: ['0 or 1', '1 or 2', '0 to 9'], answer: '0 or 1', picture: row(bits) },
        { q: 'What is the left-hand column worth in a byte?', choices: ['64', '128', '256'], answer: '128', picture: row(['?', 64, 32, 16, 8, 4, 2, 1], 0) },
        { q: 'What is the largest number a byte can hold?', choices: ['128', '255', '256'], answer: '255', picture: row('11111111'.split('')) + row([128, 64, 32, 16, 8, 4, 2, 1]) },
        { q: 'How many different values can 8 bits represent?', choices: ['128', '255', '256'], answer: '256', picture: row(bits) },
        { q: 'What is the hex digit F in denary?', choices: ['14', '15', '16'], answer: '15', picture: row(['1', '1', '1', '1']) }
    ];
    const EXTRA = {
        addition: { q: 'The answer needs a 9th bit. What is this called?', choices: ['Overflow', 'Compression', 'Sampling'], answer: 'Overflow', picture: row('100000000'.split(''), 0) },
        hex: { q: 'How many bits does one hex digit stand for?', choices: ['2', '4', '8'], answer: '4', picture: row(['1', '1', '1', '1']) + '<p>F</p>' }
    };

    let waiting = false, next = 0, pool;

    // topic adds that page's own question, which is asked first
    function bonus(topic) {
        if (waiting) return;
        waiting = true;
        pool ||= (EXTRA[topic] ? [EXTRA[topic]] : []).concat(COMMON);
        const question = pool[next++ % pool.length];
        const show = () => document.querySelector('dialog[open]') ? setTimeout(show, 500) : open(question);
        setTimeout(show, 1500); // let them enjoy the correct answer first
    }

    function open({ q, choices, answer, picture }) {
        const box = document.createElement('dialog');
        box.className = 'quiz';
        box.tabIndex = -1;
        box.innerHTML = `<p style="margin:-4px 0 14px;padding:12px 8px;border-radius:8px;background:#1565c0;color:white;font-size:24px;font-weight:bold;text-transform:uppercase;letter-spacing:1px">⭐ Bonus round: +10 points</p><h2>${q}</h2>${picture}<div>${choices.map(c => `<button type="button" class="quiz-choice">${c}</button>`).join('')}</div><p role="status"></p>`;
        document.body.append(box);
        // Escape does not skip it
        box.addEventListener('cancel', e => e.preventDefault());
        box.addEventListener('keydown', e => { if (e.key === 'Escape') e.preventDefault(); });
        box.addEventListener('close', () => {
            // some browsers close it on a second Escape anyway, so put it straight back
            if (!box.querySelector('.right')) { box.showModal(); return box.focus(); }
            box.remove();
            waiting = false;
        });
        box.addEventListener('click', e => {
            const button = e.target.closest('.quiz-choice');
            if (!button || box.querySelector('.right')) return;
            const right = button.textContent === answer;
            button.classList.add(right ? 'right' : 'wrong');
            box.querySelector('p[role]').textContent = right ? (box.querySelector('.wrong') ? 'Correct! Back to the game.' : 'Correct first time! +10 points') : 'Not quite. No bonus points now, but use the picture and try again.';
            if (!right) return;
            Stats.quiz(!box.querySelector('.wrong'));
            setTimeout(() => box.close(), 1200);
        });
        box.showModal();
        box.focus(); // so a stray Enter does not pick an answer
    }

    return { bonus };
})();
