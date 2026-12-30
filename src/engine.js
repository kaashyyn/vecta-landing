/* Движок страницы: последовательность частей из parts.js.
 *
 * Часть — модуль без побочных действий:
 *   id      — совпадает с data-part секции в index.html;
 *   steps(n, red, mobile, {stats}) → [{ L, from, to, spread, lift, fall, loose, delay(i, r) }]
 *             L — расстановка {p,q,s,used}, к которой масса приходит на отрезке from…to прогресса части.
 *             Незанятые (used = 0) прячутся. L.live[i] = 1 и L.at(i, время, o[9]) — пластина движется сама. L.occ — своё затенение 0…1.
 *             L.shear — скос пластины, L.angle — поворот вокруг своей оси X (волна), меняется извне и не будит пластину.
 *             L.shade(i) — сила затенения соседями 0…1. loose — рыхлая масса со столкновениями, fall — падение вместо дуги.
 *             noFlip — под курсором не переворачивать, quiet — в собранном виде не отвечать на курсор вовсе.
 *             keep — первые keep пластин не летят, а сразу принадлежат новой расстановке; out — направления, по которым остальные сначала отходят.
 *             from может быть меньше 0: сборка начинается ещё в предыдущей части. Шаги всей страницы идут по порядку и не перекрываются.
 *             L.columns [{ month, kind, value, x, y, z }] и L.base — подписи значений и месяцев в main.js; без них подписей нет.
 *   text: [a, b] — необязательно: ход части, на котором виден её HTML-текст; a может быть меньше 0. По умолчанию вся часть.
 *   camera(t, env) → { p, q, fov, shift:[x,y], focus, bg, fog?, clear?, parallax?, glaze?, near?, light?, inside?, beam?, group?, push?, hole?, ceil?, lift?, low? }, t = 0…1, env = { aspect, mobile, W, H, slot, lag, from }.
 *             Вместо функции можно массив ключей с полем t. bg: 0 — графит, 1 — светлая студия.
 *             clear: 1 — летящие пластины обходят поле текста. slot — рамка логотипа подвала на экране, px. from — конец предыдущей части, lag — сглаженный курсор.
 *             glaze: 0…1 — изнанка белых пластин из графитовой становится красной.
 *             near — ближняя плоскость, light {p, size} — центр и охват тени, inside 0…1 — камера внутри ленты, beam {x, y, k} — свет в конце.
 *             group {p, q, eye, open, inside} — поза группы: расстановки с L.group(o, eye, inside, fold) заданы в её координатах.
 *             push: 0…1 — поле текста освобождают и стоящие пластины группы, а ближние к камере мельчают и расступаются.
 *             hole [rx, ry, k] — свободный овал в центре кадра под заголовок, доли половины экрана; ceil — верх кадра, выше которого пластины не летят (−1…1).
 *             lift: 0…1 — поле текста освобождают и пластины прошлой расстановки, которые ещё не взлетели; low: 1 — поле занимает всю высоту до низа кадра.
 *   stillAt(t) — вместо still, если в режиме без движения части нужны два кадра.
 *   frame({ t, time, landing, at, slot }) — необязательно: вызывается каждый кадр до камеры, пока идёт часть.
 *   objects({ stats, mobile, N, red }) → { object, update(t, instant) } — необязательно: свои предметы сцены; update каждый кадр, true — обновить тени.
 *   lead, blend — камера сводится от предыдущей части на отрезке [начало − lead, начало + blend]. Если концы совпадают, оба 0.
 *   filters — четыре значения прогресса, на которых загораются фильтры. still — кадр для режима без движения. */
import { WebGLRenderer, Scene, PerspectiveCamera, InstancedMesh, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, DirectionalLight, PMREMGenerator, Mesh, BoxGeometry, BackSide, Color, InstancedBufferAttribute, DynamicDrawUsage, Vector2, Vector3, Quaternion, NeutralToneMapping, PCFShadowMap, WebGLRenderTarget, HalfFloatType, DepthTexture, ShaderMaterial, PlaneGeometry, OrthographicCamera, NoBlending } from "three";
import { tileGeometry } from "./tile.js";
import { createSim } from "./sim.js";
import { beamRadius } from "./tunnel/ribbon.js";
import { clamp, ease, mix, rng } from "./kit.js";

/** Студия для отражений: мягкие панели вместо HDR-файла. */
function studio(renderer) {
  const s = new Scene(), box = new BoxGeometry(), room = new Mesh(box, new MeshBasicMaterial({ color: new Color(0.035, 0.042, 0.05), side: BackSide })); room.scale.setScalar(20); s.add(room);
  const panel = (x, y, z, w, h, d, c) => { const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(...c) })); m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); };
  panel(0, 9, 1, 11, 0.2, 7, [5, 5, 5.1]); panel(9, 3, 4, 0.2, 9, 3, [5.5, 5.4, 5.2]); panel(-9, 1, 2, 0.2, 7, 1.2, [3, 3.3, 3.7]); panel(-4, 5, 9, 5, 2.4, 0.2, [2.4, 2.4, 2.5]); panel(4, -2, -9, 9, 3, 0.2, [1.4, 0.3, 0.32]);
  const g = new PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture; g.dispose(); return t;
}
const DARK = { x: 0.5, y: 0.5, k: 0 }, qa = new Quaternion(), qb = new Quaternion();
function mixCamera(a, b, k) {
  qa.fromArray(a.q); qb.fromArray(b.q); qa.slerp(qb, k); const v = (n, d = 0) => mix(a[n] ?? d, b[n] ?? d, k);
  const fov = v("fov", 30);
  return { p: a.p.map((x, i) => mix(x, b.p[i], k)), q: qa.toArray(), fov, near: v("near", 0.1), inside: v("inside"), push: v("push"), lift: v("lift"), low: v("low"), hole: b.hole ?? a.hole, ceil: b.ceil ?? a.ceil, group: b.group ?? a.group, beam: { ...(b.beam ?? a.beam ?? DARK), k: mix(a.beam?.k ?? 0, b.beam?.k ?? 0, k) }, light: { p: [0, 1, 2].map((i) => mix(a.light?.p[i] ?? 0, b.light?.p[i] ?? 0, k)), size: mix(a.light?.size ?? 12, b.light?.size ?? 12, k) }, shift: [mix(a.shift?.[0] ?? 0, b.shift?.[0] ?? 0, k), mix(a.shift?.[1] ?? 0, b.shift?.[1] ?? 0, k)], focus: v("focus", 20), bg: v("bg"), clear: v("clear"), parallax: v("parallax", 1), glaze: v("glaze"), fog: [mix(a.fog?.[0] ?? a.focus + 5, b.fog?.[0] ?? b.focus + 5, k), mix(a.fog?.[1] ?? a.focus + 17, b.fog?.[1] ?? b.focus + 17, k)] };
}
function cameraOf(part, t, env) {
  if (typeof part.camera === "function") return part.camera(t, env);
  const K = part.camera; let i = 1; while (i < K.length - 1 && t > K[i].t) i++; return mixCamera(K[i - 1], K[i], ease(clamp((t - K[i - 1].t) / (K[i].t - K[i - 1].t))));
}

export function createEngine(canvas, parts, { stats, mobile, dof }) {
  const red = stats.ad.reduce((a, v) => a + Math.round((v ?? 0) * 100), 0), N = mobile ? 1700 : 4000;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !dof, powerPreference: "high-performance" });
  renderer.setClearColor(0, 0); renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.3; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.1, 120); scene.environment = studio(renderer); scene.environmentIntensity = 0.62;
  const key = new DirectionalLight(0xfff6ee, 2.7); key.position.set(6, 13, 10); key.castShadow = true; key.shadow.mapSize.setScalar(mobile ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10, near: 1, far: 40 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 3; scene.add(key, key.target);
  const ahead = new DirectionalLight(0xffffff, 0); ahead.position.set(0, 0.6, -10); scene.add(ahead); // свет из конца тоннеля
  const fog = { value: new Vector2(24, 40) }, glaze = { value: 0 }, soft = { value: 0 }, Material = mobile ? MeshStandardMaterial : MeshPhysicalMaterial, material = new Material({ color: 0xffffff, roughness: 0.3, ...(mobile ? {} : { clearcoat: 0.5, clearcoatRoughness: 0.12 }) });
  material.blending = NoBlending;
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uFog = fog; sh.uniforms.uWord = glaze; sh.uniforms.uSoft = soft;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aSide; attribute float aTone; attribute float aOcc; varying float vSide; varying float vTone; varying float vOcc;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSide=aSide; vTone=aTone; vOcc=aOcc;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec2 uFog; uniform float uWord,uSoft; varying float vSide; varying float vTone; varying float vOcc;")
      // лицо: фарфор или красная эмаль; изнанка: матовый графит
      .replace("#include <color_fragment>", "vec3 face=vTone>1.5?vec3(.27,.007,.015):vec3(.80,.80,.79)*(.9+.1*vTone); vec3 back=vTone>1.5?vec3(.10,.008,.013):mix(vec3(.020,.026,.031),vec3(.33,.009,.019),uWord); diffuseColor.rgb=mix(back,face,step(.5,vSide));")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(mix(.46,.26,uWord),vTone>1.5?.24:.32,step(.5,vSide))+uSoft*(vTone>1.5?.3:.14);")
      .replace("#include <opaque_fragment>", "outgoingLight*=vOcc*(1.+.38*uWord*step(vTone,1.5)*step(.5,vSide));\n#include <opaque_fragment>")
      .replace("#include <dithering_fragment>", "float f=1.-smoothstep(uFog.x,uFog.y,vViewPosition.z); gl_FragColor=vec4(gl_FragColor.rgb*f,f);");
  };
  const geo = tileGeometry(), tone = new Float32Array(N), occ = new Float32Array(N).fill(1), rand = rng(5); for (let i = 0; i < N; i++) tone[i] = i < red ? 2 : rand();
  geo.setAttribute("aTone", new InstancedBufferAttribute(tone, 1)); const occAttr = new InstancedBufferAttribute(occ, 1); occAttr.setUsage(DynamicDrawUsage); geo.setAttribute("aOcc", occAttr);
  const mesh = new InstancedMesh(geo, material, N); mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  const caster = new InstancedMesh(tileGeometry(true), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), N); caster.instanceMatrix = mesh.instanceMatrix; caster.castShadow = true; caster.frustumCulled = false; scene.add(caster);

  const steps = parts.flatMap((part, k) => part.steps(N, red, mobile, { stats }).map((s) => ({ from: 0, to: 0.5, spread: 0.5, lift: 0.8, ...s, g0: k + (s.from ?? 0), g1: k + (s.to ?? 0.5) })));
  const extras = parts.flatMap((part, k) => { const o = part.objects?.({ stats, mobile, N, red }); if (!o) return []; scene.add(o.object); return [{ ...o, k }]; }); // предметы части помимо пластин
  steps[0].g0 = steps[0].g1 = 0; const sim = createSim(N, red, steps, mesh.instanceMatrix.array, occ);

  // ---------- камера
  let moving = 1, W = 1, H = 1, bg = 0, focus = 20, beam = DARK; const env = { aspect: 1, mobile, W: 1, H: 1, slot: { x: 0, y: 0, w: 1, h: 1 }, lag: new Vector2(), from: null }, lag = env.lag, mouse = new Vector2(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), v = new Vector3();
  const cam = { p: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1], tx: 1, ty: 1, ox: 0, oy: 0, clear: 0, edgeX: 0.05, edgeY: mobile ? 0.08 : 9 }, ray = { o: [0, 0, 0], d: [0, 0, -1], power: 0 };
  function sample(g) { const k = Math.min(parts.length - 1, Math.floor(g)), t = clamp(g - k), part = parts[k]; env.from = k ? cameraOf(parts[k - 1], 1, env) : null; const here = cameraOf(part, t, env); const next = parts[k + 1], b = part.blend ?? 0, l = part.lead ?? 0;
    if (k && t < b) return seam(cameraOf(parts[k - 1], 1, env), here, (t + l) / (b + l));
    if (next?.lead && t > 1 - next.lead) return seam(here, cameraOf(next, 0, env), (t - 1 + next.lead) / (next.lead + (next.blend ?? 0)));
    return here; }
  // Фон переключается быстро: на среднем сером не читается ни белый, ни тёмный текст.
  function seam(a, b, s) { const c = mixCamera(a, b, ease(clamp(s))); c.bg = mix(a.bg ?? 0, b.bg ?? 0, ease(clamp((s - 0.4) * 5))); return c; }
  function aim(g, glide) {
    for (const o of extras) if (o.update(g - o.k, glide === 1)) moving = 1;
    const c = sample(g), look = c.focus * 0.1 * (c.parallax ?? 1), tan = Math.tan((c.fov * Math.PI) / 360); lag.lerp(mouse, glide); bg = c.bg ?? 0; focus = c.focus; glaze.value = c.glaze ?? 0;
    const inside = c.inside ?? 0, size = c.light?.size ?? 12, at = c.light?.p ?? [0, 0, 0], sc = key.shadow.camera; beam = c.beam ?? DARK; soft.value = inside; if (!mobile) material.clearcoat = 0.5 - 0.42 * inside; ahead.intensity = 2.2 * beam.k * inside; scene.environmentIntensity = 0.62 + 0.3 * beam.k * inside;
    key.target.position.fromArray(at); key.position.set(6 + at[0], 13 + at[1], 10 + at[2]); key.target.updateMatrixWorld(); if (Math.abs(sc.right - size) > 0.01) { sc.left = -size; sc.right = size; sc.top = size * 0.84; sc.bottom = -size * 0.84; sc.updateProjectionMatrix(); moving = 1; }
    camera.near = c.near ?? 0.1; cam.inside = inside; cam.push = c.push ?? 0; cam.hole = c.hole; cam.lift = c.lift ?? 0; cam.low = c.low ?? 0; cam.edgeY = c.ceil ?? (mobile ? 0.08 : 9); if (c.group) cam.group = c.group;
    camera.fov = c.fov; camera.quaternion.fromArray(c.q); X.set(1, 0, 0).applyQuaternion(camera.quaternion); Y.set(0, 1, 0).applyQuaternion(camera.quaternion); Z.set(0, 0, -1).applyQuaternion(camera.quaternion);
    camera.position.fromArray(c.p); if (look && (lag.x || lag.y)) { v.copy(camera.position).addScaledVector(Z, focus); camera.position.addScaledVector(X, lag.x * look).addScaledVector(Y, -lag.y * look * 0.5); camera.up.copy(Y); camera.lookAt(v); camera.up.set(0, 1, 0); X.set(1, 0, 0).applyQuaternion(camera.quaternion); Y.set(0, 1, 0).applyQuaternion(camera.quaternion); Z.set(0, 0, -1).applyQuaternion(camera.quaternion); }
    const [sx, sy] = c.shift ?? [0, 0]; camera.setViewOffset(W, H, -sx * W, -sy * H, W, H); camera.updateMatrixWorld(); fog.value.set(c.fog?.[0] ?? focus + 5, c.fog?.[1] ?? focus + 17);
    camera.position.toArray(cam.p); X.toArray(cam.r); Y.toArray(cam.u); Z.toArray(cam.f); cam.ty = tan; cam.tx = tan * (W / H); cam.ox = sx * 2; cam.oy = -sy * 2; cam.clear = c.clear ?? 0;
    if (ray.power > 0.001) { v.set(mouse.x, -mouse.y, 0.5).unproject(camera).sub(camera.position).normalize(); v.toArray(ray.d); camera.position.toArray(ray.o); }
    if (post) { post.uniforms.lens.value = Math.min(1.2, 0.268 / tan); post.uniforms.range.value.x = camera.near; post.uniforms.cap.value = mix(9, 0.8, clamp(inside * 1.5)); post.uniforms.glow.value = beam.k > 0 ? bg : 0; post.uniforms.sun.value.set(beam.x, 1 - beam.y, beam.k > 0 && inside + bg > 0 && c.beam ? beamRadius(beam.k) * 0.6 * (1 - ease(clamp((bg - 0.9) * 10))) : 0); }
  }

  // ---------- глубина резкости одним проходом
  let target, post, screen, eye, useDof = dof;
  if (dof) {
    target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }); target.depthTexture = new DepthTexture(4, 4);
    post = new ShaderMaterial({ blending: NoBlending, depthTest: false, depthWrite: false, uniforms: { c: { value: target.texture }, z: { value: target.depthTexture }, px: { value: new Vector2() }, focus: { value: 20 }, range: { value: new Vector2(0.1, 120) }, lens: { value: 1 }, glow: { value: 0 }, cap: { value: 9 }, sun: { value: new Vector3() } },
      vertexShader: "varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 u; uniform sampler2D c,z; uniform vec2 px,range; uniform float focus,lens,glow,cap; uniform vec3 sun;
        float depth(vec2 p){float d=texture2D(z,p).r; return range.x*range.y/(range.y-d*(range.y-range.x));}
        float coc(float d){float k=(d-focus)/d; return clamp(abs(k)*(k<0.?26.:30.)*lens-1.6,0.,11.);}
        void main(){vec2 e=px*.7; float d0=min(min(depth(u),min(depth(u+vec2(e.x,0.)),depth(u-vec2(e.x,0.)))),min(depth(u+vec2(0.,e.y)),depth(u-vec2(0.,e.y)))),r0=coc(d0); vec4 sum=texture2D(c,u)*.05; float w=.05; 
          for(int i=1;i<56;i++){float f=float(i),r=f/56.*11.,a=f*2.39996; vec2 p=u+vec2(cos(a),sin(a))*r*px; float d=depth(p),k=coc(d); if(d>d0)k=min(k,r0*1.5); float m=smoothstep(r-1.5,r+1.5,k)*f/56.; vec4 v=texture2D(c,p); sum+=vec4(min(v.rgb,vec3(cap)),v.a)*m; w+=m;}
          vec4 s=sum/w; if(sun.z>.001){float open=0.; for(int i=0;i<30;i++){float f=(float(i)+.5)/30.,a=float(i)*2.39996; vec2 q=u+vec2(cos(a),sin(a))*sqrt(f)*60.*px; open+=1.-texture2D(c,q).a;} open/=30.; vec2 g=(u-sun.xy)*vec2(px.y/px.x,1.); float k=max(glow,exp(-dot(g,g)/max(sun.z*sun.z,1e-4))); s.rgb+=.34*open*open*k*s.a;} // ореол света на кромках
          gl_FragColor=vec4(s.rgb/max(s.a,1e-3),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5; gl_FragColor=vec4((gl_FragColor.rgb+g*.012)*s.a,s.a);}` });
    screen = new Scene(); const quad = new Mesh(new PlaneGeometry(2, 2), post); quad.frustumCulled = false; screen.add(quad); eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
    return {
    N, red, mouse, ray, env, sim, chart: steps.find((s) => s.L.columns)?.L, get bg() { return bg; }, get beam() { return beam; },
    resize(w, h, dpr) { W = env.W = w; H = env.H = h; camera.aspect = env.aspect = w / h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); if (dof) { target.setSize(Math.round(w * dpr), Math.round(h * dpr)); post.uniforms.px.value.set(1 / w, 1 / h); } moving = 1; },
    frame(g, time, landing, at) { const k = Math.min(parts.length - 1, Math.floor(g)); parts[k].frame?.({ t: g - k, time, landing, at, slot: env.slot }); }, aim, step(dt, g, t) { moving = Math.max(moving, sim.step(dt, g, t, cam, ray)); }, snap(g, t) { sim.snap(g, t, cam.group); moving = 1; }, dropDof() { useDof = false; },
    project(x, y, z) { v.set(x, y, z).project(camera); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; },
    /** Один скрытый кадр со всеми предметами: шейдеры собираются до показа, а не посреди прокрутки. */
    warm() { const was = []; for (const o of extras) o.object.traverse((n) => { was.push([n, n.visible, n.frustumCulled]); n.visible = true; n.frustumCulled = false; }); renderer.shadowMap.needsUpdate = true; this.render(); for (const [n, v, f] of was) { n.visible = v; n.frustumCulled = f; } moving = 1; },
    render() {
      if (moving) { mesh.instanceMatrix.needsUpdate = occAttr.needsUpdate = true; renderer.shadowMap.needsUpdate = true; moving = 0; } // стоящая масса не пересылается и не отбрасывает тени заново
      if (useDof) { post.uniforms.focus.value = focus; renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(screen, eye); } else renderer.render(scene, camera);
    },
  };
}
