/* Oneko wohnt auf yezun.de.
 * Eigene Zustandsmaschine auf Basis des Sprite-Sheets aus oneko.js
 * (https://github.com/adryd325/oneko.js, MIT, siehe /assets/oneko/LICENSE).
 *
 * Elemente, auf denen sie sitzen kann, sind im HTML markiert:
 *   data-letters  Ueberschrift, jeder Buchstabe wird zur Kante
 *   data-line     Akzentlinie (SVG)
 *   data-soc      Social Link
 *   data-th       Projektkarte
 *   #stage        Boden, optional mit #house (Kartenhaus) und #truck
 */
(function () {
    'use strict';
    if (!document.getElementById('stage')) return;
    /* ---------- Grundlagen ---------- */
    const $ = (s) => document.querySelector(s),
        $$ = (s) => [...document.querySelectorAll(s)];
    const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.documentElement;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
        rnd = (a, b) => a + Math.random() * (b - a),
        pick = (a) => a[(Math.random() * a.length) | 0];
    const load = (k, d) => {
        try {
            const v = JSON.parse(localStorage.getItem(k));
            return v == null ? d : v;
        } catch (e) {
            return d;
        }
    };
    const save = (k, v) => {
        try {
            localStorage.setItem(k, JSON.stringify(v));
        } catch (e) {}
    };
    const buzz = (p) => {
        try {
            navigator.vibrate && navigator.vibrate(p);
        } catch (e) {}
    };
    const catEl = $('#cat'),
        hit = $('#hit'),
        fx = $('#fx'),
        statusEl = $('#status'),
        aim = $('#aim'),
        rod = $('#rod'),
        rodS = rod.querySelector('.s'),
        rodK = rod.querySelector('.k');
    const headerEl = $('header');
    const HEAD = () => headerEl.offsetHeight,
        G = 2300,
        W = () => root.clientWidth;
    let sy = scrollY;
    /* Kartenhaus und Truck gibt es nur auf der Startseite */
    const PLAY = !!($('#house') && $('#truck'));
    const houseEl = $('#house') || document.createElement('button'),
        truck = $('#truck') || document.createElement('button');

    /* ---------- Pixelgrafiken (Leckerli, Herz, Feder) ---------- */
    const ART = {
        nigiri: [
            '..kkkkkkkkkk..',
            '.kaabaaabaaak.',
            'kaabaaabaaabak',
            'kabaaabaaabaak',
            'kwwwwwwwwwwwwk',
            'kwwwwwwwwwwwwk',
            '.kkkkkkkkkkkk.',
        ],
        pelmeni: ['....kkkkkk....', '..kkddddddkk..', '.kdddwddwdddk.', 'kddwddddddwddk', 'kdkdkdkdkdkddk', '.kkkkkkkkkkkk.'],
        ramen: [
            '......kk..kk..',
            '.....kk..kk...',
            '.kkkkkkkkkkkk.',
            'kyywayyygyywyk',
            'krrrrrrrrrrrrk',
            '.krrrrrrrrrrk.',
            '..kkrrrrrrkk..',
            '....kkkkkk....',
        ],
        heart: ['.hh.hh.', 'hhhhhhh', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...'],
        feather: [
            'kk..........',
            '.kk.........',
            '..kkkkk.....',
            '..kgffwkk...',
            '..kfgffwwk..',
            '..kffgffwwk.',
            '...kwfgffwk.',
            '...kwwfgffk.',
            '....kwwfgfk.',
            '.....kkwwfk.',
            '.......kkkk.',
        ],
    };
    const COL = {
        k: '#18181b',
        a: '#ef8e6b',
        b: '#f9c4a8',
        w: '#ffffff',
        d: '#f3e3c3',
        y: '#f0c75e',
        g: '#4b566b',
        r: '#b4474f',
        h: '#8e9aaf',
        f: '#8e9aaf',
    };
    const TREATS = ['nigiri', 'pelmeni', 'ramen'],
        TNAME = { nigiri: 'Nigiri', pelmeni: 'Pelmeni', ramen: 'Ramen' };
    function art(n, s = 2) {
        const a = ART[n],
            c = document.createElement('canvas');
        c.width = a[0].length;
        c.height = a.length;
        c.className = 'px';
        c.style.width = c.width * s + 'px';
        c.style.height = c.height * s + 'px';
        const g = c.getContext('2d');
        a.forEach((r, y) =>
            [...r].forEach((p, x) => {
                if (COL[p]) {
                    g.fillStyle = COL[p];
                    g.fillRect(x, y, 1, 1);
                }
            }),
        );
        fx.append(c);
        return c;
    }
    const T = (x, y, x2 = '') => `translate3d(${x}px,${y}px,0)${x2}`;
    function fly(el, x, y, dx, dy, ms, s0 = 1, s1 = 1) {
        const a = el.animate(
            [
                { transform: T(x, y, ` scale(${s0})`), opacity: 0.9 },
                { transform: T(x + dx, y + dy, ` scale(${s1})`), opacity: 0 },
            ],
            { duration: ms, easing: 'cubic-bezier(.2,.6,.4,1)' },
        );
        a.onfinish = () => el.remove();
    }
    function bit(cls, x, y, dx, dy, ms, s0, s1, size) {
        if (RM) return;
        const e = document.createElement('div');
        e.className = cls;
        if (size) e.style.width = e.style.height = size + 'px';
        fx.append(e);
        fly(e, x, y, dx, dy, ms, s0, s1);
    }
    const dust = (x, y, n) => {
        while (n--) bit('dust', x + rnd(-14, 14), y - rnd(2, 8), rnd(-26, 26), rnd(-20, -2), rnd(350, 700), 0.6, 2, rnd(4, 8));
    };
    const ink = (x, y, n) => {
        while (n--) bit('ink', x + rnd(-12, 12), y - 2, rnd(-24, 24), rnd(-16, 22), rnd(260, 520));
    };
    const heart = () => {
        const h = art('heart');
        fly(h, cat.x + rnd(-26, 12), cat.y - 66, rnd(-10, 10), -34, 900);
    };

    /* ---------- Kanten: die echten Elemente der Seite ---------- */
    let L = [],
        floorL,
        houseL,
        truckL,
        edgeL;
    function mk(o) {
        return Object.assign({ d: 0, v: 0, load: 0, stiff: 0, on: true }, o);
    }
    function glyphs(h) {
        const t = h.textContent;
        h.setAttribute('aria-label', t);
        h.setAttribute('role', 'heading');
        h.textContent = '';
        for (const c of t) {
            const s = document.createElement('span');
            s.className = 'l';
            s.dataset.c = c;
            s.textContent = c;
            s.ariaHidden = true;
            h.append(s);
        }
    }
    $$('[data-letters]').forEach(glyphs);
    const mctx = document.createElement('canvas').getContext('2d');
    function buildLedges() {
        L = [];
        $$('.l').forEach((el) => L.push(mk({ el, type: 'letter', name: 'auf dem „' + el.dataset.c + '“', stiff: 1, load: 2 })));
        $$('[data-line]').forEach((el) =>
            L.push(mk({ el, path: el.firstElementChild, type: 'line', name: 'auf der Linie', stiff: 1, load: 7 })),
        );
        $$('[data-soc]').forEach((el) =>
            L.push(mk({ el, move: el.firstElementChild, type: 'link', name: 'auf ' + el.dataset.soc, stiff: 1, load: 2 })),
        );
        $$('[data-th]').forEach((el) => L.push(mk({ el, type: 'thumb', name: 'auf „' + el.dataset.th + '“' })));
        const nowhere = { on: false, x1: -9999, x2: -9999, y: -9999 };
        houseL = mk(PLAY ? { el: houseEl, type: 'house', name: 'auf dem Kartenhaus' } : { type: 'house', ...nowhere });
        truckL = mk(PLAY ? { el: truck, type: 'truck', name: 'auf dem Truck' } : { type: 'truck', ...nowhere });
        L.push(
            (floorL = mk({ el: $('#stage'), type: 'floor', name: 'am Boden' })),
            houseL,
            truckL,
            (edgeL = mk({ type: 'edge', name: 'am Bildschirmrand', on: false })),
        );
    }
    function measure() {
        const top = scrollY,
            keep = cat.ledge && cat.ledge.x2 > cat.ledge.x1 ? (cat.x - cat.ledge.x1) / (cat.ledge.x2 - cat.ledge.x1) : 0.5;
        for (const l of L) {
            if (!l.el) continue;
            const r = l.el.getBoundingClientRect(),
                t = r.top + top;
            l.x1 = r.left;
            l.x2 = r.right;
            if (l.type === 'letter') {
                const cs = getComputedStyle(l.el);
                mctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
                const m = mctx.measureText(l.el.dataset.c),
                    fa = m.fontBoundingBoxAscent,
                    fd = m.fontBoundingBoxDescent;
                const base = t - l.d + r.height / 2 + (fa - fd) / 2;
                l.y = Math.round(base - m.actualBoundingBoxAscent);
                l.x1 = r.left - m.actualBoundingBoxLeft;
                l.x2 = r.left + m.actualBoundingBoxRight;
            } else if (l.type === 'line') l.y = Math.round(t + 12);
            else if (l.type === 'link') {
                l.y = Math.round(t + 6);
            } else if (l.type === 'floor') {
                l.y = Math.round(r.bottom + top - 1);
                l.x1 = 0;
                l.x2 = W();
            } else if (l.type === 'house') {
                l.y = Math.round(t + 5);
                l.x1 += 30;
                l.x2 -= 30;
            } else if (l.type === 'truck') l.y = Math.round(r.bottom + top - 56);
            else l.y = Math.round(t);
        }
        edgeL.x1 = 0;
        edgeL.x2 = W();
        if (cat.ledge && cat.ledge !== edgeL && grounded()) {
            const l = cat.ledge;
            cat.x = l.x1 + keep * (l.x2 - l.x1);
            cat.y = l.y + l.d;
        }
    }
    const mid = (l) => (l.x1 + l.x2) / 2;
    const inset = (l) => {
        const w = l.x2 - l.x1;
        return w < 70 ? w / 2 : Math.min(30, w / 2);
    };
    const onL = (l, x) => clamp(x, l.x1 + inset(l), l.x2 - inset(l));
    const visible = (l) => l.on && l.y - 58 > sy + HEAD() && l.y < sy + innerHeight - 2;
    const vis = () => {
        const v = L.filter((l) => l !== edgeL && visible(l));
        if (!v.length || v.every((l) => l.type === 'thumb' && l.y < sy + innerHeight * 0.35)) {
            edgeL.on = true;
            edgeL.y = Math.round(sy + innerHeight - 6);
            v.push(edgeL);
        } else if (cat.ledge !== edgeL) edgeL.on = false;
        return v;
    };
    function under(x, y, pad = 12) {
        let b = null;
        for (const l of L) if (l.on && l.y >= y && x > l.x1 - pad && x < l.x2 + pad && (!b || l.y < b.y)) b = l;
        return b;
    }
    /* Feder je Kante: Buchstaben und Linie geben unter Oneko nach */
    function springs(dt) {
        let a = false;
        for (const l of L) {
            if (!l.stiff) continue;
            const goal = cat.ledge === l && grounded() ? l.load : 0,
                n = Math.max(1, Math.ceil(dt / 0.012)),
                h = Math.min(dt, 0.05) / n;
            if (Math.abs(l.d - goal) < 0.05 && Math.abs(l.v) < 2) {
                if (l.d !== goal) {
                    l.d = goal;
                    l.v = 0;
                    drawL(l);
                }
                continue;
            }
            a = true;
            const k = l.type === 'line' ? 700 : 520,
                c = l.type === 'line' ? 9 : 16;
            for (let i = 0; i < n; i++) {
                l.v += ((goal - l.d) * k - l.v * c) * h;
                l.d += l.v * h;
            }
            drawL(l);
        }
        if (a && grounded() && cat.ledge && cat.ledge.stiff) cat.y = cat.ledge.y + cat.ledge.d;
        return a;
    }
    function drawL(l) {
        if (l.path) {
            const cx = cat.ledge === l ? clamp(cat.x - l.x1, 20, 76) : 48;
            l.path.setAttribute('d', `M0 12Q${cx.toFixed(1)} ${(12 + l.d * 2).toFixed(2)} 96 12`);
        } else (l.move || l.el).style.transform = l.d ? `translateY(${l.d.toFixed(2)}px)` : '';
    }
    const knock = (l, v) => {
        if (l && l.stiff && !RM) l.v += v;
    };

    /* ---------- Sprites ---------- */
    const S = {
        idle: [[3, 3]],
        alert: [[7, 3]],
        wash: [
            [5, 0],
            [6, 0],
            [7, 0],
        ],
        knead: [
            [7, 1],
            [6, 2],
        ],
        scrE: [
            [2, 2],
            [2, 3],
        ],
        scrW: [
            [4, 0],
            [4, 1],
        ],
        tired: [[3, 2]],
        sleep: [
            [2, 0],
            [2, 1],
        ],
        N: [
            [1, 2],
            [1, 3],
        ],
        NE: [
            [0, 2],
            [0, 3],
        ],
        E: [
            [3, 0],
            [3, 1],
        ],
        SE: [
            [5, 1],
            [5, 2],
        ],
        S: [
            [6, 3],
            [7, 2],
        ],
        SW: [
            [5, 3],
            [6, 1],
        ],
        W: [
            [4, 2],
            [4, 3],
        ],
        NW: [
            [1, 0],
            [1, 1],
        ],
        crE: [[3, 1]],
        crW: [[4, 3]],
        back: [[1, 3]],
        hang: [
            [1, 2],
            [1, 2],
            [1, 2],
            [1, 0],
            [1, 2],
            [1, 2],
            [1, 2],
            [0, 2],
        ],
        eat: [
            [3, 2],
            [3, 3],
        ],
    };
    const FOOT = [
        [30, 32, 30, 26, 27, 29, 29, 29],
        [30, 28, 30, 27, 27, 30, 28, 31],
        [32, 30, 27, 29, 26, 28, 31, 27],
        [28, 30, 27, 29, 27, 30, 31, 29],
    ];
    let sp = S.idle[0],
        lastBg = '';
    function spr(n, f = 0) {
        const s = S[n];
        sp = s[Math.floor(f) % s.length];
    }

    /* ---------- Oneko: Zustand und Laune ---------- */
    const mem = load('oneko-mem', { trust: 0.3, eaten: 0 });
    const cat = {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        st: 'sleep',
        t: 0,
        until: 2.6,
        ledge: null,
        energy: 0.8,
        full: 0,
        sulk: 0,
        petT: 0,
        fixed: false,
        hidden: false,
        face: 1,
        ox: 0,
    };
    const FLYING = new Set(['fall', 'held', 'follow', 'gone', 'away', 'hop', 'ride', 'fade']);
    const grounded = () => !FLYING.has(cat.st);
    let plan = [],
        after = null,
        pending = null,
        excite = 0;
    const dark = () => root.classList.contains('dark');
    function mood() {
        if (cat.sulk > 0) return 'beleidigt';
        if (cat.full > 1) return 'satt';
        if (cat.energy < 0.3) return 'müde';
        if (mem.trust > 0.75) return 'verschmust';
        if (excite > 0.6) return 'verspielt';
        return mem.trust < 0.35 ? 'scheu' : 'neugierig';
    }
    let lastS = '';
    function say(s) {
        if (s !== lastS) {
            lastS = s;
            statusEl.textContent = s;
        }
    }
    function st(n, until = 1e9, txt) {
        if (cat.st === 'pet' && n !== 'pet') save('oneko-mem', mem);
        cat.st = n;
        cat.t = 0;
        cat.until = until;
        cat.ox = 0;
        cat.fx = 0;
        if (txt) say(txt);
        kick();
    }
    const at = () => (cat.ledge ? cat.ledge.name : '');
    function sit(d) {
        st('sit', d || rnd(1.1, 2.8), mood() + ', sitzt ' + at());
    }
    function nap(d) {
        st('sleep', d, 'schläft ' + at());
    }
    function wash() {
        st('wash', rnd(1.4, 2.4), mood() + ', putzt sich');
    }

    /* Auftrag: sofort, oder nach der Landung */
    function order(fn) {
        if (cat.st === 'gone' || cat.st === 'held' || cat.st === 'away' || cat.st === 'ride' || cat.st === 'follow') return;
        if (cat.st === 'hop' || cat.st === 'fall' || cat.st === 'fade') {
            pending = fn;
            return;
        }
        fn();
    }

    /* ---------- Wege: Rennen und Springen von Kante zu Kante ---------- */
    function reach(a, b) {
        const dx = Math.max(0, a.x1 - b.x2, b.x1 - a.x2),
            up = a.y - b.y;
        return dx < 300 && (up > 0 ? up < 270 : -up < 460);
    }
    function route(a, b) {
        if (a === b) return [];
        const q = [a],
            from = new Map([[a, null]]);
        const nodes = L.filter((l) => (l.on && (l !== houseL || l === b) && l !== truckL) || l === b);
        const cost = new Map([[a, 0]]),
            done = new Set();
        while (q.length) {
            q.sort((m, n) => cost.get(m) - cost.get(n));
            const c = q.shift();
            if (done.has(c)) continue;
            done.add(c);
            if (c === b) break;
            for (const n of nodes) {
                if (done.has(n) || !reach(c, n)) continue;
                const dx = Math.max(0, c.x1 - n.x2, n.x1 - c.x2),
                    k = cost.get(c) + 70 + Math.hypot(dx, c.y - n.y) * 1.3;
                if (!(cost.get(n) <= k)) {
                    cost.set(n, k);
                    from.set(n, c);
                    q.push(n);
                }
            }
        }
        if (!from.has(b)) return [b];
        const p = [];
        for (let n = b; n && n !== a; n = from.get(n)) p.unshift(n);
        return p;
    }
    function go(l, x, fn, o = {}) {
        if (!l) return sit();
        x = onL(l, x == null ? mid(l) : x);
        after = fn || null;
        if (RM) {
            if (cat.ledge === l && Math.abs(cat.x - x) < 20) return arrive();
            st('fade', 0.24, 'kommt ' + at());
            catEl.classList.add('fade');
            catEl.style.opacity = 0;
            cat.to = [l, x];
            return;
        }
        plan = [];
        let from = cat.ledge,
            px = cat.x;
        for (const n of route(from, l)) {
            const last = n === l;
            let tk = onL(from, clamp(px, n.x1 + inset(n), n.x2 - inset(n)));
            let ld = onL(n, tk);
            if (last && Math.abs(x - tk) < 230) ld = x;
            plan.push({ run: tk }, { hop: n, x: ld });
            from = n;
            px = ld;
        }
        plan.push({ run: x });
        cat.fast = o.fast !== false;
        cat.trip = o.fast === false;
        if (o.txt) say(o.txt);
        step();
    }
    function step() {
        const p = plan[0];
        if (!p) return arrive();
        if ('run' in p) {
            if (Math.abs(p.run - cat.x) < 5) {
                plan.shift();
                return step();
            }
            st('run');
            cat.face = p.run > cat.x ? 1 : -1;
        } else st('crouch', 0.11);
    }
    function arrive() {
        plan = [];
        const f = after;
        after = null;
        if (pending) {
            const q = pending;
            pending = null;
            return q();
        }
        f ? f() : think();
    }
    function hopTo(l, x) {
        const y1 = l.y + l.d,
            y0 = cat.y,
            ap = Math.min(y0, y1) - (Math.abs(y1 - y0) < 12 ? 20 : 30),
            t1 = Math.sqrt((2 * (y0 - ap)) / G),
            t2 = Math.sqrt((2 * (y1 - ap)) / G);
        cat.from = cat.ledge;
        knock(cat.ledge, 70);
        cat.vy = -t1 * G;
        const T1 = Math.max(t1 + t2, Math.abs(x - cat.x) / 620);
        if (T1 > t1 + t2) cat.vy = (y1 - y0) / T1 - (G * T1) / 2;
        cat.vx = (x - cat.x) / T1;
        cat.land = [l, x, T1, cat.x, y0, cat.vy];
        cat.ledge = null;
        cat.st = 'hop';
        cat.t = 0;
    }
    function land(l, v) {
        cat.ledge = l;
        cat.y = l.y + l.d;
        cat.vx = cat.vy = 0;
        knock(l, clamp(v * 0.14, 20, 150));
        if (v > 500) dust(cat.x, l.y, 3);
    }
    const tumble = () => {
        /* Kartenhaus bricht unter Oneko zusammen */
        collapse(cat.x, 1);
        plan = [];
        after = null;
        pending = () => {
            st('startle', 0.8, 'war es nicht. Ehrlich.');
            cat.next = () =>
                go(
                    pick(
                        vis()
                            .filter((l) => l.type !== 'floor' && l !== edgeL)
                            .concat(floorL),
                    ),
                    null,
                    wash,
                );
        };
        cat.ledge = null;
        cat.vx = rnd(40, 120);
        cat.vy = -260;
        cat.pounce = false;
        cat.st = 'fall';
        cat.t = 0;
    };

    /* ---------- Denken: was macht sie als Naechstes? ---------- */
    const nearest = (list, x, y) =>
        list.reduce((b, l) => {
            const d = Math.hypot(onL(l, x) - x, (l.y - y) * 1.2);
            return !b || d < b.d ? { l, d } : b;
        }, null);
    function think() {
        if (cat.st === 'held') return;
        if (!inView()) return enter();
        if (pending) {
            const q = pending;
            pending = null;
            return q();
        }
        if (cat.sulk > 0) return st('sulk', Math.min(cat.sulk, 3), 'beleidigt, schaut weg');
        const tr = treats.filter((t) => t.ledge && t.ledge.on && visible(t.ledge));
        if (tr.length && cat.full <= 1) {
            const t = tr.reduce((a, b) => (Math.hypot(a.x - cat.x, a.y - cat.y) < Math.hypot(b.x - cat.x, b.y - cat.y) ? a : b));
            return fetchTreat(t);
        }
        if (toy.on && !RM && (toy.wand || excite > 0.6)) return hunt();
        if (RM) return Math.random() < 0.4 ? nap(14) : sit(9);
        const v = vis(),
            o = [];
        const add = (w, f) => o.push([w, f]);
        const other = v.filter((l) => l !== cat.ledge && l !== houseL),
            soft = other.filter((l) => l.type === 'letter' || l.type === 'link' || l.type === 'thumb');
        const tiredness = cat.energy < 0.3 || cat.full > 1 ? 12 : dark() ? 2.4 : 0.7;
        add(tiredness, () => {
            const b = Math.random() < 0.5 && soft.length ? pick(soft) : cat.ledge;
            go(b, b === cat.ledge ? cat.x : null, () => st('yawn', 1.1, 'gähnt'), { fast: false });
        });
        add(2, wash);
        if (other.length)
            add(3.2, () => {
                const l = pick(soft.length ? soft : other);
                go(l, rnd(l.x1, l.x2), () => sit(), { fast: false, txt: mood() + ', streift umher' });
            });
        if (cat.ledge.type === 'letter') add(2, () => st('knead', 1.3, 'kratzt am „' + cat.ledge.el.dataset.c + '“'));
        if (cat.ledge.x2 - cat.ledge.x1 > 200) {
            add(2.4, () =>
                go(cat.ledge, rnd(cat.ledge.x1, cat.ledge.x2), () => sit(), { fast: false, txt: mood() + ', spaziert ' + at() }),
            );
            if (cat.ledge.type === 'thumb') add(1.4, () => st('knead', 1.3, 'kratzt an „' + cat.ledge.el.dataset.th + '“'));
        }
        const ln = v.find((l) => l.type === 'line');
        if (ln && ln !== cat.ledge)
            add(1.4, () =>
                go(ln, ln.x1 + 20, () => go(ln, ln.x2 - 20, () => sit(), { fast: false, txt: 'balanciert auf der Linie' }), {
                    fast: false,
                }),
            );
        if (v.includes(floorL)) {
            add(1, () => {
                const r = Math.random() < 0.5;
                go(
                    floorL,
                    r ? 1e5 : -1e5,
                    () => {
                        cat.face = r ? 1 : -1;
                        st('edge', 1.6, 'kratzt am Bildschirmrand');
                    },
                    { fast: false },
                );
            });
            if (house.up && house.age > 9) add(1 + house.age * 0.06, attackHouse);
            if (truckL.on && visible(truckL))
                add(1, () => go(truckL, null, () => sit(4), { txt: 'inspiziert den Truck', fast: false }));
        }
        let s = Math.random() * o.reduce((a, b) => a + b[0], 0);
        for (const [w, f] of o) if ((s -= w) <= 0) return f();
        sit();
    }
    const inView = () => cat.y - 20 > sy + HEAD() && cat.y - 44 < sy + innerHeight;
    function best(x, y) {
        return nearest(
            vis().filter((l) => l !== houseL),
            x,
            y,
        );
    }
    /* ausserhalb des Bildes: kommt ueber den Rand hereingesprungen */
    function enter() {
        const top = cat.y < sy + innerHeight / 2,
            b = best(cat.x, top ? sy + HEAD() + 90 : sy + innerHeight - 90);
        if (!b) return sit();
        if (RM) return go(b.l, cat.x);
        cat.y = top ? sy + HEAD() + 10 : sy + innerHeight + 60;
        cat.ledge = null;
        hopTo(b.l, onL(b.l, cat.x));
        after = null;
        plan = [];
        say('kommt hinterher');
    }

    /* ---------- Leckerli ---------- */
    let treats = [],
        tk = 0;
    function drop(x, y) {
        const kind = TREATS[tk++ % 3];
        const el = art(kind),
            h = ART[kind].length * 2;
        const t = { x: clamp(x, 20, W() - 20), y, vy: -160, vx: 0, el, h, kind, ledge: null, age: 0, bite: 0 };
        if (treats.length > 5) eatUp(treats[0]);
        treats.push(t);
        vis();
        let l = under(t.x, y + 4);
        if (!l || !visible(l)) {
            const b = nearest(vis(), t.x, y);
            if (b) {
                l = b.l;
                const tx = onL(l, t.x);
                if (l.y < y) t.vy = -Math.sqrt(2 * G * 0.6 * (y - l.y + 40));
                t.vx = (tx - t.x) / 0.5;
                t.tx = tx;
            }
        }
        t.goal = l;
        if (RM && l) {
            t.ledge = l;
            t.x = clamp(t.x, l.x1, l.x2);
            t.y = l.y;
            drawT(t);
        }
        if (cat.full > 1) say('satt, schaut nur zu');
        else {
            say('riecht ' + TNAME[kind]);
            order(() => {
                plan = [];
                after = null;
                st('alert', cat.st === 'sleep' ? 0.45 : 0.22);
                cat.next = () => fetchTreat(t);
            });
        }
        kick();
        return t;
    }
    function eatUp(t) {
        const i = treats.indexOf(t);
        if (i >= 0) treats.splice(i, 1);
        t.el.remove();
    }
    function drawT(t) {
        t.el.style.transform = T(Math.round(t.x - 14), Math.round(t.y - t.h));
    }
    function stepTreats(dt) {
        let a = false;
        for (const t of [...treats]) {
            t.age += dt;
            if (t.ledge) {
                if (!t.ledge.on) {
                    t.ledge = null;
                    t.vy = 0;
                    a = true;
                    continue;
                }
                if (t.ledge.stiff && t.y !== t.ledge.y + t.ledge.d) {
                    t.y = t.ledge.y + t.ledge.d;
                    drawT(t);
                }
                if (t.age > 16 && !t.fade && cat.eat !== t) {
                    t.fade = 1;
                    t.el.animate([{ opacity: 1 }, { opacity: 0 }], 400).onfinish = () => eatUp(t);
                }
                continue;
            }
            a = true;
            t.vy += G * 0.6 * Math.min(dt, 0.034);
            const y0 = t.y;
            t.y += t.vy * Math.min(dt, 0.034);
            t.x += t.vx * Math.min(dt, 0.034);
            if (t.tx != null && (t.vx > 0 ? t.x >= t.tx : t.x <= t.tx)) {
                t.x = t.tx;
                t.vx = 0;
            }
            if (t.vy > 0) {
                const l = under(t.x, y0 - 1, 4);
                if (l && t.y >= l.y && (visible(l) || (l.y >= y0 - 1 && l.type !== 'edge' && l === t.goal))) {
                    t.y = l.y;
                    if (t.vy > 260) {
                        t.vy *= -0.28;
                    } else {
                        t.ledge = l;
                        t.vx = 0;
                    }
                    knock(l, 40);
                }
            }
            if (t.y > root.scrollHeight + 50) {
                eatUp(t);
                continue;
            }
            drawT(t);
        }
        return a;
    }
    function fetchTreat(t) {
        if (!treats.includes(t)) return think();
        if (!t.ledge) {
            st('alert', 0.12);
            cat.next = () => fetchTreat(t);
            cat.wait = (cat.wait || 0) + 1;
            if (cat.wait > 24) {
                cat.wait = 0;
                eatUp(t);
            }
            return;
        }
        cat.wait = 0;
        if (t.ledge === houseL) return go(houseL, mid(houseL), () => tumble(), { txt: 'will da hoch' });
        const l = t.ledge,
            sd = cat.x < t.x ? -1 : 1;
        let x = onL(l, t.x + (l.x2 - l.x1 > 110 ? sd * 24 : 0));
        go(
            l,
            x,
            () => {
                if (!treats.includes(t) || t.ledge !== l) return think();
                cat.eat = t;
                st('eat', 1.5, 'isst ' + TNAME[t.kind]);
            },
            { txt: 'holt sich ' + TNAME[t.kind] },
        );
    }

    /* ---------- Spielzeug: Mauszeiger oder Federangel ---------- */
    const toy = { on: false, wand: false, x: 0, y: 0, sx: 0, sy: 0, over: false, a: 0, va: 0 };
    let feather = null;
    function hunt() {
        if (!toy.on) return think();
        const b = best(toy.x, toy.y + 50);
        if (!b) return sit();
        const l = b.l,
            x = onL(l, toy.x);
        const d = Math.hypot(toy.x - x, toy.y - (l.y - 34));
        if (cat.ledge === l && Math.abs(cat.x - x) < 34) {
            if (d < 30 && !toy.wand) {
                excite = 0;
                return sit();
            }
            if (d < 215 && !toy.over) {
                st('stalk', rnd(0.35, 0.6), 'lauert');
                cat.face = toy.x > cat.x ? 1 : -1;
                cat.next = pounce;
                return;
            }
            st('sit', 0.5, toy.wand ? 'beobachtet die Feder' : 'beobachtet dich');
            if (!toy.wand) excite = Math.max(0, excite - 0.25);
            return;
        }
        go(l, x, hunt, { txt: toy.wand ? 'jagt die Feder' : 'jagt den Mauszeiger' });
    }
    function pounce() {
        if (!toy.on) return think();
        const dx = toy.x - cat.x,
            dy = toy.y - (cat.y - 34),
            t = clamp(0.2 + Math.hypot(dx, dy) / 900, 0.24, 0.44);
        knock(cat.ledge, 110);
        cat.ledge = null;
        cat.vx = clamp(dx / t, -720, 720);
        cat.vy = clamp(dy / t - (G * t) / 2, -1050, 120);
        cat.pounce = true;
        cat.energy = Math.max(0, cat.energy - 0.07);
        st('fall', 1e9, 'springt!');
        pending = null;
        after = null;
        plan = [];
    }

    /* ---------- Kartenhaus ---------- */
    const h3 = $('#h3') || document.createElement('span'),
        house = { up: PLAY, age: 0, anim: 0, cards: [], wob: 0 };
    if (PLAY)
        (function () {
            const suits = '\u2660\u2665\u2663\u2666',
                ranks = ['A', 'K', 'D', 'B', '10', '9', '8', '7'],
                SP = 37,
                LV = 47,
                A = 21.5;
            let n = 0;
            const Y =
                '<svg viewBox="0 0 1000 1000"><path d="M666 178 539 388c-12 20 2 47 26 47h267a42 42 0 0 1 0 85H500a31 31 0 0 0-31 31v278a31 31 0 0 0 31 31h333a42 42 0 0 1 0 85H398a31 31 0 0 1-31-31V540c0-6-2-11-5-16L128 144a42 42 0 0 1 72-45l183 294a31 31 0 0 0 52 0L608 95a31 31 0 0 1 26-15h192a42 42 0 0 1 0 84H693z"/></svg>';
            const add = (x, y, z, a, c, back) => {
                const s = suits[(n * 3 + (n >> 2)) % 4],
                    r = ranks[(n * 5) % 8],
                    e = document.createElement('span');
                e.className = 'c' + (a < 0 || c ? ' s' : '');
                const red = s === '\u2665' || s === '\u2666' ? ' r' : '';
                const F = `<i class="${red}"><em>${r}</em><u>${s}\ufe0e</u></i>`;
                e.innerHTML = F + '<i class="b">' + Y + '</i>';
                h3.append(e);
                house.cards.push({ e, H: [x, y, z, a, back ? -90 : 90, c], p: [x, y, z, a, back ? -90 : 90, c], n: n++ });
            };
            for (let lv = 0; lv < 3; lv++) {
                const k = 3 - lv,
                    y = -lv * LV - 22.5;
                for (let i = 0; i < k; i++) {
                    const x = (i - (k - 1) / 2) * SP;
                    add(x - 8.8, y, 0, A, 0, true);
                    add(x + 8.8, y, 0, -A, 0, false);
                }
                if (k > 1) for (let i = 0; i < k - 1; i++) add((i - (k - 2) / 2) * SP, y - 23.6, 0, 0, 90, false);
            }
            drawH();
        })();
    function drawH() {
        for (const c of house.cards) {
            const p = c.p;
            c.e.style.transform = `translate3d(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px,${p[2].toFixed(1)}px) rotateZ(${p[3].toFixed(1)}deg) rotateY(${p[4].toFixed(1)}deg) rotateX(${p[5].toFixed(1)}deg)`;
        }
    }
    function collapse(x, f = 1) {
        if (!house.up) return;
        house.up = false;
        houseL.on = false;
        house.age = 0;
        houseEl.setAttribute('aria-label', 'Kartenhaus wieder aufbauen');
        buzz([10, 30, 14]);
        const c0 = houseL.x1 - 30 + 62,
            left = Math.max(20, c0 - 14),
            dir = x < c0 ? 1 : -1;
        house.rebuild = 16;
        for (const c of house.cards) {
            const h = c.H,
                up = -h[1] / 47;
            const tx = clamp(h[0] * 1.5 + dir * rnd(0, 34) * f + rnd(-46, 46), -left + 4, 150);
            const flip = Math.random() < 0.35;
            c.F = [tx, -1.5 - c.n * 0.35, rnd(-34, 44), rnd(-4, 4), h[4] + rnd(-150, 150), flip ? -90 : 90];
            if (RM) {
                c.p = c.F.slice();
                continue;
            }
            c.t = -up * 0.05 - rnd(0, 0.05);
            c.T = 0.42 + up * 0.13 + rnd(0, 0.16);
            c.s = c.p.slice();
            c.j = rnd(18, 64) * f;
        }
        if (RM) drawH();
        else house.anim = 1;
        dust(c0, floorL.y, 8);
        kick();
    }
    function rebuild() {
        if (!PLAY || house.up || house.anim === 2) return;
        buzz(8);
        houseEl.setAttribute('aria-label', 'Kartenhaus umwerfen lassen');
        if (RM) {
            house.cards.forEach((c) => (c.p = c.H.slice()));
            drawH();
            house.up = houseL.on = true;
            return;
        }
        house.cards.forEach((c) => {
            c.s = c.p.slice();
            c.F = c.H;
            c.t = -c.n * 0.05;
            c.T = 0.4;
            c.j = 26;
        });
        house.anim = 2;
        kick();
    }
    const io = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    function stepHouse(dt) {
        if (!PLAY) return false;
        house.age += dt;
        if (!house.anim) {
            if (!house.up && (house.rebuild -= dt) <= 0 && visible(floorL) && !(cat.ledge === floorL && cat.x < houseL.x2 + 60))
                rebuild();
            return false;
        }
        let live = false;
        for (const c of house.cards) {
            c.t += Math.min(dt, 0.034);
            const u = clamp(c.t / c.T, 0, 1);
            if (u < 1) live = true;
            const s = c.s,
                F = c.F;
            if (house.anim === 1) {
                const g = u * u,
                    e = u;
                const b = u;
                c.p = [
                    s[0] + (F[0] - s[0]) * e,
                    s[1] + (F[1] - s[1]) * g - c.j * 4 * b * (1 - b) * 0.5,
                    s[2] + (F[2] - s[2]) * e,
                    s[3] + (F[3] - s[3]) * e,
                    s[4] + (F[4] - s[4]) * e,
                    s[5] + (F[5] - s[5]) * Math.min(1, u * 1.15),
                ];
            } else {
                const e = io(u);
                c.p = s.map((v, i) => v + (F[i] - v) * e);
                c.p[1] -= c.j * Math.sin(u * Math.PI);
            }
        }
        drawH();
        if (!live) {
            if (house.anim === 2) {
                house.up = houseL.on = true;
                house.age = 0;
            }
            house.anim = 0;
        }
        return live;
    }
    function attackHouse() {
        if (!house.up) return think();
        go(
            floorL,
            houseL.x2 + 30 + 34,
            () => {
                cat.face = -1;
                st('paw', 0.9, 'hat das Kartenhaus entdeckt');
            },
            { fast: false, txt: 'schleicht zum Kartenhaus' },
        );
    }
    houseEl.onclick = () => {
        if (!house.up) return rebuild();
        if (RM || cat.st === 'gone' || cat.st === 'held' || cat.st === 'away' || cat.sulk > 0 || !inView()) return collapse(1e4);
        order(() => {
            st('alert', 0.2);
            cat.next = () => {
                if (!house.up) return think();
                go(houseL, null, tumble, { txt: 'will da hoch' });
            };
        });
    };

    /* ---------- Isekai-Truck ---------- */
    const drive = { on: false, x: 0, t: 0 };
    truck.onclick = () => {
        if (drive.on || RM) return;
        drive.on = true;
        drive.x = 0;
        drive.t = 0;
        drive.ret = false;
        truck.classList.add('go');
        truckL.on = false;
        buzz(20);
        treats.forEach((t) => {
            if (t.ledge === truckL) t.ledge = null;
        });
        if (cat.ledge === truckL && grounded()) {
            plan = [];
            after = pending = null;
            st('ride', 1e9, 'fährt mit');
            cat.ledge = null;
        } else if (grounded() && cat.ledge === floorL && !['sleep', 'eat', 'sulk', 'pet'].includes(cat.st)) {
            plan = [];
            after = null;
            st('startle', 0.4, 'erschrickt vor dem Truck');
            cat.next = () => {
                const v = vis().filter((l) => l.type === 'letter' || l.type === 'link');
                const b = nearest(v, cat.x, floorL.y);
                b ? go(b.l, cat.x, () => sit(3)) : think();
            };
        } else if (grounded() && cat.ledge !== floorL && inView()) {
            plan = [];
            after = null;
            knock(cat.ledge, 60);
            st('startle', 2.2, 'schaut dem Truck nach');
            cat.next = null;
        }
        kick();
    };
    function stepTruck(dt) {
        if (!drive.on) return false;
        dt = Math.min(dt, 0.034);
        drive.t += dt;
        if (!drive.ret) {
            drive.v = Math.min(640, 60 + drive.t * drive.t * 300);
            drive.x -= drive.v * dt;
            const nose = truckL.x1 + drive.x,
                y = floorL.y;
            if (Math.random() < 0.5) dust(truckL.x2 + drive.x, y, 1);
            if (house.up && nose < houseL.x2 + 30 && nose > 0) collapse(1e4, 1.6);
            if (cat.st === 'ride') {
                cat.x = mid(truckL) + drive.x;
                cat.y = truckL.y + (Math.floor(drive.t * 14) % 2);
                if (cat.x < -60) isekai();
            } else if (
                !cat.hidden &&
                (cat.st === 'fall' || (cat.ledge === floorL && grounded())) &&
                cat.st !== 'held' &&
                cat.st !== 'away' &&
                cat.y > y - 50 &&
                cat.y < y + 4 &&
                cat.x > nose - 6 &&
                cat.x < nose + 70
            )
                isekai(true);
            if (truckL.x2 + drive.x < -40) {
                drive.ret = true;
                drive.x = W() - truckL.x1 + 120;
                drive.w = 1.6;
            }
        } else if ((drive.w -= dt) < 0) {
            drive.x += (0 - drive.x) * Math.min(1, dt * 3.2);
            if (drive.x < 1) {
                drive.x = 0;
                drive.on = false;
                truckL.on = true;
                truck.classList.remove('go');
            }
        }
        truck.style.transform = drive.x ? `translate3d(${drive.x.toFixed(1)}px,0,0)` : '';
        return true;
    }
    function isekai(hitIt) {
        if (hitIt) {
            for (let i = 0; i < 14; i++)
                bit('ink', cat.x, cat.y - 30, Math.cos(i * 0.45) * 70, Math.sin(i * 0.45) * 70, 600, 2, 1);
            bit('ring', cat.x - 55, cat.y - 85, 0, 0, 500, 0.2, 1.3);
            buzz(40);
        }
        plan = [];
        after = pending = null;
        cat.ledge = null;
        cat.hidden = true;
        st('away', 2.4, 'ist in einer anderen Welt');
    }
    function reborn() {
        const b =
            nearest(
                vis().filter((l) => l.type === 'letter' || l.type === 'thumb' || l.type === 'line'),
                W() / 2,
                sy + innerHeight * 0.35,
            ) || best(W() / 2, sy + innerHeight / 2);
        cat.hidden = false;
        const l = b.l;
        cat.x = onL(l, W() / 2);
        cat.y = sy + HEAD() + 78;
        cat.vx = 0;
        cat.vy = 0;
        bit('ring', cat.x - 55, cat.y - 60, 0, 0, 900, 0.3, 1.4);
        bit('ring', cat.x - 55, cat.y - 60, 0, 0, 700, 0.1, 0.9);
        cat.pounce = false;
        cat.sulk = 0;
        cat.energy = 1;
        st('fall', 1e9, 'ist wiedergeboren. Als Katze.');
        pending = () => {
            st('alert', 1.6);
            cat.next = wash;
        };
    }

    /* ---------- Anfassen: streicheln und hochheben ---------- */
    const hold = { on: false, x: 0, y: 0, vx: 0, vy: 0, touch: false, t: 0, shake: 0 };
    function lift(e) {
        hold.on = true;
        hold.touch = e.pointerType !== 'mouse';
        hold.x = e.clientX;
        hold.y = e.clientY + scrollY;
        hold.vx = hold.vy = hold.shake = 0;
        plan = [];
        after = pending = null;
        cat.ledge = null;
        toy.on = false;
        cat.hidden = false;
        st('held', 1e9, 'hängt in deiner Hand');
        buzz(14);
        root.style.cursor = 'grabbing';
    }
    function release() {
        if (!hold.on) return;
        hold.on = false;
        aim.style.opacity = 0;
        root.style.cursor = '';
        if (performance.now() - hold.last > 80) hold.vx = hold.vy = 0;
        cat.vx = clamp(hold.vx, -1000, 1000);
        cat.vy = clamp(hold.vy, -1100, 700);
        cat.pounce = false;
        const rough = Math.hypot(cat.vx, cat.vy) > 650 || hold.shake > 9;
        if (rough) {
            cat.sulk = 7;
            mem.trust = Math.max(0, mem.trust - 0.06);
        }
        if (RM) {
            const l = under(cat.x, cat.y - 10) || floorL;
            cat.x = onL(l, cat.x);
            land(l, 0);
            return sit(4);
        }
        st('fall', 1e9, rough ? 'fliegt. Unfreiwillig.' : 'landet');
    }
    function pet(dx) {
        if (!grounded() || cat.st === 'eat') return;
        if (cat.st !== 'pet') {
            if (cat.st === 'sleep' && Math.abs(dx) < 2) return;
            plan = [];
            after = pending = null;
            st('pet', 1e9, 'schnurrt');
            cat.petT = 0;
            cat.hn = 0.25;
            heart();
        }
        cat.t = 0;
        cat.rub = (cat.rub || 0) + Math.abs(dx);
        cat.ox = clamp(dx * 0.5, -2, 2);
        kick();
    }
    const nearCat = (x, y) => !cat.hidden && Math.abs(x - cat.x) < 34 && y < cat.y + 6 && y > cat.y - 66;

    let P = null; // laufende Geste
    const inter = (t) => t && t.closest && t.closest('a,button,header,nav');
    addEventListener('pointerdown', (e) => {
        if (!e.isPrimary || e.button) return;
        const on = e.target === hit,
            skip = !on && inter(e.target);
        P = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            lx: e.clientX,
            ly: e.clientY,
            t: performance.now(),
            on,
            skip,
            touch: e.pointerType !== 'mouse',
            mode: '',
            txt: !!(e.target.closest && e.target.closest('p')),
            menu: menu.getAttribute('aria-expanded') === 'true',
        };
        if (on) {
            if (!P.touch) e.preventDefault();
            try {
                hit.setPointerCapture(e.pointerId);
            } catch (_) {}
            if (cat.st === 'fall' || cat.st === 'hop') {
                P.mode = 'held';
                lift(e);
            } else {
                if (grounded() && cat.st !== 'eat' && cat.st !== 'pet') {
                    plan = [];
                    after = null;
                    st(cat.st === 'sleep' ? 'sleep' : 'sit', 1.6);
                }
                P.timer = setTimeout(
                    () => {
                        if (P && !P.mode) {
                            P.mode = 'held';
                            lift(e);
                        }
                    },
                    P.touch ? 230 : 260,
                );
            }
        } else if (!skip && P.touch && !P.txt && !RM && cat.st !== 'gone')
            P.timer = setTimeout(() => {
                if (P && !P.mode) {
                    P.mode = 'wand';
                    wandOn(P.lx, P.ly);
                }
            }, 240);
    });
    addEventListener(
        'pointermove',
        (e) => {
            const now = performance.now();
            if (P && e.pointerId === P.id) {
                const dx = e.clientX - P.lx,
                    dt = Math.max(1, now - (P.lt || P.t));
                P.lt = now;
                const mv = Math.hypot(e.clientX - P.x, e.clientY - P.y);
                if (P.mode === 'held') {
                    hold.x = e.clientX;
                    hold.y = e.clientY + scrollY;
                    const k = 0.4,
                        vx = (dx / dt) * 1000;
                    if (vx * hold.vx < -90000) hold.shake++;
                    hold.vx += (vx - hold.vx) * k;
                    hold.vy += (((e.clientY - P.ly) / dt) * 1000 - hold.vy) * k;
                    hold.last = now;
                    kick();
                } else if (P.mode === 'wand') {
                    toy.sx = e.clientX;
                    toy.sy = e.clientY;
                    kick();
                } else if (P.on) {
                    if (!P.touch && mv > 6) {
                        clearTimeout(P.timer);
                        P.mode = 'held';
                        lift(e);
                    } else if (P.touch && (P.mode === 'pet' || Math.abs(e.clientX - P.x) > 7)) {
                        clearTimeout(P.timer);
                        P.mode = 'pet';
                        pet(dx);
                    }
                } else if (mv > 9 && !P.mode) {
                    clearTimeout(P.timer);
                    P.mode = 'move';
                }
                P.lx = e.clientX;
                P.ly = e.clientY;
                if (P.mode !== 'move' || P.touch) return;
            }
            if (e.pointerType === 'mouse' && !hold.on) {
                const v = toy.on ? Math.hypot(e.clientX - toy.sx, e.clientY - toy.sy) : 0,
                    dx = e.clientX - toy.sx;
                toy.on = true;
                toy.sx = e.clientX;
                toy.sy = e.clientY;
                toy.x = e.clientX;
                toy.y = e.clientY + scrollY;
                toy.over = !!inter(e.target);
                toy.last = now;
                if (nearCat(toy.x, toy.y) && v < 45) {
                    if (v > 0.5) pet(dx);
                    return;
                }
                if (RM || cat.st === 'gone' || cat.sulk > 0 || cat.full > 1) return;
                if (
                    cat.st === 'sleep'
                        ? v > 70 && Math.hypot(toy.x - cat.x, toy.y - cat.y) < 200 && cat.energy > 0.3
                        : cat.energy > 0.18
                )
                    excite = Math.min(1.4, excite + v * 0.0011);
                if (
                    (excite > 0.6 &&
                        ['sit', 'wash', 'sleep', 'knead', 'yawn'].includes(cat.st) &&
                        cat.t > 0.25 &&
                        !treats.length) ||
                    (excite > 0.6 && cat.trip && !pending && !treats.length && ['run', 'crouch', 'hop'].includes(cat.st))
                ) {
                    cat.trip = false;
                    if (cat.st === 'hop') {
                        pending = hunt;
                        return;
                    }
                    if (cat.st === 'sleep') {
                        st('alert', 0.35, 'wacht auf');
                        cat.next = hunt;
                    } else {
                        plan = [];
                        hunt();
                    }
                }
            }
        },
        { passive: true },
    );
    function end(e, cancel) {
        if (!P || e.pointerId !== P.id) return;
        const p = P;
        P = null;
        clearTimeout(p.timer);
        if (p.mode === 'held') return release();
        if (p.mode === 'wand') return wandOff();
        if (cancel || p.mode) return;
        const mv = Math.hypot(e.clientX - p.x, e.clientY - p.y);
        if (mv > 9) return;
        if (p.on) {
            pet(3);
            if (cat.st === 'pet') {
                cat.pat = true;
                buzz(8);
            }
            return;
        }
        if (p.skip || p.menu || performance.now() - p.t > 500) return;
        const sel = getSelection();
        if (sel && !sel.isCollapsed) return;
        if (e.clientY > HEAD() && cat.st !== 'gone') drop(e.clientX, e.clientY + scrollY);
    }
    addEventListener('pointerup', (e) => end(e));
    addEventListener('pointercancel', (e) => end(e, true));
    /* Nur waehrend Hochheben, Federangel oder Streicheln wird das Scrollen angehalten */
    document.addEventListener(
        'touchmove',
        (e) => {
            if (P && (P.mode === 'held' || P.mode === 'wand' || P.mode === 'pet') && e.cancelable) e.preventDefault();
        },
        { passive: false },
    );
    document.addEventListener('contextmenu', (e) => {
        if (P && P.touch && (P.on || P.mode === 'wand')) e.preventDefault();
    });
    document.addEventListener('dragstart', (e) => {
        if (P && P.on) e.preventDefault();
    });
    document.addEventListener('mouseleave', () => {
        if (!toy.wand) toy.on = false;
    });
    function wandOn(x, y) {
        feather = feather || art('feather', 2);
        feather.style.opacity = 1;
        toy.on = toy.wand = true;
        toy.sx = x;
        toy.sy = y;
        toy.a = 0.35;
        toy.va = 0;
        toy.over = false;
        stepWand(0.001);
        rod.style.opacity = 1;
        buzz(12);
        if (cat.full > 1) cat.full = 0.9;
        cat.energy = Math.max(cat.energy, 0.4);
        excite = 1;
        order(() => {
            plan = [];
            after = null;
            st('alert', 0.3, 'sieht die Feder');
            cat.next = hunt;
        });
    }
    function wandOff() {
        toy.on = toy.wand = false;
        excite = 0;
        rod.style.opacity = 0;
        if (feather) feather.style.opacity = 0;
    }
    /* Rute steht ueber dem Finger, damit er nichts verdeckt; Feder schwingt als Pendel */
    function stepWand(dt) {
        if (!toy.wand) return false;
        dt = Math.min(dt, 0.034);
        const side = toy.sx > W() / 2 ? -1 : 1,
            tx = toy.sx + side * 30,
            ty = toy.sy + sy - 100;
        if (dt <= 0.002) {
            toy.tx = tx;
            toy.vt = 0;
        }
        const v0 = toy.vt;
        toy.vt += ((tx - toy.tx) / Math.max(dt, 0.004) - v0) * 0.35;
        toy.tx = tx;
        const ax = clamp((toy.vt - v0) / Math.max(dt, 0.008), -5000, 5000);
        toy.va += ((-1500 * Math.sin(toy.a) + ax * Math.cos(toy.a)) / 58) * dt;
        toy.va *= Math.pow(0.16, dt);
        toy.a = clamp(toy.a + toy.va * dt, -1.25, 1.25);
        toy.x = tx + Math.sin(-toy.a) * 58;
        toy.y = ty + Math.cos(toy.a) * 58 + 8;
        rodK.style.transform = `translate3d(${toy.sx}px,${toy.sy + sy}px,0) rotate(${side > 0 ? 196.7 : 163.3}deg)`;
        rodS.style.transform = `translate3d(${tx - 1}px,${ty}px,0) rotate(${toy.a}rad)`;
        feather.style.transform = T(Math.round(toy.x - 2), Math.round(toy.y - 10));
        return true;
    }

    /* ---------- Scrollen: Oneko klettert am Bildrand mit ---------- */
    let scT = 0,
        scD = 1;
    addEventListener(
        'scroll',
        () => {
            const n = scrollY;
            if (n === sy) return;
            scD = n > sy ? 1 : -1;
            const old = sy;
            sy = n;
            scT = performance.now();
            toy.y = toy.sy + sy;
            treats.forEach((t) => {
                if (t.ledge === edgeL) t.ledge = null;
            });
            if (cat.hidden || cat.st === 'held' || cat.st === 'fade' || RM) {
                kick();
                return;
            }
            if (cat.st !== 'follow' && (!inView() || cat.ledge === edgeL)) {
                if (cat.st === 'ride') return;
                const s = clamp(cat.y - old, HEAD() + 62, innerHeight - 4);
                plan = [];
                after = pending = null;
                cat.ledge = null;
                edgeL.on = false;
                cat.pounce = false;
                st('follow', 1e9, 'klettert dir nach');
                cat.fixed = true;
                cat.fy = s;
                catEl.classList.add('fix');
            }
            kick();
        },
        { passive: true },
    );
    function endFollow() {
        cat.fixed = false;
        catEl.classList.remove('fix');
        cat.y = cat.fy + sy;
        const b = best(cat.x, cat.y);
        if (!b) return;
        const l = b.l;
        cat.energy = Math.max(0, cat.energy - 0.03);
        after = () => sit(rnd(2, 4));
        plan = [];
        hopTo(l, onL(l, cat.x));
    }

    /* ---------- Zustandsmaschine ---------- */
    let F = 0;
    function update(dt) {
        F += dt;
        cat.t += dt;
        const c = cat,
            t = c.t,
            ph = Math.min(dt, 0.034);
        c.sulk = Math.max(0, c.sulk - dt);
        c.full = Math.max(0, c.full - dt * 0.02);
        excite = Math.max(0, excite - dt * 0.22);
        c.energy = clamp(c.energy + (c.st === 'sleep' ? 0.05 : c.st === 'run' ? -0.012 : 0.002) * dt, 0, 1);
        const over = t >= c.until;
        switch (c.st) {
            case 'sit':
                spr('idle');
                if (over) think();
                break;
            case 'alert':
            case 'startle':
                spr('alert');
                if (c.st === 'startle' && t < 0.25 && !RM) c.ox = (Math.floor(t * 30) % 2) * 2 - 1;
                else c.ox = 0;
                if (over) {
                    const n = c.next;
                    c.next = null;
                    n ? n() : think();
                }
                break;
            case 'wash':
                spr('wash', t * 7);
                if (over) sit();
                break;
            case 'yawn':
                spr(t < 0.25 ? 'idle' : 'tired');
                if (over) nap(c.energy < 0.4 ? 14 : rnd(5, 9));
                break;
            case 'sleep':
                spr('sleep', t * 1.6);
                if (over) {
                    if (dark() && Math.random() < 0.5 && c.energy < 0.95) nap(8);
                    else {
                        st('yawnup', 0.9, 'streckt sich');
                    }
                }
                break;
            case 'yawnup':
                spr(t < 0.5 ? 'tired' : 'idle');
                if (over) wash();
                break;
            case 'knead':
                spr('knead', t * 9);
                if (Math.floor(t * 9) !== c.fx) {
                    c.fx = Math.floor(t * 9);
                    knock(c.ledge, 34);
                    ink(c.x, c.ledge.y, 2);
                }
                if (over) sit();
                break;
            case 'edge':
                spr(c.face > 0 ? 'scrE' : 'scrW', t * 8);
                if (Math.floor(t * 8) !== c.fx) {
                    c.fx = Math.floor(t * 8);
                    ink(c.x + c.face * 30, c.y - 30, 1);
                }
                if (over) sit();
                break;
            case 'paw':
                spr('scrW', t * 8);
                if (house.up) houseEl.style.transform = `rotate(${Math.sin(t * 26) * t * 1.4}deg)`;
                if (over) {
                    houseEl.style.transform = '';
                    collapse(1e4);
                    st('startle', 0.55, 'war es nicht. Ehrlich.');
                    c.next = () => go(floorL, c.x + 130, () => st('sulk', 1.6, 'schaut unschuldig weg'));
                }
                break;
            case 'sulk':
                spr('back');
                if (over) think();
                break;
            case 'eat':
                spr('eat', t * 6);
                {
                    const e = c.eat,
                        n = Math.floor(t / 0.36);
                    if (e && n !== c.fx) {
                        c.fx = n;
                        if (n > 0) {
                            e.el.style.clipPath = `inset(0 ${n * 25}% 0 0)`;
                            bit('ink', e.x, e.y - 6, rnd(-14, 14), -10, 300);
                        }
                    }
                    if (over) {
                        if (e) eatUp(e);
                        c.eat = null;
                        mem.eaten++;
                        mem.trust = Math.min(1, mem.trust + 0.05);
                        save('oneko-mem', mem);
                        c.full += 0.24;
                        c.energy = Math.min(1, c.energy + 0.12);
                        heart();
                        if (c.full > 1) {
                            st('yawn', 1.2, 'satt, braucht eine Pause');
                        } else st('sit', 0.5, 'war lecker');
                    }
                }
                break;
            case 'pet':
                spr(t < 0.35 ? 'tired' : 'idle');
                {
                    c.petT += t < 0.35 ? dt : 0;
                    c.hn -= t < 0.35 ? dt : 0;
                    if (c.hn <= 0) {
                        c.hn = 0.55;
                        heart();
                        buzz(6);
                        mem.trust = Math.min(1, mem.trust + 0.012);
                    }
                    if (c.petT > 9) {
                        save('oneko-mem', mem);
                        c.petT = 0;
                        P && (P.mode = P.mode === 'pet' ? 'move' : P.mode);
                        st('knead', 0.8, 'hat genug gekuschelt');
                    } else if (t > (c.pat ? 0.7 : 1.1)) {
                        c.pat = false;
                        c.petT > 2.2 ? nap(8) : sit(1.6);
                    }
                }
                break;
            case 'crouch': {
                const p = plan[0];
                if (!p || !p.hop) return arrive();
                const d = p.x - c.x;
                spr(Math.abs(d) < 14 ? 'idle' : d > 0 ? 'crE' : 'crW');
                if (over) {
                    plan.shift();
                    if (!p.hop.on) return think();
                    hopTo(p.hop, p.x);
                }
                break;
            }
            case 'run': {
                const p = plan[0];
                if (!p) return arrive();
                const v = c.fast ? 300 : 150,
                    d = p.run - c.x;
                spr(c.face > 0 ? 'E' : 'W', t * (c.fast ? 11 : 7));
                if (Math.abs(d) <= v * ph) {
                    c.x = p.run;
                    plan.shift();
                    step();
                } else c.x += Math.sign(d) * v * ph;
                break;
            }
            case 'hop': {
                const [l, x, T1, x0, y0, vy0] = c.land,
                    u = Math.min(t, T1);
                c.x = x0 + c.vx * u;
                c.y = y0 + vy0 * u + (G * u * u) / 2;
                c.vy = vy0 + G * u;
                air();
                if (t >= T1) {
                    const v = c.vy;
                    if (!l.on) {
                        c.vy = v;
                        c.pounce = false;
                        c.st = 'fall';
                        break;
                    }
                    c.x = x;
                    land(l, v);
                    c.st = 'sit';
                    c.t = 0;
                    if (l === houseL) {
                        tumble();
                        break;
                    }
                    if (pending) {
                        const q = pending;
                        pending = null;
                        plan = [];
                        q();
                    } else step();
                }
                break;
            }
            case 'fall': {
                c.vy += G * ph;
                const y0 = c.y;
                c.y += c.vy * ph;
                c.x += c.vx * ph;
                if (c.x < 24 || c.x > W() - 24) {
                    c.x = clamp(c.x, 24, W() - 24);
                    c.vx *= -0.35;
                }
                if (c.pounce && toy.on && Math.hypot(toy.x - c.x, toy.y - (c.y - 34)) < 40) {
                    c.pounce = false;
                    c.vx *= 0.2;
                    c.vy = Math.max(c.vy, 0);
                    excite = 0;
                    buzz(14);
                    ink(toy.x, toy.y, 6);
                    say('erwischt!');
                    if (toy.wand) toy.va += c.face * 9;
                    pending = () => {
                        st('alert', 0.5);
                        c.next = toy.wand ? hunt : () => sit(2);
                    };
                }
                air();
                if (c.vy > 0) {
                    const l = L.reduce(
                        (b, l) =>
                            l.on && l.y >= y0 - 1 && l.y <= c.y && c.x > l.x1 - 16 && c.x < l.x2 + 16 && (!b || l.y < b.y)
                                ? l
                                : b,
                        null,
                    );
                    if (l) {
                        if (l === houseL) {
                            tumble();
                            break;
                        }
                        const v = c.vy;
                        c.x = clamp(c.x, l.x1, l.x2);
                        land(l, v);
                        c.pounce = false;
                        c.st = 'sit';
                        if (pending) {
                            const q = pending;
                            pending = null;
                            q();
                        } else if (c.sulk > 0) st('sulk', 3, 'beleidigt, schaut weg');
                        else sit(toy.wand ? 0.25 : 1);
                    }
                }
                if (c.y > sy + innerHeight + 90 && !c.hidden) {
                    c.pounce = false;
                    c.st = 'sit';
                    c.ledge = c.ledge || floorL;
                    enter();
                }
                break;
            }
            case 'held': {
                const gx = hold.x,
                    gy = hold.y + (hold.touch ? -22 : 52);
                c.x += (gx - c.x) * Math.min(1, dt * 22);
                c.y += (gy - c.y) * Math.min(1, dt * 22);
                c.x = clamp(c.x, 24, W() - 24);
                if (performance.now() - (hold.last || 0) > 70) {
                    hold.vx *= 0.8;
                    hold.vy *= 0.8;
                }
                const v = hold.vx;
                spr(v > 260 ? 'NE' : v < -260 ? 'NW' : 'hang', v > 260 || v < -260 ? 0 : t * 3);
                const l = under(c.x, c.y - 6);
                if (l) {
                    aim.style.opacity = 0.8;
                    aim.style.transform = T(Math.round(clamp(c.x, l.x1, l.x2) - 32), l.y - 1);
                } else aim.style.opacity = 0;
                break;
            }
            case 'follow':
                spr(scD > 0 ? 'S' : 'N', t * 10);
                {
                    const goal = scD > 0 ? HEAD() + 72 : innerHeight - 14;
                    c.fy += (goal - c.fy) * Math.min(1, dt * 3);
                }
                if (performance.now() - scT > 150) endFollow();
                break;
            case 'stalk':
                spr(c.face > 0 ? 'crE' : 'crW');
                c.ox = (Math.floor(t * 14) % 2) * 2;
                if (over) {
                    const n = c.next;
                    c.next = null;
                    c.ox = 0;
                    n ? n() : think();
                }
                break;
            case 'ride':
                spr('alert');
                break;
            case 'away':
                if (over) reborn();
                break;
            case 'fade':
                if (over) {
                    const [l, x] = c.to;
                    c.x = x;
                    land(l, 0);
                    catEl.style.opacity = 1;
                    c.st = 'sit';
                    arrive();
                }
                break;
        }
    }
    function air() {
        const up = cat.vy < -60,
            dn = cat.vy > 60,
            h = Math.abs(cat.vx) > 70 ? (cat.vx > 0 ? 'E' : 'W') : '';
        spr(up ? 'N' + h : dn ? 'S' + h : h || 'N');
    }

    /* ---------- Zeichnen und Takt ---------- */
    let lastT = '',
        lastH = '',
        seat = null;
    function draw() {
        const c = cat,
            [a, b] = sp,
            foot = grounded() ? FOOT[b][a] : 30;
        const x = Math.round(c.x - 32 + c.ox),
            y = Math.round((c.fixed ? c.fy : c.y) - foot * 2 + (grounded() ? 2 : 0));
        const tr = T(x, y);
        if (tr !== lastT) catEl.style.transform = lastT = tr;
        const bg = `${-a * 64}px ${-b * 64}px`;
        if (bg !== lastBg) catEl.style.backgroundPosition = lastBg = bg;
        if (!RM || c.st === 'gone') catEl.style.opacity = c.hidden ? 0 : 1;
        const o = grounded() && c.ledge && c.ledge.type === 'thumb' ? c.ledge.el : null;
        if (o !== seat) {
            if (seat) delete seat.dataset.occupied;
            if (o) o.dataset.occupied = '';
            seat = o;
        }
        const hy = c.fixed || c.hidden ? -200 : Math.round(c.y - 70),
            ht = T(Math.round(c.x - 40), hy);
        if (ht !== lastH) hit.style.transform = lastH = ht;
    }
    const SMOOTH = new Set(['run', 'hop', 'fall', 'held', 'follow', 'ride', 'startle', 'stalk', 'crouch', 'pet', 'paw']);
    let raf = 0,
        to = 0,
        prev = 0,
        busy = false,
        ready = false;
    function loop(now) {
        raf = -1;
        /* sperrt kick() waehrend des Takts */ const dt = clamp((now - prev) / 1000, 0.001, 1);
        prev = now;
        try {
            update(dt);
            const m = [springs(dt), stepTreats(dt), stepHouse(dt), stepTruck(dt), stepWand(dt)];
            busy = m.some(Boolean);
            draw();
        } catch (e) {
            setTimeout(() => {
                throw e;
            });
        }
        raf = 0;
        if (document.hidden) return;
        if (busy || SMOOTH.has(cat.st) || (P && P.mode === 'held')) raf = requestAnimationFrame(loop);
        else if (cat.st === 'gone' && house.up === PLAY) return;
        else {
            /* Ruhe: kein rAF, nur so oft aufwachen, wie das Sprite wechselt */ const f =
                { sleep: 620, sit: 400, sulk: 500, gone: 500 }[cat.st] || 110;
            to = setTimeout(
                () => {
                    to = 0;
                    if (!raf) raf = requestAnimationFrame(loop);
                },
                Math.max(30, Math.min(f, (cat.until - cat.t) * 1000 + 5)),
            );
        }
    }
    function kick() {
        if (!ready || raf || document.hidden) return;
        if (to) {
            clearTimeout(to);
            to = 0;
        }
        raf = requestAnimationFrame(loop);
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            if (P) {
                const p = P;
                P = null;
                clearTimeout(p.timer);
                p.mode === 'held' ? release() : p.mode === 'wand' && wandOff();
            }
        } else {
            prev = performance.now();
            kick();
        }
    });

    /* ---------- Theme, Rufen, Aus-Schalter, Tastatur ---------- */
    const menu = $('#menu-toggle');
    /* laeuft nach dem Umschalten im Layout */
    $('#theme-toggle').addEventListener('click', () => {
        const d = dark();
        order(() => {
            plan = [];
            after = null;
            st('startle', 0.6, d ? 'Licht aus?' : 'wird geblendet');
            cat.next = d
                ? () => {
                      const v = vis().filter((l) => l.type === 'letter' || l.type === 'link' || l.type === 'thumb'),
                          b = nearest(v, cat.x, cat.y);
                      b && !RM
                          ? go(
                                b.l,
                                cat.x,
                                () => {
                                    st('yawn', 1, 'gähnt');
                                },
                                { fast: false },
                            )
                          : st('yawn', 1, 'gähnt');
                  }
                : () => {
                      cat.energy = Math.max(cat.energy, 0.7);
                      wash();
                  };
        });
    });
    const toggle = $('#oneko-toggle');
    const label = () => {
        toggle.textContent = cat.st === 'gone' ? 'Oneko holen' : 'Oneko ausblenden';
    };
    function leave() {
        if (hold.on) {
            hold.on = false;
            aim.style.opacity = 0;
            root.style.cursor = '';
        }
        wandOff();
        plan = [];
        after = pending = null;
        cat.ledge = null;
        cat.eat = null;
        cat.fixed = false;
        catEl.classList.remove('fix');
        cat.next = null;
        [...treats].forEach(eatUp);
        cat.hidden = true;
        st('gone', 1e9, 'Oneko holen');
        label();
        draw();
    }
    function comeBack() {
        cat.hidden = false;
        cat.sulk = 0;
        cat.x = W() / 2;
        cat.y = -100;
        cat.st = 'sit';
        label();
        catEl.style.opacity = 1;
        enter();
    }
    toggle.onclick = () => {
        const off = cat.st !== 'gone';
        save('oneko-off', off);
        off ? leave() : comeBack();
    };
    $('#call').onclick = () => {
        if (cat.st === 'gone') {
            save('oneko-off', false);
            return comeBack();
        }
        if (cat.full > 1) cat.full = 0.9;
        cat.sulk = 0;
        const v = vis().filter((l) => l !== houseL && l !== cat.ledge && l !== truckL),
            l = pick(v) || cat.ledge;
        if (l) drop(onL(l, rnd(l.x1, l.x2)), Math.max(sy + HEAD() + 10, l.y - 120));
    };
    /* Tastatur: der Fokus ist der Mauszeiger. Oneko setzt sich auf den fokussierten Link. */
    document.addEventListener('focusin', (e) => {
        let k = false;
        try {
            k = e.target.matches(':focus-visible');
        } catch (_) {}
        const l = k && L.find((l) => l.el === e.target && (l.type === 'link' || l.type === 'thumb'));
        if (l)
            setTimeout(() => {
                vis();
                if (visible(l)) order(() => go(l, null, () => sit(5), { txt: 'kommt zum Fokus' }));
            }, 60);
    });
    /* Wer mit der Maus auf ihren Link zeigt, weckt sie */
    $$('[data-soc],[data-th]').forEach((a) =>
        a.addEventListener('pointerenter', (e) => {
            if (e.pointerType === 'mouse' && cat.ledge && cat.ledge.el === a && ['sleep', 'sit', 'wash'].includes(cat.st)) {
                st('alert', 0.9, 'macht dir den Link warm');
                cat.next = () => sit(3);
            }
        }),
    );

    /* ---------- Start ---------- */
    function init() {
        buildLedges();
        measure();
        const ls = L.filter((l) => l.type === 'letter'),
            n = ls[Math.min(4, ls.length - 1)];
        cat.ledge = n;
        cat.x = onL(n, mid(n) + 6);
        n.d = n.load;
        drawL(n);
        cat.y = n.y + n.d;
        ready = true;
        prev = performance.now();
        if (load('oneko-off', false)) leave();
        else {
            label();
            let trip = false;
            try {
                trip = sessionStorage.getItem('oneko-trip') === '1';
            } catch (e) {}
            /* Von einer anderen Unterseite gekommen: sie springt hinterher */
            if (trip && sy < 40) {
                cat.y = -100;
                cat.st = 'sit';
                enter();
            } else if (!inView()) st('sleep', 1);
            else say('schläft ' + n.name);
        }
        draw();
        kick();
        let w = W(),
            h = 0;
        new ResizeObserver(() => {
            const nw = W(),
                nh = document.body.offsetHeight;
            if (nw !== w || nh !== h) {
                w = nw;
                h = nh;
                measure();
                treats.forEach((t) => {
                    if (t.ledge) {
                        t.x = clamp(t.x, t.ledge.x1, t.ledge.x2);
                        t.y = t.ledge.y;
                        drawT(t);
                    }
                });
                kick();
            }
        }).observe(document.body);
        /* Einblend-Animation und Icon-Schrift verschieben die Kanten noch kurz */
        const again = () => {
            measure();
            draw();
            kick();
        };
        document.addEventListener('animationend', (e) => {
            if (e.target.classList.contains('fade-in')) again();
        });
        addEventListener('load', again);
        if (document.fonts) document.fonts.addEventListener('loadingdone', again);
    }
    addEventListener('pagehide', () => {
        try {
            sessionStorage.setItem('oneko-trip', '1');
        } catch (e) {}
    });
    ((document.fonts && document.fonts.ready) || Promise.resolve()).then(init);
    if (location.hash === '#debug')
        window.__n = {
            cat,
            L: () => L,
            house,
            drive,
            toy,
            treats: () => treats,
            go,
            think,
            attackHouse,
            sit,
            nap,
            vis,
            raf: () => raf,
            st,
            ledge: () => ({ floorL, houseL, truckL, edgeL }),
        };
})();
