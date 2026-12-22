// Exam-style hint bubbles, worded like OCR J277 mark scheme answers.
const Hints = (() => {
    const style = document.createElement('style');
    style.textContent = `
        .has-hint { position: relative; }
        #hint { position: absolute; top: calc(100% + 8px); left: 50%; transform: translateX(-50%); width: min(440px, 90vw); box-sizing: border-box; z-index: 5;
            background: #FFFDD0; color: black; border: 2px solid black; border-radius: 12px; padding: 10px 14px; font-size: 17px; line-height: 1.45; text-align: center;
            pointer-events: none; box-shadow: 0 4px 12px rgba(0,0,0,0.25); opacity: 0; visibility: hidden; transition: opacity 0.8s, visibility 0.8s; }
        #hint.on { opacity: 1; visibility: visible; transition: opacity 0.15s; }
        #hint::before { content: ''; position: absolute; top: -9px; left: calc(50% - 8px); width: 14px; height: 14px; background: #FFFDD0; border-left: 2px solid black; border-top: 2px solid black; transform: rotate(45deg); }`;
    document.head.append(style);

    const bubble = document.createElement('div');
    bubble.id = 'hint';
    bubble.setAttribute('role', 'status');
    let timer;

    function show(under, html) {
        clearTimeout(timer);
        bubble.innerHTML = html;
        under.classList.add('has-hint');
        under.append(bubble);
        bubble.classList.add('on');
    }

    // fade the bubble out after this many milliseconds
    function hide(delay = 0) {
        clearTimeout(timer);
        timer = setTimeout(() => bubble.classList.remove('on'), delay);
    }

    // Shows `up` or `down` as the slider moves; it fades a second after letting go
    function slider(input, up, down = up) {
        let before = +input.value;
        // the page may have set the slider itself, so look again before each move
        ['pointerdown', 'keydown'].forEach(type => input.addEventListener(type, () => before = +input.value));
        input.addEventListener('input', () => {
            const value = +input.value;
            if (value === before) return;
            show(input.parentElement, value > before ? up : down);
            before = value;
        });
        ['pointerup', 'pointercancel', 'keyup', 'change'].forEach(type => input.addEventListener(type, () => hide(1000)));
    }

    return { show, hide, slider };
})();
