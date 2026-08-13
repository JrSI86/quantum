/* Coerência — interações + cenas 3D (Three.js r128 UMD) */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobile = window.matchMedia('(max-width: 768px)').matches;

  /* ============ scroll reveal ============ */
  var revealed = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealed.forEach(function (el) { io.observe(el); });
  } else {
    revealed.forEach(function (el) { el.classList.add('in'); });
  }

  /* ============ contadores ============ */
  function formatPtBR(value, decimals) {
    var fixed = value.toFixed(decimals);
    var parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return decimals > 0 ? parts[0] + ',' + parts[1] : parts[0];
  }

  function animateCounter(el) {
    var target = parseFloat(el.getAttribute('data-target'));
    var decimals = parseInt(el.getAttribute('data-decimals'), 10) || 0;
    if (reduceMotion) { el.textContent = formatPtBR(target, decimals); return; }
    var dur = 1500;
    var t0 = null;
    function step(t) {
      if (!t0) t0 = t;
      var p = Math.min((t - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = formatPtBR(target * eased, decimals);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  var counters = document.querySelectorAll('.cnum');
  if ('IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          animateCounter(e.target);
          cio.unobserve(e.target);
        }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { cio.observe(el); });
  } else {
    counters.forEach(animateCounter);
  }

  /* ============ desenho do circuito + barras de coerência ============ */
  var drawTargets = [document.getElementById('circuitSvg'), document.querySelector('.coh-panel')];
  if ('IntersectionObserver' in window && !reduceMotion) {
    var dio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('draw');
          dio.unobserve(e.target);
        }
      });
    }, { threshold: 0.35 });
    drawTargets.forEach(function (el) { if (el) dio.observe(el); });
  } else {
    drawTargets.forEach(function (el) { if (el) el.classList.add('draw'); });
  }

  /* ============ WebGL helpers ============ */
  function webglAvailable() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext &&
        (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  var BG = 0x070b14;
  var ACCENT = 0x6fdccb;
  var STEEL = 0x2a4468;

  var threeOk = (typeof THREE !== 'undefined') && webglAvailable();

  /* ============================================================
     Esfera de Bloch — hero
     ============================================================ */
  (function blochScene() {
    var host = document.getElementById('heroVisual');
    if (!host) return;
    if (!threeOk) { document.body.classList.add('no-webgl'); return; }

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      document.body.classList.add('no-webgl');
      return;
    }

    var PARTICLES = isMobile ? 700 : 2000;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(BG, 0);
    host.appendChild(renderer.domElement);
    var canvas = renderer.domElement;

    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(BG, 0.055);

    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
    camera.position.set(0, 0.25, isMobile ? 9.6 : 7.6);

    var root = new THREE.Group();
    scene.add(root);

    var R = 2.05;

    /* --- esfera wireframe --- */
    var sphereGeo = new THREE.SphereGeometry(R, 28, 18);
    var wire = new THREE.LineSegments(
      new THREE.WireframeGeometry(sphereGeo),
      new THREE.LineBasicMaterial({ color: STEEL, transparent: true, opacity: 0.22 })
    );
    root.add(wire);

    /* --- equador destacado + brilho --- */
    function circlePoints(radius, segments) {
      var pts = [];
      for (var i = 0; i <= segments; i++) {
        var a = (i / segments) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
      }
      return pts;
    }
    var equator = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(circlePoints(R, 96)),
      new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.4 })
    );
    root.add(equator);

    // halo fino do equador (torus aditivo, bem discreto)
    var eqGlow = new THREE.Mesh(
      new THREE.TorusGeometry(R, 0.028, 8, 96),
      new THREE.MeshBasicMaterial({
        color: ACCENT, transparent: true, opacity: 0.1,
        blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    eqGlow.rotation.x = Math.PI / 2;
    root.add(eqGlow);

    /* --- anéis orbitais externos --- */
    var ringSpecs = [
      { r: R * 1.28, rx: 1.18, rz: 0.22, op: 0.42, col: STEEL },
      { r: R * 1.46, rx: 1.38, rz: -0.35, op: 0.32, col: STEEL },
      { r: R * 1.62, rx: 0.95, rz: 0.55, op: 0.28, col: ACCENT }
    ];
    var rings = [];
    ringSpecs.forEach(function (s) {
      var ring = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(circlePoints(s.r, 128)),
        new THREE.LineBasicMaterial({ color: s.col, transparent: true, opacity: s.op })
      );
      ring.rotation.x = s.rx;
      ring.rotation.z = s.rz;
      root.add(ring);
      rings.push(ring);
    });

    /* --- vetor de estado (Bloch) --- */
    var THETA = 1.02; // colatitude fixa
    var vecGeo = new THREE.BufferGeometry();
    vecGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    var stateVec = new THREE.Line(vecGeo, new THREE.LineBasicMaterial({
      color: ACCENT, transparent: true, opacity: 0.9
    }));
    root.add(stateVec);

    var tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 12),
      new THREE.MeshBasicMaterial({ color: ACCENT })
    );
    root.add(tip);

    var tipGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 12),
      new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.22 })
    );
    root.add(tipGlow);

    /* trilha do vetor precessando (cauda que esmaece) */
    var TRAIL_N = 110;
    var trailPos = new Float32Array(TRAIL_N * 3);
    var trailCol = new Float32Array(TRAIL_N * 3);
    var trailColor = new THREE.Color(ACCENT);
    for (var ti = 0; ti < TRAIL_N; ti++) {
      var f = Math.pow(ti / (TRAIL_N - 1), 1.6) * 0.85; // 0 (cauda) → 0.85 (ponta)
      trailCol[ti * 3] = trailColor.r * f;
      trailCol[ti * 3 + 1] = trailColor.g * f;
      trailCol[ti * 3 + 2] = trailColor.b * f;
    }
    var trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
    var trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    root.add(trail);
    var trailSeeded = false;

    /* trajetória de precessão (latitude do vetor) */
    var precRadius = Math.sin(THETA) * R;
    var precY = Math.cos(THETA) * R;
    var precession = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(circlePoints(precRadius, 96)),
      new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.18 })
    );
    precession.position.y = precY;
    root.add(precession);

    /* --- sprites de texto (polos + glifos de fundo) --- */
    function makeLabel(text, rgba, px) {
      var cnv = document.createElement('canvas');
      cnv.width = 256; cnv.height = 128;
      var ctx = cnv.getContext('2d');
      ctx.font = '500 ' + (px || 80) + 'px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba || 'rgba(139,153,176,0.95)';
      ctx.fillText(text, 128, 68);
      var tex = new THREE.CanvasTexture(cnv);
      tex.minFilter = THREE.LinearFilter;
      var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false });
      var sprite = new THREE.Sprite(mat);
      sprite.scale.set(0.72, 0.36, 1);
      return sprite;
    }
    var label0 = makeLabel('|0⟩');
    label0.position.set(0, R + 0.42, 0);
    root.add(label0);
    var label1 = makeLabel('|1⟩');
    label1.position.set(0, -R - 0.42, 0);
    root.add(label1);

    /* camada de fundo: glifos bra-ket flutuando (parallax mais forte) */
    var glyphGroup = new THREE.Group();
    scene.add(glyphGroup);
    var glyphSpecs = [
      { t: '|+⟩', x: -3.4, y: 1.9, z: -4.6, s: 1.15, o: 0.14 },
      { t: '|−⟩', x: 3.1, y: -2.2, z: -5.2, s: 1.0, o: 0.12 },
      { t: '|ψ⟩', x: -2.6, y: -1.6, z: -3.8, s: 0.9, o: 0.16 },
      { t: '⟨φ|', x: 3.8, y: 2.4, z: -4.2, s: 0.85, o: 0.11 },
      { t: '|1⟩', x: 1.9, y: 3.0, z: -5.8, s: 1.05, o: 0.1 },
      { t: '|0⟩', x: -4.2, y: 0.2, z: -6.0, s: 1.2, o: 0.09 }
    ];
    var glyphs = [];
    glyphSpecs.forEach(function (g, i) {
      var s = makeLabel(g.t, 'rgba(139,153,176,0.9)');
      s.position.set(g.x, g.y, g.z);
      s.scale.set(0.72 * g.s, 0.36 * g.s, 1);
      s.material.opacity = g.o;
      s.userData = { baseY: g.y, phase: i * 1.7, speed: 0.25 + (i % 3) * 0.08 };
      glyphGroup.add(s);
      glyphs.push(s);
    });

    /* --- partículas em superposição (2 nuvens contrárias) --- */
    function makeCloud(count, rMin, rMax, flatten, color, size, opacity) {
      var pos = new Float32Array(count * 3);
      for (var i = 0; i < count; i++) {
        var u = Math.random() * 2 - 1;
        var phi = Math.random() * Math.PI * 2;
        var rr = rMin + Math.random() * (rMax - rMin);
        var sq = Math.sqrt(1 - u * u);
        pos[i * 3] = sq * Math.cos(phi) * rr;
        pos[i * 3 + 1] = u * rr * flatten;
        pos[i * 3 + 2] = sq * Math.sin(phi) * rr;
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      // vertex colors: base = cor da nuvem; aquecem perto do cursor
      var base = new THREE.Color(color);
      var col = new Float32Array(count * 3);
      for (var j = 0; j < count; j++) {
        col[j * 3] = base.r; col[j * 3 + 1] = base.g; col[j * 3 + 2] = base.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      var mat = new THREE.PointsMaterial({
        color: 0xffffff, size: size, sizeAttenuation: true,
        vertexColors: true,
        transparent: true, opacity: opacity,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      var pts = new THREE.Points(geo, mat);
      pts.userData.heat = new Float32Array(count);
      pts.userData.base = base;
      return pts;
    }

    // nuvem 1: casca colada na esfera
    var shell = makeCloud(Math.floor(PARTICLES * 0.55), R * 1.01, R * 1.12, 1, ACCENT, 0.032, 0.65);
    root.add(shell);
    // nuvem 2: cinturão orbital achatado, contra-rotação
    var belt = makeCloud(Math.ceil(PARTICLES * 0.45), R * 1.3, R * 1.75, 0.32, 0x9fb8dc, 0.027, 0.5);
    belt.rotation.z = 0.28;
    root.add(belt);

    var hotShell = new THREE.Color(0xd8fff5);
    var hotBelt = new THREE.Color(0xeaf4ff);

    /* --- interação: mouse-follow (lerp) + parallax --- */
    var targetRX = 0, targetRY = 0, curRX = 0, curRY = 0;
    var targetNX = 0, targetNY = 0, curNX = 0, curNY = 0;
    if (!reduceMotion) {
      window.addEventListener('mousemove', function (e) {
        var nx = (e.clientX / window.innerWidth) * 2 - 1;
        var ny = (e.clientY / window.innerHeight) * 2 - 1;
        targetRY = nx * 0.45;
        targetRX = ny * 0.28;
        targetNX = nx;
        targetNY = ny;
      }, { passive: true });
    }

    /* --- interação: drag para orbitar com inércia --- */
    var dragRX = 0, dragRY = 0;
    var velX = 0, velY = 0;
    var dragging = false, lastX = 0, lastY = 0;

    function clampDragX() {
      if (dragRX > 0.9) dragRX = 0.9;
      if (dragRX < -0.9) dragRX = -0.9;
    }

    if (!reduceMotion) {
      canvas.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        dragging = true;
        lastX = e.clientX; lastY = e.clientY;
        velX = 0; velY = 0;
        canvas.classList.add('dragging');
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      });

      canvas.addEventListener('pointermove', function (e) {
        // hover (NDC do canvas) — sempre
        var rect = canvas.getBoundingClientRect();
        mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        hovering = true;

        if (!dragging) return;
        var dx = e.clientX - lastX;
        var dy = e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
        dragRY += dx * 0.0055;
        dragRX += dy * 0.0035;
        clampDragX();
        velY = dx * 0.0055;
        velX = dy * 0.0035;
      });

      function endDrag() {
        dragging = false;
        canvas.classList.remove('dragging');
      }
      canvas.addEventListener('pointerup', endDrag);
      canvas.addEventListener('pointercancel', endDrag);
      canvas.addEventListener('pointerleave', function () {
        hovering = false;
        if (!dragging) canvas.classList.remove('dragging');
      });
    }

    /* --- hover: raio → ponto na esfera → partículas próximas aquecem --- */
    var mouseNDC = new THREE.Vector2(10, 10); // fora da tela
    var hovering = false;
    var anyHeat = false;
    var rayDir = new THREE.Vector3();
    var hoverWorld = new THREE.Vector3();
    var hoverLocal = new THREE.Vector3();
    var tmpV = new THREE.Vector3();

    function hoverPoint() {
      // raio da câmera pelo cursor; interseção com esfera (raio médio das nuvens)
      rayDir.set(mouseNDC.x, mouseNDC.y, 0.5).unproject(camera).sub(camera.position).normalize();
      tmpV.copy(root.position).sub(camera.position); // C - O
      var tca = tmpV.dot(rayDir);
      if (tca < 0) return false;
      var d2 = tmpV.lengthSq() - tca * tca;
      var rr = R * 1.15;
      if (d2 <= rr * rr) {
        var thc = Math.sqrt(rr * rr - d2);
        hoverWorld.copy(camera.position).addScaledVector(rayDir, tca - thc);
        return true;
      }
      // fora da esfera: ponto de maior aproximação (cinturão)
      if (d2 <= (R * 1.9) * (R * 1.9)) {
        hoverWorld.copy(camera.position).addScaledVector(rayDir, tca);
        return true;
      }
      return false;
    }

    function heatCloud(cloud, hot, radius, hasPoint) {
      var heat = cloud.userData.heat;
      var posAttr = cloud.geometry.attributes.position;
      var colAttr = cloud.geometry.attributes.color;
      var pos = posAttr.array, col = colAttr.array;
      var base = cloud.userData.base;
      var r2 = radius * radius;
      var lx = 0, ly = 0, lz = 0;
      if (hasPoint) {
        hoverLocal.copy(hoverWorld);
        cloud.worldToLocal(hoverLocal);
        lx = hoverLocal.x; ly = hoverLocal.y; lz = hoverLocal.z;
      }
      var live = false;
      for (var i = 0; i < heat.length; i++) {
        var h = heat[i] * 0.9;
        if (hasPoint) {
          var ddx = pos[i * 3] - lx, ddy = pos[i * 3 + 1] - ly, ddz = pos[i * 3 + 2] - lz;
          var dd = ddx * ddx + ddy * ddy + ddz * ddz;
          if (dd < r2) {
            var s = 1 - dd / r2;
            if (s > h) h = s;
          }
        }
        if (h < 0.004) h = 0;
        heat[i] = h;
        if (h > 0) live = true;
        col[i * 3] = base.r + (hot.r - base.r) * h;
        col[i * 3 + 1] = base.g + (hot.g - base.g) * h;
        col[i * 3 + 2] = base.b + (hot.b - base.b) * h;
      }
      colAttr.needsUpdate = true;
      return live;
    }

    /* --- resize --- */
    function resize() {
      var w = host.clientWidth || 1;
      var h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    /* --- loop --- */
    var clock = new THREE.Clock();
    var rafId = null;
    var running = false;
    var tipBoost = 0;
    var tipNDC = new THREE.Vector3();

    function frame() {
      rafId = requestAnimationFrame(frame);
      var t = clock.getElapsedTime();

      curRY += (targetRY - curRY) * 0.045;
      curRX += (targetRX - curRX) * 0.045;
      curNX += (targetNX - curNX) * 0.05;
      curNY += (targetNY - curNY) * 0.05;

      // inércia residual do drag
      if (!dragging) {
        dragRY += velY;
        dragRX += velX;
        clampDragX();
        velY *= 0.95;
        velX *= 0.95;
        if (Math.abs(velY) < 0.00002) velY = 0;
        if (Math.abs(velX) < 0.00002) velX = 0;
      }

      root.rotation.y = curRY + t * 0.06 + dragRY;
      root.rotation.x = curRX * 0.9 - 0.12 + dragRX;

      // parallax em camadas: glifos (fundo, contra), cinturão, esfera
      glyphGroup.position.x = -curNX * 0.85;
      glyphGroup.position.y = curNY * 0.55;
      root.position.x = curNX * 0.16;
      root.position.y = -curNY * 0.1;
      belt.position.x = curNX * 0.3;
      belt.position.y = -curNY * 0.18;

      for (var gi = 0; gi < glyphs.length; gi++) {
        var g = glyphs[gi];
        g.position.y = g.userData.baseY + Math.sin(t * g.userData.speed + g.userData.phase) * 0.22;
      }

      var pulse = 1 + Math.sin(t * 1.15) * 0.02;
      root.scale.setScalar(pulse);

      shell.rotation.y = t * 0.11;
      belt.rotation.y = -t * 0.07;
      rings[0].rotation.y = t * 0.05;
      rings[1].rotation.y = -t * 0.04;
      rings[2].rotation.y = t * 0.03;

      // precessão do vetor de estado
      var phi = t * 0.5;
      var vx = Math.sin(THETA) * Math.cos(phi) * R;
      var vy = Math.cos(THETA) * R;
      var vz = Math.sin(THETA) * Math.sin(phi) * R;
      var p = stateVec.geometry.attributes.position.array;
      p[3] = vx; p[4] = vy; p[5] = vz;
      stateVec.geometry.attributes.position.needsUpdate = true;
      tip.position.set(vx, vy, vz);
      tipGlow.position.set(vx, vy, vz);

      // trilha: desloca 1 ponto por frame
      if (!trailSeeded) {
        for (var si = 0; si < TRAIL_N; si++) {
          trailPos[si * 3] = vx; trailPos[si * 3 + 1] = vy; trailPos[si * 3 + 2] = vz;
        }
        trailSeeded = true;
      } else {
        trailPos.copyWithin(0, 3);
        trailPos[(TRAIL_N - 1) * 3] = vx;
        trailPos[(TRAIL_N - 1) * 3 + 1] = vy;
        trailPos[(TRAIL_N - 1) * 3 + 2] = vz;
      }
      trail.geometry.attributes.position.needsUpdate = true;

      // hover: aquece partículas próximas + destaca o vetor
      root.updateMatrixWorld();
      var hasPoint = hovering && hoverPoint();
      if (hasPoint || anyHeat) {
        var l1 = heatCloud(shell, hotShell, 0.72, hasPoint);
        var l2 = heatCloud(belt, hotBelt, 0.85, hasPoint);
        anyHeat = l1 || l2;
      }

      var boostTarget = 0;
      if (hovering) {
        tip.getWorldPosition(tmpV);
        tipNDC.copy(tmpV).project(camera);
        var ddx = (tipNDC.x - mouseNDC.x) * camera.aspect;
        var ddy = tipNDC.y - mouseNDC.y;
        if (ddx * ddx + ddy * ddy < 0.055) boostTarget = 1;
      }
      tipBoost += (boostTarget - tipBoost) * 0.1;
      tipGlow.scale.setScalar((1 + Math.sin(t * 2.3) * 0.25) * (1 + tipBoost * 1.5));
      tipGlow.material.opacity = 0.22 + tipBoost * 0.3;
      precession.material.opacity = 0.18 + tipBoost * 0.25;

      renderer.render(scene, camera);
    }

    function start() {
      if (running) return;
      running = true;
      clock.start();
      frame();
    }
    function stop() {
      if (!running) return;
      running = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      clock.stop();
    }

    var inView = true;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else if (!reduceMotion && inView) start();
    });
    if ('IntersectionObserver' in window && !reduceMotion) {
      var hio = new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        if (inView && !document.hidden) start(); else stop();
      }, { threshold: 0 });
      hio.observe(host);
    }

    // hook de depuração para o teste de drag (Playwright)
    window.__bloch = {
      dragY: function () { return dragRY; },
      rotY: function () { return root.rotation.y; }
    };

    if (reduceMotion) {
      // um frame estático, sem loop
      root.rotation.set(-0.12, 0.4, 0);
      var pp = stateVec.geometry.attributes.position.array;
      pp[3] = Math.sin(THETA) * R; pp[4] = Math.cos(THETA) * R; pp[5] = 0;
      stateVec.geometry.attributes.position.needsUpdate = true;
      tip.position.set(pp[3], pp[4], pp[5]);
      tipGlow.position.set(pp[3], pp[4], pp[5]);
      trail.visible = false;
      renderer.render(scene, camera);
    } else {
      start();
    }
  })();

  /* ============================================================
     Rede heavy-hexagonal do Garoa-127 — seção hardware
     ============================================================ */
  (function latticeScene() {
    var host = document.getElementById('latticeHost');
    if (!host || !threeOk) return;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { return; }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(BG, 0);
    host.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(BG, 0.05);

    var camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    camera.position.set(0, 3.4, 6.0);
    camera.lookAt(0, -0.35, 0);

    var tilt = new THREE.Group(); // reage ao mouse
    scene.add(tilt);
    var spin = new THREE.Group(); // rotação contínua no plano
    tilt.add(spin);

    /* geometria: 7 linhas × 15 qubits + 22 acopladores-qubit = 127 sítios */
    var COLS = 15, ROWS = 7;
    var DX = 0.72, DZ = 1.16;
    var rungCols = [[1, 5, 9, 13], [3, 7, 11], [1, 5, 9, 13], [3, 7, 11], [1, 5, 9, 13], [3, 7, 11, 13]];

    var sites = [];   // {x,z}
    var edges = [];   // pares de índices
    var rowIdx = [];
    var r, c;
    for (r = 0; r < ROWS; r++) {
      rowIdx.push([]);
      for (c = 0; c < COLS; c++) {
        rowIdx[r].push(sites.length);
        sites.push({ x: (c - (COLS - 1) / 2) * DX, z: (r - (ROWS - 1) / 2) * DZ });
        if (c > 0) edges.push([rowIdx[r][c - 1], rowIdx[r][c]]);
      }
    }
    for (r = 0; r < ROWS - 1; r++) {
      rungCols[r].forEach(function (cc) {
        var mid = sites.length;
        sites.push({
          x: (cc - (COLS - 1) / 2) * DX,
          z: (r - (ROWS - 1) / 2) * DZ + DZ / 2
        });
        edges.push([rowIdx[r][cc], mid]);
        edges.push([mid, rowIdx[r + 1][cc]]);
      });
    }
    var N = sites.length; // 127

    var pos = new Float32Array(N * 3);
    var col = new Float32Array(N * 3);
    var baseCol = new THREE.Color(0x4a6da0);
    var hotCol = new THREE.Color(ACCENT);
    for (var i = 0; i < N; i++) {
      pos[i * 3] = sites[i].x;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = sites[i].z;
      col[i * 3] = baseCol.r; col[i * 3 + 1] = baseCol.g; col[i * 3 + 2] = baseCol.b;
    }
    var ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    ptsGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var qubits = new THREE.Points(ptsGeo, new THREE.PointsMaterial({
      color: 0xffffff, vertexColors: true,
      size: 0.14, sizeAttenuation: true,
      transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    spin.add(qubits);

    var edgePos = new Float32Array(edges.length * 6);
    edges.forEach(function (e, k) {
      edgePos[k * 6] = sites[e[0]].x; edgePos[k * 6 + 1] = 0; edgePos[k * 6 + 2] = sites[e[0]].z;
      edgePos[k * 6 + 3] = sites[e[1]].x; edgePos[k * 6 + 4] = 0; edgePos[k * 6 + 5] = sites[e[1]].z;
    });
    var edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.BufferAttribute(edgePos, 3));
    var couplers = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({
      color: 0x35547e, transparent: true, opacity: 0.55
    }));
    spin.add(couplers);

    // plano-sombra sob a rede (dá leitura de "chip")
    var slab = new THREE.Mesh(
      new THREE.PlaneGeometry(COLS * DX + 1.2, ROWS * DZ + 1.2),
      new THREE.MeshBasicMaterial({ color: 0x0c1322, transparent: true, opacity: 0.5, depthWrite: false })
    );
    slab.rotation.x = -Math.PI / 2;
    slab.position.y = -0.08;
    spin.add(slab);
    var slabEdge = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-(COLS * DX + 1.2) / 2, -0.08, -(ROWS * DZ + 1.2) / 2),
        new THREE.Vector3((COLS * DX + 1.2) / 2, -0.08, -(ROWS * DZ + 1.2) / 2),
        new THREE.Vector3((COLS * DX + 1.2) / 2, -0.08, (ROWS * DZ + 1.2) / 2),
        new THREE.Vector3(-(COLS * DX + 1.2) / 2, -0.08, (ROWS * DZ + 1.2) / 2)
      ]),
      new THREE.LineBasicMaterial({ color: STEEL, transparent: true, opacity: 0.5 })
    );
    spin.add(slabEdge);

    /* mouse → tilt suave */
    var tNX = 0, tNY = 0, cNX = 0, cNY = 0;
    if (!reduceMotion) {
      window.addEventListener('mousemove', function (e) {
        tNX = (e.clientX / window.innerWidth) * 2 - 1;
        tNY = (e.clientY / window.innerHeight) * 2 - 1;
      }, { passive: true });
    }

    function resize() {
      var w = host.clientWidth || 1;
      var h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    var clock = new THREE.Clock();
    var rafId = null;
    var running = false;
    var maxR = Math.sqrt(Math.pow(COLS * DX / 2, 2) + Math.pow(ROWS * DZ / 2, 2));

    function paintWave(t) {
      // onda de calibração varrendo radialmente a rede
      var front = (t * 1.6) % (maxR + 2.4) - 0.8;
      for (var i = 0; i < N; i++) {
        var d = Math.sqrt(sites[i].x * sites[i].x + sites[i].z * sites[i].z);
        var e = d - front;
        var h = Math.exp(-e * e * 2.4);
        col[i * 3] = baseCol.r + (hotCol.r - baseCol.r) * h;
        col[i * 3 + 1] = baseCol.g + (hotCol.g - baseCol.g) * h;
        col[i * 3 + 2] = baseCol.b + (hotCol.b - baseCol.b) * h;
        pos[i * 3 + 1] = h * 0.14; // leve elevação na crista
      }
      ptsGeo.attributes.color.needsUpdate = true;
      ptsGeo.attributes.position.needsUpdate = true;
    }

    function frame() {
      rafId = requestAnimationFrame(frame);
      var t = clock.getElapsedTime();

      cNX += (tNX - cNX) * 0.04;
      cNY += (tNY - cNY) * 0.04;

      spin.rotation.y = t * 0.05;
      tilt.rotation.z = cNX * 0.07;
      tilt.rotation.x = cNY * 0.06;

      paintWave(t);
      renderer.render(scene, camera);
    }

    function start() {
      if (running) return;
      running = true;
      clock.start();
      frame();
    }
    function stop() {
      if (!running) return;
      running = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      clock.stop();
    }

    var inView = false;
    if ('IntersectionObserver' in window && !reduceMotion) {
      var lio = new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        if (inView && !document.hidden) start(); else stop();
      }, { threshold: 0.05 });
      lio.observe(host);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else if (!reduceMotion && inView) start();
    });

    window.__lattice = { sites: N };

    if (reduceMotion) {
      paintWave(2.2);
      renderer.render(scene, camera);
    } else if (!('IntersectionObserver' in window)) {
      start();
    }
  })();
})();
