import * as THREE from "three";
import { roomLines, skyStory } from "@/components/desk/vale-story";

export const SKY_SHIFT = 860;
export const INDOOR_Y = 150;

export type WalkRoom = {
  id: string;
  name: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  line: string;
};

export type SkyObstacle = {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  r: number;
  sweep: boolean;
};

export type SkyWorld = {
  group: THREE.Group;
  floatie: THREE.Object3D;
  unicorn: THREE.Group;
  dancers: THREE.Object3D[];
  floor: THREE.Mesh;
  obstacles: SkyObstacle[];
  wings: THREE.Object3D;
  courseStart: { x: number; z: number };
  star: THREE.Object3D;
};

const KEEP: WalkRoom[] = [
  { id: "gate", name: "Gate hall", x0: -6.5, x1: 6.5, z0: 7, z1: 18, line: roomLines.gate },
  { id: "great", name: "Great hall", x0: -8.5, x1: 8.5, z0: -3, z1: 9.5, line: roomLines.great },
  { id: "library", name: "Library", x0: 6, x1: 19, z0: -5, z1: 6.5, line: roomLines.library },
  { id: "gallery", name: "West gallery", x0: -19, x1: -6, z0: -5, z1: 6.5, line: roomLines.gallery },
  { id: "solar", name: "Solar", x0: -5.5, x1: 5.5, z0: -17, z1: -1.5, line: roomLines.solar },
];

const CITADEL: WalkRoom[] = [
  { id: "nave", name: "Nave", x0: -7, x1: 7, z0: 2, z1: 18, line: roomLines.nave },
  { id: "cloister", name: "Cloister", x0: 5, x1: 18, z0: 4, z1: 14, line: roomLines.cloister },
  { id: "scriptorium", name: "Scriptorium", x0: -6, x1: 6, z0: -12, z1: 4, line: roomLines.scriptorium },
  { id: "tower", name: "Tower room", x0: -16, x1: -5, z0: -4, z1: 6, line: roomLines.tower },
];

const HALL: WalkRoom[] = [
  { id: "porch", name: "Porch", x0: -5.5, x1: 5.5, z0: 4, z1: 15, line: roomLines.porch },
  { id: "inner", name: "Inner hall", x0: -6.5, x1: 6.5, z0: -8, z1: 6, line: roomLines.inner },
  { id: "side", name: "Side room", x0: 5, x1: 14, z0: -4, z1: 5, line: roomLines.side },
];

export function roomsFor(placeId: string) {
  if (placeId === "andrology") return KEEP;
  if (placeId === "oncology") return CITADEL;
  return HALL;
}

export function roomAt(rooms: WalkRoom[], x: number, z: number) {
  let best: WalkRoom | null = null;
  let bestArea = Infinity;
  for (const room of rooms) {
    if (x < room.x0 || x > room.x1 || z < room.z0 || z > room.z1) continue;
    const area = (room.x1 - room.x0) * (room.z1 - room.z0);
    if (area < bestArea) {
      best = room;
      bestArea = area;
    }
  }
  return best;
}

export function slideRooms(rooms: WalkRoom[], x: number, z: number, nx: number, nz: number) {
  if (roomAt(rooms, nx, nz)) return { x: nx, z: nz };
  if (roomAt(rooms, nx, z)) return { x: nx, z };
  if (roomAt(rooms, x, nz)) return { x, z: nz };
  return { x, z };
}

function mat(color: string, roughness = 0.7) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}

let wallTex: THREE.Texture | null = null;
function wallMaterial(tint: string) {
  if (!wallTex) {
    wallTex = new THREE.TextureLoader().load("/vale/stone.jpg");
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.colorSpace = THREE.SRGBColorSpace;
    wallTex.repeat.set(1.6, 1.2);
    wallTex.anisotropy = 8;
  }
  return new THREE.MeshStandardMaterial({ map: wallTex, color: tint, roughness: 0.84, metalness: 0.02 });
}

function sign(title: string, body: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), mat("#f4efe4"));
  ctx.fillStyle = "#f6efe0";
  ctx.fillRect(0, 0, 640, 320);
  ctx.strokeStyle = "#8a5a2a";
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 616, 296);
  ctx.fillStyle = "#3a2a16";
  ctx.font = "700 42px Georgia, serif";
  ctx.fillText(title, 36, 70);
  ctx.font = "500 28px Georgia, serif";
  const words = body.split(" ");
  let line = "";
  let y = 120;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > 560) {
      ctx.fillText(line, 36, y);
      line = word;
      y += 36;
      if (y > 280) break;
    } else line = next;
  }
  if (y <= 280 && line) ctx.fillText(line, 36, y);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: tex }));
  mesh.name = "sign";
  return mesh;
}

function faceSign(mesh: THREE.Object3D, x: number, z: number) {
  mesh.lookAt(x, mesh.position.y, z);
  mesh.rotateY(Math.PI);
}

function addWalls(group: THREE.Group, rooms: WalkRoom[], tint: string) {
  const wallMat = wallMaterial(tint);
  const step = 2.1;
  const place = (room: WalkRoom, x: number, z: number, rot: number, len: number) => {
    const ox = rot === 0 ? x : x + (x <= room.x0 + 0.01 ? -0.7 : 0.7);
    const oz = rot === 0 ? z + (z <= room.z0 + 0.01 ? -0.7 : 0.7) : z;
    const open = rooms.some(
      (other) =>
        other !== room &&
        ox > other.x0 + 0.2 &&
        ox < other.x1 - 0.2 &&
        oz > other.z0 + 0.2 &&
        oz < other.z1 - 0.2,
    );
    if (open) return;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(rot === 0 ? len : 0.28, 4.6, rot === 0 ? 0.28 : len), wallMat);
    wall.position.set(x, 2.3, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
  };
  for (const room of rooms) {
    for (let x = room.x0; x < room.x1; x += step) {
      const len = Math.min(step, room.x1 - x);
      place(room, x + len / 2, room.z0, 0, len + 0.16);
      place(room, x + len / 2, room.z1, 0, len + 0.16);
    }
    for (let z = room.z0; z < room.z1; z += step) {
      const len = Math.min(step, room.z1 - z);
      place(room, room.x0, z + len / 2, 1, len + 0.16);
      place(room, room.x1, z + len / 2, 1, len + 0.16);
    }
    const floor = new THREE.Mesh(new THREE.BoxGeometry(room.x1 - room.x0, 0.2, room.z1 - room.z0), mat("#c4a36b", 0.78));
    floor.position.set((room.x0 + room.x1) / 2, 0, (room.z0 + room.z1) / 2);
    floor.receiveShadow = true;
    floor.name = "walkFloor";
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(room.x1 - room.x0, 0.16, room.z1 - room.z0), mat("#efe6d4", 0.9));
    ceil.position.set((room.x0 + room.x1) / 2, 4.7, (room.z0 + room.z1) / 2);
    group.add(floor, ceil);
    const outside = (axis: "x" | "z", edge: number) => {
      const ox = axis === "x" ? edge + (edge <= room.x0 + 0.01 ? -0.7 : 0.7) : (room.x0 + room.x1) / 2;
      const oz = axis === "z" ? edge + (edge <= room.z0 + 0.01 ? -0.7 : 0.7) : (room.z0 + room.z1) / 2;
      return rooms.some(
        (other) => other !== room && ox > other.x0 + 0.2 && ox < other.x1 - 0.2 && oz > other.z0 + 0.2 && oz < other.z1 - 0.2,
      );
    };
    const plaque = sign(room.name, room.line);
    const midX = (room.x0 + room.x1) / 2;
    const midZ = (room.z0 + room.z1) / 2;
    if (!outside("x", room.x1)) {
      plaque.position.set(room.x1 - 0.2, 2.55, midZ);
      plaque.rotation.y = -Math.PI / 2;
    } else if (!outside("x", room.x0)) {
      plaque.position.set(room.x0 + 0.2, 2.55, midZ);
      plaque.rotation.y = Math.PI / 2;
    } else if (!outside("z", room.z1)) {
      plaque.position.set(midX, 2.55, room.z1 - 0.2);
      plaque.rotation.y = Math.PI;
    } else {
      plaque.position.set(midX, 2.55, room.z0 + 0.2);
    }
    group.add(plaque);
  }
}

function keeper(x: number, z: number, robe: string) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.7, 4, 10), mat(robe, 0.5));
  body.position.y = 1.05;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), mat("#e7b894", 0.45));
  head.position.y = 1.78;
  g.add(body, head);
  g.position.set(x, 0, z);
  g.name = "keeper";
  return g;
}

function furn(color: string, w: number, h: number, d: number, x: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, 0.62));
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function banner(color: string, x: number, z: number, rotY: number) {
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.5), new THREE.MeshStandardMaterial({ color, roughness: 0.5, side: THREE.DoubleSide }));
  cloth.position.set(x, 2.8, z);
  cloth.rotation.y = rotY;
  return cloth;
}

export function buildInterior(placeId: string, tint: string) {
  const rooms = roomsFor(placeId);
  const group = new THREE.Group();
  group.position.set(0, INDOOR_Y, 0);
  addWalls(group, rooms, tint);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.1, 20), mat("#7a2e2a", 0.6));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.16;
  group.add(rug);
  const runner = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 22), mat("#8d2f2a", 0.55));
  runner.position.set(0, 0.16, 2);
  group.add(runner);
  if (placeId === "andrology") {
    group.add(keeper(12, 0.5, "#24365f"));
    group.add(furn("#6b4324", 3.2, 2.2, 0.4, 16.4, -3.6));
    group.add(furn("#4a3020", 2.2, 0.75, 1.1, 13, 2.4));
    group.add(furn("#8a3a22", 1.4, 1.1, 1.1, -5.2, 2.2));
    group.add(furn("#6b5340", 2.4, 0.45, 0.7, -13, 1));
    group.add(furn("#d7c4a2", 2.2, 0.4, 0.8, 0, -12));
    group.add(banner("#7a1e2a", -4.5, 16.6, 0));
    group.add(banner("#1e3a6a", 4.5, 16.6, 0));
    group.add(banner("#c9a36a", -16, 4, Math.PI / 2));
  } else if (placeId === "oncology") {
    group.add(keeper(0, -6, "#3a2458"));
    group.add(furn("#2a2038", 1.6, 0.9, 0.8, 3.2, -8));
    group.add(furn("#6a8f62", 1.2, 0.35, 1.2, 12, 9));
    group.add(furn("#3a2458", 2, 0.7, 0.8, -11, 1));
    group.add(banner("#6a3a78", -4, 16.4, 0));
    group.add(banner("#c9a36a", 4, 16.4, 0));
  } else {
    group.add(keeper(0, -4, "#24523a"));
    group.add(furn("#6b4324", 1.8, 0.5, 0.6, -3.2, 8));
    group.add(furn("#d7c4a2", 1.6, 0.75, 0.7, 10, 0));
    group.add(banner("#24523a", -3.4, 13.4, 0));
    group.add(banner("#c9a36a", 3.4, 13.4, 0));
  }
  const lamp = new THREE.PointLight("#ffe1b0", 2.6, 32, 1.5);
  lamp.position.set(0, 3.5, 3);
  const lamp2 = new THREE.PointLight("#fff6e4", 1.8, 26, 1.5);
  lamp2.position.set(0, 3.2, -6);
  group.add(lamp, lamp2);
  group.visible = false;
  group.name = `interior-${placeId}`;
  return group;
}

function island(group: THREE.Group, x: number, z: number, r: number, color: string, y = 14) {
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, 1.4, 28), mat(color, 0.86));
  disc.position.set(x, y - 0.7, z);
  disc.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 28), mat(color, 0.8));
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, y, z);
  top.name = "walkFloor";
  group.add(disc, top);
}

function bridge(group: THREE.Group, x: number, z: number, len: number, rotY: number, width = 8) {
  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.35, len), mat("#f7fbff", 0.75));
  deck.position.set(x, 14, z);
  deck.rotation.y = rotY;
  deck.receiveShadow = true;
  deck.name = "walkFloor";
  const railMat = mat("#9fd0e8", 0.5);
  for (const side of [-width / 2 + 0.2, width / 2 - 0.2]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, len), railMat);
    rail.position.set(side, 0.4, 0);
    deck.add(rail);
  }
  group.add(deck);
}

function dancer(color: string, x: number, z: number) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.45, 4, 8), mat(color, 0.45));
  body.position.y = 1;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mat("#f3d2b5", 0.4));
  head.position.y = 1.62;
  g.add(body, head);
  g.position.set(x, 14, z);
  g.name = "dancer";
  return g;
}

export function makeUnicorn() {
  const g = new THREE.Group();
  const coat = mat("#f7f4ee", 0.42);
  const pink = mat("#f2a7c5", 0.4);
  const gold = mat("#f2d15a", 0.3);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.7, 5, 12), coat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 1.05, 0.05);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.28, 4, 8), coat);
  neck.position.set(0, 1.5, 0.62);
  neck.rotation.x = 0.7;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), coat);
  head.scale.set(0.8, 0.8, 1.25);
  head.position.set(0, 1.78, 0.92);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.38, 8), gold);
  horn.position.set(0, 2.05, 0.98);
  horn.rotation.x = -0.3;
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.5), pink);
  mane.position.set(0, 1.7, 0.55);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 6), pink);
  tail.geometry.translate(0, -0.3, 0);
  tail.position.set(0, 1.15, -0.55);
  tail.rotation.x = 0.5;
  tail.name = "tail";
  const wingGeo = new THREE.PlaneGeometry(1.05, 0.42);
  const wingMat = new THREE.MeshStandardMaterial({
    color: "#ffe4f2",
    emissive: "#ff9ec4",
    emissiveIntensity: 0.35,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  wingL.position.set(-0.46, 1.32, -0.08);
  const wingR = new THREE.Mesh(wingGeo, wingMat);
  wingR.position.set(0.46, 1.32, -0.08);
  const wings = new THREE.Group();
  wings.name = "wings";
  wings.add(wingL, wingR);
  for (let i = 0; i < 4; i += 1) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.32, 3, 6), mat("#f3e2ea", 0.45));
    leg.geometry.translate(0, -0.22, 0);
    leg.position.set(i % 2 ? 0.14 : -0.14, 0.72, i < 2 ? 0.32 : -0.32);
    leg.name = `leg${i}`;
    g.add(leg);
  }
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mat("#3a8f5a", 0.5));
  saddle.scale.set(1, 0.45, 1.2);
  saddle.position.set(0, 1.32, 0.02);
  g.add(body, neck, head, horn, mane, tail, wings, saddle);
  g.traverse((obj) => {
    if (obj instanceof THREE.Mesh) obj.castShadow = true;
  });
  g.scale.setScalar(1.45);
  g.visible = false;
  return g;
}

export function makeCloudGate() {
  const g = new THREE.Group();
  const pillar = mat("#f7fbff", 0.4);
  for (const x of [-1.6, 1.6]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.2, 12), pillar);
    col.position.set(x, 1.6, 0);
    g.add(col);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.16, 8, 18, Math.PI), mat("#f2a7c5", 0.35));
  arch.position.y = 3.05;
  arch.rotation.z = Math.PI;
  const board = sign("Cloud stair", skyStory.gate);
  board.position.set(0, 2.2, -0.2);
  g.add(arch, board);
  return g;
}

export function makeSkyWorld(): SkyWorld {
  const group = new THREE.Group();
  group.position.set(SKY_SHIFT, 0, 0);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(170, 28, 18),
    new THREE.MeshBasicMaterial({ color: "#9fd4f5", side: THREE.BackSide, fog: false }),
  );
  dome.position.y = 20;
  group.add(dome);

  island(group, 0, 0, 15, "#e7f6ff");
  island(group, 0, -40, 14, "#ffe4f1");
  island(group, 48, -8, 16, "#d9f4ff");
  island(group, 0, 40, 13, "#f7f1ff");
  bridge(group, 0, -20, 16, 0, 8);
  bridge(group, 24, -4, 22, Math.PI / 2, 8);
  bridge(group, 0, 20, 16, 0, 8);
  bridge(group, -16, 18, 18, Math.PI / 2, 8);

  bridge(group, -18, 34, 28, Math.PI / 2, 9);
  const course = new THREE.Mesh(new THREE.BoxGeometry(58, 0.45, 22), mat("#7ec8f0", 0.62));
  course.position.set(-50, 14, 38);
  course.receiveShadow = true;
  course.name = "walkFloor";
  const lane = new THREE.Mesh(new THREE.BoxGeometry(54, 0.08, 6.2), mat("#fff6c2", 0.45));
  lane.position.set(-50, 14.28, 40);
  const pink = new THREE.Mesh(new THREE.BoxGeometry(50, 0.08, 6.5), mat("#f2a7c5", 0.5));
  pink.position.set(-52, 14.26, 32.4);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(58, 0.7, 0.28), mat("#f7fbff", 0.4));
  rail.position.set(-50, 14.7, 48.4);
  group.add(course, lane, pink, rail);
  for (const x of [-36, -48, -60]) {
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.95, 8), mat("#f2d15a", 0.35));
    arrow.rotation.z = Math.PI / 2;
    arrow.position.set(x, 14.7, 40);
    group.add(arrow);
  }
  const startPad = new THREE.Mesh(new THREE.CircleGeometry(1.3, 16), mat("#b6f2c4", 0.45));
  startPad.rotation.x = -Math.PI / 2;
  startPad.position.set(-30, 14.32, 40);
  group.add(startPad);
  const blueSign = sign("Follow the arrows", skyStory.course);
  blueSign.position.set(-30, 16.4, 44);
  faceSign(blueSign, -30, 40);
  group.add(blueSign);

  const obstacles: SkyObstacle[] = [];
  const bumperMat = mat("#e85d8c", 0.4);
  for (const x of [-40, -52, -64]) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), bumperMat);
    mesh.position.set(x, 15.3, 32.4);
    mesh.castShadow = true;
    group.add(mesh);
    obstacles.push({ mesh, x, z: 32.4, r: 1.25, sweep: false });
  }
  const sweep = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 12), mat("#ff5a7a", 0.35));
  sweep.position.set(-58, 15.4, 31.6);
  group.add(sweep);
  obstacles.push({ mesh: sweep, x: -58, z: 31.6, r: 1.35, sweep: true });
  const finish = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 8, 20), mat("#f2d15a", 0.3));
  finish.position.set(-74, 16.2, 39);
  finish.rotation.y = Math.PI / 2;
  finish.name = "finish";
  group.add(finish);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(7.4, 28),
    new THREE.MeshStandardMaterial({ color: "#3ec6e0", roughness: 0.12, metalness: 0.08, transparent: true, opacity: 0.92 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(48, 14.08, -8);
  group.add(water);
  const floatie = new THREE.Group();
  const raft = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.15, 0.42, 24), mat("#ffd15a", 0.32));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.42, 10, 24), mat("#ff8fb8", 0.3));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.28;
  floatie.add(raft, ring);
  floatie.position.set(48, 14.4, -8);
  floatie.name = "floatie";
  group.add(floatie);
  const poolSign = sign("Sky pool", skyStory.pool);
  poolSign.position.set(48, 16.4, 4);
  faceSign(poolSign, 48, -8);
  group.add(poolSign);

  const dancers = [-4, -1.5, 1.2, 3.5, 0].map((x, i) => dancer(["#f2a7c5", "#f2d15a", "#7ec8f0", "#c9b6f2", "#f7f4ee"][i], x, -40));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6.5, 24), new THREE.MeshStandardMaterial({ color: "#ffd0e6", emissive: "#ff7aaa", emissiveIntensity: 0.35, roughness: 0.4 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 14.22, -40);
  floor.name = "danceFloor";
  group.add(floor, ...dancers);
  const danceSign = sign("Dance party", skyStory.dance);
  danceSign.position.set(0, 16.6, -50);
  faceSign(danceSign, 0, -40);
  group.add(danceSign);
  for (let i = 0; i < 8; i += 1) {
    const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), mat(["#ff8fb8", "#ffe07a", "#8fd4ff", "#d7c0ff"][i % 4], 0.35));
    const a = (i / 8) * Math.PI * 2;
    balloon.position.set(Math.cos(a) * 5.5, 17.2, -40 + Math.sin(a) * 5.5);
    group.add(balloon);
  }

  const unicorn = makeUnicorn();
  unicorn.position.set(0, 14, 40);
  group.add(unicorn);
  const uniSign = sign("Flying unicorn", skyStory.unicorn);
  uniSign.position.set(8, 16.2, 36);
  faceSign(uniSign, 0, 40);
  group.add(uniSign);

  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshStandardMaterial({ color: "#fff6c8", emissive: "#f2d15a", emissiveIntensity: 0.8, roughness: 0.2 }));
  star.position.set(-6, 16.2, 2);
  star.name = "skyStar";
  group.add(star);
  const starSign = sign("Optional star", skyStory.star);
  starSign.position.set(-10, 16.2, -2);
  faceSign(starSign, 0, 0);
  group.add(starSign);
  const welcome = sign("The clouds", skyStory.welcome);
  welcome.position.set(0, 16.3, -8);
  faceSign(welcome, 0, 0);
  group.add(welcome);

  const wings = unicorn.getObjectByName("wings") ?? unicorn;
  return { group, floatie, unicorn, dancers, floor, obstacles, wings, courseStart: { x: -30, z: 40 }, star };
}

export function tickSky(world: SkyWorld, t: number, dancing: boolean) {
  world.star.rotation.y = t * 1.2;
  world.star.position.y = 16.2 + Math.sin(t * 2) * 0.15;
  const floorMat = world.floor.material as THREE.MeshStandardMaterial;
  const hue = (t * 0.08) % 1;
  floorMat.emissive.setHSL(hue, 0.7, 0.55);
  floorMat.color.setHSL(hue, 0.45, 0.75);
  world.dancers.forEach((dancer, i) => {
    dancer.position.y = 14 + Math.abs(Math.sin(t * 4 + i)) * (dancing ? 0.45 : 0.18);
    dancer.rotation.y = Math.sin(t * 2 + i) * 0.6;
  });
  for (const item of world.obstacles) {
    if (!item.sweep) continue;
    item.z = 31.6 + Math.sin(t * 0.45) * 1.3;
    item.mesh.position.z = item.z;
    item.mesh.position.y = 15.4 + Math.sin(t * 2) * 0.08;
  }
  const flap = Math.sin(t * 6) * 0.35;
  const left = world.wings.children[0];
  const right = world.wings.children[1];
  if (left) {
    left.rotation.z = 0.5 + flap;
    left.rotation.y = 0.65;
  }
  if (right) {
    right.rotation.z = -0.5 - flap;
    right.rotation.y = -0.65;
  }
  if (!world.floatie.userData.held) {
    world.floatie.position.x = 48 + Math.sin(t * 0.35) * 1.6;
    world.floatie.position.z = -8 + Math.cos(t * 0.28) * 1.2;
    world.floatie.position.y = 14.4 + Math.sin(t * 1.4) * 0.05;
  }
}

export function onIsland(x: number, z: number) {
  const pads = [
    { x: 0, z: 0, r: 14.2 },
    { x: 0, z: -40, r: 13.2 },
    { x: 48, z: -8, r: 15.2 },
    { x: 0, z: 40, r: 12.2 },
  ];
  for (const pad of pads) {
    if (Math.hypot(x - pad.x, z - pad.z) < pad.r) return 14;
  }
  if (Math.abs(x) < 4.2 && z < -4 && z > -36) return 14;
  if (z > -8 && z < 0 && x > 4 && x < 44) return 14;
  if (Math.abs(x) < 4.2 && z > 4 && z < 36) return 14;
  if (z > 29 && z < 43 && x > -36 && x < -2) return 14;
  if (x < -18 && x > -80 && z > 27 && z < 49) return 14;
  return null;
}

export function skyPlaceName(x: number, z: number) {
  if (x < -18 && x > -80 && z > 27 && z < 49) return "Obstacle course";
  if (Math.hypot(x - 48, z + 8) < 16) return "Sky pool";
  if (Math.hypot(x, z + 40) < 14) return "Dance party";
  if (Math.hypot(x, z - 40) < 13) return "Unicorn meadow";
  if (Math.hypot(x, z) < 15) return "Cloud stair";
  return "The clouds";
}

let partyTimer = 0;
let partyCtx: AudioContext | null = null;

export function setParty(on: boolean) {
  if (!on) {
    window.clearInterval(partyTimer);
    partyTimer = 0;
    void partyCtx?.close();
    partyCtx = null;
    return;
  }
  if (partyCtx) return;
  const ctx = new AudioContext();
  partyCtx = ctx;
  const master = ctx.createGain();
  master.gain.value = 0.045;
  master.connect(ctx.destination);
  const notes = [262, 330, 392, 523, 392, 330, 349, 440];
  let step = 0;
  partyTimer = window.setInterval(() => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = notes[step % notes.length];
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.26);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + 0.28);
    step += 1;
  }, 300);
}
