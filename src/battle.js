import { josa } from './util.js';
import * as THREE from 'three';
import { colorForCount } from './palette.js';
import { terrainHeight, waterLevel, insideObstacle, isBlocked } from './world.js';
import { effectiveness, effectWord, skillIcon } from './types.js';
import { tickModel, instantiate, hasModel } from './models.js';
import { partyScale } from './creatures.js';
import { strongAgainst, weakTo } from './types.js';
import { BALLS, BALL_BY_ID, catchChance, GRADES, gradeStars, recommendedBall, RETRY_BONUS, THROW_LEVELS, getThrowLevel, setThrowLevel } from './balls.js';
import { ITEMS, canUseItem } from './items.js';
import { skillLevel, skillType, skillPP } from './party.js';
import { View3D } from './view3d.js';

// 대결 장면 (포켓몬 배틀 느낌, 턴제):
//  1) 카메라가 주인공 어깨 뒤로 내려가고, 내 대표 포켓몬이 앞으로 나가 상대 몬스터를 마주 본다
//  2) 기술을 고르면 내 포켓몬이 돌진 → 빛덩이가 날아가 상대 체력을 (공격력 × 기술 배수) 만큼 깎는다
//  3) 상대가 살아 있으면 반격해서 내 체력을 상대 공격력만큼 깎는다. 내 체력이 0이면 진다
//  4) 상대 체력이 0이면 어질어질 → 넘버볼을 던져 잡는다 (볼이 흔들리고 "잡았다!")
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const SKILL_KEYS = ['skill1', 'skill2', 'skill3', 'skill4'];

export const BALL_MODEL = '포켓몬볼.glb', CUBE_MODEL = '포켓몬큐브.glb', MASTER_MODEL = '마스터볼.glb';
const BALL_R = 0.32; // 볼 반지름(m). 모델도 이 크기로 맞춘다 (가운데가 원점)
/** 몬스터볼 모델: 텍스처의 빨간 부분(뚜껑)만 그 볼 색으로 칠한다 (슈퍼볼·하이퍼볼). 재질은 복제해서 볼마다 따로 */
function tintRed(root, color) {
  const tint = new THREE.Color(color);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.onBeforeCompile = (shader) => {
      shader.uniforms.tintColor = { value: tint };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 tintColor;')
        .replace('#include <map_fragment>', `#include <map_fragment>
  { float r = diffuseColor.r, g = diffuseColor.g, b = diffuseColor.b;
    if (r > 0.12 && r > g * 2.2 && r > b * 2.2) diffuseColor.rgb = tintColor * (0.55 + r * 0.75); } // 빨간 뚜껑 → 볼 색 (밝기는 그대로)`);
    };
    o.material.needsUpdate = true;
  });
}
export /** 볼을 다른 것보다 위에 그린다 (상대가 볼 위로 겹쳐도 볼이 안 사라지게). on=false 면 원래대로.
 *  예전엔 깊이 검사를 껐는데(depthTest=false) 그러면 볼 자기 자신의 앞뒤도 뒤섞여 뒷면·단추·띠가 겹쳐 보여 그래픽이 깨졌다.
 *  지금은 깊이 검사는 켠 채로, 볼의 첫 조각을 그리기 직전에 깊이 버퍼만 비운다(clearDepth) → 볼은 다른 것 위에 그려지고 볼 안의 앞뒤는 맞는다 */
const UP = new THREE.Vector3(0, 1, 0);
/** 점 p 에서 선분 a-b 까지의 거리 (높이는 무시하고 땅 위 평면에서 — 카메라가 높아도 그 아래 선 나무·바위를 가리는 것으로 본다) */
const _seg = new THREE.Vector3(), _ap = new THREE.Vector3(), _cl = new THREE.Vector3(), _a2 = new THREE.Vector3(), _b2 = new THREE.Vector3(), _p2 = new THREE.Vector3();
function distToSegment(p, a, b) {
  _a2.set(a.x, 0, a.z); _b2.set(b.x, 0, b.z); _p2.set(p.x, 0, p.z);
  _seg.subVectors(_b2, _a2);
  const len2 = _seg.lengthSq() || 1;
  const t = Math.max(0, Math.min(1, _ap.subVectors(_p2, _a2).dot(_seg) / len2));
  return _cl.copy(_a2).addScaledVector(_seg, t).distanceTo(_p2);
}
// 나무·바위·수풀은 한 덩어리 InstancedMesh 라 o.visible 로는 한 그루만 숨길 수 없다.
// 그래서 시야를 가리는 그루만 크기를 0 으로 눌러 두었다가 대결이 끝나면 되돌린다.
const _im = new THREE.Matrix4(), _ip = new THREE.Vector3(), _iq = new THREE.Quaternion(), _is = new THREE.Vector3(), _zero = new THREE.Vector3(0, 0, 0);
function hideBlockingInstances(mesh, segs, out) {
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const baseR = mesh.geometry.boundingSphere?.radius || 1;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, _im);
    _im.decompose(_ip, _iq, _is);
    if (_is.x === 0) continue; // 이미 눌러 둔 그루
    const rad = baseR * Math.max(_is.x, _is.z) + 0.3;
    if (!segs.some(([a, b]) => distToSegment(_ip, a, b) < rad)) continue;
    out.push({ mesh, i, matrix: _im.clone() });
    mesh.setMatrixAt(i, _im.compose(_ip, _iq, _zero));
    mesh.instanceMatrix.needsUpdate = true;
  }
}
function restoreInstances(list) {
  for (const h of list) { h.mesh.setMatrixAt(h.i, h.matrix); h.mesh.instanceMatrix.needsUpdate = true; }
}
function ballOnTop(ball, on) {
  const meshes = []; ball.traverse((o) => { if (o.isMesh) meshes.push(o); });
  meshes.forEach((o, i) => {
    o.material.depthTest = true;
    // 깊이 버퍼 비우기는 "그 뒤에 그려지는 모든 것"에 듣는다. three 는 불투명한 것을 먼저, 반투명한 것을 나중에 그리는데,
    // 볼이 불투명이라 깊이를 비운 뒤에 반투명한 바다 수면(370m 짜리 판)이 그려져 화면 전체를 파랗게 덮었다
    // (물의길에서 볼을 던지면 화면이 파랗게 번쩍이던 버그). 볼도 반투명 쪽으로 보내 수면보다 나중에 그린다.
    if (o.userData.opaqueBase === undefined) o.userData.opaqueBase = !o.material.transparent; // 원래 불투명이었는지 기억해 둔다
    const wantTransparent = on ? true : !o.userData.opaqueBase;
    if (o.material.transparent !== wantTransparent) { o.material.transparent = wantTransparent; o.material.needsUpdate = true; }
    o.renderOrder = on ? (i === 0 ? 20 : 21) : 0; // 첫 조각이 먼저(깊이 비우기), 나머지가 그 뒤
    if (on && i === 0) o.onBeforeRender = (renderer) => renderer.clearDepth();
    else delete o.onBeforeRender; // null 을 넣으면 three 가 그리다 멈춘다(프로토타입의 빈 함수를 가린다) — 지워서 원래대로 돌린다
  });
}
export function makeBall(color, spec = null) {
  const file = spec?.shape === 'cube' ? CUBE_MODEL : spec?.shape === 'master' ? MASTER_MODEL : BALL_MODEL;
  if (hasModel(file)) { // 진짜 모델: 높이 1m·발바닥 원점으로 맞춰져 있으니 볼 크기로 줄이고 가운데를 원점에
    const g = new THREE.Group();
    const m = instantiate(file);
    const s = BALL_R * 2 * (spec?.shape === 'cube' ? 0.95 : 1);
    m.scale.setScalar(s); m.position.y = -BALL_R;
    m.userData.popT = 1; m.userData.targetScale = s;
    if (!spec?.shape && !spec?.plain) tintRed(m, color); // 몬스터볼(plain)은 원래 빨간 뚜껑 그대로
    else m.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); });
    m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(m);
    return g;
  }
  return makeDraftBall(color);
}
function makeDraftBall(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.07, 10, 32), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4 }));
  band.rotation.x = Math.PI / 2;
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0x20232e }));
  btn.position.set(0, 0, 0.3);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.325, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), new THREE.MeshStandardMaterial({ color, roughness: 0.3 }));
  body.castShadow = true;
  g.add(body, cap, band, btn);
  return g;
}

// 기술 빛덩이: 내 포켓몬 색으로 빛나는 구슬 + 은은한 빛
// 기술 종류(kind)별 투사체. 근접 기술(tackle/punch/scratch/peck)은 투사체 없이 돌진한다.
const MELEE = new Set(['tackle', 'punch', 'scratch', 'peck']);
const WHIP = new Set(['whip']);
function makeProjectile(kind, color, size = 1) {
  const g = new THREE.Group();
  const glow = (c, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, depthWrite: false })); g.add(m); };
  const std = (c, e = 1) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e });
  switch (kind) {
    case 'fire': {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.26 * size, 12, 10), std(0xff6a1a, 1.5)));
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22 * size, 0.7 * size, 10), std(0xffb347, 1.2)); tail.rotation.z = Math.PI / 2; tail.position.x = -0.4 * size; g.add(tail);
      glow(0xff8833, 0.45 * size); g.add(new THREE.PointLight(0xff6a1a, 4, 6)); break; }
    case 'water': {
      const jet = new THREE.Mesh(new THREE.CapsuleGeometry(0.16 * size, 0.7 * size, 6, 12), std(0x4fc3f7, 0.8)); jet.rotation.z = Math.PI / 2; g.add(jet);
      for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), std(0x9fe8ff, 0.6)); b.position.set(-0.3 - i * 0.15, (i % 2 ? 0.15 : -0.15), 0); g.add(b); }
      glow(0x4fc3f7, 0.4 * size); break; }
    case 'leaf': {
      for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.18 * size, 6), new THREE.MeshStandardMaterial({ color: 0x57b947, emissive: 0x2e8b57, emissiveIntensity: 0.6, side: THREE.DoubleSide })); l.scale.x = 0.55; const a = (i / 5) * Math.PI * 2; l.position.set(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0); l.rotation.set(a, a * 2, 0); g.add(l); }
      g.userData.spin = 14; break; }
    case 'bolt': {
      const pts = []; for (let i = 0; i < 6; i++) pts.push(new THREE.Vector3(-0.5 + i * 0.2, (i % 2 ? 0.14 : -0.14) * size, 0));
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffff66 })));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.14 * size, 10, 8), std(0xffee55, 2))); glow(0xffee55, 0.4 * size); g.add(new THREE.PointLight(0xffee55, 4, 6)); break; }
    case 'rock': { g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 * size, 0), new THREE.MeshStandardMaterial({ color: 0x8a94a6, roughness: 1 }))); g.userData.spin = 8; break; }
    case 'poison': { for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry((0.1 + (i % 3) * 0.05) * size, 10, 8), new THREE.MeshStandardMaterial({ color: 0xa06bd6, emissive: 0x6a2fa8, emissiveIntensity: 0.8, transparent: true, opacity: 0.85 })); b.position.set((i - 2) * 0.16, (i % 2 ? 0.12 : -0.1), 0); g.add(b); } break; }
    case 'bug': { const th = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2 * size, 6), std(0xffffff, 0.5)); th.rotation.z = Math.PI / 2; g.add(th); glow(0xffffff, 0.2); break; }
    case 'wind': { for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.15 + i * 0.12, 0.03, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })); r.rotation.y = Math.PI / 2; g.add(r); } g.userData.spin = 10; break; }
    case 'bone': { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7 * size, 8), new THREE.MeshStandardMaterial({ color: 0xf5f0e6 })); b.rotation.z = Math.PI / 2; g.add(b); for (const x of [-0.35, 0.35]) for (const y of [-0.08, 0.08]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshStandardMaterial({ color: 0xf5f0e6 })); k.position.set(x * size, y, 0); g.add(k); } g.userData.spin = 16; break; }
    case 'psychic': { for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.12 + i * 0.14, 0.035, 8, 24), std(0xff6bd6, 1.2)); r.rotation.y = Math.PI / 2; g.add(r); } glow(0xff6bd6, 0.45 * size); g.userData.spin = 6; break; }
    case 'ghost': { g.add(new THREE.Mesh(new THREE.SphereGeometry(0.3 * size, 12, 10), new THREE.MeshStandardMaterial({ color: 0x2a1d4d, emissive: 0x6a2fa8, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 }))); glow(0x9b5cff, 0.5 * size); g.add(new THREE.PointLight(0x9b5cff, 3, 6)); break; }
    case 'sing': { for (let i = 0; i < 3; i++) { const col = [0xff6b9d, 0xffd93d, 0x4fc3f7][i]; const n = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), std(col, 1)); n.position.set((i - 1) * 0.28, (i % 2) * 0.2, 0); g.add(n); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 5), std(col, 1)); st.position.set((i - 1) * 0.28 + 0.1, (i % 2) * 0.2 + 0.2, 0); g.add(st); } break; }
    default: return makeBolt(color, size);
  }
  return g;
}
function makeBolt(color, size = 1) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.2 * size, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: color, emissiveIntensity: 1.4 }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.36 * size, 12, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false }));
  const light = new THREE.PointLight(color, 3, 6);
  g.add(core, halo, light);
  return g;
}

export class Battle {
  constructor({ input, camera, say, sound, particles, confetti, party }) {
    Object.assign(this, { input, camera, say, sound, particles, confetti, party });
    this.active = false;
    this.el = document.getElementById('battle');
    this.tagEl = document.getElementById('battle-tag');
    this.tagNameEl = document.getElementById('tag-name');
    this.tagFillEl = document.getElementById('tag-fill');
    this.tagHpEl = document.getElementById('tag-hp');
    this.tagAtkEl = document.getElementById('tag-atk');
    this.infoEl = document.getElementById('poke-info');
    this.infoBodyEl = document.getElementById('poke-info-body');
    this.infoOpen = false;
    document.getElementById('btn-enemy-info').onclick = () => this.showInfo();
    document.getElementById('btn-info-close').onclick = () => this.hideInfo();
    this.infoEl.onclick = (e) => { if (e.target === this.infoEl) this.hideInfo(); };
    this.mineEl = document.getElementById('battle-mine');
    this.mineNameEl = document.getElementById('battle-mine-name');
    this.mineHpEl = document.getElementById('battle-mine-hp');
    this.mineHpNumEl = document.getElementById('battle-mine-hpnum');
    this.mineAtkEl = document.getElementById('battle-mine-atk');
    this.skillsEl = document.getElementById('battle-skills');
    this.msgEl = document.getElementById('battle-msg');
    this.bannerEl = document.getElementById('battle-banner');
    this.floatEl = document.getElementById('battle-float');
    this.ballBtn = document.getElementById('btn-ball');
    this.ballsEl = document.getElementById('battle-balls');
    this.onUseBall = null;   // (ballId) => true/false  main 이 재고를 관리한다
    this.getBalls = () => ({ bronze: 0, silver: 0, gold: 0, master: 0 });
    this.runBtn = document.getElementById('btn-run');
    this.ballBtn.onclick = () => this.throwBall();
    this.runBtn.onclick = () => this.leave();
    // 교체 팝업 (왼쪽 위 버튼): ◀ ▶ 로 넘기며 3D 모습·스탯·특징을 보고 교체한다
    this.switchBtn = document.getElementById('btn-switch');
    this.switchEl = document.getElementById('switch-modal');
    this.switchInfoEl = document.getElementById('switch-info');
    this.switchPosEl = document.getElementById('switch-pos');
    this.switchView = new View3D();
    this.switchBtn.onclick = () => this.openSwitch();
    document.getElementById('btn-switch-close').onclick = () => this.closeSwitch();
    document.getElementById('switch-prev').onclick = () => this.moveSwitch(-1);
    document.getElementById('switch-next').onclick = () => this.moveSwitch(1);
    document.getElementById('btn-switch-go').onclick = () => { const x = this.switchList?.[this.switchIdx]; this.closeSwitch(); if (x) this.switchTo(x); };
    // 넘버볼 만들기 팝업 (볼을 고를 때): 종류별로 블록을 넘버볼로 바꾼다
    this.craftBtn = document.getElementById('btn-craft');
    this.craftEl = document.getElementById('craft-modal');
    this.craftRowsEl = document.getElementById('craft-rows');
    this.craftBlocksEl = document.getElementById('craft-blocks');
    this.craftBtn.onclick = () => this.openCraft();
    // 풀어주기: 가짜 숫자를 깬 포켓몬을 볼을 쓰지 않고 놓아준다. 이긴 것은 이긴 것 — 블록과 승수는 그대로 받는다 (main 의 onReleased)
    this.releaseBtn = document.getElementById('btn-release');
    this.releaseBtn.onclick = () => this.release();
    // 가방 (기술 고를 때): 상점에서 산 물약을 쓴다. 쓰면 그 턴은 상대가 공격한다
    this.bagBtn = document.getElementById('btn-bag');
    this.bagEl = document.getElementById('bag-modal');
    this.bagRowsEl = document.getElementById('bag-rows');
    this.bagNoteEl = document.getElementById('bag-note');
    this.getItems = () => ({});     // main 이 넣어 준다
    this.onUseItem = null;          // (itemId, member) => 회복량 (0 이면 못 씀)
    this.bagBtn.onclick = () => this.openBag();
    document.getElementById('btn-bag-close').onclick = () => this.closeBag();
    document.getElementById('btn-bag-done').onclick = () => this.closeBag();
    this.catchEl = document.getElementById('catch-modal');
    document.getElementById('btn-catch-ok').onclick = () => { if (this.phase === 'success') this.end('caught'); };
    document.getElementById('btn-craft-close').onclick = () => this.closeCraft();
    document.getElementById('btn-craft-done').onclick = () => this.closeCraft();
    this.flying = [];
    this.sel = 0;
  }

  /** 대결이 벌어지는 바닥 높이. 바다 위(배를 타고 만난 포켓몬)면 수면 위에서 싸운다 */
  groundY(x, z) { const h = terrainHeight(x, z, this.player?.position.y); return this.floorY == null ? h : Math.max(h, this.floorY); } // refY: 층이 겹치는 지형(동굴탑)에서는 주인공이 선 층

  start({ creature, player, scene, member, onCaught, onLeave, onLost, onEscaped = null, onReleased = null, hideMeshes = [], decor = null, onWater = false, nextFoe = null, onSwapOut = null, onWon = null }) {
    Object.assign(this, { creature, player, scene, member, onCaught, onLeave, onLost, onEscaped, onReleased, decor, nextFoe, onSwapOut, onWon });
    // nextFoe: 연속 대결(넘버로켓단 팀). 붉은 숫자를 0으로 깨면 볼 없이 nextFoe(지금 상대)가 돌려준 다음 포켓몬으로 바뀌고, null 이면 다 이긴 것 (end('won') → onWon)
    this.floorY = onWater ? waterLevel() : null; // 물 위 대결: 바닥 대신 수면
    this.active = true;
    this.phase = 'enter';
    this.timer = 0;
    this.wobbles = 0;
    this.sel = 0;
    this.skill = null;
    this.shakeCam = 0;
    this.switched = false; this.firstMember = member; // 교체하면 대결이 끝날 때 새 포켓몬이 대표가 된다
    this.pp = new Map(); this.enemyPP = new Map(); // 이번 대결에서 쓴 기술 횟수 (남은 PP = skillPP − 쓴 횟수). 대결마다 새로
    this.switchOpen = false; this.craftOpen = false;
    this.switchEl.classList.add('hidden'); this.craftEl.classList.add('hidden'); this.craftBtn.classList.add('hidden');
    if (creature.hp == null) creature.hp = creature.data.baseHp;
    this.input.endFrame();
    this.sound.ensure();

    // 무대: 상대를 주인공 앞 일정 거리에, 내 포켓몬을 그 사이 왼쪽에 세우고 서로 마주 보게
    const m = creature.mesh.position, p = player.position;
    const dir = new THREE.Vector3(m.x - p.x, 0, m.z - p.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, -1);
    dir.normalize();
    let dist = 4.6 + (creature.data.scale || 1) * 0.8;
    // 상대가 나무·바위·벽 속에 서면 화면에서 가려진다. 막히면 옆으로 조금씩 돌려(그다음엔 가까이) 빈 자리를 찾는다.
    const clear = (x, z) => !insideObstacle(x, z, 0.9 + (creature.data.scale || 1) * 0.35) && !isBlocked(x, z, player.position.y);
    const spun = new THREE.Vector3();
    found: for (const dd of [dist, dist - 1.3, dist - 2.4, dist + 1.3]) {
      if (dd < 2.4) continue;
      for (const ang of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.3, -1.3]) {
        spun.copy(dir).applyAxisAngle(UP, ang);
        if (!clear(p.x + spun.x * dd, p.z + spun.z * dd)) continue;
        dir.copy(spun); dist = dd;
        break found;
      }
    }
    this.stageFrom = m.clone();
    this.stageTo = new THREE.Vector3(p.x + dir.x * dist, 0, p.z + dir.z * dist);
    this.stageTo.y = this.groundY(this.stageTo.x, this.stageTo.z);
    creature.mesh.rotation.y = Math.atan2(-dir.x, -dir.z);
    player.facing = Math.atan2(dir.x, dir.z);
    player.group.rotation.y = player.facing;
    this.dir = dir;
    const right = new THREE.Vector3(dir.z, 0, -dir.x);
    this.right = right;
    // 카메라는 주인공 자리 뒤 오른쪽 위에서 두 포켓몬을 함께 내려다본다 (주인공 눈높이가 아니라 두 포켓몬 중심 — 배 위·탈것 안·좁은 곳에서도
    // 무대가 가려지지 않는다). 주인공과 (대표가 아닌) 뒤따르던 친구들은 대결 동안 숨긴다.
    this.camPos = new THREE.Vector3().copy(p).addScaledVector(dir, -3.0).addScaledVector(right, 1.4);
    this.camPos.y = p.y + 3.0;
    // 상대보다 조금 앞(주인공 쪽)을 보면 상대는 화면 가운데 위쪽에 잡혀 아래 대결 패널에 가리지 않는다 (큰 보스도)
    this.camLook = new THREE.Vector3().copy(this.stageTo).addScaledVector(dir, -1.6);
    this.camLook.y = this.stageTo.y + 0.4;
    // 내 포켓몬은 화면 왼쪽 아래(가로 15%, 세로 68% 지점)에 발을 딛고 서서 상대를 본다.
    // 대결 카메라로 그 화면 좌표를 지면까지 되쏘아 자리를 정하므로 화면 비율이 달라도 패널에 가리지 않는다.
    const mine = member.mesh;
    this.mineFrom = mine.position.clone();
    const cam = this.camera.clone();
    cam.position.copy(this.camPos); cam.lookAt(this.camLook); cam.updateMatrixWorld();
    const ray = new THREE.Vector3(-0.7, -0.36, 0.5).unproject(cam).sub(this.camPos).normalize();
    const tGround = ray.y < -0.02 ? (this.groundY(p.x, p.z) - this.camPos.y) / ray.y : 5; // 배 위(갑판)에서도 내 포켓몬은 수면에 선다
    this.mineTo = new THREE.Vector3().copy(this.camPos).addScaledVector(ray, Math.max(3.5, Math.min(7, tGround)));
    this.mineTo.y = this.groundY(this.mineTo.x, this.mineTo.z);
    this.mineScale = partyScale(this.party.species(member)); // 내 포켓몬은 메가라도 2.4 까지
    // 둘이 서로 마주 본다: 내 포켓몬은 상대 자리를, 상대는 내 포켓몬 자리를 향한다
    this.mineYaw = Math.atan2(this.stageTo.x - this.mineTo.x, this.stageTo.z - this.mineTo.z);
    this.enemyYaw = Math.atan2(this.mineTo.x - this.stageTo.x, this.mineTo.z - this.stageTo.z);
    mine.rotation.set(0, this.mineYaw, 0);
    creature.mesh.rotation.y = this.enemyYaw;
    mine.visible = true;
    this.throwFrom = new THREE.Vector3().copy(this.camPos).addScaledVector(dir, 0.9).addScaledVector(right, 0.35);
    this.throwFrom.y -= 0.45;
    this.hidden = [];
    for (const o of [player.group, ...hideMeshes]) { if (o !== mine && o.visible) { o.visible = false; this.hidden.push(o); } }
    // 어두운 곳(동굴)에서는 대결 무대를 따로 밝힌다: 카메라 자리 등불 + 두 포켓몬 위 무대 조명. 안개도 잠시 멀리 민다.
    this.lights = [];
    if (player.lamp && player.lamp.intensity > 0) {
      const lamp = new THREE.PointLight(0xffd9a0, player.lamp.intensity, player.lamp.distance);
      lamp.position.copy(this.camPos);
      const enemySpot = new THREE.PointLight(0xfff3d6, 16, 18);
      enemySpot.position.set(this.stageTo.x, this.stageTo.y + 3.5, this.stageTo.z);
      const mineSpot = new THREE.PointLight(0xfff3d6, 10, 12);
      mineSpot.position.set(this.mineTo.x, this.mineTo.y + 3, this.mineTo.z);
      this.lights.push(lamp, enemySpot, mineSpot);
      for (const l of this.lights) scene.add(l);
      if (scene.fog) { this.fogFar = scene.fog.far; scene.fog.far = Math.max(scene.fog.far, 120); }
    }
    // 카메라와 두 포켓몬 사이를 가리는 나무·바위·풀숲 숨기기 (상대 쪽과 내 포켓몬 쪽 둘 다)
    restoreInstances(this.hiddenInstances || []); // 앞 대결에서 눌러 둔 게 남아 있으면 먼저 되돌린다
    this.hiddenInstances = [];
    if (decor) {
      const a = this.camPos, b = this.stageTo;
      const segs = [[a, b], [a, this.mineTo], [a, a]]; // 카메라→상대, 카메라→내 포켓몬, 그리고 카메라 바로 곁(나무 우듬지가 렌즈를 덮지 않게)
      for (const o of decor.children) {
        if (!o.visible) continue;
        if (o.isInstancedMesh) { hideBlockingInstances(o, segs, this.hiddenInstances); continue; } // 나무 한 그루만 골라 눌러 둔다
        const rad = (o.userData.radius || 3.2) + 0.5;
        if (!segs.some(([sa, sb]) => distToSegment(o.position, sa, sb) < rad)) continue;
        if (Math.hypot(o.position.x - b.x, o.position.z - b.z) > 30 && Math.hypot(o.position.x - this.mineTo.x, o.position.z - this.mineTo.z) > 30) continue;
        o.visible = false; this.hidden.push(o);
      }
    }

    this.tagNameEl.textContent = `${creature.isBoss ? '보스 ' : creature.elite ? '정예 ' : ''}${creature.data.name} Lv.${creature.level || 5}`;
    this.tagNameEl.style.color = colorForCount(creature.data.favoriteNumber || creature.data.baseHp);
    const myName = this.party.name(member);
    this.msgEl.textContent = creature.hp === creature.data.baseHp
      ? `${creature.data.name}의 체력은 ${creature.hp}, 공격력은 ${creature.data.baseAtk}! 가라, ${myName}!`
      : `체력이 ${creature.hp} 남아 있어. 이어서 싸우자, ${myName}!`;
    if (member.hp <= creature.data.baseAtk) this.msgEl.textContent += ` (조심해! 내 체력이 ${member.hp}밖에 없어)`;
    this.ballBtn.classList.add('hidden');
    this.ballsEl.classList.add('hidden');
    this.releaseBtn.classList.add('hidden');
    this.bannerEl.classList.add('hidden');
    this.runBtn.textContent = '도망치기';
    this.runBtn.classList.remove('primary');
    this.render();
    this.el.classList.remove('hidden');
    this.tagEl.classList.remove('hidden');
    this.placeTag();
    this.mineEl.classList.remove('hidden');
    document.body.classList.add('battle');
  }

  // 체력 칸: 숫자블록처럼 10개가 꽉 찬 묶음은 "10 막대" 하나로, 나머지는 낱개 칸으로. 묶음마다 색이 다르다(10·20·30… 단위를 한눈에)
  cubes(el, total, now, color) {
    el.innerHTML = '';
    for (let g = 0; g * 10 < total; g++) {
      const lo = g * 10, hi = Math.min(total, lo + 10);
      const col = g === 0 ? color : colorForCount(g + 1);
      const group = document.createElement('span');
      group.className = 'hp-group';
      if (hi - lo === 10 && (now >= hi || now <= lo)) { // 꽉 찬 10 묶음 (남아 있거나 다 잃었거나) → 막대 하나
        const bar = document.createElement('span');
        bar.className = 'hp-ten' + (now <= lo ? ' gone' : '');
        bar.style.background = col;
        bar.textContent = '10';
        group.appendChild(bar);
      } else {
        for (let i = lo; i < hi; i++) {
          const cube = document.createElement('span');
          cube.className = 'hp-cube' + (i >= now ? ' gone' : '');
          cube.style.background = col;
          group.appendChild(cube);
        }
      }
      el.appendChild(group);
    }
  }

  render() {
    const c = this.creature, m = this.member;
    // 상대: 머리 위 체력 바
    const ratio = Math.max(0, Math.min(1, c.hp / c.data.baseHp));
    this.tagFillEl.style.width = `${ratio * 100}%`;
    this.tagFillEl.style.background = ratio > 0.5 ? '#57b947' : ratio > 0.25 ? '#f7cf3e' : '#e8453c';
    this.tagHpEl.textContent = `❤ ${c.hp}/${c.data.baseHp}`;
    this.tagAtkEl.textContent = `· ⚔ ${c.data.baseAtk}`;
    this.mineNameEl.textContent = `${this.isMaster?.(m) ? '👑 ' : ''}${this.party.name(m)} Lv.${m.level}`;
    this.bagBtn.classList.toggle('hidden', this.phase !== 'choose' || !this.onUseItem);
    this.mineNameEl.style.color = this.party.color(m);
    const mr = Math.max(0, Math.min(1, m.hp / m.maxHp));
    this.mineHpEl.innerHTML = `<div class="tag-bar mine"><div class="mine-fill" style="width:${mr * 100}%;background:${mr > 0.5 ? '#57b947' : mr > 0.25 ? '#f7cf3e' : '#e8453c'}"></div></div>`;
    this.mineHpNumEl.textContent = `❤ ${Math.max(0, m.hp)}/${m.maxHp}`;
    this.mineAtkEl.textContent = `⚔ ${m.atk}`;

    // 기술 버튼: 열린 기술은 이름 + 피해, 아직 안 열린 다음 기술은 잠금 표시. 볼을 고르는 동안은 숨긴다
    this.skillsEl.innerHTML = '';
    this.skillsEl.classList.toggle('hidden', this.phase === 'dizzy' || this.phase === 'ball_fly' || this.phase === 'capture' || this.phase === 'wobble' || this.phase === 'released' || this.phase === 'breakout' || this.phase === 'foeOut' || this.phase === 'foeIn' || this.phase === 'victory');
    const unlocked = this.party.skills(m);
    this.sel = Math.max(0, Math.min(this.sel, unlocked.length - 1));
    const choosing = this.phase === 'choose';
    const sp = this.party.species(m), foeType = this.creature.data.type || '노말';
    unlocked.forEach((s, i) => {
      const b = document.createElement('button');
      const left = this.ppLeft(m, s), out = left <= 0;
      const ty = skillType(sp, s), mult = effectiveness(ty, foeType);
      b.className = 'skill' + (i === this.sel ? ' sel' : '') + (out ? ' out' : '');
      // 위: 그림 + 이름 (+ 종과 다른 속성이면 속성 꼬리표). 아래: 이 상대에게 줄 피해(상성 포함, 굉장하면 주황) · 남은 횟수
      b.innerHTML = `<span class="skill-top"><span class="skill-icon">${skillIcon(s)}</span><span class="skill-name">${s.name}</span>${ty !== (sp.type || '노말') ? `<span class="skill-type">${ty}</span>` : ''}</span><span class="skill-dmg${mult > 1 ? ' good' : mult < 1 ? ' bad' : ''}">${out ? '다 썼어' : `⚔ ${this.party.damage(m, s, mult)}${mult > 1 ? ' !!' : mult < 1 ? ' …' : ''}`}</span>${Number.isFinite(skillPP(s)) ? `<span class="skill-pp">${out ? '0' : left}/${skillPP(s)}번</span>` : ''}`;
      b.disabled = !choosing || out;
      b.onclick = () => { this.sel = i; this.useSkill(i); };
      this.skillsEl.appendChild(b);
    });
    for (const s of (this.party.species(m).skills || []).filter((s) => m.level < skillLevel(s))) { // 아직 못 쓰는 기술은 회색으로 (레벨이 오르면 열린다)
      const b = document.createElement('button');
      b.className = 'skill locked';
      b.innerHTML = `<span class="skill-top"><span class="skill-icon">${skillIcon(s)}</span><span class="skill-name">${s.name}</span></span><span class="skill-dmg">🔒 Lv.${skillLevel(s)}</span>`;
      b.disabled = true;
      this.skillsEl.appendChild(b);
    }
    const others = this.party.members.filter((x) => x !== m && !this.party.isFainted(x));
    this.switchBtn.classList.toggle('hidden', !(choosing && others.length));
    if (!choosing && this.switchOpen) this.closeSwitch();
    document.documentElement.style.setProperty('--battle-h', `${this.el.offsetHeight}px`); // 좁은 화면에서 내 포켓몬 패널을 조작판 위에 올리기 위해
  }

  // ----- 내 공격 -----
  useSkill(i) {
    if (this.phase !== 'choose') return;
    const skill = this.party.skills(this.member)[i];
    if (!skill) return;
    if (this.ppLeft(this.member, skill) <= 0) { this.msgEl.textContent = `${skill.name}은 이번 대결에서 다 썼어! 다른 기술을 고르자.`; return; }
    this.pp.set(`${this.member.uid}:${skill.name}`, (this.pp.get(`${this.member.uid}:${skill.name}`) || 0) + 1);
    this.skill = skill;
    this.phase = 'attack';
    this.phaseStart = this.timer;
    this.meleeHitDone = false;
    this.msgEl.textContent = `${this.party.name(this.member)}의 ${skill.name}!`;
    this.sound.throw_();
    this.render();
  }

  // ----- 포켓몬 교체 (한 턴을 쓴다: 바꾸는 동안 상대가 공격해 온다) -----
  openSwitch() {
    if (this.phase !== 'choose') return;
    this.switchList = this.party.members.filter((x) => x !== this.member && !this.party.isFainted(x));
    if (!this.switchList.length) return;
    this.switchIdx = 0;
    this.switchOpen = true;
    this.switchEl.classList.remove('hidden');
    this.renderSwitch();
    this.sound.click();
  }
  closeSwitch() { this.switchOpen = false; this.switchEl.classList.add('hidden'); this.switchView.stop(); }
  moveSwitch(d) { const n = this.switchList.length; this.switchIdx = (this.switchIdx + d + n) % n; this.sound.click(); this.renderSwitch(); }
  renderSwitch() {
    const x = this.switchList[this.switchIdx], sp = this.party.species(x), c = this.creature.data;
    const n = this.switchList.length;
    this.switchPosEl.textContent = `${this.switchIdx + 1} / ${n}`;
    const myType = sp.type || '노말', enemyType = c.type || '노말';
    const atkMult = effectiveness(myType, enemyType), defMult = effectiveness(enemyType, myType);
    const word = (m) => (m > 1 ? '<b class="good">굉장해! ×1.5</b>' : m < 1 ? '<b class="bad">별로… ×0.5</b>' : '보통');
    const skills = this.party.skills(x).map((s) => { const ty = skillType(sp, s), mu = effectiveness(ty, enemyType); return `${skillIcon(s)} ${s.name}${ty !== myType ? `(${ty})` : ''} <small>-${this.party.damage(x, s, mu)}${mu > 1 ? '!!' : mu < 1 ? '…' : ''}</small>`; }).join(' · ');
    this.switchInfoEl.innerHTML = `
      <div class="sw-name">${sp.name} <span class="party-type">${myType}</span></div>
      <div class="sw-stat"><span class="hp">❤ ${x.hp}/${x.maxHp}</span> <span class="atk">⚔ ${x.atk}</span></div>
      <div class="sw-row">🎯 ${skills || '기술 없음'}</div>
      <div class="sw-row">💥 ${c.name}(${enemyType})에게 내 공격: ${word(atkMult)}</div>
      <div class="sw-row">🛡 ${c.name}의 공격을 받으면: ${word(defMult === 1 ? 1 : defMult > 1 ? 0.5 : 1.5)}</div>
      ${sp.story ? `<div class="sw-story">📖 ${sp.story}</div>` : ''}
      <div class="sw-tip">바꾸는 동안 상대가 한 번 공격해!</div>`;
    this.switchView.show(document.getElementById('switch-view'), sp, () => this.switchOpen);
  }
  // ----- 넘버볼 만들기 팝업 -----
  openCraft() {
    if (this.phase !== 'dizzy') return;
    this.craftOpen = true;
    this.craftEl.classList.remove('hidden');
    this.renderCraft();
    this.sound.click();
  }
  closeCraft() { this.craftOpen = false; this.craftEl.classList.add('hidden'); if (this.phase === 'dizzy') this.renderBalls(); }
  renderCraft() {
    const stock = this.getBalls(), blocks = this.getBlocks ? this.getBlocks() : 0;
    this.craftBlocksEl.innerHTML = `내 블록 <b>${blocks}개</b> · ${gradeStars(this.creature.data.grade || 1)} ${this.creature.data.name}에게는 <b>${recommendedBall(this.creature.data.grade || 1).name}</b>이 잘 맞아`;
    this.craftRowsEl.innerHTML = '';
    for (const b of BALLS) {
      const row = document.createElement('div');
      row.className = 'ball-row';
      row.style.setProperty('--ball', b.css);
      row.innerHTML = `<span class="ball-dot big${b.shape ? ' ' + b.shape : ''}"></span><span class="ball-name">${b.name}</span><span class="ball-count">${stock[b.id] || 0}<small>개</small></span><span class="ball-pct-sm">${this.chanceFor(b.tier)}%</span><button ${blocks < b.cost ? 'disabled' : ''}>블록 ${b.cost}개로 만들기</button>`;
      row.querySelector('button').onclick = () => { if (this.onBuyBall?.(b.id)) { this.sound.pickup?.(); this.renderCraft(); } };
      this.craftRowsEl.appendChild(row);
    }
  }
  switchTo(x) {
    if (this.phase !== 'choose' || x === this.member || this.party.isFainted(x)) return;
    const old = this.member;
    old.mesh.visible = false;
    const mesh = x.mesh;
    this.scene.add(mesh);
    this.mineScale = partyScale(this.party.species(x));
    mesh.visible = true;
    mesh.scale.setScalar(this.mineScale);
    mesh.rotation.set(0, this.mineYaw, 0); // 상대를 마주 본다
    mesh.position.copy(this.mineTo);
    this.member = x;
    this.switched = true;
    this.mineFrom = this.mineTo.clone();
    this.particles.stars(this.scene, this.minePoint(), 14, new THREE.Color(this.party.color(x)).getHex(), 0.4);
    this.sound.throw_();
    this.startEnemyTurn(`가라, ${this.party.name(x)}! 바꾸는 사이에`);
    this.render();
  }

  targetPoint() {
    const c = this.creature;
    return c.mesh.position.clone().add(new THREE.Vector3(0, 0.7 * (c.data.scale || 1), 0));
  }
  minePoint() { return this.member.mesh.position.clone().add(new THREE.Vector3(0, 0.6 * this.mineScale, 0)); }

  launchBolt() {
    const color = new THREE.Color(this.party.color(this.member));
    const kind = this.skill.kind || 'tackle';
    const bolt = makeProjectile(kind, color, 0.8 + (this.skill.power || 1) * 0.4);
    const from = this.minePoint().addScaledVector(this.dir, 0.4);
    bolt.position.copy(from); bolt.lookAt(this.targetPoint()); bolt.rotateY(-Math.PI / 2); // 투사체의 +X 가 앞
    this.scene.add(bolt);
    const arc = kind === 'rock' || kind === 'bone' ? 1.4 : kind === 'bolt' ? 0.1 : kind === 'water' ? 0.35 : 0.6;
    const dur = kind === 'bolt' ? 0.22 : kind === 'rock' ? 0.55 : 0.38;
    this.flying.push({ mesh: bolt, from, to: this.targetPoint(), t: 0, dur, kind: 'bolt', arc, spin: bolt.userData.spin || 0, keepRot: true });
    this.particles.stars(this.scene, from, 6, color.getHex(), 0.3);
  }
  /** 엔터로 던질 때: 가진 것 중 추천 등급 이상에서 가장 싼 볼, 없으면 가진 것 중 제일 좋은 볼 */
  bestBall() {
    const stock = this.getBalls(), rec = recommendedBall(this.creature.data.grade || 1);
    const have = BALLS.filter((b) => stock[b.id] > 0);
    return (have.find((b) => b.tier >= rec.tier) || have[have.length - 1] || BALLS[0]).id;
  }
  isMelee() { return MELEE.has(this.skill?.kind || 'tackle'); }
  isWhip() { return WHIP.has(this.skill?.kind); }
  /** 덩굴채찍: 내 포켓몬에서 상대까지 물결치는 덩굴이 뻗어 나가 때리고 되감긴다 */
  whipStart() {
    const from = this.minePoint(), to = this.targetPoint();
    const mat = new THREE.MeshStandardMaterial({ color: 0x3f9d3a, emissive: 0x1f6b2a, emissiveIntensity: 0.5 });
    this.whip = { from, to, t: 0, mesh: null, mat, hit: false };
    this.sound.throw_();
  }
  whipUpdate(dt) {
    const w = this.whip; if (!w) return;
    w.t += dt / 0.55;
    const t = Math.min(1, w.t);
    const reach = t < 0.5 ? t * 2 : 1 - (t - 0.5) * 2; // 뻗었다가 되감긴다
    if (w.mesh) { this.scene.remove(w.mesh); w.mesh.geometry.dispose(); }
    const pts = [];
    const side = new THREE.Vector3(-this.dir.z, 0, this.dir.x);
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const p = w.from.clone().lerp(w.to, u * Math.max(0.02, reach));
      p.addScaledVector(side, Math.sin(u * Math.PI * 2 + this.timer * 30) * 0.25 * (1 - u) * reach);
      p.y += Math.sin(u * Math.PI) * 0.6 * reach;
      pts.push(p);
    }
    w.mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.06, 6, false), w.mat);
    this.scene.add(w.mesh);
    if (!w.hit && t >= 0.5) { w.hit = true; this.particles.stars(this.scene, w.to, 10, 0x57b947, 0.35); this.onBoltHit(); }
    if (t >= 1) { this.scene.remove(w.mesh); w.mesh.geometry.dispose(); this.whip = null; }
  }
  /** 근접 기술 효과: 할퀴기는 흰 발톱 자국, 펀치는 노란 충격 별, 쪼기는 작은 튐, 몸통박치기는 먼지 */
  meleeFx() {
    const kind = this.skill?.kind, at = this.targetPoint();
    if (kind === 'scratch') {
      for (let i = 0; i < 3; i++) { const slash = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); slash.position.copy(at).add(new THREE.Vector3((i - 1) * 0.22, 0, 0.3)); slash.lookAt(this.camera.position); slash.rotateZ(-0.6); this.scene.add(slash); this.flying.push({ mesh: slash, from: slash.position.clone(), to: slash.position.clone().add(new THREE.Vector3(0.1, -0.3, 0)), t: 0, dur: 0.35, kind: 'fx', arc: 0, keepRot: true }); }
      this.particles.stars(this.scene, at, 8, 0xffffff, 0.3);
    } else if (kind === 'punch') { this.particles.stars(this.scene, at, 14, 0xffd93d, 0.5); }
    else if (kind === 'peck') { this.particles.stars(this.scene, at, 8, 0xffffff, 0.25); }
    else { this.particles.cubes(this.scene, at.clone().setY(at.y - 0.4), 10, 0xd9c9a0); }
  }

  onBoltHit() {
    const c = this.creature;
    const mult = effectiveness(skillType(this.party.species(this.member), this.skill), c.data.type || '노말'); // 기술의 속성으로 상성을 본다
    const dmg = this.party.damage(this.member, this.skill, mult);
    const hitPos = this.targetPoint();
    c.hp = Math.max(0, c.hp - dmg);
    this.sound.hit();
    this.particles.cubes(this.scene, hitPos, 8 + Math.min(12, dmg), new THREE.Color(this.party.color(this.member)).getHex());
    this.showFloat(`-${dmg}${mult > 1 ? ' !!' : mult < 1 ? ' …' : ''}`, mult > 1 ? '#ff5a1f' : mult < 1 ? '#8899aa' : this.party.color(this.member), hitPos);
    const eff = effectWord(mult);
    if (eff) this.showBanner(eff, c.hp === 0 ? '가짜 숫자가 깨졌다!' : null); // 쓰러뜨렸으면 상성 알림 다음에 이어서
    if (mult > 1) this.onSuperHit?.(skillType(this.party.species(this.member), this.skill), c.data.type || '노말'); // 상성 스티커 (main)
    this.squash = 0.35;
    this.shakeCam = 0.15;
    if (c.hp === 0 && this.nextFoe) { this.koFoe(hitPos, eff); this.render(); return; }
    if (c.hp === 0) {
      this.phase = 'dizzy';
      this.msgEl.textContent = `${eff ? eff + ' ' : ''}${c.data.name}의 가짜 숫자가 깨졌어! 넘버볼을 던져 친구가 되자!`;
      if (!eff) this.showBanner('가짜 숫자가 깨졌다!'); // 상성 알림이 있으면 그 다음에 저절로 뜬다
      this.ballsEl.classList.remove('hidden');
      this.renderBalls();
      this.releaseBtn.classList.remove('hidden');
      this.autoAim(); // 기본은 휙 던지기: 추천 볼을 바로 손에 쥐어 준다 (볼 고르기·쉬운 던지기·풀어주기는 오른쪽 아래 "볼 바꾸기")
      this.particles.stars(this.scene, hitPos, 12, 0xffd93d);
      // 머리 위에 씌워져 있던 붉은 숫자가 조각나 흩어진다 (넘버로켓단의 가짜 숫자, docs/02_storyline.md)
      this.particles.cubes(this.scene, this.targetPoint().add(new THREE.Vector3(0, 0.9 * (c.data.scale || 1), 0)), 18, 0xe8453c);
    } else {
      this.startEnemyTurn(`${eff ? eff + ' ' : ''}${c.data.name}의 체력이 ${c.hp} 남았어!`);
    }
    this.render();
  }

  /** 연속 대결: 상대의 붉은 숫자가 깨졌다. 잡지 않고 다음 포켓몬으로 (없으면 승리) */
  koFoe(hitPos, eff) {
    const c = this.creature;
    this.nextC = this.nextFoe(c) || null;
    this.phase = 'foeOut'; this.phaseStart = this.timer;
    this.particles.stars(this.scene, hitPos, 12, 0xffd93d);
    this.particles.cubes(this.scene, this.targetPoint().add(new THREE.Vector3(0, 0.9 * (c.data.scale || 1), 0)), 18, 0xe8453c);
    this.sound.fanfare();
    const word = this.nextC ? '붉은 숫자가 깨졌다!' : '모두 되돌렸다!';
    if (eff) this.showBanner(eff, word); else this.showBanner(word);
    this.msgEl.textContent = this.nextC
      ? `${josa(c.data.name, '이가')} 제 숫자를 되찾고 돌아갔어! 다음은 ${josa(this.nextC.data.name, '이야')}!`
      : `${josa(c.data.name, '이가')} 제 숫자를 되찾았어! 로켓단의 포켓몬을 모두 되돌렸어!`;
  }
  /** 이번 대결에서 이 기술을 더 쓸 수 있는 횟수 */
  ppLeft(m, s) { return skillPP(s) - (this.pp.get(`${m.uid}:${s.name}`) || 0); }

  // ----- 상대의 반격 -----
  /** 상대도 내 포켓몬처럼 레벨에 맞는 기술을 쓴다: 종의 skills 중 상대 레벨(creature.level)로 열린 것 가운데 하나를 고른다.
   *  센 기술일수록 자주 고르지만(가중치 = 위력), 늘 가장 센 것만 쓰진 않아 매번 피해가 조금씩 다르다. 피해 = 공격력 × 기술 위력 × 속성 상성. */
  pickEnemySkill() {
    const c = this.creature, lv = c.level || 5;
    const all = c.data.skills || [];
    const open = all.filter((sk, i) => (i === 0 || lv >= skillLevel(sk)) && (this.enemyPP.get(sk.name) || 0) < skillPP(sk)); // 상대도 PP 를 쓴다
    if (!open.length) return null;
    const total = open.reduce((a, sk) => a + (sk.power || 1), 0);
    let r = Math.random() * total;
    for (const sk of open) { r -= sk.power || 1; if (r <= 0) return sk; }
    return open[open.length - 1];
  }
  /** 상대 차례 시작: 기술을 고르고 "OO의 △△!" 하고 알린 뒤 웅크리기(enemyWind) → 돌진(enemyLunge) → onEnemyHit */
  startEnemyTurn(prefix = '') {
    const c = this.creature;
    this.enemySkill = this.pickEnemySkill();
    if (this.enemySkill) this.enemyPP.set(this.enemySkill.name, (this.enemyPP.get(this.enemySkill.name) || 0) + 1);
    this.msgEl.textContent = `${prefix ? prefix + ' ' : ''}${c.data.name}의 ${this.enemySkill ? `${skillIcon(this.enemySkill)} ${this.enemySkill.name}` : '공격'}!`;
    this.phase = 'enemyWind';
    this.phaseStart = this.timer;
  }
  onEnemyHit() {
    const c = this.creature, m = this.member;
    const sk = this.enemySkill;
    const mult = effectiveness(skillType(c.data, sk), this.party.type(m)); // 상대 기술의 속성으로 상성을 본다
    const dmg = Math.max(1, Math.round(c.data.baseAtk * (sk?.power || 1) * mult));
    this.enemyEff = effectWord(mult);
    m.hp = Math.max(0, m.hp - dmg);
    const pos = this.minePoint();
    this.sound.hit();
    this.particles.cubes(this.scene, pos, 8, colorForCount(c.data.favoriteNumber || c.data.baseHp));
    this.showFloat(`-${dmg}${mult > 1 ? ' !!' : mult < 1 ? ' …' : ''}`, '#c0392b', pos);
    this.mineHurt = 0.4;
    this.shakeCam = 0.25;
    this.render();
  }

  afterEnemyTurn() {
    const c = this.creature, m = this.member;
    if (m.hp <= 0) {
      this.phase = 'lost';
      this.phaseStart = this.timer;
      this.showBanner('앗, 졌다…');
      this.msgEl.textContent = `${josa(this.party.name(m), '이가')} 기절했어… 오박사님께 치료받아야 해. 올린 공격력과 체력은 그대로야!`;
      this.runBtn.textContent = '돌아가기 ▶';
      this.runBtn.classList.add('primary');
      this.sound.bounce();
    } else {
      this.phase = 'choose';
      const used = this.enemySkill ? `${c.data.name}의 ${this.enemySkill.name}! ` : '';
      this.msgEl.textContent = `${used}${this.enemyEff ? this.enemyEff + ' ' : ''}${c.data.name} 체력 ${c.hp}, 내 체력 ${m.hp}. 다음 기술을 고르자!`;
    }
    this.render();
  }

  // ----- 넘버볼 던지기 -----
  /** 어질어질할 때 넘버볼 고르기 버튼들 (재고·잡힐 확률) */
  /** 잡힐 확률 (등급·볼 + 이 포켓몬에게 실패한 만큼 보너스) */
  chanceFor(tier) { return Math.min(100, catchChance(this.creature.data.grade || 1, tier) + (this.creature.catchBonus || 0) + (this.throwBonus || 0)); } // throwBonus: 손으로 던질 때 커브볼·타이밍 보너스 (그 한 번만)
  renderBalls() {
    this.ballsEl.innerHTML = '';
    const stock = this.getBalls();
    for (const b of BALLS) {
      const n = stock[b.id] || 0, pct = this.chanceFor(b.tier);
      if (b.id === 'master' && !n) continue; // 마스터볼은 가지고 있을 때만 (볼 넷은 2×2, 마스터볼은 그 아래 한 줄 가득)
      const btn = document.createElement('button');
      btn.className = 'ball-btn' + (n ? '' : ' none') + (b.id === 'master' ? ' master' : '');
      btn.style.setProperty('--ball', b.css);
      btn.innerHTML = `<span class="ball-dot${b.shape ? ' ' + b.shape : ''}"></span><span class="ball-name">${b.name.replace('볼', '')}</span><span class="ball-n">×${n}</span><span class="ball-pct">${pct}%</span>`;
      btn.title = `잡힐 확률 ${pct}%`;
      btn.disabled = !n;
      btn.onclick = () => (this.easyThrow() ? this.throwBall(b.id) : this.startAim(b.id));
      this.ballsEl.appendChild(btn);
    }
    // 던지는 방법 바꾸기: 👆 휙 던지기(손으로) ↔ 🔘 쉬운 던지기(누르면 바로). 기기에 기억
    const mode = document.createElement('button');
    mode.className = 'throw-mode';
    const lv = getThrowLevel(), next = THROW_LEVELS[(THROW_LEVELS.indexOf(lv) + 1) % THROW_LEVELS.length];
    mode.textContent = `던지기: ${lv.emoji} ${lv.name} → ${next.emoji} ${next.name}로 바꾸기`; // 도감 상점에서도 바꿀 수 있다
    mode.onclick = () => { setThrowLevel(next.id); this.sound.click(); this.renderBalls(); this.autoAim(); }; // 휙 던지기로 바꾸면 바로 볼을 쥔다
    this.ballsEl.appendChild(mode);
    this.craftBtn.classList.toggle('hidden', !this.onBuyBall); // 팝업에서 블록을 넘버볼로 바꾼다
  }
  /** 휙 던지기 모드면 가진 볼 가운데 추천 볼을 바로 쥐어 준다 (볼이 하나도 없으면 볼 버튼·만들기 화면 그대로) */
  autoAim() {
    if (this.easyThrow() || this.phase !== 'dizzy') return;
    const stock = this.getBalls(), id = this.bestBall();
    if ((stock[id] || 0) > 0) this.startAim(id);
  }
  easyThrow() { return getThrowLevel().id === 'button'; }

  // ----- 휙 던지기 (포켓몬고처럼): 볼을 손가락으로 잡고 위로 밀어 던진다 -----
  // · 잡은 채로 빙글빙글 돌리면 커브볼 (+10%p), 상대 둘레의 원이 작을 때 맞히면 나이스 +5 · 그레이트 +10 · 엑설런트 +20 %p
  // · 원 색은 지금 잡힐 확률 (초록 쉬움 → 노랑 → 빨강 어려움). 빗나가면 볼은 줄지 않고 다시 던진다
  startAim(ballId) {
    if (this.phase !== 'dizzy') return;
    const spec = BALL_BY_ID[ballId] || BALLS[0];
    if (!((this.getBalls()[spec.id] || 0) > 0)) { this.msgEl.textContent = `${spec.name}이 없어! 블록으로 만들 수 있어.`; return; }
    if (!this.padEl) {
      const el = document.createElement('div'); el.id = 'throw-pad'; el.className = 'hidden';
      el.innerHTML = '<div class="throw-ring"><i></i></div><div class="throw-ball"><span></span></div><div class="throw-hint"></div><button class="throw-cancel">🔄 볼 바꾸기</button>';
      document.body.appendChild(el); this.padEl = el;
      this.ringEl = el.querySelector('.throw-ring'); this.tballEl = el.querySelector('.throw-ball'); this.hintEl = el.querySelector('.throw-hint');
      el.querySelector('.throw-cancel').onclick = (e) => { e.stopPropagation(); this.endAim(); this.renderBalls(); this.ballsEl.classList.remove('hidden'); this.releaseBtn.classList.remove('hidden'); this.craftBtn.classList.toggle('hidden', !this.onBuyBall); this.msgEl.textContent = '던질 볼을 골라! (👆 휙 던지기 / 🔘 쉬운 던지기는 아래에서 바꿔)'; }; // 볼 고르기·쉬운 던지기·풀어주기·만들기
      el.addEventListener('pointerdown', (e) => this.aimDown(e));
      el.addEventListener('pointermove', (e) => this.aimMove(e));
      el.addEventListener('pointerup', (e) => this.aimUp(e));
      el.addEventListener('pointercancel', () => this.resetAimBall());
    }
    this.aim = { spec, drag: null, curve: false, busy: false };
    this.throwBonus = 0;
    this.tballEl.style.setProperty('--ball', spec.css);
    this.tballEl.className = 'throw-ball' + (spec.shape ? ' ' + spec.shape : '');
    this.resetAimBall();
    this.hintEl.textContent = `${spec.name}을 잡고 위로 휙! 빙글빙글 돌리면 커브볼 · 원이 작을 때 맞히면 보너스`;
    this.padEl.classList.remove('hidden');
    this.ballsEl.classList.add('hidden'); this.craftBtn.classList.add('hidden'); this.releaseBtn.classList.add('hidden');
    this.msgEl.textContent = '👆 볼을 위로 휙 던져!';
  }
  endAim() { this.aim = null; this.padEl?.classList.add('hidden'); }
  resetAimBall() { if (!this.tballEl) return; if (this.aim) { this.aim.drag = null; this.aim.curve = false; } this.tballEl.style.left = '50%'; this.tballEl.style.top = ''; this.tballEl.style.bottom = '18%'; this.tballEl.classList.remove('curve', 'held'); }
  aimDown(e) {
    const A = this.aim; if (!A || A.busy || e.target.closest('.throw-cancel')) return;
    const r = this.tballEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (Math.hypot(e.clientX - cx, e.clientY - cy) > Math.max(70, r.width)) return; // 볼 근처를 잡아야
    A.drag = { cx: e.clientX, cy: e.clientY, pts: [{ x: e.clientX, y: e.clientY, t: performance.now() }], ang: null, turn: 0 };
    this.padEl.setPointerCapture?.(e.pointerId);
    this.tballEl.classList.add('held');
  }
  aimMove(e) {
    const A = this.aim, D = A?.drag; if (!D) return;
    const now = performance.now();
    D.pts.push({ x: e.clientX, y: e.clientY, t: now }); if (D.pts.length > 40) D.pts.shift();
    this.tballEl.style.left = `${e.clientX}px`; this.tballEl.style.top = `${e.clientY}px`; this.tballEl.style.bottom = 'auto';
    // 빙글빙글: 잡은 자리 둘레를 돈 각도를 모은다 (한 바퀴 넘으면 커브볼)
    const dx = e.clientX - D.cx, dy = e.clientY - D.cy;
    if (Math.hypot(dx, dy) > 18) { const a = Math.atan2(dy, dx); if (D.ang != null) { let d = a - D.ang; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; D.turn += d; } D.ang = a; }
    if (!A.curve && Math.abs(D.turn) > Math.PI * 2) { A.curve = true; A.curveDir = Math.sign(D.turn); this.tballEl.classList.add('curve'); this.sound.pickup(); this.hintEl.textContent = '✨ 커브볼 준비! 이제 위로 휙!'; }
  }
  aimUp(e) {
    const A = this.aim, D = A?.drag; if (!D) return;
    A.drag = null; this.tballEl.classList.remove('held');
    // 손을 떼기 직전 0.12초 동안 움직인 만큼이 던진 빠르기. 화면이 잠깐 멈춰 점이 하나뿐이면 바로 앞 점으로 (0.15초로 쳐서)
    const now = performance.now(), recent = D.pts.filter((p) => now - p.t < 120), p0 = recent.length >= 2 ? recent[0] : (D.pts[D.pts.length - 2] || D.pts[0]);
    const dt = Math.max(16, Math.min(150, now - p0.t)), vx = (e.clientX - p0.x) / dt, vy = (p0.y - e.clientY) / dt; // px/ms (위로 + )
    const L = getThrowLevel(); // 던지기 난이도 (맞는 폭·커브 보정·세기)
    if (vy < 0.5 || p0.y - e.clientY < 40) { this.resetAimBall(); this.hintEl.textContent = '조금 더 세게, 위로 휙 밀어 봐!'; return; }
    // 상대(원)까지 날아갔을 때의 가로 위치로 맞았는지 본다. 커브볼은 원 쪽으로 반쯤 휘어 준다
    const rr = this.ringEl.getBoundingClientRect(), tx = rr.left + rr.width / 2, ty = rr.top + rr.height / 2;
    const tFly = Math.max(0, e.clientY - ty) / (vy || 1);
    let px = e.clientX + vx * tFly;
    if (A.curve) px += (tx - px) * (L.curve ?? 0.3); // 커브볼은 원 쪽으로 조금 휘어 준다
    const tol = Math.max(34, (rr.width / 2) * (L.tol ?? 0.85)) * (A.curve ? 1.1 : 1); // 맞는 폭: 바깥 원의 85% (예전엔 1.5배라 너무 쉽게 맞았다)
    const pw = L.power ?? 1.2, strong = vy > pw || (vy > pw * 0.67 && e.clientY - ty < 220); // 너무 약하면 앞에 떨어진다 (멀리 있을수록 세게)
    const hit = strong && Math.abs(px - tx) <= tol;
    const s = this.ringScale || 1, timing = s < 0.45 ? ['엑설런트!', 20] : s < 0.65 ? ['그레이트!', 10] : s < 0.85 ? ['나이스!', 5] : null;
    // 3D 공은 손가락을 뗀 자리에서 출발한다 (예전엔 늘 화면 오른쪽 아래 같은 자리에서 상대 쪽으로 날아가, 어떻게 던져도 왼쪽으로 가는 것처럼 보였다)
    A.release = { x: e.clientX, y: e.clientY, px, ty };
    if (!hit) return this.aimMiss(px > tx ? 1 : -1, strong);
    const bonus = (timing ? timing[1] : 0) + (A.curve ? 10 : 0);
    this.throwBonus = bonus;
    const spec = A.spec, curve = A.curve, curveDir = A.curveDir || 1;
    this.endAim();
    if (bonus) this.showBanner(`${timing ? timing[0] : ''}${curve ? ' 커브볼!' : ''} +${bonus}%`.trim());
    this.throwBall(spec.id, { curve, curveDir, keepBonus: true, from: this.releasePoint(A.release) });
  }
  /** 화면 좌표(x, y)를 카메라에서 depth 만큼 떨어진 3D 점으로 */
  screenToWorld(x, y, depth) {
    this.camera.updateMatrixWorld();
    const v = new THREE.Vector3((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1, 0.5).unproject(this.camera);
    return v.sub(this.camera.position).normalize().multiplyScalar(depth).add(this.camera.position);
  }
  /** 손가락을 뗀 자리 (카메라 앞 1.6m). 없으면 예전 던지는 자리 */
  releasePoint(r) { return r ? this.screenToWorld(r.x, r.y, 1.6) : this.throwFrom.clone(); }
  aimMiss(side, strong) {
    const A = this.aim; A.busy = true;
    this.tballEl.style.bottom = '-30%'; this.tballEl.style.top = 'auto';
    // 3D 로도 볼이 상대 옆으로 빗나가 떨어진다 (볼은 줄지 않는다)
    // 손가락이 향한 쪽 그대로 빗나간다: 상대 깊이에서 화면의 그 가로 위치(px)로 떨어진다 (약하면 앞에)
    const ball = makeBall(A.spec.color, A.spec), r = A.release, from = this.releasePoint(r), tp = this.targetPoint();
    let to;
    if (r) {
      const W = window.innerWidth, x = Math.max(-0.2 * W, Math.min(1.2 * W, r.px));
      to = this.screenToWorld(x, r.ty, tp.distanceTo(this.camera.position));
      if (!strong) to.lerp(from, 0.45);
    } else to = tp.clone().addScaledVector(new THREE.Vector3(this.dir.z, 0, -this.dir.x), side * 1.8).addScaledVector(this.dir, strong ? 0.8 : -1.6);
    to.y = this.groundY(to.x, to.z) + 0.2;
    this.scene.add(ball); this.flying.push({ mesh: ball, from, to, t: 0, dur: 0.75, kind: 'miss', arc: strong ? 1.4 : 0.8 });
    this.sound.throw_();
    this.msgEl.textContent = strong ? '아깝다, 옆으로 빗나갔어! 볼은 그대로야. 다시 던져 봐!' : '너무 약했어! 앞에 떨어졌어. 볼은 그대로야.';
    setTimeout(() => { if (this.aim === A) { A.busy = false; this.resetAimBall(); this.hintEl.textContent = '다시! 원을 향해 위로 휙'; } }, 900);
  }
  /** 매 프레임: 상대 둘레 원 (자리·크기·색) */
  aimTick() {
    if (!this.aim || !this.ringEl) return;
    const c = this.creature, sc = c.data.scale || 1;
    const p = this.targetPoint().clone(); this.camera.updateMatrixWorld();
    const v = p.project(this.camera), W = window.innerWidth, H = window.innerHeight;
    const edge = this.targetPoint().clone().add(new THREE.Vector3(0.9 * sc, 0, 0)).project(this.camera);
    const R = Math.max(40, Math.min(160, Math.abs(edge.x - v.x) * W / 2));
    this.ringScale = 0.3 + 0.7 * (0.5 + 0.5 * Math.cos(this.timer * 2.4));
    const pct = this.chanceFor(this.aim.spec.tier || 1);
    this.ringEl.style.left = `${((v.x + 1) / 2) * W}px`; this.ringEl.style.top = `${((1 - v.y) / 2) * H}px`;
    if (!this.aim.drag && !this.aim.busy && this.tballEl) this.tballEl.style.left = `${Math.max(40, Math.min(W - 40, ((v.x + 1) / 2) * W))}px`; // 쥔 볼은 상대 바로 아래에: 똑바로 위로 밀면 상대에게 간다 (상대가 가운데에서 조금 비켜 있어 똑바로 던져도 옆으로 빗나가던 것)
    this.ringEl.style.width = this.ringEl.style.height = `${R * 2}px`;
    this.ringEl.style.setProperty('--ring', pct >= 80 ? '#2ecc71' : pct >= 50 ? '#f7cf3e' : '#e8453c');
    this.ringEl.firstChild.style.transform = `translate(-50%, -50%) scale(${this.ringScale})`;
  }
  throwBall(ballId = 'bronze', opt = {}) {
    if (this.phase !== 'dizzy') return;
    if (!opt.keepBonus) this.throwBonus = 0;
    this.endAim();
    const spec = BALL_BY_ID[ballId] || BALLS[0];
    if (this.onUseBall && !this.onUseBall(spec.id)) { this.msgEl.textContent = `${spec.name}이 없어! 도감의 넘버볼 탭에서 블록으로 바꿀 수 있어.`; return; }
    this.ballSpec = spec;
    const ball = makeBall(spec.color, spec);
    const from = opt.from ? opt.from.clone() : this.throwFrom.clone(); // 휙 던지기: 손가락을 뗀 자리에서
    this.scene.add(ball);
    this.flying.push({ mesh: ball, from, to: this.targetPoint(), t: 0, dur: 0.7, kind: 'ball', arc: 1.6, curve: opt.curve ? (opt.curveDir || 1) : 0 });
    this.ball = ball;
    this.phase = 'ball_fly';
    this.ballBtn.classList.add('hidden');
    this.ballsEl.classList.add('hidden');
    this.craftBtn.classList.add('hidden');
    this.releaseBtn.classList.add('hidden');
    this.msgEl.textContent = `${spec.name} 던지기!`;
    this.sound.throw_();
  }

  /** 상대 머리 위에 이름표·체력 바를 놓는다 (화면 좌표로 투영) */
  placeTag() {
    const c = this.creature;
    if (!c || !this.active) return;
    const top = c.mesh.position.clone().add(new THREE.Vector3(0, 1.25 * (c.data.scale || 1), 0));
    this.camera.updateMatrixWorld();
    const v = top.project(this.camera);
    this.tagEl.style.left = `${((v.x + 1) / 2) * window.innerWidth}px`;
    this.tagEl.style.top = `${Math.max(70, ((1 - v.y) / 2) * window.innerHeight - 12)}px`;
    this.tagEl.style.visibility = c.mesh.visible && v.z < 1 ? 'visible' : 'hidden';
  }

  /** (i) 상대 포켓몬 상세: 특징·기술·진화·이야기 */
  showInfo() {
    const d = this.creature.data;
    const strong = strongAgainst(d.type || '노말'), weak = weakTo(d.type || '노말');
    const skills = (d.skills || []).map((s) => `<span>${skillIcon(s)} ${s.name} <small>(Lv.${skillLevel(s)}↑ ×${s.power})</small></span>`).join('');
    const evo = d.evolution ? `<div class="row">✨ 진화: Lv.${d.evolution.level ?? 16}${d.evolution.mega ? ` + 메가블럭 ${d.evolution.mega}개` : ''} → <b>${(Array.isArray(d.evolution.to) ? d.evolution.to.map((t) => this.speciesName?.(t.id)).filter(Boolean).join(' / ') : this.speciesName?.(d.evolution.to)) || '?'}</b></div>` : '';
    const img = this.thumb ? this.thumb(d) : null;
    this.infoBodyEl.innerHTML = `
      <h2>${img ? `<img src="${img}" alt="">` : ''}<span>${d.isBoss || d.boss ? '보스 ' : ''}${d.name} <small style="font-size:14px;color:#777">${d.type} 속성</small></span></h2>
      <div class="row">Lv.<b>${this.creature.level || 5}</b> · ❤ 체력 <b>${this.creature.hp}/${d.baseHp}</b> · ⚔ 공격 <b>${d.baseAtk}</b> · 성격: <b>${d.personality || '-'}</b></div>
      <div class="row">등급: <b>${gradeStars(d.grade || 1)} ${GRADES[d.grade || 1]}</b> · 추천 넘버볼: <b>${recommendedBall(d.grade || 1).name}</b></div>
      <div class="row">💪 강함: <b>${strong.length ? strong.join('·') : '-'}</b> &nbsp; 😖 약함: <b>${weak.length ? weak.join('·') : '-'}</b></div>
      <div class="row">기술: <span class="skill-list">${skills}</span></div>
      ${evo}
      <div class="story">📖 ${d.story || '아직 알려진 이야기가 없어.'}</div>
      <div class="row" style="color:#999;font-size:13px">상대 속성에 강한 포켓몬을 대표로 하면 피해가 1.5배! (닫기: ✕ 또는 ESC)</div>`;
    this.infoEl.classList.remove('hidden');
    this.infoOpen = true;
    this.sound.click();
  }
  hideInfo() { this.infoEl.classList.add('hidden'); this.infoOpen = false; }

  showFloat(text, color, worldPos = this.targetPoint()) {
    const v = worldPos.project(this.camera);
    this.floatEl.textContent = text;
    this.floatEl.style.color = color;
    const cv = document.getElementById('game');
    const W = cv.clientWidth || window.innerWidth, H = cv.clientHeight || window.innerHeight;
    this.floatEl.style.left = `${((v.x + 1) / 2) * W}px`;
    this.floatEl.style.top = `${((1 - v.y) / 2) * H - 40}px`;
    this.floatEl.classList.remove('hidden');
    this.floatEl.classList.remove('pop'); void this.floatEl.offsetWidth; this.floatEl.classList.add('pop');
    this.floatTimer = 1.0;
  }
  /** 큰 글씨 알림. after: 이 알림이 끝나면 이어서 띄울 알림 (한 번에 쓰러뜨려도 "효과가 굉장했다!"가 먼저 보이게) */
  showBanner(text, after = null) {
    this.bannerNext = after;
    this.bannerEl.textContent = text;
    this.bannerEl.classList.remove('hidden');
    this.bannerEl.classList.remove('pop'); void this.bannerEl.offsetWidth; this.bannerEl.classList.add('pop');
    this.bannerTimer = 1.6;
  }

  leave() {
    if (!this.active) return;
    if (this.phase === 'success') { this.end('caught'); return; } // 성공 연출은 버튼/키로 바로 넘길 수 있다
    if (this.phase === 'lost') { this.end('lost'); return; }
    if (this.phase === 'released') { this.end('released'); return; }
    if (this.phase === 'victory') { this.end('won'); return; }
    if (this.phase !== 'choose' && this.phase !== 'dizzy' && this.phase !== 'enter') return; // 연출 중엔 못 나감
    this.end('later');
  }

  end(result) {
    this.endAim();
    this.active = false;
    for (const f of this.flying) this.scene.remove(f.mesh);
    this.flying = [];
    if (this.ball) { this.scene.remove(this.ball); this.ball = null; }
    const c = this.creature;
    c.mesh.scale.setScalar(c.data.scale || 1);
    c.mesh.rotation.z = 0;
    c.mesh.visible = true;
    c.mesh.position.copy(this.stageTo);
    const mine = this.member.mesh;
    mine.scale.setScalar(this.mineScale);
    mine.rotation.z = 0;
    mine.visible = true;
    for (const m of this.hidden || []) m.visible = true;
    this.hidden = [];
    restoreInstances(this.hiddenInstances || []); // 잠시 눌러 두었던 나무·바위 그루 되돌리기
    this.hiddenInstances = [];
    for (const l of this.lights || []) this.scene.remove(l);
    this.lights = [];
    if (this.fogFar != null) { this.scene.fog.far = this.fogFar; this.fogFar = null; }
    this.el.classList.add('hidden');
    this.tagEl.classList.add('hidden');
    this.hideInfo();
    this.mineEl.classList.add('hidden');
    document.body.classList.remove('battle');
    this.bannerEl.classList.add('hidden');
    this.floatEl.classList.add('hidden');
    this.closeSwitch(); this.switchBtn.classList.add('hidden');
    this.catchEl.classList.add('hidden');
    this.craftOpen = false; this.craftEl.classList.add('hidden'); this.craftBtn.classList.add('hidden');
    this.releaseBtn.classList.add('hidden');
    this.closeBag(); this.bagBtn.classList.add('hidden');
    if (this.switched) this.onSwitched?.(this.member, this.firstMember); // 새 포켓몬이 대표로 따라온다
    if (result === 'caught') this.onCaught?.();
    else if (result === 'released') this.onReleased?.();
    else if (result === 'won') this.onWon?.();
    else if (result === 'lost') this.onLost?.();
    else if (result === 'escaped') this.onEscaped?.();
    else this.onLeave?.();
  }

  update(dt) {
    if (!this.active) return;
    const c = this.creature, m = c.mesh, mine = this.member.mesh;
    this.timer += dt;
    mine.rotation.y = this.mineYaw; m.rotation.y = this.enemyYaw; // 서로 마주 보기 (대결 시작 프레임에 따라오기 코드가 덮어쓴 것도 되돌린다)

    // 카메라 & 무대 진입
    const k = 1 - Math.exp(-dt * 5);
    this.camera.position.lerp(this.camPos, k);
    if (this.shakeCam > 0) {
      this.shakeCam -= dt;
      this.camera.position.x += (Math.random() - 0.5) * 0.12;
      this.camera.position.y += (Math.random() - 0.5) * 0.12;
    }
    this.camera.lookAt(this.camLook);
    this.placeTag();
    if (this.infoOpen || this.switchOpen || this.craftOpen || this.bagOpen) { // 팝업이 열려 있으면 조작은 잠시 멈춘다 (ESC 로 닫기)
      if (this.input.wasPressed('cancel')) { this.hideInfo(); this.closeSwitch(); this.closeCraft(); this.closeBag(); }
      return;
    }
    if (this.phase === 'enter') {
      const t = Math.min(1, this.timer / 0.6);
      m.position.lerpVectors(this.stageFrom, this.stageTo, easeOut(t));
      m.position.y = this.groundY(m.position.x, m.position.z) + Math.sin(t * Math.PI) * 1.2;
      mine.position.lerpVectors(this.mineFrom, this.mineTo, easeOut(t));
      mine.position.y = this.groundY(mine.position.x, mine.position.z) + Math.sin(t * Math.PI) * 0.8;
      if (t >= 1) { this.phase = 'choose'; this.render(); }
    }

    // 입력: ↑↓←→ 기술 고르기, 엔터/스페이스 사용, 1~4 바로 사용, ESC 나중에
    const unlocked = this.party.skills(this.member);
    if (this.phase === 'choose') {
      if (this.input.wasPressed('right') || this.input.wasPressed('down')) { this.sel = (this.sel + 1) % unlocked.length; this.sound.click(); this.render(); }
      if (this.input.wasPressed('left') || this.input.wasPressed('up')) { this.sel = (this.sel - 1 + unlocked.length) % unlocked.length; this.sound.click(); this.render(); }
      SKILL_KEYS.forEach((key, i) => { if (this.input.wasPressed(key) && unlocked[i]) { this.sel = i; this.useSkill(i); } });
    }
    if (this.input.wasPressed('action') || this.input.wasPressed('jump')) {
      if (this.phase === 'choose') this.useSkill(this.sel);
      else if (this.phase === 'dizzy') this.throwBall(this.bestBall());
      else if (this.phase === 'success') this.end('caught');
      else if (this.phase === 'released') this.end('released');
      else if (this.phase === 'victory') this.end('won');
      else if (this.phase === 'lost') this.end('lost');
    }
    if (this.input.wasPressed('cancel')) this.leave();

    this.whipUpdate(dt);
    this.aimTick(); // 휙 던지기: 상대 둘레 타이밍 원
    // 날아가는 것들 (포물선)
    for (const f of this.flying) {
      f.t += dt / f.dur;
      const t = Math.min(1, f.t);
      f.mesh.position.lerpVectors(f.from, f.to, t);
      f.mesh.position.y += Math.sin(t * Math.PI) * (f.arc ?? 1.6);
      if (f.curve) f.mesh.position.addScaledVector(new THREE.Vector3(this.dir.z, 0, -this.dir.x), f.curve * Math.sin(t * Math.PI) * 1.1); // 커브볼은 옆으로 휘어 날아간다
      if (f.keepRot) { if (f.spin) f.mesh.rotateX(dt * f.spin); }
      else if (f.kind === 'ball') f.mesh.rotation.x += dt * 9; // 넘버볼은 앞으로 구르듯
      else { f.mesh.rotation.x += dt * 6; f.mesh.rotation.y += dt * 4; }
      if (t >= 1) {
        if (f.kind !== 'ball') this.scene.remove(f.mesh); // 넘버볼은 그대로 남아 상대에게 맞고 튕겨 떨어진다
        f.done = true;
        if (f.kind === 'bolt') this.onBoltHit();
        else if (f.kind === 'ball') this.startCapture();
      }
    }
    this.flying = this.flying.filter((f) => !f.done);

    // 내 포켓몬: 돌진, 맞았을 때 흔들림, 숨쉬기
    const mineGround = this.groundY(this.mineTo.x, this.mineTo.z);
    if (this.phase !== 'enter') {
      mine.position.copy(this.mineTo);
      mine.position.y = mineGround + Math.abs(Math.sin(this.timer * 3)) * 0.05;
      if (this.phase === 'attack') {
        if (this.isWhip()) { // 채찍: 제자리에서 살짝 앞으로 기울며 덩굴을 뻗는다
          const t = Math.min(1, (this.timer - this.phaseStart) / 0.3);
          mine.position.addScaledVector(this.dir, Math.sin(t * Math.PI) * 0.4);
          if (t >= 1) { this.phase = 'bolt'; this.whipStart(); }
        } else if (this.isMelee()) { // 근접: 상대에게 돌진, 가장 가까울 때 피해, 돌아오기
          const t = Math.min(1, (this.timer - this.phaseStart) / 0.62);
          const reach = Math.sin(t * Math.PI);
          mine.position.lerpVectors(this.mineTo, this.stageTo, reach * 0.78);
          mine.position.y = this.groundY(mine.position.x, mine.position.z) + reach * 0.7;
          if (!this.meleeHitDone && t >= 0.5) { this.meleeHitDone = true; this.meleeFx(); this.onBoltHit(); }
          if (t >= 1 && this.phase === 'attack') this.phase = 'choose';
        } else {
          const t = Math.min(1, (this.timer - this.phaseStart) / 0.42);
          mine.position.addScaledVector(this.dir, Math.sin(t * Math.PI) * 1.3);
          mine.position.y += Math.sin(t * Math.PI) * 0.5;
          if (t >= 1) { this.phase = 'bolt'; this.launchBolt(); }
        }
      }
      if (this.mineHurt > 0) {
        this.mineHurt -= dt;
        mine.position.addScaledVector(this.dir, -Math.sin(this.mineHurt * 8) * 0.3);
        mine.rotation.z = Math.sin(this.mineHurt * 40) * 0.15;
      } else mine.rotation.z = 0;
      if (this.phase === 'lost') {
        const t = Math.min(1, (this.timer - this.phaseStart) / 0.6);
        mine.rotation.z = t * Math.PI / 2;
        mine.position.y = mineGround + 0.3 * this.mineScale * t;
        if (this.timer - this.phaseStart > 2.4) this.end('lost');
      }
    }
    tickModel(mine, dt, this.phase === 'attack' ? 'walk' : 'idle');

    // 상대 리액션
    const base = c.data.scale || 1;
    const ground = this.groundY(m.position.x, m.position.z);
    if (this.phase === 'choose' || this.phase === 'attack' || this.phase === 'bolt' || this.phase === 'lost') {
      m.position.copy(this.stageTo);
      m.position.y = ground + Math.abs(Math.sin(this.timer * 4)) * 0.12;
      if (this.squash > 0) { this.squash -= dt; const s = 1 + Math.sin(this.squash * 9) * 0.25; m.scale.set(base * (2 - s), base * s, base * (2 - s)); }
      else m.scale.setScalar(base);
      if (this.phase === 'lost') m.position.y = ground + Math.abs(Math.sin(this.timer * 8)) * 0.5; // 이겼다고 폴짝폴짝
    } else if (this.phase === 'foeOut') { // 붉은 숫자가 깨진 상대: 빙글 돌며 작아져 사라진다 → 다음 상대가 위에서 내려온다
      const t = Math.min(1, (this.timer - this.phaseStart) / 1.1);
      m.position.copy(this.stageTo); m.position.y = ground + t * 1.2;
      m.rotation.y = this.enemyYaw + t * Math.PI * 4;
      m.scale.setScalar(base * Math.max(0.01, 1 - t));
      if (t >= 1) {
        m.visible = false;
        this.onSwapOut?.(c);
        const n = this.nextC; this.nextC = null;
        if (n) {
          this.creature = n;
          if (n.hp == null) n.hp = n.data.baseHp;
          this.enemyPP = new Map();
          n.mesh.visible = true; n.mesh.scale.setScalar(0.01); n.mesh.position.copy(this.stageTo);
          this.tagNameEl.textContent = `${n.data.name} Lv.${n.level || 5}`;
          this.tagNameEl.style.color = colorForCount(n.data.favoriteNumber || n.data.baseHp);
          this.phase = 'foeIn'; this.phaseStart = this.timer;
          this.sound.throw_();
        } else {
          this.phase = 'victory';
          this.tagEl.classList.add('hidden');
          this.runBtn.textContent = '계속하기 ▶';
          this.runBtn.classList.add('primary');
        }
        this.render();
      }
    } else if (this.phase === 'foeIn') {
      const t = Math.min(1, (this.timer - this.phaseStart) / 0.7);
      m.visible = true;
      m.position.copy(this.stageTo); m.position.y = ground + (1 - easeOut(t)) * 2.5;
      m.scale.setScalar(base * Math.max(0.01, easeOut(t)));
      if (t >= 1) {
        m.scale.setScalar(base);
        this.phase = 'choose';
        this.msgEl.textContent = `${c.data.name} 등장! 체력 ${c.hp}, 공격력 ${c.data.baseAtk}. 가라, ${this.party.name(this.member)}!`;
        this.render();
      }
    } else if (this.phase === 'victory') {
      mine.position.y = mineGround + Math.abs(Math.sin(this.timer * 8)) * 0.4; // 내 포켓몬은 기뻐서 폴짝폴짝
    } else if (this.phase === 'enemyWind') {
      // 반격 준비: 살짝 웅크렸다가
      const t = Math.min(1, (this.timer - this.phaseStart) / 0.55);
      m.position.copy(this.stageTo);
      m.position.y = ground;
      m.scale.set(base * (1 + t * 0.15), base * (1 - t * 0.15), base * (1 + t * 0.15));
      if (t >= 1) { this.phase = 'enemyLunge'; this.phaseStart = this.timer; this.enemyHitDone = false; this.sound.throw_(); }
    } else if (this.phase === 'enemyLunge') {
      // 내 포켓몬 쪽으로 돌진했다가 돌아온다. 가장 가까울 때 피해
      const t = Math.min(1, (this.timer - this.phaseStart) / 0.6);
      const reach = Math.sin(t * Math.PI);
      m.position.lerpVectors(this.stageTo, this.mineTo, reach * 0.75);
      m.position.y = this.groundY(m.position.x, m.position.z) + reach * 0.9;
      m.scale.setScalar(base);
      if (!this.enemyHitDone && t >= 0.5) { this.enemyHitDone = true; this.onEnemyHit(); }
      if (t >= 1) this.afterEnemyTurn();
    } else if (this.phase === 'dizzy' || this.phase === 'ball_fly') {
      m.rotation.z = Math.sin(this.timer * 6) * 0.25;
      m.position.y = ground;
      m.scale.setScalar(base);
    } else if (this.phase === 'capture') {
      // 1) 흡수 (0.65초): 볼은 상대 앞 공중에 멈춰 천천히 돌고, 상대는 빨간 빛이 되어 작아지며 볼 속으로 빨려 들어간다
      // 2) 떨어짐 (0.5초): 볼이 닫히고 포물선으로 앞 땅에 떨어진다 → wobble (흔들림)
      const SUCK = 0.65, DROP = 0.5;
      const el = this.timer - this.captureStart;
      if (el < SUCK) {
        const t = el / SUCK;
        this.ball.position.copy(this.ballHold);
        this.ball.position.y += Math.sin(this.timer * 6) * 0.05; // 공중에 떠서 살짝 흔들
        this.ball.rotation.set(0, this.ballFace + Math.sin(this.timer * 5) * 0.12, 0); // 앞면을 보인 채 살짝 갸웃
        m.scale.setScalar(base * (1 - easeOut(t)));
        m.position.lerp(this.ballHold, Math.min(1, dt * 6));
        if (Math.random() < 0.6) this.particles.stars(this.scene, m.position.clone().add(new THREE.Vector3(0, 0.3 * m.scale.x, 0)), 2, 0xff6a6a, 0.25);
        if (t > 0.9 && m.visible) { m.visible = false; this.particles.stars(this.scene, this.ballHold, 8, 0xffffff, 0.3); this.sound.hit(); ballOnTop(this.ball, false); } // 볼이 닫힌다
      } else {
        const t = Math.min(1, (el - SUCK) / DROP);
        m.visible = false;
        this.ball.position.lerpVectors(this.ballHold, this.ballLand, t);
        this.ball.position.y += Math.sin(t * Math.PI) * 0.6;
        this.ball.rotation.set(0, this.ballFace, 0); // 떨어지는 동안에도 앞면
        if (t >= 1) { this.ball.position.copy(this.ballLand); this.ball.rotation.set(0, this.ballFace, 0); this.phase = 'wobble'; this.wobbleStart = this.timer; this.wobbles = 0; this.sound.bounce(); }
      }
    } else if (this.phase === 'wobble') {
      const bt = this.timer - this.wobbleStart;
      // 공이 땅에 떨어진 뒤 0.55초마다 흔들림 (총 3번), 그다음 잡혔는지 판정
      const groundY = this.groundY(this.ball.position.x, this.ball.position.z) + 0.32;
      this.ball.position.y += (groundY - this.ball.position.y) * Math.min(1, dt * 6);
      const idx = Math.floor((bt - 0.3) / 0.55);
      const local = ((bt - 0.3) % 0.55) / 0.55;
      this.ball.rotation.y = this.ballFace ?? 0;
      if (bt > 0.3 && idx < 3) {
        this.ball.rotation.z = Math.sin(local * Math.PI * 2) * 0.55 * (1 - local);
        if (idx > this.wobbles - 1 && local < 0.05) { this.wobbles = idx + 1; this.sound.bounce(); }
      } else this.ball.rotation.z = 0;
      if (bt > 0.3 + 3 * 0.55 + 0.35) {
        const pct = this.chanceFor(this.ballSpec?.tier || 1);
        if (this.catchRoll == null) this.catchRoll = Math.random() * 100;
        if (this.catchRoll < pct) this.startSuccess(); else this.startEscape();
      }
    } else if (this.phase === 'breakout') { // 볼이 열리고 튀어나와 제자리로 폴짝폴짝 돌아온 뒤 반격
      const t = Math.min(1, (this.timer - this.escapeStart) / 1.1);
      m.visible = true;
      m.scale.setScalar(base * Math.min(1, t * 3));
      m.position.lerpVectors(this.ballLand || this.stageTo, this.stageTo, t);
      m.position.y = this.groundY(m.position.x, m.position.z) + Math.abs(Math.sin(t * 9)) * 0.5;
      m.rotation.z = 0;
      if (t >= 1) { this.showFloat(`+${Math.max(1, Math.round(c.data.baseHp * 0.15))}`, '#57b947', this.targetPoint()); this.startEnemyTurn(`${c.data.name}의 반격!`); this.render(); }
    } else if (this.phase === 'released') { // 풀어줬다: 상대는 제 숫자를 되찾고 기뻐 폴짝폴짝, 내 포켓몬도 이겼다고 폴짝폴짝
      const t = this.timer - this.releaseStart;
      m.visible = true; m.rotation.z = 0; m.scale.setScalar(base);
      m.position.copy(this.stageTo).addScaledVector(this.dir, Math.min(1, t / 1.2) * 1.5);
      m.position.y = this.groundY(m.position.x, m.position.z) + Math.abs(Math.sin(t * 9)) * 0.45;
      mine.position.y = mineGround + Math.abs(Math.sin(this.timer * 8)) * 0.4;
      if (Math.random() < 0.2) this.particles.stars(this.scene, m.position.clone().add(new THREE.Vector3(0, 0.8 * base, 0)), 2, colorForCount(c.data.favoriteNumber || c.data.baseHp), 0.3);
    } else if (this.phase === 'success') {
      m.visible = false; // 상대는 볼 안에 있다 (잡았다 팝업에 그림으로 나온다)
      if (this.ball) { // 볼은 땅에 그대로, 반짝이며 살짝 튄다
        const groundY = this.groundY(this.ball.position.x, this.ball.position.z) + 0.32;
        this.ball.position.y = groundY + Math.abs(Math.sin((this.timer - this.successStart) * 9)) * 0.18 * Math.max(0, 1 - (this.timer - this.successStart));
        this.ball.rotation.z = 0;
        if (Math.random() < 0.25) this.particles.stars(this.scene, this.ball.position.clone().add(new THREE.Vector3(0, 0.4, 0)), 2, 0xffd93d, 0.3);
      }
      mine.position.y = mineGround + Math.abs(Math.sin(this.timer * 8)) * 0.4; // 내 포켓몬은 기뻐서 폴짝폴짝
      if (this.timer - this.successStart > 0.9 && !this.catchShown) this.showCatchPopup(); // 잠깐 기뻐한 뒤 "잡았다!" 팝업 (버튼을 눌러야 끝난다)
    }
    if (this.phase !== 'enter') tickModel(m, dt, 'idle');

    // 플로팅 텍스트/배너 타이머
    if (this.floatTimer > 0) { this.floatTimer -= dt; if (this.floatTimer <= 0) this.floatEl.classList.add('hidden'); }
    if (this.bannerTimer > 0) { this.bannerTimer -= dt; if (this.bannerTimer <= 0) { if (this.bannerNext) this.showBanner(this.bannerNext); else this.bannerEl.classList.add('hidden'); } }
  }

  startCapture() { // 볼이 상대에게 맞았다: 상대 앞 공중에 멈춰 열리고, 상대가 빛이 되어 빨려 들어간 뒤 닫혀서 앞 땅에 떨어진다
    this.phase = 'capture';
    this.captureStart = this.timer;
    this.catchRoll = null;
    this.ballHit = this.targetPoint();
    this.ballHold = this.ballHit.clone().addScaledVector(this.dir, -(0.6 + 0.35 * (this.creature.data.scale || 1))); // 상대 몸 바로 앞 (몸에 안 가려지게)
    this.ballHold.y = Math.max(this.ballHold.y, this.groundY(this.ballHold.x, this.ballHold.z) + 0.9);
    this.ball.position.copy(this.ballHold);
    this.ballFace = Math.atan2(-this.dir.x, -this.dir.z); // 볼 앞면(버튼)이 카메라(내 쪽)를 보게
    this.ball.rotation.set(0, this.ballFace, 0);
    ballOnTop(this.ball, true); // 흡수되는 동안 상대가 볼 위로 겹쳐도 볼이 보이게
    this.ballLand = new THREE.Vector3().copy(this.stageTo).addScaledVector(this.dir, -1.9);
    this.ballLand.y = this.groundY(this.ballLand.x, this.ballLand.z) + 0.32;
    this.sound.hit();
    this.particles.stars(this.scene, this.ball.position, 14, 0xffffff, 0.35);
    this.showFloat('탁!', '#fff', this.ballHit);
  }

  /** 볼에서 튀어나왔다: 도망가지 않는다. 기운을 조금(최대 체력의 15%) 되찾고 반격한 뒤 대결이 이어진다.
   *  다시 체력을 0으로 만들면 또 볼을 던질 수 있고, 실패할 때마다 잡힐 확률이 RETRY_BONUS 만큼 올라간다 (catchBonus). */
  startEscape() {
    this.throwBonus = 0;
    this.phase = 'breakout';
    this.escapeStart = this.timer;
    const c = this.creature;
    c.mesh.position.copy(this.ball.position);
    this.particles.stars(this.scene, this.ball.position, 16, 0xffffff, 0.5);
    this.particles.cubes(this.scene, this.ball.position, 8, this.ballSpec?.color || 0xffffff);
    this.scene.remove(this.ball); this.ball = null;
    this.sound.bounce();
    c.catchBonus = (c.catchBonus || 0) + RETRY_BONUS;
    const max = c.data.baseHp, heal = Math.max(1, Math.round(max * 0.15));
    c.hp = Math.min(max, (c.hp || 0) + heal);
    this.showBanner('앗, 튀어나왔다!');
    this.msgEl.textContent = `${josa(c.data.name, '이가')} ${this.ballSpec?.name || '넘버볼'}에서 튀어나왔어! 기운을 조금 되찾고(체력 ${c.hp}) 덤벼든다. 다시 쓰러뜨리면 잡힐 확률이 ${RETRY_BONUS}% 올라가!`;
    this.ballsEl.classList.add('hidden');
    this.releaseBtn.classList.add('hidden');
    this.runBtn.textContent = '도망치기';
    this.render();
  }
  // ----- 가방: 기술을 고르는 차례에 물약을 쓴다. 쓰면 그 턴은 상대의 공격 -----
  openBag() {
    if (this.phase !== 'choose' || !this.onUseItem) return;
    this.bagOpen = true;
    this.bagEl.classList.remove('hidden');
    this.renderBag();
    this.sound.click();
  }
  closeBag() { this.bagOpen = false; this.bagEl.classList.add('hidden'); }
  renderBag() {
    const items = this.getItems(), m = this.member;
    this.bagNoteEl.textContent = `${this.party.name(m)} ❤ ${m.hp}/${m.maxHp} · 아이템을 쓰면 이번 차례는 상대가 공격해`;
    this.bagRowsEl.innerHTML = '';
    for (const it of ITEMS) {
      const n = items[it.id] || 0, ok = n > 0 && canUseItem(it, m);
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `<span class="item-emoji">${it.emoji}</span><span><div class="item-name">${it.name}</div><div class="item-desc">${it.desc}</div></span><span class="ball-count">${n}<small>개</small></span><button ${ok ? '' : 'disabled'}>쓰기</button>`;
      row.querySelector('button').onclick = () => this.useItem(it);
      this.bagRowsEl.appendChild(row);
    }
  }
  useItem(it) {
    if (this.phase !== 'choose') return;
    const m = this.member;
    const healed = this.onUseItem(it.id, m);
    if (!healed) { this.renderBag(); return; }
    this.closeBag();
    this.sound.fanfare();
    this.particles.stars(this.scene, this.minePoint(), 14, 0x7ed957, 0.4);
    this.showFloat(`+${healed}`, '#57b947', this.minePoint());
    this.startEnemyTurn(`${it.emoji} ${it.name}! ${this.party.name(m)}의 체력이 ${m.hp}이 됐어.`);
    this.render();
  }
  /** 풀어주기: 어질어질한 상대를 볼 없이 놓아준다. 이긴 보상(블록·승수)은 main 의 onReleased 가 준다 */
  release() {
    if (this.phase !== 'dizzy') return;
    const c = this.creature;
    this.phase = 'released';
    this.releaseStart = this.timer;
    this.ballBtn.classList.add('hidden');
    this.ballsEl.classList.add('hidden');
    this.craftBtn.classList.add('hidden');
    this.releaseBtn.classList.add('hidden');
    this.closeCraft();
    this.particles.stars(this.scene, this.targetPoint(), 20, 0xffd93d, 0.5);
    this.sound.fanfare();
    this.showBanner('풀어줬다!');
    this.msgEl.textContent = `${josa(c.data.name, '이가')} 제 숫자 ${josa(String(c.data.favoriteNumber), '을를')} 되찾고 돌아갔어! 넘버볼은 안 썼고, 이긴 보상은 그대로 받아. (같은 포켓몬을 또 풀어주면 블록은 없어)`;
    this.runBtn.textContent = '계속하기 ▶';
    this.runBtn.classList.add('primary');
    this.render();
  }
  showCatchPopup() {
    this.catchShown = true;
    const d = this.creature.data;
    const img = this.thumb ? this.thumb(d) : null;
    const imgEl = document.getElementById('catch-img');
    if (img) { imgEl.src = img; imgEl.hidden = false; } else imgEl.hidden = true;
    document.getElementById('catch-name').textContent = `${d.boss ? '보스 ' : ''}${d.name}`;
    document.getElementById('catch-sub').textContent = `${d.type} 속성 · ❤ ${d.baseHp} · ⚔ ${d.baseAtk} · 좋아하는 숫자 ${d.favoriteNumber} · 친구가 됐어!`;
    this.catchEl.classList.remove('hidden');
  }
  startSuccess() {
    this.throwBonus = 0;
    this.phase = 'success';
    this.successStart = this.timer;
    this.catchShown = false;
    const c = this.creature;
    c.mesh.position.copy(this.ball.position);
    c.mesh.position.y = this.groundY(c.mesh.position.x, c.mesh.position.z);
    const at = this.ball.position.clone().add(new THREE.Vector3(0, 0.4, 0)); // 볼은 땅에 남겨 두고(대결이 끝날 때 치운다) 그 둘레에서 축하
    this.particles.stars(this.scene, at, 28, 0xffd93d);
    this.particles.stars(this.scene, at, 16, colorForCount(c.data.favoriteNumber || c.data.baseHp));
    this.confetti.burst(160);
    this.sound.fanfare();
    this.showBanner(`잡았다! ${c.data.name}!`);
    this.msgEl.textContent = `${josa(c.data.name, '이가')} 제 숫자를 기억했어 — ${c.data.favoriteNumber}! 이제 친구야. 도감에서 대표로 고를 수 있어.`;
    this.runBtn.textContent = '계속하기 ▶';
    this.runBtn.classList.add('primary');
  }
}
