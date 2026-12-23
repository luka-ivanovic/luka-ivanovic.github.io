const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const root = document.documentElement;
const store = {
    get(k){ try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v){ try { localStorage.setItem(k, v); } catch {} },
};

(function theme(){
    const btn = document.getElementById("theme-toggle");
    const meta = document.querySelector('meta[name="theme-color"]');
    function show(){
        const dark = root.dataset.theme !== "light";
        btn.textContent = dark ? "light" : "dark";
        btn.setAttribute("aria-label", dark ? "light mode" : "dark mode");
        meta.content = getComputedStyle(root).getPropertyValue("--bg").trim();
    }
    btn.addEventListener("click", () => {
        const toLight = root.dataset.theme !== "light";
        root.dataset.theme = toLight ? "light" : "dark";
        store.set("theme", toLight ? "light" : "dark");
        show();
    });
    show();
})();

// WCAG 2.2.2: endless motion needs an on-page way to stop it
let paused = store.get("motion") ? store.get("motion") === "off" : reducedMotion;
(function motion(){
    const btn = document.getElementById("motion-toggle");
    function show(){
        root.classList.toggle("still", paused);
        btn.textContent = paused ? "play" : "pause";
        btn.setAttribute("aria-label", paused ? "play animation" : "pause animation");
    }
    btn.addEventListener("click", () => {
        paused = !paused;
        store.set("motion", paused ? "off" : "on");
        show();
    });
    show();
    document.querySelector(".controls").hidden = false;
})();

const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const SAND = ".,'";

(function stars(){
    const sky = document.querySelector(".sky");
    const glyphs = ["·", "·", "·", ".", "+"];
    for (let i = 0; i < 46; i++){
        const s = document.createElement("span");
        s.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
        s.style.left = (Math.random() * 100).toFixed(2) + "%";
        s.style.top = (Math.random() * 95).toFixed(2) + "%";
        s.style.setProperty("--d", (4 + Math.random() * 8).toFixed(1) + "s");
        s.style.setProperty("--delay", (-Math.random() * 10).toFixed(1) + "s");
        sky.appendChild(s);
    }
})();

function cellSize(el){
    const cs = getComputedStyle(el), em = parseFloat(cs.fontSize) || 13;
    let cw = 0;
    // privacy tools can block or blank canvas; a zero width here would loop forever
    try {
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
        cw = ctx.measureText("MMMMMMMMMM").width / 10;
    } catch {}
    if (!(cw > 0.3 * em && cw < 1.2 * em)) cw = 0.6 * em;
    return {cw, lh: parseFloat(cs.lineHeight) || 1.1 * em};
}

// Meeus, Astronomical Algorithms, ch. 48: elongation in degrees (0 new, 90 first quarter, 180 full)
function moonPhase(date){
    const sin = a => Math.sin(a * Math.PI / 180);
    const d = (+date || Date.UTC(2026, 11, 29, 12)) / 864e5 - 10957.5;
    const D = 297.85 + 12.19074912 * d, M = 357.529 + 0.98560028 * d, N = 134.963 + 13.06499295 * d;
    const angle = (D + 6.289 * sin(N) - 2.1 * sin(M) + 1.274 * sin(2 * D - N)
        + 0.658 * sin(2 * D) + 0.214 * sin(2 * N) + 0.11 * sin(D)) % 360;
    return {angle, lit: (1 - Math.cos(angle * Math.PI / 180)) / 2};
}

function drawMoon(el, date = new Date()){
    const ramp = ".-=";
    const {cw, lh} = cellSize(el);
    const rows = 9, cols = Math.round(rows * lh / cw);
    const {angle, lit} = moonPhase(date);
    const s = Math.sin(angle * Math.PI / 180), k = Math.cos(angle * Math.PI / 180), w = Math.abs(s);
    const beam = [s, -0.78 * w * lit, 1.32 - k], len = Math.hypot(...beam);
    const light = beam.map(v => v / len);
    const maria = [[-0.3, -0.35, 0.3], [0.2, -0.15, 0.25], [-0.5, 0.15, 0.3], [-0.05, 0.45, 0.2]];
    let html = "";
    for (let r = 0; r < rows; r++){
        const y = (r + 0.5) / rows * 2 - 1;
        // measured in whole cells, so a thin crescent keeps a clean edge
        const half = 1 - 2 * Math.ceil((1 - Math.sqrt(1 - y * y)) * cols / 2 - 0.5) / cols;
        for (let c = 0; c < cols; c++){
            const x = (c + 0.5) / cols * 2 - 1, d2 = x * x + y * y;
            if (d2 > 1){ html += " "; continue; }
            const z = Math.sqrt(1 - d2);
            let dark = 0;
            for (const [mx, my, mr] of maria) dark = Math.max(dark, 1 - Math.hypot(x - mx, y - my) / mr);
            const surface = 1 - 0.6 * Math.max(0, dark);
            const depth = (k + 0.2 * w * lit * y - Math.sign(s) * x / half) / (0.84 * w ** 3);
            const step = depth <= 0 ? 0 : Math.min(3, Math.ceil(depth * 3));
            if (step === 0){
                const lum = Math.max(0, x * light[0] + y * light[1] + z * light[2]) + 0.15 * (1 - w) ** 2;
                html += ramp[Math.min(ramp.length - 1, Math.floor((lum * surface) ** 1.5 * ramp.length))];
            } else {
                html += `<span class="s${step}">${ramp[Math.min(ramp.length - 1, Math.floor(surface ** 1.5 * ramp.length))]}</span>`;
            }
        }
        html += "\n";
    }
    el.innerHTML = html;
    return lit;
}

function drawBeach(el){
    const {cw, lh} = cellSize(el);
    const cols = Math.floor(el.clientWidth / cw), rows = Math.floor(el.clientHeight / lh);
    let out = "";
    for (let y = 0; y < rows; y++){
        const density = 0.36 * (1 - y / rows);
        for (let x = 0; x < cols; x++){
            const r = hash(x, y + 1000);
            out += r < density ? SAND[Math.floor(r / density * 3)] : " ";
        }
        out += "\n";
    }
    el.textContent = out;
}

// Wave-equation height field drawn as characters. Each screen row is water at
// depth z = P / (y + y0), so ripples and swell shrink and slow toward the horizon.
function Water(area, base, glintLayers, opts){
    const st = {};
    const TILT = 0.45;                                // how flat a near ripple looks
    let t = Math.random() * 100;
    let last = null;
    this.visible = true;

    function size(){
        const {cw, lh} = cellSize(base);
        Object.assign(st, {cw, lh, w: base.clientWidth, h: base.clientHeight});
        st.cols = Math.max(4, Math.floor(base.clientWidth / cw));
        st.rows = Math.max(3, Math.floor(base.clientHeight / lh));
        st.sx = Math.ceil(st.cols / 2) + 2;
        st.sy = st.rows;
        st.cur = new Float32Array(st.sx * st.sy);
        st.prev = new Float32Array(st.sx * st.sy);

        const y0 = Math.max(2, st.rows * 0.14);
        const P = st.rows - 1 + y0;
        st.P = P;
        st.Hc = P * lh / (TILT * 2 * cw);
        const c = Math.sqrt(0.95 / (st.Hc * st.Hc + P * P));
        st.z = new Float32Array(st.rows);
        st.ax = new Float32Array(st.rows);
        st.ay = new Float32Array(st.rows);
        st.phase = new Float32Array(st.rows);
        for (let y = 0; y < st.rows; y++){
            const z = P / (y + y0);
            st.z[y] = z;
            st.ax[y] = (c * st.Hc / z) ** 2;
            st.ay[y] = (c * P / (z * z)) ** 2;
            st.phase[y] = Math.random() * 6.283;
        }
        st.wl = new Float32Array(st.cols);
        st.buf = Array.from({length: 6}, () => new Uint16Array(st.cols));
        if (opts.glintAt) st.gx = opts.glintAt();
    }

    function drop(px, py, R, amp){
        if (paused) return;
        const {sx, sy, cur, z, Hc, P} = st;
        const yi = Math.min(sy - 1, Math.max(0, Math.round(py)));
        const rx = Math.max(0.6, R * Hc / z[yi]), ry = Math.max(0.5, R * P / (z[yi] * z[yi]));
        for (let y = Math.floor(py - ry); y <= Math.ceil(py + ry); y++){
            for (let x = Math.floor(px - rx); x <= Math.ceil(px + rx); x++){
                if (x < 1 || y < 1 || x >= sx - 1 || y >= sy - 1) continue;
                const e = Math.hypot((x - px) / rx, (y - py) / ry);
                if (e <= 1) cur[y * sx + x] += amp * (Math.cos(e * Math.PI) + 1) / 2;
            }
        }
    }
    this.stir = n => { for (let i = 0; i < n; i++) drop(Math.random() * st.sx, Math.random() * st.sy, 0.04, 1.6); };
    this.pebble = () => {
        if (st.gx == null) return this.stir(1);
        drop(st.gx * st.cols / 2 + (Math.random() - 0.5) * 8, st.sy * (0.25 + Math.random() * 0.6), 0.05, -3);
    };

    function toSim(e){
        const r = base.getBoundingClientRect();
        const cx = (e.clientX - r.left) / st.cw, cy = (e.clientY - r.top) / st.lh;
        if (cx < 0 || cy < 0 || cx > st.cols || cy > st.rows) return null;
        return [cx / 2, cy];
    }
    area.addEventListener("pointermove", e => {
        const p = toSim(e);
        if (!p){ last = null; return; }
        if (last){
            const speed = Math.min(3, Math.hypot(p[0] - last[0], p[1] - last[1]));
            if (speed > 0.12) drop(p[0], p[1], 0.03, 1.2 * speed);
        }
        last = p;
    });
    area.addEventListener("pointerleave", () => last = null);
    area.addEventListener("pointerdown", e => {
        if (e.target.closest("a")) return;
        const p = toSim(e);
        if (p) drop(p[0], p[1], 0.06, -7);
    });

    function step(){
        const {sx, sy, cur, prev, ax, ay} = st, damp = 0.984;
        for (let y = 1; y < sy - 1; y++){
            const a = ax[y], b = ay[y], k = 2 - 2 * a - 2 * b;
            let i = y * sx + 1;
            for (let x = 1; x < sx - 1; x++, i++)
                prev[i] = (k * cur[i] + a * (cur[i - 1] + cur[i + 1]) + b * (cur[i - sx] + cur[i + sx]) - prev[i]) * damp;
        }
        st.cur = prev; st.prev = cur;
    }

    // [kx, kz, speed, amplitude]
    const waves = [[3, 14, 0.9, 0.45], [-5, 8, 0.6, 0.35], [10, 22, 1.4, 0.3], [1, 3, 0.3, 0.3],
                   [18, 40, 1.8, 0.35], [-26, 31, 2.1, 0.3], [41, 58, 2.6, 0.25]];
    // along a row each swell term is amp * sin(alpha * x + phi): step it by rotation
    // instead of calling sin per cell
    const TA = new Float64Array(8), TS = new Float64Array(8), TC = new Float64Array(8),
          RS = new Float64Array(8), RC = new Float64Array(8);
    const SP = 32, FOAM = [126, 45], RAMP = [...opts.ramp].map(c => c.charCodeAt(0)),
          SANDC = [...SAND].map(c => c.charCodeAt(0));
    const line = buf => String.fromCharCode.apply(null, buf) + "\n";

    function render(){
        const {cols, rows, sx, cur, gx, z, P, Hc, phase, wl} = st, ramp = opts.ramp, n = ramp.length;
        const g = opts.glint, sh = opts.shore, glintOn = g && gx != null;
        const gcy = rows * 0.42, gry = rows * 0.42, grx = g ? g.w * cols : 0;

        let shoreTop = rows;
        if (sh){
            const swash = Math.sin(t * 2 * Math.PI / 7), shoreRow = rows - 5.5;
            for (let x = 0; x < cols; x++)
                wl[x] = shoreRow - 1.3 * swash - 0.7 * Math.sin(x * 0.045 + t * 0.4) - 0.3 * Math.sin(x * 0.13 - t * 0.7);
            shoreTop = Math.floor(shoreRow - 2.4);
        }
        const foamSeed = Math.floor(t * 1.5);

        const [bA, bG1, bG2, bG3, bF, bS] = st.buf;
        let a = "", g1 = "", g2 = "", g3 = "", fo = "", sa = "";
        for (let y = 0; y < rows; y++){
            const zy = z[y], dz = zy * zy / P;
            const d = rows > 1 ? y / (rows - 1) : 1;
            const gain = opts.gain * (0.55 + 0.45 * d);
            const dx = zy / (2 * Hc);
            const wx0 = -sx / 2 / Hc * zy;
            const row = y * sx;

            let m = 0;
            const term = (amp, k, phi) => {
                if (amp < 0.01) return;
                const p0 = k * wx0 + phi, al = k * dx;
                TA[m] = amp; TS[m] = Math.sin(p0); TC[m] = Math.cos(p0); RS[m] = Math.sin(al); RC[m] = Math.cos(al); m++;
            };
            term(0.25, 14, phase[y] + 0.8 * t);
            for (const [kx, kz, speed, amp] of waves)
                term(amp / (1 + (kz * dz / 1.2) ** 4) / (1 + (kx * dx / 1.2) ** 4), kx, kz * zy - speed * t);

            const onShore = sh && y >= shoreTop;
            const glintRow = glintOn && Math.abs(y - gcy) < gry;
            if (onShore){ bF.fill(SP); bS.fill(SP); }
            if (glintRow){ bG1.fill(SP); bG2.fill(SP); bG3.fill(SP); }
            for (let x = 0; x < cols; x++){
                let s = 0;
                for (let j = 0; j < m; j++){
                    const sj = TS[j], cj = TC[j];
                    s += TA[j] * sj;
                    TS[j] = sj * RC[j] + cj * RS[j];
                    TC[j] = cj * RC[j] - sj * RS[j];
                }
                if (onShore && y > wl[x]){
                    const depth = y - wl[x];
                    if (depth < 1){
                        bF[x] = FOAM[hash(x, foamSeed) < 0.75 ? 0 : 1];
                    } else {
                        const density = 0.36 + 0.14 * Math.max(0, 1 - (depth - 1) / 3);
                        const r = hash(x, y);
                        if (r < density) bS[x] = SANDC[Math.floor(r / density * 3)];
                    }
                    bA[x] = SP;
                    continue;
                }
                const xs = x / 2, x0 = xs | 0, f = xs - x0;
                const v = s + cur[row + x0] * (1 - f) + cur[row + x0 + 1] * f;
                let k = Math.round((v + opts.bias) * gain);
                k = k < 0 ? 0 : k >= n ? n - 1 : k;
                if (glintRow){
                    const e = Math.hypot((x - gx * cols) / grx, (y - gcy) / gry);
                    if (e < 1){
                        const I = g.glow * (1.2 * (1 - e) + 0.35 * (v + 0.5 * Math.sin(x * 1.7 + t * 2.2 + y * 1.3)));
                        const lvl = I < 0.3 ? 0 : I < 0.65 ? 1 : I < 1 ? 2 : 3;
                        if (lvl){
                            (lvl === 1 ? bG1 : lvl === 2 ? bG2 : bG3)[x] = RAMP[Math.min(n - 1, Math.max(2, k + 1))];
                            bA[x] = SP;
                            continue;
                        }
                    }
                }
                bA[x] = RAMP[k];
            }
            a += line(bA);
            g1 += glintRow ? line(bG1) : "\n"; g2 += glintRow ? line(bG2) : "\n"; g3 += glintRow ? line(bG3) : "\n";
            fo += onShore ? line(bF) : "\n"; sa += onShore ? line(bS) : "\n";
        }
        base.textContent = a;
        if (sh){ sh.foam.textContent = fo; sh.sand.textContent = sa; }
        if (glintLayers){
            glintLayers[0].textContent = g1;
            glintLayers[1].textContent = g2;
            glintLayers[2].textContent = g3;
        }
    }

    this.tick = dt => {
        t += dt;
        if (Math.random() < opts.rain) this.stir(1);
        step();
        render();
    };
    this.resize = () => {
        // phones fire resize whenever the address bar moves; only redraw on a real change
        const {cw, lh} = cellSize(base);
        if (cw === st.cw && lh === st.lh && base.clientWidth === st.w && base.clientHeight === st.h) return;
        size();
        render();
    };
    size();
    render();
}

// don't let a stalled font download hold back the scene
const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
Promise.race([fontsReady, new Promise(r => setTimeout(r, 1500))]).then(() => {
    const hero = document.querySelector(".hero");
    const pond = hero.querySelector(".pond");
    const moon = hero.querySelector(".moon");
    const shore = document.querySelector(".shore");

    const beach = document.querySelector(".beach");
    const glint = moon && {w: 0.08, glow: 1};

    function drawStill(){
        try { if (moon) glint.glow = Math.min(1, drawMoon(moon) / 0.6) ** 0.7; } catch {}
        if (beach) drawBeach(beach);
        const solid = [...hero.querySelectorAll(".intro h1, .intro p, .intro a, .intro button, .moon")]
            .map(el => el.getBoundingClientRect());
        for (const star of hero.querySelectorAll(".sky span")){
            const a = star.getBoundingClientRect();
            const hit = solid.some(b => a.right > b.left - 6 && a.left < b.right + 6 && a.bottom > b.top && a.top < b.bottom);
            star.style.visibility = hit ? "hidden" : "";
        }
    }
    drawStill();

    const engines = [
        [hero, new Water(hero, pond, moon && [...hero.querySelectorAll(".glint")], {
            ramp: " .-~", bias: 0.35, gain: 2, rain: 0.06,
            glint,
            shore: {sand: hero.querySelector(".sand"), foam: hero.querySelector(".foam")},
            glintAt: moon && function(){
                const m = moon.getBoundingClientRect(), p = pond.getBoundingClientRect();
                return (m.left + m.width / 2 - p.left) / p.width;
            },
        })],
        shore && [shore, new Water(shore, shore.querySelector(".pool"), null, {
            ramp: " .-~", bias: 0.35, gain: 2, rain: 0.03,
        })],
    ].filter(Boolean).map(([el, w]) => {
        new IntersectionObserver(es => w.visible = es[es.length - 1].isIntersecting).observe(el);
        return w;
    });

    function redraw(){
        drawStill();
        engines.forEach(w => w.resize());
    }
    fontsReady.then(redraw);

    let resizeTimer;
    addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(redraw, 120);
    });

    let lastY = scrollY;
    addEventListener("scroll", () => {
        const n = Math.min(6, Math.round(Math.abs(scrollY - lastY) / 40));
        lastY = scrollY;
        engines.forEach(w => w.visible && w.stir(n));
    }, {passive: true});

    addEventListener("keydown", e => {
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !e.key || e.key.length !== 1) return;
        engines.forEach(w => w.visible && w.pebble());
    });

    let lastT = 0, gap = 33;
    (function loop(now){
        requestAnimationFrame(loop);
        if (paused || now - lastT < gap) return;
        const dt = Math.min(0.1, (now - lastT) / 1000);
        lastT = now;
        const began = performance.now();
        engines.forEach(w => w.visible && w.tick(dt));
        // slow device or huge window: fewer frames instead of a sluggish page
        gap = Math.min(250, Math.max(33, 3 * (performance.now() - began)));
    })(0);
});

console.log("%c λ lukaivanovic.dev — hello, fellow source reader.", "color:#a9c4d8;font-family:monospace");
