/* EmotiData · Mascotas: pingüinos 3D (three.js servido desde tu propio sitio) o familias pixeladas de pingüino, gato, perro y capibara.
   Un pingüino emperador y su cría siguen tu cursor (o tu último toque), caminan hacia la pestaña que eliges y,
   al llegar, dicen una frase breve en un globo. Opciones en Ajustes: seguir, quedarse, sin globos u ocultar.
   Respeta «reducir movimiento»: sin caminar ni saltos, solo el globo. */
(function () {
  "use strict";
  const BASE = document.currentScript ? document.currentScript.src.replace(/[^\/]*$/, "") : "";
  const lget = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const reducido = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ================= FORMAS DE LOS GLOBOS (puras) ================= */
  const formas = {
    ovalo(W, H) { const rx = W / 2 - 1.5, ry = H / 2 - 1.5, cx = W / 2, cy = H / 2; return `M${cx - rx},${cy} A${rx},${ry} 0 1,0 ${cx + rx},${cy} A${rx},${ry} 0 1,0 ${cx - rx},${cy} Z`; },
    nube(W, H) { /* contorno de nube: arcos hacia afuera a lo largo del perímetro */
      const m = 9, w = W - 2 * m, h = H - 2 * m, nx = Math.max(3, Math.round(w / 34)), ny = Math.max(2, Math.round(h / 34));
      const rx = w / nx / 2 * 1.06, ry = h / ny / 2 * 1.06; let d = `M${m},${m}`;
      for (let i = 1; i <= nx; i++) d += ` A${rx},${rx} 0 0 1 ${m + i * w / nx},${m}`;
      for (let i = 1; i <= ny; i++) d += ` A${ry},${ry} 0 0 1 ${W - m},${m + i * h / ny}`;
      for (let i = 1; i <= nx; i++) d += ` A${rx},${rx} 0 0 1 ${W - m - i * w / nx},${H - m}`;
      for (let i = 1; i <= ny; i++) d += ` A${ry},${ry} 0 0 1 ${m},${H - m - i * h / ny}`;
      return d + " Z"; },
    pico(W, H) { /* contorno de picos para gritos y exclamaciones */
      const n = Math.max(14, Math.round((W + H) / 14)) * 2, cx = W / 2, cy = H / 2; let d = "";
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = i % 2 ? .82 : 1; d += (i ? " L" : "M") + (cx + Math.cos(a) * (W / 2 - 2) * k).toFixed(1) + "," + (cy + Math.sin(a) * (H / 2 - 2) * k).toFixed(1); }
      return d + " Z"; },
    caja(W, H) { return `M2,2 H${W - 2} V${H - 2} H2 Z`; }
  };
  const TIPOS = ["dialogo", "pensamiento", "grito", "susurro", "narracion"];
  const COLA = { dialogo: 18, pensamiento: 20, grito: 20, susurro: 18, narracion: 0 };

  function svgGlobo(tipo, W, H, ax) {
    const T = COLA[tipo], st = 'fill="var(--bg)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"';
    ax = clamp(ax, W * .28, W * .72); const ty = H + T - 2; let cuerpo, cola = "";
    if (tipo === "dialogo" || tipo === "susurro") {
      const dash = tipo === "susurro" ? ' stroke-dasharray="6 5"' : "";
      cuerpo = `<path d="${formas.ovalo(W, H)}" ${st}${dash}/>`;
      cola = `<path d="M${ax - 11},${H - 7} L${ax + 5},${ty} L${ax + 11},${H - 7}" ${st}${dash}/>`;
    } else if (tipo === "pensamiento") {
      cuerpo = `<path d="${formas.nube(W, H)}" ${st}/>`;
      cola = [[ax - 4, H + 3, 6], [ax, H + 10, 4.2], [ax + 3, H + 16, 2.8]].map(c => `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" ${st}/>`).join("");
    } else if (tipo === "grito") {
      const s = 'fill="var(--acc)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="miter"';
      cuerpo = `<path d="${formas.pico(W, H)}" ${s}/>`;
      cola = `<path d="M${ax - 12},${H - 9} L${ax + 8},${ty + 2} L${ax + 8},${H - 9}" ${s}/>`;
    } else {
      cuerpo = `<path d="${formas.caja(W, H)}" ${st}/><rect x="2" y="2" width="8" height="${H - 4}" fill="var(--acc)" stroke="var(--ink)" stroke-width="2.5"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H + T}" viewBox="0 0 ${W} ${H + T}" aria-hidden="true">${cuerpo}${cola}</svg>`;
  }

  /* ================= MODELO 3D ================= */
  function pinguino(THREE, o) {
    const raiz = new THREE.Group(), cuerpo = new THREE.Group(); raiz.add(cuerpo);
    const mat = (c, r, ex) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r === undefined ? .6 : r, metalness: 0 }, ex || {}));
    const gx = o.gordo || 1, ay = o.alto || 1;
    const perfil = new THREE.SplineCurve((o.perfil || [[0, 0], [.34, .02], [.50, .22], [.56, .55], [.52, .95], [.42, 1.30], [.30, 1.55], [.22, 1.72]]).map(p => new THREE.Vector2(p[0] * gx, p[1] * ay))).getPoints(72);
    const gb = new THREE.LatheGeometry(perfil, 64), pb = gb.attributes.position, cb = new Float32Array(pb.count * 3), cbase = new THREE.Color(o.cuerpo), ct = new THREE.Color();
    for (let i = 0; i < pb.count; i++) { const y = pb.getY(i) / ay, ruido = Math.abs((Math.sin(i * 12.9898 + y * 78.233) * 43758.5453) % 1), som = .84 + .16 * clamp(y / 1.2, 0, 1) + .07 * (ruido - .5); ct.copy(cbase).multiplyScalar(som); cb.set([ct.r, ct.g, ct.b], i * 3); } /* plumaje: oscurece abajo y varía un poco cada punto */
    gb.setAttribute("color", new THREE.BufferAttribute(cb, 3));
    cuerpo.add(new THREE.Mesh(gb, mat(0xffffff, o.felpa || .55, { vertexColors: true })));
    /* vientre: franja clara al frente, con degradé dorado hacia el cuello (emperador) */
    const pv = perfil.filter(p => p.y <= 1.5 * ay).map(p => new THREE.Vector2(p.x * 1.022, p.y));
    const gv = new THREE.LatheGeometry(pv, 64, -1.0, 2.0), pos = gv.attributes.position, col = new Float32Array(pos.count * 3);
    const c1 = new THREE.Color(o.vientre), c2 = new THREE.Color(o.oro || o.vientre), cc = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { cc.copy(c1).lerp(c2, clamp((pos.getY(i) / ay - .92) / .55, 0, 1)); col.set([cc.r, cc.g, cc.b], i * 3); }
    gv.setAttribute("color", new THREE.BufferAttribute(col, 3));
    cuerpo.add(new THREE.Mesh(gv, mat(0xffffff, o.felpa || .7, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    /* cabeza */
    const cab = new THREE.Group(); cab.position.set(0, (o.cabY || 1.70) * ay, .02); cab.scale.setScalar(o.cabezaEsc || 1); cuerpo.add(cab);
    const craneo = new THREE.Mesh(new THREE.SphereGeometry(o.cabR || .27, 32, 24), mat(o.cabeza, .45)); craneo.position.set(0, .2, .03); craneo.scale.set(1, 1.04, 1.12); cab.add(craneo);
    [-1, 1].forEach(s => {
      if (o.mejilla) { const m = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), mat(o.mejilla, .7)); m.scale.set(.35, 1, .95); m.position.set(s * .2, .12, .1); m.rotation.y = s * .45; cab.add(m); }
      if (o.mascara) { const m = new THREE.Mesh(new THREE.SphereGeometry(o.mascaraR || .13, 16, 12), mat(o.mascara, .9)); m.scale.set(.9, 1, .6); const mp = o.mascaraPos || [.12, .2, .2]; m.position.set(s * mp[0], mp[1], mp[2]); cab.add(m); }
    });
    const ojos = [-1, 1].map(s => { const g = new THREE.Group(); const ep = o.ojoPos || [.115, .24, .22]; g.position.set(s * ep[0], ep[1], ep[2]); const er = o.ojoR || .036;
      if (o.iris) { const ir = new THREE.Mesh(new THREE.SphereGeometry(er * 1.5, 14, 12), mat(o.iris, .3)); ir.scale.z = .6; g.add(ir); }
      const pu = new THREE.Mesh(new THREE.SphereGeometry(er, 18, 14), new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: .12, clearcoat: 1, clearcoatRoughness: .05 })); pu.position.z = o.iris ? er * .6 : 0; g.add(pu);
      const b = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); b.position.set(.012, .014, .028); g.add(b); const b2 = new THREE.Mesh(new THREE.SphereGeometry(.006, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); b2.position.set(-.01, -.012, .03); g.add(b2); cab.add(g); return g; });
    if (o.orejas) [-1, 1].forEach(s => { const t = new THREE.Mesh(new THREE.ConeGeometry(.07, .24, 8), mat(o.cuerpo, .8)); t.position.set(s * .2, .56, .02); t.rotation.z = -s * .3; cab.add(t); });
    const pk = o.pico || 1;
    let pico;
    if (o.picoPlano) { pico = new THREE.Mesh(new THREE.SphereGeometry(.5, 16, 12), mat(o.picoColor, .5)); pico.scale.set(.30 * pk, .09, .36 * pk); pico.position.set(0, .14, (o.picoZ || .40) + .08 * pk); }
    else if (o.picoGancho) { pico = new THREE.Mesh(new THREE.ConeGeometry(.07, .2, 12), mat(o.picoColor, .5)); pico.rotation.x = Math.PI / 2 + .9; pico.position.set(0, .15, o.picoZ || .55); }
    else { pico = new THREE.Mesh(new THREE.ConeGeometry(.05 * (o.picoAncho || 1), .40 * pk, 14), mat(o.picoColor || 0x1d1d22, .4)); pico.rotation.x = Math.PI / 2 + .14; pico.position.set(0, .17, .30 + .20 * pk); }
    cab.add(pico);
    if (o.picoPlano) [-1, 1].forEach(sd => { const n = new THREE.Mesh(new THREE.SphereGeometry(.011, 6, 6), new THREE.MeshBasicMaterial({ color: 0x5a3414 })); n.position.set(sd * .05 * pk, .19, (o.picoZ || .4) + .18 * pk); cab.add(n); });
    if (!o.cria && !o.picoPlano && !o.picoGancho) { const man = new THREE.Mesh(new THREE.ConeGeometry(.034, .33, 12), mat(0xff915c, .5)); man.rotation.x = Math.PI / 2 + .22; man.position.set(0, .12, .46); cab.add(man); }
    /* aletas (pivote en el hombro), pies y cola */
    const aletas = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * .5 * gx, 1.30 * ay, 0); p.rotation.z = s * .25;
      const a = new THREE.Mesh(new THREE.SphereGeometry(.5, 20, 14), mat(o.cuerpo, .5)); a.scale.set(.07 * (o.aletaGrosor || 1), .62 * (o.aleta || 1), .24 * (o.aleta || 1) * (o.aletaGrosor || 1)); a.position.y = -.3 * (o.aleta || 1); p.add(a); cuerpo.add(p); return p; });
    const pies = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * .2 * gx, .06, .28);
      const fm = mat(o.pies || 0x2a2623, .8), pa = o.pieAncho || 1, pl = o.pieLargo || 1, f = new THREE.Mesh(new THREE.SphereGeometry(.5, 16, 12), fm); f.scale.set(.30 * pa, .10, .40 * pl); f.position.z = .06; p.add(f);
      [-1, 0, 1].forEach(j => { const d = new THREE.Mesh(new THREE.SphereGeometry(.5, 10, 8), fm); d.scale.set(.10 * pa, .085, .26 * pl); d.position.set(j * .09 * pa, 0, .30 * pl); d.rotation.y = j * .38; p.add(d); }); raiz.add(p); return p; });
    const cola = new THREE.Group(); cola.position.set(0, .18, -.46); cuerpo.add(cola);
    [-1, 0, 1].forEach(j => { const pl = new THREE.Mesh(new THREE.ConeGeometry(.07, .34, 8), mat(o.cuerpo, .6)); pl.rotation.x = -Math.PI / 2 - .4; pl.rotation.z = j * .32; pl.position.set(j * .035, 0, -.04 * Math.abs(j)); cola.add(pl); });
    if (o.cria) { /* plumón: bolitas suaves que rompen la silueta lisa de las crías */
      let sem = 7; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647, claro = c => new THREE.Color(c).lerp(new THREE.Color(0xffffff), .07), mf = mat(claro(o.cuerpo), .97), mh = mat(claro(o.cabeza), .97);
      const radioEn = y => { for (let i = 1; i < perfil.length; i++) if (perfil[i].y >= y) { const a = perfil[i - 1], b = perfil[i], u = (y - a.y) / ((b.y - a.y) || 1); return a.x + (b.x - a.x) * u; } return perfil[perfil.length - 1].x; };
      for (let i = 0; i < 90; i++) { const y = (.12 + rnd() * 1.28) * ay, a = rnd() * Math.PI * 2; if (Math.cos(a) > .5 && y < 1.4 * ay) continue; const r = radioEn(y), q = new THREE.Mesh(new THREE.SphereGeometry(.028 + rnd() * .03, 8, 6), mf); q.position.set(Math.sin(a) * r * .99, y, Math.cos(a) * r * .99); cuerpo.add(q); }
      const R = o.cabR || .27; for (let i = 0; i < 40; i++) { const a = rnd() * Math.PI * 2, e = (rnd() - .25) * 1.6; if (Math.cos(a) > .3) continue; const q = new THREE.Mesh(new THREE.SphereGeometry(.022 + rnd() * .022, 8, 6), mh); q.position.set(Math.sin(a) * Math.cos(e) * R, .2 + Math.sin(e) * R * 1.04, .03 + Math.cos(a) * Math.cos(e) * R * 1.1); cab.add(q); }
    }
    raiz.scale.setScalar(o.escala || 1);
    return { raiz, cuerpo, cab, aletas, pies, ojos, cola };
  }

  const FAM3D = {
    pinguino: T => ({
      adulto: pinguino(T, { escala: 1, cuerpo: 0x1e232b, vientre: 0xf6f3ea, oro: 0xf2b53c, cabeza: 0x14171c, mejilla: 0xf0a43a, pico: 1.0 }),
      cria: pinguino(T, { escala: .5, cria: true, gordo: 1.22, alto: .86, cabezaEsc: 1.28, cuerpo: 0x80868f, vientre: 0xa3a9b2, cabeza: 0x15171c, mascara: 0xf3f3f3, pico: .5, picoAncho: 1.3, aleta: .75, felpa: .95, pies: 0x2b2724 })
    }),
    buho: T => { const base = { perfil: [[0, 0], [.40, .02], [.58, .25], [.64, .62], [.57, 1.0], [.44, 1.25], [.32, 1.4]], cabY: 1.36, cabR: .42, mascaraR: .21, mascaraPos: [.19, .26, .44], ojoPos: [.19, .27, .53], ojoR: .07, orejas: true, picoGancho: true, picoZ: .60, pico: .6, aletaGrosor: 2, aleta: .95, mejilla: 0 };
      return { adulto: pinguino(T, Object.assign({ escala: .85 }, base, { cuerpo: 0x7b5a38, vientre: 0xe6d3ae, oro: 0xcaa874, cabeza: 0x7b5a38, mascara: 0xf0e4cc, iris: 0xf2b21a, picoColor: 0xe8a23a, pies: 0xe8a23a })),
        cria: pinguino(T, Object.assign({}, base, { escala: .46, cria: true, gordo: 1.15, alto: .92, felpa: .95, cuerpo: 0xd9ccb0, vientre: 0xf4eddc, oro: 0xf4eddc, cabeza: 0xd9ccb0, mascara: 0xfffaf0, iris: 0x2a2a2a, picoColor: 0xcf9a46, pies: 0xcf9a46 })) }; },
    pato: T => { const base = { perfil: [[0, 0], [.42, .02], [.60, .2], [.66, .5], [.58, .8], [.44, 1.0], [.32, 1.12]], cabY: 1.08, cabR: .34, ojoPos: [.15, .27, .36], ojoR: .045, picoPlano: true, picoZ: .44, pico: 1, aleta: .8, aletaGrosor: 1.6, pieAncho: 1.5, pieLargo: 1.1, mejilla: 0 };
      return { adulto: pinguino(T, Object.assign({ escala: .85 }, base, { cuerpo: 0xffd23f, vientre: 0xffe88a, oro: 0xffe88a, cabeza: 0xffd23f, picoColor: 0xff8f2e, pies: 0xff8f2e })),
        cria: pinguino(T, Object.assign({}, base, { escala: .48, cria: true, gordo: 1.1, felpa: .95, cuerpo: 0xffe36e, vientre: 0xfff0a8, oro: 0xfff0a8, cabeza: 0xffe36e, picoColor: 0xff9a3c, pies: 0xff9a3c })) }; },
    ganso: T => { const base = { perfil: [[0, 0], [.38, .02], [.56, .2], [.63, .48], [.57, .78], [.40, .98], [.24, 1.18], [.19, 1.7], [.17, 2.15], [.16, 2.4]], cabY: 2.34, cabR: .21, ojoPos: [.095, .2, .2], ojoR: .03, picoPlano: true, picoZ: .26, pico: .7, aleta: .95, aletaGrosor: 1.7, pieAncho: 1.3, pieLargo: 1.1, mejilla: 0 };
      return { adulto: pinguino(T, Object.assign({ escala: .78 }, base, { cuerpo: 0xf4f4ef, vientre: 0xffffff, oro: 0xffffff, cabeza: 0xf4f4ef, picoColor: 0xff8f2e, pies: 0xff8f2e })),
        cria: pinguino(T, Object.assign({}, base, { escala: .42, cria: true, gordo: 1.1, alto: .8, felpa: .95, cuerpo: 0xe9dc9d, vientre: 0xf3ebbd, oro: 0xf3ebbd, cabeza: 0xe9dc9d, picoColor: 0xe8923a, pies: 0xe8923a })) }; }
  };
  function crearEscena(THREE, esp) {
    esp = FAM3D[esp] ? esp : "pinguino";
    const scene = new THREE.Scene(), camara = new THREE.PerspectiveCamera(30, 1.4, .1, 60);
    camara.position.set(0, 1.55, 8.4); camara.lookAt(0, 1.05, 0);
    const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x2b2338, .95), clave = new THREE.DirectionalLight(0xfff0dc, 1.05), borde = new THREE.DirectionalLight(0xffa860, .8);
    const relleno = new THREE.DirectionalLight(0xdfe9ff, .38); relleno.position.set(-3, 1.4, 4);
    clave.position.set(2.5, 3.5, 4); borde.position.set(-3, 2.5, -3); scene.add(hemi, clave, borde, relleno);
    const fam = FAM3D[esp](THREE), adulto = fam.adulto, cria = fam.cria;
    adulto.raiz.position.set(-.55, 0, 0); cria.raiz.position.set(1.25, 0, .25); scene.add(adulto.raiz, cria.raiz);
    /* sombra suave bajo cada pingüino */
    let tex = null; try { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
      if (x) { const g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, "rgba(0,0,0,.45)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); tex = new THREE.CanvasTexture(c); } } catch (e) { }
    const sombras = tex ? [[adulto, 1.7], [cria, 1.0]].map(([p, tam]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(tam, tam), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .005; scene.add(m); return m; }) : [];
    let agua = null, anillo = null;
    if (esp === "pato" || esp === "ganso") { /* los acuáticos llevan su agüita */
      agua = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), new THREE.MeshBasicMaterial({ color: 0x4aa8e8, transparent: true, opacity: .5, depthWrite: false })); agua.rotation.x = -Math.PI / 2; agua.position.set(.3, .008, .1); scene.add(agua);
      anillo = new THREE.Mesh(new THREE.RingGeometry(.92, 1, 48), new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: .5, depthWrite: false })); anillo.rotation.x = -Math.PI / 2; anillo.position.set(.3, .012, .1); scene.add(anillo);
    }
    const E = { lado: 1, fase: 0, faseC: 1.3, parp: [2, 3.5], tp: [-9, -9] };
    function mover(p, i, t, w, red) {
      if (t > E.parp[i]) { E.tp[i] = t; E.parp[i] = t + 2.5 + Math.random() * 4; }
      const cerrado = t - E.tp[i] < .13; p.ojos.forEach(o => o.scale.y = cerrado ? .1 : 1);
    }
    function update(dt, t, est) {
      dt = Math.min(dt, .05); const red = est.reducido, w = red ? 0 : clamp(est.vel / 110, 0, 1), dir = est.dir || 0, k = 1 - Math.exp(-6 * dt);
      const px = red ? 0 : est.px, py = red ? 0 : est.py;
      const gAd = esp === "buho" && !red ? Math.pow(Math.max(0, Math.sin(t * .35)), 3) * 1.1 * (1 - w) * Math.sin(t * .7 + 1) : 0, picoG = esp === "ganso" && !red ? Math.pow(Math.max(0, Math.sin(t * .55 - 1)), 6) * .6 * (1 - w) : 0; /* el búho gira la cabeza; el ganso picotea */
      E.fase += dt * (5 + 7 * w); E.faseC += dt * (6 + 9 * w);
      if (dir !== 0 && w > .15) E.lado = dir > 0 ? -1 : 1; /* la cría queda detrás */
      adulto.raiz.position.x = lerp(adulto.raiz.position.x, -.55 * E.lado, 1 - Math.exp(-4 * dt));
      cria.raiz.position.x = lerp(cria.raiz.position.x, 1.25 * E.lado, 1 - Math.exp(-2.8 * dt));
      [[adulto, E.fase, 0, 1], [cria, E.faseC, 1, 1.35]].forEach(([p, f, i, vivo]) => {
        const giro = w > .15 && dir ? dir * 1.1 : clamp(px * .55, -.55, .55);
        p.raiz.rotation.y = lerp(p.raiz.rotation.y, giro, k);
        p.cab.rotation.y = lerp(p.cab.rotation.y, clamp(px * .9 - p.raiz.rotation.y * .6, -.9, .9) + (i === 0 ? gAd : 0), k);
        p.cab.rotation.x = lerp(p.cab.rotation.x, clamp(py * .45, -.4, .4) + (i === 0 ? picoG : 0), k);
        const resp = Math.sin(t * 1.9 + i);
        p.cuerpo.scale.set(1 + .012 * resp, 1 + .018 * resp, 1 + .012 * resp);
        p.cuerpo.rotation.z = w * .13 * vivo * Math.sin(f) + (1 - w) * .02 * Math.sin(t * .9 + i);
        p.cuerpo.position.y = w * .05 * vivo * Math.abs(Math.sin(f));
        if (p.cola) p.cola.rotation.y = .2 * Math.sin(f) * w + (esp === "pato" && !red ? .15 * Math.sin(t * 3.2 + i) * (1 - w) : 0);
        p.pies[0].rotation.x = w * .8 * Math.sin(f); p.pies[1].rotation.x = -w * .8 * Math.sin(f);
        const bal = w * .35 * Math.sin(f + 1.57);
        p.aletas[0].rotation.z = -(.25 + bal); p.aletas[1].rotation.z = .25 + bal;
        mover(p, i, t, w, red);
      });
      if (!red && est.saludo > 0) adulto.aletas[1].rotation.z = lerp(adulto.aletas[1].rotation.z, 2.4 + .3 * Math.sin(t * 14), clamp(est.saludo * 3, 0, 1));
      cria.raiz.position.y = !red && est.salto > 0 ? Math.sin(Math.PI * clamp(1 - est.salto, 0, 1)) * .4 : 0;
      if (anillo) { const q = (t * .45) % 1, r = 1.1 + q * 1; anillo.scale.set(r, r, 1); anillo.material.opacity = .55 * (1 - q); }
      if (sombras[0]) { sombras[0].position.x = adulto.raiz.position.x; sombras[1].position.x = cria.raiz.position.x; sombras[1].position.z = cria.raiz.position.z; }
    }
    const v = new THREE.Vector3();
    function cabezaPantalla(quien) { const p = quien === "h" ? cria : adulto; p.cab.getWorldPosition(v); v.y += .15; v.project(camara); return { x: v.x * .5 + .5, y: -v.y * .5 + .5 }; }
    return { scene, camara, adulto, cria, update, cabezaPantalla, luzBorde: hex => borde.color.set(hex) };
  }


  /* ================= MASCOTAS PIXELADAS (2D, sin WebGL) ================= */
  const PAL = {
    pinguino: { a: [0, "#0b0d10", "#20252d", "#f5f2e8", "#f2b53c", "#f08c3c", 0, "#14171c", "#f6f6f6"], c: [0, "#0b0d10", "#8a9099", "#cdd2d8", "#cdd2d8", "#f08c3c", 0, "#14171c", "#f6f6f6"] },
    gato: { a: [0, "#3b2314", "#f2a65c", "#fff0da", "#d98b3f", "#f19aa5", "#efe3d3"], c: [0, "#3b2314", "#f8d2a6", "#fff6e8", "#e7b680", "#f5a9b3", "#efe3d3"] },
    perro: { a: [0, "#2d1b10", "#c68a50", "#f3dfc3", "#8d5a30", "#2a1d17", "#f08a9a"], c: [0, "#2d1b10", "#e6bd8a", "#fbefdc", "#b98652", "#2a1d17", "#f08a9a"] },
    capibara: { a: [0, "#2b1a10", "#a9764a", "#c99a6c", "#7b5232", "#33241a", "#f2891e", "#4f8f3e"], c: [0, "#2b1a10", "#bb8a5d", "#d8ae82", "#8c6038", "#33241a", "#f2891e", "#4f8f3e"] }
  };
  Object.assign(PAL, {
    buho: { a: [0, "#2d1b10", "#8b6a45", "#e9d8b8", "#6b4e2f", "#f2a23a", "#f6ecd8"], c: [0, "#2d1b10", "#d7c8aa", "#f4eddc", "#b59f7e", "#f2a23a", "#fffaf0"] },
    pato: { a: [0, "#4a3010", "#ffd23f", "#ffe88a", "#f2b514", "#ff8f2e", 0, 0, "#4aa8e8", "#9bd4f7"], c: [0, "#4a3010", "#ffe36e", "#fff3b0", "#f2c43a", "#ff9a3c", 0, 0, "#4aa8e8", "#9bd4f7"] },
    ganso: { a: [0, "#3a3a3a", "#f6f6f2", "#ffffff", "#dcdcd6", "#ff8f2e", 0, 0, "#4aa8e8", "#9bd4f7"], c: [0, "#3a3a3a", "#e9dc9d", "#f6efc4", "#d6c77f", "#e8923a", 0, 0, "#4aa8e8", "#9bd4f7"] },
    delfin: { a: [0, "#16313f", "#6fa3c7", "#e8f3fa", "#4f7fa3", "#16313f", 0, 0, "#2d8fd6", "#8fd0f5"], c: [0, "#16313f", "#9cc6e0", "#f1f8fc", "#78a6c6", "#16313f", 0, 0, "#2d8fd6", "#8fd0f5"] },
    mariposa: { a: [0, "#3a1d0b", "#f5a031", "#ffe08a", "#d9541e", "#5b3a1e", "#fff4cf"], c: [0, "#1f3b17", "#7ccf5a", "#c9ef9f", "#4aa23a", "#5b3a1e"] },
    lombriz: { a: [0, "#4a1f2a", "#e8949f", "#f6c4cb", "#c9707d", "#5b2a33"], c: [0, "#4a1f2a", "#f3b3bb", "#fbd9de", "#dd8b97", "#5b2a33"] },
    serpiente: { a: [0, "#133318", "#5ab55a", "#c9e8a0", "#2f7f3a", "#d94a4a", "#f2d94a"], c: [0, "#133318", "#8fd18a", "#dff2c0", "#5fae62", "#d94a4a", "#f2d94a"] }
  });
  function elipse(g, cx, cy, rx, ry, c) { for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) g.p[y * g.w + x] = c; } }
  function rect(g, x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < g.w && j < g.h) g.p[j * g.w + i] = c; }
  function tri(g, ax, ay, bx, by, cx, cy, c) {
    const s = (x1, y1, x2, y2, x3, y3) => (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const px = x + .5, py = y + .5, d1 = s(px, py, ax, ay, bx, by), d2 = s(px, py, bx, by, cx, cy), d3 = s(px, py, cx, cy, ax, ay);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) g.p[y * g.w + x] = c; }
  }
  function contorno(g, c) { const q = g.p.slice(); for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { if (g.p[y * g.w + x]) continue;
    if ((x > 0 && g.p[y * g.w + x - 1]) || (x < g.w - 1 && g.p[y * g.w + x + 1]) || (y > 0 && g.p[(y - 1) * g.w + x]) || (y < g.h - 1 && g.p[(y + 1) * g.w + x])) q[y * g.w + x] = c; } g.p = q; }

  /* Dibuja a la mascota de frente con formas simples en una cuadrícula de 26×24 (la cría se reduce y tiene cabeza más grande). */
  function sprite(esp, cria, frame) {
    const k = cria ? .68 : 1, hs = cria ? 1.18 : 1, w = Math.round(26 * k) + 2, h = Math.round(24 * k) + 2, g = { w, h, p: new Uint8Array(w * h) };
    const X = x => (x - 13) * k + w / 2, Y = y => h - 1 - (24 - y) * k;
    const E = (cx, cy, rx, ry, c) => elipse(g, X(cx), Y(cy), Math.max(.8, rx * k), Math.max(.8, ry * k), c);
    const R = (x, y, ww, hh, c) => rect(g, Math.round(X(x)), Math.round(Y(y)), Math.max(1, Math.round(ww * k)), Math.max(1, Math.round(hh * k)), c);
    const T = (ax, ay, bx, by, cx, cy, c) => tri(g, X(ax), Y(ay), X(bx), Y(by), X(cx), Y(cy), c);
    const fl = frame === 1 ? 1 : 0, fr = frame === 2 ? 1 : 0; let ojos, n = 3, post = null;
    if (esp === "pinguino") {
      E(5, 14.5, 1.8, 5, 2); E(21, 14.5, 1.8, 5, 2); E(13, 15, 7.2, 8.6, 2); E(13, 16.2, 4.6, 6.6, 3);
      if (!cria) E(13, 10.6, 3.7, 1.9, 4);
      E(13, 7, 6.3 * hs, 5.6 * hs, 7);
      if (cria) { E(9.6, 7.2, 2.3, 2.5, 8); E(16.4, 7.2, 2.3, 2.5, 8); } else { E(7.9, 8.8, 1.3, 1.8, 4); E(18.1, 8.8, 1.3, 1.8, 4); }
      R(12, 9.2, 2, 2, 5); R(8, 22 - fl, 4, 2, 5); R(14, 22 - fr, 4, 2, 5); ojos = [[8, 5], [15, 5]];
    } else if (esp === "gato") {
      T(5, 1.5, 5.2, 8.5, 10.8, 5.6, 2); T(21, 1.5, 20.8, 8.5, 15.2, 5.6, 2); T(6.4, 3.8, 6.6, 7.2, 9.4, 5.8, 5); T(19.6, 3.8, 19.4, 7.2, 16.6, 5.8, 5);
      E(13, 18, 6.6, 5.6, 2); E(13, 19.3, 3.8, 4, 3); E(13, 9.8, 8.3 * hs, 6.3 * hs, 2);
      R(12.4, 4.6, 1.2, 2.2, 4); R(10, 5.2, 1, 1.6, 4); R(16, 5.2, 1, 1.6, 4); E(13, 12, 3.4, 2.2, 3); R(12, 10.6, 2, 1, 5);
      E(9.2, 22.4 - fl, 2.3, 1.5, 3); E(16.8, 22.4 - fr, 2.3, 1.5, 3); ojos = [[8, 7], [15, 7]];
      post = () => { R(2, 11, 3, 1, 6); R(2, 13, 3, 1, 6); R(21, 11, 3, 1, 6); R(21, 13, 3, 1, 6); };
    } else if (esp === "perro") {
      E(5.2, 10.4, 2.7, 5.6, 4); E(20.8, 10.4, 2.7, 5.6, 4); E(13, 18, 6.4, 5.6, 2); E(13, 19.4, 3.8, 4, 3); E(13, 9, 6.9 * hs, 6 * hs, 2);
      E(16.8, 7.4, 2.6, 2.4, 4); E(13, 11.8, 4, 3, 3); R(12, 10.4, 2, 1.4, 5); R(12.6, 13.4, 1.2, 1.6, 6);
      E(9.2, 22.4 - fl, 2.3, 1.5, 3); E(16.8, 22.4 - fr, 2.3, 1.5, 3); ojos = [[7.6, 6.4], [15, 6.4]];
    } else if (esp === "capibara") {
      E(13, 17.8, 10.4, 6, 2); E(13, 20.2, 6.6, 3, 3); R(7, 5.5, 12, 7.5, 2); E(13, 9.2, 8 * hs, 6.2 * hs, 2); E(7.6, 3.8, 1.9, 1.7, 4); E(18.4, 3.8, 1.9, 1.7, 4);
      E(13, 12, 5.4, 3.2, 3); R(10.4, 10.6, 1, 1, 5); R(15.6, 10.6, 1, 1, 5); R(12, 13.4, 2, 1, 4);
      if (!cria) { E(13, 2.6, 2.4, 1.5, 6); R(14.5, .6, 1.6, 1, 7); }
      R(5, 22.6 - fl, 4, 2, 4); R(17, 22.6 - fr, 4, 2, 4); ojos = [[8.2, 7.6], [17.8, 7.6]]; n = 1;
    } else if (esp === "buho") {
      E(5.5, 14.5, 2.4, 5.6, 4); E(20.5, 14.5, 2.4, 5.6, 4); E(13, 15.5, 7.6, 8, 2); E(13, 17, 5, 6, 3);
      R(10, 15, 1, 1, 4); R(13, 16, 1, 1, 4); R(16, 15, 1, 1, 4); R(11.5, 18, 1, 1, 4); R(14.5, 18, 1, 1, 4);
      T(5.5, 4.4, 6.5, 0, 10, 4.5, 2); T(20.5, 4.4, 19.5, 0, 16, 4.5, 2); E(13, 8, 8.2 * hs, 6.8 * hs, 2); E(9.2, 8.4, 3.9, 3.9, 6); E(16.8, 8.4, 3.9, 3.9, 6);
      T(12, 9.8, 14, 9.8, 13, 12.6, 5); R(8, 22 - fl, 4, 2, 5); R(14, 22 - fr, 4, 2, 5); ojos = [[8, 7], [15, 7]];
    } else if (esp === "pato") {
      E(5.8, 16, 2.2, 3.6, 4); E(20.2, 16, 2.2, 3.6, 4); E(13, 16.5, 7.6, 6.2, 2); E(13, 18, 5, 4, 3); E(13, 8.2, 6.2 * hs, 5.4 * hs, 2);
      R(9.5, 10.4, 7, 2, 5); R(10.5, 12.4, 5, 1, 5); R(8, 21 - fl, 4, 2, 5); R(14, 21 - fr, 4, 2, 5); ojos = [[8.4, 5.4], [14.8, 5.4]];
      post = () => { E(13, 23.4, 11.5, 1.7, 8); R(4, 23, 3, 1, 9); R(18, 24, 3, 1, 9); R(10, 24, 4, 1, 9); };
    } else if (esp === "ganso") {
      E(5.4, 16.5, 2.4, 4.2, 4); E(20.6, 16.5, 2.4, 4.2, 4); E(13, 17, 7.4, 5.6, 2); E(13, 18.4, 4.6, 3.6, 3);
      R(11, 6, 4, 9, 2); E(13, 4.4, 3.8 * hs, 3.2 * hs, 2); R(11.5, 6.4, 3, 1.6, 5); R(8, 21.5 - fl, 4, 2, 5); R(14, 21.5 - fr, 4, 2, 5); ojos = [[10.8, 3], [14.7, 3]]; n = 1;
      post = () => { E(13, 23.4, 11.5, 1.7, 8); R(4, 23, 3, 1, 9); R(18, 24, 3, 1, 9); R(10, 24, 4, 1, 9); };
    } else if (esp === "delfin") {
      E(8, 16.4, 6.2, 3.2, 2); E(14.5, 14.8, 5.6, 3.5, 2); E(19.6, 12.2, 3.9 * hs, 3.5 * hs, 2); R(21.6, 13.2, 4.4, 1.7, 3); E(14, 16.8, 6.2, 1.6, 3);
      T(10.2, 13, 12.8, 7.2, 15.4, 13.4, 4); T(3, 16.6, 0, 12, 5.4, 14.6, 4); T(3, 17.6, 0, 21.4, 5.4, 19.4, 4); ojos = [[19, 10.2]]; n = 1;
      post = () => { R(22, 14.8, 3, 1, 5); E(13, 23, 12.4, 2, 8); R(3, 22.6, 4, 1, 9); R(14, 23.6, 5, 1, 9); R(21, 22.8, 3, 1, 9); };
    } else if (esp === "mariposa" && !cria) {
      const a = frame ? 1.6 : 0; /* aleteo */
      E(7.6 + a * .6, 9, 5.8 - a, 5.4, 2); E(18.4 - a * .6, 9, 5.8 - a, 5.4, 2); E(9 + a * .4, 16, 4.2 - a * .6, 4.2, 4); E(17 - a * .4, 16, 4.2 - a * .6, 4.2, 4);
      E(6.6 + a * .6, 8.4, 1.8, 1.8, 3); E(19.4 - a * .6, 8.4, 1.8, 1.8, 3); E(9, 15.6, 1.2, 1.2, 6); E(17, 15.6, 1.2, 1.2, 6);
      E(13, 12.4, 1.5, 6.4, 5); E(13, 5.4, 2, 2, 5); R(11, 1.8, 1, 3, 5); R(15, 1.8, 1, 3, 5); ojos = [[12, 5], [14, 5]]; n = 1;
    } else if (esp === "mariposa") { /* la cría es una oruga */
      E(6, 18, 3.2, 3.2, 2); E(11.2, 17.4, 3.2, 3.2, 3); E(16.4, 17.4, 3.2, 3.2, 2); E(21, 15.4, 3.8 * hs, 3.6 * hs, 3);
      R(20, 11.2, 1, 2, 5); R(23, 11.2, 1, 2, 5); R(5, 21 - fl, 2, 2, 5); R(11, 21 - fr, 2, 2, 5); R(16, 21 - fl, 2, 2, 5); ojos = [[19.6, 14.2], [22.6, 14.2]]; n = 1;
    } else if (esp === "lombriz") {
      const w1 = fl ? 1.2 : -1.2, w2 = fr ? 1.2 : -1.2; /* se menea */
      E(13 + w1, 21.2, 5.6, 3, 2); E(12.4 - w1 * .5, 17.8, 5.2, 3, 3); E(13 + w2, 14.4, 5, 3, 2); E(13 - w2 * .5, 11, 5, 3, 3); E(13 + w1 * .6, 7.8, 5.6 * hs, 4 * hs, 2);
      ojos = [[9.8 + w1 * .6, 5.6], [14.2 + w1 * .6, 5.6]]; post = () => { R(11.6 + w1 * .6, 10, 3, 1, 5); };
    } else {
      const w = fl ? 1 : (fr ? -1 : 0);
      E(13, 20.4, 9.4, 3.6, 2); E(13, 16.6, 7, 3.2, 3); E(13 + w, 12.6, 4.6, 3.2, 2); E(13 + w, 8, 5.4 * hs, 4.4 * hs, 2);
      R(8, 19.6, 2, 1, 4); R(12, 20.8, 2, 1, 4); R(16, 19.6, 2, 1, 4); R(10, 16, 2, 1, 4); R(14, 16.6, 2, 1, 4);
      ojos = [[9.4 + w, 6.4], [14.2 + w, 6.4]]; post = () => { R(12.6 + w, 11.8, 1, 2, 5); R(11.8 + w, 13.4, 1, 1, 5); R(14.2 + w, 13.4, 1, 1, 5); };
    }
    contorno(g, 1); if (post) post();
    return { g, n, ojos: ojos.map(o => [Math.round(X(o[0])), Math.round(Y(o[1]))]), pal: PAL[esp][cria ? "c" : "a"] };
  }

  function crearMotorPixel(esp) {
    const tm = tamActual(), px = Math.max(2, ({ p: 2, m: 3, g: 4 }[tm]) - (innerWidth < 700 && tm !== "p" ? 1 : 0));
    const cache = {};
    const get = (cria, fr) => { const kk = (cria ? "c" : "a") + fr; if (!cache[kk]) { const sp = sprite(esp, cria, fr), c = document.createElement("canvas"); c.width = sp.g.w; c.height = sp.g.h;
      const x = c.getContext("2d"), im = x.createImageData(sp.g.w, sp.g.h); sp.g.p.forEach((v, i) => { if (v) { const n = parseInt(sp.pal[v].slice(1), 16); im.data.set([n >> 16 & 255, n >> 8 & 255, n & 255, 255], i * 4); } });
      x.putImageData(im, 0, 0); cache[kk] = Object.assign(sp, { c }); } return cache[kk]; };
    const A = get(false, 0), C = get(true, 0);
    S.W = (A.g.w + C.g.w + 10) * px; S.H = (A.g.h + 7) * px; canvas.width = S.W; canvas.height = S.H; canvas.style.imageRendering = "pixelated";
    const ctx = canvas.getContext("2d"); ctx.imageSmoothingEnabled = false;
    const E = { lado: 1, ax: 0, cx: 0, fase: 0, parp: 2.5, tp: -9, ok: false, fa: 0, fc: 0, ya: 0, yc: 0, dx: 0, dy: 0, cerrado: false };
    const base = () => S.H - 2 * px;
    const m = {
      update(dt, t, est) {
        dt = Math.min(dt, .05); const red = est.reducido, w = red ? 0 : clamp(est.vel / 110, 0, 1), dir = est.dir || 0, k = 1 - Math.exp(-5 * dt);
        if (dir !== 0 && w > .15) E.lado = dir > 0 ? -1 : 1; /* la cría queda detrás */
        const izq = 3 * px, der = S.W - 3 * px, aT = E.lado > 0 ? izq : der - A.g.w * px, cT = E.lado > 0 ? der - C.g.w * px : izq;
        if (!E.ok) { E.ax = aT; E.cx = cT; E.ok = true; }
        E.ax = lerp(E.ax, aT, k * .8); E.cx = lerp(E.cx, cT, k * .6); E.fase += dt * (w > .15 ? 8 : 0);
        const paso = w > .15 ? [1, 0, 2, 0][Math.floor(E.fase) % 4] : 0, pasoC = w > .15 ? [2, 0, 1, 0][Math.floor(E.fase + 1) % 4] : 0;
        E.fa = paso; E.fc = pasoC;
        E.ya = paso ? -px : (!red && Math.sin(t * 2.1) > .92 ? -px : 0); E.yc = pasoC ? -px : 0;
        if (!red && est.saludo > 0) E.ya = Math.round(-Math.abs(Math.sin(t * 11)) * 2) * px;
        if (!red && est.salto > 0) E.yc = -Math.round(Math.sin(Math.PI * clamp(1 - est.salto, 0, 1)) * 3) * px;
        E.dx = red ? 0 : est.px > .25 ? 1 : est.px < -.25 ? -1 : 0; E.dy = red ? 0 : est.py > .3 ? 1 : est.py < -.3 ? -1 : 0;
        if (t > E.parp) { E.tp = t; E.parp = t + 2.5 + Math.random() * 4; } E.cerrado = t - E.tp < .13;
      },
      dibujar() {
        ctx.clearRect(0, 0, S.W, S.H); const b = base();
        const pieza = (cria, fr, left, off) => { const s = get(cria, fr), x = Math.round(left / px) * px, y = b - s.g.h * px + off;
          ctx.fillStyle = "rgba(0,0,0,.22)"; [[s.g.w * .8, 0], [s.g.w * .62, 1], [s.g.w * .4, 2]].forEach(r => ctx.fillRect(Math.round((x + (s.g.w * px - r[0] * px) / 2) / px) * px, b + r[1] * px - px, Math.round(r[0]) * px, px));
          ctx.drawImage(s.c, x, y, s.g.w * px, s.g.h * px);
          s.ojos.forEach(o => { const ox = x + o[0] * px, oy = y + o[1] * px;
            if (s.n === 3) { if (E.cerrado) { ctx.fillStyle = s.pal[1]; ctx.fillRect(ox, oy + px, 3 * px, px); } else { ctx.fillStyle = "#fff"; ctx.fillRect(ox, oy, 3 * px, 3 * px); ctx.fillStyle = "#111"; ctx.fillRect(ox + (1 + E.dx) * px, oy + (1 + E.dy) * px, px, px); } }
            else if (!E.cerrado) { ctx.fillStyle = "#111"; ctx.fillRect(ox, oy, px, px); } }); };
        pieza(true, E.fc, E.cx, E.yc); pieza(false, E.fa, E.ax, E.ya);
      },
      cabezaPantalla(q) { const s = q === "h" ? C : A, left = q === "h" ? E.cx : E.ax; return { x: (left + s.g.w * px / 2) / S.W, y: (base() - s.g.h * px + (q === "h" ? E.yc : E.ya) + 2 * px) / S.H }; },
      luzBorde() { }, dispose() { }, redimensionar() { const v = espActual(); detener(); S.masc = v; iniciar(); }
    };
    return m;
  }

  function fijarTam3D() { S.W = Math.round(({ p: 170, m: 230, g: 290 }[tamActual()]) * (innerWidth < 700 ? .8 : 1)); S.H = Math.round(S.W * .74); }
  function crearMotor3D() {
    fijarTam3D();
    const r = new THREE_.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" }); /* puede lanzar si no hay WebGL */
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setSize(S.W, S.H, false); r.setClearColor(0x000000, 0);
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); estado("Se perdió WebGL: se usan las mascotas pixeladas."); S.sin3d = true; detener(); iniciar(); });
    const m = crearEscena(THREE_, espActual()); m.camara.aspect = S.W / S.H; m.camara.updateProjectionMatrix();
    m.dibujar = () => r.render(m.scene, m.camara);
    m.redimensionar = () => { fijarTam3D(); r.setSize(S.W, S.H, false); m.camara.aspect = S.W / S.H; m.camara.updateProjectionMatrix(); aplicarTam(); };
    m.dispose = () => r.dispose();
    return m;
  }

  /* ================= FRASES POR PESTAÑA (p = pingüino, h = cría) ================= */
  const FRASES = {
    login: [["dialogo", "p", "¡Hola! Aquí puedes escribir con calma."], ["pensamiento", "h", "¿Entramos juntos?"]],
    inicio: [["dialogo", "p", "Qué bueno verte por aquí."], ["pensamiento", "p", "¿Cómo te sentirás hoy?"], ["narracion", "p", "Tu espacio tranquilo para escribir cómo te sientes."], ["susurro", "h", "Hoy puede ser un buen día…"]],
    registrar: [["dialogo", "p", "Es bueno expresar cómo nos sentimos."], ["susurro", "p", "Aquí no hay respuestas incorrectas…"], ["pensamiento", "p", "Con una frase basta para empezar."], ["dialogo", "h", "¡Tú puedes contarlo!"]],
    historial: [["dialogo", "p", "Cada color cuenta una parte de tu historia."], ["pensamiento", "p", "¿Qué día se ve más brillante?"], ["narracion", "p", "Tu mes en colores: así ves cómo vas."]],
    cambio: [["dialogo", "p", "Pequeños pasos, grandes cambios."], ["grito", "h", "¡Una victoria al día!"], ["pensamiento", "p", "¿Cuál será mi micro-meta de hoy?"]],
    logros: [["grito", "h", "¡Mira cuántas medallas!"], ["dialogo", "p", "Cada logro cuenta, por pequeño que sea."]],
    chat: [["susurro", "p", "Puedes contarme lo que quieras…"], ["dialogo", "p", "Aquí te escucho, con calma."], ["narracion", "p", "Soy una guía sencilla: no sustituyo a una persona."]],
    relax: [["susurro", "p", "Inhala… y exhala…"], ["pensamiento", "h", "Mmm, qué calma."], ["dialogo", "p", "Respiremos juntos."]],
    victoria: [["dialogo", "h", "¡Una victoria más!"], ["dialogo", "p", "Paso a paso se llega lejos."]],
    meta: [["grito", "h", "¡Meta cumplida!"], ["dialogo", "p", "Lo lograste, un día a la vez."]],
    logro: [["grito", "h", "¡Nuevo logro!"], ["dialogo", "p", "Mira lo que has construido."]],
    racha: [["susurro", "h", "Hoy aún no escribes… cuando quieras, aquí estamos."], ["susurro", "p", "Tu racha te espera, sin prisa."]],
    enfoque: [["dialogo", "p", "Un árbol crece con tiempo y calma."], ["pensamiento", "h", "¿Cuánto podré concentrarme hoy?"], ["narracion", "p", "Planta un árbol: si te quedas, crece; si sales, se seca."]],
    arbol: [["grito", "h", "¡Tu árbol creció!"], ["dialogo", "p", "Qué buen enfoque. Ahora toca descansar un poco."]],
    marchito: [["susurro", "p", "No pasa nada… hoy se secó. Podemos intentarlo otra vez."]],
    guardado: [["dialogo", "p", "¡Gracias por contarlo!"], ["grito", "h", "¡Muy bien hecho!"], ["dialogo", "h", "Eso estuvo genial."]]
  };

  /* ================= INTEGRACIÓN CON LA PÁGINA ================= */
  const S = { aviso: "", masc: null, tam: null, modo: null, montado: false, W: 270, H: 200, pos: { x: 0, y: 0 }, ptr: { x: 0, y: 0, t: 0 }, est: { px: 0, py: 0, vel: 0, dir: 0, saludo: 0, salto: 0, reducido: false },
    pendiente: null, ultimoGlobo: 0, silencioHasta: 0, ocultoRol: false, globo: null, ultimaFrase: {} };
  let THREE_, esc, renderer, cont, canvas, raf, tPrev = 0, tReloj = 0;
  const ahora = () => performance.now();

  function modoActual() { return S.modo || (S.modo = lget("emoti_ping") || "seguir"); }
  const ESPECIES = ["pinguino", "gato", "perro", "capibara", "buho", "pato", "ganso", "delfin", "mariposa", "lombriz", "serpiente"], TIENE3D = { pinguino: 1, buho: 1, pato: 1, ganso: 1 };
  const NOMBRES = { pinguino: "pingüinos", gato: "gatos", perro: "perros", capibara: "capibaras", buho: "búhos", pato: "patos", ganso: "gansos", delfin: "delfines", mariposa: "mariposas", lombriz: "lombrices", serpiente: "serpientes" };
  (function migrar() { const v = lget("emoti_masc"); if (v === "pinguino3d") { lset("emoti_masc", "pinguino"); lset("emoti_masc_e", "3d"); } else if (v === "pinguinopx") { lset("emoti_masc", "pinguino"); lset("emoti_masc_e", "px"); } else if (v && !lget("emoti_masc_e")) lset("emoti_masc_e", "px"); })();
  function espActual() { const v = S.masc || lget("emoti_masc"); return ESPECIES.indexOf(v) >= 0 ? v : "pinguino"; }
  function estiloActual() { const v = S.estilo || lget("emoti_masc_e"); return v === "px" ? "px" : "3d"; }
  function usa3D() { return estiloActual() === "3d" && !!TIENE3D[espActual()] && !S.sin3d; }
  function rinconDer() { return (S.rin || lget("emoti_masc_r")) === "der"; }
  function tamActual() { const v = S.tam || lget("emoti_masc_t"); return ["p", "m", "g"].indexOf(v) >= 0 ? v : "m"; }
  function estado(msg) { const el = document.getElementById("pingEstado"); if (el) el.textContent = msg; if (msg && /no |Sin /.test(msg)) console.warn("[mascotas] " + msg); }
  function aplicarTam() { cont.style.width = S.W + "px"; cont.style.height = S.H + "px"; }
  function reposo() { return { x: rinconDer() ? innerWidth - S.W - 8 : 8, y: innerHeight - S.H - 8 }; }

  function inyectarCSS() {
    if (document.getElementById("pinCSS")) return;
    const st = document.createElement("style"); st.id = "pinCSS";
    st.textContent = `#pinCap{position:fixed;left:0;top:0;z-index:4;pointer-events:none;will-change:transform}#pinCap canvas{display:block;width:100%;height:100%}
.pg{position:fixed;left:0;top:0;z-index:5;pointer-events:none;color:var(--ink);font:500 .95rem/1.35 var(--fb);transform-origin:50% 100%;animation:pgIn .22s ease-out both}
.pg svg{position:absolute;left:0;top:0;overflow:visible;filter:drop-shadow(0 3px 6px rgba(0,0,0,.28))}.pg-t{position:absolute;display:block;text-align:center}
.pg-grito .pg-t{font-weight:800;color:var(--bt)}.pg-susurro .pg-t{font-style:italic;color:var(--mut);font-size:.88rem}.pg-pensamiento .pg-t{font-style:italic}.pg-narracion .pg-t{text-align:left}
.pg-medida{position:fixed;left:-9999px;top:0;font:500 .95rem/1.35 var(--fb);visibility:hidden}.pg-medida .pg-t{position:static;width:max-content;max-width:208px}
@keyframes pgIn{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.pg{animation:none}}`;
    document.head.appendChild(st);
  }

  function ocultarGlobo() { if (S.globo) { S.globo.el.remove(); clearTimeout(S.globo.tm); S.globo = null; } }
  function mostrarGlobo(tipo, quien, texto) {
    ocultarGlobo(); if (!esc) return;
    const med = document.createElement("div"); med.className = "pg-medida pg-" + tipo; med.innerHTML = '<span class="pg-t"></span>'; med.firstChild.textContent = texto; document.body.appendChild(med);
    const tw = med.firstChild.offsetWidth, th = med.firstChild.offsetHeight; med.remove();
    const f = tipo === "narracion" ? 1 : tipo === "pensamiento" ? 1.16 : tipo === "grito" ? 1.34 : 1.3;
    const W = Math.ceil(tw * f + (tipo === "narracion" ? 34 : 30)), H = Math.ceil(th * f + (tipo === "narracion" ? 18 : 22)), T = COLA[tipo];
    const c = esc.cabezaPantalla(quien), sx = S.pos.x + c.x * S.W, sy = S.pos.y + c.y * S.H;
    const abajo = sy - (H + T) - 14 < 4, left = clamp(sx - W / 2, 8, innerWidth - W - 8), top = abajo ? sy + 70 : sy - (H + T) - 6;
    const el = document.createElement("div"); el.className = "pg pg-" + tipo; el.setAttribute("role", "status");
    el.style.cssText = `width:${W}px;height:${H + T}px;left:${left}px;top:${clamp(top, 4, innerHeight - H - T - 4)}px`;
    el.innerHTML = svgGlobo(tipo, W, H, sx - left); if (abajo && T) el.firstChild.style.transform = "scaleY(-1)";
    const t = document.createElement("span"); t.className = "pg-t"; t.textContent = texto; t.style.cssText = `left:${(W - tw) / 2 + (tipo === "narracion" ? 5 : 0)}px;top:${(H - th) / 2}px;width:${tw + 2}px`; el.appendChild(t);
    document.body.appendChild(el);
    S.globo = { el, x0: S.pos.x, y0: S.pos.y, tm: setTimeout(ocultarGlobo, 3800 + texto.length * 55) }; S.ultimoGlobo = ahora();
  }

  function decir(clave) {
    if (modoActual() === "mudo" || ahora() < S.silencioHasta || !FRASES[clave]) return;
    if (["guardado", "arbol", "marchito", "meta", "logro"].indexOf(clave) < 0 && S.ultimoGlobo && ahora() - S.ultimoGlobo < 6000) return; /* pausa mínima: no saturar */
    const lista = FRASES[clave]; let i = Math.floor(Math.random() * lista.length); if (lista.length > 1 && i === S.ultimaFrase[clave]) i = (i + 1) % lista.length;
    S.ultimaFrase[clave] = i; const [tipo, quien, texto] = lista[i]; mostrarGlobo(tipo, quien, texto);
  }

  function cargarThree() {
    return new Promise((ok, mal) => { if (window.THREE) return ok(window.THREE);
      const s = document.createElement("script"); s.src = BASE + "three.min.js"; s.onload = () => ok(window.THREE); s.onerror = mal; document.head.appendChild(s); });
  }

  function montar() {
    if (S.montado || modoActual() === "oculto") return; inyectarCSS();
    cont = document.createElement("div"); cont.id = "pinCap"; cont.setAttribute("aria-hidden", "true"); canvas = document.createElement("canvas"); cont.appendChild(canvas);
    let mo = null; const esp = espActual();
    if (estiloActual() === "3d" && !TIENE3D[esp] && !S.aviso) S.aviso = "Todavía no hay modelo 3D de " + NOMBRES[esp] + ": se muestran pixelados.";
    if (usa3D()) { try { mo = crearMotor3D(); } catch (e) { S.aviso = "Este navegador no tiene WebGL, por eso se usan modelos pixelados."; S.sin3d = true; canvas = document.createElement("canvas"); cont.innerHTML = ""; cont.appendChild(canvas); } }
    if (!mo) mo = crearMotorPixel(esp);
    esc = mo; aplicarTam(); S.pos = reposo(); document.body.appendChild(cont); S.montado = true; S.est.reducido = reducido(); if (S.ocultoRol) cont.style.display = "none";
    estado("Mascotas activas: " + NOMBRES[esp] + (usa3D() ? " en 3D" : " pixeladas") + (S.aviso ? ". " + S.aviso : "")); if (S.aviso) console.warn("[mascotas] " + S.aviso); PIN.tema();
    tPrev = ahora(); raf = requestAnimationFrame(bucle);
  }
  function detener() { cancelAnimationFrame(raf); ocultarGlobo(); if (cont) cont.remove(); if (esc && esc.dispose) esc.dispose(); esc = null; S.montado = false; }

  function bucle(ms) {
    raf = requestAnimationFrame(bucle); if (document.hidden || !esc) return;
    const dt = Math.min((ms - tPrev) / 1000, .05); tPrev = ms; tReloj += dt; const e = S.est, red = e.reducido, m = modoActual();
    let tx, ty; const r = reposo(), p = S.ptr, reciente = p.t && ahora() - p.t < 8000;
    if (m === "seguir" && reciente && !red) { if (S.tactil) { tx = clamp(p.x - S.W / 2, 0, innerWidth - S.W); ty = clamp(p.y - S.H - 36, 0, innerHeight - S.H); } /* en el móvil se colocan encima del dedo */ else { tx = clamp(p.x - S.W / 2 + 120, 0, innerWidth - S.W); ty = clamp(p.y - S.H + 70, 0, innerHeight - S.H); } } else { tx = r.x; ty = r.y; }
    const dx = tx - S.pos.x, dy = ty - S.pos.y, dist = Math.hypot(dx, dy);
    if (red) { S.pos.x = tx; S.pos.y = ty; e.vel = 0; e.dir = 0; }
    else { const v = Math.min(dist * 3, 260); if (dist > 1) { S.pos.x += dx / dist * v * dt; S.pos.y += dy / dist * v * dt; } e.vel = lerp(e.vel, dist > 6 ? v : 0, .2); e.dir = Math.abs(dx) > Math.abs(dy) * .5 && dist > 6 ? Math.sign(dx) : 0; }
    if (p.t) { e.px = clamp((p.x - (S.pos.x + S.W / 2)) / (innerWidth * .35), -1, 1); e.py = clamp((p.y - (S.pos.y + S.H * .4)) / (innerHeight * .35), -1, 1); } else { e.px = 0; e.py = 0; } /* sin cursor conocido: mirar al frente */
    e.saludo = Math.max(0, e.saludo - dt / 1.6); e.salto = Math.max(0, e.salto - dt / .7);
    cont.style.transform = `translate3d(${S.pos.x.toFixed(1)}px,${S.pos.y.toFixed(1)}px,0)`;
    if (S.pendiente) { const t = ahora() - S.pendiente.t0, llego = m === "seguir" && !red ? (dist < 50 && e.vel < 25) : t > 450;
      if (llego || t > 3500) { decir(S.pendiente.clave); S.pendiente = null; e.saludo = 1; e.salto = 1; } }
    if (S.globo) { S.globo.el.style.marginLeft = (S.pos.x - S.globo.x0).toFixed(1) + "px"; S.globo.el.style.marginTop = (S.pos.y - S.globo.y0).toFixed(1) + "px"; } /* el globo acompaña al grupo */
    esc.update(dt, tReloj, e); esc.dibujar();
  }

  /* ---- API pública ---- */
  const PIN = window.PIN = {
    formas, TIPOS, FRASES, _crearEscena: crearEscena, _svgGlobo: svgGlobo, _S: S, _sprite: sprite, PAL,
    tab(v) { if (!S.montado || S.ocultoRol || modoActual() === "oculto") return; ocultarGlobo(); S.pendiente = { clave: FRASES[v] ? v : "inicio", t0: ahora() }; if (modoActual() === "seguir" && !S.ptr.t) S.ptr.t = ahora() - 7000; },
    evento(n) { if (n === "riesgo") { PIN.silencio(20000); ocultarGlobo(); } else if (S.montado && !S.ocultoRol) { S.pendiente = { clave: n, t0: ahora() - 3000 }; } },
    silencio(ms) { S.silencioHasta = ahora() + ms; },
    sesion(s) { S.ocultoRol = !!(s && s.rol === "psicologa"); if (cont) cont.style.display = S.ocultoRol ? "none" : ""; if (S.ocultoRol) ocultarGlobo(); else if (!s) setTimeout(() => PIN.tab("login"), 1200); },
    mascota(v, noGuardar) { S.aviso = noGuardar ? S.aviso : ""; S.sin3d = false; S.masc = v; if (!noGuardar) lset("emoti_masc", v); const sel = document.getElementById("mascSel"); if (sel) sel.value = v; if (S.montado) detener(); iniciar(); },
    estilo(v) { S.aviso = ""; S.sin3d = false; S.estilo = v; lset("emoti_masc_e", v); const sel = document.getElementById("mascEst"); if (sel) sel.value = v; if (S.montado) detener(); iniciar(); },
    rincon(v) { S.rin = v; lset("emoti_masc_r", v); if (S.montado && !(S.ptr.t && ahora() - S.ptr.t < 8000)) S.pos = reposo(); },
    tamano(v) { S.tam = v; lset("emoti_masc_t", v); const sel = document.getElementById("mascTam"); if (sel) sel.value = v; if (S.montado) detener(); iniciar(); },
    tema() { if (!esc) return; const a = getComputedStyle(document.body).getPropertyValue("--acc").trim(); if (a) { try { esc.luzBorde(a); } catch (e) { } } },
    modo(m) { S.modo = m; lset("emoti_ping", m); const sel = document.getElementById("pingSel"); if (sel) sel.value = m; if (m === "oculto") detener(); else if (!S.montado) iniciar(); }
  };
  function aplicarTema() { PIN.tema(); }

  function iniciar() {
    if (modoActual() === "oculto" || S.montado) return;
    if (!usa3D()) return montar();
    cargarThree().then(t => { THREE_ = t; montar(); }).catch(() => { S.aviso = "No se encontró three.min.js junto a la página (debe estar dentro de la carpeta web), por eso se usan los pingüinos pixelados."; S.masc = "pinguinopx"; montar(); });
  }
  function arrancar() {
    const sel = document.getElementById("pingSel"); if (sel) { sel.value = modoActual(); sel.onchange = e => PIN.modo(e.target.value); }
    S.tactil = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
    const mover = e => { S.ptr.x = e.clientX; S.ptr.y = e.clientY; S.ptr.t = ahora(); if (e.pointerType === "touch") S.tactil = true; };
    addEventListener("touchmove", e => { const t = e.touches && e.touches[0]; if (t) { S.ptr.x = t.clientX; S.ptr.y = t.clientY; S.ptr.t = ahora(); S.tactil = true; } }, { passive: true });
    addEventListener("pointermove", mover, { passive: true }); addEventListener("pointerdown", e => { mover(e); if (S.globo) ocultarGlobo(); }, { passive: true });
    let tr; addEventListener("resize", () => { clearTimeout(tr); tr = setTimeout(() => { if (S.montado && esc) esc.redimensionar(); }, 250); });
    const ms = document.getElementById("mascSel"), me = document.getElementById("mascEst"), mr = document.getElementById("mascRin"), mt = document.getElementById("mascTam");
    if (ms) { ms.value = espActual(); ms.onchange = e => PIN.mascota(e.target.value); } if (me) { me.value = estiloActual(); me.onchange = e => PIN.estilo(e.target.value); }
    if (mr) { mr.value = rinconDer() ? "der" : "izq"; mr.onchange = e => PIN.rincon(e.target.value); } if (mt) { mt.value = tamActual(); mt.onchange = e => PIN.tamano(e.target.value); }
    (window.requestIdleCallback || (f => setTimeout(f, 700)))(iniciar);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar); else arrancar();
})();
