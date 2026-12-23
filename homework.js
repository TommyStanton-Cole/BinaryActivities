// Homework code for the Share results box. It unlocks once the pupil has scored enough, and
// ends in a check number so that a teacher's spreadsheet can spot a code that has been edited.
const Homework = (() => {
    const GAMES = { b2d: ['BD', 150], d2b: ['DB', 150], add: ['AD', 150], hex: ['HX', 150], turtle: ['TU', 100] };
    const K = [71, 24, 30, 98, 71, 30, 101, 26, 88, 14, 104, 105, 120, 25, 30, 66];
    const two = n => String(n).padStart(2, '0');

    function check(body) {
        let total = 0;
        for (let i = 1; i <= body.length; i++) {
            const c = body.charCodeAt(i - 1), k = K[(i - 1) % K.length] ^ 42;
            total += ((c * c * k + i * 31) % 9973) * (i + 1);
        }
        return String(total % 999983).padStart(6, '0');
    }

    // returns { code } once unlocked, otherwise { code: null, need: points still to go }
    function make(score, seconds, right, wrong) {
        const game = GAMES[document.querySelector('script[data-page]')?.dataset.page];
        if (!game) return null;
        const [tag, target] = game;
        if (score < target) return { code: null, need: target - score };
        const d = new Date();
        const stamp = [d.getFullYear() % 100, d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join('');
        const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        const unique = Array.from(crypto.getRandomValues(new Uint8Array(4)), n => letters[n % letters.length]).join('');
        // every number is padded so a code is always 50 characters, which a form can insist on
        const pad = (n, width) => String(Math.min(Math.max(Math.round(n) || 0, 0), 10 ** width - 1)).padStart(width, '0');
        const body = ['SC1', tag, pad(score, 4), pad(seconds, 5), pad(right, 3), pad(wrong, 3), stamp, unique].join('-');
        return { code: `${body}-${check(body)}` };
    }

    return { make };
})();
