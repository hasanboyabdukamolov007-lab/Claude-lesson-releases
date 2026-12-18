import type * as THREE_NS from "three";

type THREE = typeof THREE_NS;

/** Rishton ceramic colours, shared with the CSS tokens. */
export const TUTOR_COLORS = {
  cobalt: 0x2a44c4,
  cobaltDeep: 0x1b2d8f,
  ishqor: 0x14a3a1,
  saffron: 0xedb23a,
  porcelain: 0xf4f6fc,
  ink: 0x16203a,
  visor: 0x101830,
};

/** A small canvas texture: the black do'ppi with white "qalampir" (pepper) motifs. */
function doppiTexture(T: THREE): THREE_NS.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#141a2e";
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = "#f4f6fc";
  // four faces of the cap: one pepper motif on each, plus a white rim line
  for (let i = 0; i < 4; i++) {
    const cx = 64 + i * 128;
    g.save();
    g.translate(cx, 66);
    g.rotate(-0.5);
    g.beginPath();
    g.moveTo(0, -34);
    g.bezierCurveTo(22, -18, 20, 18, 0, 34);
    g.bezierCurveTo(-8, 18, -8, -12, 0, -34);
    g.fill();
    g.fillStyle = "#141a2e";
    g.beginPath();
    g.ellipse(4, 2, 4, 16, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#f4f6fc";
    g.restore();
  }
  g.fillRect(0, 118, 512, 6);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The plate the tutor stands on: a Rishton-style rosette in cobalt and turquoise on white glaze. */
function plateTexture(T: THREE): THREE_NS.CanvasTexture {
  const s = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  const m = s / 2;
  g.fillStyle = "#f4f6fc";
  g.fillRect(0, 0, s, s);
  g.translate(m, m);
  const ring = (r: number, w: number, col: string) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  };
  ring(500, 22, "#1b2d8f");
  ring(470, 6, "#14a3a1");
  // outer petals
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate((i / 16) * Math.PI * 2);
    g.fillStyle = i % 2 ? "#14a3a1" : "#2a44c4";
    g.beginPath();
    g.moveTo(0, -300);
    g.bezierCurveTo(48, -360, 40, -430, 0, -455);
    g.bezierCurveTo(-40, -430, -48, -360, 0, -300);
    g.fill();
    g.restore();
  }
  ring(290, 10, "#1b2d8f");
  // inner star of almonds
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * Math.PI * 2 + Math.PI / 8);
    g.fillStyle = "#2a44c4";
    g.beginPath();
    g.ellipse(0, -170, 38, 95, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#edb23a";
    g.beginPath();
    g.ellipse(0, -170, 12, 40, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.fillStyle = "#14a3a1";
  g.beginPath();
  g.arc(0, 0, 60, 0, Math.PI * 2);
  g.fill();
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function blobShadow(T: THREE): THREE_NS.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, "rgba(22,32,58,0.45)");
  grd.addColorStop(1, "rgba(22,32,58,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  return new T.CanvasTexture(c);
}

export type TutorRig = {
  root: THREE_NS.Group;
  body: THREE_NS.Group;
  head: THREE_NS.Group;
  eyes: THREE_NS.Mesh[];
  mouth: THREE_NS.Mesh;
  armL: THREE_NS.Group;
  armR: THREE_NS.Group;
  plate: THREE_NS.Mesh;
  dispose: () => void;
};

/** Builds "Ustoz": a friendly glazed-ceramic teacher in a do'ppi, standing on a Rishton plate. */
export function buildTutor(T: THREE): TutorRig {
  const disposables: { dispose: () => void }[] = [];
  const keep = <X extends { dispose: () => void }>(x: X) => (disposables.push(x), x);

  const glaze = (color: number, extra: Partial<THREE_NS.MeshPhysicalMaterialParameters> = {}) =>
    keep(new T.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18, ...extra }));

  const root = new T.Group();

  // plate
  const plateTex = keep(plateTexture(T));
  const plate = new T.Mesh(
    keep(new T.CylinderGeometry(1.55, 1.42, 0.12, 96)),
    [glaze(TUTOR_COLORS.porcelain), keep(new T.MeshPhysicalMaterial({ map: plateTex, roughness: 0.28, clearcoat: 1 })), glaze(TUTOR_COLORS.porcelain)],
  );
  plate.position.y = -1.62;
  root.add(plate);

  const shadow = new T.Mesh(keep(new T.PlaneGeometry(2.2, 2.2)), keep(new T.MeshBasicMaterial({ map: keep(blobShadow(T)), transparent: true, depthWrite: false })));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.555;
  root.add(shadow);

  // body: a rounded glazed vessel, like a small Rishton jug
  const body = new T.Group();
  root.add(body);
  const torso = new T.Mesh(keep(new T.CapsuleGeometry(0.62, 0.55, 12, 32)), glaze(TUTOR_COLORS.cobalt));
  torso.scale.set(1, 1, 0.86);
  torso.position.y = -0.66;
  body.add(torso);
  // turquoise belt band with a saffron dot: the "teacher's badge"
  const band = new T.Mesh(keep(new T.TorusGeometry(0.6, 0.05, 12, 64)), glaze(TUTOR_COLORS.ishqor));
  band.rotation.x = Math.PI / 2;
  band.scale.set(1, 0.86, 1);
  band.position.y = -0.6;
  body.add(band);
  const badge = new T.Mesh(keep(new T.SphereGeometry(0.075, 20, 16)), glaze(TUTOR_COLORS.saffron, { emissive: TUTOR_COLORS.saffron, emissiveIntensity: 0.15 }));
  badge.position.set(0, -0.6, 0.55);
  body.add(badge);
  // collar
  const collar = new T.Mesh(keep(new T.TorusGeometry(0.3, 0.07, 12, 48)), glaze(TUTOR_COLORS.porcelain));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.1;
  body.add(collar);

  // arms
  const arm = (side: 1 | -1) => {
    const g = new T.Group();
    g.position.set(0.66 * side, -0.3, 0);
    const a = new T.Mesh(keep(new T.CapsuleGeometry(0.11, 0.42, 8, 16)), glaze(TUTOR_COLORS.cobaltDeep));
    a.position.y = -0.28;
    g.add(a);
    const hand = new T.Mesh(keep(new T.SphereGeometry(0.13, 20, 16)), glaze(TUTOR_COLORS.porcelain));
    hand.position.y = -0.6;
    g.add(hand);
    g.rotation.z = 0.18 * side;
    body.add(g);
    return g;
  };
  const armL = arm(-1);
  const armR = arm(1);

  // head
  const head = new T.Group();
  head.position.y = 0.62;
  body.add(head);
  const skull = new T.Mesh(keep(new T.SphereGeometry(0.62, 48, 32)), glaze(TUTOR_COLORS.porcelain));
  skull.scale.set(1.08, 0.94, 0.96);
  head.add(skull);
  const visor = new T.Mesh(
    keep(new T.SphereGeometry(0.6, 48, 24, Math.PI * 0.5 - Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.3, Math.PI * 0.4)),
    keep(new T.MeshPhysicalMaterial({ color: TUTOR_COLORS.visor, roughness: 0.12, clearcoat: 1, metalness: 0.1 })),
  );
  visor.scale.set(1.1, 0.95, 1);
  visor.rotation.y = 0; // the segment is centred on +z
  visor.position.z = 0.03;
  head.add(visor);

  const eyeMat = keep(new T.MeshBasicMaterial({ color: 0x5ff2e6 }));
  const eyes = [-1, 1].map((side) => {
    const e = new T.Mesh(keep(new T.CapsuleGeometry(0.055, 0.07, 6, 12)), eyeMat);
    e.position.set(0.19 * side, 0.08, 0.625);
    e.rotation.y = side * 0.3;
    head.add(e);
    return e;
  });
  const mouth = new T.Mesh(keep(new T.CapsuleGeometry(0.04, 0.16, 6, 12)), keep(new T.MeshBasicMaterial({ color: 0xffd27a })));
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.14, 0.62);
  head.add(mouth);

  // do'ppi: a four-cornered cap, black with white pepper motifs
  const doppi = new T.Mesh(
    keep(new T.CylinderGeometry(0.6, 0.72, 0.28, 4, 1, true)),
    keep(new T.MeshPhysicalMaterial({ map: keep(doppiTexture(T)), roughness: 0.6, side: T.DoubleSide })),
  );
  doppi.rotation.y = Math.PI / 4;
  doppi.position.y = 0.55;
  doppi.rotation.x = -0.08;
  head.add(doppi);
  const top = new T.Mesh(keep(new T.CylinderGeometry(0.6, 0.6, 0.02, 4)), keep(new T.MeshPhysicalMaterial({ color: 0x141a2e, roughness: 0.6 })));
  top.rotation.y = Math.PI / 4;
  top.position.y = 0.69;
  top.rotation.x = -0.08;
  head.add(top);

  return {
    root,
    body,
    head,
    eyes,
    mouth,
    armL,
    armR,
    plate,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
