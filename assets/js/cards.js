/* Projektkarten: neigen sich zum Zeiger oder Finger, mit Glanz und Folienschimmer.
 * Bewegt wird nur die Karte im Link. Der Link selbst bleibt flach liegen,
 * damit die Klickflaeche nicht wandert und Oneko oben drauf sitzen kann. */
(function () {
    'use strict';

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const STIFFNESS = 170;
    const DAMPING = 17;
    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

    const active = new Set();
    let raf = 0;
    let last = 0;

    function loop(now) {
        const dt = clamp((now - last) / 1000, 0.001, 0.034);
        last = now;
        active.forEach((card) => { if (!card.step(dt)) active.delete(card); });
        raf = active.size ? requestAnimationFrame(loop) : 0;
    }

    function run(card) {
        active.add(card);
        if (!raf) {
            last = performance.now();
            raf = requestAnimationFrame(loop);
        }
    }

    class Card {
        constructor(link) {
            this.link = link;
            this.face = link.querySelector('.card-face');
            this.shadow = link.querySelector('.card-shadow');
            this.sheen = link.querySelector('.card-sheen');
            this.glare = link.querySelector('.card-glare');
            // Federn: x und y von -1 bis 1, on von 0 (ruht) bis 1 (angefasst)
            this.springs = { x: [0, 0, 0], y: [0, 0, 0], on: [0, 0, 0] }; // Wert, Tempo, Ziel
            this.start = null;
            this.dragged = false;

            link.addEventListener('pointerenter', (e) => this.point(e));
            link.addEventListener('pointerdown', (e) => {
                this.start = [e.clientX, e.clientY];
                this.dragged = false;
                this.point(e);
            });
            link.addEventListener('pointermove', (e) => {
                if (this.start && e.pointerType !== 'mouse' &&
                    Math.hypot(e.clientX - this.start[0], e.clientY - this.start[1]) > 12) this.dragged = true;
                this.point(e);
            });
            ['pointerleave', 'pointercancel'].forEach((type) => link.addEventListener(type, () => this.rest()));
            link.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') this.rest(); });

            // Wer die Karte mit dem Finger kippt, will den Link nicht oeffnen
            link.addEventListener('click', (e) => {
                if (this.dragged && e.detail) e.preventDefault();
                this.dragged = false;
            });

            link.addEventListener('focus', () => { if (link.matches(':focus-visible')) this.aim(-0.35, -0.5); });
            link.addEventListener('blur', () => this.rest());
        }

        point(e) {
            const r = this.link.getBoundingClientRect();
            this.aim(clamp((e.clientX - r.left) / r.width, 0, 1) * 2 - 1, clamp((e.clientY - r.top) / r.height, 0, 1) * 2 - 1);
        }

        aim(x, y) {
            if (reduced.matches) return;
            this.springs.x[2] = x;
            this.springs.y[2] = y;
            this.springs.on[2] = 1;
            run(this);
        }

        rest() {
            this.start = null;
            Object.values(this.springs).forEach((s) => { s[2] = 0; });
            run(this);
        }

        step(dt) {
            let moving = false;
            Object.values(this.springs).forEach((s) => {
                s[1] += ((s[2] - s[0]) * STIFFNESS - s[1] * DAMPING) * dt;
                s[0] += s[1] * dt;
                if (Math.abs(s[2] - s[0]) < 0.002 && Math.abs(s[1]) < 0.02) { s[0] = s[2]; s[1] = 0; } else moving = true;
            });
            this.draw();
            return moving;
        }

        draw() {
            const [x, y, on] = [this.springs.x[0], this.springs.y[0], this.springs.on[0]];
            // Sitzt Oneko auf der Karte, haelt ihr Gewicht sie fast ruhig
            const k = 'occupied' in this.link.dataset ? 0.2 : 1;
            const still = !x && !y && !on;
            const tilt = `perspective(900px) translateZ(${(on * 26 * k).toFixed(2)}px) rotateX(${(-y * 10 * k).toFixed(2)}deg) rotateY(${(x * 13 * k).toFixed(2)}deg)`;
            this.face.style.transform = this.shadow.style.transform = still ? '' : tilt;
            const o = clamp(on, 0, 1);
            this.shadow.style.opacity = o.toFixed(3);
            this.sheen.style.opacity = (o * 0.5).toFixed(3);
            this.sheen.style.transform = `translate(${(x * 14).toFixed(2)}%, ${(y * 8).toFixed(2)}%)`;
            this.glare.style.opacity = (o * 0.9).toFixed(3);
            this.glare.style.transform = `translate(${(x * 23).toFixed(2)}%, ${(y * 23).toFixed(2)}%)`;
        }
    }

    document.querySelectorAll('.project-thumb').forEach((link) => new Card(link));

    // Bilder, die noch laden, blenden ein statt aufzuploppen
    document.querySelectorAll('.card-face img').forEach((img) => {
        if (img.complete) return;
        img.classList.add('img-loading');
        ['load', 'error'].forEach((type) => img.addEventListener(type, () => img.classList.remove('img-loading'), { once: true }));
    });
})();
