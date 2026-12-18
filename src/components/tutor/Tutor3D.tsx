"use client";
import { useEffect, useRef, useState } from "react";
import type { TutorControl } from "./control";
import { TutorPoster } from "./TutorPoster";

/**
 * "Ustoz", the 3D teacher. three.js loads only when this component mounts, and only in the browser.
 * An SVG portrait stands in while it loads, and stays if the device has no WebGL.
 */
export function Tutor3D({ control, label, className }: { control: TutorControl; label: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stop = () => {};
    let cancelled = false;

    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!gl) return;

    (async () => {
      const T = await import("three");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      const { buildTutor } = await import("./build");
      if (cancelled) return;

      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.appendChild(renderer.domElement);

      const scene = new T.Scene();
      const pmrem = new T.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;

      scene.add(new T.HemisphereLight(0xffffff, 0xc9d1ec, 0.9));
      const key = new T.DirectionalLight(0xfff4e2, 1.6);
      key.position.set(2.5, 4, 5);
      scene.add(key);
      const rim = new T.DirectionalLight(0x8fe7e1, 1.1);
      rim.position.set(-4, 2, -3);
      scene.add(rim);

      const camera = new T.PerspectiveCamera(30, 1, 0.1, 50);
      camera.position.set(0, 0.15, 6.9);
      camera.lookAt(0, -0.2, 0);

      const rig = buildTutor(T);
      rig.root.rotation.y = -0.22;
      scene.add(rig.root);

      const size = () => {
        const w = el.clientWidth || 1;
        const h = el.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // keep the whole figure in view in narrow frames
        camera.position.z = 6.9 * Math.max(1, 1.02 / (w / h));
        camera.updateProjectionMatrix();
      };
      size();
      const ro = new ResizeObserver(size);
      ro.observe(el);

      // the head follows the pointer, softly
      const look = { x: 0, y: 0 };
      const onMove = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        look.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2)));
        look.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.3)) / (window.innerHeight / 2)));
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      let visible = true;
      const io = new IntersectionObserver(([en]) => {
        visible = en.isIntersecting;
        if (visible) loop();
      });
      io.observe(el);

      const t0 = performance.now();
      control.waveAt = control.waveAt || t0 + 400; // say hello once on first view
      let nextBlink = t0 + 2500;
      let raf = 0;
      let last = t0;
      const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
      const head = { x: 0 };

      const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const t = (now - t0) / 1000;
        const still = reduce.matches;

        // speech
        control.energy = Math.max(0, control.energy - dt * 3.2);
        const e = control.energy;
        rig.mouth.scale.x = lerp(rig.mouth.scale.x, 1 + e * 2.4, 0.4);
        rig.mouth.scale.y = lerp(rig.mouth.scale.y, 1 - e * 0.3, 0.4);

        // blink
        const blinking = now > nextBlink && now < nextBlink + 130;
        if (now > nextBlink + 130) nextBlink = now + 2600 + Math.random() * 2800;
        for (const eye of rig.eyes) eye.scale.y = lerp(eye.scale.y, blinking ? 0.12 : 1, 0.6);

        // body: breathe, float, turn toward the learner
        if (!still) {
          rig.body.position.y = Math.sin(t * 1.4) * 0.035;
          rig.body.scale.set(1 + Math.sin(t * 1.4) * 0.006, 1 - Math.sin(t * 1.4) * 0.006, 1);
          rig.root.rotation.y = lerp(rig.root.rotation.y, -0.22 + look.x * 0.18, 0.04);
          rig.head.rotation.y = lerp(rig.head.rotation.y, look.x * 0.42, 0.08);
          head.x = lerp(head.x, look.y * 0.16, 0.08);
          rig.head.rotation.z = lerp(rig.head.rotation.z, control.talking ? Math.sin(t * 2.3) * 0.05 : 0, 0.05);
        }

        // nod when a new step starts
        const nod = (now - control.nodAt) / 650;
        rig.head.rotation.x = head.x + (!still && nod >= 0 && nod <= 1 ? Math.sin(nod * Math.PI) * 0.18 : 0);

        // arms: wave hello, gesture while talking, rest otherwise
        const wave = (now - control.waveAt) / 1900;
        let rTarget = 0.18;
        let lTarget = -0.18;
        if (!still && wave >= 0 && wave <= 1) {
          const up = Math.min(1, wave * 5, (1 - wave) * 5);
          rTarget = 0.18 + up * (2.35 + Math.sin(wave * Math.PI * 7) * 0.32);
        } else if (!still && control.talking) {
          rTarget = 0.4 + (Math.sin(t * 2.1) * 0.5 + 0.5) * 0.55;
          lTarget = -0.3 - (Math.sin(t * 1.7 + 1) * 0.5 + 0.5) * 0.3;
        }
        rig.armR.rotation.z = lerp(rig.armR.rotation.z, rTarget, 0.14);
        rig.armL.rotation.z = lerp(rig.armL.rotation.z, lTarget, 0.1);

        renderer.render(scene, camera);
      };

      const loop = () => {
        cancelAnimationFrame(raf);
        const step = (now: number) => {
          frame(now);
          if (visible) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      };
      loop();
      setReady(true);

      stop = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
        rig.dispose();
        envTex.dispose();
        pmrem.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })().catch((err) => console.warn("tutor 3D unavailable", err));

    return () => {
      cancelled = true;
      stop();
    };
  }, [control]);

  return (
    <div className={`tutor3d${ready ? " ready" : ""}${className ? ` ${className}` : ""}`} role="img" aria-label={label}>
      <TutorPoster />
      <div className="tutor3d-gl" ref={host} />
    </div>
  );
}
