/* ============================================
   haiil — Three.js Hero Scene (Light Mode)
   Elegant particle field with subtle geometry
   ============================================ */

(function () {
    'use strict';

    const canvas = document.getElementById('heroCanvas');
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'low-power' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5;

    const accent = new THREE.Color(0x6d28d9);
    const lightGray = new THREE.Color(0xd4d4d0);
    const medGray = new THREE.Color(0xa1a1a0);

    // ---- PARTICLES (reduced for performance) ----
    const pCount = 600;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(pCount * 3);
    const cols = new Float32Array(pCount * 3);
    const vels = [];

    for (let i = 0; i < pCount; i++) {
        const i3 = i * 3;
        pos[i3] = (Math.random() - 0.5) * 18;
        pos[i3 + 1] = (Math.random() - 0.5) * 18;
        pos[i3 + 2] = (Math.random() - 0.5) * 12;

        const r = Math.random();
        const c = r < 0.08 ? accent : r < 0.4 ? medGray : lightGray;
        cols[i3] = c.r;
        cols[i3 + 1] = c.g;
        cols[i3 + 2] = c.b;

        vels.push({
            x: (Math.random() - 0.5) * 0.002,
            y: (Math.random() - 0.5) * 0.002,
            z: (Math.random() - 0.5) * 0.001,
        });
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

    const pMat = new THREE.PointsMaterial({
        size: 0.02,
        vertexColors: true,
        transparent: true,
        opacity: 0.4,
        sizeAttenuation: true,
        depthWrite: false,
    });

    scene.add(new THREE.Points(geo, pMat));

    // ---- WIREFRAME ICOSAHEDRON ----
    const icoMat = new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.08 });
    const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), icoMat);
    scene.add(ico);

    const icoInner = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.65, 0),
        new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.04 })
    );
    scene.add(icoInner);

    // ---- RINGS ----
    const ringGeo = new THREE.TorusGeometry(2, 0.004, 12, 80);
    const ringMat = new THREE.MeshBasicMaterial({ color: lightGray, transparent: true, opacity: 0.06 });

    const r1 = new THREE.Mesh(ringGeo, ringMat);
    r1.rotation.x = Math.PI * 0.5;
    scene.add(r1);

    const r2 = new THREE.Mesh(ringGeo, ringMat.clone());
    r2.scale.set(1.6, 1.6, 1.6);
    r2.rotation.x = Math.PI * 0.35;
    r2.rotation.z = Math.PI * 0.15;
    r2.material.opacity = 0.04;
    scene.add(r2);

    // ---- MOUSE ----
    const mouse = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };

    window.addEventListener('mousemove', (e) => {
        target.x = (e.clientX / window.innerWidth) * 2 - 1;
        target.y = -(e.clientY / window.innerHeight) * 2 + 1;
    }, { passive: true });

    // Debounced resize
    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        }, 150);
    });

    // Track visibility — stop rendering when hero is off screen
    let heroVisible = true;
    let scrollProg = 0;
    window.addEventListener('scroll', () => {
        scrollProg = Math.min(window.scrollY / (window.innerHeight * 0.7), 1);
        heroVisible = window.scrollY < window.innerHeight * 1.2;
    }, { passive: true });

    let t = 0;
    function animate() {
        requestAnimationFrame(animate);

        // Skip rendering entirely when hero is off-screen
        if (!heroVisible) return;

        t += 0.0008;

        mouse.x += (target.x - mouse.x) * 0.04;
        mouse.y += (target.y - mouse.y) * 0.04;

        ico.rotation.x = t * 0.7 + mouse.y * 0.2;
        ico.rotation.y = t * 0.5 + mouse.x * 0.2;
        icoInner.rotation.x = -t * 1.0;
        icoInner.rotation.y = -t * 0.7;

        r1.rotation.z = t * 0.25;
        r2.rotation.z = -t * 0.18;
        r2.rotation.x = Math.PI * 0.35 + Math.sin(t * 0.4) * 0.08;

        const p = geo.attributes.position.array;
        for (let i = 0; i < pCount; i++) {
            const i3 = i * 3;
            p[i3] += vels[i].x;
            p[i3 + 1] += vels[i].y;
            p[i3 + 2] += vels[i].z;
            if (p[i3] > 9) p[i3] = -9;
            if (p[i3] < -9) p[i3] = 9;
            if (p[i3 + 1] > 9) p[i3 + 1] = -9;
            if (p[i3 + 1] < -9) p[i3 + 1] = 9;
            if (p[i3 + 2] > 6) p[i3 + 2] = -6;
            if (p[i3 + 2] < -6) p[i3 + 2] = 6;
        }
        geo.attributes.position.needsUpdate = true;

        camera.position.x += (mouse.x * 0.4 - camera.position.x) * 0.02;
        camera.position.y += (mouse.y * 0.25 - camera.position.y) * 0.02;
        camera.lookAt(0, 0, 0);

        const fade = 1 - scrollProg;
        icoMat.opacity = 0.08 * fade;
        pMat.opacity = 0.4 * fade;
        camera.position.z = 5 + scrollProg * 2;

        renderer.render(scene, camera);
    }

    animate();
})();
