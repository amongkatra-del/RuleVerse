/* NIYAM Dimension Engine — five synchronized world states for RuleVerse. */
(function (global) {
  "use strict";

  const DIMENSIONS = Object.freeze({
    NORMAL: {
      label: "NORMAL REALM",
      short: "NORMAL",
      background: 0x211719,
      fog: 0x392323,
      fogDensity: 0.012,
      sky: 0xb58a82,
      ground: 0x21191b,
      ambient: 1.15,
      sun: 0xff9270,
      sunPower: 2.25,
      movement: 1,
      gravity: 19,
      control: 1,
      monster: 1,
      timeScale: 1
    },
    NIGHTMARE: {
      label: "NIGHTMARE REALM",
      short: "NIGHTMARE",
      background: 0x07030e,
      fog: 0x160918,
      fogDensity: 0.029,
      sky: 0x49304d,
      ground: 0x09030d,
      ambient: 0.58,
      sun: 0xff315b,
      sunPower: 0.9,
      movement: 0.96,
      gravity: 19,
      control: 1,
      monster: 1.24,
      timeScale: 1.08
    },
    REVERSE: {
      label: "REVERSE REALM",
      short: "REVERSE",
      background: 0x071a2b,
      fog: 0x082b42,
      fogDensity: 0.016,
      sky: 0x7bc8f0,
      ground: 0x0b1320,
      ambient: 1.35,
      sun: 0x8cdeff,
      sunPower: 1.05,
      movement: 1,
      gravity: 16,
      control: -1,
      monster: 0.92,
      timeScale: 1
    },
    ECHO: {
      label: "ECHO REALM",
      short: "ECHO",
      background: 0x101832,
      fog: 0x171f45,
      fogDensity: 0.009,
      sky: 0xa0aaff,
      ground: 0x11122c,
      ambient: 1.32,
      sun: 0x8e9cff,
      sunPower: 1.45,
      movement: 0.9,
      gravity: 14,
      control: 1,
      monster: 0.82,
      timeScale: 0.72
    },
    VOID: {
      label: "VOID REALM",
      short: "VOID",
      background: 0x010106,
      fog: 0x070611,
      fogDensity: 0.04,
      sky: 0x6f54a7,
      ground: 0x02020a,
      ambient: 0.48,
      sun: 0xab6bff,
      sunPower: 0.62,
      movement: 0.88,
      gravity: 7,
      control: 1,
      monster: 0.7,
      timeScale: 0.62
    }
  });

  const ORDER = Object.freeze(["NORMAL", "NIGHTMARE", "REVERSE", "ECHO", "VOID"]);

  function create(THREE, scene, options) {
    if (!THREE || !scene) throw new Error("NIYAM Dimension Engine needs Three.js and a scene.");
    const settings = options || {};
    const hemisphere = settings.hemisphere;
    const sun = settings.sun;
    const isMobile = !!settings.mobileMode;
    let current = "NORMAL";
    let elapsed = 0;
    const worldObjects = new Set();
    const realmGroups = new Map();
    const realmMotion = [];
    const realmMaterials = new Set();

    function buildRealm(key, colour, geometryFactory, emissive) {
      const group = new THREE.Group();
      group.name = "NIYAM_" + key + "_ENVIRONMENT";
      group.visible = false;
      const material = new THREE.MeshToonMaterial({
        color: colour, emissive: emissive || colour, emissiveIntensity: 0.72,
        transparent: key === "ECHO", opacity: key === "ECHO" ? 0.72 : 1
      });
      const ringMaterial = new THREE.MeshBasicMaterial({
        color: colour, transparent: true, opacity: 0.6
      });
      realmMaterials.add(material);
      realmMaterials.add(ringMaterial);
      for (let i = 0; i < 7; i++) {
        const angle = i / 7 * Math.PI * 2;
        const radius = 12 + (i % 3) * 3.1;
        const y = key === "REVERSE" ? 2.6 + (i % 4) * 0.7 : key === "ECHO" ? 1.8 : key === "NIGHTMARE" ? 2.65 : key === "VOID" ? 3 : 0;
        const mesh = new THREE.Mesh(geometryFactory(i), material);
        mesh.position.set(Math.cos(angle) * radius, y, -7.5 + Math.sin(angle) * radius);
        mesh.rotation.set(0.06 * (i % 3), angle * 0.18, 0.09 * (i % 2));
        mesh.castShadow = !isMobile;
        mesh.receiveShadow = !isMobile;
        group.add(mesh);
        realmMotion.push({
          mesh, baseY: y, phase: i * 0.73,
          amplitude: key === "REVERSE" ? 0.65 : key === "ECHO" ? 0.28 : 0.1,
          speed: key === "ECHO" ? 0.65 : key === "VOID" ? 0.45 : 0.85,
          spin: key === "VOID" ? 0.18 : 0.12
        });
        if (key !== "NIGHTMARE") {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9 + (i % 2) * 0.25, 0.025, 6, 24), ringMaterial);
          ring.position.set(mesh.position.x, y - 0.28, mesh.position.z);
          ring.rotation.x = Math.PI / 2;
          group.add(ring);
          realmMotion.push({
            mesh: ring, baseY: y - 0.28, phase: i * 0.73,
            amplitude: key === "REVERSE" ? 0.65 : 0.22,
            speed: 0.65, spin: -0.24
          });
        }
      }
      scene.add(group);
      realmGroups.set(key, group);
    }

    buildRealm("NIGHTMARE", 0x8e243e, (i) => new THREE.ConeGeometry(0.6 + (i % 2) * 0.16, 3.2 + (i % 4) * 0.85, 5), 0x5d0924);
    buildRealm("REVERSE", 0x597a92, (i) => new THREE.BoxGeometry(2.1 + (i % 2) * 0.45, 0.38, 1.7 + (i % 3) * 0.25), 0x16435e);
    buildRealm("ECHO", 0x82b5ff, (i) => new THREE.OctahedronGeometry(0.75 + (i % 3) * 0.16, 1), 0x294eb8);
    buildRealm("VOID", 0x24163b, (i) => new THREE.BoxGeometry(1.1, 4.7 + (i % 3) * 1.1, 1.1), 0x7136b5);

    const rift = new THREE.Group();
    rift.position.set(0, 2.25, -7.5);
    rift.visible = true;

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.8, 48),
      new THREE.MeshBasicMaterial({
        color: 0x45265e,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    rift.add(disc);

    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(2.08, 0.075, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0x9b5cff, transparent: true, opacity: 0.9 })
    );
    rift.add(outer);

    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.035, 8, 56),
      new THREE.MeshBasicMaterial({ color: 0x61dfff, transparent: true, opacity: 0.8 })
    );
    inner.position.z = 0.025;
    rift.add(inner);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(2.34, 0.018, 6, 64),
      new THREE.MeshBasicMaterial({ color: 0xe6a4ff, transparent: true, opacity: 0.42 })
    );
    halo.position.z = -0.04;
    rift.add(halo);

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 40),
      new THREE.MeshBasicMaterial({
        color: 0x100b22,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    core.position.z = -0.045;
    rift.add(core);

    const particleCount = isMobile ? 14 : 30;
    const particles = [];
    const particleMaterial = new THREE.MeshBasicMaterial({
      color: 0xb58bff,
      transparent: true,
      opacity: 0.8
    });
    for (let i = 0; i < particleCount; i++) {
      const particle = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.035 + (i % 3) * 0.014, 0),
        particleMaterial
      );
      const angle = (i / particleCount) * Math.PI * 2;
      const radius = 1.35 + (i % 4) * 0.22;
      particle.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.08 + (i % 3) * 0.035);
      rift.add(particle);
      particles.push({ mesh: particle, angle, radius, drift: 0.35 + (i % 5) * 0.08 });
    }
    scene.add(rift);

    function apply(name) {
      const key = ORDER.includes(String(name || "").toUpperCase())
        ? String(name).toUpperCase()
        : "NORMAL";
      current = key;
      const palette = DIMENSIONS[key];
      scene.background.setHex(palette.background);
      if (scene.fog) {
        scene.fog.color.setHex(palette.fog);
        scene.fog.density = palette.fogDensity;
      }
      if (hemisphere) {
        hemisphere.color.setHex(palette.sky);
        hemisphere.groundColor.setHex(palette.ground);
        hemisphere.intensity = palette.ambient;
      }
      if (sun) {
        sun.color.setHex(palette.sun);
        sun.intensity = palette.sunPower;
      }
      const colors = {
        NORMAL: [0x9b5cff, 0x61dfff, 0x100b22],
        NIGHTMARE: [0xff315b, 0xff8b46, 0x27030f],
        REVERSE: [0x49d7ff, 0xb8f4ff, 0x052c45],
        ECHO: [0x9da8ff, 0xe4d9ff, 0x1e245b],
        VOID: [0x9d63ff, 0x5f38a9, 0x010108]
      }[key];
      outer.material.color.setHex(colors[0]);
      inner.material.color.setHex(colors[1]);
      disc.material.color.setHex(colors[2]);
      core.material.color.setHex(colors[2]);
      rift.visible = true;
      realmGroups.forEach((group, realm) => { group.visible = realm === key; });
      const normalRealm = key === "NORMAL";
      disc.material.opacity = normalRealm ? 0.1 : 0.2;
      outer.material.opacity = normalRealm ? 0.46 : 0.96;
      inner.material.opacity = normalRealm ? 0.34 : 0.86;
      halo.material.opacity = normalRealm ? 0.2 : 0.58;
      core.material.opacity = normalRealm ? 0.06 : 0.34;
      const tints = {
        NORMAL: 0xffffff,
        NIGHTMARE: 0x9a5868,
        REVERSE: 0x7ab7dc,
        ECHO: 0x969de2,
        VOID: 0x7462a8
      };
      const tint = new THREE.Color(tints[key]);
      worldObjects.forEach((record) => {
        if (record.mesh.material && record.mesh.material.color) {
          record.mesh.material.color.copy(record.baseColor).multiply(tint);
        }
      });
      return key;
    }

    function registerWorldObject(mesh) {
      if (!mesh || !mesh.isMesh || !mesh.material || !mesh.material.color || mesh.userData.niyamDimensionTint) return mesh;
      const record = { mesh, baseColor: mesh.material.color.clone() };
      worldObjects.add(record);
      mesh.userData.niyamDimensionTint = true;
      mesh.userData.niyamBaseColor = record.baseColor.clone();
      mesh.material.color.copy(record.baseColor).multiply(new THREE.Color({ NORMAL: 0xffffff, NIGHTMARE: 0x9a5868, REVERSE: 0x7ab7dc, ECHO: 0x969de2, VOID: 0x7462a8 }[current]));
      return mesh;
    }

    function nextName() {
      return ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
    }

    function update(dt) {
      const delta = Math.max(0, Math.min(Number(dt) || 0, 0.06));
      elapsed += delta;
      const pulse = 1 + Math.sin(elapsed * 2.6) * 0.045;
      rift.scale.set(pulse, pulse, 1);
      rift.rotation.z = Math.sin(elapsed * 0.28) * 0.045;
      outer.rotation.z += delta * 0.22;
      inner.rotation.z -= delta * 0.34;
      halo.rotation.z += delta * 0.12;
      core.rotation.z = Math.sin(elapsed * 0.18) * 0.1;
      realmMotion.forEach((item) => {
        const wave = Math.sin(elapsed * item.speed + item.phase);
        item.mesh.position.y = item.baseY + wave * item.amplitude;
        item.mesh.rotation.y += delta * item.spin;
      });
      particles.forEach((item, index) => {
        const angle = item.angle + elapsed * item.drift;
        item.mesh.position.set(
          Math.cos(angle) * item.radius,
          Math.sin(angle) * item.radius,
          0.08 + Math.sin(elapsed * 2 + index) * 0.09
        );
        item.mesh.scale.setScalar(0.72 + (Math.sin(elapsed * 3 + index) + 1) * 0.24);
      });
    }

    apply("NORMAL");
    return Object.freeze({
      names: ORDER,
      palettes: DIMENSIONS,
      get current() { return current; },
      shiftTo: apply,
      nextName,
      registerWorldObject,
      update,
      getMovementMultiplier() { return DIMENSIONS[current].movement; },
      getGravity() { return DIMENSIONS[current].gravity; },
      getControlSign() { return DIMENSIONS[current].control; },
      getMonsterSpeedMultiplier() { return DIMENSIONS[current].monster; },
      getTimeScale() { return DIMENSIONS[current].timeScale; },
      dispose() {
        scene.remove(rift);
        realmGroups.forEach((group) => { scene.remove(group); group.traverse((object) => { if (object.geometry) object.geometry.dispose(); }); });
        realmGroups.clear();
        worldObjects.clear();
        realmMaterials.forEach((material) => material.dispose());
        realmMaterials.clear();
        rift.traverse((object) => {
          if (object.geometry) object.geometry.dispose();
          if (object.material && object.material !== particleMaterial) object.material.dispose();
        });
        particleMaterial.dispose();
      }
    });
  }

  global.NIYAMDimensionSystem = Object.freeze({
    create,
    names: ORDER,
    palettes: DIMENSIONS
  });
})(window);
