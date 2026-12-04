import * as THREE from 'three';
import { Input } from './input.js';
import { buildWorld, buildTown, terrainHeight, inHole, isBlocked, insideObstacle, setActiveTerrain, waterLevel, canSail, WORLD, TOWN } from './world.js';
import { tickFx } from './fx.js';
import { buildMegaShrine, shrineName, shrineHeightAt, SHRINE_PILLARS } from './mega.js';
import { buildArena, ARENA } from './arena.js';
import { buildGym } from './gym.js';
import { makePillSprite } from './world.js';
import { reachMap, fixSpots } from './reach.js';
import { buildCave } from './cave.js';
import { buildVolcano } from './volcano.js';
import { buildSea } from './sea.js';
import { buildDeepSea } from './deepsea.js';
import { buildSpace } from './space.js';
import { buildLab } from './lab.js';
import { buildSchool } from './school.js';
import { buildHome } from './home.js';
import { buildThunder } from './thunder.js';
import { buildTower, TOWER, TOWER_TOP, Y11, floorY, floorOfY, landingAt, towerLevelBand, LAND_W, towerCeiling } from './tower.js';
import { Study, emptySchool, loadSchool, rollSchoolDay, homeworkOf, HW_BONUS } from './study.js';
import { buildHive } from './hive.js';
import { PLANETS, PLANET_BY_ZONE, buildPlanet, planetSvg } from './planets.js';
import { WarpFx } from './ufo.js';
import { strongAgainst, weakTo, skillIcon } from './types.js';
import { portrait, setPortraitRenderer } from './portrait.js';
import { setOffscreenRenderer } from './offscreen.js';
import { BALLS, BALL_BY_ID, GRADES, gradeStars, recommendedBall, catchChance } from './balls.js';
import { Player, PLAYER_MODEL, PLAYER_NAME } from './player.js';
import { TRAINERS, trainerOf, DEFAULT_TRAINER, AFFINITY_EXP } from './trainers.js';
import { makeCar, CAR_MODEL, CAR_NAME } from './car.js';
import { Creature, buildDraftMesh, bossZoneOf, bossOverride, partyScale } from './creatures.js';
import { preloadModels, onModelLoaded, swapDraftWithModel, tickModel, hasModel } from './models.js';
import { makeNpc } from './npc.js';
import { buildIntro } from './intro.js';
import { Numberblock, FollowChain, buildNumberblockMesh, animateNumberblock, GOLD_BLOCK, SILVER_BLOCK } from './numberblocks.js';
import { NUMBER_COLORS, colorForCount } from './palette.js';
import { Battle, BALL_MODEL, CUBE_MODEL, MASTER_MODEL } from './battle.js';
import { Confetti, Particles, Sound } from './effects.js';
import { Bgm, trackFor } from './bgm.js';
import { Ambient } from './ambient.js';
import { setupSky } from './skyenv.js';
import { streamDist } from './yakushima.js';
import { riverDist } from './sondoong.js';
import { DuelStage } from './duelstage.js';
import { Dex } from './dex.js';
import { Party, friendStats, expFor, expNeed, STARTER_LEVEL, MAX_LEVEL } from './party.js';
import { ITEMS, ITEM_BY_ID, emptyItems, canUseItem, applyItem, STONES, STONE_BY_ID, randomStone } from './items.js';
import { Quiz } from './quiz.js';
import { listSaves, loadSave, saveGame, deleteSave, formatWhen } from './save.js';
import { cloud, validName, validPin } from './cloud.js';
import { weekKey, weekRange, weekScore, emptyWeek, rankEntry, renderRankRows, WEIGHTS, TOP_N } from './rank.js';
import { emptyLearn, loadLearn, rollWeek, learnSummary, TIER_NAME } from './learn.js';
import { emptyGoals, loadGoals, rollDay, goalAdd, allDone, checkStickers, MISSION_BY_ID, MISSION_BALL, BONUS_BALL, STICKERS, stickerCount, emptyAttend, loadAttend, stampAttend, ATTEND_GIFTS, dayKey } from './goals.js';
import { Photo } from './photo.js';
import { Ghosts, makeEmoteSprite, PHRASES } from './presence.js';
import { snapshotMon, snapshotTeam, acceptPatch, readyPatch, switchPatch, attackPatch, potionPatch, duelCardHtml, duelStageHtml, duelTagHtml, sideOf, teamOf, activeMon, curIdx, DUEL_REWARD, DUEL_KEEP_MS, DUEL_TEAM, DUEL_POTIONS } from './duel.js';
import { GRUNTS, ROCKETS_ON, buildGruntMesh, addWhiteFlag, removeWhiteFlag, addBrainwashRing } from './rocket.js';
import { makeBlockMesh, makeNumberSprite, rand, josa } from './util.js';

// ---------- 기본 세팅 ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // 태블릿(2x)에서 픽셀 수를 줄여 빠르게
// 캔버스 크기는 CSS(화면 전체)가 정하고, 그리기 버퍼는 실제 캔버스 크기에 맞춘다.
// 휴대폰은 주소창이 접히거나 화면이 돌아가도 resize 이벤트가 안 올 때가 있어 매 프레임 확인한다.
let fitW = 0, fitH = 0, onFit = null; // onFit: 인트로 무대 카메라도 같이 맞춘다 (인트로가 만들어진 뒤 설정)
function fitRenderer() {
  const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
  if (!w || !h || (w === fitW && h === fitH)) return;
  fitW = w; fitH = h;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  onFit?.(w / h);
}
renderer.shadowMap.enabled = true;
setPortraitRenderer(renderer); // 말풍선 얼굴 그림도 이 렌더러로 그린다 (컨텍스트를 따로 만들지 않는다)
setOffscreenRenderer(renderer); // 도감 액자 그림·360° 보기도 이 렌더러로 (따로 만들면 아이폰에서 도감을 열 때 꺼졌다)
renderer.shadowMap.type = THREE.PCFShadowMap; // Soft 보다 가볍다
// 그림자는 매 프레임 그린다 (2프레임에 한 번으로 줄였더니 걷는 주인공 그림자가 한 박자씩 늦게 따라와 걸음이 끊겨 보였다)
// 화면 해상도 자동 조절: 2초마다 프레임 수를 재서 두 번 잇달아 느리면(36fps 밑) 픽셀 배율을 한 단계 내린다 (아이폰 1.5 → 1.25 → 1.1).
// 다시 올리지는 않는다 — 올렸다 내렸다 할 때마다 화면 버퍼를 새로 만들며 순간 멈춰 걸음이 끊겼다. 빠른 기기는 1.5 그대로
const DPR_STEPS = [1.5, 1.25, 1.1].map((v) => Math.min(window.devicePixelRatio || 1, v)).filter((v, i, a) => a.indexOf(v) === i);
const perf = { last: 0, acc: 0, n: 0, step: 0, slow: 0 };
function perfTick() {
  const now = performance.now(), d = perf.last ? (now - perf.last) / 1000 : 0; perf.last = now;
  if (d <= 0 || d > 0.25) { perf.acc = 0; perf.n = 0; return; } /* 다른 앱에 갔다 오거나 지역을 불러오는 큰 멈춤은 세지 않는다 */
  perf.acc += d; perf.n++;
  if (perf.acc < 2) return;
  const fps = perf.n / perf.acc; perf.acc = 0; perf.n = 0;
  perf.slow = fps < 36 ? perf.slow + 1 : 0;
  if (perf.slow >= 2 && perf.step < DPR_STEPS.length - 1) { perf.slow = 0; perf.step++; renderer.setPixelRatio(DPR_STEPS[perf.step]); }
}
// 그래픽 1단계: 영화식 색 보정(ACES). 밝은 곳은 부드럽게 눌리고 색이 덜 탁해 보인다. 하늘 그라데이션·환경 조명은 지역마다 skyenv.js
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);
fitRenderer();
// 카메라: 주인공을 중심으로 회전(camYaw)/기울기(camPitch). 화면 드래그나 Q/R 로 돌린다.
// fp: 1인칭 시점 (주인공 눈높이에서 보는 방향으로). 👁 버튼이나 V 로 바꾼다. 대결·사진·탈것 연출은 전처럼 각자의 카메라를 쓴다.
const cam = { yaw: 0, pitch: 0, fp: false };
try { cam.fp = localStorage.getItem('np-view') === 'fp'; } catch (_) { /* 저장 못 해도 그만 */ }
/** 1인칭에서 보는 방향 (pitch 를 위아래로: 화면을 위로 끌면 하늘을 본다) */
function fpLookDir() {
  const p = Math.max(-1.0, Math.min(1.45, -cam.pitch * 0.9)); // 위로는 거의 하늘 꼭대기까지 (윌슨 그루터기 안에서 하트 하늘을 올려다보게)
  return new THREE.Vector3(-Math.sin(cam.yaw) * Math.cos(p), Math.sin(p), -Math.cos(cam.yaw) * Math.cos(p));
}
// pitch 가 -0.35 보다 작아지면(화면을 위로 드래그) 카메라가 내려오고 시선이 하늘로 올라간다 (우주의 태양과 행성 보기)
function camOffset() {
  if (zone?.world?.gym && player.position.y > 5) { // 체육관 나무 위 집: 잎 아래에서 가깝게 본다
    const h = Math.max(1.4, 2.6 + cam.pitch * 3), d = 6 - cam.pitch * 2;
    return new THREE.Vector3(Math.sin(cam.yaw) * d, h, Math.cos(cam.yaw) * d);
  }
  if (zone?.world?.tower) { // 동굴탑: 보통 카메라(9m 위·11m 뒤)는 위 바퀴 계단 너머로 올라가 주인공이 가려졌다 → 낮고 가깝게 (한 층 7m 안에서)
    const h = Math.max(1.4, 3.4 + cam.pitch * 3), d = 6.5 - cam.pitch * 2;
    return new THREE.Vector3(Math.sin(cam.yaw) * d, h, Math.cos(cam.yaw) * d);
  }
  const h = Math.max(1.6, 9 + cam.pitch * 6), d = 11 - cam.pitch * 3;
  return new THREE.Vector3(Math.sin(cam.yaw) * d, h, Math.cos(cam.yaw) * d);
}
function camLookY() { // 화면을 아래로 끌어(pitch 음수) 고개를 들 때 보는 높이. 주인공이 화면 밖(아래)으로 나가지 않게 카메라에서 본 각도를 약 18° 안으로 막는다
  // (전에는 12배까지 올라가 동굴탑처럼 위를 자주 올려다보는 곳에서 주인공이 화면에서 사라졌다 — "캐릭터가 안 보여요")
  const off = camOffset(), maxUp = off.y + Math.hypot(off.x, off.z) * 0.2;
  return Math.min(1 + Math.max(0, -0.35 - cam.pitch) * 12, maxUp);
}
function camForward() { return new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)); } // 카메라가 보는 지면 방향
window.addEventListener('resize', fitRenderer);
window.visualViewport?.addEventListener('resize', fitRenderer);

const input = new Input();
const sound = new Sound();
// 배경 음악 (src/bgm.js). 음악 파일 없이 WebAudio 로 직접 연주한다. 브라우저 규칙상 화면을 한 번 눌러야 소리가 나므로,
// 첫 조작 때 지금 있어야 할 곡을 틀고 그 뒤로는 지역·대결에 따라 바뀐다.
const bgm = new Bgm(sound);
const ambient = new Ambient(sound); // 지역마다 다른 환경음 (새·개울·바람·물방울·파도 …), 🎵 버튼과 함께 켜고 끈다
function bgmNow() { // 지금 나와야 할 곡
  if (battle?.active) return battle.creature?.isBoss ? 'boss' : 'battle';
  if (duelStage?.active) return 'battle'; // 아레나 무대 위 친구 대결
  return zone ? trackFor(zone.name) : 'title';
}
function bgmRefresh() {
  bgm.play(bgmNow(), zone?.name || null);
  if (bgm.on && !document.hidden) { ambient.play(zone?.name || null); ambient.duck(!!(battle?.active || duelStage?.active)); } else ambient.stop();
}
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { sound.ensure(); bgmRefresh(); }, { passive: true });
document.addEventListener('visibilitychange', () => { bgm.setHidden(document.hidden); ambient.setHidden(document.hidden || !bgm.on, zone?.name || null); });
const bgmBtns = [document.getElementById('btn-bgm'), document.getElementById('dex-bgm')];
function refreshBgmBtn() { for (const b of bgmBtns) { if (!b) continue; const t = bgm.on ? '🎵' : '🔇'; b.textContent = b.id === 'btn-bgm' ? `${t} 음악` : t; b.title = bgm.on ? '배경 음악 끄기' : '배경 음악 켜기'; } }
for (const b of bgmBtns) if (b) b.onclick = () => { sound.ensure(); bgm.toggle(); bgmRefresh(); refreshBgmBtn(); sound.click(); };
refreshBgmBtn();
const particles = new Particles();
const confetti = new Confetti(document.getElementById('fx'));

// ---------- 메시지 (원이 말풍선) ----------
const msgEl = document.getElementById('msg');
const msgText = document.getElementById('msg-text');
const msgFace = document.getElementById('msg-face');
let msgTimer = 0;
// 말풍선 기본 얼굴: 넘버볼 (SVG 그림 하나를 계속 재사용한다. iOS 사파리가 매번 새로 만든 CSS 그림을 안 그리는 일이 있어서)
const BALL_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><defs><clipPath id="c"><circle cx="20" cy="20" r="18.5"/></clipPath></defs><circle cx="20" cy="20" r="18.5" fill="#f4f4f8"/><path d="M1.5 20a18.5 18.5 0 0 1 37 0z" fill="#e8453c"/><rect x="0" y="17.5" width="40" height="5" fill="#20232e" clip-path="url(#c)"/><circle cx="20" cy="20" r="18.5" fill="none" stroke="#20232e" stroke-width="3"/><circle cx="20" cy="20" r="5" fill="#fff" stroke="#20232e" stroke-width="3"/></svg>');
const ballFaceEl = Object.assign(new Image(), { src: BALL_SVG, className: 'ball-face', alt: '' });
const photoFaceEl = Object.assign(new Image(), { alt: '' });
// face: 숫자블록 얼굴('1'~'10') 또는 faceImg: 얼굴 그림(데이터 URL, NPC 대화)
function say(text, { face = null, faceImg = null, sec = 4 } = {}) {
  msgText.textContent = text;
  msgFace.classList.toggle('photo', !!faceImg);
  if (faceImg) {
    photoFaceEl.src = faceImg;
    msgFace.replaceChildren(photoFaceEl);
    msgFace.style.background = '#fff';
  } else if (!face) { // 기본 얼굴은 넘버볼
    msgFace.replaceChildren(ballFaceEl);
    msgFace.style.background = '#fff';
  } else {
    msgFace.textContent = face;
    const col = NUMBER_COLORS[Number(face)] || (Number(face) > 10 ? { base: colorForCount(Number(face)) } : null); // 열보다 큰 숫자는 열이와 같은 색
    msgFace.style.background = col ? col.base : '#fff';
    msgFace.style.color = col ? '#fff' : '#333';
  }
  msgEl.classList.remove('hidden');
  msgTimer = sec;
}
/** NPC 얼굴 그림 (모델이 도착하면 새로 그린다) */
function npcFace(npc) { return portrait(npc.mesh, `npc:${npc.name}:${npc.mesh.userData.model ? 'm' : 'd'}`); }
// 메시지 창을 누르면(터치/클릭) 바로 사라진다. 손가락을 뗀 뒤(click)에 숨겨야 iOS 가 다음 그림을 제대로 그린다.
msgEl.addEventListener('pointerdown', (e) => e.stopPropagation());
msgEl.addEventListener('click', () => { msgEl.classList.add('hidden'); msgTimer = 0; });
// 지역 이름 배너 (지역에 들어갈 때 크게)
const zoneBannerEl = document.getElementById('zone-banner');
let zoneBannerTimer = 0;
function showZoneBanner(text) {
  zoneBannerEl.textContent = text;
  zoneBannerEl.classList.remove('hidden');
  zoneBannerEl.classList.remove('pop'); void zoneBannerEl.offsetWidth; zoneBannerEl.classList.add('pop');
  zoneBannerTimer = 2.6;
}

// ---------- 데이터 ----------
const [creatureData, nbData] = await Promise.all([
  fetch('data/creatures.json').then((r) => r.json()),
  fetch('data/numberblocks.json').then((r) => r.json()),
]);
const ZONE_INFO = creatureData.zones; // { forest: { name: '푸른숲', desc }, ... }
const speciesById = Object.fromEntries(creatureData.creatures.map((c) => [c.id, c]));
// 진화로만 얻던 포켓몬도 야생에서 만날 수 있게: 드물게 나오는 곳(rareIn)이 없고 어느 지역 야생 목록에도 없는 진화형(zone 'evolution')은
// 진화 전 포켓몬이 사는 지역 바깥쪽에 드물게(날마다 한 마리) 나온다. 앞으로 새로 넣는 진화형도 데이터에 따로 적지 않아도 저절로 (메가 성역 포켓몬은 빼고)
{
  const roster = new Set(Object.values(ZONE_INFO).flatMap((z) => z.wild || []));
  const homeOf = (c) => { for (let b = speciesById[c.evolvedFrom], i = 0; b && i < 6; b = speciesById[b.evolvedFrom], i++) { if (b.zone && b.zone !== 'evolution') return b.zone; if (b.rareIn) return b.rareIn; } return null; };
  for (const c of creatureData.creatures) if (c.zone === 'evolution' && !c.rareIn && !c.shrine && !roster.has(c.id)) { const h = homeOf(c); if (h) c.rareIn = h; }
}
const starters = creatureData.creatures.filter((c) => c.starter);
// assets/models/ 의 .glb 는 기다리지 않고 뒤에서 받는다. 도착하면 시작 화면과 게임 안의 드래프트 도형이 그 자리에서 모델로 바뀐다.
const NPC_MODELS = ['나미.glb', '웅이.glb', '봄이.glb', '리리.glb', '코리.glb', '오박사.glb', '루피.glb', '아이손오공.glb', '손오공.glb', '도토로.glb', '베지터.glb', '벅스버니.glb', '인하.glb', '엄마.glb', '로사.glb', '로이.glb']; // 인하: 포켓몬 학교 당번 친구 · 엄마: 지우네 집 · 로사·로이: 넘버로켓단 대원
const PICKUP_MODEL = { p_sun: '햇님.glb', p_uranus: '보석.glb', space: '황금빵구.glb' }; // 흰 블록 대신 떠 있는 줍는 것 (태양 햇님 · 천왕성 보석 · 꿈의우주 황금 별)
// 줍는 것 중 가끔 섞여 나오는 수수께끼 상자. 주우면 블록 대신 숫자블록 친구가 그 자리에서 튀어나온다 (아래 spawnRescue)
const CHEST_MODEL = { forest: '수수께끼블록.glb', cave: '수수께끼블록.glb', thunder: '수수께끼블록.glb', tower: '수수께끼블록.glb', volcano: '수수께끼블록.glb', hive: '수수께끼블록.glb', sea: '바다보물상자.glb', deepsea: '바다보물상자.glb' };
for (const k of ['space', ...Object.keys(PLANET_BY_ZONE)]) CHEST_MODEL[k] = '수수께끼블록.glb'; // 꿈의우주와 행성에도 수수께끼 상자
const CHEST_MIN = 2; // 지역마다 상자는 적어도 두 개 (운이 나쁘면 하나도 없던 곳이 있었다)
const CHEST_CHANCE = 0.12; // 여덟 개에 하나쯤 — 가끔 만나야 반갑다. 흰 블록이 "블록 한 개"를 눈으로 보여 주는 장치이기도 해서 상자로 다 바꾸지는 않는다
const ITEM_MODELS = [BALL_MODEL, MASTER_MODEL, /* CUBE_MODEL: 메가큐브를 없애 미리 받지 않는다 */ ...Object.values(PICKUP_MODEL), ...new Set(Object.values(CHEST_MODEL))];
// 시작할 때 받는 것은 꼭 필요한 것만 (주인공·차·사람·볼·상자, 시작 포켓몬). 다른 포켓몬 모델은 처음 화면에 나올 때 받는다 (src/models.js requestModel) — 아이폰이 모두 받다가 꺼졌다
const modelFiles = [PLAYER_MODEL, CAR_MODEL, ...creatureData.creatures.filter((c) => c.starter).map((c) => c.model), ...NPC_MODELS, ...ITEM_MODELS];
const allModelFiles = [...new Set([...modelFiles, ...creatureData.creatures.map((c) => c.model)].filter(Boolean))];
const loadingEl = document.getElementById('title-loading');
let updatingNow = false; // 새 버전으로 바꾸는 중(곧 새로고침): 불러오기 숫자 대신 그 안내를 보여 준다 — 숫자가 올라가다 1부터 다시 세는 게 왜인지 아이가 궁금해했다
preloadModels(modelFiles, (done, total) => {
  if (updatingNow) return;
  loadingEl.textContent = `친구들 불러오는 중 ${done}/${total}`;
  loadingEl.classList.toggle('hidden', done >= total);
});
document.getElementById('title-sub').textContent = '포켓몬과 함께 떠나는 신나는 숫자 모험!';
const nbById = Object.fromEntries(nbData.numberblocks.map((n) => [n.id, n]));
const nbByNumber = Object.fromEntries(nbData.numberblocks.map((n) => [n.number, n]));

// ---------- 지역(zone) ----------
// 각 지역은 자기 scene, 지형, 몬스터, 블록을 가진다. 주인공과 파트너들은 지역을 옮겨 다닌다.
function makeZone(name, builder) {
  const scene = new THREE.Scene();
  const world = builder(scene);
  return { name, label: world.label || ZONE_INFO[name]?.name || name, scene, world, terrain: world.terrain, creatures: [], pickups: [], rescues: [], nbTimer: rand(3, 7), respawnTimer: 6 };
}
// 지역은 필요할 때 만든다 (시작할 때 다 만들면 타이틀이 늦게 뜬다): 푸른숲은 시작 직후 뒤에서, 나머지는 처음 갈 때(화면 전환 페이드 중).
/** 그 지역의 보스 (보스 능력치를 덮어쓴 모습). boss 가 객체인 종(이상해꽃·리자몽·꼬마돌 …)은 평소엔 진화형·야생이고 그 지역에서만 보스다 */
function bossFor(zoneName) { const sp = creatureData.creatures.find((c) => c.boss && bossZoneOf(c) === zoneName); return sp ? { ...sp, ...bossOverride(sp) } : null; }
const BUILDERS = { town: buildTown, forest: buildWorld, cave: buildCave, volcano: buildVolcano, sea: buildSea, deepsea: buildDeepSea, space: buildSpace, lab: buildLab, school: buildSchool, home: buildHome, thunder: buildThunder, tower: buildTower, hive: buildHive, arena: buildArena, gym: buildGym };
const WILD_TOTAL = { forest: 42, cave: 16, thunder: 14, volcano: 26, sea: 44, deepsea: 24, space: 26, hive: 14 }; // 지역별 야생 몬스터 자리 수 (물의길은 섬 20 + 바다 20 + 먼바다 4). 맵을 넓히며 함께 늘렸다
const PICKUP_CAP = { forest: 3, cave: 2, thunder: 2, tower: 2, volcano: 2, sea: 2, deepsea: 2, space: 2, hive: 3 }; // 꿀벌집 3개는 보너스 벌집 위 // 줍는 블록 자리 수 (아주 적게: 블록은 대결·숫자블록 퀴즈로 얻는다)
for (const p of PLANETS) { // 태양계 행성 지역 10곳 (p_sun … p_pluto): 꿈의우주 UFO 정거장의 손오공에게 말을 걸고 고른다. 사는 포켓몬은 zones.p_*.wild
  BUILDERS[p.zone] = (scene) => buildPlanet(p, scene, { info: ZONE_INFO[p.zone] || {}, speciesName: (id) => speciesById[id]?.name, boss: bossFor(p.zone), hidden: creatureData.creatures.find((c) => c.zone === p.zone && c.unlockedBy) || null, rival: p.zone === 'p_sun' ? { name: '베지터', model: '베지터.glb' } : null });
  WILD_TOTAL[p.zone] = 16; PICKUP_CAP[p.zone] = 2;
}
const MAX_RESCUES = 5; // 한 지역에 동시에 나타나는 퀴즈 친구 수 (문제를 많이 풀게)
const blockValue = () => ZONE_INFO[zone?.name]?.blockValue || 1; // 이 지역에서 블록 1개의 가치
const zones = {};
let zone = null;       // 지금 있는 지역 (게임 시작 전엔 null)
let player = null, chain = null;
let pendingCaught = {}; // 불러온 저장 데이터의 "이미 잡은 몬스터" (지역이 만들어질 때 적용)

// 지역마다 야생 포켓몬의 레벨대. 보스는 그 지역 꼭대기 + 3, 숨은 전설은 + 4, 로켓단 포켓몬은 가운데 + 2. 이기면 상대 레벨만큼 경험치 (src/party.js expFor)
const ZONE_LEVEL = { forest: [2, 6], hive: [3, 7], cave: [8, 14], thunder: [14, 20], sea: [16, 24], deepsea: [22, 30], volcano: [24, 32], space: [32, 40], arena: [10, 10] };
for (const p of PLANETS) ZONE_LEVEL[p.zone] = [34, 46];
/** 야생이 내 대표보다 많이 약하면 조금 따라온다: 대표 레벨이 지역 꼭대기보다 높은 만큼의 절반 (최대 +10). 보스·전설·메가는 그대로 */
function wildBonus(hi) {
  const L = typeof party !== 'undefined' ? party.leader : null;
  if (!L) return 0;
  return Math.max(0, Math.min(10, Math.round((L.level - hi) * 0.5)));
}
function wildLevel(zoneName, data, band = null) {
  const [lo, hi] = band || ZONE_LEVEL[zoneName] || [5, 10];
  if (data.boss) return hi + 3;
  if (data.unlockedBy || data.mega) return hi + 4;
  return lo + wildBonus(hi) + Math.floor(Math.random() * (hi - lo + 1));
}
function spawnCreature(z, speciesId, x, zz, extra = {}) {
  const data = { ...speciesById[speciesId], ...extra };
  if (!extra.level && !data.boss && !data.unlockedBy && !data.mega && !extra.baseHp) { // 레벨이 따라오면 체력·공격도 조금 (레벨 하나에 체력 6%·공격 5%)
    const b = wildBonus((z.world.levelBand || ZONE_LEVEL[z.name] || [5, 10])[1]);
    if (b > 0) { data.baseHp = Math.round(data.baseHp * (1 + b * 0.06)); data.baseAtk = Math.round(data.baseAtk * (1 + b * 0.05)); }
  }
  const c = new Creature(z.scene, data, new THREE.Vector3(x, extra.homeY || 0, zz)); // homeY: 층이 겹치는 지형(동굴탑)에서 어느 층인지
  c.level = extra.level || wildLevel(z.name, data, z.world.levelBand);
  z.creatures.push(c);
  return c;
}
/** 넘버로켓단 대원을 그 지역에 세운다 (src/rocket.js).
 *  서려던 자리가 바위·물·장식으로 막혀 있으면 둘레를 넓혀 가며 빈자리를 찾는다 (맵이 넓어져도 안 파묻히게). */
const SHOW_ROCKETS = ROCKETS_ON || location.search.includes('rockets'); // 캐릭터 그림이 정해질 때까지는 꺼 둔다 (src/rocket.js)
function placeGrunt(z) {
  if (!SHOW_ROCKETS) return;
  const g = GRUNTS[z.name];
  if (!g) return;
  const clear = (x, zz) => Math.abs(x) < z.terrain.size / 2 - 4 && Math.abs(zz) < z.terrain.size / 2 - 4 && !inHole(x, zz) && !isBlocked(x, zz) && !insideObstacle(x, zz, 1.4);
  // 발밑 둘레(반지름 0.6m)의 땅 높이들: 비탈이면 발이 땅에 묻혀 보이니 평평한 자리를 고르고, 서는 높이는 그중 가장 높은 땅으로
  const feet = (x, zz) => [0, 1, 2, 3, 4, 5].map((i) => terrainHeight(x + Math.cos(i * Math.PI / 3) * 0.6, zz + Math.sin(i * Math.PI / 3) * 0.6)).concat(terrainHeight(x, zz));
  const flat = (x, zz) => { const h = feet(x, zz); return Math.max(...h) - Math.min(...h) < 0.12; };
  let at = null;
  for (const needFlat of [true, false]) { // 평평한 빈자리를 먼저 찾고, 없으면 비탈이라도 빈자리
    for (const r of [0, 3, 6, 9, 13, 18, 24, 32]) {
      for (let k = 0; k < (r ? 16 : 1); k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = g.at.x + Math.cos(a) * r, zz = g.at.z + Math.sin(a) * r;
        if (clear(x, zz) && (!needFlat || flat(x, zz))) { at = { x, z: zz }; break; }
      }
      if (at) break;
    }
    if (at) break;
  }
  if (!at) { console.warn('[rocket] 대원이 설 자리를 못 찾았어:', z.name); return; }
  const mesh = buildGruntMesh(g);
  mesh.position.set(at.x, Math.max(...feet(at.x, at.z)), at.z);
  const home = z.world.spawn || { x: 0, z: 0 };
  mesh.rotation.y = Math.atan2(home.x - at.x, home.z - at.z); // 지우가 오는 쪽(시작 지점)을 본다
  mesh.userData.radius = 0.9; // 대결 중 시야를 가릴 때만 잠깐 숨기는 크기 (나무·바위와 같은 규칙, src/battle.js)
  (z.world.decor || z.scene).add(mesh); // 다른 NPC 와 같이 장식 그룹에 — 그래야 대결 화면에서 상대를 가리지 않는다
  const npc = { x: at.x, z: at.z, mesh, name: g.name, rocket: g, lines: g.after };
  if (state.rockets[z.name]) addWhiteFlag(mesh); // 이미 항복시킨 대원은 흰 깃발을 들고 서 있다
  if (!gruntVisible(z.name)) { mesh.visible = false; npc.hidden = true; } // 보스를 잡기 전에는 숨어 있다 (지역 챕터 ②)
  (z.world.npcs ||= []).push(npc);
  z.grunt = npc;
}
/** 시작 지점에서 얼마나 멀리 있는 자리인가: 0 = 시작 지점, 1 = 맵 가장자리 */
function outwardness(z, x, zz) {
  const s = z.world.spawn || { x: 0, z: 0 };
  const half = (z.terrain.size || 200) / 2;
  return Math.max(0, Math.min(1, Math.hypot(x - s.x, zz - s.z) / half));
}
/** 그 자리에서 수수께끼 상자가 나올 확률. 마을 근처(0.3 안쪽)에는 안 나오고, 멀수록 잦다(가장자리에서 두 배).
 *  아이가 맵 구석구석까지 나가 보도록 — 전체 개수는 예전과 비슷하다. */
function chestChanceAt(z, x, zz) {
  const d = outwardness(z, x, zz);
  if (d < 0.3) return 0;
  return CHEST_CHANCE * (0.5 + 2 * (d - 0.3) / 0.7);
}
// 🧭 보물 탐지기: 이 지역에 남은 상자 중 가장 가까운 것의 거리와 방향(카메라 기준 화살표)을 화면 위에 보여 준다
const chestHint = document.getElementById('chest-hint');
let chestHintT = 0;
function chestHintTick(dt, pp) {
  chestHintT -= dt; if (chestHintT > 0) return; chestHintT = 0.15;
  let best = null, bd = Infinity, left = 0;
  for (const b of zone?.pickups || []) { if (!b.userData.chest) continue; left++; const d = Math.hypot(b.position.x - pp.x, b.position.z - pp.z); if (d < bd) { bd = d; best = b; } }
  const show = !!best && !battle.active && !duelStage.active && !dex.open && !quiz.open;
  chestHint.classList.toggle('hidden', !show);
  if (!show) return;
  const fwd = camForward(), dx = best.position.x - pp.x, dz = best.position.z - pp.z;
  const rel = Math.atan2(dx * -fwd.z + dz * fwd.x, dx * fwd.x + dz * fwd.z); // 오른쪽이 + (시계 방향)
  const near = bd < 12;
  // 나침반: 바늘(빨간 끝)이 가장 가까운 상자 쪽을 가리킨다 (위 = 내가 보는 앞쪽). 처음 한 번만 만들고 바늘만 돌린다
  if (!chestHint.firstChild) chestHint.innerHTML = '<span class="cmp"><i class="cmp-n">앞</i><span class="cmp-needle"></span><span class="cmp-dot"></span></span><span class="cmp-txt"><b></b><small></small></span>';
  chestHint.querySelector('.cmp-needle').style.transform = `rotate(${rel.toFixed(3)}rad)`;
  const txt = near ? '바로 근처!' : `${Math.round(bd)}m`, sm = `🎁 보물상자 ${left}개`;
  const B = chestHint.querySelector('.cmp-txt b'), S = chestHint.querySelector('.cmp-txt small'); if (B.textContent !== txt) B.textContent = txt; if (S.textContent !== sm) S.textContent = sm;
  chestHint.classList.toggle('near', near);
}
function spawnPickup(z, x, zz, forceChest = false) {
  let m;
  const chest = CHEST_MODEL[z.name] && (forceChest || Math.random() < chestChanceAt(z, x, zz)) ? CHEST_MODEL[z.name] : null;
  if (chest) { // 수수께끼 상자 (푸른숲·지하동굴·불의산·꿀벌집) / 바다 보물상자 (물의길·심해)
    m = new THREE.Group();
    const draft = new THREE.Group(); draft.add(makeBlockMesh(0xffd43b)); m.add(draft); m.userData.draft = draft;
    swapDraftWithModel(m, chest, { scale: 1.1, onSwap: (mm) => { mm.position.y = -0.55; } });
    m.userData.chest = true;
    if (z.world.dark) m.userData.glow = true;
  } else if (PICKUP_MODEL[z.name]) { // 태양·천왕성·꿈의우주: 흰 블록 대신 햇님·보석·황금 별 모델 (없으면 흰 블록)
    m = new THREE.Group();
    const draft = new THREE.Group(); draft.add(makeBlockMesh(0xffffff)); m.add(draft); m.userData.draft = draft;
    swapDraftWithModel(m, PICKUP_MODEL[z.name], { scale: 1.1, onSwap: (mm) => { mm.position.y = -0.55; } }); // 높이 1.1m, 가운데가 원점 (블록처럼 떠서 돈다)
    if (z.world.dark) m.userData.glow = true;
  } else {
    m = makeBlockMesh(0xffffff);
    if (z.world.dark) { m.material.emissive = new THREE.Color(0x9fe8ff); m.material.emissiveIntensity = 0.7; m.userData.glow = true; } // 어두운 곳의 형광 블록
  }
  m.position.set(x, z.terrain.height(x, zz) + 0.6, zz);
  m.userData.t = rand(0, 10);
  z.scene.add(m);
  z.pickups.push(m);
}
// ---------- 이상해꽃 자동차: 주인공의 탈것 ----------
// 푸른숲 시작 지점 옆에 세워져 있다. 가까이 가서 "🚗 타기"를 누르면 타고, 한 번 타면 내 차가 되어 어느 지역에서든 HUD 🚗 버튼(C)으로 부르거나 내린다.
// 걷기의 2.2배로 달리고(가속 버튼이면 더) 점프는 못 한다. 물 위·심해·꿀벌집·연구소에서는 못 타고, 기차·로켓·배·UFO 를 타면 자동으로 내린다.
// 이상해꽃 자동차는 이상해꽃(푸른숲 보스·이상해씨의 최종 진화·메가이상해꽃)이 대표 포켓몬일 때만 쓸 수 있다. 대표를 바꾸면 차는 사라진다.
const CAR_ZONE_OK = (name) => !['deepsea', 'hive', 'lab', 'school', 'home', 'tower'].includes(name);
const CAR_SPECIES = new Set(['m01ee', 'x01']); // 이상해꽃 · 메가이상해꽃
const carAllowed = () => !!party.leader && CAR_SPECIES.has(party.leader.speciesId);
let carAt = null;   // 세워 둔 차: { zone, car, obs }
let driving = false;
const carBtn = document.getElementById('hud-car-row');
function refreshCarBtn() { const show = carAllowed(); if (carBtn.hidden === show) carBtn.hidden = !show; const label = driving ? '🚶 내리기' : '🚗 타기'; if (carBtn.textContent !== label) carBtn.textContent = label; }
/** 매 프레임: 대표가 이상해꽃이 아니면 차를 거둔다 */
function tickCar() {
  if (!carAllowed()) { if (driving) dismountCar({ park: false }); if (carAt) removeParkedCar(); }
  refreshCarBtn();
}
/** 차를 그 지역에 세운다 */
function parkCar(z, x, zz, yaw, car = null) {
  removeParkedCar();
  car = car || makeCar();
  car.group.position.set(x, terrainHeight(x, zz), zz);
  car.group.rotation.y = yaw;
  z.scene.add(car.group);
  const obs = { x, z: zz, r: 1.5 };
  z.terrain.obstacles.push(obs);
  carAt = { zone: z.name, car, obs };
}
function removeParkedCar() {
  if (!carAt) return;
  const z = zones[carAt.zone];
  if (z) { z.scene.remove(carAt.car.group); const i = z.terrain.obstacles.indexOf(carAt.obs); if (i >= 0) z.terrain.obstacles.splice(i, 1); }
  carAt = null;
}
function mountCar() {
  if (driving || !zone || !carAllowed() || !CAR_ZONE_OK(zone.name) || sailing || battle.active || ride || switching) return;
  const car = carAt?.car || makeCar();
  removeParkedCar();
  carAt = null;
  player.drive(car.body);
  driving = true;
  car.body.userData.car = car;
  if (!state.carTold) { state.carTold = true; say(`🚗 ${CAR_NAME} 출발! 달리기 버튼을 누르면 더 빨라지고, 🚗 버튼(C)이나 액션 버튼으로 내릴 수 있어. 이상해꽃이 대표일 때만 탈 수 있어.`, { sec: 8 }); }
  sound.click();
  refreshCarBtn();
}
/** 내린다. park 가 true 면 옆에 세워 두고, false 면 차는 사라진다(다음에 🚗 버튼으로 다시 부른다) */
function dismountCar({ park = true } = {}) {
  if (!driving) return;
  const body = player.dismount();
  driving = false;
  const car = body?.userData.car;
  if (park && car && zone) {
    const f = player.facing, px = player.position.x, pz = player.position.z;
    let x = px + Math.cos(f) * 2.4, zz = pz - Math.sin(f) * 2.4; // 주인공 왼쪽 옆
    if (isBlocked(x, zz) || insideObstacle(x, zz, 1.2)) { x = px; zz = pz; }
    car.group.add(body);
    parkCar(zone, x, zz, f, car);
  }
  refreshCarBtn();
}
function toggleCar() { driving ? dismountCar() : mountCar(); }
carBtn.onclick = toggleCar;

// ---------- 날개 있는 포켓몬 타고 날기 (아직 꺼져 있음: creatures.json 에 `flying: true` 인 종이 없어 버튼이 안 나온다. 켜려면 날개 종에 flying 을 적는다) ----------
// 대표 포켓몬이 날개 있는 종(creatures.json `flying`)이면 HUD 에 🕊 버튼이 나온다. 누르면 그 포켓몬을 타고 날아오른다:
// 점프 버튼을 누르고 있으면 올라가고(지면 위 16m 까지) 놓으면 천천히 내려온다(지면 위 2.5m 까지). 걷기의 2배 속도로 물·울타리·나무 위를 지난다.
// 야생 포켓몬은 날고 있는 동안 못 덤빈다. 바깥 지역에서만(동굴·탑·실내·심해·꿀벌집에서는 못 탄다). 🛬 버튼이나 액션 버튼으로 내린다 (물 위면 가까운 땅으로).
const FLY_ZONE_OK = (name) => !['deepsea', 'hive', 'lab', 'school', 'home', 'tower', 'cave', 'thunder', 'arena'].includes(name);
const flyAllowed = () => !!party.leader && !!speciesById[party.leader.speciesId]?.flying;
let flying = false;
const flyBtn = document.getElementById('hud-fly-row');
function refreshFlyBtn() { const show = flyAllowed() && !driving; if (flyBtn.hidden === show) flyBtn.hidden = !show; const label = flying ? '🛬 내리기' : '🕊 타고 날기'; if (flyBtn.textContent !== label) flyBtn.textContent = label; }
function tickFly() { if (flying && !flyAllowed()) dismountFly(); refreshFlyBtn(); }
function mountFly() {
  if (flying || !zone || !flyAllowed() || sailing || driving || battle.active || ride || switching || duelStage.active) return;
  if (!FLY_ZONE_OK(zone.name)) { say('여기서는 날 수 없어. 바깥(푸른숲·불의산·물의길·꿈의우주·체육관)에서 날아 보자!', { sec: 4 }); return; }
  const L = party.leader, sp = party.species(L);
  for (const f of chain.followers) f.mesh.visible = false; // 따라오던 친구들은 잠시 쉰다 (대표는 내가 타고 있다)
  const mesh = buildDraftMesh(sp); const s = Math.max(1.3, partyScale(sp)); mesh.scale.setScalar(s);
  player.mountFly(mesh, { seatY: 0.8 * s });
  flying = true; sound.click();
  particles.stars(zone.scene, player.position.clone().add(new THREE.Vector3(0, 1, 0)), 16, 0xffffff, 0.5);
  if (!state.flyTold) { state.flyTold = true; say(`🕊 ${josa(sp.name, '을를')} 타고 날아! 점프 버튼을 누르고 있으면 올라가고, 놓으면 천천히 내려와. 🛬 버튼이나 액션 버튼으로 내려.`, { sec: 7 }); }
  refreshFlyBtn();
}
function dismountFly() {
  if (!flying) return;
  player.dismountFly(); flying = false;
  const p = player.position;
  if (isBlocked(p.x, p.z, terrainHeight(p.x, p.z)) || insideObstacle(p.x, p.z, 0.5)) { // 물 위·막힌 곳이면 가까운 땅으로
    outer: for (let r = 1; r < 40; r += 1) for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) { const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (!isBlocked(x, z, terrainHeight(x, z)) && !insideObstacle(x, z, 0.6)) { p.x = x; p.z = z; break outer; } }
  }
  for (const f of chain.followers) { f.mesh.visible = !followerHidden(); f.mesh.position.set(p.x, terrainHeight(p.x, p.z), p.z); }
  refreshFlyBtn();
}
function toggleFly() { flying ? dismountFly() : mountFly(); }
flyBtn.onclick = toggleFly;

// ---------- 메가 성역: 지역을 정복하면 나타나는 숨은 장소 + 그곳을 지키는 메가 포켓몬 ----------
const SHRINE_HINT = { forest: WORLD.shrineSpot, cave: { x: -37, z: -27 }, /* 동굴: 예전 자리(-44,34)는 지하 강과 겹쳐 늘 다른 곳으로 밀렸다 */ volcano: { x: -110, z: -40 } /* volcano.js VOLCANO.shrineSpot: 빈 용암 벌판 (예전 자리는 오히아 숲 속이라 나무가 분석구 경사로를 막았다) */, sea: { x: 110, z: 114 }, space: { x: 92, z: 32 } /* uyuni.js OJOS: 소금사막 가장자리 */, thunder: { x: -40, z: -6 } /* thunder.js THUNDER.shrineSpot: 서쪽 빈터 */ }; // 푸른숲·물의길은 맵을 넓히며 함께 옮겼다 (물의길은 배로 나가는 먼바다 위)
/** 성역을 놓을 만한 넓고 평평한 자리를 찾는다 (바다 지역은 탁 트인 물 위) */
function findShrineSpot(z) {
  const onWater = !!z.world.waterY;
  const half = z.terrain.size / 2 - 26;
  const boss = z.world.bossSpot || { x: 0, z: 0 }, spawn = z.world.spawn;
  const minSpawn = Math.min(55, z.terrain.size * 0.26), minBoss = Math.min(40, z.terrain.size * 0.2); // 작은 지역(지하동굴)에서는 기준을 줄인다
  const ok = (x, zz) => {
    if (Math.abs(x) > half || Math.abs(zz) > half) return false;
    if (Math.hypot(x - boss.x, zz - boss.z) < minBoss || Math.hypot(x - spawn.x, zz - spawn.z) < minSpawn) return false; // 마을·보스에서 멀리 (숨은 곳)
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {   // 둘레도 성역이 놓일 만한지
      for (const r of [5, 16]) {
        const px = x + Math.cos(a) * r, pz = zz + Math.sin(a) * r;
        if (onWater ? !canSail(px, pz) : (isBlocked(px, pz) || inHole(px, pz))) return false;
        if (r === 5 && !onWater && insideObstacle(px, pz, 1.2)) return false; // 가운데는 나무·바위 없는 빈터라야 한다
      }
    }
    if (!onWater && (insideObstacle(x, zz, 1.5) || [0, 1, 2, 3, 4, 5, 6, 7].some((k) => insideObstacle(x + Math.cos(k * Math.PI / 4) * 2.8, zz + Math.sin(k * Math.PI / 4) * 2.8, 1.0)))) return false; // 가운데(명소 안쪽)도 빈터
    if (!onWater) for (let d = 6; d <= 12; d += 1.5) if (insideObstacle(x, zz + d, 0.9) || isBlocked(x, zz + d)) return false; // 명소 입구(남쪽) 앞길도 빈터라야 들어간다 (그루터기 입구·진주 웅덩이 징검돌)
    return onWater ? canSail(x, zz) : (!isBlocked(x, zz) && !inHole(x, zz) && Math.abs(terrainHeight(x, zz) - terrainHeight(x + 14, zz)) < 4);
  };
  const hint = SHRINE_HINT[z.name];
  if (hint && ok(hint.x, hint.z)) return hint;
  for (let r = Math.max(minSpawn + 4, half * 0.5); r < half; r += 6) { // 힌트가 막혔으면 바깥쪽을 돌며 찾는다
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 10) {
      const x = Math.cos(a) * r, zz = Math.sin(a) * r;
      if (ok(x, zz)) return { x, z: zz };
    }
  }
  return null;
}
function buildShrine(z) {
  if (z.world.noShrine) return; // 그 지역 전용 메가 포켓몬이 없으면 성역도 세우지 않는다 (심해)
  const spot = findShrineSpot(z);
  if (!spot) return;
  const baseY = z.world.waterY != null ? z.world.waterY - 1.2 : terrainHeight(spot.x, spot.z);
  z.shrine = buildMegaShrine(z.name, spot.x, baseY, spot.z, z.world.decor); // decor: 명소의 껍질을 카메라 가림 처리(cutaway)에 맡긴다
  z.scene.add(z.shrine.group);
  if (z.world.waterY != null && z.shrine.walkAt) { // 바다 위 명소(물의길 별빛 해변): 배로 가서 내리는 작은 모래섬. 섬은 걸어 다니고 배는 못 지나간다, 메가 포켓몬은 둘레 빛나는 물에서 헤엄친다
    z.shrine.megaSpot = { x: spot.x + (z.shrine.megaAt?.x || 0), z: spot.z + (z.shrine.megaAt?.z || 0) };
    if (!z.terrain.shrineWrapped) {
      const oh = z.terrain.height, ob = z.terrain.blocked, os = z.terrain.sailable, on = () => !!z.shrine?.shown;
      z.terrain.height = (x, zz, refY) => { const h = oh(x, zz, refY); if (!on()) return h; const s = z.shrine.heightAt(x - spot.x, zz - spot.z); return s > 0 ? Math.max(h, baseY + s) : h; };
      z.terrain.blocked = (x, zz, refY) => (on() && z.shrine.walkAt(x - spot.x, zz - spot.z) ? false : (ob ? ob(x, zz, refY) : false));
      if (os) z.terrain.sailable = (x, zz) => !(on() && z.shrine.noSailAt(x - spot.x, zz - spot.z)) && os(x, zz);
      z.terrain.shrineWrapped = true;
    }
  } else if (z.world.waterY != null) { // 바다 위 성역(물의길): 배로는 계단을 못 오르니 메가 포켓몬은 성역 앞 물 위에서 만난다. 성역 자체는 못 지나간다
    z.shrine.megaSpot = { x: spot.x, z: spot.z + 18 };
    z.terrain.obstacles.push({ x: spot.x, z: spot.z, r: 15.5, shrine: true }); // 정복 전엔 꺼 둔다
    z.shrineObstacle = z.terrain.obstacles[z.terrain.obstacles.length - 1];
    z.shrineObstacle.r = 0;                                 // 숨어 있는 동안은 막지 않는다
  } else { // 땅 위 성역: 메가 포켓몬은 성역 가운데 제단 위에 있고, 지우가 계단(단)을 걸어 올라가 대결한다
    z.shrine.megaSpot = { x: spot.x + (z.shrine.megaAt?.x || 0), z: spot.z + (z.shrine.megaAt?.z || 0) };
    const orig = z.terrain.height;
    if (!z.terrain.shrineWrapped) { // 지형 높이에 성역의 단을 얹는다 (성역이 드러난 뒤에만)
      z.terrain.height = (x, zz, refY) => { const h = orig(x, zz, refY); if (!z.shrine?.shown) return h; /* refY 를 넘겨야 숲의 데크·전망대(겹친 층)가 성역이 드러난 뒤에도 된다 */ const s = z.shrine.heightAt ? z.shrine.heightAt(x - spot.x, zz - spot.z) : shrineHeightAt(Math.hypot(x - spot.x, zz - spot.z)); return s > 0 ? Math.max(h, baseY + s) : h; };
      z.terrain.shrineWrapped = true;
      if (z.shrine.blockedAt) { const ob = z.terrain.blocked; z.terrain.blocked = (x, zz, refY) => (ob ? ob(x, zz, refY) : false) || (!!z.shrine?.shown && z.shrine.blockedAt(x - spot.x, zz - spot.z, refY)); } // 명소의 못 들어가는 곳 (진주 웅덩이 물)
    }
    z.shrinePillars = (z.shrine.pillars || SHRINE_PILLARS).map((p) => (p.ax != null ? { ax: spot.x + p.ax, az: spot.z + p.az, bx: spot.x + p.bx, bz: spot.z + p.bz, r: 0, pillarR: p.r } : { x: spot.x + p.x, z: spot.z + p.z, r: 0, pillarR: p.r })); // 기둥·벽은 못 지나간다 (드러난 뒤에). 명소(윌슨 그루터기)는 벽 선분
    z.terrain.obstacles.push(...z.shrinePillars);
  }
  if (shrineReady(z.name)) revealShrine(z, true);
}
/** 성역을 드러내고 메가 포켓몬을 불러낸다 */
/** 조건 포켓몬(메가리자몽X·리자풀·뮤 …)을 잡을 수 있게 됐나: unlockedBy 종을 이미 잡았으면 열린다 (배열이면 그 종을 모두 잡아야 한다 — 뮤는 행성 보스 열 마리) */
function unlockNeeds(sp) { return Array.isArray(sp.unlockedBy) ? sp.unlockedBy : [sp.unlockedBy]; }
function caughtFor(id) { const sp = speciesById[id]; return sp?.boss ? ((state.bossDex[id] || 0) > 0 || !!state.conquered[bossZoneOf(sp)]) : (state.dex[id] || 0) > 0; } // 보스로 잡은 기록이 없는 옛 저장이라도 그 지역을 정복했으면(=보스를 잡았으면) 센다 // 보스 모습이 있는 종은 보스로 잡아야 센다 (야생 꼬마돌은 안 됨)
/** 지금 내 포켓몬 중에 이 종이 있나 (도감에 한 번 올랐는지가 아니라) */
function ownsSpecies(id) { return party.members.some((m) => m.speciesId === id); }
function megaUnlocked(sp) { return unlockNeeds(sp).every(caughtFor); }
/** 그 포켓몬을 지역의 빈 자리에 세운다 (성역이 아니라 일반 맵) */
function spawnUnlocked(z, sp) {
  if (z.creatures.some((c) => c.data.id === sp.id && c.state !== 'caught')) return null; // 이미 서 있으면 (잘못 '잡힌' 상태로 남은 것은 다시 세운다)
  if (ownsSpecies(sp.id)) return null; // 지금 내 포켓몬 중에 있으면 다시 나오지 않는다 (진화시켜 없어졌으면 다시 나온다 — 라티아스를 메가진화시키고 나서 다시 잡고 싶다고 해서)
  const spots = (z.world.wildSpots || []).filter(([x, zz]) => !z.creatures.some((c) => Math.hypot(c.home.x - x, c.home.z - zz) < 6));
  const all = spots.length ? spots : (z.world.wildSpots || []);
  const spot = all[Math.floor(Math.random() * all.length)] || [z.world.spawn.x + 10, z.world.spawn.z + 10];
  const prev = zone?.terrain;
  setActiveTerrain(z.terrain);
  const c = spawnCreature(z, sp.id, spot[0], spot[1]);
  if (c) c.isMega = true; // 발밑 고리는 오박사님 미션 포켓몬에만 (refreshQuestRings) — 숨은 메가 포켓몬의 금빛 고리는 뺐다
  if (prev) setActiveTerrain(prev);
  return c;
}
/** 방금 잡은 종 때문에 열린 특별 포켓몬을 그 지역에 세운다 (이미 만든 지역이면 바로, 아니면 들어갈 때 생긴다) */
function checkUnlocked(caughtId) {
  for (const sp of creatureData.creatures.filter((c) => c.unlockedBy && unlockNeeds(c).includes(caughtId))) {
    if (!megaUnlocked(sp) || (state.dex[sp.id] || 0) > 0) continue;
    const z = zones[sp.zone];
    if (z && !spawnUnlocked(z, sp)) continue; // 아직 안 만든 지역이면 처음 갈 때 getZone 이 세운다
    const many = sp.id === 'x07' ? '행성 열 곳의 보스를 모두 잡았어! 전설의 ' : sp.id === 'b10' ? '라이코·엔테이·스이쿤을 모두 친구로 만들었어! 무지개 새 ' : ''; // 뮤: 행성 보스를 모두 잡았을 때 · 칠색조: 세 전설을 모두 잡았을 때
    setTimeout(() => say(`✨ ${many}${josa(sp.name, '이가')} ${ZONE_INFO[sp.zone]?.name || sp.zone} 어딘가에 나타났어! 찾아가서 도전해 봐!`, { sec: 10 }), 2500);
  }
}
function revealShrine(z, silent = false) {
  if (!z.shrine || z.shrine.shown) return;
  z.shrine.shown = true;
  z.shrine.reveal();
  if (z.shrineObstacle) z.shrineObstacle.r = 15.5;
  for (const p of z.shrinePillars || []) p.r = p.pillarR;
  const mega = creatureData.creatures.find((c) => c.zone === z.name && c.shrine);
  if (mega) {
    setActiveTerrain(z.terrain); // Creature 는 지형 높이를 쓰므로 잠시 전환
    const c = spawnCreature(z, mega.id, z.shrine.megaSpot.x, z.shrine.megaSpot.z);
    c.isMega = true;
    if (z.shrinePillars) { c.leash = 2.5; c.approachRange = 8; } // 제단 위를 벗어나지 않는다 (지우가 올라오면 마중은 나온다)
    if (zone) setActiveTerrain(zone.terrain);
  }
  if (!silent) {
    showZoneBanner(`✨ ${shrineName(z.name)} 출현!`);
    setTimeout(() => say(`숨어 있던 ${josa(shrineName(z.name), '이가')} 솟아올랐어! ${mega ? `그곳을 지키는 ${josa(mega.name, '이가')} 나타났어. 마스터볼을 준비해서 도전해 봐!` : ''}`, { sec: 10 }), 1800);
  }
}
/** 지역을 만들고(없으면) 몬스터·보스·블록을 채운다. 저장에서 이미 잡은 몬스터는 빼 둔다. */
const REACH_FIX = new Set(['cave', 'thunder', 'hive']); // 닿는 땅 검사(1m 칸 칠하기)를 하는 지역 — 넓은 바깥 지역은 오래 걸리고(1~2초) 문제가 없어 뺐다
function getZone(name) {
  if (zones[name]) return zones[name];
  const z = makeZone(name, BUILDERS[name]);
  zones[name] = z;
  setActiveTerrain(z.terrain); // Creature 생성 시 지형 높이를 쓰므로 잠시 전환
  if (REACH_FIX.has(name) && z.world.wildSpots?.length) { // 기둥·벽이 많은 지역: 주인공이 닿지 못하는 야생·블록 자리를 닿는 자리로 옮긴다 (src/reach.js)
    try { const R = reachMap(z.world.spawn); if (R) { fixSpots(R, z.world.wildSpots); fixSpots(R, z.world.pickupSpots); } } catch (_) {}
  }
  // 야생 포켓몬: 보통은 그 지역에 사는 종(zone). 다만 zones[].wild 에 종 목록이 있으면 그걸 쓴다
  // (심해는 물의길의 물 포켓몬이 내려와 사는 곳이라 같은 종을 데려다 쓴다. wildOverride 로 그 지역에 맞게 고친다:
  //  심해에는 수면이 없으므로 swim 을 꺼서 해저 바닥을 걸어 다니게 한다).
  const zi = ZONE_INFO[name] || {};
  const wildExtra = zi.wildOverride || {};
  const ws = zi.wildScale; // 심해: 물의길 종이 내려와 살지만 기본 능력치 1.5배 (잡으면 그 능력치로 들어온다)
  const scaled = (c) => (ws ? { ...c, baseHp: Math.round(c.baseHp * (ws.hp || 1)), baseAtk: Math.round(c.baseAtk * (ws.atk || 1)) } : c);
  const wildIds = z.world.wildIds || zi.wild; // 동굴탑은 층마다 종이 다르다 (src/tower.js)
  const wild = wildIds
    ? wildIds.map((id) => speciesById[id]).filter((c) => c && !(c.boss && bossZoneOf(c) === z.name)).map((c) => scaled({ ...c, ...wildExtra })) // 이 지역의 보스인 종은 야생으로는 안 나온다 (화성 이상해불·명왕성 윤겔라·수성 꼬마돌)
    : creatureData.creatures.filter((c) => c.zone === z.name && !(c.boss && bossZoneOf(c) === z.name) && !c.special && !c.mega && !c.unlockedBy && !c.rareIn && c.catchable); // rareIn 이 있는 종(전설 자마젠타·무한다이노 등)은 아래에서 날마다 한 마리만. 이 지역의 보스는 야생으로 안 나온다 (다른 지역 보스인 종은 여기선 야생). unlockedBy 종(힙합리자몽·루기아)도 조건을 채우기 전에는 야생으로 안 나온다
  const land = wild.filter((c) => !c.swim), swimmers = wild.filter((c) => c.swim && !c.deepSea), deep = wild.filter((c) => c.deepSea);
  const wildOnly = { ...wildExtra, boss: false }; // 야생으로 나올 땐 보스 표시를 뗀다 (꼬마돌은 수성에서만 보스)
  const extraFor = (c) => (ws ? { ...wildOnly, baseHp: c.baseHp, baseAtk: c.baseAtk } : wildOnly); // wildScale 로 키운 능력치를 그대로 넘긴다
  // 시작 지점에 가까운 자리에는 순한 종, 멀수록 등급이 높은(희귀하고 센) 종이 나온다.
  // 맵을 넓게 쓰게 하려는 것 — 바깥으로 나갈수록 좋은 포켓몬을 만난다.
  if (land.length) {
    const order = [...land].sort((a, b) => (a.grade || 1) - (b.grade || 1) || (a.baseHp || 0) - (b.baseHp || 0));
    const spots = z.world.wildSpots.map(([x, zz]) => ({ x, z: zz, d: outwardness(z, x, zz) })).sort((a, b) => a.d - b.d);
    // 종마다 자리 수가 고르고(자리가 종보다 많으면 모든 종이 적어도 한 자리) 늘 같은 배치가 되게 띠를 자른 뒤, 이웃 자리끼리만 살짝 섞는다(지역 이름으로 고정된 난수).
    // 전에는 띠 경계를 무작위로 흔들어서 (1) 운이 나쁘면 어떤 종(냄새꼬 등)이 한 마리도 안 나왔고 (2) 불러올 때마다 배치가 달라져 저장된 "잡은 번호"가 엉뚱한 포켓몬을 지웠다
    const n = spots.length, m = order.length, idx = spots.map((_, i) => Math.min(m - 1, Math.floor((i * m) / n)));
    let seed = 0; for (const ch of z.name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i + 1 < n; i++) if (rnd() < 0.3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
    spots.forEach((s, i) => { const c = order[idx[i]]; spawnCreature(z, c.id, s.x, s.z, extraFor(c)); });
  }
  // 진화형 포켓몬도 드물게 (creatures.json `rareIn`: 진화 전용 종이 드물게 나오는 지역 = 기본형이 사는 곳): 지역의 **중간쯤에 한 마리만** 나온다 (보통 종은 2~3마리).
  // 처음엔 둘 중 하루만 나오게 했는데 아이가 찾다가 "없다"고 해서 날마다 한 마리는 꼭 나오게 바꿨다.
  // 흔치 않으니 직접 진화시키고 싶은 마음도 들게 — 그래도 운이 좋으면 바로 잡을 수 있다
  if (z.world.wildSpots.length > 6) {
    const rares = creatureData.creatures.filter((c) => c.rareIn === z.name && !c.shrine);
    // 예전엔 맨 바깥 구석(+4m 더 바깥)에 세워서 찾기 어렵고, 벽·절벽 너머 닿지 않는 곳에 서기도 했다.
    // 이제는 야생 자리(닿는 곳으로 고쳐 둔 자리) 가운데 시작 지점에서 중간쯤 떨어진 곳(바깥쪽 정도 30~60%)에 세운다
    const ring = z.world.wildSpots.map(([x, zz]) => ({ x, z: zz, d: outwardness(z, x, zz) })).sort((a, b) => a.d - b.d);
    const mid = ring.filter((s) => s.d >= 0.3 && s.d <= 0.6), pool = mid.length >= rares.length ? mid : ring.slice(Math.floor(ring.length * 0.4));
    rares.forEach((c, k) => {
      const fixed = z.world.rareSpots?.[c.id];
      if (fixed) { const cr = spawnCreature(z, c.id, fixed.x, fixed.z, { ...wildOnly, catchable: true }); cr.rare = true; addSpotGlow(z, cr, fixed); return; } // 지역이 정해 둔 잘 보이는 자리 (지하동굴 루카리오)
      const s = pool[Math.floor(((k + 0.5) / rares.length) * pool.length) % pool.length]; // 드문 포켓몬끼리 서로 다른 자리
      let x = s.x + 2.5, zz = s.z; // 그 자리의 보통 야생과 겹치지 않게 살짝 옆
      if (Math.abs(x) > z.terrain.size / 2 - 3 || isBlocked(x, zz, 0) || insideObstacle(x, zz, 1)) { x = s.x; zz = s.z; }
      const cr = spawnCreature(z, c.id, x, zz, { ...wildOnly, catchable: true }); cr.rare = true;
    });
  }
  // 배를 타야 만나는 헤엄치는 포켓몬 (물 위), 그리고 아주 먼바다에만 사는 포켓몬
  (z.world.waterSpots || []).forEach(([x, zz], i) => { if (swimmers.length) { const c = swimmers[i % swimmers.length]; spawnCreature(z, c.id, x, zz, extraFor(c)); } });
  (z.world.deepSpots || []).forEach(([x, zz], i) => { if (deep.length) { const c = deep[i % deep.length]; spawnCreature(z, c.id, x, zz, extraFor(c)); } });
  const boss = creatureData.creatures.find((c) => c.boss && bossZoneOf(c) === z.name);
  if (boss && z.world.bossSpot && !(z.world.transient && state.conquered[z.name])) { const c = spawnCreature(z, boss.id, z.world.bossSpot.x, z.world.bossSpot.z, bossOverride(boss)); c.mesh.userData.bossZone = z.name; }
  // 특별한 자리에만 나오는 몬스터 (잠만보의 잠자는 곳 등)
  for (const c of creatureData.creatures.filter((c) => c.zone === z.name && c.special)) {
    const spot = z.world.specialSpots?.[c.special];
    if (!spot) continue;
    addSpotGlow(z, spawnCreature(z, c.id, spot.x, spot.z), spot);
  }
  for (const [x, zz] of z.world.pickupSpots.slice(0, PICKUP_CAP[name] ?? 16)) spawnPickup(z, x, zz);
  if (CHEST_MODEL[name]) { // 보물상자는 줍는 블록과 따로 지역마다 CHEST_MIN 개씩, 시작 지점에서 조금 떨어진 곳(바깥쪽 30~80%)에 놓는다
    // (예전엔 줍는 블록 2~3개 중에서만 가끔 상자가 되어 — 그 자리가 시작 지점 근처면 — 지역에 상자가 하나도 없기 일쑤였다)
    const key = (x, zz) => `${Math.round(x)},${Math.round(zz)}`, used = new Set(z.pickups.map((b) => key(b.position.x, b.position.z)));
    const ok = ([x, zz]) => { const d = outwardness(z, x, zz); return d > 0.3 && d < 0.8 && !used.has(key(x, zz)) && !z.terrain.blocked?.(x, zz, z.terrain.height(x, zz)); };
    const pool = [...z.world.pickupSpots, ...z.world.wildSpots.map(([x, zz]) => [x + 1.8, zz + 1.2])].filter(ok).sort(() => Math.random() - 0.5);
    for (let n = z.pickups.filter((b) => b.userData.chest).length; n < CHEST_MIN && pool.length; n++) { const [x, zz] = pool.pop(); used.add(key(x, zz)); spawnPickup(z, x, zz, true); }
  }
  buildShrine(z); // 메가 성역 (정복 전에는 숨어 있다)
  for (const sp of creatureData.creatures.filter((c) => c.zone === z.name && c.unlockedBy)) { // 조건을 채우면 일반 맵에 나타나는 포켓몬 (맨 뒤에 세워야 저장된 번호가 안 밀린다)
    if (megaUnlocked(sp)) spawnUnlocked(z, sp);
  }
  placeGrunt(z); // 넘버로켓단 대원 (지역마다 한 명)
  applyPendingCaught(z);
  if (name === 'forest' && state.conquered.forest) removeBoulder();
  if (name === 'cave' && state.glow) z.scene.fog.far = 110;
  if (zone) setActiveTerrain(zone.terrain);
  return z;
}
/** 정해 둔 자리의 포켓몬을 어두운 곳에서도 잘 보이게 (spot.glow 가 있을 때): 위에서 비추는 은은한 빛 (지하동굴 리올루·루카리오). 발밑 고리는 오박사님 미션 포켓몬에만 */
function addSpotGlow(z, cr, spot) {
  if (!spot.glow || !cr) return;
  const lamp = new THREE.PointLight(spot.glow, 6, 9); lamp.position.set(spot.x, terrainHeight(spot.x, spot.z) + 3, spot.z); z.scene.add(lamp);
}
/** 저장에서 "이미 잡은" 몬스터를 그 지역에서 뺀다 (지역을 만들 때, 그리고 미리 만들어 둔 지역에 불러올 때) */
/** 야생 자리 열쇠: 종 id + 집 자리 (불러올 때마다 같은 자리에 같은 종이 서므로 번호 대신 이걸로 '잡은 포켓몬'을 기억한다) */
const spotKey = (c) => `${c.data.id}@${Math.round(c.home.x)},${Math.round(c.home.z)}`;
/** 잡힌 야생 포켓몬이 날이 바뀌면 다시 나온다 (하루마다 새로): 만들어 둔 지역들의 잡힌 야생을 되살리고 기록을 비운다 */
function respawnWild() {
  for (const z of Object.values(zones)) for (const c of z.creatures) {
    if (c.state !== 'caught' || c.isMega || c.isBoss || c.rocketOf || z.world.transient) continue;
    c.state = c.sleeping ? 'sleep' : 'wander'; c.hp = c.data.baseHp; c.mesh.visible = true; c.mesh.position.copy(c.home); c.mesh.position.y = c.groundY(c.home.x, c.home.z);
    if (c.mesh.parent !== z.scene) z.scene.add(c.mesh);
    if (c.sleeping) { const m = c.mesh.userData.model; if (m) c.lieDown?.(m); } // 잠만보는 다시 눕는다
  }
  state.caughtSpots = { day: dayKey(), list: {} }; pendingCaught = {};
  refreshQuestRings();
}
function applyPendingCaught(z) {
  // 번호로 지운다(야생 목록 순서). 전설·메가(isMega)는 번호가 아니라 도감으로 세므로 건너뛴다 — 목록이 달라진 옛 저장의 번호가 전설을 가리켜 '잡힌 것'으로 만들던 버그 (엔테이가 안 보이던 원인)
  const keys = new Set(pendingCaught[z.name] || []); if (!keys.size) return;
  for (const c of z.creatures) if (keys.has(spotKey(c)) && !c.isMega && !c.isBoss && c.state !== 'caught') { c.becomeFriend(); z.scene.remove(c.mesh); }
}
function removeBoulder() {
  const f = zones.forest;
  if (!f || !f.world.boulder) return;
  f.scene.remove(f.world.boulder);
  const obs = f.terrain.obstacles, bi = obs.indexOf(f.world.boulderObstacle);
  if (bi >= 0) obs.splice(bi, 1); // 바위가 치워지면 지나갈 수 있다
}
const totalCreatures = Object.values(WILD_TOTAL).reduce((a, b) => a + b, 0);
const CONQUERABLE = Object.keys(BUILDERS).filter((n) => creatureData.creatures.some((c) => c.boss && bossZoneOf(c) === n)); // 보스가 있는 지역만 정복 대상 (연구소 제외)
const ZONE_COUNT = CONQUERABLE.length;

// ---------- 게임 상태 ----------
const MAX_BLOCKS = 1000; // 블록 더미 최대 (50개마다 금빛 한 칸으로 뭉치니 1000개까지 모아도 더미가 넘치지 않는다)
const MEGA_REWARD = 2;  // 메가 포켓몬 한 마리를 잡으면 받는 메가블럭 수 (메가 진화 1번에 1개)
const state = { name: PLAYER_NAME, admin: false, blocks: 0, megaBlocks: 0, caught: 0, rescued: 0, conquered: {}, caughtCreatures: {}, caughtSpots: { day: '', list: {} }, tutorial: 0, frames: 0, glow: false, dex: {}, glowBlocks: 0, prompt: 0, autosave: 90, returnTo: null, carTold: false, bossDex: {}, rockets: {}, rocketPrize: 0, shrineOpen: {}, chapterV: 1, duelRecord: { w: 0, l: 0, vs: {} }, released: {}, lastWeek: null, lastWk: null, balls: { bronze: 3, silver: 0, gold: 0, master: 0 }, week: weekKey(), wk: emptyWeek(), learn: emptyLearn(), goals: emptyGoals(), school: emptySchool(), items: emptyItems(), tower: { best: 1, chests: {} }, attend: emptyAttend(), masters: {}, dexAll: null, trainer: DEFAULT_TRAINER.id, gym: { day: '', trained: {} }, profQuest: null, profQuests: 0, flyTold: false, shelter: [], shelterAt: {}, stones: {} }; // shelterAt: 마을에서 🌸 로 불러낸 자리 { 종 id: { x, z, w(물) } } (없으면 쉼터 정원) // stones: 진화의 돌 { fire: 1, ... } (수수께끼 상자에서, src/items.js STONES) // shelter: 포켓몬 쉼터에 보낸 종 id (마을 지베르니 정원) // gym: 야외 체육관 훈련 횟수(날짜별) // profQuest: 오박사의 의뢰 { kind, zone, type, need, n, reward, done } // flyTold: 날기 안내를 보여 줬나 // trainer: 고른 주인공 (src/trainers.js, 찰떡 속성) // masters: Lv.50 마스터 타이틀 (종 id → 날짜) // dexAll: 도감을 다 채운 날 (축하는 한 번) // attend: 출석 도장 { last, streak, total } (src/goals.js) // tower.chests: 동굴탑 10층마다 연 보상 상자 // tower: 동굴탑에서 가 본 가장 높은 층 (src/tower.js) // items: 상점에서 산 물약·열매 (src/items.js) // school: 포켓몬 학교 공부·숙제 기록 (src/study.js) // week/wk: 이번 주(ISO 주) 순위표 기록 — 퀴즈 정답·잡기·보스 (src/rank.js) // carTold: 이상해꽃 자동차 안내를 한 번 보여 줬나 // released: 한 번 풀어준 포켓몬 종 (id → true): 같은 종을 또 풀어주면 블록은 안 준다 (경험치는 준다) // rockets: 항복시킨 넘버로켓단 대원 (지역 이름 → true, src/rocket.js) // lastWeek/lastWk: 지난주 기록 (순위 화면에서 이번 주와 견줘 본다) // balls: 넘버볼 재고 (처음엔 브론즈 3개) // returnTo: 연구소 워프 패드로 돌아갈 지역 // glowBlocks: 어두운 곳에서 주운 형광 블록 수
const party = new Party(speciesById);
party.megaBlocks = () => state.megaBlocks;
party.onUseMega = (n) => { state.megaBlocks = Math.max(0, state.megaBlocks - n); refreshHud(); };
party.stones = () => state.stones || {};
party.onUseStone = (st) => { state.stones[st] = Math.max(0, (state.stones[st] || 0) - 1); }; // 이브이 진화에 쓴 돌
party.affinity = () => trainerOf(state.trainer).type; // 찰떡 속성: 공격 1.2배 (party.damage)
const dex = new Dex(
  creatureData.creatures,
  Object.fromEntries(Object.entries(ZONE_INFO).map(([k, v]) => [k, v.name])),
  Object.fromEntries(Object.entries(ZONE_INFO).filter(([, v]) => v.wild).map(([k, v]) => [k, v.wild])),
);
dex.lastCaught = state.dex;
TOWER.species = creatureData.creatures; // 동굴탑 층마다 사는 종을 고르는 데 쓴다
TOWER.conquered = () => !!state.conquered.tower;
const quiz = new Quiz({ dex, species: creatureData.creatures.filter((c) => c.model && c.boss !== true && !c.evolvedFrom), sound, learn: state.learn }); // 순수 보스(큰 것)만 뺀다
// 포켓몬 학교: 내 자리에 앉아 과목을 골라 공부한다 (src/study.js). 맞힌 만큼 블록, 숙제는 오박사님께 검사받는다
const study = new Study({
  sound,
  getState: () => state.school,
  onReward: (n, subject, { homework }) => {
    const merged = n > 0 ? setBlocks(state.blocks + n, { quiet: true }) : null;
    if (homework) confetti.burst(80);
    bump('study'); // 오늘의 미션 "학교에서 공부하기"
    say(`${subject.emoji} ${subject.name} 공부 끝! 블록 ${n}개를 받았어. 이제 모두 ${state.blocks}개야.${homework ? ' 📒 오늘의 숙제 끝! 오박사님께 말씀드리자.' : ''}${merged ? ' ' + merged : ''}`, { sec: 6 });
    refreshHud();
    autosave();
  },
  onClose: () => { say('자리에서 일어났어. 다시 공부하고 싶으면 ⭐ 내 자리로 와!', { sec: 3 }); },
  // 상성 수업 퀴즈 보상: 정답마다 블록, 하루 한 번 물약(3개 이상)·몬스터볼(만점)
  onTypeReward: (correct, { blocks, potion, ball }) => {
    const merged = blocks > 0 ? setBlocks(state.blocks + blocks, { quiet: true }) : null;
    if (potion) state.items.potion = (state.items.potion || 0) + 1;
    if (ball) state.balls.bronze = (state.balls.bronze || 0) + 1;
    if (potion || ball) { confetti.burst(100); sound.fanfare(); }
    say(`💥 상성 퀴즈 ${correct}개 정답! 블록 ${blocks}개${potion ? ' + 🧪 물약 1개' : ''}${ball ? ' + 🔴 몬스터볼 1개' : ''}를 받았어.${merged ? ' ' + merged : ''}`, { sec: 6 });
    bump('typequiz'); // 오늘의 미션 "상성 퀴즈 풀기"
    refreshHud(); autosave();
  },
  getSpecies: () => creatureData.creatures.filter((c) => c.catchable && !c.mega && !c.boss && !c.unlockedBy && c.model && (c.grade || 1) <= 3), // 퀴즈에 나오는 포켓몬 (그림이 있는 야생 위주)
  getAllSpecies: () => creatureData.creatures, // 수업의 속성 대표 포켓몬은 전체에서 찾는다
  thumbOf: (sp) => dex.thumbs(speciesById[sp.id] || sp)?.color || null,
});
let sleeping = false;
function sleepInBed() {
  if (sleeping || switching) return;
  sleeping = true;
  sound.click();
  fadeEl.classList.add('on'); // 눈을 감는다
  setTimeout(() => {
    const healed = party.healAll();
    refreshHud();
    doSave(true);
    fadeEl.classList.remove('on');
    sound.fanfare();
    particles.stars(zone.scene, player.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 20, 0xffd93d, 0.5);
    say(`쿨쿨… 잘 자고 일어났어! ${healed ? '포켓몬들도 기운을 되찾았어. ' : ''}모험도 저장했어. 오늘도 힘내자!`, { sec: 6 });
    setTimeout(() => { sleeping = false; }, 1500);
  }, 1200);
}
function sitDown() {
  const seat = zone.world.mySeat;
  if (!seat || study.open) return;
  player.teleport(seat.x, seat.z);
  player.facing = Math.PI; player.group.rotation.y = Math.PI; // 칠판(북쪽)을 본다
  cam.yaw = 0; snapCam = true;                                  // 카메라는 뒤에서 칠판 쪽으로
  sound.click();
  study.show();
}
for (const f of allModelFiles) onModelLoaded(f, () => { dex.clearThumbs(); renderStarter(); if (party.leader) refreshHud(); }); // 모델이 오면 도감/선택 그림도 새로

// 주운 블록은 주인공 바로 뒤에 숫자블록 캐릭터로 쌓인다.
const myStack = { mesh: null, pop: 0 };
const STACK_SCALE = 0.72; // 따라오는 블록 더미는 조금 작게 (주인공을 가리지 않게)
/** mission:false 는 "오늘 모은 블록"으로 세지 않는다 (불러오기·관리자처럼 새로 번 게 아닐 때) */
function setBlocks(n, { glow = false, quiet = false, mission = true } = {}) {
  n = Math.max(0, Math.min(MAX_BLOCKS, n));
  if (n > state.blocks && glow) state.glowBlocks += n - state.blocks; // 형광 블록 획득
  const gained = Math.max(0, n - state.blocks);
  const chunkBefore = Math.floor(state.blocks / SILVER_BLOCK);
  state.blocks = n;
  const chunkNow = Math.floor(n / SILVER_BLOCK); // 25개마다 은빛 한 칸, 은빛 두 칸은 금빛 한 칸으로 뭉쳐서 더미가 다시 작아진다
  state.glowBlocks = Math.min(state.glowBlocks, n);                 // 써서 줄면 형광 블록도 줄어든다
  // 블록 더미는 더 이상 주인공 뒤를 따라다니지 않는다 (뒤에는 대표 포켓몬 한 마리만). 블록 수는 HUD 와 도감에서 본다
  refreshHud();
  const merged = ''; // 예전에는 25개마다 더미가 은빛 한 칸으로 뭉쳐 작아진다는 안내를 했다 — 더미가 없어져 안내도 없다
  if (gained && mission) bump('blocks', null, gained); // 오늘의 미션 "블록 모으기"
  return merged; // 부르는 쪽이 제 말풍선에 이어 붙이고 싶으면 quiet 로 받아 간다
}
const msgQueue = []; // 줄 세워 둔 말풍선 (프레임 루프가 지금 말이 끝나면 하나씩 띄운다 — 뭉침 안내·미션 완료·스티커)
function queueSay(text, opts = {}) { msgQueue.push({ text, opts }); }

const hudBlocks = document.getElementById('hud-blocks');
const hudLeader = document.getElementById('hud-leader');
const hudBlockIcon = document.querySelector('.hud-icon.block');
const hudPokeIcon = document.getElementById('hud-poke-icon');
const hudPokeImg = document.getElementById('hud-poke-img');
const hudSwap = document.querySelector('#hud-leader-row .hud-swap');
// ---------- 시점: 3인칭(뒤에서 따라가기) ↔ 1인칭(주인공 눈) ----------
const viewBtn = document.getElementById('btn-view');
function setView(fp) {
  cam.fp = !!fp;
  try { localStorage.setItem('np-view', cam.fp ? 'fp' : 'tp'); } catch (_) { /* */ }
  viewBtn.textContent = cam.fp ? '🎥 3인칭' : '👁 1인칭';
  viewBtn.title = cam.fp ? '뒤에서 보는 시점으로 (V)' : '주인공 눈으로 보는 시점으로 (V)';
  if (!cam.fp) { if (player.car) player.car.visible = true; else player.setShown(true); }
  snapCam = true;
}
viewBtn.onclick = () => { sound.click(); setView(!cam.fp); };
viewBtn.textContent = cam.fp ? '🎥 3인칭' : '👁 1인칭';
/** 1인칭일 때 매 프레임: 주인공 모습(과 차체)은 카메라 안에서 보이지 않게 (사진 찍을 때는 보인다) */
function fpHideSelf() {
  if (!cam.fp || photo.active || battle.active) return;
  player.setShown(false);
  if (player.car) player.car.visible = false;
}
function refreshHud() {
  hudBlocks.textContent = `${state.blocks}개`;
  // 메가블럭 수는 게임 화면에는 안 보이고 도감(블록 알약의 💠)에서 본다
  hudBlockIcon.style.background = state.blocks > 0 ? colorForCount(state.blocks) : '#fff';
  const L = party.leader;
  if (L) {
    hudLeader.textContent = `${state.masters[L.speciesId] ? '👑 ' : ''}${party.name(L)} Lv.${L.level} ♥${L.hp}/${L.maxHp}${L.hp <= 0 ? ' 😵' : ''}`;
    const thumb = dex.thumbs(party.species(L))?.color || null; // 대표 포켓몬의 작은 모습
    if (thumb) { hudPokeImg.src = thumb; hudPokeImg.hidden = false; hudPokeIcon.hidden = true; }
    else { hudPokeImg.hidden = true; hudPokeIcon.hidden = false; hudPokeIcon.style.background = party.color(L); }
    hudSwap.hidden = party.members.length < 2;
  } else { hudLeader.textContent = '대표 없음'; hudPokeImg.hidden = true; hudPokeIcon.hidden = false; hudSwap.hidden = true; }
}
// 대표 포켓몬 이름을 누르면 다음 포켓몬(기절하지 않은)이 대표가 된다
document.getElementById('hud-leader-row').onclick = () => {
  if (battle.active || switching || evo) return;
  const ms = party.members, L = party.leader;
  if (ms.length < 2) { if (L) say('포켓몬이 한 마리뿐이야. 더 잡으면 여기서 바꿀 수 있어!', { sec: 3 }); return; }
  const i = ms.indexOf(L);
  for (let k = 1; k < ms.length; k++) {
    const cand = ms[(i + k) % ms.length];
    if (party.isFainted(cand)) continue;
    attachLeader(cand); sound.click(); refreshHud();
    say(`${josa(party.name(cand), '이가')} 대표 포켓몬이 됐어!`, { sec: 3, faceImg: dex.thumbs(party.species(cand))?.color || null });
    return;
  }
  say('다른 포켓몬은 모두 기절했어. 오박사님께 치료받자!', { sec: 3 });
};
refreshHud();

const battle = new Battle({ input, camera, say, sound, particles, confetti, party });
battle.speciesName = (id) => speciesById[id]?.name;
battle.getBalls = () => state.balls;
battle.isMaster = (m) => !!state.masters[m.speciesId]; // 대결 내 이름표에 👑
battle.onSuperHit = () => { bump('super'); }; // 대결에서 "효과가 굉장했다!" → 오늘의 미션 "상성으로 효과가 굉장했다! 내기"
battle.getItems = () => state.items;
battle.onUseItem = (id, m) => { // 대결 중 가방에서 물약 쓰기 (쓴 턴은 상대가 공격한다 — battle 이 처리)
  const it = ITEM_BY_ID[id]; if (!it || (state.items[id] || 0) <= 0 || !canUseItem(it, m)) return 0;
  const healed = applyItem(it, m); state.items[id]--; refreshHud(); if (!it.revive) bump('potion'); return healed; // 오늘의 미션 "물약 쓰기"
};
battle.onUseBall = (id) => { if ((state.balls[id] || 0) <= 0) return false; state.balls[id]--; refreshHud(); return true; };
battle.getBlocks = () => state.blocks;
battle.onBuyBall = (id) => { // 대결 중 그 자리에서 블록으로 넘버볼 만들기
  const b = BALL_BY_ID[id];
  if (!b || state.blocks < b.cost) return false;
  setBlocks(state.blocks - b.cost);
  if (myStack.mesh && battle.active) { myStack.mesh.visible = false; battle.hidden.push(myStack.mesh); } // 새로 만든 블록 더미는 대결이 끝날 때까지 숨긴다
  state.balls[id] = (state.balls[id] || 0) + 1;
  autosave();
  return true;
};
battle.onSwitched = (m) => attachLeader(m); // 대결 중 교체한 포켓몬이 대표가 된다
battle.thumb = (sp) => dex.thumbs(speciesById[sp.id] || sp)?.color || null; // (i) 카드의 그림은 도감 썸네일을 쓴다

// ---------- 내 포켓몬 (파티) ----------
// 대표 포켓몬 한 마리만 주인공 뒤(숫자블록 다음)를 따라다닌다. 나머지는 볼 안에(화면에 없음).
function attachLeader(member) {
  if (CAR_SPECIES.has(member.speciesId) && !state.carShown && zone) { state.carShown = true; setTimeout(() => say(`🚗 이상해꽃이 대표가 됐으니 ${CAR_NAME}를 부를 수 있어! 화면 위 🚗 버튼(C)을 눌러 봐.`, { sec: 7 }), 900); }
  const old = chain.find((f) => f.isLeader);
  if (old) { chain.remove(old.mesh); zone.scene.remove(old.mesh); }
  party.setLeader(member);
  const mesh = member.mesh;
  mesh.visible = !followerHidden() && !flying; // 체육관에서는 모두 뛰어노는 중, 날 때는 내가 타고 있다
  mesh.rotation.set(0, 0, 0);
  mesh.scale.setScalar(partyScale(party.species(member)));
  const behind = myStack.mesh ? myStack.mesh.position : player.position;
  mesh.position.copy(behind).addScaledVector(camForward(), 1.8);
  mesh.position.y = terrainHeight(mesh.position.x, mesh.position.z);
  zone.scene.add(mesh);
  chain.insertAt(mesh, myStack.mesh ? 1 : 0, { isLeader: true });
  particles.stars(zone.scene, mesh.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 10, new THREE.Color(party.color(member)).getHex(), 0.4);
  refreshHud();
}
function addStarter(speciesId) {
  const sp = speciesById[speciesId];
  const member = party.add(speciesId, buildDraftMesh(sp), { hp: sp.starterHp ?? sp.baseHp, atk: sp.starterAtk ?? sp.baseAtk }, STARTER_LEVEL);
  attachLeader(member);
  state.dex[speciesId] = (state.dex[speciesId] || 0) + 1;
  return member;
}
// 진화 연출: 도감을 닫고, 카메라가 포켓몬 앞으로 가서 빛나며 커졌다가 번쩍! 새 모습으로.
let evo = null; // { t, m, oldSp, sp, oldMesh, newMesh, wasLeader, stage }
let shelterEvo = false; // 쉼터에서 진화했으면 끝난 뒤 쉼터 포켓몬을 다시 내보낸다
const evoFlash = document.getElementById('evo-flash'), evoBanner = document.getElementById('evo-banner');
// 레벨업 연출: 화면 가운데 큰 "LEVEL UP!" 띠 + 색종이 + 별 고리 두 번. 띠는 2.6초 뒤 사라진다
const lvBanner = document.getElementById('lv-banner');
let lvBannerTimer = null;
function showLevelUp(L, r) {
  lvBanner.innerHTML = `⬆ LEVEL UP! <b>${party.name(L)} Lv.${r.to}</b><small>❤ ${L.maxHp} · ⚔ ${L.atk}${r.learned.length ? ` · 새 기술 ${r.learned.map((s) => s.name).join('·')}` : ''}</small>`;
  lvBanner.classList.remove('hidden'); lvBanner.classList.remove('pop'); void lvBanner.offsetWidth; lvBanner.classList.add('pop');
  confetti.burst(70);
  const at = L.mesh.position.clone().add(new THREE.Vector3(0, 0.6, 0));
  setTimeout(() => { if (zone) particles.stars(zone.scene, at.clone().add(new THREE.Vector3(0, 0.8, 0)), 18, 0xfff6a0, 0.45); }, 350);
  clearTimeout(lvBannerTimer); lvBannerTimer = setTimeout(() => lvBanner.classList.add('hidden'), 2600);
}
// ---------- 큰 축하 (마스터 타이틀 · 도감 완성): 화면 가득 카드 + 색종이 여러 번 + 축하 노래 ----------
const cheerEl = document.getElementById('cheer');
let cheerTimers = [];
function cheer(title, text, big = '🎉') {
  document.getElementById('cheer-big').textContent = big;
  document.getElementById('cheer-title').textContent = title;
  document.getElementById('cheer-text').innerHTML = text;
  cheerEl.classList.remove('hidden');
  sound.victory();
  for (const t of cheerTimers) clearTimeout(t); cheerTimers = [];
  for (let i = 0; i < 6; i++) cheerTimers.push(setTimeout(() => confetti.burst(160), i * 650));
  if (zone && player) cheerTimers.push(setTimeout(() => particles.stars(zone.scene, player.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 40, 0xffd93d, 0.9), 300));
}
document.getElementById('cheer-ok').onclick = () => { sound.click(); cheerEl.classList.add('hidden'); };
/** Lv.50 이 된 포켓몬에게 👑 마스터 타이틀 (종마다 한 번). silent: 불러올 때 이미 50 인 것은 조용히 */
function checkMaster(m, silent = false) {
  if (!m || m.level < MAX_LEVEL || state.masters[m.speciesId]) return false;
  state.masters[m.speciesId] = dayKey();
  const n = Object.keys(state.masters).length;
  if (!silent) {
    cheer(`👑 ${party.name(m)} 마스터!`, `${josa(party.name(m), '을를')} <b>Lv.${MAX_LEVEL}</b>까지 키웠어! 이제 이름 옆에 👑 왕관이 붙어.<br>마스터 ${n}마리째 · 블록 30개를 받았어!`, '👑');
    setBlocks(state.blocks + 30, { quiet: true });
    refreshHud(); checkNewStickers(); autosave();
  }
  return true;
}
/** 도감을 전부 채웠나 (한 번만 축하). silent: 불러올 때는 축하 없이 기록만 */
function checkDexComplete(silent = false) {
  if (state.dexAll) return false;
  const all = dex.species, got = all.filter((sp) => (state.dex[sp.id] || 0) > 0).length;
  if (got < all.length) return false;
  state.dexAll = dayKey();
  if (!silent) {
    state.balls.master = (state.balls.master || 0) + 3; state.megaBlocks += 3;
    cheer('🌟 도감 완성! 포켓몬 마스터!', `넘버랜드의 포켓몬 <b>${all.length}종</b>을 모두 친구로 만들었어!<br>도감에 🌟 포켓몬 마스터 칭호가 붙고, 마스터볼 3개와 메가블럭 3개를 받았어. 정말 대단해!`, '🌟');
    refreshHud(); checkNewStickers(); autosave();
  }
  return true;
}
function evolveMember(m, stone = null) {
  if (!party.canEvolve(m) || evo) return;
  if (party.species(m).evolution?.stones && !stone) { openStonePicker(m); return; } // 이브이: 어떤 돌을 쓸지 먼저 고른다
  state.goals.stats.evolved++; bump('evolve');
  const wasLeader = party.isLeader(m);
  const oldSp = party.species(m), oldMesh = m.mesh;
  const oldId = m.speciesId;
  const sp = party.evolve(m, zone?.name, stone); // 이브이는 고른 돌의 모습으로
  { const i = (state.shelter || []).indexOf(oldId); if (i >= 0) { state.shelter[i] = sp.id; shelterEvo = true; const A = state.shelterAt || {}; if (A[oldId]) { A[sp.id] = A[oldId]; delete A[oldId]; } } } // 쉼터에 있던 아이는 진화한 모습으로 쉼터에 남는다
  const newMesh = buildDraftMesh(sp);
  m.mesh = newMesh;
  state.dex[sp.id] = (state.dex[sp.id] || 0) + 1;
  dex.hide();
  // 무대: 주인공 앞
  const stage = player.position.clone().addScaledVector(camForward(), 2.6);
  stage.y = terrainHeight(stage.x, stage.z);
  if (wasLeader && oldMesh) { chain.replace(oldMesh, newMesh); zone.scene.remove(oldMesh); }
  if (!oldMesh) { m.mesh = newMesh; newMesh.position.copy(stage); zone.scene.add(newMesh); evoBanner.classList.add('hidden'); return; } // 모습이 없던 멤버는 연출 없이 바로
  oldMesh.visible = true; oldMesh.scale.setScalar(partyScale(oldSp));
  oldMesh.position.copy(stage); oldMesh.rotation.set(0, Math.atan2(player.position.x - stage.x, player.position.z - stage.z), 0);
  zone.scene.add(oldMesh);
  newMesh.visible = false; newMesh.position.copy(stage); newMesh.rotation.copy(oldMesh.rotation); newMesh.scale.setScalar(0.001);
  zone.scene.add(newMesh);
  evo = { t: 0, m, oldSp, sp, oldMesh, newMesh, wasLeader, stage, flashed: false };
  evoBanner.innerHTML = `${josa(oldSp.name, '이가')} 진화한다…!`;
  evoBanner.classList.remove('hidden');
  sound.click();
}
function updateEvolution(dt) {
  const e = evo; e.t += dt;
  const T = e.t, up = new THREE.Vector3(0, 0.9, 0);
  // 카메라: 무대의 앞·옆에서 비스듬히 (주인공이 뒤에 겹쳐 보이지 않게)
  const fwd = camForward(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const camTo = e.stage.clone().addScaledVector(fwd, 2.4).addScaledVector(right, 3.4); camTo.y = e.stage.y + 1.5;
  camera.position.lerp(camTo, 1 - Math.exp(-dt * 4));
  camera.lookAt(e.stage.x, e.stage.y + 0.9, e.stage.z);
  if (T < 2.2) { // 1) 빛나며 떨림 + 커졌다 작아졌다
    const s = (e.oldSp.scale || 1) * (1 + Math.sin(T * 9) * 0.08 + T * 0.1);
    e.oldMesh.scale.setScalar(s);
    e.oldMesh.rotation.y += dt * (1 + T * 2);
    if (Math.random() < 0.5) particles.stars(zone.scene, e.stage.clone().add(up).add(new THREE.Vector3((Math.random() - 0.5) * 1.5, Math.random() * 1.2, (Math.random() - 0.5) * 1.5)), 2, 0xffffff, 0.35);
    evoFlash.style.opacity = String(Math.min(0.85, T / 2.2 * 0.6));
  } else if (!e.flashed) { // 2) 번쩍! 모습 바꾸기
    e.flashed = true;
    evoFlash.style.opacity = '1';
    e.oldMesh.visible = false; zone.scene.remove(e.oldMesh);
    e.newMesh.visible = true;
    sound.fanfare();
    // 충격파 고리: 발밑에서 퍼져 나가며 옅어진다 (3단계에서 키운다)
    e.ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }));
    e.ring.rotation.x = -Math.PI / 2; e.ring.position.copy(e.stage).add(new THREE.Vector3(0, 0.08, 0));
    zone.scene.add(e.ring);
    particles.stars(zone.scene, e.stage.clone().add(up), 40, 0xffffff, 0.8);
    evoBanner.innerHTML = `✨ ${josa(e.sp.name, '으로')} 진화했다! ✨<small>공격 ${e.m.atk} · 체력 ${e.m.maxHp}</small>`;
  } else if (T < 4.2) { // 3) 새 모습이 커지며 등장, 색종이
    const k = Math.min(1, (T - 2.2) / 0.8);
    const back = 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);
    e.newMesh.scale.setScalar(Math.max(0.001, partyScale(e.sp) * back));
    e.newMesh.rotation.y += dt * 1.5 * (1 - k);
    evoFlash.style.opacity = String(Math.max(0, 1 - (T - 2.2) * 2));
    if (e.ring) { const rk = Math.min(1, (T - 2.2) / 0.9); e.ring.scale.setScalar(1 + rk * 7); e.ring.material.opacity = 0.95 * (1 - rk); if (rk >= 1) { zone.scene.remove(e.ring); e.ring = null; } }
    if (T - 2.2 < 0.1) confetti.burst(320);
    if (T - 2.2 > 0.6 && T - 2.2 < 0.7) confetti.burst(120);
    if (Math.random() < 0.3) particles.stars(zone.scene, e.stage.clone().add(up), 3, new THREE.Color(party.color(e.m)).getHex(), 0.5);
  } else { // 끝: 원래 자리로
    evoFlash.style.opacity = '0';
    evoBanner.classList.add('hidden');
    if (e.ring) { zone.scene.remove(e.ring); e.ring = null; }
    e.newMesh.scale.setScalar(partyScale(e.sp));
    if (e.wasLeader) attachLeader(e.m); else zone.scene.remove(e.newMesh);
    say(`축하해! ${josa(e.oldSp.name, '이가')} ${josa(e.sp.name, '으로')} 진화했어! 공격 ${e.m.atk}, 체력 ${e.m.maxHp}!`, { sec: 7 });
    refreshHud(); autosave();
    snapCam = true;
    evo = null;
    if (shelterEvo) { shelterEvo = false; refreshShelter(); }
  }
}
dex.bindParty({
  party,
  getBlocks: () => state.blocks,
  getMegaBlocks: () => state.megaBlocks,
  getProgress: () => ({ caught: state.caught, total: totalCreatures, rescued: state.rescued, conquered: Object.keys(state.conquered).length, zones: ZONE_COUNT }), // 친구·구출·정복 진행은 도감에서 본다
  getConquered: () => state.conquered,
  getRockets: () => (SHOW_ROCKETS ? Object.fromEntries(ROCKET_ZONES.map((z) => [z, rocketStatus(z)])) : {}), // (예전 지도 🚨/🏳 — 이제는 getChapters)
  getChapters: () => (SHOW_ROCKETS ? chapterInfo() : {}), // 지도: 지역마다 다음 단계 하나 (👑 → 🚨 → 💠 → 🏅)
  getZoneName: () => zone?.name,
  atShelter: () => !!(zone?.world?.town && zone.world.garden), // 포켓몬 마을 어디서든 도감을 열면 ★ 대신 🌸 (누르면 내 옆에 나온다)
  inShelter: (m) => (state.shelter || []).includes(m.speciesId), // 🌸 포켓몬 쉼터(마을 지베르니 정원)에 보냈나
  onShelter: (m) => { if (toggleShelter(m)) { sound.click(); const out = (state.shelter || []).includes(m.speciesId), town = !!zone?.world?.town; say(out ? (town ? `🌸 ${josa(party.name(m), '이가')} 여기 나왔어! 이 근처에서 놀아. (${state.shelter.length}/${SHELTER_MAX})` : `🌸 ${josa(party.name(m), '이가')} 마을의 포켓몬 쉼터로 놀러 갔어! (${state.shelter.length}/${SHELTER_MAX})`) : `🌸 ${josa(party.name(m), '이가')} 볼 속으로 들어왔어.`, { sec: 4 }); } },
  getHereIds: () => new Set((zone?.creatures || []).filter((c) => c.state !== 'caught' && !c.rocketOf).map((c) => c.data.id)), // 도감 액자의 초록 점: 지금 이 지역에 나와 있는 종
  typeInfo: (type) => ({ strong: strongAgainst(type), weak: weakTo(type) }),
  // 도감 카드의 "🔑 나타나는 조건": 조건 포켓몬마다 이름·보스 여부·잡았는지 (unlockedBy 가 있는 종만)
  isMaster: (sp) => !!state.masters[sp.id], // 👑 Lv.50 마스터 타이틀
  isAffinity: (sp) => (sp.type || '노말') === trainerOf(state.trainer).type, // 💛 찰떡 (트레이너 속성)
  trainerInfo: () => trainerOf(state.trainer),
  isDexAll: () => !!state.dexAll, // 🌟 도감 완성 칭호
  unlockInfo: (sp) => (sp.unlockedBy ? unlockNeeds(sp).map((id) => { const n = speciesById[id]; return { id, name: n?.name || id, boss: !!n?.boss, zone: n ? (n.boss ? bossZoneOf(n) : n.zone) : null, ok: caughtFor(id) }; }) : null),
  getBalls: () => state.balls,
  getItems: () => state.items,
  getStones: () => state.stones || {}, // 상점 탭의 진화의 돌
  onBuyItem: (id) => {
    const it = ITEM_BY_ID[id];
    if (!it) return;
    if (state.blocks < it.cost) { say(`${it.name}은 블록 ${it.cost}개가 필요해!`); return; }
    setBlocks(state.blocks - it.cost);
    state.items[id] = (state.items[id] || 0) + 1;
    sound.pickup();
    say(`${it.emoji} ${it.name} 1개를 샀어! 이제 ${state.items[id]}개. 도감의 내 포켓몬에서 쓰거나, 대결 중 🎒 가방에서 쓸 수 있어.`, { sec: 4 });
    refreshHud(); autosave();
  },
  onUseItem: (m, id) => {
    const it = ITEM_BY_ID[id];
    if (!it || (state.items[id] || 0) <= 0) { say(`${it ? it.name : '아이템'}이 없어. 상점에서 블록으로 살 수 있어!`); return; }
    if (!canUseItem(it, m)) { say(it.revive ? `${party.name(m)}은 기절하지 않았어. 열매는 기절한 포켓몬에게만!` : m.hp <= 0 ? `${party.name(m)}은 기절했어. 물약 대신 🍒 기운의 열매가 필요해!` : `${party.name(m)}은 체력이 가득해!`); return; }
    const healed = applyItem(it, m); state.items[id]--;
    sound.fanfare();
    say(`${it.emoji} ${it.name}! ${josa(party.name(m), '이가')} ${it.revive ? '기운을 차렸어' : `체력 ${healed}을 회복했어`}! (❤ ${m.hp}/${m.maxHp})`, { sec: 4, faceImg: dex.thumbs(party.species(m))?.color || null });
    refreshHud(); autosave();
  },
  onBuyBall: (id) => {
    const b = BALL_BY_ID[id];
    if (!b) return;
    if (state.blocks < b.cost) { say(`${b.name}은 블록 ${b.cost}개가 필요해!`); return; }
    setBlocks(state.blocks - b.cost);
    state.balls[id] = (state.balls[id] || 0) + 1;
    sound.pickup();
    say(`${b.name} 1개를 만들었어! 이제 ${state.balls[id]}개.`, { sec: 3 });
    refreshHud();
    autosave();
  },
  onLeader: (m) => { if (party.isFainted(m)) { say(`${josa(party.name(m), '은는')} 기절했어. 오박사님께 치료받아야 대표가 될 수 있어.`); return; } attachLeader(m); sound.click(); say(`${josa(party.name(m), '이가')} 대표 포켓몬이 됐어! 이제 ${josa(party.name(m), '이가')} 싸워.`, { sec: 4, faceImg: dex.thumbs(party.species(m))?.color || null }); },
  onEvolve: (m) => evolveMember(m),
});

// ---------- 카메라 시야: 건물·바위산이 주인공을 가리지 않게 ----------
// solid 구조물(연구소·집·불의산 입구 바위)은 카메라를 그 앞으로 당기고, 나무·바위 같은 장식은 사이에 끼면 잠시 숨긴다.
const hiddenByCam = new Set();
// 숲·마을 나무는 수백 그루를 한 번에 그리는 묶음(InstancedMesh)이라 resolveCamera 가 숨기지 못했다 → 큰 삼나무가 주인공을 가렸다.
// 그루마다 적어 둔 인스턴스 번호(world.camTrees)로, 시선(머리 → 카메라) 가까이 있고 시선보다 키가 큰 나무만 크기 0 으로 감춘다. 벗어나면 되돌린다.
let camTreeHidden = { set: null, ids: new Set() };
function setTreeShown(ct, i, show) {
  const t = ct.trees[i];
  t.parts.forEach(([a, b], k) => { const m = ct.meshes[k], arr = m.instanceMatrix.array; for (let j = a; j < b; j++) { if (show) arr.set(ct.orig[k].subarray(j * 16, j * 16 + 16), j * 16); else arr.fill(0, j * 16, j * 16 + 16); } if (b > a) m.instanceMatrix.needsUpdate = true; });
}
function hideTreesOnSight(pp, camPos) {
  const ct = zone?.world?.camTrees || null;
  if (camTreeHidden.set && camTreeHidden.set !== ct) { for (const i of camTreeHidden.ids) setTreeShown(camTreeHidden.set, i, true); camTreeHidden = { set: null, ids: new Set() }; }
  if (!ct) return;
  const want = new Set();
  if (camPos && !cam.fp) {
    const ax = pp.x, az = pp.z, ay = pp.y + 1.2, vx = camPos.x - ax, vz = camPos.z - az, L2 = vx * vx + vz * vz || 1;
    for (let i = 0; i < ct.trees.length; i++) {
      const t = ct.trees[i];
      if (Math.abs(t.x - ax) > 30 || Math.abs(t.z - az) > 30) continue;
      const u = ((t.x - ax) * vx + (t.z - az) * vz) / L2; if (u < 0.05 || u > 1.15) continue;
      const uc = Math.min(1, u), d = Math.hypot(t.x - (ax + vx * uc), t.z - (az + vz * uc)); if (d > t.r + 0.6) continue;
      if (ay + (camPos.y - ay) * uc > t.top + 0.4) continue; // 시선이 나무 꼭대기보다 높으면 가리지 않는다
      want.add(i);
    }
  }
  for (const i of camTreeHidden.ids) if (!want.has(i)) setTreeShown(ct, i, true);
  for (const i of want) if (!camTreeHidden.ids.has(i)) setTreeShown(ct, i, false);
  camTreeHidden = { set: ct, ids: want };
}
function resolveCamera(target) {
  const head = player.position.clone(); head.y += 1;
  const dir = target.clone().sub(head); const len = dir.length(); dir.divideScalar(len || 1);
  let maxT = len;
  for (const o of hiddenByCam) { o.visible = true; } hiddenByCam.clear();
  const tmp = new THREE.Vector3();
  for (const o of zone.world.decor?.children || []) {
    if (o.isInstancedMesh || !o.position) continue;
    if (o.userData.cutaway) { if (o.userData.cutaway(head, target)) { o.visible = false; hiddenByCam.add(o); } continue; }
    if (target.y >= head.y && !o.isSprite) { // 발밑보다 낮은 것(데크길·다리 판·바닥)은 위에서 내려다보는 시선을 가리지 않는다 — 걸어간 데크 판이 사라지던 버그
      if (o.userData._top === undefined) o.userData._top = new THREE.Box3().setFromObject(o).max.y; // 움직이지 않는 장식이라 한 번만 잰다
      if (o.userData._top < head.y - 0.3) continue;
    } // 용암 동굴 껍질: 주인공이 굴 안이면 숨긴다 (안벽만 남는다)
    if (o.userData.noHide || (o.geometry && (o.geometry.type === 'PlaneGeometry' || o.geometry.type === 'CircleGeometry') && Math.abs(Math.abs(o.rotation.x) - Math.PI / 2) < 0.05)) continue; // 바닥·러그처럼 납작하게 깔린 것은 절대 숨기지 않는다 (연구실 바닥이 깜빡이던 원인)
    const r = o.userData.solid ? o.userData.radius : (o.userData.radius || 2.4);
    tmp.subVectors(o.position, head);
    const t = tmp.dot(dir); // 시선 위의 가장 가까운 점
    if (t < -r || t > len + r) continue;
    const d = tmp.clone().addScaledVector(dir, -Math.max(0, Math.min(len, t))).setY(0).length();
    if (d > r) continue;
    if (o.userData.solid) {
      let enter;
      if (o.userData.box) { // 건물 모양 상자: 시선을 따라가며 상자에 들어가는 지점을 찾는다 (회전 고려)
        const { hx, hz } = o.userData.box, c = Math.cos(-o.rotation.y), sn = Math.sin(-o.rotation.y);
        enter = len;
        for (let s = 0; s <= len; s += 0.4) {
          const px = head.x + dir.x * s - o.position.x, pz = head.z + dir.z * s - o.position.z;
          const lx = px * c - pz * sn, lz = px * sn + pz * c;
          if (Math.abs(lx) < hx + 0.5 && Math.abs(lz) < hz + 0.5) { enter = s - 0.5; break; }
        }
      } else { // 구(반지름 r)에 들어가는 지점 앞에서 멈춘다
        const under = Math.sqrt(Math.max(0, r * r - d * d));
        enter = t - under - 0.6;
      }
      if (enter < maxT) maxT = Math.max(2.6, enter);
    } else if (t > 0.8 && t < len && o.visible) { o.visible = false; hiddenByCam.add(o); }
  }
  if (maxT < len) return head.addScaledVector(dir, maxT);
  return target;
}

// ---------- 지역 이동 ----------
const fadeEl = document.getElementById('fade');
let switching = false;
let snapCam = true; // 다음 프레임에 카메라를 주인공 뒤 제자리로 바로 옮긴다 (시작 직후, 대결 직후)
/** 오박사 의뢰 포켓몬 발밑의 하늘색 고리: 의뢰(find) 대상 종이 이 지역에 있으면 붙이고, 의뢰가 끝나거나 바뀌면 뗀다. 고리는 천천히 숨 쉬듯 커졌다 작아진다 */
function refreshQuestRings(z = zone) {
  if (!z?.creatures) return 0;
  const q = state.profQuest, id = q && q.kind === 'find' && !q.done ? q.targetId : null;
  let n = 0;
  for (const c of z.creatures) {
    const want = !!id && c.data.id === id && c.state !== 'caught';
    if (want && !c.questRing) {
      const sc = c.data.scale || 1, g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.6, 48), new THREE.MeshBasicMaterial({ color: 0x5ee8ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
      const inner = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
      for (const m of [ring, inner]) { m.rotation.x = -Math.PI / 2; m.userData.noHide = true; g.add(m); }
      g.position.y = 0.08 / sc; g.scale.setScalar(1 / sc); g.userData.noHide = true;
      ring.onBeforeRender = () => { const k = 1 + 0.12 * Math.sin(performance.now() / 260); g.scale.setScalar(k / sc); ring.material.opacity = 0.55 + 0.3 * (k - 0.88) / 0.24; };
      c.mesh.add(g); c.questRing = g;
      // 머리 위 표시 (보스의 👑 이름표처럼): 멀리서도 오박사님 의뢰 포켓몬인 걸 알 수 있게
      const label = makePillSprite(`🔬 오박사님 의뢰 · ${c.data.name}`, { bg: '#5ee8ff', fg: '#20232e', border: '#1f8fb8' }, 0.95);
      label.position.y = 1.2 + 0.9 / sc; label.scale.multiplyScalar(1.7 / sc); label.userData.noHide = true; c.mesh.add(label); c.questLabel = label; // 포켓몬 크기와 상관없이 늘 비슷한(크게 읽히는) 크기
    } else if (!want && c.questRing) { c.mesh.remove(c.questRing); c.questRing = null; if (c.questLabel) { c.mesh.remove(c.questLabel); c.questLabel.material.map?.dispose(); c.questLabel.material.dispose(); c.questLabel = null; } }
    if (want) n++;
  }
  // 넘버로켓단 의뢰: 숨은 대원 머리 위에도 같은 표시
  const g = z.grunt, wantG = !!g && !g.hidden && q && !q.done && q.kind === 'rocket' && q.zone === z.name;
  if (g && wantG && !g.questLabel) { const label = makePillSprite('🔬 오박사님 의뢰 · 넘버로켓단', { bg: '#5ee8ff', fg: '#20232e', border: '#1f8fb8' }, 0.95); label.position.y = 2.7; label.scale.multiplyScalar(1.7); label.userData.noHide = true; g.mesh.add(label); g.questLabel = label; }
  else if (g && !wantG && g.questLabel) { g.mesh.remove(g.questLabel); g.questLabel.material.map?.dispose(); g.questLabel.material.dispose(); g.questLabel = null; }
  return n;
}
function partyMeshes() { return [player.group, ...chain.followers.map((f) => f.mesh)]; }
function applyZoneEnv() {
  zone.world.setWhirlOpen?.(!!state.conquered[zone.name]); // 물의길 소용돌이: 거북왕을 이겼으면 열린 모습으로 (src/sea.js)
  player.lamp.intensity = zone.world.dark ? (state.glow ? 13 : 8) : 0;
  zone.world.refreshPads?.(state.tower.best); // 동굴탑 바닥의 워프 패드 (가 본 10층 단위까지)
  // 조건을 채웠는데 어떤 이유로든 아직 안 세워진 특별 포켓몬이 있으면 지금 세운다 (지역이 만들어진 뒤에 조건이 채워졌거나 옛 저장)
  for (const sp of creatureData.creatures.filter((c) => c.zone === zone.name && c.unlockedBy)) {
    if (megaUnlocked(sp) && !ownsSpecies(sp.id) && !zone.creatures.some((c) => c.data.id === sp.id && c.state !== 'caught')) spawnUnlocked(zone, sp);
  }
  const legend = legendHere(); // 조건을 채워 나타난 특별 포켓몬이 이 지역에 있으면 알려 준다 (전설 먼저)
  if (legend) queueSay(`✨ ${josa(legend.data.name, '이가')} 이 지역 어딘가에 있어! 발밑에 금빛 고리가 있는 포켓몬을 찾아봐.`, { sec: 7 });
  if (refreshQuestRings(zone) > 0) { const tg = speciesById[state.profQuest.targetId]; queueSay(`🔬 오박사님이 찾던 ${josa(tg?.name || '포켓몬', '이가')} 여기 있어! 머리 위에 🔬 표시, 발밑에 하늘색 고리가 있는 포켓몬을 찾아봐.`, { sec: 7 }); }
  zone.world.refreshChests?.(state.tower.chests); // 동굴탑의 연 보상 상자
  setupSky(renderer, zone); // 하늘 그라데이션 + 환경 조명 (지역마다 한 번)
  player.gravityScale = zone.world.gravity || 1;
  player.climbAt = zone.world.climbAt || null; // 야외 체육관의 올라갈 수 있는 나무
  if (petsOut()) spawnGymPets(); else if (gymPets.length) clearGymPets(); // 체육관(또는 봄이가 불러온 마을): 내 포켓몬들이 모두 나와 뛰어논다
  if (!flying) for (const f of chain.followers) f.mesh.visible = !followerHidden();
  refreshGruntFlag(zone); // 오박사 의뢰로 다시 나타난 대원은 흰 깃발을 내린다
  const q = state.profQuest;
  if (q && !q.done && q.zone === zone.name) queueSay(`🔬 오박사님이 말한 곳이야! ${questText(q)} (${q.n}/${q.need})`, { sec: 6 });
  player.swim = zone.world.swim || null;  // 심해에서는 점프 버튼으로 헤엄친다
  player.swimOk = zone.world.swimOk || null; // 마을 호수: 물가에서 막히지 않고 헤엄쳐 들어간다
  chain.swim = !!zone.world.swim;         // 따라오는 친구들도 함께 떠오른다
}
// ---------- 야외 체육관 (src/gym.js): 내가 잡은 포켓몬들이 모두 나와 뛰어논다 + 훈련 ----------
// 들어오면 파티의 모든 포켓몬이 운동장에 나와 제멋대로 돌아다니고(목표 자리로 걷기 → 잠깐 쉬기 → 가끔 폴짝), 따라다니던 친구들은 숨긴다.
// 포켓몬에게 가까이 가면 액션 버튼이 "💪 훈련하기": 경험치(다음 레벨의 30%, 적어도 5)를 받고 폴짝폴짝. 한 마리에 하루 3번 (state.gym).
let gymPets = []; // { m, mesh, label, target, wait, hop }
// 포켓몬 쉼터 (마을 안 지베르니 정원, src/giverny.js): 도감의 🌸 버튼이나 쉼터지기 봄이에게 고른 포켓몬(state.shelter, 종 id 목록)만
// 정원 안을 체육관처럼 돌아다닌다 (물 포켓몬은 수련 연못). 예전엔 마을 전체에 모든 포켓몬이 나왔는데 무거워서 이렇게 바꿨다.
const SHELTER_MAX = 15;
/** 쉼터에 있는 내 포켓몬 (파티에 없는 종은 뺀다) */
function shelterMembers() { const set = new Set(state.shelter || []); return set.size ? party.members.filter((m) => set.has(m.speciesId)) : []; }
function petsOut() { return !!(zone?.world?.gym || (zone?.world?.town && zone.world.garden && shelterMembers().length)); }
/** 따라다니는 대표를 숨길까: 체육관에서는 늘, 마을에서는 대표가 쉼터에 나와 있을 때 (두 마리로 보이지 않게) */
function followerHidden() { return !!(zone?.world?.gym || (zone?.world?.town && party.leader && (state.shelter || []).includes(party.leader.speciesId))); }
/** 쉼터에서 포켓몬이 놀 자리: 정원 안 땅(꽃밭·잔디)과 수련 연못 */
function townPark(w) {
  if (w.petLandOk) return;
  const G = w.garden;
  // 마을 어디든: 평평한 땅(언덕 마을·건물·호수·연못 밖). 쉼터 정원은 그 안의 한 곳일 뿐이다
  const landOk = (x, z, m = 1.0) => Math.abs(x) < 110 && Math.abs(z) < 110 && Math.abs(terrainHeight(x, z)) < 0.06 && !G.inPond(x, z, 1.25) && !w.inPond(x, z, 1.15) && !insideObstacle(x, z, m) && !isBlocked(x, z, 0);
  const inWater = (x, z) => (G.inPond(x, z, 0.78) && !G.onBridge(x, z)) || (w.inPond(x, z, 0.8) && !w.onDock(x, z)); // 쉼터 수련 연못 · 마을 호수
  w.petLandOk = landOk; w.petInWater = inWater;
  // 걷는 포켓몬마다 매 프레임 담·나무와 부딪히는지 계산하지 않게 0.5m 칸마다 한 번만 계산해 기억해 둔다
  const cache = new Map();
  w.petBlocked = (x, z) => { const k = Math.round(x * 2) * 4096 + Math.round(z * 2); let v = cache.get(k); if (v === undefined) { v = !landOk(x, z, 0.5); cache.set(k, v); } return v; };
  w.petInPond = (x, z, k = 1) => G.inPond(x, z, k) || w.inPond(x, z, k);
  w.waterY = G.waterY - 0.1;
  /** 정원 안의 빈자리 (봄이에게 고른 아이들) */
  w.gardenHome = (water) => {
    for (let i = 0; i < 160; i++) { const x = G.x + rand(-G.hw, G.hw), z = G.z + rand(-G.hd, G.hd); if (water ? inWater(x, z) && G.inPond(x, z) : G.inGarden(x, z, 1.2) && landOk(x, z, 1.2)) return { x, z }; }
    return water ? { x: G.x - 4, z: G.z + 5 } : { x: G.x, z: G.z - G.hd + 2 };
  };
  w.spotNear = (home, r, water) => {
    for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, d = Math.random() * r * 0.6, x = home.x + Math.cos(a) * d, z = home.z + Math.sin(a) * d; if (water ? inWater(x, z) : landOk(x, z)) return { x, z }; }
    return { ...home };
  };
}
/** 마을에서 🌸 로 불러낸 자리: 물 포켓몬은 가까운(20m) 물이 있으면 그 물로, 아니면 땅에서 걷는다. 땅은 주인공 둘레 2~4m 빈자리 */
function summonSpot(m) {
  const w = zone.world, pp = player.position; townPark(w);
  if (isWaterSp(party.species(m))) for (let r = 2; r <= 20; r += 2) for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, x = pp.x + Math.cos(a) * r, z = pp.z + Math.sin(a) * r; if (w.petInWater(x, z)) return { x, z, w: true }; }
  for (let r = 2; r <= 8; r += 1) for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + r, x = pp.x + Math.cos(a) * r, z = pp.z + Math.sin(a) * r; if (w.petLandOk(x, z, 0.8)) return { x, z, w: false }; }
  return { x: pp.x + 1.5, z: pp.z + 1.5, w: false };
}
/** 쉼터 포켓몬 한 마리의 집 자리: 🌸 로 불러낸 곳(state.shelterAt) 또는 정원 */
function townHomeOf(m) {
  const at = state.shelterAt?.[m.speciesId];
  if (at) return { home: { x: at.x, z: at.z }, water: !!at.w };
  const water = isWaterSp(party.species(m));
  return { home: zone.world.gardenHome(water), water };
}
/** 쉼터 목록을 바꾼 뒤: 마을에 있으면 바로 다시 내보내고, 대표 보이기도 맞춘다 */
function refreshShelter() {
  if (zone?.world?.town) { if (petsOut()) spawnGymPets(); else clearGymPets(); }
  if (!flying && !zone?.world?.gym) for (const f of chain.followers) f.mesh.visible = !followerHidden();
  autosave();
}
function toggleShelter(m) {
  const L = state.shelter || (state.shelter = []), i = L.indexOf(m.speciesId), A = state.shelterAt || (state.shelterAt = {});
  const town = !!(zone?.world?.town && zone.world.garden);
  if (i >= 0) { // 들여보내기: 그 아이만 사라진다
    L.splice(i, 1); delete A[m.speciesId];
    const k = gymPets.findIndex((q) => q.m === m);
    if (k >= 0) { const q = gymPets[k]; q.mesh.parent?.remove(q.mesh); dropPetLabel(q); for (const mt of q.lodMats || []) mt.dispose(); gymPets.splice(k, 1); }
    gymSpawnQ = gymSpawnQ.filter((e) => e.m !== m);
  } else {
    if (L.length >= SHELTER_MAX) { say(`한 번에 ${SHELTER_MAX}마리까지 나와 있을 수 있어! 한 마리를 🌸 로 들여보내고 불러 줘.`, { sec: 4 }); return false; }
    L.push(m.speciesId);
    if (town) { A[m.speciesId] = summonSpot(m); const h = townHomeOf(m); gymSpawnQ.push({ m, ...h }); particles.stars(zone.scene, new THREE.Vector3(h.home.x, terrainHeight(h.home.x, h.home.z) + 1, h.home.z), 14, 0xff9ec7, 0.5); } // 마을: 내가 선 곳 바로 옆에 나온다
  }
  if (!flying && !zone?.world?.gym) for (const f of chain.followers) f.mesh.visible = !followerHidden();
  autosave(); return true;
}
// 쉼터지기 봄이: 여러 마리를 한꺼번에 고르는 화면 (대결 팀 고르기 화면과 같은 모양)
let shelterPick = null;
function openShelterPicker() {
  if (!party.members.length) return;
  shelterPick = new Set(state.shelter || []);
  duelModalId = null; teamPick = null;
  renderShelterPicker();
  duelModal.classList.remove('stage'); duelModal.classList.remove('hidden'); input.endFrame?.();
}
function renderShelterPicker() {
  if (!shelterPick) return;
  const list = [...party.members].sort((a, b) => (shelterPick.has(b.speciesId) - shelterPick.has(a.speciesId)) || (b.level || 1) - (a.level || 1));
  const cards = list.map((m) => { const sp = party.species(m), on = shelterPick.has(sp.id), t = dex.cache.get(sp.id);
    return `<button class="tp-card${on ? ' on' : ''}" data-sp="${sp.id}">${on ? '<span class="tp-num">🌸</span>' : ''}<img ${t ? `src="${t.color}"` : 'class="pending"'} alt=""><b>${escHtml(party.name(m))}</b><small>Lv.${m.level || 1} · ${sp.type || '노말'}</small></button>`; }).join('');
  duelModalBody.innerHTML = `<div class="team-pick"><div class="menu-title">🌸 포켓몬 쉼터 — 놀 친구 고르기</div>
    <div class="menu-sub">누르면 쉼터에 들어가고, 다시 누르면 빠져. ${SHELTER_MAX}마리까지! 물 포켓몬은 수련 연못에서 헤엄쳐.</div>
    <div class="tp-grid">${cards}</div>
    <div class="duel-actions"><button class="tp-clear">모두 빼기</button><button class="tp-go">🌸 이 친구들로! (${shelterPick.size}/${SHELTER_MAX})</button></div></div>`;
  duelModalBody.querySelectorAll('.tp-card').forEach((b) => { b.onclick = () => {
    const id = b.dataset.sp;
    if (shelterPick.has(id)) shelterPick.delete(id); else if (shelterPick.size < SHELTER_MAX) shelterPick.add(id); else { say(`${SHELTER_MAX}마리까지 고를 수 있어! 하나를 빼고 골라.`, { sec: 3 }); return; }
    sound.click(); renderShelterPicker();
  }; });
  duelModalBody.querySelectorAll('.tp-card img.pending').forEach((img) => { const sp = speciesById[img.closest('.tp-card').dataset.sp]; if (sp) dex.queueThumb(sp, img, true); }); // 그림은 한 프레임에 조금씩
  duelModalBody.querySelector('.tp-clear').onclick = () => { shelterPick.clear(); sound.click(); renderShelterPicker(); };
  duelModalBody.querySelector('.tp-go').onclick = () => {
    const A = state.shelterAt || (state.shelterAt = {}); for (const id of Object.keys(A)) if (!shelterPick.has(id)) delete A[id]; // 빠진 아이는 불러낸 자리도 잊는다 (새로 고른 아이는 정원으로)
    state.shelter = [...shelterPick]; shelterPick = null; closeDuelModal(); sound.fanfare(); refreshShelter();
    const n = state.shelter.length;
    say(n ? `봄이: 🌸 ${n}마리가 쉼터에 들어갔어! 정원 안을 둘러봐. 가까이 가면 💪 훈련도 할 수 있어.` : '봄이: 쉼터가 텅 비었어. 또 보고 싶으면 나한테 말해 줘!', { sec: 6 });
  };
}
// 이브이 진화: 어떤 진화의 돌을 쓸지 고르는 화면 (가진 돌만 누를 수 있다)
function openStonePicker(m) {
  const e = party.species(m).evolution;
  const cards = STONES.map((t) => { const id = e.stones?.[t.id], tsp = id && speciesById[id], n = state.stones?.[t.id] || 0, th = tsp && dex.cache.get(tsp.id);
    return tsp ? `<button class="tp-card${n ? '' : ' out'}" data-stone="${t.id}" ${n ? '' : 'disabled'}><span class="tp-num">${t.emoji}</span><img ${th ? `src="${th.color}"` : 'class="pending"'} data-sp="${tsp.id}" alt=""><b>${tsp.name}</b><small>${t.name} ×${n}</small></button>` : ''; }).join('');
  duelModalId = null; teamPick = null;
  duelModalBody.innerHTML = `<div class="team-pick"><div class="menu-title">✨ ${escHtml(party.name(m))} 진화 — 어떤 돌을 쓸까?</div>
    <div class="menu-sub">돌마다 진화하는 모습이 달라. 쓴 돌은 없어져! 진화의 돌은 보물상자에서 나와. 🧭 탐지기를 따라가 봐!</div><div class="tp-grid">${cards}</div></div>`;
  duelModalBody.querySelectorAll('.tp-card img.pending').forEach((img) => { const sp = speciesById[img.dataset.sp]; if (sp) dex.queueThumb(sp, img, true); });
  duelModalBody.querySelectorAll('.tp-card[data-stone]').forEach((b) => { b.onclick = () => { closeDuelModal(); evolveMember(m, b.dataset.stone); }; });
  duelModal.classList.remove('stage'); duelModal.classList.remove('hidden'); input.endFrame?.();
}
/** 수수께끼 상자 문제를 맞히면 진화의 돌 하나 (랜덤). 받은 돌을 돌려준다 */
function chestStone() { // 상자 문제를 맞히면 늘 하나 (예전 40%)
  const t = randomStone(); state.stones[t.id] = (state.stones[t.id] || 0) + 1;
  return t;
}
const GYM_TRAIN_MAX = 3;
const isWaterSp = (sp) => (sp.type || '노말') === '물' || !!sp.swim; // 물 포켓몬은 연못에서 논다
function gymSpot(p) { // 집 근처의 새 목표 (땅은 연못 밖, 물은 연못 안)
  for (let i = 0; i < 6; i++) { const s = zone.world.spotNear(p.home, p.water ? 10 : 9, p.water); if (p.water || !insideObstacle(s.x, s.z, 1.2)) return s; }
  return { ...p.home };
}
function petLabel(m) { return makePillSprite(`${party.name(m)} Lv.${m.level}`, { bg: '#ffffff', fg: '#20232e', border: '#57b947' }, 0.5); }
function spawnGymPets() {
  clearGymPets();
  for (const f of chain.followers) f.mesh.visible = !followerHidden();
  let mem = party.members;
  const pp = player.position;
  if (!zone.world.gym) { // 마을: 쉼터에 고른 포켓몬만, 저마다 불러낸 자리(또는 정원)에서
    townPark(zone.world);
    gymSpawnQ = shelterMembers().slice(0, SHELTER_MAX).map((m) => ({ m, ...townHomeOf(m) })).sort((a, b) => Math.hypot(a.home.x - pp.x, a.home.z - pp.z) - Math.hypot(b.home.x - pp.x, b.home.z - pp.z));
    return;
  }
  const landM = mem.filter((m) => !isWaterSp(party.species(m))), waterM = mem.filter((m) => isWaterSp(party.species(m)));
  const H = zone.world.homes(landM.length, waterM.length);
  // 들어갈 때 멈추던 문제(아이패드): 120마리의 모델·재질·작은 그림을 한 프레임에 다 만들었다.
  // 이제 줄을 세워 두고 gymTick 에서 한 프레임에 몇 마리씩(가까운 자리부터) 내보낸다
  gymSpawnQ = [...landM.map((m, i) => ({ m, home: H.land[i], water: false })), ...waterM.map((m, i) => ({ m, home: H.water[i], water: true }))]
    .sort((a, b) => Math.hypot(a.home.x - pp.x, a.home.z - pp.z) - Math.hypot(b.home.x - pp.x, b.home.z - pp.z));
}
let gymSpawnQ = [];
function placeGymPet({ m, home, water }) {
  const sp = party.species(m), mesh = buildDraftMesh(sp); mesh.scale.setScalar(partyScale(sp));
  mesh.position.set(home.x, water ? zone.world.waterY : 0, home.z); mesh.rotation.y = rand(0, Math.PI * 2);
  mesh.visible = false; zone.scene.add(mesh); // 작은 그림이 붙기 전에는 숨겨 둔다 (원래 1024² 텍스처가 올라가지 않게) — gymTick
  const p = { m, mesh, label: null, home, water, wait: rand(0, 3), hop: 0, t: rand(0, 6), shadow: null, animAcc: 0 }; p.target = gymSpot(p); gymPets.push(p);
}
function dropPetLabel(p) { if (!p.label) return; p.label.parent?.remove(p.label); p.label.material.map?.dispose(); p.label.material.dispose(); p.label = null; }
// 아이폰이 체육관에서 좀 있다가 꺼지던 문제: 포켓몬이 모두 나와 둘러볼수록 종마다 다른 1024² 텍스처(밉맵까지 5.6MB)가 GPU 에 쌓였다.
// 멀리 있는 포켓몬은 256² 작은 텍스처(1/16)로 그리고, 가까이(GYM_HI_DIST) 오면 그 포켓몬만 원래 텍스처로 바꾼다. 재질은 포켓몬마다 복제해서 바깥 모델에는 영향이 없다
// 걸을 때 뚝뚝 끊기던 문제: 가까워진 포켓몬의 1024² 원래 텍스처를 그 순간 GPU 에 올렸고, 여러 마리가 한꺼번에 가까워지면 한 프레임에 몰렸다.
// 그래서 체육관의 "가까운" 그림은 512² 사본(올리는 양 1/4)으로 하고, 바꾸기는 0.15초에 한 마리씩(가까운 순), 미리 올려 둔다(initTexture).
// 멀어지면 512² 사본은 아무도 안 쓸 때 GPU 에서 내린다 (오래 돌아다녀도 메모리가 쌓이지 않게). 작은 256² 그림은 체육관에 있는 동안 둔다.
const GYM_LO = 256, GYM_MID = 512, GYM_HI_DIST = 9, GYM_LO_DIST = 12, GYM_SWAP_GAP = 0.15;
const gymLoTex = new Map(), gymMidTex = new Map(); // 원래 텍스처 → 작은(256²) · 가까운(512²) 사본
const gymMidUse = new Map(); // 512² 사본 → 쓰는 포켓몬 수
let gymSwapT = 0;
function sizedTexture(t, size, cache) {
  let c2 = cache.get(t);
  if (c2) return c2;
  const img = t.image;
  if (!img || !(img.width > size)) return t; // 아직 없거나 이미 작다
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').drawImage(img, 0, 0, size, size);
  c2 = t.clone(); c2.source = new THREE.Source(c); c2.needsUpdate = true;
  cache.set(t, c2);
  return c2;
}
const loTexture = (t) => sizedTexture(t, GYM_LO, gymLoTex);
function midTexture(t) { const m = sizedTexture(t, GYM_MID, gymMidTex); if (m !== t) gymMidUse.set(m, (gymMidUse.get(m) || 0) + 1); return m; }
function releaseMid(m) { if (!gymMidUse.has(m)) return; const n = gymMidUse.get(m) - 1; if (n > 0) { gymMidUse.set(m, n); return; } gymMidUse.delete(m); for (const [k, v] of gymMidTex) if (v === m) gymMidTex.delete(k); m.dispose(); }
function setGymLod(p, hi) {
  const model = p.mesh.userData.model;
  if (!model) return;
  if (p.lodModel !== model) { // 모델이 (처음·새로) 붙었다: 재질을 복제하고 원래 텍스처를 기억
    p.lodModel = model; p.lodMats = []; p.shadow = null; // 새 모델은 그림자 설정을 다시 맞춘다
    model.traverse((o) => {
      if (!o.isMesh) return;
      const mats = [].concat(o.material).map((m) => { const c = m.clone(); c.userData.hiMap = m.map || null; p.lodMats.push(c); return c; });
      o.material = Array.isArray(o.material) ? mats : mats[0];
    });
    p.lodHi = null;
  }
  if (p.lodHi === hi) return;
  p.lodHi = hi;
  for (const m of p.lodMats) {
    const h = m.userData.hiMap; if (!h) continue;
    const old = m.map;
    m.map = hi ? midTexture(h) : loTexture(h);
    if (hi && m.map !== h) { try { renderer.initTexture(m.map); } catch (_) {} } // 지금 올려 둔다 (그리는 순간에 몰리지 않게)
    if (old && old !== m.map) releaseMid(old);
    m.needsUpdate = true;
  }
}
function clearGymPets() {
  gymSpawnQ = [];
  // 체육관을 나가면 작은 텍스처는 버리고, 원래 텍스처도 GPU 에서 내려 메모리를 돌려준다 (다시 그릴 일이 생기면 three 가 알아서 다시 올린다)
  const tex = new Set();
  for (const p of gymPets) { p.mesh.parent?.remove(p.mesh); dropPetLabel(p); for (const m of p.lodMats || []) { if (m.userData.hiMap) tex.add(m.userData.hiMap); m.dispose(); } }
  for (const t of tex) t.dispose();
  for (const lo of gymLoTex.values()) lo.dispose();
  gymLoTex.clear();
  for (const m of gymMidTex.values()) m.dispose();
  gymMidTex.clear(); gymMidUse.clear();
  gymPets = [];
}
const gymFrustum = new THREE.Frustum(), gymMat = new THREE.Matrix4(), gymSphere = new THREE.Sphere();
function gymTick(dt) {
  if (!petsOut()) { if (petEvoM) petEvoFor(null); return; }
  if (gymSpawnQ.length) for (let k = zone.world.gym ? (isIOS() ? 5 : 10) : (isIOS() ? 2 : 4); k > 0 && gymSpawnQ.length; k--) placeGymPet(gymSpawnQ.shift()); // 마을은 더 천천히 (원래 무거운 곳) // 한 프레임에 몇 마리씩
  if (!gymPets.length) return;
  const pp = player.position;
  let nearest = null, nd = Infinity;
  const onDock = (zone.world.petInPond || zone.world.inPond)(pp.x, pp.z); // 쉼터: 아치 다리 위에 서면 수련 연못의 물 포켓몬이 다가온다 // 잔교 위에 서 있거나 같이 헤엄치고 있으면 가장 가까운 물 포켓몬이 헤엄쳐 온다
  let closestWater = null, cwd = Infinity;
  // 아이폰이 체육관에서 꺼지던 문제: 포켓몬 모델(뼈로 움직이는 모델은 화면 밖이어도 늘 그려진다)이 전부 그려지고 그림자도 전부 그려졌다.
  // 화면에 안 보이는 포켓몬은 숨기고, 그림자는 가까운(30m) 포켓몬만, 이름표는 가까이(25m) 갈 때만 만든다 (멀어지면 버려 메모리를 돌려준다)
  gymFrustum.setFromProjectionMatrix(gymMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let upP = null, upD = Infinity; gymSwapT -= dt;
  // 마을은 건물·나무가 많아 원래 무겁다: 포켓몬 그림자는 안 그리고, 움직임은 더 가까이에서만 (12m 밖은 초당 10번, 24m 밖은 쉬기)
  const inTown = !zone.world.gym, SHADOW_D = inTown ? 0 : 22, FAR_D = inTown ? 24 : 30, MID_D = inTown ? 12 : 16, MID_GAP = inTown ? 0.1 : 0.05;
  let loBudget = 2, labP = null, labD = Infinity; // 한 프레임에: 작은 그림 만들기 2마리, 이름표 1개 (걸을 때 한꺼번에 몰리지 않게)
  for (const p of gymPets) {
    const mp = p.mesh.position; p.t += dt;
    const dist = Math.hypot(pp.x - mp.x, pp.z - mp.z), sc = p.mesh.scale.x || 1;
    gymSphere.center.set(mp.x, mp.y + sc * 0.6, mp.z); gymSphere.radius = sc * 1.3 + 0.5;
    const inView = gymFrustum.intersectsSphere(gymSphere), model = p.mesh.userData.model;
    if (model && p.lodModel !== model) { // 모델이 (새로) 붙었다: 작은 그림을 붙일 때까지 숨긴다 — 보이는 포켓몬부터 한 프레임에 2마리씩
      if (inView && loBudget > 0) { loBudget--; setGymLod(p, false); }
    }
    p.mesh.visible = inView && (!model || p.lodModel === model);
    { const want = p.lodHi ? dist < (inTown ? 8 : GYM_LO_DIST) : dist < (inTown ? 6 : GYM_HI_DIST); // 마을은 더 가까이 와야 선명하게 (바꾸는 횟수를 줄인다) // 가까우면 512² 그림, 멀면 256² (경계에서 깜빡이지 않게 9m/12m)
      if (p.lodModel !== model) { /* 아직 작은 그림 전 */ }
      else if (!want && p.lodHi) setGymLod(p, false); // 작게 바꾸기는 바로 (이미 올라가 있는 그림)
      else if (want && !p.lodHi && p.mesh.visible && dist < upD) { upD = dist; upP = p; } } // 크게 바꾸기는 가장 가까운 하나만, 아래에서
    const shadow = dist < SHADOW_D;
    if (shadow !== p.shadow) { p.shadow = shadow; p.mesh.traverse((o) => { if (o.isMesh) o.castShadow = shadow; }); }
    if (dist < 20 && !p.label && p.mesh.visible && dist < labD) { labD = dist; labP = p; } // 이름표는 한 프레임에 가장 가까운 하나만 (아래에서)
    else if (dist > 28 && p.label) dropPetLabel(p);
    const far = dist > FAR_D || !p.mesh.visible; // 멀리 있거나 화면 밖이면 애니메이션을 쉬게 한다 (130마리여도 버티게)
    if (far) { if (p.wait > 0) p.wait -= dt; else p.wait = rand(2, 6); continue; }
    if (dist > MID_D) { p.animAcc += dt; if (p.animAcc < MID_GAP) continue; } // 조금 먼 포켓몬은 초당 20번만 움직인다
    const pdt = dist > MID_D ? p.animAcc : dt; p.animAcc = 0;
    const base = p.water ? zone.world.waterY + Math.sin(p.t * 2) * 0.06 : 0; // 물 포켓몬은 물에 살짝 잠겨 둥실
    if (p.hop > 0) { p.hop -= pdt; mp.y = base + Math.abs(Math.sin(p.hop * 12)) * 0.6; tickModel(p.mesh, pdt, 'jump'); }
    else if (p.wait > 0) { p.wait -= pdt; mp.y = base; tickModel(p.mesh, pdt, p.water ? 'swimidle' : 'idle'); if (p.wait <= 0) p.target = gymSpot(p); }
    else {
      const dx = p.target.x - mp.x, dz = p.target.z - mp.z, d = Math.hypot(dx, dz);
      if (d < 0.5) { p.wait = rand(1, 4); if (Math.random() < 0.35) p.hop = 0.8; }
      else { const st = (p.water ? 2.4 : 3.2) * pdt; mp.x += (dx / d) * st; mp.z += (dz / d) * st; p.mesh.rotation.y = Math.atan2(dx, dz); if (!p.water && (zone.world.petBlocked ? zone.world.petBlocked(mp.x, mp.z) : insideObstacle(mp.x, mp.z, 0.6) || zone.world.inPond(mp.x, mp.z, 1.05))) { mp.x -= (dx / d) * st; mp.z -= (dz / d) * st; p.target = gymSpot(p); p.wait = 0.5; } /* 땅 포켓몬은 연못으로 안 들어간다 */ tickModel(p.mesh, pdt, p.water ? 'swim' : 'walk'); }
      mp.y = base;
    }
    p.label?.position.set(mp.x, 1.1 * p.mesh.scale.x + 1.0, mp.z);
    const d = Math.hypot(pp.x - mp.x, pp.z - mp.z);
    if (d < (p.water ? 3.4 : 2.4) && d < nd && pp.y < 1 && pp.y > -2) { nd = d; nearest = p; } // 물 포켓몬은 잔교에서 조금 멀어도 된다
    if (p.water && d < cwd) { cwd = d; closestWater = p; }
  }
  if (upP && gymSwapT <= 0) { setGymLod(upP, true); gymSwapT = inTown ? 0.35 : GYM_SWAP_GAP; } // 0.15초에 한 마리씩 선명하게 (한 프레임에 몰리지 않게)
  if (labP) { const sc = labP.mesh.scale.x || 1, mp = labP.mesh.position; labP.label = petLabel(labP.m); labP.label.position.set(mp.x, 1.1 * sc + 1.0, mp.z); zone.scene.add(labP.label); } // 이름표도 한 프레임에 하나
  if (onDock && closestWater && cwd > 2.6 && closestWater.hop <= 0) { const mp = closestWater.mesh.position, dx = pp.x - mp.x, dz = pp.z - mp.z, d = Math.hypot(dx, dz) || 1; closestWater.target = { x: pp.x - (dx / d) * 2.2, z: pp.z - (dz / d) * 2.2 }; closestWater.wait = 0; }
  if (nearest && !battle.active) offer(`💪 ${party.name(nearest.m)} 훈련하기`, () => trainPet(nearest), '💪\n훈련');
  petEvoFor(inTown && !battle.active && !evo ? nearest : null); // 쉼터: 훈련 옆에 진화 버튼 (조건이 안 되면 회색)
  // 나무 위 집에서 줄기 가까이 서면 "⬇ 내려가기": 줄기를 타고 미끄러져 내려온다 (올라갈 수 있으면 내려올 수도 있어야지)
  if (pp.y > 3 && !player.descend) { const t = zone.world.treeNear?.(pp.x, pp.z); if (t) offer('⬇ 나무 내려가기', () => { player.descend = { x: t.x, z: t.z }; sound.click(); }, '⬇\n내려가기'); }
}
function trainPet(p) {
  const m = p.m, key = dayKey();
  if (state.gym.day !== key) state.gym = { day: key, trained: {} };
  const n = state.gym.trained[m.speciesId] || 0;
  if (m.level >= MAX_LEVEL) { say(`${josa(party.name(m), '은는')} 벌써 최고 레벨이야! 👑 다른 포켓몬을 훈련시켜 주자.`, { sec: 4 }); return; }
  if (n >= GYM_TRAIN_MAX) { say(`${josa(party.name(m), '은는')} 오늘 훈련을 ${GYM_TRAIN_MAX}번 다 했어! 내일 또 하자. 다른 포켓몬도 훈련시켜 줘.`, { sec: 4 }); return; }
  state.gym.trained[m.speciesId] = n + 1;
  p.hop = 1.2; p.wait = 2;
  sound.hit(); particles.stars(zone.scene, p.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)), 16, 0xffd93d, 0.5);
  const r = party.gainExp(m, Math.max(5, Math.round(expNeed(m.level) * 0.3)));
  let note = `💪 ${party.name(m)} 훈련! 경험치 +${r.amount} (오늘 ${n + 1}/${GYM_TRAIN_MAX})`;
  if (r.to > r.from) {
    sound.fanfare(); bump('levelup', null, r.to - r.from);
    m.mesh.position.copy(p.mesh.position); showLevelUp(m, r); checkMaster(m);
    dropPetLabel(p); p.label = petLabel(m); zone.scene.add(p.label);
    note += ` ⬆ Lv.${r.to}! (❤ ${m.maxHp} · ⚔ ${m.atk})`;
  }
  say(note, { sec: 4 }); refreshHud();
}
// ---------- 오박사의 의뢰: "강력한 포켓몬의 기운"이 느껴지는 지역에서 아직 도감에 없는 포켓몬 잡아 오기 ----------
// 연구소의 오박사에게 말을 걸면 대표 레벨로 갈 만한 지역 가운데 하나를 골라, 거기 사는 못 잡은 포켓몬 한 마리를 잡아 오라고 한다.
// 끝내면 블록 보상 + 다음 의뢰. 미션 탭 맨 위에 보인다. (상성 이야기는 학교 상성 수업에서 한다)
const QUEST_ZONES = ['forest', 'hive', 'cave', 'thunder', 'volcano', 'sea', 'deepsea', 'space'];
function profAnalysis() {
  const L = party.leader; if (!L) return null;
  const sp = party.species(L), t = sp.type || '노말';
  return { sp, t, level: L.level || 1 };
}
/** 의뢰 대상: 아직 도감에 없는 야생 포켓몬 (대표 레벨로 갈 만한 지역, 가까운 지역부터). 없으면 null */
function pickFindTarget(level) {
  const ok = (z) => (ZONE_LEVEL[z]?.[0] ?? 99) <= level + 3 && (z !== 'deepsea' || state.conquered.sea); // 너무 센 곳·아직 못 가는 곳(심해)은 빼고
  const cand = creatureData.creatures.filter((c) => QUEST_ZONES.includes(c.zone) && c.catchable && !c.mega && !c.unlockedBy && !c.boss && !(state.dex[c.id] > 0));
  const near = cand.filter((c) => ok(c.zone));
  const pool = near.length ? near : cand;
  if (!pool.length) return null;
  const lowest = Math.min(...pool.map((c) => ZONE_LEVEL[c.zone]?.[0] ?? 99)); // 가장 쉬운 지역의 포켓몬 가운데서 고른다
  const pick = pool.filter((c) => (ZONE_LEVEL[c.zone]?.[0] ?? 99) <= lowest + 6);
  return pick[Math.floor(Math.random() * pick.length)];
}
/** "붉은 숫자 반응" 의뢰 지역: 대원이 있고 대표 레벨로 갈 만한 곳 */
// 넘버로켓단 소탕 작전: 대원이 있는 8곳을 쉬운 곳부터 되찾는다. 미션 탭 카드·지도 🚨/🏳·스티커가 같은 정보를 쓴다
const ROCKET_ZONES = QUEST_ZONES.filter((z) => GRUNTS[z]).sort((a, b) => (ZONE_LEVEL[a]?.[0] ?? 99) - (ZONE_LEVEL[b]?.[0] ?? 99));
const rocketsWon = () => ROCKET_ZONES.filter((z) => state.rockets[z]).length;
const rocketReady = (z, level) => (ZONE_LEVEL[z]?.[0] ?? 99) <= level + 3 && (z !== 'deepsea' || !!state.conquered.sea);
const rocketReward = () => Math.min(120, 50 + 10 * rocketsWon()); // 뒤로 갈수록 의뢰 보상이 커진다 (50 → 120)
/** 지역마다: won(되찾음) · quest(오박사 의뢰 중) · open(갈 만함) · later(아직 이름, 추천 레벨) */
function rocketStatus(z, level = party.leader?.level || 1) {
  if (state.rockets[z]) return 'won';
  if (raidOn(z)) return 'quest';
  return rocketReady(z, level) ? 'open' : 'later';
}
/** "붉은 숫자 반응" 의뢰 지역: 아직 못 이긴 곳 가운데 대표 레벨로 갈 만한 가장 쉬운 곳 (방금 의뢰한 곳은 다른 데가 있으면 건너뛴다) */
function pickRaidZone(level) {
  const ok = ROCKET_ZONES.filter((z) => !state.rockets[z] && state.conquered[z] && rocketReady(z, level));
  return ok.find((z) => z !== state.lastRaidZone) || ok[0] || null;
}
// ---------- 지역 챕터 (보스 → 로켓단 → 메가) ----------
// 지역마다 세 단계: ① 👑 가짜 숫자가 씌워진 보스를 잡아 정복 → ② 🚨 보스를 조종하던 넘버로켓단 대원이 나타난다 (챕터 최종전, 3연전)
// → ③ 💠 대원을 이겨 숫자를 되찾으면 메가 성역이 열리고 메가 포켓몬. 오박사 의뢰·미션 탭 "모험 일지"·도감 지도가 모두 이 단계를 쓴다.
// 이 방식 전에 정복한 지역은 성역이 이미 열려 있었으니 그대로 둔다 (state.shrineOpen, applySave 에서 한 번).
const CHAPTER_ZONES = ROCKET_ZONES; // 대원이 있는 8곳, 지역 레벨 순
const megaOf = (zn) => creatureData.creatures.find((c) => c.zone === zn && c.shrine) || null;
const gruntVisible = (zn) => !!state.conquered[zn] || !!state.rockets[zn]; // 대원은 보스를 잡은 뒤에야 모습을 드러낸다 (먼저 이긴 옛 저장은 깃발을 들고 서 있다)
/** 메가 성역이 열렸나: 정복 + (대원을 이겼거나 · 대원이 없는 지역이거나 · 옛 저장에서 이미 열려 있었거나) */
function shrineReady(zn) { return !!state.conquered[zn] && (!SHOW_ROCKETS || !GRUNTS[zn] || !!state.rockets[zn] || !!state.shrineOpen?.[zn]); }
/** 그 지역 챕터의 다음 단계: boss | rocket | mega | done */
function chapterStep(zn) {
  if (!state.conquered[zn]) return 'boss';
  if (SHOW_ROCKETS && GRUNTS[zn] && !state.rockets[zn]) return 'rocket';
  const m = megaOf(zn);
  if (m && !(state.dex[m.id] > 0)) return 'mega';
  return 'done';
}
const chaptersDone = () => CHAPTER_ZONES.filter((z) => chapterStep(z) === 'done').length;
/** 오박사 의뢰로 이끌 챕터: 대표 레벨로 갈 만한 곳 가운데 가장 쉬운, 아직 안 끝난 지역 */
function pickChapterZone(level) { return CHAPTER_ZONES.find((z) => chapterStep(z) !== 'done' && rocketReady(z, level)) || null; }
/** 메가 포켓몬을 잡아 그 지역 챕터가 끝났으면 축하 */
function chapterCaught(id) {
  const z = CHAPTER_ZONES.find((zn) => megaOf(zn)?.id === id);
  if (!z || chapterStep(z) !== 'done') return;
  setTimeout(() => { confetti.burst(240); sound.fanfare(); queueSay(`📖 ${ZONE_INFO[z].name}의 이야기 완료! 보스·로켓단·메가 포켓몬을 모두 해냈어 (${chaptersDone()}/${CHAPTER_ZONES.length} 지역). 도감 🎯 미션 탭의 모험 일지를 봐!`, { sec: 9 }); checkNewStickers(); }, 5000);
}
/** 도감 지도·모험 일지용: 지역 → { step, quest(오박사 의뢰 중), ready(레벨로 갈 만함) } */
function chapterInfo() {
  const lv = party.leader?.level || 1, q = state.profQuest;
  return Object.fromEntries(CHAPTER_ZONES.map((z) => [z, { step: chapterStep(z), quest: !!q && !q.done && q.zone === z && (q.kind === 'boss' || q.kind === 'rocket' || q.mega), ready: rocketReady(z, lv) }]));
}
function questText(q) {
  if (q.kind === 'boss') return `${ZONE_INFO[q.zone]?.name || q.zone}의 보스 ${bossFor(q.zone)?.name || ''} 잡기`;
  if (q.kind === 'rocket') return `${ZONE_INFO[q.zone]?.name || q.zone}에 숨은 넘버로켓단 물리치기`;
  if (q.mega) return `${shrineName(q.zone)}의 ${speciesById[q.targetId]?.name || '메가 포켓몬'} 친구로`;
  if (q.kind === 'find') return `${ZONE_INFO[q.zone]?.name || q.zone}에서 강력한 기운의 ${speciesById[q.targetId]?.name || '포켓몬'} 잡아 오기`;
  return `${ZONE_INFO[q.zone]?.name || q.zone}에서 포켓몬 ${q.need}마리 잡기`;
}
function newProfQuest(a) {
  // 지역 챕터가 먼저: 가장 쉬운 안 끝난 지역의 다음 단계 (보스 → 로켓단 → 메가)
  const cz = SHOW_ROCKETS ? pickChapterZone(a.level) : null;
  if (cz) {
    const step = chapterStep(cz), m = megaOf(cz);
    const q = step === 'boss' ? { kind: 'boss', zone: cz, need: 1, n: 0, reward: 40, done: false }
      : step === 'rocket' ? { kind: 'rocket', zone: cz, need: 1, n: 0, reward: rocketReward(), done: false }
      : { kind: 'find', zone: cz, targetId: m.id, mega: true, need: 1, n: 0, reward: 60, done: false };
    state.profQuest = q; if (q.kind === 'rocket') { state.lastRaidZone = cz; if (zones[cz]) refreshGruntFlag(zones[cz]); }
    return q;
  }
  const tg = pickFindTarget(a.level);
  const rz = SHOW_ROCKETS && ((state.profQuests || 0) % 2 === 1 || !tg) ? pickRaidZone(a.level) : null; // 의뢰는 "강력한 기운" ↔ "붉은 숫자 반응"(로켓단)을 번갈아
  if (rz) { const q = { kind: 'rocket', zone: rz, need: 1, n: 0, reward: rocketReward(), done: false }; state.profQuest = q; state.lastRaidZone = rz; if (zones[rz]) refreshGruntFlag(zones[rz]); return q; }
  const q = tg ? { kind: 'find', zone: tg.zone, targetId: tg.id, need: 1, n: 0, reward: 40, done: false }
    : { kind: 'catch', zone: QUEST_ZONES[Math.floor(Math.random() * 3)], need: 2, n: 0, reward: 30, done: false }; // 도감을 다 채웠으면 아무 포켓몬이나
  state.profQuest = q; return q;
}
/** 오박사(연구소)에게 말을 걸었을 때의 특별한 말. 의뢰가 없으면 새로 주고, 끝났으면 다음 이야기. 없으면 null → 보통 대사.
 *  예전 의뢰("효과가 굉장했다!" 3번)는 어렵다고 해서, 강력한 기운이 느껴지는 지역의 아직 못 잡은 포켓몬 잡아 오기로 바꿨다 (상성은 학교 상성 수업에서) */
function profTalk() {
  if (state.profQuest?.kind === 'super') state.profQuest = null; // 예전 의뢰는 새 의뢰로 바꿔 준다
  const q = state.profQuest, a = profAnalysis();
  if (q && q.done) { state.profQuest = null; state.profQuests = (state.profQuests || 0) + 1; return `잘했다! ${questText(q)}를 해냈구나. 내 연구에 큰 도움이 됐어. 연구 수첩에 ${state.profQuests}번째 의뢰 완료라고 적어 두마. 다시 말을 걸면 다음 연구를 부탁할게!`; }
  if (q) return `지금 의뢰는 "${questText(q)}" (${q.n}/${q.need})! ${josa(ZONE_INFO[q.zone]?.name || q.zone, '으로')} 가 보렴. 끝내면 블록 ${q.reward}개를 주마.`;
  if (!a) return null;
  const nq = newProfQuest(a);
  if (nq.kind === 'boss') { const b = bossFor(nq.zone); return `${ZONE_INFO[nq.zone]?.name}에 큰일이 났어! 그곳의 보스 ${josa(b?.name || '보스', '이가')} 🔴 붉은 가짜 숫자에 씌워져 날뛰고 있대. 넘버볼로 잡아서 진짜 숫자를 되찾아 주렴! 블록 ${nq.reward}개를 주마. (📖 모험 일지: ${chaptersDone()}/${CHAPTER_ZONES.length} 지역 완료)`; }
  if (nq.mega) { const m = speciesById[nq.targetId]; return `${ZONE_INFO[nq.zone]?.name}의 숫자가 돌아오자 ${josa(shrineName(nq.zone), '이가')} 열렸어! 그곳을 지키는 ${josa(m?.name || '메가 포켓몬', '을를')} 친구로 만들면 이 지역 이야기는 끝이야. 아주 세니까 마스터볼을 준비하렴! 블록 ${nq.reward}개를 주마.`; }
  if (nq.kind === 'rocket') { const w = rocketsWon(); return `보스를 잡았는데도 내 계기에 ${ZONE_INFO[nq.zone]?.name}에서 🚨 붉은 숫자 반응이 남아 있어! 보스를 조종하던 넘버로켓단이 숨어 있었던 거야. 포켓몬을 셋이나 데리고 있으니 단단히 준비하렴. 가서 붉은 숫자를 깨고 포켓몬들을 되돌려 주렴! 블록 ${nq.reward}개를 주마. 🚨 소탕 작전: 지금까지 ${w}/${ROCKET_ZONES.length}곳을 되찾았어${w < 4 ? ' — 4곳을 되찾으면 마스터볼을 주마!' : w < ROCKET_ZONES.length ? ' — 다 되찾으면 마스터볼 2개를 주마!' : ''} (로켓단이 숫자를 틀리게 말하면 바로잡아 줘!)`; }
  if (nq.kind === 'find') {
    const tg = speciesById[nq.targetId];
    return `${josa(a.sp.name, '과와')} 잘 지내고 있구나! 그런데 내 계기에 ${ZONE_INFO[nq.zone]?.name}에서 강력한 포켓몬의 기운이 느껴져! 아직 도감에 없는 ${tg.type || '노말'} 포켓몬 ${josa(tg.name, '이야')}. 잡아 오면 블록 ${nq.reward}개를 주마. (미션 탭에서 볼 수 있어. 어떤 속성이 센지는 학교 상성 수업에서 배우렴!)`;
  }
  return `와, 도감이 거의 다 찼구나! 그럼 ${ZONE_INFO[nq.zone]?.name}에서 포켓몬 ${nq.need}마리를 더 잡아 오렴. 블록 ${nq.reward}개를 주마.`;
}
/** 의뢰 진행: 'catch' (info.id: 잡은 종). 'find' 의뢰는 그 종을 잡으면 (어디서든) 끝난다 */
function questHit(kind, info = {}) {
  const q = state.profQuest; if (!q || q.done || kind !== 'catch') return;
  if (q.kind === 'find' ? info.id !== q.targetId : (q.kind !== 'catch' || zone?.name !== q.zone)) return;
  q.n++;
  if (q.n < q.need) { setTimeout(() => say(`🔬 오박사의 의뢰 ${q.n}/${q.need}!`, { sec: 3 }), 1200); return; }
  q.done = true; refreshQuestRings(); // 다른 같은 종의 고리도 뗀다
  const merged = setBlocks(state.blocks + q.reward, { quiet: true });
  setTimeout(() => { sound.fanfare(); confetti.burst(140); say(`🔬 오박사의 의뢰 완료! 블록 ${q.reward}개를 받았어.${merged ? ' ' + merged : ''} 연구소의 오박사님께 가면 다음 이야기를 들려줘!`, { sec: 8 }); refreshHud(); }, 1500);
}
// ---------- 동굴탑 (src/tower.js): 한 지역에 10층이 세로로 쌓여 있다. 포켓몬은 지금 있는 층 근처(아래 1층 ~ 위 2층)만 세우고, 멀어지면 치운다 ----------
function towerFloorNow() { return zone?.world?.tower ? floorOfY(player.position.y) : 0; }
/** n 층 층계참에 포켓몬을 세운다 (야생 하나, 3·7·9층 정예, 5층 문지기, 10층은 뮤츠) */
function spawnTowerFloor(z, n) { // 탑 안에는 맨 꼭대기(11층 원형 무대)의 뮤츠 한 마리만 산다 (층마다 있던 야생·정예·5층 문지기는 뺐다)
  z.towerFloors.add(n);
  const band = towerLevelBand(n);
  if (n >= TOWER_TOP && !state.conquered.tower) { const boss = speciesById.t94; const c = spawnCreature(z, boss.id, 0, 0, { ...bossOverride(boss), homeY: Y11, level: band[1] + 3 }); c.towerFloor = n; c.mesh.userData.bossZone = z.name; }
}
function towerTick() {
  const z = zone; if (!z?.world?.tower) return;
  z.towerFloors ||= new Set();
  const cur = floorOfY(player.position.y);
  if (cur > state.tower.best) { state.tower.best = cur; z.world.refreshPads?.(state.tower.best); }
  if (cur !== z.towerLastFloor) { z.towerLastFloor = cur; if (cur > 1) bump('tower', String(cur)); } // 오늘의 미션 "새 층 오르기" (같은 층은 한 번)
  if (!battle.active) for (const ch of z.world.chests || []) { // 5층 보상 상자: 그 층에 서서 가까이 가면 연다 (한 번만)
    if (state.tower.chests[ch.n] || Math.abs(player.position.y - ch.y) > 1.5 || Math.hypot(player.position.x - ch.x, player.position.z - ch.z) > 1.6) continue;
    state.tower.chests[ch.n] = true; z.world.refreshChests?.(state.tower.chests);
    const blocks = 10 + ch.n * 5, silver = true;
    const merged = setBlocks(state.blocks + blocks, { quiet: true });
    state.items.potion = (state.items.potion || 0) + 1;
    if (silver) state.balls.silver = (state.balls.silver || 0) + 1;
    sound.fanfare(); confetti.burst(120); particles.stars(z.scene, new THREE.Vector3(ch.x, ch.y + 1, ch.z), 24, 0xffd93d, 0.5);
    say(`🎁 ${ch.n}층 보상 상자! 블록 ${blocks}개 + 🧪 물약 1개${silver ? ' + 🔵 슈퍼볼 1개' : ''}를 받았어!${merged ? ' ' + merged : ''}`, { sec: 7 });
    bump('chest'); refreshHud(); autosave();
  }
  for (let n = Math.max(1, cur - 1); n <= Math.min(TOWER_TOP, cur + 2); n++) if (!z.towerFloors.has(n)) spawnTowerFloor(z, n);
  for (const c of [...z.creatures]) { // 멀어진 층의 포켓몬은 치운다 (대결 중인 상대는 빼고)
    if (c.towerFloor == null || (c.towerFloor >= cur - 3 && c.towerFloor <= cur + 4) || (battle.active && battle.creature === c)) continue;
    z.scene.remove(c.mesh); z.creatures.splice(z.creatures.indexOf(c), 1); z.towerFloors.delete(c.towerFloor);
  }
}
/** 10층 뮤츠를 친구로 만들었다: 하늘의 문이 열리고 특별 보상 */
function towerCleared() {
  state.megaBlocks += 3;
  state.balls.master = (state.balls.master || 0) + 2;
  state.goals.stats.tower94 = true; checkNewStickers();
  state.tower.best = TOWER_TOP;
  const z = zones.tower;
  if (z) { z.world.openSkyDoor?.(); z.world.portal = z.world.skyDoor; z.world.refreshPads?.(TOWER_TOP); }
  confetti.burst(300);
  setTimeout(() => say('🌌 동굴탑 10층 정복! 하늘의 문이 열렸어! 특별 보상으로 💠 메가블럭 3개와 마스터볼 2개를 받았어. 하늘의 문으로 들어가면 지하동굴로 내려가.', { sec: 12 }), 2600);
}
function switchZone(name, spawn, message) {
  chestHint.classList.add('hidden'); // 새 지역의 상자로 다시 잰다
  warpBtn.classList.add('hidden'); warpNpc = null; lessonBtn.classList.add('hidden'); lessonNpc = null; townPetBtn.classList.add('hidden'); townPetNpc = null; petEvoFor(null); // 지역이 바뀌면 안내원 대화도 끝
  boardBtn.classList.add('hidden'); boardNpc = null;
  ufoBtn.classList.add('hidden'); ufoNpc = null;
  if (switching || !BUILDERS[name]) return;
  if (driving && !CAR_ZONE_OK(name)) dismountCar({ park: false }); // 심해·꿀벌집·연구소에는 차를 못 가져간다
  if (flying && !FLY_ZONE_OK(name)) dismountFly(); // 동굴·실내로는 날아 들어갈 수 없다
  if (sailing || parked || goingHome) { // 다른 지역으로 가면 배와 루피는 선착장 제자리로
    const b = boatHere(), npc = sailorNpc(), home = zone.world.sailorHome;
    sailing = false; returning = null; parked = null; goingHome = null; player.boat = null; input.enabled = true;
    if (b) { b.mesh.userData.sailing = false; b.mesh.position.copy(b.base); b.mesh.rotation.set(0, 0, 0); }
    if (npc && home) { npc.mesh.position.set(home.x, home.y, home.z); npc.mesh.rotation.y = Math.PI; npc.x = home.x; npc.z = home.z; }
    for (const f of chain.followers) f.mesh.visible = true;
  }
  switching = true;
  fadeEl.classList.add('on');
  sound.portal();
  setTimeout(() => {
    const from = zone;
    zone = getZone(name); // 처음 가는 지역은 여기서(페이드 중) 만들어진다
    setActiveTerrain(zone.terrain);
    if (shrineReady(zone.name)) revealShrine(zone, true); // 성역이 열린 지역에 오면 이미 떠 있다
    for (const m of partyMeshes()) { from.scene.remove(m); zone.scene.add(m); }
    player.teleport(spawn.x, spawn.z);
    if (spawn.yaw !== undefined) cam.yaw = spawn.yaw; // 도착 방향이 정해진 곳(연구소 문 앞 등)
    for (const f of chain.followers) { f.mesh.position.set(spawn.x + rand(-1, 1), terrainHeight(spawn.x, spawn.z), spawn.z + 1.5 + rand(0, 1)); }
    if (state.blocks > 0) setBlocks(state.blocks, { quiet: true, mission: false }); // 블록 더미를 새 지역 색(불·물·풀·형광)으로 다시 만든다
    state.goals.stats.zones[name] = true; bump('zones', name); // 오늘의 미션 "다른 지역 가 보기" · 스티커 "여행자"
    applyZoneEnv();
    camera.position.copy(player.position).add(camOffset());
    snapCam = true;
    warmZone(zone); // 화면이 까만 동안 셰이더를 미리 만들고, 텍스처는 몇 장씩 미리 올린다
    showZoneBanner(zone.label);
    bgmRefresh(); // 지역마다 다른 곡
    if (message) say(message.text, message);
    refreshHud();
    autosave();
    setTimeout(() => { fadeEl.classList.remove('on'); switching = false; }, 150);
  }, 480);
}

// 타는 것: 기차(푸른숲 ↔ 물의길), 로켓(푸른숲 ↔ 꿈의우주). 주인공과 친구들을 숨기고 탈것을 움직인 뒤 지역을 바꾼다.
// 각 지역 world 의 train / rocket 에 { kind, mesh, base, boardPoint, to, dir?, flame? } 가 있다.
const RIDE_MSG = {
  sea: '물의길에 도착! 다리로 섬을 건너고, 동쪽 선착장에서 배를 타면 먼바다의 포켓몬도 만날 수 있어. 돌아갈 땐 기차역에서 E!',
  space: '꿈의우주에 도착! 중력이 약해서 높이 뛸 수 있어. 화면을 위로 밀어 하늘의 태양과 행성들도 봐! 돌아갈 땐 로켓에서 E!',
  forest: '🌲 푸른숲! 야생 포켓몬이 사는 숲이야. 서북쪽 돌기둥 아레나에 보스 이상해꽃, 남서쪽 꿀의 길 끝은 꿀벌집. 마을로 갈 땐 남쪽 케이블카를 타!',
  town: '🏘 포켓몬 마을! 집·학교·연구소·체육관·아레나가 있고, 기차역·로켓·지하동굴·불의산으로 가는 길도 여기서 시작해. 숲은 북쪽 케이블카!',
};
let ride = null;
function vehiclesHere() { return [zone.world.train, zone.world.rocket, zone.world.ufo].filter(Boolean); }
const RIDE_TIME = { cable: [4.2, 5.0] }; // 탈것마다 [다른 지역으로 넘어가는 때, 끝나는 때] (나머지는 [2.4, 3.3])

// ---------- 배 타기 (물의길): 선착장에서 배를 타고 바다를 돌아다닌다 ----------
// 배를 타면 주인공이 배 위에 서고, 물 위만 갈 수 있게 된다(뭍에서 막힘). 따라오던 친구들은 잠시 배웅.
let sailing = false, returning = null;   // returning: 루피가 배를 몰아 선착장으로 돌아가는 중
let parked = null, goingHome = null;     // parked: 배가 뭍에 대어 기다리는 중, goingHome: 빈 배가 선착장으로 스스로 돌아가는 중
const PARK_WAIT = 100;                   // 뭍에 댄 배가 기다려 주는 시간(초)
function boatHere() { return zone.world.boat || null; }
function sailorNpc() { return (zone.world.npcs || []).find((n) => n.sails) || null; }
/** 배 위에서 루피가 서는 자리 (조타륜 옆). 뱃머리(가는 방향)를 바라본다 */
function placeSailorOnBoat() {
  const b = boatHere(), npc = sailorNpc();
  if (!b || !npc) return;
  const yaw = b.mesh.rotation.y, ox = -1.3, oz = 0.8;   // 선실 앞 조타륜 옆
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const x = b.mesh.position.x + c * ox + sn * oz, z = b.mesh.position.z - sn * ox + c * oz;
  npc.mesh.position.set(x, b.mesh.position.y + (b.deckY ?? 0.5), z);
  npc.mesh.rotation.y = yaw + Math.PI / 2; // 뱃머리는 배의 +x 쪽
  npc.x = x; npc.z = z;                            // 배 위에서도 말을 걸 수 있게 위치를 따라 옮긴다
}
function boardBoat() {
  const b = boatHere();
  if (!b || sailing || battle.active || ride || switching || goingHome) return;
  dismountCar({ park: false }); // 배를 탈 때 차는 두고 간다
  parked = null;
  const surface = waterLevel() ?? 0;
  sailing = true;
  b.mesh.userData.sailing = true;
  b.mesh.rotation.z = 0;
  player.boat = { canGo: canSail, floorY: surface + (b.deckY ?? 0.5), speed: 8.5, boost: 2.1 }; // 갑판 높이에 서고, 가속하면 두 배 넘게 빨라진다
  player.position.set(b.mesh.position.x, surface + (b.deckY ?? 0.5), b.mesh.position.z);
  player.vx = player.vz = player.vy = 0;
  for (const f of chain.followers) f.mesh.visible = false; // 물 위를 걸을 수는 없으니 잠시 쉰다
  placeSailorOnBoat();
  sound.portal();
  say('루피와 함께 배를 탔어! 조이스틱으로 몰고 "가속"을 누르면 빨라져. 돌아갈 땐 루피에게 말을 걸어!', { sec: 8 });
}
/** 루피가 배를 몰아 선착장으로 돌아간다 (자동) */
function startReturn() {
  if (!sailing || returning) return;
  const d = zone.world.dock;
  returning = { to: { x: d.x + 3.4, z: d.z }, t: 0 };
  input.enabled = false;
  sound.portal();
  say('루피: 좋아, 선착장으로 돌아가자! 꽉 잡아!', { sec: 5, faceImg: npcFace(sailorNpc()) });
}
function updateReturn(dt) {
  const p = player.position, to = returning.to;
  returning.t += dt;
  const dx = to.x - p.x, dz = to.z - p.z, dist = Math.hypot(dx, dz);
  if (dist < 2.4 || returning.t > 25) { leaveBoat(); return; }
  const step = Math.min(dist, 20 * dt);            // 돌아갈 땐 빠르게
  p.x += (dx / dist) * step; p.z += (dz / dist) * step;
  player.facing = Math.atan2(dx, dz);
  player.group.rotation.y = player.facing;
}
/** 배에서 내린다. keepBoat 이면 배는 그 자리에서 기다린다(루피도 함께 내린다) */
function leaveBoat(keepBoat = false) {
  const b = boatHere();
  if (!b || !sailing) return;
  const spot = keepBoat ? (landingSpot() || dockLanding()) : dockLanding();
  sailing = false; returning = null;
  input.enabled = true;
  b.mesh.userData.sailing = false;
  player.boat = null;
  player.teleport(spot.x, spot.z);
  const npc = sailorNpc();
  if (keepBoat) {                                   // 배는 여기서 기다리고, 루피도 함께 내린다
    b.mesh.rotation.z = 0;
    parked = { timer: PARK_WAIT, told: false };
    if (npc) {
      const sx = spot.x + rand(-1.6, 1.6), sz = spot.z + rand(1.2, 2.2);
      npc.mesh.position.set(sx, terrainHeight(sx, sz), sz);
      npc.mesh.rotation.y = Math.atan2(spot.x - sx, spot.z - sz);
      npc.x = sx; npc.z = sz;
    }
    say('뭍에 내렸어! 배는 여기서 기다려 줘. 다시 타려면 루피에게 말을 걸어.', { sec: 7 });
  } else {                                          // 선착장 복귀: 배도 루피도 제자리로
    parked = null;
    b.mesh.position.copy(b.base);
    b.mesh.rotation.set(0, 0, 0);
    const home = zone.world.sailorHome;
    if (npc && home) { npc.mesh.position.set(home.x, home.y, home.z); npc.mesh.rotation.y = Math.PI; npc.x = home.x; npc.z = home.z; }
    say('선착장에 돌아왔어! 또 타고 싶으면 루피에게 말을 걸어.', { sec: 5 });
  }
  for (const f of chain.followers) { f.mesh.visible = true; f.mesh.position.set(spot.x + rand(-1.2, 1.2), terrainHeight(spot.x, spot.z), spot.z + rand(1, 2)); }
  sound.portal();
}
/** 기다리던 빈 배가 루피를 태우고 스스로 선착장으로 돌아간다 */
function sendBoatHome() {
  const b = boatHere();
  parked = null;
  if (!b) return;
  goingHome = { t: 0 };
  const npc = sailorNpc();
  if (npc) { npc.x = b.mesh.position.x; npc.z = b.mesh.position.z; } // 루피는 배를 타고 간다
  say('루피: 배를 선착장에 갖다 놓을게! 또 타고 싶으면 선착장으로 오렴.', { sec: 6, faceImg: npc ? npcFace(npc) : null });
}
function updateGoingHome(dt) {
  const b = boatHere();
  if (!b) { goingHome = null; return; }
  const m = b.mesh, to = b.base;
  const dx = to.x - m.position.x, dz = to.z - m.position.z, dist = Math.hypot(dx, dz);
  goingHome.t += dt;
  if (dist < 1.2 || goingHome.t > 30) {            // 도착: 배와 루피를 제자리로
    m.position.copy(to); m.rotation.set(0, 0, 0);
    const npc = sailorNpc(), home = zone.world.sailorHome;
    if (npc && home) { npc.mesh.position.set(home.x, home.y, home.z); npc.mesh.rotation.y = Math.PI; npc.x = home.x; npc.z = home.z; }
    goingHome = null;
    return;
  }
  const step = Math.min(dist, 16 * dt);
  m.position.x += (dx / dist) * step; m.position.z += (dz / dist) * step;
  m.rotation.y = Math.atan2(dx, dz) - Math.PI / 2;
  placeSailorOnBoat();
}
/** 배에서 내릴 수 있는 가장 가까운 뭍. 없으면 null. (찾기가 무거워서 0.3초마다만 다시 센다)
 *  섬 둘레에는 배가 못 들어가는 얕은 턱이 있는데, 큰 섬일수록 이 턱이 넓다.
 *  거북왕 섬(가장 크고 높다)은 턱이 10m가 넘어서, 예전 기준(땅 높이 0.6 위)으로는 배를 아무리 붙여도
 *  내릴 곳을 못 찾아 "내리기" 버튼이 아예 안 떴다. 물 위로 나온 모래밭(0.2 위, 수면은 -0.35)까지
 *  내릴 곳으로 치고, 방향도 촘촘히(24방향) 돌면서 그 고리에서 가장 안쪽(가장 높은) 자리를 고른다. */
const landCache = { t: -1, spot: null };
const LAND_Y = 0.2;   // 이만큼 솟았으면 물 밖으로 나온 마른 모래밭이다
function landingSpot(now = 0) {
  if (now && now - landCache.t < 0.3) return landCache.spot;
  landCache.t = now;
  const p = player.position;
  landCache.spot = null;
  for (let r = 4; r <= 10 && !landCache.spot; r += 2) {   // 가까운 고리부터 둘레를 돌며 걸어 다닐 수 있는 모래밭을 찾는다
    let best = null;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      const h = terrainHeight(x, z);                      // 가장 싼 검사부터 (트인 바다에서는 여기서 거의 다 걸러진다)
      if (h <= LAND_Y || (best && h <= best.h)) continue;
      if (isBlocked(x, z) || insideObstacle(x, z, 0.8)) continue;
      best = { x, z, h };
    }
    if (best) landCache.spot = { x: best.x, z: best.z };
  }
  return landCache.spot;
}
/** 선착장 앞 (배에서 내리는 기본 자리) */
function dockLanding() {
  const d = zone.world.dock;
  return d ? { x: +(d.x - 1.5).toFixed(1), z: +d.z.toFixed(1) } : { x: +zone.world.spawn.x.toFixed(1), z: +zone.world.spawn.z.toFixed(1) };
}
/** 이 탈것을 태워 주는 안내원 (기차는 리리, 로켓은 코리) */
function rideNpc(v) { return (zone.world.npcs || []).find((n) => n.boards === v.kind) || null; }
function startRide(v) {
  if (ride || switching) return;
  dismountCar({ park: false });
  const npc = rideNpc(v);
  ride = { v, t: 0, from: zone.name, switched: false, puff: 0, npc, npcHome: npc ? { x: npc.x, z: npc.z, y: npc.mesh.position.y, rot: npc.mesh.rotation.y } : null };
  for (const m of partyMeshes()) m.visible = false;
  if (v.flame) v.flame.visible = true;
  sound.portal();
  const dest = ZONE_INFO[v.to]?.name || v.to;
  say(v.kind === 'cable' ? `🚡 케이블카 출발! 줄을 타고 ${josa(dest, '으로')} 슝~` : v.kind === 'train' ? `칙칙폭폭! ${josa(dest, '으로')} 출발!` : `3, 2, 1, 발사! ${josa(dest, '으로')}!`, { sec: 4 });
}
function updateRide(dt) {
  if (ride.kind === 'ufo') return updateUfoRide(dt);
  const r = ride, v = r.v, m = v.mesh;
  r.t += dt;
  const here = zone.name === r.from;
  if (v.kind === 'cable') { // 곤돌라가 잠깐 멈췄다가(문 닫힘) 줄을 따라 비스듬히 올라간다. 주인공은 곤돌라 안에 탄다
    const s = Math.max(0, r.t - 0.6), d = s * s * 2.6 + s * 1.5;
    m.position.copy(v.base).addScaledVector(v.dir, d);
    m.rotation.z = Math.sin(r.t * 2.2) * 0.05 * Math.min(1, s); m.rotation.x = Math.sin(r.t * 1.7) * 0.03;
    if (here && player) { player.position.set(m.position.x, m.position.y + 0.15, m.position.z); }
  } else if (v.kind === 'train') {
    m.position.x = v.base.x + (v.dir || -1) * r.t * r.t * 3.5; // 점점 빨리
    r.puff -= dt;
    if (r.puff <= 0 && here) { r.puff = 0.12; particles.stars(zone.scene, m.position.clone().add(new THREE.Vector3(1.6, 3.9, 0)), 2, 0xf4f4f8, 0.5); }
  } else {
    m.position.y = v.base.y + r.t * r.t * 6; // 위로 점점 빨리
    m.rotation.z = Math.sin(r.t * 20) * 0.01;
    r.puff -= dt;
    if (r.puff <= 0 && here) { r.puff = 0.06; particles.stars(zone.scene, v.base.clone().add(new THREE.Vector3(rand(-1.5, 1.5), 0.5, rand(-1.5, 1.5))), 3, 0xffb347, 0.7); }
  }
  if (here && r.npc) { // 안내원도 함께 타고 간다 (기차 옆자리 / 로켓 안)
    const n = r.npc;
    n.mesh.position.set(m.position.x + (v.kind === 'train' ? -1.6 : 0), m.position.y + (v.kind === 'train' ? 1.1 : 1.6), m.position.z + (v.kind === 'train' ? 0.9 : 0));
    n.mesh.rotation.y = v.kind === 'train' ? (v.dir || -1) > 0 ? Math.PI / 2 : -Math.PI / 2 : 0;
    n.x = n.mesh.position.x; n.z = n.mesh.position.z;
  }
  if (here) {
    const target = v.kind === 'cable' ? m.position.clone().add(new THREE.Vector3(9, 3, 0)).addScaledVector(v.dir, -8) : m.position.clone().add(camOffset()); // 케이블카: 옆에서 곤돌라와 아래 풍경을 본다
    camera.position.lerp(target, 0.15);
    camera.lookAt(m.position.x, m.position.y + 1.5, m.position.z);
  }
  const [tSwitch, tEnd] = RIDE_TIME[v.kind] || [2.4, 3.3];
  if (r.t > tSwitch && !r.switched) {
    r.switched = true;
    const dest = getZone(v.to);
    const spawn = dest.world.arrivals?.[r.from] || dest.world.spawn;
    switchZone(v.to, spawn, { text: RIDE_MSG[v.to] || `${dest.label}에 도착!`, sec: 8 });
  }
  if (r.t > tEnd) {
    m.position.copy(v.base);
    m.rotation.z = 0; m.rotation.x = 0;
    if (r.npc && r.npcHome) { // 안내원은 제 자리(플랫폼)로 돌아와 다음 손님을 기다린다
      const h = r.npcHome;
      r.npc.mesh.position.set(h.x, h.y, h.z); r.npc.mesh.rotation.y = h.rot;
      r.npc.x = h.x; r.npc.z = h.z;
    }
    if (v.flame) v.flame.visible = false;
    for (const o of partyMeshes()) o.visible = true;
    ride = null;
    snapCam = true;
  }
}

// ---------- 숫자블록 퀴즈 (랜덤 출몰 + 문제 풀기) ----------
// 지역마다 가끔 숫자블록 친구가 랜덤한 곳에 나타나 퀴즈를 낸다. 가까이 가서 퀴즈 풀기 버튼을 누르면 문제가 나오고,
// 맞히면 그 숫자만큼 블록이 내 숫자블록에 합쳐진다. 120초 안에 못 구하면 다른 곳으로 가 버린다.
function dirWord(dx, dz) {
  const a = Math.atan2(dx, -dz); // 북(-z)=0
  const names = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  return names[Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
}
// NPC와 이야기: 힌트를 한 줄씩 돌아가며 말해 준다. 오박사(heal)는 포켓몬을 모두 치료하고,
// 지역 안내원(warp)과 이야기하는 동안은 대화 버튼 위에 "연구소 가기" 버튼이 켜진다.
const boardBtn = document.getElementById('btn-board');
let boardNpc = null;
boardBtn.onclick = () => {
  const npc = boardNpc;
  boardBtn.classList.add('hidden');
  if (npc) npc.talking = false;
  boardNpc = null;
  if (!npc) return;
  if (npc.sails) { sailing ? startReturn() : boardBoat(); return; } // 루피: 배 타기 / 선착장 복귀
  const v = zone.world[npc.boards];
  if (!v) return;
  if (v.kind === 'ufo') { if (v.to) startUfoRide(v.to); else openPlanetPopup(); return; } // 손오공: 행성에서는 꿈의우주로 돌아가고, 우주에서는 행성 고르기 팝업
  startRide(v);
};
const warpBtn = document.getElementById('btn-warp');
const lessonBtn = document.getElementById('btn-lesson');
let lessonNpc = null;
// 쉼터의 진화 버튼: 가까운 포켓몬이 진화 조건을 채웠으면 초록, 아니면 회색 (눌러 보면 무엇이 더 필요한지 알려 준다)
const petEvoBtn = document.getElementById('btn-pet-evo');
let petEvoM = null;
function petEvoFor(p) {
  const m = p?.m || null, need = m && party.evolveNeed(m);
  if (!m || !need) { if (petEvoM) { petEvoM = null; petEvoBtn.classList.add('hidden'); } return; }
  const ok = party.canEvolve(m), key = m.speciesId + ok + m.level;
  if (petEvoBtn.dataset.key !== key) { petEvoBtn.dataset.key = key; petEvoBtn.textContent = `${need.mega ? '💠' : '✨'} ${party.name(m)} 진화`; petEvoBtn.classList.toggle('off', !ok); }
  petEvoM = m; petEvoBtn.classList.remove('hidden');
}
petEvoBtn.onclick = () => {
  const m = petEvoM; if (!m) return;
  if (!party.canEvolve(m)) {
    const need = party.evolveNeed(m) || {};
    const why = need.stones ? '진화의 돌이 있어야 해! 보물상자 문제를 맞히면 나와 — 🧭 탐지기를 따라가 봐.' : m.level < need.level ? `Lv.${need.level}이 되어야 해 (지금 Lv.${m.level}). 💪 훈련으로 키워 보자!` : need.mega ? `💠 메가블럭이 ${need.mega}개 있어야 해 (지금 ${state.megaBlocks}개).` : '아직 진화할 수 없어.';
    sound.click(); say(`${josa(party.name(m), '은는')} 아직 진화할 수 없어. ${why}`, { sec: 5 }); return;
  }
  petEvoBtn.classList.add('hidden'); petEvoM = null;
  const p = !party.species(m).evolution?.stones && gymPets.find((q) => q.m === m); if (p) p.mesh.visible = false; // 진화 무대에 오르는 동안 쉼터의 그 아이는 숨긴다
  evolveMember(m);
};
const townPetBtn = document.getElementById('btn-townpets');
let townPetNpc = null; // 체육관 문 앞의 봄이: 마을로 친구들 불러오기 / 돌려보내기
townPetBtn.onclick = () => {
  const npc = townPetNpc; if (!npc) return;
  townPetBtn.classList.add('hidden'); npc.talking = false; townPetNpc = null;
  sound.click(); openShelterPicker();
};
lessonBtn.onclick = () => { if (!lessonNpc) return; sound.click(); lessonBtn.classList.add('hidden'); lessonNpc.talking = false; lessonNpc = null; study.showTypeLesson(); };
/** 이 지역에 나타나 있는 특별 포켓몬 (전설(unlockedBy)을 성역의 메가보다 먼저) */
function legendHere() { const list = (zone?.creatures || []).filter((c) => c.isMega && c.state !== 'caught'); return list.find((c) => c.data.unlockedBy) || list[0] || null; }
let warpNpc = null; // 지금 이야기 중인, 연구소로 데려다줄 수 있는 NPC
warpBtn.onclick = () => {
  const npc = warpNpc; if (!npc) return;
  warpBtn.classList.add('hidden'); npc.talking = false; warpNpc = null;
  state.returnTo = { zone: zone.name, spawn: { x: npc.x + 1.5, z: npc.z + 1.5 } };
  goToLab(`${josa(npc.name, '이가')} 연구소로 데려다줬어! 오박사님께 치료받고, 워프 패드로 돌아가자.`, npcFace(npc));
};
// ----- UFO (손오공): 행성 고르기 팝업과 비행접시 타기 -----
// 꿈의우주 UFO 정거장의 손오공에게 말을 걸면 "다른 행성으로 가기" 버튼이 켜지고, 누르면 화면 가운데 팝업에서
// 태양·수성·금성·지구·화성·목성·토성·천왕성·해왕성·명왕성을 ◀ ▶ 로 넘겨 보며 그림·설명·사는 포켓몬을 읽고 오른쪽 "출발!" 로 간다.
// 행성의 손오공은 빨간 "꿈의우주로 돌아가기"와 보라 "다른 행성으로 가기" 버튼을 켜 준다.
const ufoBtn = document.getElementById('btn-ufo');
let ufoNpc = null;
/** 행성 이름 뒤에 붙는 '로/으로' (받침이 없거나 ㄹ 받침이면 '로': 지구로, 태양으로, 수성으로) */
function ro(word) { const code = word.charCodeAt(word.length - 1) - 0xac00; if (code < 0 || code > 11171) return `${josa(word, '으로')}`; const jong = code % 28; return word + (jong === 0 || jong === 8 ? '로' : '으로'); }
ufoBtn.onclick = () => { ufoBtn.classList.add('hidden'); boardBtn.classList.add('hidden'); if (ufoNpc) ufoNpc.talking = false; ufoNpc = null; boardNpc = null; openPlanetPopup(); };
const planetEl = document.getElementById('planet-modal');
const planetArt = document.getElementById('planet-art'), planetName = document.getElementById('planet-name'), planetSub = document.getElementById('planet-sub'), planetPos = document.getElementById('planet-pos'), planetDesc = document.getElementById('planet-desc'), planetPokes = document.getElementById('planet-pokes'), planetGo = document.getElementById('btn-planet-go');
let planetOpen = false, planetIdx = 0;
function openPlanetPopup() {
  if (!zone || ride || switching || battle.active) return;
  planetOpen = true;
  const here = PLANETS.findIndex((p) => p.zone === zone.name);
  planetIdx = here >= 0 ? here : 0; // 행성에 있으면 그 행성부터, 우주에서는 태양부터
  renderPlanet();
  planetEl.classList.remove('hidden');
  sound.click();
}
function closePlanetPopup() { planetOpen = false; planetEl.classList.add('hidden'); }
function renderPlanet() {
  const p = PLANETS[planetIdx], info = ZONE_INFO[p.zone] || {};
  planetArt.innerHTML = planetSvg(p);
  planetName.textContent = `${p.emoji} ${p.name}`;
  planetSub.textContent = p.title;
  planetPos.textContent = `${planetIdx + 1} / ${PLANETS.length} · ${planetIdx === 0 ? '태양계의 중심' : `태양에서 ${planetIdx}번째`}`;
  planetDesc.innerHTML = `<p>${p.desc}</p><p class="planet-fact">💡 ${p.fact}</p><div class="planet-stats"><span>📏 ${p.size}</span><span>📍 ${p.dist}</span><span>🪂 중력: ${p.gravityText}</span></div>`;
  const wild = [...(info.wild || []).map((id) => speciesById[id]).filter(Boolean), ...creatureData.creatures.filter((c) => c.zone === p.zone && c.unlockedBy)]; // 보스를 잡으면 나타나는 숨은 포켓몬도 함께
  planetPokes.innerHTML = `<div class="planet-poke-note">🐾 ${p.pokeNote}</div><div class="planet-poke-list">${wild.map((sp) => {
    const t = dex.thumbs(sp)?.color;
    return `<div class="planet-poke">${t ? `<img src="${t}" alt="">` : `<span class="planet-poke-dot" style="background:${sp.draftShape?.color || '#ccc'}"></span>`}<span>${sp.name}</span><small>${sp.type}</small></div>`;
  }).join('')}</div>`;
  const here = zone.name === p.zone;
  planetGo.disabled = here;
  planetGo.textContent = here ? '📍 지금 여기 있어' : `🛸 ${josa(p.name)} 출발!`;
}
document.getElementById('planet-prev').onclick = () => { planetIdx = (planetIdx + PLANETS.length - 1) % PLANETS.length; renderPlanet(); sound.click(); };
document.getElementById('planet-next').onclick = () => { planetIdx = (planetIdx + 1) % PLANETS.length; renderPlanet(); sound.click(); };
document.getElementById('btn-planet-close').onclick = () => { closePlanetPopup(); sound.click(); };
planetEl.addEventListener('click', (e) => { if (e.target === planetEl) closePlanetPopup(); });
planetGo.onclick = () => { const p = PLANETS[planetIdx]; if (zone.name === p.zone) return; startUfoRide(p.zone); };

// 비행접시 타기 연출: 빔에 빨려 올라간다(1초) → 돌면서 솟아 길게 늘어나 사라진다(2.9초, 도중에 하이퍼스페이스가 화면을 덮는다)
// → 지역 교체 → 도착지 정거장 위 높은 곳에서 내려앉는다(2.3초) → 빔으로 주인공과 친구들이 내려온다(0.8초)
const warp = new WarpFx(document.getElementById('warp'), document.getElementById('warp-canvas'), document.getElementById('warp-text'));
const UFO_T = { beam: 1.0, lift: 2.9, land: 2.3, drop: 0.8 };
function startUfoRide(to) {
  const v = zone?.world.ufo;
  if (!v || ride || switching || battle.active || !BUILDERS[to]) return;
  closePlanetPopup();
  dismountCar({ park: false });
  boardBtn.classList.add('hidden'); ufoBtn.classList.add('hidden'); boardNpc = null; ufoNpc = null;
  const meshes = partyMeshes();
  ride = { kind: 'ufo', v, t: 0, from: zone.name, to, switched: false, beamed: false, destInit: false, landT: 0, meshes, scales: meshes.map((m) => m.scale.clone()), ys: meshes.map((m) => m.position.y), targets: null, land: null };
  v.mesh.userData.riding = true;
  v.mesh.position.set(v.base.x, v.base.y + 1.0, v.base.z);
  v.mesh.rotation.set(0, 0, 0);
  if (v.beam) v.beam.visible = true;
  sound.portal();
  const dest = PLANET_BY_ZONE[to];
  say(dest ? `🛸 ${josa(dest.name)} 출발! 꽉 잡아!` : '🛸 꿈의우주로 돌아가자! 꽉 잡아!', { sec: 3 });
}
const UFO_COLORS = [0xff5c8a, 0xffd93d, 0x6cff8a, 0x66e0ff];
function updateUfoRide(dt) {
  const r = ride, v = r.v, m = v.mesh;
  r.t += dt;
  const T = r.t;
  if (!r.switched) { // ---- 출발지 ----
    if (T < UFO_T.beam) { // 빔으로 빨려 올라간다: 작아지며 돌면서 비행접시 배 쪽으로
      const k = T / UFO_T.beam;
      r.meshes.forEach((o, i) => {
        o.position.x += (m.position.x - o.position.x) * Math.min(1, dt * 4);
        o.position.z += (m.position.z - o.position.z) * Math.min(1, dt * 4);
        o.position.y = r.ys[i] + k * k * (m.position.y - r.ys[i]);
        o.scale.copy(r.scales[i]).multiplyScalar(Math.max(0.02, 1 - k));
        o.rotation.y += dt * 6;
      });
      if (Math.random() < 0.7) particles.stars(zone.scene, new THREE.Vector3(m.position.x + rand(-1.2, 1.2), m.position.y - rand(0.5, 3.5), m.position.z + rand(-1.2, 1.2)), 1, 0x9fe8ff, 0.3);
    } else { // 이륙: 돌면서 점점 빨리 솟고, 끝에는 길게 늘어나며 사라진다
      if (!r.beamed) { r.beamed = true; for (const o of r.meshes) o.visible = false; if (v.beam) v.beam.visible = false; sound.portal(); }
      const u = T - UFO_T.beam;
      m.position.y = v.base.y + 1.0 + u * u * 7;
      m.rotation.y += dt * (2 + u * 5);
      m.rotation.z = Math.sin(T * 6) * 0.05 * Math.min(1, u);
      const st = Math.max(0, u - 1.3);
      m.scale.set(Math.max(0.2, 1 - st * 0.8), 1 + st * 2.2, Math.max(0.2, 1 - st * 0.8));
      m.userData.glow.intensity = 2.5 + u * 4;
      if (Math.random() < 0.8) particles.stars(zone.scene, m.position.clone().add(new THREE.Vector3(rand(-1.5, 1.5), -0.5, rand(-1.5, 1.5))), 2, UFO_COLORS[Math.floor(Math.random() * 4)], 0.45);
      if (u > 1.2 && !warp.on) { const d = PLANET_BY_ZONE[r.to]; warp.start(`🛸 ${josa(d ? d.name : (ZONE_INFO[r.to]?.name || '꿈의우주'), '으로')} 이동 중…`, d?.tint || '#c38bff'); }
    }
    camera.position.lerp(m.position.clone().add(camOffset()), 0.12);
    camera.lookAt(m.position.x, m.position.y + 1, m.position.z);
    if (T > UFO_T.beam + UFO_T.lift - 0.4 && !switching) { // 하이퍼스페이스가 화면을 덮은 뒤 지역을 바꾼다. 출발지 비행접시는 제자리로
      r.switched = true;
      r.meshes.forEach((o, i) => o.scale.copy(r.scales[i]));
      m.position.copy(v.base); m.position.y = v.base.y + 1.0; m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.userData.riding = false; m.userData.glow.intensity = 2.5;
      const dest = getZone(r.to);
      switchZone(r.to, dest.world.ufoArrival || dest.world.arrivals?.[r.from] || dest.world.spawn, null);
    }
    return;
  }
  if (zone.name !== r.to) return; // 페이드 중 (아직 지역이 안 바뀌었다)
  const dv = zone.world.ufo;
  if (!dv) { finishUfoRide(); return; }
  const dm = dv.mesh;
  if (!r.destInit) { // 도착지: 비행접시를 정거장 위 높은 곳에 두고, 주인공과 친구들은 숨긴 채 비행접시 안에
    r.destInit = true; r.landT = T;
    r.land = { x: player.position.x, z: player.position.z };
    r.meshes = partyMeshes(); r.scales = r.meshes.map((o) => o.scale.clone());
    r.targets = r.meshes.map((o, i) => ({ x: r.land.x + (i ? rand(-1.5, 1.5) : 0), z: r.land.z + (i ? 1.2 + rand(0, 1.5) : 0) }));
    for (const o of r.meshes) { o.visible = false; o.position.x = dv.base.x; o.position.z = dv.base.z; }
    dm.userData.riding = true; dm.rotation.set(0, 0, 0); dm.scale.set(0.3, 2.5, 0.3);
    dm.position.set(dv.base.x, dv.base.y + 48, dv.base.z);
  }
  const u = T - r.landT;
  if (u < UFO_T.land) { // ---- 내려앉기 ----
    const k = u / UFO_T.land, e = 1 - (1 - k) * (1 - k);
    dm.position.y = dv.base.y + 1.0 + 48 * (1 - e);
    dm.rotation.y += dt * (6 - 5 * k);
    const s = Math.min(1, u / 0.5);
    dm.scale.set(0.3 + 0.7 * s, 2.5 - 1.5 * s, 0.3 + 0.7 * s);
    if (u > 0.4 && warp.on) warp.stop();
    if (Math.random() < 0.6) particles.stars(zone.scene, dm.position.clone().add(new THREE.Vector3(rand(-1.5, 1.5), 0.5, rand(-1.5, 1.5))), 1, 0x9fe8ff, 0.4);
    camera.position.lerp(dm.position.clone().add(camOffset().multiplyScalar(1.6)), 0.1);
    camera.lookAt(dm.position.x, dm.position.y, dm.position.z);
  } else if (u < UFO_T.land + UFO_T.drop) { // ---- 빔으로 내려오기 ----
    if (!dv.beam.visible) { dv.beam.visible = true; sound.portal(); particles.stars(zone.scene, dm.position.clone(), 24, 0x9fe8ff, 0.5); }
    const k = (u - UFO_T.land) / UFO_T.drop;
    r.meshes.forEach((o, i) => {
      o.visible = true;
      const tg = r.targets[i], gy = terrainHeight(tg.x, tg.z), top = dv.base.y + 1.0;
      o.position.set(dv.base.x + (tg.x - dv.base.x) * k, top + (gy - top) * k * k, dv.base.z + (tg.z - dv.base.z) * k);
      o.scale.copy(r.scales[i]).multiplyScalar(Math.max(0.02, k));
      o.rotation.y += dt * 8 * (1 - k);
    });
    camera.position.lerp(player.position.clone().add(camOffset()), 0.12);
    camera.lookAt(player.position.x, player.position.y + 1, player.position.z);
  } else finishUfoRide();
}
function finishUfoRide() {
  const r = ride, dv = zone.world.ufo;
  if (dv) { dv.mesh.userData.riding = false; dv.mesh.scale.setScalar(1); dv.mesh.rotation.set(0, 0, 0); if (dv.beam) dv.beam.visible = false; }
  r.meshes.forEach((o, i) => { o.visible = true; o.scale.copy(r.scales[i]); o.rotation.set(0, 0, 0); const tg = r.targets?.[i]; if (tg) o.position.set(tg.x, terrainHeight(tg.x, tg.z), tg.z); });
  player.vy = 0;
  warp.stop();
  ride = null; snapCam = true;
  const p = PLANET_BY_ZONE[zone.name];
  say(p ? p.arrive : zone.name === 'space' ? '꿈의우주로 돌아왔어! 손오공에게 말을 걸면 다른 행성으로 갈 수 있고, 착륙장의 로켓을 타면 푸른숲으로 돌아가.' : (RIDE_MSG[zone.name] || `${zone.label}에 도착!`), { sec: 9 });
  sound.fanfare(); confetti.burst(60);
  autosave();
}
// ----- 상황 버튼: 가까이 가면 할 수 있는 일(이야기·기차 타기·로켓 타기·퀴즈)이 화면에 버튼으로 나타난다. E키/엔터도 같은 일을 한다 -----
const ctxBtn = document.getElementById('ctx-action');
let ctxAction = null, ctxClicked = false;
ctxBtn.onclick = () => { ctxClicked = true; };
const jumpBtn = document.querySelector('#touch-actions button[data-key="jump"]');
const runBtn = document.querySelector('#touch-actions button[data-key="run"]');
function offer(label, run, short = label) { if (!ctxAction) ctxAction = { label, run, short }; }
function updateCtxButton() {
  const show = ctxAction && !battle.active && !duelStage.active && !dex.open && !quiz.open && !study.open && !planetOpen && !ride && !switching && !evo;
  if (document.body.classList.contains('touch')) { // 터치 화면: 점프 버튼이 그 일을 하는 버튼으로 바뀐다 (색도 바뀜)
    ctxBtn.classList.add('hidden');
    const label = show ? ctxAction.short : (player.swim ? '헤엄' : '점프'); // 심해에서는 점프 버튼이 헤엄 버튼 (둥근 버튼 안에 한 줄로 들어가게 한 단어)
    if (jumpBtn.textContent !== label) { jumpBtn.textContent = label; jumpBtn.classList.toggle('ctx', !!show); jumpBtn.dataset.key = show ? 'action' : 'jump'; }
    jumpBtn.hidden = (sailing || driving) && !show;             // 배 위·차 안에서는 점프 버튼을 숨긴다 (할 일이 있을 때만 보인다)
    const runLabel = sailing || driving ? '가속' : '달리기'; // 배 위·차 안에서는 달리기 대신 가속 (역시 한 줄로)
    if (runBtn.textContent !== runLabel) { runBtn.textContent = runLabel; runBtn.classList.toggle('boost', sailing || driving); }
    return;
  }
  if (!show) { ctxBtn.classList.add('hidden'); return; }
  if (ctxBtn.textContent !== ctxAction.label) ctxBtn.textContent = ctxAction.label;
  ctxBtn.classList.remove('hidden');
}
function talkTo(npc) {
  state.prompt = 8;
  // legend: 이 지역의 전설(unlockedBy) 상태 — 안내원이 "왜 아직 안 나오는지"를 말해 준다 (엔테이가 안 보인다는 물음에 답하려고)
  const legend = creatureData.creatures.filter((c) => c.zone === zone.name && c.unlockedBy).map((sp) => {
    const needs = unlockNeeds(sp).map((id) => ({ id, name: speciesById[id]?.name || id, ok: caughtFor(id), boss: !!speciesById[id]?.boss, hasAny: (state.dex[id] || 0) > 0 }));
    return { name: sp.name, caught: (state.dex[sp.id] || 0) > 0, here: zone.creatures.some((c) => c.data.id === sp.id && c.state !== 'caught'), ready: needs.every((n) => n.ok), needs };
  });
  const ctx = { name: state.name, conquered: state.conquered, zone: ZONE_INFO[zone.name] || {}, leader: party.leader, towerBest: state.tower.best, legend };
  const lines = typeof npc.lines === 'function' ? npc.lines(ctx) : npc.lines;
  npc.line = ((npc.line ?? -1) + 1) % lines.length;
  let healed = 0;
  if (npc.heal) {
    healed = party.healAll();
    if (healed) { sound.fanfare(); particles.stars(zone.scene, player.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 20, 0xffd93d, 0.5); refreshHud(); }
  }
  if (!healed) sound.click();
  // 포켓몬 학교의 오박사님: 숙제를 끝냈으면 칭찬과 블록(하루 한 번), 아니면 오늘의 숙제를 일러 준다
  let homeworkNote = '';
  if (npc.teacher) {
    const S = rollSchoolDay(state.school), hw = homeworkOf(S.day);
    if (S.hwDone && !S.hwPaid) {
      S.hwPaid = true;
      const merged = setBlocks(state.blocks + HW_BONUS, { quiet: true });
      sound.fanfare(); confetti.burst(120);
      say(`${npc.name}: 오, 오늘의 숙제(${hw.emoji} ${hw.name})를 다 했구나! 참 잘했어요 💮 상으로 블록 ${HW_BONUS}개를 주마. 내일 숙제도 열심히 하렴!${merged ? ' ' + merged : ''}`, { sec: 8, faceImg: npcFace(npc) });
      npc.talking = true;
      refreshHud(); autosave();
      return;
    }
    homeworkNote = S.hwDone ? ' (오늘 숙제는 이미 끝냈구나. 내일 숙제도 기대할게!)' : ` 📒 오늘의 숙제는 ${hw.emoji} ${hw.name}! ⭐ 내 자리에 앉아서 열심히 하렴.`;
  }
  // 꿈의우주에서 행성으로 가는 UFO 는 소금사막의 눈을 지키는 메가팬텀을 잡아야 띄울 수 있다 (관리자 모드는 예외)
  const spaceMega = creatureData.creatures.find((c) => c.zone === 'space' && c.shrine);
  const ufoLocked = !!(npc.ufo && zone.world.ufo && !zone.world.ufo.to && spaceMega && !(state.dex[spaceMega.id] > 0) && !state.admin);
  const prof = npc.name === '오박사' && npc.heal && zone.name === 'lab' ? profTalk() : null; // 연구소 오박사: 상성 이야기 + 의뢰 (대표가 없으면 보통 대사)
  const text = prof ? `${npc.name}: ${prof}${healed ? ' (포켓몬들도 치료해 줬단다!)' : ''}`
    : ufoLocked
    ? `${npc.name}: UFO 는 소금사막의 눈에서 솟는 힘으로 나는 거야. ${state.conquered.space ? `소금사막의 눈을 지키는 ${josa(spaceMega.name, '을를')} 잡아 오면 태워 줄게!` : `먼저 북쪽 제단의 보스를 잡아 소금사막의 눈을 깨우고, 그곳을 지키는 ${spaceMega.name}까지 잡아 오면 태워 줄게!`}`
    : `${npc.name}: ${lines[npc.line]}${healed ? ' (포켓몬들을 치료해 줬단다!)' : ''}${homeworkNote}`;
  say(text, { sec: prof ? 12 : ufoLocked || homeworkNote ? 8 : 6, faceImg: npcFace(npc) });
  // 데려다줄 수 있는 안내원과 이야기하는 동안은 대화 버튼 위에 "연구소 가기" 버튼이 켜진다
  npc.talking = true;
  if (npc.warp) { warpNpc = npc; warpBtn.classList.remove('hidden'); }
  if (npc.teacher) { lessonNpc = npc; lessonBtn.classList.remove('hidden'); }
  if (npc.townPets) { townPetNpc = npc; townPetBtn.textContent = `🌸 쉼터 친구 고르기 (${shelterMembers().length}/${SHELTER_MAX})`; townPetBtn.classList.remove('hidden'); } // 오박사 선생님: 상성 수업 버튼
  if (npc.ufo && zone.world.ufo && !ufoLocked) { // 손오공: 행성에서는 빨간 "꿈의우주로 돌아가기" + 보라 "다른 행성으로 가기", 꿈의우주에서는 행성 고르기 팝업 버튼
    const v = zone.world.ufo;
    boardNpc = npc;
    boardBtn.textContent = v.to ? '🛸 꿈의우주로 돌아가기' : '🛸 다른 행성으로 가기';
    boardBtn.classList.remove('hidden');
    if (v.to) { ufoNpc = npc; ufoBtn.classList.remove('hidden'); }
  } else if (npc.boards && zone.world[npc.boards] && !ufoLocked) { // 차장과 이야기하는 동안 "기차 타기" 버튼이 켜진다 (손오공은 boards 도 'ufo' 라 잠겨 있으면 여기도 건너뛴다)
    boardNpc = npc;
    const dest = ZONE_INFO[zone.world[npc.boards].to]?.name || '';
    boardBtn.textContent = `${npc.boards === 'train' ? '🚂' : '🚀'} ${josa(dest, '으로')} 출발!`;
    boardBtn.classList.remove('hidden');
  }
  if (npc.sails && boatHere() && !returning && !goingHome) { // 뱃사공과 이야기하는 동안 "배 타기"·"선착장으로 돌아가기" 버튼이 켜진다
    boardNpc = npc;
    boardBtn.textContent = sailing ? '⚓ 선착장으로 돌아가기' : '⛵ 배 타기';
    boardBtn.classList.remove('hidden');
  }
}
/** 연구소로 순간이동 (모두 기절했을 때, 안내원이 데려다줄 때) */
function goToLab(text, faceImg = null) {
  if (zone.name === 'lab') { say(text, { sec: 6, faceImg }); return; }
  if (!state.returnTo) state.returnTo = { zone: zone.name, spawn: { x: player.position.x, z: player.position.z } };
  switchZone('lab', getZone('lab').world.spawn, { text, sec: 7, faceImg });
}
function spawnRescue(z) {
  const number = 2 + Math.floor(Math.random() * 9); // 2~10
  const data = nbByNumber[number];
  const half = z.terrain.size / 2 - 8;
  for (let tries = 0; tries < 40; tries++) {
    const x = player.position.x + rand(-35, 35), zz = player.position.z + rand(-35, 35);
    const d = Math.hypot(x - player.position.x, zz - player.position.z);
    if (Math.abs(x) > half || Math.abs(zz) > half || d < 10 || inHole(x, zz) || isBlocked(x, zz) || insideObstacle(x, zz, 1.4)) continue;
    if (z.rescues.some((o) => o.position.distanceTo(new THREE.Vector3(x, 0, zz)) < 8)) continue; // 친구들끼리 너무 붙지 않게
    placeRescue(z, data, x, zz);
    // 나타났다는 말풍선은 띄우지 않는다 (자주 나와서 시끄럽다). 머리 위 빨간 ! 로만 알린다
    z.nbTimer = rand(6, 13); // 다음 친구는 잠시 뒤에
    return;
  }
  z.nbTimer = 6; // 자리를 못 찾으면 잠시 뒤 다시
}
/** 숫자블록 친구를 그 자리에 세운다 (머리 위 빨간 ! 로 알린다). 말을 걸면 quiz 가 나온다 */
function placeRescue(z, data, x, zz) {
  const nb = new Numberblock(z.scene, data, { x, z: zz });
  nb.life = 150;
  nb.help = makeNumberSprite('!', '#e8453c');
  nb.help.position.y = new THREE.Box3().setFromObject(nb.mesh).max.y - nb.mesh.position.y + 0.7; // 머리 위
  nb.help.scale.set(0.8, 0.8, 1);
  nb.mesh.add(nb.help);
  z.rescues.push(nb);
  return nb;
}
// 열보다 큰 숫자블록 친구의 이름 (data/numberblocks.json 에는 열이까지만 있어서 상자에서 나올 때 그 자리에서 만든다).
// 몸은 numberblocks.js 의 shapeFor 가 11~24 를 다섯 칸 기둥으로 쌓아 주므로 그대로 세워진다
const BIG_NB_NAMES = { 11: '열하나', 12: '열둘', 13: '열셋', 14: '열넷', 15: '열다섯', 16: '열여섯', 17: '열일곱', 18: '열여덟', 19: '열아홉', 20: '스물' };
const BIG_NB_CHANCE = 0.2; // 상자 다섯 개에 하나쯤. 상자 자체가 드물어서(CHEST_CHANCE) 줍는 것 100개에 2~3번꼴이다
/** 상자 속에 몇 개가 들어 있었나: 문제를 다 풀고 나서야 굴린다 (주울 때는 아무도 모른다).
 *  분포는 예전에 "나온 친구의 숫자"를 그대로 주던 때와 같다 — 보통 2~10, 다섯 번에 한 번쯤 11~20. */
function chestReward() {
  if (Math.random() < BIG_NB_CHANCE) return 11 + Math.floor(Math.random() ** 2 * 10);
  return 2 + Math.floor(Math.random() * 9);
}
/** 그 숫자의 숫자블록 친구 자료 (열보다 크면 그 자리에서 만든다) */
function nbDataFor(n) { return nbByNumber[n] || { id: `nbx${n}`, number: n, name: BIG_NB_NAMES[n] || `${n}` }; }
/** 수수께끼 상자를 열었을 때. 문제가 먼저 나오고, 상자 속에 몇 개가 들었는지는 풀고 나서야
 *  그 숫자의 숫자블록 친구가 되어 튀어나온다 — 숫자를 먼저 보여 주면 "몇 개가 들었을까?" 가 되지 않는다. */
function openChest(z, at, boxName) {
  const hard = Math.random() < 0.45 ? 8 : 4; // 문제 난이도만 정한다 (상자 속 개수와는 상관없다)
  z.nbTimer = Math.max(z.nbTimer, rand(10, 16)); // 상자를 푸는 동안 평소 친구가 겹쳐 나오지 않게
  return quiz.ask(hard, boxName, z.name).then((res) => {
    if (res !== 'ok') {
      if (res === 'wrong') quizResult(false);
      sound.bounce();
      say(res === 'wrong'
        ? `${boxName}가 도로 닫혀 버렸어… 정답은 ${quiz.last?.answer}이었어. ${quiz.last?.explain || quiz.last?.hint || ''} 다음 상자에 또 도전해 봐!`
        : `${boxName}는 다음에 열어 보자!`, { sec: 7 });
      return res;
    }
    const reward = chestReward();               // 이제야 굴린다
    const data = nbDataFor(reward);
    const nb = placeRescue(z, data, at.x, at.z); // 보상 숫자 그대로인 친구가 상자 자리에서 뿅
    nb.prize = true;                             // 문제를 내는 친구가 아니다 (퀴즈 버튼도 안 뜬다)
    nb.life = 5;                                 // 잠깐 보여 주고 사라진다
    if (nb.help) nb.help.visible = false;        // 도와달라는 빨간 ! 도 없다
    particles.stars(z.scene, nb.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)), 26, new THREE.Color(colorForCount(reward)).getHex(), 0.5);
    state.rescued++;
    wkAdd('quiz');
    quizResult(true);
    bump('chest');
    const merged = setBlocks(state.blocks + reward, { quiet: true }); // 뭉침 안내는 아래 말풍선에 이어 붙인다
    const stone = chestStone(); // 진화의 돌도 하나
    sound.fanfare();
    confetti.burst(100);
    const why = quiz.last?.explain || quiz.last?.hint || '';
    say(`정답이야! ${boxName} 속에는… ${josa(data.name, '이가')} 들어 있었어 — 블록 ${reward}개!${reward > 10 ? ' 열보다 많아!' : ''}${stone ? ` 그리고 ${stone.emoji} ${stone.name}도 하나 나왔어! (${stone.desc})` : ''} 이제 모두 ${state.blocks}개야. ${why}${merged ? ' ' + merged : ''}`,
      { face: String(reward), sec: merged ? 11 : 8 });
    refreshHud();
    autosave();
    return res;
  });
}
function removeRescue(z, nb, escaped) {
  if (!nb || !z.rescues.includes(nb)) return;
  z.scene.remove(nb.mesh);
  z.rescues = z.rescues.filter((o) => o !== nb);
  z.nbTimer = Math.min(z.nbTimer, rand(4, 9)); // 가 버렸다는 말풍선도 띄우지 않는다
}
function rescueSolved(z, nb) {
  nb.rescued = true;
  const n = nb.data.number;
  particles.stars(z.scene, nb.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)), 24, new THREE.Color(colorForCount(n)).getHex(), 0.5);
  z.scene.remove(nb.mesh);
  z.rescues = z.rescues.filter((o) => o !== nb);
  z.nbTimer = Math.min(z.nbTimer, rand(4, 9)); // 풀고 나면 곧 다음 친구가 온다
  state.rescued++;
  wkAdd('quiz');
  quizResult(true);
  // 길에서 만난 친구는 딱 "그 친구의 숫자만큼" 준다 — 줍기·대결과 달리 퀴즈는 자주 나오니
  // 보상을 낮춰 두어야 1000개까지 차근차근 모으는 맛이 난다.
  // 수수께끼 상자에서 나온 친구는 다르다: 상자 속에 몇 개가 들었는지 지금 굴려서 알려 준다.
  const reward = n;
  const merged = setBlocks(state.blocks + reward, { quiet: true }); // 뭉침 안내는 아래 말풍선에 이어 붙인다
  sound.fanfare();
  confetti.burst(100);
  const why = quiz.last?.explain || quiz.last?.hint || '';
  say(`${nb.data.name}: 정답이야, 고마워! 블록 ${reward}개를 받았어! 이제 모두 ${state.blocks}개야.${reward > 10 ? ' 열보다 큰 숫자야!' : ''} ${why}${merged ? ' ' + merged : ''}`,
    { face: String(reward), sec: merged ? 10 : 7 });
  refreshHud();
  autosave();
}

/** 숫자블록 친구에게 문제를 받아 푼다. 가까이 가서 퀴즈 버튼을 눌렀을 때와, 수수께끼 상자를 열었을 때 모두 이걸 쓴다.
 *  맞히면 블록을 주고(rescueSolved), 틀리면 그 친구는 가 버린다. */
function askRescueQuiz(z, nb) {
  return quiz.ask(nb.data.number, nb.data.name, z.name).then((res) => { // 행성에서는 그 행성 상식 퀴즈가 나온다
    if (!z.rescues.includes(nb)) return res;
    if (res === 'ok') rescueSolved(z, nb);
    else if (res === 'wrong') { // 한 번 틀리면 그 문제는 끝: 친구는 가 버리고 다른 친구가 곧 나타난다
      quizResult(false);
      removeRescue(z, nb);
      sound.bounce();
      say(`${nb.data.name}: 정답은 ${quiz.last?.answer}이었어. ${quiz.last?.explain || quiz.last?.hint || ''} 다음 퀴즈에 또 도전해 봐!`, { face: String(nb.data.number), sec: 7 });
    } else say('괜찮아, 다시 와서 도전하자!', { face: String(nb.data.number) });
    return res;
  });
}

/** 이긴 포켓몬에게 경험치를 준다. 레벨업·새 기술·진화 가능을 한 줄로 돌려준다 (말풍선에 이어 붙인다) */
function giveExp(L, c) {
  const r = party.gainExp(L, Math.round(expFor(c.level || 5, c.data.grade || 1, c.isBoss, L.level) * (party.isAffinity(L) ? AFFINITY_EXP : 1))); // 찰떡 포켓몬은 경험치 1.25배
  let note = ` 경험치 +${r.amount}!`;
  if (r.to > r.from) {
    sound.fanfare();
    bump('levelup', null, r.to - r.from); // 오늘의 미션 "레벨업 하기"
    particles.stars(zone.scene, L.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 24, 0xffd93d, 0.5);
    showLevelUp(L, r);
    checkMaster(L);
    note += ` ⬆ ${party.name(L)} Lv.${r.to}! (❤ ${L.maxHp} · ⚔ ${L.atk})`;
    if (r.learned.length) note += ` 새 기술 ${josa(r.learned.map((s) => s.name).join('·'), '을를')} 배웠어!`;
    if (party.canEvolve(L) && !L.evolveTold) { L.evolveTold = true; note += ` ✨ ${josa(party.name(L), '이가')} 진화할 수 있어! 도감에서 진화!`; }
  } else { const need = party.evolveNeed(L); if (need && !party.canEvolve(L) && !need.mega && !need.stones) note += ` (Lv.${need.level}이 되면 진화)`; }
  return note;
}
/** 대결에서 이기면 받는 블록: 상대 공격력 × 지역 블록 가치 (보스는 2배).
 *  단, 그 등급을 잘 잡는(75% 이상) 넘버볼 값의 절반보다는 많다 — 두 번쯤 이기면 그 볼 하나를 만들 수 있게.
 *  (볼 값을 두 배로 올리면서 이 바닥값도 "볼 값 + 1" 에서 절반으로 낮췄다. 그러지 않으면 볼이 비싸질수록
 *   대결 보상이 따라 올라가서, 비싸진 값이 하나도 어렵지 않게 된다.) */
const ZONE_GRADE = { forest: 1, hive: 1, cave: 2, thunder: 3, tower: 3, sea: 3, deepsea: 4, volcano: 4, space: 5 }; // 그 지역 야생 포켓몬의 등급
for (const p of PLANETS) ZONE_GRADE[p.zone] = 5; // 행성은 우주 등급
function winReward(c) {
  const grade = c.isBoss ? (ZONE_GRADE[zone.name] || 1) : (c.data.grade || 1); // 보스는 그 지역 기준 볼 값으로 (다이아 값까지는 아니게)
  const ball = BALLS.find((b) => catchChance(grade, b.tier) >= 75) || BALLS[BALLS.length - 1];
  return Math.max(c.data.baseAtk * blockValue() * (c.isBoss ? 2 : 1), Math.ceil(ball.cost / 2));
}

// ---------- 넘버로켓단 대원과의 대결 (src/rocket.js) ----------
// 대원은 직접 싸우지 않는다. 세뇌한 포켓몬을 내보내고, 그 포켓몬 머리 위의 "가짜 숫자"를 0으로 깎으면
// 포켓몬은 제 좋아하는 숫자를 되찾아 친구가 되고, 대원은 숫자를 못 세며 항복한다. 다치는 사람은 아무도 없다.
// 대원은 포켓몬 3마리를 한 대결 안에서 연달아 내보낸다: 붉은 숫자를 0으로 깨면 볼을 던질 필요 없이 바로 다음 포켓몬으로 바뀌고,
// 내 포켓몬 체력은 그대로 이어진다 (교체로 누구를 낼지 고르는 재미). 3마리를 다 이겨야 보상. 중간에 지거나 물러나면 처음부터 다시.
// 한 번 이긴 대원은 그 지역에서 이긴 것으로 기록되고(state.rockets) 다시 싸우지 않는다. 오박사 의뢰 "붉은 숫자 반응"은 아직 못 이긴 대원이 있는 지역으로만.
function raidOn(zn) { const q = state.profQuest; return !!q && q.kind === 'rocket' && !q.done && q.zone === zn; }
/** 이 지역 대원이 지금 싸우려 드나 (아직 이기지 않았다) */
function gruntActive(zn) { return !!GRUNTS[zn] && !state.rockets[zn] && !!state.conquered[zn]; } // 보스를 잡아야 나타나는 챕터 최종전
function refreshGruntFlag(z = zone) { const n = z?.grunt; if (!n) return; const show = gruntVisible(z.name); n.hidden = !show; n.mesh.visible = show; if (state.rockets[z.name]) addWhiteFlag(n.mesh); else removeWhiteFlag(n.mesh); }
/** 대원의 팀 3마리: 앞에 그 지역 포켓몬 둘(조금 약하게), 마지막에 원래 대원의 대표 포켓몬 */
function gruntTeam(zn, g) {
  const size = 3, k = 1;
  const zi = ZONE_INFO[zn] || {}, ids = zi.wild || creatureData.creatures.filter((c) => c.zone === zn).map((c) => c.id);
  const pool = [...new Set(ids)].map((id) => speciesById[id]).filter((c) => c && c.catchable && !c.boss && !c.mega && !c.unlockedBy && !c.special && !c.sleeping && c.id !== g.mon);
  const picks = [];
  while (picks.length < size - 1 && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  // 챕터 최종전: 에이스는 그 지역 보스와 비슷한 세기 (보스 체력의 90%·공격 같게, 원래 값보다 약해지지는 않는다), 앞의 둘은 에이스의 50·60%
  const B = bossFor(zn), aceHp = Math.max(g.hp, Math.round((B?.baseHp || 0) * 0.9)), aceAtk = Math.max(g.atk, B?.baseAtk || 0);
  const team = picks.map((sp, i) => ({ id: sp.id, hp: Math.round(aceHp * (0.5 + 0.1 * i) * k), atk: Math.max(2, Math.round(aceAtk * (0.75 + 0.05 * i) * k)) }));
  team.push({ id: g.mon, hp: Math.round(aceHp * k), atk: Math.round(aceAtk * k), ace: true });
  return team;
}
/** 대원의 틀린 숫자: 지역에 맞는 계산 하나를 일부러 틀리게 말한다. 아이가 바로잡으면 첫 포켓몬의 붉은 숫자가 크게 깎인다 */
function gruntQuizProblem(zn, g) {
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const lv = ZONE_LEVEL[zn]?.[0] ?? 1;
  let a, b, op, ans;
  if (lv < 8) { a = R(2, 9); b = R(1, 9); op = '+'; ans = a + b; }
  else if (lv < 16) { a = R(11, 39); b = R(2, 9); op = Math.random() < 0.5 ? '+' : '-'; ans = op === '+' ? a + b : a - b; }
  else if (lv < 26) { a = R(12, 59); b = R(11, 39); op = Math.random() < 0.6 ? '+' : '-'; if (op === '-' && b > a) [a, b] = [b, a]; ans = op === '+' ? a + b : a - b; }
  else { a = R(2, 9); b = R(2, 9); op = '×'; ans = a * b; }
  const off = [1, 2, 10, -1, -2, -10].filter((d) => ans + d > 0), claim = ans + off[Math.floor(Math.random() * off.length)];
  const third = [ans + 3, ans - 3, ans + 5, claim + 1].find((v) => v > 0 && v !== ans && v !== claim);
  const choices = [ans, claim, third].sort(() => Math.random() - 0.5);
  return { title: `🚀 ${g.name}의 틀린 숫자 바로잡기`, text: `${g.name}: "${a} ${op} ${b} = ${claim}! 내 계산 완벽하지?" — 진짜 답은?`, hint: `맞히면 ${josa(g.name, '이가')} 당황해서 첫 포켓몬의 붉은 숫자가 확 줄어! (틀려도 괜찮아)`, choices, answer: ans, explain: `${a} ${op} ${b} = ${ans}. ${josa(g.name, '은는')} 또 틀렸어!`, okTitle: '🎉 바로잡았다!' };
}
function challengeGrunt(npc) {
  const g = npc.rocket;
  if (!g || !gruntActive(zone.name) || battle.active || npc.busy || quiz.open) return;
  if (zone.creatures.some((c) => c.rocketOf === npc)) return; // 이미 내보낸 포켓몬이 밖에 서 있으면 또 부르지 않는다 (닿으면 대결이 열린다)
  let L = party.leader;
  if (!L || party.isFainted(L)) {
    const other = party.healthy()[0];
    if (!other) { say('포켓몬이 모두 기절했어… 오박사 연구소에서 치료받고 다시 오자!', { sec: 6 }); return; }
    attachLeader(other); L = other;
  }
  const z = zone;
  npc.team = gruntTeam(z.name, g); npc.teamIdx = 0; npc.weak = false;
  npc.busy = true; npc.talking = true; state.prompt = 8;
  sound.click(); input.endFrame();
  const names = npc.team.map((m) => speciesById[m.id]?.name || '?').join(' · ');
  say(`${npc.name}: ${g.taunt} (팀 ${npc.team.length}마리: ${names} — 연달아 싸워서 3마리를 모두 이기자!)`, { sec: 6, faceImg: npcFace(npc) });
  // 싸우기 전에 대원이 숫자를 틀리게 말한다 → 아이가 바로잡으면 첫 포켓몬이 약해진다
  setTimeout(() => {
    if (zone !== z || battle.active) { npc.busy = false; return; }
    quiz.askCustom(gruntQuizProblem(z.name, g)).then((res) => {
      npc.weak = res === 'ok';
      if (res === 'ok') say(`🎉 ${npc.name}: "어, 어라? 내가 틀렸다고?!" 당황해서 첫 포켓몬의 붉은 숫자가 확 줄었어!`, { sec: 5, faceImg: npcFace(npc) });
      else if (res === 'wrong') say(`${npc.name}: "거봐, 숫자는 어려운 거라고!" (정답은 ${quiz.last?.answer}) 그래도 싸워서 되돌리자!`, { sec: 5, faceImg: npcFace(npc) });
      setTimeout(() => { npc.busy = false; if (zone === z) spawnGruntMon(npc, z); }, 900);
    });
  }, 1800);
}
/** 대원 팀의 npc.teamIdx 번째 포켓몬을 (x, zz)에 만든다 */
function makeGruntMon(npc, z, x, zz) {
  const g = npc.rocket, m = npc.team[npc.teamIdx];
  const c = spawnCreature(z, m.id, x, zz, { boss: false, baseHp: m.hp, baseAtk: m.atk, ...(g.extra || {}), ...(m.ace ? {} : { swim: false }) });
  c.rocketOf = npc;
  if (npc.teamIdx === 0 && npc.weak) c.hp = Math.max(1, Math.ceil(m.hp * 0.55)); // 틀린 숫자를 바로잡았다: 첫 포켓몬은 반쯤 깎인 채로 나온다
  c.hint.visible = true;             // 붉은 가짜 숫자는 처음부터 보인다
  c.leash = 3;                       // 대원 곁을 떠나지 않는다
  addBrainwashRing(c.mesh, c.data.scale || 1);
  return c;
}
/** 대원 팀의 첫 포켓몬을 대원과 지우 사이에 내보낸다 (닿으면 3마리 연속 대결이 열린다) */
function spawnGruntMon(npc, z) {
  const m = npc.team?.[npc.teamIdx];
  if (!m || zone !== z || battle.active || !gruntActive(z.name) || z.creatures.some((c) => c.rocketOf === npc)) return;
  const pp = player.position;
  const dx = pp.x - npc.x, dz = pp.z - npc.z, d = Math.hypot(dx, dz) || 1;
  let sx = npc.x + (dx / d) * 1.5, sz = npc.z + (dz / d) * 1.5;
  if (inHole(sx, sz) || isBlocked(sx, sz) || insideObstacle(sx, sz, 0.8)) { sx = npc.x; sz = npc.z; }
  const c = makeGruntMon(npc, z, sx, sz);
  particles.cubes(z.scene, c.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)), 16, 0xe8453c);
  sound.click();
}
/** 대원 팀과의 연속 대결: 붉은 숫자를 깨면 (볼 없이) 바로 다음 포켓몬, 3마리를 다 이기면 finishGrunt */
function startGruntBattle(c, L) {
  const npc = c.rocketOf, z = zone, notes = [];
  battle.start({
    creature: c, player, scene: z.scene, member: L, onWater: !!c.swim,
    hideMeshes: chain.followers.filter((f) => !f.isLeader).map((f) => f.mesh), decor: z.world.decor,
    nextFoe: (old) => { // 붉은 숫자가 깨진 포켓몬은 제 숫자를 되찾고 돌아간다. 경험치는 한 마리마다
      notes.push(giveExp(battle.member, old));
      old.rocketOf = null; old.becomeFriend();
      if (!npc.team || npc.teamIdx >= npc.team.length - 1) return null;
      npc.teamIdx++;
      const n = makeGruntMon(npc, z, battle.stageTo.x, battle.stageTo.z);
      n.mesh.visible = false;
      return n;
    },
    onSwapOut: (old) => { z.scene.remove(old.mesh); const i = z.creatures.indexOf(old); if (i >= 0) z.creatures.splice(i, 1); },
    onWon: () => { bump('win'); finishGrunt(npc, z, notes.at(-1) || ''); },
    onLost: () => {
      const L = battle.member, cur = battle.creature;
      L.hp = 0; // 기절. 올린 스탯은 그대로
      const other = party.healthy()[0];
      if (other) { attachLeader(other); say(`${josa(party.name(L), '이가')} 기절했어… ${josa(party.name(other), '이가')} 대표로 나서! 오박사님께 가면 치료해 줘.`, { sec: 7 }); }
      else { say('포켓몬이 모두 기절했어… 눈앞이 캄캄해…', { sec: 3 }); setTimeout(() => goToLab('오박사님이 연구소로 데려왔어. 오박사님께 가까이 가서 대화 버튼을 누르면 치료해 줘!'), 900); }
      refreshHud();
      beatGrunt(cur, false);
    },
    onLeave: () => { say('괜찮아, 블록을 모아서 더 강해진 다음 다시 오자!'); refreshHud(); beatGrunt(battle.creature, false); },
  });
}
/** 대원 팀과의 대결을 지거나 물러났다: 나와 있던 포켓몬은 대원에게 돌아가고, 다시 도전하면 첫 포켓몬부터 */
function beatGrunt(c, won) {
  const npc = c?.rocketOf;
  if (!npc || won) return;
  const z = zone, g = npc.rocket;
  c.rocketOf = null;
  c.becomeFriend();
  z.scene.remove(c.mesh);
  const i = z.creatures.indexOf(c); if (i >= 0) z.creatures.splice(i, 1);
  npc.talking = false; npc.team = null;
  setTimeout(() => { if (zone === z) say(`${npc.name}: ${g.hold} (다시 도전하면 첫 포켓몬부터!)`, { sec: 6, faceImg: npcFace(npc) }); }, 2600);
}
/** 3마리를 모두 이겼다: 대원은 항복하고 그 자리에 남아 지역의 비밀을 알려 준다. 이 지역 대원은 이긴 것으로 기록 (다시 싸우지 않는다) */
function finishGrunt(npc, z, expNote = '') {
  const g = npc.rocket, team = npc.team || [], quest = raidOn(z.name) ? state.profQuest : null;
  npc.talking = false; npc.team = null;
  const blocks = g.blocks + Math.round(g.blocks * 0.5);
  state.rockets[z.name] = true;
  state.balls[g.ball] = (state.balls[g.ball] || 0) + 1;
  const won = rocketsWon(), M = battle.member || party.leader;
  if (M && M.hp >= M.maxHp / 2) state.goals.stats.rocketEasy = (state.goals.stats.rocketEasy || 0) + 1; // 스티커 "여유 있는 승리": 체력 절반 넘게 남기고
  // 소탕 작전 중간(4곳)·완료(8곳) 보상: 마스터볼 1개·2개. rocketPrize 에 받은 단계를 적어 두어 한 번씩만 (이미 4곳 넘게 이긴 옛 저장도 다음 승리 때 받는다)
  const prize = state.rocketPrize || 0, milestone = won >= ROCKET_ZONES.length && prize < 2 ? 2 : won >= 4 && prize < 1 ? 1 : 0;
  if (milestone) { state.balls.master = (state.balls.master || 0) + (milestone === 2 && prize < 1 ? 3 : milestone); state.rocketPrize = milestone; }
  setBlocks(Math.min(MAX_BLOCKS, state.blocks + blocks));
  confetti.burst(160); sound.fanfare();
  if (quest) { quest.n = quest.need; quest.done = true; setBlocks(Math.min(MAX_BLOCKS, state.blocks + quest.reward), { quiet: true }); refreshQuestRings(z); } // 머리 위 의뢰 표시를 뗀다
  refreshGruntFlag(z);
  refreshHud();
  if (shrineReady(z.name) && z.shrine && !z.shrine.shown) setTimeout(() => { if (zone === z) { revealShrine(z); queueSay(`💠 숫자를 되찾자 ${josa(shrineName(z.name), '이가')} 열렸어! 메가 포켓몬을 찾아가 보자.`, { sec: 8 }); } }, 21000); // 지역 챕터 ③
  say(`🏆 ${team.length}마리를 모두 되돌렸어! 블록 ${blocks}개와 ${BALL_BY_ID[g.ball].name} 1개!${quest ? ` 오박사 의뢰 보상 블록 ${quest.reward}개도!` : ''}${expNote}`, { sec: 8 });
  setTimeout(() => { if (zone === z) say(`${npc.name}: ${g.lose}`, { sec: 6, faceImg: npcFace(npc) }); }, 8200);
  if (milestone) setTimeout(() => { confetti.burst(milestone === 2 ? 320 : 200); sound.fanfare(); queueSay(milestone === 2
    ? `🦸 넘버로켓단 소탕 작전 완료! ${ROCKET_ZONES.length}곳을 모두 되찾았어! 오박사님이 마스터볼 2개를 보내 주셨어!`
    : `🛡 소탕 작전 절반 성공! 4/${ROCKET_ZONES.length}곳을 되찾았어. 오박사님이 마스터볼 1개를 보내 주셨어!`, { sec: 9 }); }, 24000);
  else queueSay(`🚨 소탕 작전 ${won}/${ROCKET_ZONES.length}곳 — 도감 🎯 미션 탭과 지도에서 남은 곳을 볼 수 있어!`, { sec: 6 });
  checkNewStickers();
  setTimeout(() => { if (zone === z) say(quest
    ? `🔬 붉은 숫자 반응이 사라졌어! ${z.label}의 넘버로켓단은 이긴 걸로 기록됐어. 연구소의 오박사님께 알려 드리자!`
    : `${z.label}의 넘버로켓단 ${g.chief ? '간부' : '대원'}을 이겼어! 이제 여기서는 다시 싸울 필요 없어. 항복한 그 자리에서 말을 걸면 이곳의 비밀을 알려 줄 거야!`, { sec: 9 }); }, 14500);
  autosave();
}

// ---------- 주간 순위 기록 (src/rank.js) ----------
/** 이번 주 기록 +1 (quiz | caught | boss). 주가 바뀌었으면 먼저 0으로 돌린다 */
function wkAdd(key) { checkWeek(); state.wk[key] = (state.wk[key] || 0) + 1; }
/** 주가 바뀌었으면 이번 주 기록을 0으로 (지난주 기록은 순위 화면에 보여 주려고 남긴다). announce 면 말풍선으로 알린다 */
function checkWeek(announce = true) {
  const now = weekKey();
  if (state.week === now) return false;
  if (state.week && weekScore(state.wk) > 0) { state.lastWeek = state.week; state.lastWk = { ...state.wk }; } // 0점짜리 주는 남기지 않는다
  state.week = now; state.wk = emptyWeek(); rollWeek(state.learn); // 배움 기록도 이번 주를 지난주로 넘긴다 (통산 기록·복습 빚은 그대로)
  if (announce && zone) say(`🏆 새로운 한 주가 시작됐어! ${state.lastWeek ? `지난주엔 ${weekScore(state.lastWk)}점이었어. ` : ''}이번 주 순위에 다시 도전해 보자!`, { sec: 7 });
  return true;
}
// ---------- 오늘의 미션 · 스티커 · 출석 (src/goals.js) ----------
let dayT = 5; // 처음 5초 뒤에 한 번, 그 뒤 30초마다
function dayTick(dt) {
  dayT -= dt; if (dayT > 0) return; dayT = 30;
  if (!zone || switching || !state.name) return;
  checkDay();
  checkAttend();
  takeGifts();
}
// ---------- 친구 선물 (물약·열매·넘버볼): 보내면 내 재고에서 빠지고, 받는 쪽은 30초마다·친구 탭에서 받는다 ----------
const GIFT_KINDS = [
  { id: 'potion', label: '🧪 물약', kind: 'item' }, { id: 'superPotion', label: '🧴 좋은 물약', kind: 'item' }, { id: 'revive', label: '🍒 기운의 열매', kind: 'item' }, { id: 'bronze', label: '🔴 몬스터볼', kind: 'ball' },
];
const giftStock = (g) => (g.kind === 'ball' ? state.balls[g.id] : state.items[g.id]) || 0;
async function sendGiftTo(f, g) {
  if (giftStock(g) <= 0) { say(`${g.label}이 없어. 상점에서 사거나 미션으로 모아 보자!`, { sec: 4 }); return; }
  try {
    await cloud.sendGift(f.uid, { item: g.id, n: 1 });
    if (g.kind === 'ball') state.balls[g.id]--; else state.items[g.id]--;
    sound.fanfare(); refreshHud(); autosave();
    say(`🎁 ${f.name}에게 ${g.label} 1개를 선물했어! 친구가 게임에 들어오면 받아.`, { sec: 5 });
  } catch (e) { say(`😢 선물을 못 보냈어: ${e.message}`, { sec: 5 }); }
}
let takingGifts = false;
async function takeGifts() {
  if (!cloud.user || takingGifts) return;
  takingGifts = true;
  try {
    const list = await cloud.listGifts();
    for (const gf of list) {
      const g = GIFT_KINDS.find((k) => k.id === gf.item); const n = Math.max(1, Math.min(3, gf.n | 0));
      await cloud.takeGift(gf.id);
      if (!g) continue;
      if (g.kind === 'ball') state.balls[g.id] = (state.balls[g.id] || 0) + n; else state.items[g.id] = (state.items[g.id] || 0) + n;
      sound.fanfare(); confetti.burst(80);
      queueSay(`🎁 ${josa(gf.fromName || '친구', '이가')} ${g.label} ${n}개를 선물했어! 도감 가방·넘버볼에서 봐.`, { sec: 6 });
    }
    if (list.length) { refreshHud(); autosave(); }
  } catch (e) { console.warn('[gift]', e); }
  takingGifts = false;
}
/** 오늘 처음 들어왔으면 출석 도장 + 선물 */
function checkAttend() {
  const r = stampAttend(state.attend);
  if (!r) return;
  const g = r.gift;
  let merged = null;
  if (g.blocks) merged = setBlocks(state.blocks + g.blocks, { quiet: true });
  if (g.item) state.items[g.item] = (state.items[g.item] || 0) + g.n;
  if (g.ball) state.balls[g.ball] = (state.balls[g.ball] || 0) + g.n;
  sound.fanfare(); confetti.burst(120);
  queueSay(`📅 출석 도장 ${r.streak}일째! ${r.streak > 1 ? `${r.streak}일 연속이야. ` : ''}오늘 선물: ${g.emoji} ${g.name}${merged ? ' ' + merged : ''} — 도감 🎯 미션 탭에서 도장을 볼 수 있어. 내일도 와!`, { sec: 8 });
  refreshHud(); checkNewStickers(); autosave();
}
/** 하루가 바뀌었으면 오늘의 미션을 새로 뽑는다 */
function checkDay(announce = true) {
  if (!rollDay(state.goals, state.name)) return false;
  respawnWild(); // 날이 바뀌면 잡힌 야생 포켓몬도 다시 나온다
  if (announce && zone) queueSay('🎯 새로운 하루야! 오늘의 미션이 새로 나왔고, 야생 포켓몬들도 다시 나왔어 — 도감의 "미션" 탭에서 보자!', { sec: 7 });
  return true;
}
/** 지금까지 해낸 것으로 새 스티커를 받았는지 본다 */
function checkNewStickers() {
  const got = checkStickers(state.goals, {
    caught: state.caught, rescued: state.rescued, blocks: state.blocks,
    bosses: Object.keys(state.conquered).length,
    dexCount: Object.keys(state.dex).filter((k) => state.dex[k] > 0).length,
    rockets: ROCKET_ZONES.filter((z) => state.rockets[z]).length, rocketAll: ROCKET_ZONES.length, chapters: chaptersDone(),
    stats: state.goals.stats, attendStreak: state.attend.streak, attendTotal: state.attend.total, masters: Object.keys(state.masters).length, dexAll: !!state.dexAll,
  });
  for (const st of got) { sound.fanfare(); confetti.burst(140); queueSay(`🏅 스티커를 받았어! ${st.emoji} ${st.name} — ${st.how}`, { sec: 7 }); }
  return got;
}
/** 미션 진행. 끝낸 미션마다 넘버볼을 주고, 셋 다 끝내면 하나 더 준다 */
function bump(kind, key = null, amount = 1) {
  if (!zone) return;
  checkDay();
  const done = goalAdd(state.goals, kind, key, amount);
  for (const t of done) {
    const m = MISSION_BY_ID[t.id];
    t.got = true;
    state.balls[MISSION_BALL] = (state.balls[MISSION_BALL] || 0) + 1;
    sound.fanfare(); confetti.burst(90);
    queueSay(`🎯 오늘의 미션 완료 — ${m.emoji} ${m.text(m.need)}! ${BALL_BY_ID[MISSION_BALL].name} 1개를 받았어.`, { sec: 7 });
  }
  if (done.length && allDone(state.goals) && !state.goals.bonus) {
    state.goals.bonus = true;
    state.goals.stats.daily++;
    state.balls[BONUS_BALL] = (state.balls[BONUS_BALL] || 0) + 1;
    confetti.burst(200);
    queueSay(`🏅 오늘의 미션을 셋 다 했어! ${BALL_BY_ID[BONUS_BALL].name} 1개를 더 받았어. 내일 또 하자!`, { sec: 8 });
  }
  if (done.length) refreshHud();
  checkNewStickers();
}
/** 퀴즈를 맞히거나 틀렸을 때 (연속 정답 기록) */
function quizResult(ok) {
  const st = state.goals.stats;
  if (!ok) { st.streak = 0; return; }
  st.streak++;
  st.best = Math.max(st.best || 0, st.streak);
  bump('quiz');
}

// ---------- 튜토리얼/진행 ----------
function tutorial() {
  if (state.tutorial === 0 && player.moved) { state.tutorial = 1; say('잘했어! 이번엔 스페이스(점프 버튼)로 점프해 봐!'); }
  else if (state.tutorial === 1 && player.jumped) { state.tutorial = 2; say('하얀 블록을 찾아서 주워보자! 블록 위로 걸어가면 돼.'); }
  else if (state.tutorial === 2 && state.blocks > 0) { state.tutorial = 3; say('블록을 주웠어! 왼쪽 위에 블록 수가 보여. B(도감)의 상점에서 블록으로 넘버볼과 물약을 살 수 있어.', { sec: 7 }); }
  else if (state.tutorial === 3 && state.blocks >= 3 && !state.upgradeTold) { state.upgradeTold = true; say('몬스터와 만나면 내 포켓몬이 대신 싸워! 이기면 경험치가 쌓여서 레벨이 오르고, 레벨이 오르면 체력과 공격이 세져.', { sec: 7 }); }
  else if (state.tutorial === 3 && state.caught > 0) { state.tutorial = 4; say('첫 친구다! 도감에서 대표를 바꿀 수 있어. 숫자블록 친구가 나타나면 퀴즈를 풀어 줘. 맞히면 블록을 줘!', { sec: 7 }); }
  else if (state.tutorial === 4 && state.caught >= 3 && !state.mapTold) { state.mapTold = true; say('모든 길은 포켓몬 마을에서 시작해! 북쪽 케이블카는 푸른숲(그 너머 꿀벌집), 서북쪽 붉은 바위 아치는 불의산, 북서쪽 굴은 지하동굴, 서쪽 기차역은 물의길, 동쪽 로켓은 꿈의우주. 광장의 길잡이 인하에게 물어봐. 지역마다 보스를 잡으면 정복이야!', { sec: 10 }); }
}
function conquer(zoneName) {
  state.conquered[zoneName] = true;
  zones[zoneName]?.world.setWhirlOpen?.(true); // 거북왕을 이긴 그 순간 소용돌이가 열린 모습으로 바뀐다
  const n = Object.keys(state.conquered).length;
  showZoneBanner(`${ZONE_INFO[zoneName].name} 정복!`);
  confetti.burst(220);
  const z = zones[zoneName];
  const q = state.profQuest;
  if (q && !q.done && q.kind === 'boss' && q.zone === zoneName) { q.n = q.need; q.done = true; setTimeout(() => { const merged = setBlocks(Math.min(MAX_BLOCKS, state.blocks + q.reward), { quiet: true }); say(`🔬 오박사의 의뢰 완료! 블록 ${q.reward}개를 받았어.${merged ? ' ' + merged : ''}`, { sec: 6 }); refreshHud(); }, 4000); }
  if (z && shrineReady(zoneName)) setTimeout(() => revealShrine(z), 2200); // 대원이 없거나 이미 이긴 지역: 바로 성역이 나타난다
  else if (z && SHOW_ROCKETS && GRUNTS[zoneName] && !state.rockets[zoneName]) { // 지역 챕터 ②: 보스를 조종하던 대원이 모습을 드러낸다
    refreshGruntFlag(z);
    const g = GRUNTS[zoneName];
    setTimeout(() => { sound.pickup(); queueSay(`🚨 그런데… 붉은 숫자 반응이 아직 남아 있어! ${josa(ZONE_INFO[zoneName].name, '을를')} 뒤에서 조종하던 넘버로켓단 ${josa(g.name, '이가')} 모습을 드러냈어! 숫자를 되찾으면 메가 성역이 열린대.`, { sec: 9 }); }, 2600);
  }
  if (n >= ZONE_COUNT) setTimeout(() => say('모든 지역을 정복했어! 넘버랜드의 챔피언이 됐어!', { sec: 10 }), 3000);
  refreshHud();
}

// ---------- 시작: 타이틀 → 포켓몬 고르기 → 모험 ----------
// 타이틀이 떠 있는 동안은 인트로 무대(주인공·몬스터 친구들)를 그린다
let intro = buildIntro(creatureData.creatures);
onFit = (aspect) => intro?.resize(aspect);
intro.resize(fitW / fitH);
document.body.classList.add('intro');
setTimeout(() => { if (!zones.forest) getZone('forest'); }, 300); // 타이틀이 뜬 뒤 뒤에서 푸른숲을 미리 만든다
const starterEl = document.getElementById('starter');
const starterGrid = document.getElementById('starter-grid');
function renderStarter() {
  if (starterEl.classList.contains('hidden')) return;
  starterGrid.innerHTML = '';
  for (const sp of starters) {
    const t = dex.thumbs(sp);
    const item = document.createElement('button');
    item.className = 'starter-item';
    item.style.borderColor = sp.draftShape?.color || '#ffd93d';
    const first = sp.skills?.[0];
    item.innerHTML = `
      ${t ? `<img src="${t.color}" alt="">` : ''}
      <div class="starter-name">${sp.name}${(sp.type || '노말') === trainerOf(state.trainer).type ? ' <span class="party-badge affinity">💛 찰떡</span>' : ''}</div>
      <div class="starter-stat">Lv.${STARTER_LEVEL} · ${sp.type} 속성 · ❤ 체력 ${friendStats(sp.starterHp ?? sp.baseHp, sp.starterAtk ?? sp.baseAtk).hp} · ⚔ 공격 ${friendStats(sp.starterHp ?? sp.baseHp, sp.starterAtk ?? sp.baseAtk).atk}</div>
      <div class="starter-skill">기술: ${first ? `${skillIcon(first)} ${first.name}` : '-'}${sp.skills?.[1] ? ` → ${skillIcon(sp.skills[1])} ${sp.skills[1].name}` : ''}</div>`;
    item.onclick = () => chooseStarter(sp.id);
    starterGrid.appendChild(item);
  }
}
// 게임 시작: 지역(푸른숲 또는 저장된 지역)을 준비하고 주인공을 세운다
// ---------- 지역 데우기: 게임 초반에 끊기던 문제 ----------
// 처음 보는 포켓몬·건물이 화면에 들어올 때마다 그 텍스처를 그 프레임에 GPU 로 올리고(아이패드는 JPEG 풀기까지) 셰이더도 그때 처음 만들었다.
// 지역에 들어가면 (1) 셰이더를 한 번에 미리 만들고 (renderer.compile) (2) 주인공 둘레 40m 안 텍스처는 줄을 세워 한 프레임에 몇 장씩 미리 올린다 (warmTick)
let warmQ = [];
function warmZone(z) {
  if (!z?.scene) return;
  try { renderer.compileAsync ? renderer.compileAsync(z.scene, camera).catch(() => {}) : renderer.compile(z.scene, camera); } catch (_) {} // 가능하면 화면을 멈추지 않고 (병렬 셰이더 컴파일)
  // 텍스처는 주인공 둘레 40m 안의 것만, 가까운 것부터 (지역 전체를 미리 올리면 아이폰 메모리가 빨리 찬다 — 먼 곳은 예전처럼 보일 때 올린다)
  const seen = new Set(), pp = player?.position, wp = new THREE.Vector3(), cand = [];
  z.scene.updateMatrixWorld();
  z.scene.traverse((o) => {
    if (!o.isMesh && !o.isSprite && !o.isPoints) return;
    let d = 0;
    if (pp && !o.isInstancedMesh) { o.getWorldPosition(wp); d = Math.hypot(wp.x - pp.x, wp.z - pp.z); if (d > 40) return; } // 여러 곳에 흩어진 인스턴스(나무·풀)는 늘 포함
    for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'normalMap', 'alphaMap']) { const t = m?.[k]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); cand.push({ t, d }); } }
  });
  warmQ = cand.sort((a, b) => a.d - b.d).map((c) => c.t);
}
function warmTick() {
  if (!warmQ.length) return;
  for (let k = isIOS() ? 2 : 4; k > 0 && warmQ.length; k--) { const t = warmQ.shift(); try { renderer.initTexture(t); } catch (_) {} }
}
function startGame({ zoneName = 'town', pos = null } = {}) {
  document.body.classList.remove('intro');
  intro?.dispose();
  intro = null;
  getZone('forest');
  zone = getZone(zoneName);
  setActiveTerrain(zone.terrain);
  const tr = trainerOf(state.trainer);
  player = new Player(zone.scene, { model: tr.model, height: tr.height });
  chain = new FollowChain(player);
  if (pos) player.teleport(pos.x, pos.z, pos.y ?? null);
  applyZoneEnv();
  if (state.glow) { player.lamp.distance = 30; }
  camera.position.copy(player.position).add(camOffset());
  snapCam = true;
  warmZone(zone); // 셰이더·텍스처를 미리 (게임 초반 끊김)
  showZoneBanner(zone.label);
  bgmRefresh();
  refreshHud();
  checkDay(false);                                       // 날이 바뀌었으면 오늘의 미션을 새로 (시작할 때는 말풍선 없이)
  state.goals.stats.zones[zoneName] = true; bump('zones', zoneName);
  checkNewStickers();                                    // 예전 저장에서 이어 하면 이미 해낸 몫의 스티커를 여기서 받는다
}
function chooseStarter(id) {
  starterEl.classList.add('hidden');
  if (state.admin) applyAdmin(); // 지역을 만들기 전에 열어 둬야 큰 바위 같은 것도 미리 치워진다
  startGame();
  const member = addStarter(id);
  confetti.burst(120);
  sound.fanfare();
  if (state.admin) startAdmin();
  else { const tr = trainerOf(state.trainer); say(`안녕, ${state.name}! 난 ${tr.name}야. ${party.name(member)}와 함께 가자! ${tr.emoji} ${tr.type} 포켓몬은 나와 찰떡이라 더 세게 자라. 방향키(또는 왼쪽 화면을 눌러 조이스틱)로 움직여 봐!`, { sec: 7 }); }
  autosave();
}

// ---------- 관리자 모드 (기능 테스트용) ----------
// 새로하기에서 이름을 "Admin" 으로 하면 보스를 잡지 않아도 모든 지역이 열린다.
// 도감의 "관리자" 탭에서 어느 지역이든 바로 갈 수 있고, 모든 포켓몬이 도감에 들어 있어 대표로 고를 수 있다.
const DEBUG_ADMIN = location.search.includes('debug') && location.search.includes('admin'); // 시험용: ?debug&admin
const isAdminName = () => false; // 이름 Admin 으로 관리자가 되던 기능은 껐다. 계정 프로필의 admin 이 true 인 계정(콘솔에서 켠다)만 관리자
const accountAdmin = (name) => DEBUG_ADMIN || !!(cloud.user?.admin && (name || '').trim().toLowerCase() === cloud.user.name.trim().toLowerCase());
function applyAdmin() {
  for (const n of CONQUERABLE) state.conquered[n] = true; // 정복 처리 → 동굴 입구·심해 소용돌이가 열린다
  state.megaBlocks = 30;
  state.glowBlocks = 50;
  state.glow = true;                                      // 어두운 동굴도 처음부터 밝게
  state.balls = { bronze: 30, silver: 30, gold: 30, master: 30 };
  state.tutorial = 5; state.upgradeTold = true; state.mapTold = true; // 처음 안내는 건너뛴다
}
function startAdmin() {
  setBlocks(30, { quiet: true, mission: false }); // 너무 많으면 뒤에 쌓인 블록 더미가 주인공을 가린다 (모자라면 +블록 100 버튼)
  adminGrantAll();
  showAdminPanel();
  say(`관리자 모드야, ${state.name}! 모든 지역이 열렸고 모든 포켓몬이 도감에 있어. 도감(B)의 "관리자" 탭에서 어디든 바로 갈 수 있어.`, { sec: 8 });
}
/** 관리자: 모든 포켓몬을 잡은 것처럼 도감에 넣어 대표로 고를 수 있게 한다 (이미 있는 종은 건너뛴다) */
function adminGrantAll() {
  let added = 0;
  for (const sp of creatureData.creatures) {
    if (!party.members.some((m) => m.speciesId === sp.id)) { party.add(sp.id, buildDraftMesh(sp)); added++; }
    if (!state.dex[sp.id]) state.dex[sp.id] = 1;
  }
  if (added) refreshHud();
}
/** 지역을 바로 옮기는 관리자 버튼들: 화면을 가리지 않게 도감의 "관리자" 탭 안에 넣는다 (관리자 모드에서만 탭이 보인다) */
function showAdminPanel() {
  const tab = document.querySelector('#dex-tabs button[data-tab="admin"]');
  if (tab) tab.hidden = false;
  const box = dex.adminEl;
  if (!box || box.dataset.ready) return;
  box.dataset.ready = '1';
  const title = document.createElement('div'); title.className = 'admin-title'; title.textContent = '🛠 지역 바로 가기'; box.appendChild(title);
  const row = document.createElement('div'); row.className = 'admin-row'; box.appendChild(row);
  for (const n of Object.keys(BUILDERS)) {
    const btn = document.createElement('button');
    btn.textContent = ZONE_INFO[n]?.name || n;
    btn.onclick = () => {
      if (!zone || zone.name === n || switching || battle.active) return;
      dex.hide();
      const dest = getZone(n);
      switchZone(n, dest.world.spawn, { text: `${josa(dest.label || ZONE_INFO[n]?.name || n, '으로')} 왔어!`, sec: 3 });
    };
    row.appendChild(btn);
  }
  const title2 = document.createElement('div'); title2.className = 'admin-title'; title2.textContent = '🧱 블록'; box.appendChild(title2);
  const row2 = document.createElement('div'); row2.className = 'admin-row'; box.appendChild(row2);
  const more = document.createElement('button');
  more.textContent = '+블록 100';
  more.onclick = () => { setBlocks(state.blocks + 100, { mission: false }); dex.blocksEl.textContent = `${state.blocks}`; }; // 관리자 버튼은 미션으로 세지 않는다
  row2.appendChild(more);
  const note = document.createElement('div'); note.className = 'admin-note'; note.textContent = '관리자 모드: 모든 지역이 열려 있고, 모든 포켓몬이 도감에 있어 대표로 고를 수 있어요. 메가블럭 30개, 넘버볼 각 30개로 시작해요.'; box.appendChild(note);
}
// 화면에 보이는 버전은 version.js 의 NP_VERSION 하나로 (아래 #title-version). 태블릿이 옛 파일을 캐시에 갖고 있으면 그 숫자가 그대로 남는다
const titleEl = document.getElementById('title');
const newgameEl = document.getElementById('newgame');
const continueEl = document.getElementById('continue');
const nameInput = document.getElementById('name-input');
/** 시작하기: 클라우드가 켜져 있으면 계정 모달(로그인/새 계정)로, 아니면 예전처럼 이름을 적는 화면으로 */
document.getElementById('btn-new').onclick = async () => {
  sound.ensure();
  if (cloud.enabled) {
    if (!cloud.ready) { // Firebase 가 아직 로그인 상태를 복원하는 중이면 잠깐 기다린다 (자동 로그인)
      const btn = document.getElementById('btn-new');
      btn.disabled = true; btn.textContent = '☁️ 계정 확인 중…';
      await cloud.waitReady(8000);
      btn.disabled = false; btn.textContent = '▶ 시작하기';
    }
    if (cloud.user) { startWithAccount(cloud.user); return; } // 이미 로그인돼 있으면 바로
    acctShowChoice(); acctModal.classList.remove('hidden');
    return;
  }
  titleEl.classList.add('hidden');
  nameInput.value = '';
  newgameEl.classList.remove('hidden');
  setTimeout(() => nameInput.focus(), 50);
};
function confirmName() {
  const name = (nameInput.value || '').trim().slice(0, 8) || PLAYER_NAME;
  if (loadSave(name) && !confirm(`"${name}" 이름으로 저장된 모험이 있어요. 새로 시작하면 지워집니다. 새로 시작할까요?`)) return;
  state.name = name;
  state.admin = accountAdmin(name); // 관리자 계정이면 관리자 모드로 시작한다
  newgameEl.classList.add('hidden');
  trainerEl.classList.remove('hidden');
  renderTrainers();
}
// ---------- 주인공 고르기 (src/trainers.js): 이름 → 트레이너 → 시작 포켓몬 ----------
const trainerEl = document.getElementById('trainer'), trainerGrid = document.getElementById('trainer-grid');
function renderTrainers() {
  trainerGrid.innerHTML = '';
  for (const t of TRAINERS) {
    const item = document.createElement('button');
    item.className = 'starter-item trainer-item';
    const face = hasModel(t.model) ? portrait(makeNpc({ name: t.name, model: t.model }), `trainer:${t.id}`) : null;
    item.innerHTML = `${face ? `<img src="${face}" alt="">` : `<div class="trainer-emoji">${t.emoji}</div>`}
      <div class="starter-name">${t.name}</div>
      <div class="starter-stat">${t.emoji} ${t.type} 속성과 찰떡</div>
      <div class="starter-skill">${t.desc}</div>`;
    item.onclick = () => { sound.click(); state.trainer = t.id; trainerEl.classList.add('hidden'); starterEl.classList.remove('hidden'); renderStarter(); };
    trainerGrid.appendChild(item);
  }
}
document.getElementById('btn-trainer-back').onclick = () => { trainerEl.classList.add('hidden'); newgameEl.classList.remove('hidden'); };
document.getElementById('btn-name-ok').onclick = confirmName;
nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmName(); e.stopPropagation(); });
nameInput.addEventListener('keyup', (e) => e.stopPropagation());
document.getElementById('btn-name-back').onclick = () => { newgameEl.classList.add('hidden'); titleEl.classList.remove('hidden'); };
document.getElementById('btn-continue').onclick = () => { sound.ensure(); titleEl.classList.add('hidden'); renderContinue(); continueEl.classList.remove('hidden'); };
document.getElementById('btn-continue-back').onclick = () => { continueEl.classList.add('hidden'); titleEl.classList.remove('hidden'); };
function renderContinue() {
  const list = document.getElementById('continue-list');
  const saves = listSaves();
  list.innerHTML = saves.length ? '' : '<div class="save-empty">저장된 모험이 아직 없어요. 새로하기로 시작해 봐요!</div>';
  for (const sv of saves) {
    const row = document.createElement('div');
    row.className = 'save-row';
    const leader = sv.party?.[sv.leader] ? speciesById[sv.party[sv.leader].speciesId] : null;
    const t = leader ? dex.thumbs(leader) : null;
    row.innerHTML = `
      ${t ? `<img src="${t.color}" alt="">` : '<div class="save-noimg"></div>'}
      <div class="save-info">
        <div class="save-name">${sv.name} <small class="save-when">${formatWhen(sv.savedAt)}</small></div>
        <div class="save-sub"><span>📍 ${ZONE_INFO[sv.zone]?.name || sv.zone}</span><span>🐾 ${sv.caught}마리</span><span>🏁 ${Object.keys(sv.conquered || {}).length}/${ZONE_COUNT}</span><span>🧱 ${sv.blocks}</span></div>
      </div>
      <button class="save-go">이어서 ▶</button>
      <button class="save-del" title="삭제">✕</button>`;
    const go = () => { continueEl.classList.add('hidden'); applySave(sv); };
    row.querySelector('.save-go').onclick = go;
    row.onclick = (e) => { if (!e.target.closest('button')) go(); }; // 줄 아무 데나 눌러도 이어서 (휴대폰에서 버튼이 작아도 되게)
    row.querySelector('.save-del').onclick = () => { if (confirm(`"${sv.name}"의 저장을 지울까요?`)) { deleteSave(sv.name); renderContinue(); } };
    list.appendChild(row);
  }
}

// ---------- 저장 / 불러오기 ----------
function buildSaveData() {
  return {
    v: 1, name: state.name, admin: !!state.admin, savedAt: Date.now(),
    zone: zone.name, pos: sailing ? { ...dockLanding() } : { x: +player.position.x.toFixed(1), z: +player.position.z.toFixed(1), y: +player.position.y.toFixed(1) }, // y: 동굴탑처럼 층이 겹치는 곳에서 어느 층인지 // 배 위에서 저장하면 선착장에서 다시 시작
    blocks: state.blocks, megaBlocks: state.megaBlocks, glowBlocks: state.glowBlocks, caught: state.caught, rescued: state.rescued,
    conquered: { ...state.conquered }, caughtSpots: { day: state.caughtSpots.day, list: Object.fromEntries(Object.entries(state.caughtSpots.list).map(([k, v]) => [k, [...v]])) }, dex: { ...state.dex }, bossDex: { ...state.bossDex },
    tutorial: state.tutorial, upgradeTold: !!state.upgradeTold, mapTold: !!state.mapTold, glow: state.glow,
    balls: { ...state.balls }, rockets: { ...state.rockets }, rocketPrize: state.rocketPrize || 0, shrineOpen: { ...state.shrineOpen }, chapterV: 1, duelRecord: state.duelRecord, released: { ...state.released },
    party: party.members.map((m) => ({ speciesId: m.speciesId, atk: m.atk, maxHp: m.maxHp, hp: m.hp, level: m.level, exp: m.exp || 0, lv0: m.lv0, atk0: m.atk0, hp0: m.hp0 })),
    items: { ...state.items },
    tower: { ...state.tower, chests: { ...state.tower.chests } }, attend: { ...state.attend }, masters: { ...state.masters }, dexAll: state.dexAll || null, trainer: state.trainer,
    returnTo: state.returnTo, grants: { ...(state.grants || {}) },
    carTold: !!state.carTold, flyTold: !!state.flyTold, swimTold: !!state.swimTold, lastRaidZone: state.lastRaidZone || null,
    gym: { day: state.gym.day, trained: { ...state.gym.trained } }, profQuest: state.profQuest ? { ...state.profQuest } : null, profQuests: state.profQuests || 0, shelter: [...(state.shelter || [])], shelterAt: JSON.parse(JSON.stringify(state.shelterAt || {})), stones: { ...(state.stones || {}) },
    week: state.week, wk: { ...state.wk }, lastWeek: state.lastWeek, lastWk: state.lastWk ? { ...state.lastWk } : null,
    learn: state.learn,
    goals: state.goals,
    school: state.school,
    leader: Math.max(0, party.members.findIndex((m) => party.isLeader(m))),
  };
}
const saveToastEl = document.getElementById('save-toast');
let saveToastTimer = 0;
let cloudSavedAt = 0;
function doSave(manual = false) {
  if (!zone || !player || battle.active || ride || switching) return false;
  const data = buildSaveData();
  const ok = saveGame(data);
  const toast = (text, sec) => { saveToastEl.textContent = text; saveToastEl.classList.remove('hidden'); saveToastTimer = sec; };
  if (ok && cloud.user && (manual || Date.now() - cloudSavedAt > 60000)) { // 클라우드: 수동 저장은 바로, 자동 저장은 1분에 한 번
    cloudSavedAt = Date.now();
    // 계정으로 하는 중이면 클라우드까지 올라가야 "저장 완료". 그동안은 "저장하는 중…"을 보여 주고, 끝나면 완료(또는 실패)로 바꾼다
    if (manual) toast('☁️ 저장하는 중…', 30);
    cloud.saveGame(data, cloudSummary(data)).then(() => { if (manual) toast(`✅ 저장 완료! (${state.name})`, 2.2); }).catch((e) => { console.warn('[cloud] 저장 실패', e); if (manual) toast(`이 기기에는 저장됐지만 클라우드 저장은 실패했어: ${e.message}`, 5); });
  } else if (manual) toast(ok ? `💾 저장했어! (${state.name})` : '저장할 수 없어요 (브라우저 저장 공간)', 2.2);
  if (manual) sound.click();
  return ok;
}
function autosave() { if (zone && player) { checkWeek(); doSave(false); state.autosave = 90; } }
document.getElementById('dex-save').onclick = () => { if (doSave(true)) sound.click(); }; // 저장은 도감 안에서

// ---------- 사진 모드 (src/photo.js): 도감의 📸 를 누르면 친구들과 줄 서서 찰칵 ----------
const photo = new Photo({ sound });
const photoModal = document.getElementById('photo-modal');
const photoImg = document.getElementById('photo-img');
const photoSave = document.getElementById('photo-save');
function startPhoto() {
  if (!zone || !player) return;
  if (battle.active || duelStage.active || ride || switching || evo || photo.active) { say('지금은 사진을 찍을 수 없어. 잠깐 뒤에 다시 눌러 봐!', { sec: 4 }); return; }
  dex.hide();
  photoModal.classList.add('hidden');
  document.body.classList.add('photo-mode');   // HUD·버튼을 잠깐 숨긴다 (사진에 안 나오게)
  input.enabled = false;
  const today = state.goals.day;
  if (cam.fp) { if (player.car) player.car.visible = true; else player.setShown(true); } // 1인칭이어도 사진에는 주인공이 나온다
  photo.start({
    camera, player,
    followers: chain.followers.map((f) => f.mesh).filter((m) => m && m.visible),
    groundY: (x, z) => terrainHeight(x, z),
    caption: `${state.name} · ${zone.label} · ${today}`,
    onShot: (url) => {
      state.goals.stats.photos++;
      bump('photo'); // 오늘의 미션 "사진 찍기"
      checkNewStickers();
      autosave();
      if (!url) { say('사진이 잘 안 나왔어… 다시 찍어 보자!', { sec: 4 }); return; }
      photoImg.src = url;
      photoSave.href = url;
      photoSave.download = `${state.name}_${zone.label}_${today}.png`;
      photoModal.classList.remove('hidden');
    },
    onEnd: () => { document.body.classList.remove('photo-mode'); input.enabled = true; snapCam = true; },
  });
}
document.getElementById('dex-photo').onclick = () => { sound.ensure(); startPhoto(); };
document.getElementById('photo-close').onclick = () => photoModal.classList.add('hidden');
document.getElementById('photo-again').onclick = () => { photoModal.classList.add('hidden'); startPhoto(); };

// ---------- 클라우드 계정: 이름 + 4자리 비밀번호. 진행을 클라우드에 올려 어느 기기에서든 이어 하고, 친구의 도감을 본다 (src/cloud.js) ----------
/** 친구에게 보이는 내 요약 (profiles 문서) */
function cloudSummary(d) {
  const leader = d.party?.[d.leader] ? speciesById[d.party[d.leader].speciesId] : null;
  const wk = { ...emptyWeek(), ...(d.wk || {}) }, week = d.week || weekKey();
  return { name: d.name, caught: d.caught || 0, dexCount: Object.keys(d.dex || {}).filter((id) => d.dex[id] > 0 && speciesById[id]).length, conquered: Object.keys(d.conquered || {}).length, blocks: d.blocks || 0, leaderId: leader?.id || null, leaderName: leader?.name || null, zone: d.zone || 'forest',
    week, wk, wkScore: weekScore(wk), rank: rankEntry(d.name, wk, leader?.id) }; // week/wk/wkScore 는 친구 순위, rank 는 전체 순위(leaderboard/{주}) 항목
}
const acctModal = document.getElementById('account-modal'), dexLogoutBtn = document.getElementById('dex-logout');
const titleAcct = document.getElementById('title-acct');
const acctName = document.getElementById('acct-name'), acctPin = document.getElementById('acct-pin'), acctErr = document.getElementById('acct-error');
const acctForm = document.getElementById('acct-form'), acctSigned = document.getElementById('acct-signed'), acctChoice = document.getElementById('acct-choice');
let acctMode = 'login'; // 'login' | 'signup'
function acctShowChoice() { acctChoice.classList.remove('hidden'); acctForm.classList.add('hidden'); acctError(''); }
function acctShowForm(mode) {
  acctMode = mode; acctChoice.classList.add('hidden'); acctForm.classList.remove('hidden'); acctError('');
  document.getElementById('acct-form-title').textContent = mode === 'signup' ? '새 계정: 이름과 숫자 6자리 비밀번호를 정해요 (잊지 않게 적어 두세요!)' : '기존 계정의 이름과 비밀번호를 적어요';
  document.getElementById('btn-acct-go').textContent = mode === 'signup' ? '만들기' : '로그인';
  acctPin.value = ''; setTimeout(() => acctName.focus(), 50);
}
document.getElementById('btn-acct-choose-login').onclick = () => acctShowForm('login');
document.getElementById('btn-acct-choose-signup').onclick = () => acctShowForm('signup');
document.getElementById('btn-acct-back').onclick = acctShowChoice;
const friendsTabBtn = document.querySelector('#dex-tabs button[data-tab="friends"]'), feedbackTabBtn = document.querySelector('#dex-tabs button[data-tab="feedback"]');
function acctError(msg) { acctErr.textContent = msg || ''; acctErr.classList.toggle('hidden', !msg); }
function refreshAccountUi() {
  const u = cloud.user;
  titleAcct.hidden = !(cloud.enabled && u); // 처음 화면 버튼은 시작하기 하나. 이미 로그인돼 있으면 그 아래에 누구 계정인지 작게 알려 준다
  if (u) document.getElementById('title-acct-name').textContent = u.name;
  if (u) { acctChoice.classList.add('hidden'); acctForm.classList.add('hidden'); } else acctShowChoice();
  acctSigned.classList.toggle('hidden', !u);
  if (u) document.getElementById('acct-me-name').textContent = u.name;
  friendsTabBtn.hidden = !cloud.enabled; // 친구 탭은 클라우드가 켜져 있으면 늘 보인다 (로그인 전에는 로그인 버튼)
  feedbackTabBtn.hidden = !cloud.enabled;
  document.getElementById('btn-rank').hidden = !cloud.enabled; // 처음 화면의 이번 주 순위 (로그인 없이도 본다)
  dexLogoutBtn.hidden = !u;
  // 로그인해 있으면 "시작하기" 하나가 이어서 해 준다. 로그인 전(클라우드가 꺼진 오프라인 포함)에는
  // 이 기기 저장으로 이어 갈 길이 있어야 한다 — 없으면 새로 시작하는 수밖에 없어 진행이 통째로 사라진다.
  document.getElementById('btn-continue').hidden = !!u || !listSaves().length;
  if (dex.open && dex.tab === 'friends') renderFriends();
}
cloud.onUser = () => { refreshAccountUi(); if (cloud.user) { presence.refreshT = 0; startDuelWatch(); } else { stopPresence(); stopDuelWatch(); } };
/** 계정 창 열기: 로그인 전이면 로그인/새 계정 고르기, 로그인 뒤면 내 계정(로그아웃) */
function openAccount() { acctError(''); if (!cloud.user) acctShowChoice(); acctModal.classList.remove('hidden'); }
/** 처음 화면의 "다른 계정으로": 물어보지 않고 로그아웃하고 로그인/새 계정 고르기로 (아직 게임을 시작하기 전이라 저장할 것이 없다) */
document.getElementById('title-switch').onclick = async (e) => { e.preventDefault(); sound.ensure(); try { await cloud.signOut(); } catch (err) { console.warn('[cloud] 로그아웃', err); } acctShowChoice(); acctModal.classList.remove('hidden'); };
document.getElementById('btn-acct-close').onclick = () => acctModal.classList.add('hidden');
for (const el of [acctName, acctPin]) { el.addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('btn-acct-go').click(); e.stopPropagation(); }); el.addEventListener('keyup', (e) => e.stopPropagation()); }
function acctInputs() {
  const name = acctName.value.trim(), pin = acctPin.value.trim();
  if (!validName(name)) { acctError('이름은 2~8글자, 띄어쓰기 없이 적어 주세요.'); return null; }
  if (!validPin(pin)) { acctError('비밀번호는 숫자 6자리예요.'); return null; }
  return { name, pin };
}
let acctBusy = false;
/** 로그인/가입 뒤 바로 시작: 클라우드 저장(또는 이 기기 저장)이 있으면 이어서, 없으면 그 이름으로 포켓몬 고르기 */
async function startWithAccount(u) {
  acctModal.classList.add('hidden');
  if (zone) { say(`☁️ ${u.name}로 로그인했어!`, { sec: 4 }); return; } // 게임 중 로그인: 그대로 계속
  let remote = null;
  try { remote = await cloud.loadGame(); }
  catch (e) { // 못 읽었으면 새로 시작하지 않는다: 새 게임의 자동 저장이 클라우드의 진짜 진행을 덮어쓰면 안 된다
    say(`☁️ 클라우드 저장을 못 읽었어 (${e.message}). 인터넷을 확인하고 시작하기를 다시 눌러 줘!`, { sec: 8 });
    return;
  }
  const local = loadSave(u.name);
  let d = null;
  if (remote && (!local || (remote.savedAt || 0) >= (local.savedAt || 0))) { d = remote; saveGame(remote); }
  else if (local) { d = local; cloud.saveGame(local, cloudSummary(local)).catch(() => {}); }
  titleEl.classList.add('hidden');
  if (d) { applySave(d); say(`☁️ ${u.name}의 모험을 이어서 해! (${formatWhen(d.savedAt)} 저장)`, { sec: 6 }); }
  else { state.name = u.name; state.admin = accountAdmin(u.name); starterEl.classList.remove('hidden'); renderStarter(); say(`☁️ ${u.name}, 함께 모험할 포켓몬을 골라 봐!`, { sec: 5 }); }
}
document.getElementById('btn-acct-go').onclick = async () => {
  const v = acctInputs(); if (!v || acctBusy) return; acctBusy = true; acctError('');
  try {
    const u = acctMode === 'signup' ? await cloud.signUp(v.name, v.pin) : await cloud.signIn(v.name, v.pin);
    acctPin.value = ''; await startWithAccount(u);
  } catch (e) { acctError(e.message); } finally { acctBusy = false; }
};
/** 로그아웃: 물어본 뒤 저장하고 로그아웃, 처음 화면으로 (페이지를 새로 연다) */
async function logoutAndRestart() {
  if (!confirm(`정말 로그아웃할까요?${zone ? ' 지금까지 한 것은 저장돼요.' : ''}`)) return;
  try {
    if (zone && player && !battle.active) { const data = buildSaveData(); saveGame(data); await cloud.saveGame(data, cloudSummary(data)); }
    await cloud.clearPresence();
    await cloud.signOut();
  } catch (e) { console.warn('[cloud] 로그아웃', e); }
  location.reload();
}
document.getElementById('btn-acct-logout').onclick = logoutAndRestart;
dexLogoutBtn.onclick = logoutAndRestart;
// 친구 탭: 이름으로 친구 요청 → 상대가 수락하면 서로 친구. 받은 요청은 수락/거절
let friendView = 'list'; // 친구 탭 안: 'list' 친구 목록 · 'rank' 이번 주 순위 (따로 있던 순위 탭을 여기로 옮겼다)
async function renderFriends() {
  const box = dex.friendsEl;
  const sw = `<div class="rank-switch" data-top><button data-v="list" class="${friendView === 'list' ? 'on' : ''}">👫 친구</button><button data-v="rank" class="${friendView === 'rank' ? 'on' : ''}">🏆 순위</button></div>`;
  const wire = () => box.querySelectorAll('.rank-switch[data-top] button').forEach((b) => { b.onclick = () => { if (friendView === b.dataset.v) return; sound.click(); friendView = b.dataset.v; renderFriends(); }; });
  if (friendView === 'rank') { box.innerHTML = `${sw}<div id="friend-rank"></div>`; wire(); renderRank(box.querySelector('#friend-rank'), true); return; }
  if (!cloud.user) { box.innerHTML = sw + '<div class="friend-note">☁️ 계정으로 로그인하면 어느 기기에서든 이어 하고 친구를 추가할 수 있어요.</div><div class="friend-add"><button id="btn-friend-login">☁️ 로그인 / 계정 만들기</button></div>'; box.querySelector('#btn-friend-login').onclick = openAccount; wire(); return; }
  const R = state.duelRecord;
  box.innerHTML = `${sw}<div class="friend-me">☁️ 나: ${cloud.user.name}${R.w + R.l ? ` <small class="friend-note">· ⚔ 전체 ${R.w}승 ${R.l}패</small>` : ''}</div>
    <div class="friend-add"><input id="friend-name" type="text" maxlength="8" placeholder="친구 계정 이름" autocomplete="off" /><button id="btn-friend-add">➕ 요청</button></div>
    <div id="friend-requests"></div><div id="friend-duels"></div><div id="friend-list"><div class="friend-note">불러오는 중…</div></div>`;
  const input = box.querySelector('#friend-name');
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') box.querySelector('#btn-friend-add').click(); e.stopPropagation(); }); input.addEventListener('keyup', (e) => e.stopPropagation());
  box.querySelector('#btn-friend-add').onclick = async () => {
    const n = input.value.trim(); if (!n) return;
    try { const p = await cloud.requestFriend(n); input.value = ''; say(`📨 ${p.name}에게 친구 요청을 보냈어! 수락하면 친구 목록에 나타나.`, { sec: 5 }); } catch (e) { say(`😢 ${e.message}`, { sec: 5 }); }
  };
  wire();
  renderFriendList();
}
const friendsOpen = new Set(); // 펼쳐 둔 친구 (다시 그려도 유지)
/** 친구 탭의 목록: 받은 친구 요청 → ⚔ 대결(받은 신청·진행 중·보낸 신청·결과) → 내 친구(접힌 줄, 누르면 자세히) */
async function renderFriendList() {
  const box = dex.friendsEl, list = box.querySelector('#friend-list'), reqBox = box.querySelector('#friend-requests'), duelBox = box.querySelector('#friend-duels'); if (!list) return;
  let friends = [], requests = [];
  try { [friends, requests] = await Promise.all([cloud.listFriends(), cloud.listRequests()]); } catch (e) { list.innerHTML = `<div class="friend-note">친구 목록을 못 읽었어: ${e.message}</div>`; return; }
  reqBox.innerHTML = '';
  if (requests.length) {
    reqBox.innerHTML = `<div class="friend-me">📨 받은 친구 요청 ${requests.length}개</div>`;
    for (const r of requests.sort((a, b) => (b.at || 0) - (a.at || 0))) {
      const row = document.createElement('div'); row.className = 'friend-row';
      row.innerHTML = `<div class="save-info"><div class="save-name">${r.fromName || '?'}</div><div class="save-sub">친구가 되고 싶대요${r.at ? ` · ${formatWhen(r.at)}` : ''}</div></div>
        <button class="friend-accept">✅ 수락</button><button class="friend-decline">거절</button>`;
      row.querySelector('.friend-accept').onclick = async () => { try { await cloud.acceptRequest(r.uid); presence.refreshT = 0; say(`👫 ${josa(r.fromName, '과와')} 친구가 됐어!`, { sec: 4 }); } catch (e) { say(`😢 ${e.message}`, { sec: 5 }); } renderFriendList(); };
      row.querySelector('.friend-decline').onclick = async () => { await cloud.declineRequest(r.uid); renderFriendList(); };
      reqBox.appendChild(row);
    }
  }
  renderFriendDuels(duelBox);
  if (!friends.length) { list.innerHTML = '<div class="friend-note">아직 친구가 없어요. 위에 친구 이름을 적어 요청을 보내 봐요!</div>'; return; }
  list.innerHTML = `<div class="friend-me">👫 내 친구 ${friends.length} <small class="friend-note">(누르면 자세히)</small></div>`;
  const isOn = (f) => { const p = presence.friends.get(f.uid); return p && (!p.at || Date.now() - p.at < 60000) ? p : null; }; // 접속 중이면 presence (지역 포함)
  for (const f of friends.sort((a, b) => (isOn(b) ? 1 : 0) - (isOn(a) ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0))) { // 접속 중인 친구 먼저
    const sp = f.leaderId ? speciesById[f.leaderId] : null, t = sp ? dex.thumbs(sp) : null;
    const on = isOn(f), busy = duels.list.some((x) => x.state !== 'done' && (x.players || []).includes(f.uid));
    const rec = state.duelRecord.vs[f.uid];
    const recTxt = rec && rec.w + rec.l ? `<span class="fr-rec ${rec.w > rec.l ? 'up' : rec.w < rec.l ? 'down' : ''}">⚔ ${rec.w}승 ${rec.l}패</span>` : '<span class="fr-rec none">⚔ 아직 대결 전</span>';
    const row = document.createElement('div'); row.className = 'friend-row' + (on ? ' online' : '') + (friendsOpen.has(f.uid) ? ' open' : '');
    row.innerHTML = `${t ? `<img src="${t.color}" alt="">` : '<div class="friend-noimg"></div>'}
      <div class="fr-main"><div class="fr-name">${f.name} <span class="friend-status ${on ? 'on' : 'off'}">${on ? `🟢 ${ZONE_INFO[on.zone]?.name || '접속 중'}` : '⚪'}</span></div>${recTxt}</div>
      <div class="fr-btns"><button class="friend-duel" ${busy ? 'disabled title="이미 대결 중"' : 'title="대결 신청"'}>⚔</button><button class="friend-gift" title="물약·열매·넘버볼 선물하기">🎁</button></div>
      <div class="friend-giftmenu hidden">${GIFT_KINDS.map((g) => `<button data-gift="${g.id}" ${giftStock(g) > 0 ? '' : 'disabled'}>${g.label} <small>×${giftStock(g)}</small></button>`).join('')}</div>
      <div class="friend-detail"><div>📍 ${ZONE_INFO[f.zone]?.name || '?'} · 친구 ${f.caught || 0}마리 · 도감 ${f.dexCount || 0}종 · 정복 ${f.conquered || 0}/${ZONE_COUNT} · 블록 ${f.blocks || 0}개${sp ? ` · 대표 ${sp.name}` : ''}${f.updatedAt ? `<br>🕒 마지막 저장 ${formatWhen(f.updatedAt)}` : ''}</div><button class="save-del" title="친구 삭제">✕ 친구 삭제</button></div>`;
    row.onclick = (e) => { if (e.target.closest('button')) return; row.classList.toggle('open'); if (row.classList.contains('open')) friendsOpen.add(f.uid); else friendsOpen.delete(f.uid); };
    row.querySelector('.friend-duel').onclick = () => challengeFriend(f);
    const giftMenu = row.querySelector('.friend-giftmenu');
    row.querySelector('.friend-gift').onclick = () => { sound.click(); giftMenu.classList.toggle('hidden'); };
    giftMenu.querySelectorAll('button[data-gift]').forEach((b) => { b.onclick = async () => { await sendGiftTo(f, GIFT_KINDS.find((g) => g.id === b.dataset.gift)); renderFriendList(); }; });
    row.querySelector('.save-del').onclick = async () => { if (confirm(`${josa(f.name, '을를')} 친구 목록에서 뺄까요?`)) { await cloud.removeFriend(f.uid); friendsOpen.delete(f.uid); renderFriendList(); } };
    list.appendChild(row);
  }
}
/** 친구 탭의 ⚔ 대결 묶음: 받은 신청(수락/거절) · 진행 중(대결판 열기·아레나) · 보낸 신청(취소) · 끝난 결과(지우기) */
function renderFriendDuels(box) {
  if (!box) return;
  const me = cloud.user?.uid; box.innerHTML = '';
  // 끝난 대결은 줄로 늘어놓지 않는다 — 결과는 친구 카드마다 "⚔ n승 n패"로 (state.duelRecord.vs)
  const list = [...duels.list].filter((d) => d.state !== 'done').sort((a, b) => (duelNeedsMe(b) ? 1 : 0) - (duelNeedsMe(a) ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0));
  if (!me || !list.length) return;
  box.innerHTML = '<div class="friend-me">⚔ 진행 중인 대결</div>';
  for (const d of list) {
    const side = myDuelSide(d), other = side === 'a' ? 'b' : 'a', name = d.names?.[other] || '친구', mine = duelNeedsMe(d);
    const line = document.createElement('div'); line.className = 'duel-line' + (mine ? ' mine' : '') + (d.state === 'done' ? ' done' : '');
    let sub, btns;
    if (d.state === 'pending' && d.b === me) { sub = `📨 ${josa(name, '이가')} 대결을 신청했어!`; btns = '<button class="duel-open">보기 · 수락</button><button class="duel-decline secondary">거절</button>'; }
    else if (d.state === 'pending') { sub = `⏳ ${name}의 수락을 기다리는 중`; btns = '<button class="duel-go">🏟 아레나</button><button class="duel-decline secondary">취소</button>'; }
    else if (d.state === 'ready') { sub = d.ready?.[side] ? `⏳ ${name}이(가) 아레나 자리에서 팀을 고르는 중` : `🏟 아레나 무대의 ${side === 'a' ? '파란 1P' : '빨간 2P'} 자리에서 팀을 고르고 시작!`; btns = zone?.name !== 'arena' ? '<button class="duel-go">🏟 아레나</button><button class="duel-decline secondary">취소</button>' : '<button class="duel-decline secondary">취소</button>'; }
    else if (d.state === 'active') { sub = d.turn === side ? '👉 내 차례야!' : `⏳ ${name}의 차례`; btns = `<button class="duel-open">${d.turn === side ? '⚔ 대결판 열기' : '대결판 보기'}</button>${zone?.name !== 'arena' ? '<button class="duel-go secondary">🏟 아레나</button>' : ''}`; }
    else { sub = d.winner === side ? '🏆 내가 이겼어!' : `😢 ${josa(name, '이가')} 이겼어`; btns = '<button class="duel-decline secondary">지우기</button>'; }
    line.innerHTML = `<div class="save-info"><div class="save-name">⚔ ${name}</div><div class="save-sub">${sub}</div></div>${btns}`;
    line.querySelector('.duel-open')?.addEventListener('click', () => openDuelModal(d.id));
    line.querySelector('.duel-go')?.addEventListener('click', () => { dex.hide(); goToArena(); });
    line.querySelector('.duel-decline')?.addEventListener('click', async () => { await cloud.deleteDuel(d.id); });
    box.appendChild(line);
  }
}
// ---------- 요청 탭: 아이가 개발자에게 글·목소리·사진으로 요청을 보낸다. 관리자는 관리자 탭에서 보고 답장한다 ----------
const fb = { blob: null, mime: null, rec: null, recTimer: null, chunks: [] };
/** Blob → base64 (data: 접두어 없이) */
function blobToBase64(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); }); }
/** 사진을 1024px 안, JPEG 로 줄인다 (Firestore 문서 1MB 한도 안에 들어가게) */
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const max = 1024, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [0.75, 0.6, 0.45, 0.3]) { const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (blob && blob.size <= 450000) return blob; }
  return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.25));
}
function fbSetAttachment(blob, mime) { fb.blob = blob; fb.mime = mime; renderFbPreview(); }
function renderFbPreview() {
  const box = dex.feedbackEl.querySelector('#fb-preview'); if (!box) return;
  if (!fb.blob) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  box.classList.remove('hidden');
  const url = URL.createObjectURL(fb.blob);
  box.innerHTML = fb.mime.startsWith('image/') ? `<img src="${url}" alt=""><span>📷 사진 (${Math.round(fb.blob.size / 1024)}KB)</span>` : `<audio controls src="${url}"></audio>`;
  const del = document.createElement('button'); del.className = 'save-del'; del.textContent = '✕'; del.title = '붙인 것 빼기'; del.onclick = () => fbSetAttachment(null, null);
  box.appendChild(del);
}
async function fbToggleRecord(btn) {
  if (fb.rec) { fb.rec.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { say('이 브라우저에서는 목소리 녹음이 안 돼요. 글이나 사진으로 보내 주세요.', { sec: 5 }); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (_) { say('마이크를 쓸 수 없어요. 브라우저에서 마이크 허용을 눌러 주세요.', { sec: 5 }); return; }
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
  fb.chunks = []; fb.rec = rec;
  rec.ondataavailable = (e) => { if (e.data.size) fb.chunks.push(e.data); };
  rec.onstop = () => {
    clearTimeout(fb.recTimer); fb.rec = null; stream.getTracks().forEach((t) => t.stop());
    btn.classList.remove('rec'); btn.textContent = '🎤 목소리 녹음';
    const blob = new Blob(fb.chunks, { type: rec.mimeType || mime || 'audio/webm' });
    if (blob.size > 0) fbSetAttachment(blob, blob.type.split(';')[0]);
  };
  rec.start(250);
  btn.classList.add('rec'); btn.textContent = '⏹ 녹음 끝내기 (30초까지)';
  fb.recTimer = setTimeout(() => { if (fb.rec) fb.rec.stop(); }, 30000);
}
async function renderFeedback() {
  const box = dex.feedbackEl;
  if (!cloud.user) { box.innerHTML = '<div class="friend-note">☁️ 계정으로 로그인하면 만든 사람에게 하고 싶은 말을 보낼 수 있어요.</div><div class="friend-add"><button id="btn-fb-login">☁️ 로그인 / 계정 만들기</button></div>'; box.querySelector('#btn-fb-login').onclick = openAccount; return; }
  box.innerHTML = `<div class="friend-me">📨 만든 사람에게 요청하기</div>
    <div class="friend-note">게임에 넣고 싶은 것, 고쳤으면 하는 것을 글로 적거나, 목소리로 말하거나, 종이에 쓴 걸 사진으로 찍어 보내요.</div>
    <textarea id="fb-text" maxlength="1000" placeholder="예: 리자몽이 하늘을 날았으면 좋겠어요"></textarea>
    <div class="fb-tools"><button id="fb-rec">🎤 목소리 녹음</button><button id="fb-photo">📷 사진 찍기 / 고르기</button><input id="fb-file" type="file" accept="image/*" capture="environment" hidden /></div>
    <div id="fb-preview" class="fb-preview hidden"></div>
    <button id="fb-send" class="fb-send">📨 보내기</button>
    <div id="fb-mine"><div class="friend-note">불러오는 중…</div></div>`;
  const ta = box.querySelector('#fb-text');
  ta.addEventListener('keydown', (e) => e.stopPropagation()); ta.addEventListener('keyup', (e) => e.stopPropagation());
  box.querySelector('#fb-rec').onclick = (e) => fbToggleRecord(e.currentTarget);
  const file = box.querySelector('#fb-file');
  box.querySelector('#fb-photo').onclick = () => file.click();
  file.onchange = async () => { const f = file.files?.[0]; if (!f) return; const small = await shrinkImage(f); fbSetAttachment(small, 'image/jpeg'); file.value = ''; };
  box.querySelector('#fb-send').onclick = async (e) => {
    const btn = e.currentTarget; btn.disabled = true;
    try {
      const data = fb.blob ? await blobToBase64(fb.blob) : null;
      await cloud.sendFeedback({ text: ta.value, mime: fb.blob ? fb.mime : null, data });
      ta.value = ''; fbSetAttachment(null, null);
      say('📨 보냈어! 고마워, 잘 읽어 볼게!', { sec: 5 }); confetti.burst(80);
      renderMyFeedback();
    } catch (err) { say(`😢 ${err.message}`, { sec: 5 }); } finally { btn.disabled = false; }
  };
  renderFbPreview();
  renderMyFeedback();
}
function fbItemHtml(f, admin) {
  const media = f.data && f.mime ? (f.mime.startsWith('image/') ? `<img src="data:${f.mime};base64,${f.data}" alt="">` : `<audio controls src="data:${f.mime};base64,${f.data}"></audio>`) : '';
  return `<div class="fb-meta">${admin ? `<b>${f.name}</b> · ` : ''}${formatWhen(f.at)}</div>${f.text ? `<div class="fb-body">${f.text.replace(/</g, '&lt;')}</div>` : ''}${media}${f.reply ? `<div class="fb-reply">💬 답장: ${f.reply.replace(/</g, '&lt;')}</div>` : ''}`;
}
async function renderMyFeedback() {
  const list = dex.feedbackEl.querySelector('#fb-mine'); if (!list) return;
  let mine = [];
  try { mine = await cloud.listMyFeedback(); } catch (e) { list.innerHTML = ''; return; }
  if (!mine.length) { list.innerHTML = ''; return; }
  list.innerHTML = '<div class="friend-me">📬 내가 보낸 요청</div>';
  for (const f of mine.sort((a, b) => b.at - a.at).slice(0, 20)) { const el = document.createElement('div'); el.className = 'fb-item'; el.innerHTML = fbItemHtml(f, false); list.appendChild(el); }
}
/** 관리자 탭: 받은 요청 모두 보기 + 답장 + 삭제 */
async function renderAdminFeedback() {
  const box = dex.adminEl; let sec = box.querySelector('#admin-fb');
  if (!sec) { sec = document.createElement('div'); sec.id = 'admin-fb'; box.appendChild(sec); }
  if (!cloud.user) { sec.innerHTML = ''; return; }
  sec.innerHTML = '<div class="admin-title">📨 아이들이 보낸 요청</div><div class="friend-note">불러오는 중…</div>';
  let all = [];
  try { all = await cloud.listAllFeedback(); } catch (e) { sec.innerHTML = `<div class="admin-title">📨 아이들이 보낸 요청</div><div class="friend-note">못 읽었어: ${e.message} (관리자 계정으로 로그인했는지, 규칙을 붙였는지 확인)</div>`; return; }
  sec.innerHTML = `<div class="admin-title">📨 아이들이 보낸 요청 ${all.length}개</div>`;
  if (!all.length) { sec.insertAdjacentHTML('beforeend', '<div class="friend-note">아직 없어요.</div>'); return; }
  for (const f of all) {
    const el = document.createElement('div'); el.className = 'fb-item';
    el.innerHTML = fbItemHtml(f, true) + `<div class="fb-admin"><input type="text" maxlength="300" placeholder="답장 쓰기" value="${(f.reply || '').replace(/"/g, '&quot;')}"><button class="fb-reply-btn">답장</button><button class="fb-del-btn">삭제</button></div>`;
    const input = el.querySelector('input'); input.addEventListener('keydown', (e) => e.stopPropagation()); input.addEventListener('keyup', (e) => e.stopPropagation());
    el.querySelector('.fb-reply-btn').onclick = async () => { try { await cloud.replyFeedback(f.id, input.value.trim()); say('답장했어!', { sec: 3 }); renderAdminFeedback(); } catch (e) { say(`😢 ${e.message}`, { sec: 5 }); } };
    el.querySelector('.fb-del-btn').onclick = async () => { if (confirm('이 요청을 지울까요?')) { await cloud.deleteFeedback(f.id); renderAdminFeedback(); } };
    sec.appendChild(el);
  }
}
dex.onTab = (tab) => { if (tab === 'friends') { presence.refreshT = 0; takeGifts().then(() => renderFriends()); } if (tab === 'feedback') renderFeedback(); if (tab === 'learn') renderLearn(dex.learnEl); if (tab === 'goals') renderGoals(dex.goalsEl); if (tab === 'admin' && state.admin) renderAdminFeedback(); };
// ---------- PWA: 서비스 워커(오프라인·모델 캐시·새 버전 안내)와 "홈 화면에 추가" 안내 ----------
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; // 홈 화면에서 열었나
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // 아이패드는 Mac 인 척 한다
const installBtn = document.getElementById('btn-install'), installModal = document.getElementById('install-modal');
let installPrompt = null; // 안드로이드 크롬이 주는 설치 창 (있으면 버튼으로 바로 띄운다)
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });
window.addEventListener('appinstalled', () => { installBtn.hidden = true; });
installBtn.hidden = isStandalone(); // 이미 홈 화면에서 열었으면 안내가 필요 없다
/** 기기별 홈 화면 추가 순서 (iOS 는 자동 설치 창이 없어서 손으로 하는 순서를 그림처럼 보여 준다) */
function installSteps() {
  const ua = navigator.userAgent;
  if (isIOS()) {
    const inApp = /KAKAOTALK|Line\/|Instagram|FBAN|FBAV|NAVER/i.test(ua) || (!/Safari/.test(ua) && !/CriOS|FxiOS/.test(ua));
    return [
      ...(inApp ? ['<li class="install-note">지금 열린 앱(카카오톡 등)의 창에서는 안 돼요. 오른쪽 위 메뉴에서 <b>Safari로 열기</b>를 먼저 눌러 주세요.</li>'] : []),
      '<li><b>Safari</b>로 이 게임을 열어요. (아이폰은 화면 아래, 아이패드는 화면 위에 버튼이 있어요)</li>',
      '<li><b>공유 버튼</b>(네모에서 화살표가 위로 나가는 모양)을 눌러요.</li>',
      '<li>목록을 조금 내려서 <b>"홈 화면에 추가"</b>를 눌러요.</li>',
      '<li>오른쪽 위 <b>추가</b>를 누르면 홈 화면에 넘버몬스터 아이콘이 생겨요!</li>',
    ];
  }
  if (/Android/i.test(ua)) return [
    '<li><b>크롬</b>으로 이 게임을 열어요.</li>',
    '<li>오른쪽 위 <b>⋮ 메뉴</b>를 눌러요.</li>',
    '<li><b>"홈 화면에 추가"</b> 또는 <b>"앱 설치"</b>를 누르고 <b>설치</b>를 눌러요.</li>',
    '<li class="install-note">아래에 "홈 화면에 추가" 안내가 떠 있으면 그걸 눌러도 돼요.</li>',
  ];
  return [
    '<li><b>크롬</b>이나 <b>엣지</b>로 이 게임을 열어요.</li>',
    '<li>주소창 오른쪽 끝의 <b>설치 아이콘</b>(모니터에 아래 화살표)을 눌러요.</li>',
    '<li><b>설치</b>를 누르면 앱처럼 창이 따로 열려요.</li>',
  ];
}
installBtn.onclick = async () => {
  sound.ensure();
  if (installPrompt) { // 안드로이드·데스크톱 크롬: 바로 설치 창
    installPrompt.prompt();
    const r = await installPrompt.userChoice.catch(() => null); installPrompt = null;
    if (r?.outcome === 'accepted') { installBtn.hidden = true; return; }
  }
  document.getElementById('install-steps').innerHTML = installSteps().join('');
  installModal.classList.remove('hidden');
};
document.getElementById('btn-install-close').onclick = () => installModal.classList.add('hidden');
const INSTALL_LINK = 'https://merrypapa.github.io/number-pokemon/install.html'; // 이 주소 하나만 보내면, 받은 사람 폰에 맞는 설치 방법이 나온다
document.getElementById('btn-install-copy').onclick = (e) => {
  const btn = e.currentTarget;
  const done = () => { btn.textContent = '✅ 복사했어요'; setTimeout(() => { btn.textContent = '🔗 주소 복사'; }, 2500); };
  if (navigator.clipboard) navigator.clipboard.writeText(INSTALL_LINK).then(done, () => prompt('이 주소를 복사해 주세요', INSTALL_LINK));
  else prompt('이 주소를 복사해 주세요', INSTALL_LINK);
};
// 처음 화면 아래에 버전과 업데이트 날짜 (version.js 의 NP_VERSION = 'v2026-11-01-7' → "버전 2026-11-01-7 · 업데이트 2026년 11월 1일")
{
  const v = String(self.NP_VERSION || ''), m = v.match(/^v(\d{4})-(\d{2})-(\d{2})(?:-(\d+))?$/);
  const el = document.getElementById('title-version');
  if (el) el.textContent = m ? `버전 ${v.slice(1)} · 업데이트 ${+m[1]}년 ${+m[2]}월 ${+m[3]}일` : (v ? `버전 ${v}` : '');
}
if ('serviceWorker' in navigator && !location.search.includes('nosw') && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller; // 처음 설치될 때(controller 가 없다가 생길 때)는 새로 열 필요가 없다
  const updateBar = document.getElementById('update-bar');
  const applyUpdate = (worker) => {
    updateBar.textContent = '새 버전으로 바꾸는 중…';
    if (!zone || !player) { updatingNow = true; loadingEl.classList.remove('hidden'); loadingEl.textContent = `🎁 새 버전이 나와서 다시 열어요 (저장은 그대로예요)`; } // 타이틀에서는 불러오기 숫자 대신 이유를 보여 준다
    worker.postMessage('SKIP_WAITING');
  }; // 바뀌면 아래 controllerchange 가 새로고침한다
  let pendingWorker = null, autoTimer = 0;
  const offerUpdate = (worker) => {
    pendingWorker = worker;
    if (!zone || !player) { applyUpdate(worker); return; } // 아직 게임을 시작하지 않았으면(타이틀 화면) 묻지 않고 바로 새 버전으로 — 아이가 막대를 못 눌러 옛 버전에 머무르지 않게
    updateBar.hidden = false; // 게임 중에는 막대를 보여 주고, 대결·대결 무대·탈것이 아닐 때 15초 뒤 저장하고 스스로 새 버전으로 (아이가 막대를 못 봐도 옛 버전에 머무르지 않게)
    updateBar.innerHTML = '🎁 새 버전이 나왔어요! <button id="btn-update">지금 다시 열기</button> <small>(안 누르면 잠시 뒤 저장하고 스스로 열려요)</small>';
    document.getElementById('btn-update').onclick = () => { if (zone && player) doSave(false); applyUpdate(worker); };
    clearInterval(autoTimer); let left = 15;
    autoTimer = setInterval(() => { if (battle.active || duelStage.active || ride || switching || evo) return; if (--left <= 0) { clearInterval(autoTimer); if (zone && player) doSave(false); applyUpdate(worker); } }, 1000);
  };
  // 타이틀 화면의 "🔄 업데이트 확인" 버튼: 지금 서버에 새 버전이 있는지 바로 확인한다 (홈 화면 앱은 켜 둔 채로는 스스로 확인하는 틈이 길다)
  const checkBtn = document.getElementById('btn-check-update');
  let regRef = null;
  if (checkBtn) checkBtn.onclick = async () => {
    checkBtn.disabled = true; checkBtn.textContent = '확인 중…';
    try {
      if (pendingWorker) { applyUpdate(pendingWorker); return; }
      const r = await fetch(`./version.js?t=${Date.now()}`, { cache: 'no-store' }); const txt = await r.text(); const m = txt.match(/'(v[\d-]+)'/); const latest = m ? m[1] : null;
      if (regRef) await regRef.update().catch(() => {});
      if (latest && latest !== self.NP_VERSION) { checkBtn.textContent = `새 버전 ${latest.slice(1)} 받는 중…`; setTimeout(async () => { if (pendingWorker) return; /* 새 워커가 안 온다 = 워커는 최신인데 캐시에 옛 파일이 들어 있다(전의 HTTP 캐시 버그). 앱 파일 캐시를 지우고 새로 받는다 */ checkBtn.textContent = '새 버전으로 고치는 중…'; try { for (const k of await caches.keys()) if (k.startsWith('np-shell-')) await caches.delete(k); } catch (_) { /* 못 지워도 새로고침 */ } if (zone && player) { try { doSave(false); } catch (_) { /* 그래도 새로고침 */ } } location.reload(); }, 8000); }
      else { checkBtn.textContent = '✅ 최신 버전이에요'; setTimeout(() => { checkBtn.textContent = '🔄 업데이트 확인'; checkBtn.disabled = false; }, 2500); }
    } catch (_) { checkBtn.textContent = '인터넷이 안 돼요'; setTimeout(() => { checkBtn.textContent = '🔄 업데이트 확인'; checkBtn.disabled = false; }, 2500); }
  };
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => { // sw.js 를 HTTP 캐시(깃허브 페이지 10분) 없이 늘 서버에서 확인
    regRef = reg;
    if (reg.waiting && hadController) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w); }); });
    reg.update().catch(() => {}); // 열 때마다 새 버전 확인 (이게 없으면 새 버전을 올려도 한 시간 뒤에야 알아챘다)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); }); // 홈 화면 앱을 다시 켤 때도 확인
    setInterval(() => reg.update().catch(() => {}), 5 * 60 * 1000); // 오래 켜 두어도 5분마다 새 버전을 확인 (전에는 한 시간)
  }).catch((e) => console.warn('[sw] 등록 실패', e));
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadController || reloading) return; reloading = true; if (zone && player) { try { doSave(false); } catch (_) { /* 저장 실패해도 새로고침은 한다 */ } } location.reload(); }); // 새 워커가 스스로 넘겨받으면(sw.js skipWaiting) 진행을 저장하고 새로고침
}
// ---------- 같이 놀기 1단계: 같은 지역에 있는 친구가 보인다 (src/presence.js, Realtime Database presence/{uid}) ----------
const ghosts = new Ghosts(speciesById);
ghosts.onAppear = (name) => say(`👫 ${josa(name, '이가')} 같은 지역에 있어! 손을 흔들어 봐 👋`, { sec: 5 });
const presence = { t: 0, heart: 0, last: null, friends: new Map(), watches: new Map(), refreshT: 0, emote: null, emoteAt: 0, mySprite: null, myShown: 0 };
const emoteRow = document.getElementById('hud-emote-row');
emoteRow.querySelectorAll('button.emote:not(.phrase)').forEach((b) => { b.onclick = () => sendEmote(b.textContent.trim()); });
// 💬 정해진 문장: 작은 메뉴에서 하나 고르면 감정 표현과 같은 길로 보낸다 (글자 채팅은 없다)
const phraseMenu = document.getElementById('phrase-menu');
phraseMenu.innerHTML = PHRASES.map((t) => `<button>${t}</button>`).join('');
phraseMenu.querySelectorAll('button').forEach((b) => { b.onclick = () => { sendEmote(b.textContent); phraseMenu.classList.add('hidden'); }; });
document.getElementById('btn-phrase').onclick = () => { sound.click(); phraseMenu.classList.toggle('hidden'); };
ghosts.onPhrase = (name, text) => say(`💬 ${name}: ${text}`, { sec: 4 });
/** 감정 표현: 내 머리 위에 3초 + 친구들에게 보낸다 */
function sendEmote(e) { presence.emote = e; presence.emoteAt = Date.now(); presence.myShown = presence.emoteAt; presence.t = 0; sound.click(); }
/** 매 프레임: 내 위치 올리기(0.3초마다, 움직였을 때) + 친구 유령 맞추기 */
// ---------- 체력 자연 회복: 대결 밖에서 3초마다 최대 체력의 1% (적어도 1) — 5분쯤이면 가득 (기절한 포켓몬은 안 깨어난다 — 기운의 열매·오박사·엄마·침대로) ----------
let regenT = 0;
function regenTick(dt) {
  if (battle.active || switching) return;
  regenT += dt;
  if (regenT < 3) return;
  regenT = 0;
  let changed = false;
  for (const m of party.members) if (m.hp > 0 && m.hp < m.maxHp) { m.hp = Math.min(m.maxHp, m.hp + Math.max(1, Math.round(m.maxHp * 0.01))); changed = true; }
  if (changed) refreshHud();
}
function presenceTick(dt) {
  if (!zone || !player || !cloud.presenceOn) { if (ghosts.count) ghosts.setZone(null, null); emoteRow.hidden = true; return; }
  if (ghosts.zoneName !== zone.name) ghosts.setZone(zone.scene, zone.name);
  presence.refreshT -= dt;
  if (presence.refreshT <= 0) { presence.refreshT = 300; refreshPresenceFriends(); } // 친구 목록은 5분마다 (친구 탭을 열거나 수락하면 바로) — Firestore 읽기 절약
  presence.t -= dt; presence.heart += dt;
  if (presence.t <= 0) {
    presence.t = player.moving ? 0.1 : 0.3; // 움직일 때는 초당 10번 (친구 화면에서 끊기지 않게), 가만히 있으면 0.3초
    const p = player.position;
    const d = { zone: zone.name, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), f: +player.facing.toFixed(2), vx: +player.vx.toFixed(2), vz: +player.vz.toFixed(2), l: party.leader?.speciesId || null, m: !!player.moving, r: player.running ? 1 : 0, b: sailing ? 1 : 0, tm: trainerOf(state.trainer).model, th: trainerOf(state.trainer).height, e: presence.emote, et: presence.emoteAt }; // b: 배를 타는 중 (친구 화면에서 배 위에 보이게)
    const L = presence.last;
    const changed = !L || L.zone !== d.zone || Math.hypot(L.x - d.x, L.z - d.z) > 0.05 || Math.abs(L.y - d.y) > 0.05 || L.f !== d.f || L.m !== d.m || L.et !== d.et || L.l !== d.l || Math.abs(L.vx - d.vx) > 0.2 || Math.abs(L.vz - d.vz) > 0.2;
    if (changed || presence.heart > 5) { presence.last = d; presence.heart = 0; cloud.setPresence(d).catch((e) => console.warn('[presence]', e)); } // 5초마다는 그대로라도 한 번 (살아 있다는 표시)
  }
  ghosts.sync([...presence.friends.values()]);
  ghosts.update(dt);
  emoteRow.hidden = ghosts.count === 0; // 같은 지역에 친구가 있을 때만 감정 표현 버튼
  if (presence.emote && Date.now() - presence.myShown < 3000) {
    if (presence.mySprite && presence.mySprite.userData.emote !== presence.emote) { player.group.remove(presence.mySprite); presence.mySprite = null; } // 다른 표현을 누르면 바로 바뀐다
    if (!presence.mySprite) { presence.mySprite = makeEmoteSprite(presence.emote); presence.mySprite.userData.emote = presence.emote; player.group.add(presence.mySprite); }
  }
  else if (presence.mySprite) { player.group.remove(presence.mySprite); presence.mySprite = null; }
}
async function refreshPresenceFriends() {
  let friends = [];
  try { friends = await cloud.listFriends(); } catch (_) { return; }
  const ids = new Set(friends.map((f) => f.uid));
  for (const [uid, off] of presence.watches) if (!ids.has(uid)) { off(); presence.watches.delete(uid); presence.friends.delete(uid); }
  for (const f of friends) if (!presence.watches.has(f.uid)) {
    let first = true, online = false;
    presence.watches.set(f.uid, cloud.watchPresence(f.uid, (v) => {
      const name = v?.name || f.name, where = v?.zone ? (ZONE_INFO[v.zone]?.name || v.zone) : '';
      if (v) presence.friends.set(f.uid, { ...v, uid: f.uid, name }); else presence.friends.delete(f.uid);
      // 접속 알림: 처음 볼 때 이미 접속 중이면 "접속 중", 나중에 들어오면 "접속했어", 나가면 "나갔어"
      const now = !!v && (!v.at || Date.now() - v.at < 60000);
      if (first) { first = false; if (now) { say(`👫 ${josa(name, '이가')} 지금 접속해 있어! (${where})`, { sec: 5 }); } }
      else if (now && !online) { sound.pickup(); say(`👫 ${josa(name, '이가')} 접속했어! ${where}에 있어. 만나러 가 볼까?`, { sec: 6 }); }
      else if (!now && online) say(`👋 ${josa(name, '이가')} 나갔어.`, { sec: 4 });
      online = now;
    }));
  }
}
function stopPresence() { for (const off of presence.watches.values()) off(); presence.watches.clear(); presence.friends.clear(); presence.last = null; }
window.addEventListener('pagehide', () => { cloud.clearPresence(); });
// ---------- 같이 놀기 2단계: 친구 대결 (src/duel.js, Firestore duels/{id}) ----------
const duelBadge = document.getElementById('duel-badge'); // 친구 탭 배지: 내가 할 일(받은 신청·내 차례) 수
const duels = { list: [], off: null, seen: new Map(), created: new Set() }; // seen: id → 마지막으로 본 상태 (알림은 바뀔 때만), created: 이번에 내가 신청한 대결 (수락되면 팝업)
const duelKey = (d) => `${d.state}:${d.turn}:${(d.log || []).length}:${d.ready?.a ? 1 : 0}${d.ready?.b ? 1 : 0}:${d.cur?.a || 0}${d.cur?.b || 0}`;
let duelAutoEnter = null; // 둘 다 "대결 시작"을 눌러 active 가 된 대결: 자리에 서 있으면 바로 무대로
const myDuelSide = (d) => sideOf(d, cloud.user?.uid);
const duelNeedsMe = (d) => (d.state === 'pending' && d.b === cloud.user?.uid) || (d.state === 'active' && d.turn === myDuelSide(d));
function startDuelWatch() { stopDuelWatch(); duels.off = cloud.watchDuels((list) => { duels.list = list; onDuelsChanged(); }); }
function stopDuelWatch() { duels.off?.(); duels.off = null; duels.list = []; duels.seen.clear(); duelBadge.hidden = true; }
// 대결 팝업: 신청이 오면 수락/거절/닫기, 신청한 쪽은 수락되면 "아레나로 가기". 아레나에서 친구 가까이 "대결!" 을 누르면 같은 팝업이 실시간 대결판이 된다
const duelModal = document.getElementById('duel-modal'), duelModalBody = document.getElementById('duel-modal-body');
let duelModalId = null; // 열려 있는 대결 (문서가 바뀌면 다시 그린다)
function openDuelModal(id) { duelModalId = id; renderDuelModal(); duelModal.classList.remove('hidden'); input.endFrame?.(); }
function closeDuelModal() { duelModal.classList.add('hidden'); duelModalId = null; }
document.getElementById('btn-duel-modal-close').onclick = () => { teamPick = null; if (duelStage.active) leaveDuelStage('무대에서 내려왔어. 자리에 다시 올라서면 이어서 할 수 있어!'); else closeDuelModal(); };
/** 아레나로 이동 (이미 아레나면 그대로). 대결·탈것·전환 중이면 말만 한다 */
function goToArena() {
  if (!zone || zone.name === 'arena') { say('🏟 여기가 아레나야! 친구가 오면 가까이 가서 대결! 버튼을 눌러.', { sec: 5 }); return; }
  if (battle.active || ride || switching || evo) { say('지금은 못 가. 끝나고 다시 눌러 줘!', { sec: 4 }); return; }
  closeDuelModal();
  switchZone('arena', getZone('arena').world.spawn, { text: '🏟 넘버볼 아레나! 친구가 도착하면 가까이 가서 대결! 버튼을 눌러.', sec: 7 });
}
// ----- 아레나 무대 위 3D 대결 (src/duelstage.js) -----
// 예전에는 어디에 서 있든 도감 카드로 대결했다. 이제는 무대 위 제 자리(1P·2P)에 올라가야 열리고,
// 두 포켓몬이 무대에서 마주 서서 기술을 쓸 때마다 달려들어 때린다.
const duelStage = new DuelStage({ camera, particles, sound, confetti });
let duelPlay = null; // { id, side, logSeen } — 무대에서 진행 중인 대결
/** 그 편이 설 무대 위 자리 (a = 파란 1P, b = 빨간 2P) */
const arenaSpot = (side) => (side === 'b' ? ARENA.spots.b : ARENA.spots.a);
/** 포켓몬이 설 자리: 1P·2P 표시보다 가운데로 조금 당긴다 (14m 는 너무 멀어 서로 작게 보인다) */
const monSpot = (side) => { const s = arenaSpot(side), r = ARENA.ring; return { x: r.x + (s.x - r.x) * 0.6, z: r.z + (s.z - r.z) * 0.6 }; };
/** 대결 문서에 찍힌 포켓몬의 모습 (모델이 있으면 모델로) */
function duelMonMesh(mon) {
  const sp = speciesById[mon?.speciesId];
  if (!sp) return null;
  const mesh = buildDraftMesh(sp);
  mesh.scale.setScalar(partyScale(sp));
  return mesh;
}
function enterDuelStage(d) {
  if (duelStage.active || battle.active || switching || evo || ride) return;
  const me = cloud.user?.uid, side = sideOf(d, me);
  if (!side || d.state !== 'active') return;
  const other = side === 'a' ? 'b' : 'a';
  const myMon = activeMon(d, side), theirMon = activeMon(d, other);
  const myMesh = duelMonMesh(myMon), theirMesh = duelMonMesh(theirMon);
  if (!myMesh || !theirMesh) { say('포켓몬 모습을 못 불러왔어… 도감 대결 탭에서 해 보자.', { sec: 5 }); return; }
  duelStage.start({
    scene: zone.scene,
    mySpot: monSpot(side), theirSpot: monSpot(other), stageY: 0.32,
    mine: { mesh: myMesh, name: myMon.name }, theirs: { mesh: theirMesh, name: theirMon.name },
    hide: [player.group, ...chain.followers.map((f) => f.mesh), ...[...ghosts.map.values()].flatMap((g) => [g.pet].filter(Boolean))], // 주인공·따라다니는 포켓몬·친구 유령의 대표는 무대에서 비킨다 (싸우는 둘만 보이게)
  });
  duelAutoEnter = null;
  duelPlay = { id: d.id, side, logSeen: (d.log || []).length };
  duelModalId = d.id;
  duelModal.classList.add('stage'); // 카드를 화면 아래 띠로 (무대가 보이게)
  duelModal.classList.remove('hidden');
  renderDuelModal();
  bgmRefresh();
  input.endFrame();
  say(`⚔ ${myMon.name} vs ${theirMon.name}! ${d.turn === side ? '내 차례야 — 아래에서 기술을 골라! 🔄 교체도 돼.' : '상대 차례야, 잠깐 기다리자.'}`, { sec: 6 });
}
// 무대 위 포켓몬 머리 위 체력 이름표 (맵 대결의 #battle-tag 처럼). 내용은 문서가 바뀔 때, 자리는 매 프레임
const duelTags = { mine: null, theirs: null };
function ensureDuelTags() { for (const k of ['mine', 'theirs']) if (!duelTags[k]) { const el = document.createElement('div'); el.className = `duel-tag ${k}`; el.hidden = true; document.body.appendChild(el); duelTags[k] = el; } }
function updateDuelTags(d) {
  ensureDuelTags();
  if (!duelStage.active || !duelPlay || !d) { duelTags.mine.hidden = duelTags.theirs.hidden = true; return; }
  const side = duelPlay.side, other = side === 'a' ? 'b' : 'a';
  duelTags.mine.innerHTML = duelTagHtml(d, side, ''); duelTags.theirs.innerHTML = duelTagHtml(d, other, d.names?.[other] || '친구');
}
const _tagV = new THREE.Vector3();
function placeDuelTags() {
  if (!duelTags.mine) return;
  for (const [k, mineSide] of [['mine', true], ['theirs', false]]) {
    const el = duelTags[k], p = duelStage.active && duelStage.headPos(mineSide, _tagV);
    if (!p || !el.innerHTML) { el.hidden = true; continue; }
    const v = p.project(camera);
    el.hidden = v.z >= 1;
    el.style.left = `${((v.x + 1) / 2) * window.innerWidth}px`;
    el.style.top = `${Math.max(60, ((1 - v.y) / 2) * window.innerHeight)}px`;
  }
}
function leaveDuelStage(msg) {
  if (!duelStage.active) return;
  if (duelTags.mine) duelTags.mine.hidden = duelTags.theirs.hidden = true;
  duelStage.end();
  duelPlay = null;
  duelModal.classList.remove('stage');
  closeDuelModal();
  snapCam = true; // 카메라를 주인공에게 되돌린다
  bgmRefresh();
  if (msg) say(msg, { sec: 6 });
}
const duelThumb = (id) => { const sp = speciesById[id]; return sp ? dex.thumbs(sp)?.color || null : null; };
function renderDuelModal() {
  const d = duels.list.find((x) => x.id === duelModalId), me = cloud.user?.uid;
  if (!d || !me) { closeDuelModal(); return; }
  const side = myDuelSide(d), other = side === 'a' ? 'b' : 'a', name = d.names?.[other] || '친구';
  let html;
  if (d.state === 'pending' && d.b === me) { // 받은 신청
    const rec = state.duelRecord.vs[d.a];
    html = `<div class="duel-invite"><div class="menu-title">⚔ ${josa(name, '이가')} 대결을 신청했어!</div>
      <div class="menu-sub">수락하면 넘버볼 아레나로 이동해! 무대의 내 자리(빨간 2P)에 올라서서 포켓몬 ${DUEL_TEAM}마리를 고르고 "대결 시작"을 누르면 돼. 물약은 한 대결에 ${DUEL_POTIONS}개까지 쓸 수 있어.${rec ? `<br>📊 ${name}과의 전적: ${rec.w}승 ${rec.l}패` : ''}</div>
      <div class="duel-actions"><button class="duel-accept">✅ 수락 → 아레나로!</button><button class="duel-decline">거절</button></div>
      <div class="friend-note">닫기(✕)를 누르면 나중에 도감 → 친구 탭에서 다시 볼 수 있어.</div></div>`;
  } else if (d.state === 'pending') { // 내가 보낸 신청
    html = `<div class="duel-invite"><div class="menu-title">⏳ ${name}의 수락을 기다리는 중</div><div class="menu-sub">수락하면 알려 줄게. 그동안 아레나에서 기다려도 좋아!</div>
      <div class="duel-actions"><button class="duel-go">🏟 아레나로 가기</button><button class="duel-decline">신청 취소</button></div></div>`;
  } else {
    html = (duelStage.active && duelPlay?.id === d.id ? duelStageHtml(d, me, duelThumb) : duelCardHtml(d, me, duelThumb)) + ((d.state === 'active' || d.state === 'ready') && zone?.name !== 'arena' ? '<div class="duel-actions"><button class="duel-go">🏟 아레나로 가기</button></div>' : '');
  }
  duelModalBody.innerHTML = html;
  if (duelStage.active && duelPlay?.id === d.id) { // 체력표는 공격 연출이 맞을 때 바뀌게 (새 공격이 쌓였으면 연출이 끝난 뒤)
    const wait = (duelPlay.tagAt || 0) - Date.now();
    if (wait > 0) { clearTimeout(duelPlay.tagTimer); duelPlay.tagTimer = setTimeout(() => { const cur = duels.list.find((x) => x.id === d.id); if (duelStage.active && cur) updateDuelTags(cur); }, wait); } else updateDuelTags(d);
  }
  bindDuelCard(duelModalBody, d);
}
/** 아레나 자리에서 "팀 고르고 대결 시작": 도감처럼 내 포켓몬을 보고 최대 3마리를 고른다 (누른 순서대로 1·2·3번). 고르면 readyPatch 로 팀을 넣는다 */
let teamPick = null; // { id, picked: [uid] }
function openTeamPicker(d) {
  const healthy = party.members.filter((m) => !party.isFainted(m));
  if (!healthy.length) { say('기절하지 않은 포켓몬이 있어야 대결할 수 있어! 아레나의 봄이에게 치료받자.', { sec: 5 }); return; }
  const L = party.leader;
  teamPick = { id: d.id, picked: [] };
  // 처음엔 대표 + 레벨 높은 순으로 미리 골라 둔다 (바꾸고 싶으면 눌러서 빼고 넣는다)
  const order = [...healthy].sort((a, b) => (b === L) - (a === L) || (b.level || 1) - (a.level || 1));
  teamPick.picked = order.slice(0, DUEL_TEAM).map((m) => String(m.uid));
  duelModalId = null; // 대결 문서가 바뀌어도 이 화면을 덮지 않게
  renderTeamPicker();
  duelModal.classList.remove('stage'); duelModal.classList.remove('hidden'); input.endFrame?.();
}
function renderTeamPicker() {
  if (!teamPick) return;
  const d = duels.list.find((x) => x.id === teamPick.id);
  if (!d || d.state !== 'ready') { teamPick = null; closeDuelModal(); return; }
  const other = myDuelSide(d) === 'a' ? 'b' : 'a', nm = d.names?.[other] || '친구';
  const list = [...party.members].sort((a, b) => (party.isFainted(a) - party.isFainted(b)) || (b.level || 1) - (a.level || 1));
  const cards = list.map((m) => {
    const sp = party.species(m), out = party.isFainted(m), k = teamPick.picked.indexOf(String(m.uid)), t = dex.cache.get(sp.id);
    return `<button class="tp-card${k >= 0 ? ' on' : ''}${out ? ' out' : ''}" data-uid="${m.uid}" data-sp="${sp.id}" ${out ? 'disabled' : ''}>
      ${k >= 0 ? `<span class="tp-num">${k + 1}</span>` : ''}<img ${t ? `src="${t.color}"` : ''} alt="">
      <b>${escHtml(party.name(m))}</b><small>Lv.${m.level || 1} · ${sp.type || '노말'}</small><small>${out ? '😵 기절' : `❤ ${m.hp}/${m.maxHp} · ⚔ ${m.atk}`}</small></button>`;
  }).join('');
  const n = teamPick.picked.length;
  duelModalBody.innerHTML = `<div class="team-pick"><div class="menu-title">⚔ ${nm}과의 대결 — 포켓몬 ${DUEL_TEAM}마리를 골라!</div>
    <div class="menu-sub">누른 순서대로 1번이 먼저 나가. 다시 누르면 빠져. 물약은 대결 중에 ${DUEL_POTIONS}개까지 쓸 수 있어.</div>
    <div class="tp-grid">${cards}</div>
    <div class="duel-actions"><button class="tp-go" ${n ? '' : 'disabled'}>⚔ 이 팀으로 대결 시작! (${n}/${DUEL_TEAM})</button></div></div>`;
  duelModalBody.querySelectorAll('.tp-card').forEach((b) => { b.onclick = () => {
    const u = b.dataset.uid, P = teamPick.picked, i = P.indexOf(u);
    if (i >= 0) P.splice(i, 1); else if (P.length < DUEL_TEAM) P.push(u); else { say(`${DUEL_TEAM}마리까지 고를 수 있어! 하나를 빼고 골라.`, { sec: 3 }); return; }
    sound.click(); renderTeamPicker();
  }; });
  duelModalBody.querySelector('.tp-go').onclick = async () => {
    const me = cloud.user?.uid, team = teamPick.picked.map((u) => party.members.find((m) => String(m.uid) === u)).filter((m) => m && !party.isFainted(m)).map((m) => snapshotMon(party, m));
    if (!team.length) return;
    const id = teamPick.id, theyReady = !!d.ready?.[other];
    const ok = await cloud.duelTx(id, (cur) => readyPatch(cur, me, team)).catch(() => false);
    teamPick = null; closeDuelModal();
    if (ok) { sound.fanfare(); say(theyReady ? `⚔ 둘 다 준비됐어! ${team.map((m) => m.name).join(' · ')} 출동!` : `⚔ 준비 완료! (${team.map((m) => m.name).join(' · ')}) ${josa(nm, '이가')} 자리에서 팀을 고르면 시작돼.`, { sec: 6 }); }
    else say('준비하지 못했어… 다시 눌러 줘!', { sec: 4 });
  };
  // 그림이 아직 없는 칸은 한 프레임에 몇 개씩 채운다 (130마리여도 화면이 멈추지 않게)
  const pending = [...duelModalBody.querySelectorAll('.tp-card img:not([src])')];
  const fill = () => { if (!teamPick) return; for (let k = 0; k < 3 && pending.length; k++) { const img = pending.shift(), sp = speciesById[img.parentElement.dataset.sp], t = sp && dex.thumbs(sp); if (t) img.src = t.color; } if (pending.length) requestAnimationFrame(fill); };
  if (pending.length) requestAnimationFrame(fill);
}
/** 카드 안의 버튼들 (도감 대결 탭과 팝업이 같이 쓴다) */
function bindDuelCard(box, d) {
  const me = cloud.user?.uid, id = d.id;
  box.querySelector('.duel-accept')?.addEventListener('click', async () => { // 수락하면 바로 아레나로 (팀은 무대 자리에서 고른다)
    const ok = await cloud.duelTx(id, (cur) => acceptPatch(cur, me)).catch(() => false);
    if (ok) { sound.fanfare(); closeDuelModal(); if (dex.open) dex.hide(); setTimeout(() => { goToArena(); setTimeout(() => say(`⚔ 수락했어! 무대의 빨간 2P 자리에 올라서서 포켓몬 ${DUEL_TEAM}마리를 고르고 "대결 시작"을 눌러.`, { sec: 7 }), 1800); }, 400); }
  });
  box.querySelector('.duel-potion')?.addEventListener('click', async () => {
    const ok = await cloud.duelTx(id, (cur) => potionPatch(cur, me)).catch(() => false);
    if (ok) sound.pickup(); else say('지금은 물약을 쓸 수 없어! (내 차례에, 체력이 줄었을 때, 남은 물약이 있을 때)', { sec: 3 });
  });
  box.querySelector('.duel-decline')?.addEventListener('click', async () => { await cloud.deleteDuel(id); closeDuelModal(); });
  box.querySelector('.duel-go')?.addEventListener('click', goToArena);
  box.querySelectorAll('.duel-skill').forEach((b) => b.addEventListener('click', async () => {
    const ok = await cloud.duelTx(id, (cur) => attackPatch(cur, me, +b.dataset.skill)).catch(() => false);
    if (ok) sound.hit(); else say('지금은 내 차례가 아니야!', { sec: 3 });
  }));
  box.querySelectorAll('.duel-switch').forEach((b) => b.addEventListener('click', async () => {
    const ok = await cloud.duelTx(id, (cur) => switchPatch(cur, me, +b.dataset.idx)).catch(() => false);
    if (ok) sound.throw_(); else say('지금은 교체할 수 없어! (내 차례에, 기절하지 않은 포켓몬으로만)', { sec: 3 });
  }));
}
/** 대결 문서가 바뀔 때마다: 알림(신청·내 차례), 끝난 대결 보상(각자 한 번), 오래된 대결 정리, 탭 배지 */
function onDuelsChanged() {
  const me = cloud.user?.uid; if (!me) return;
  const now = Date.now();
  for (const d of duels.list) {
    const side = myDuelSide(d), other = side === 'a' ? 'b' : 'a', name = d.names?.[other] || '친구';
    const key = duelKey(d), prev = duels.seen.get(d.id);
    if (prev !== key) {
      duels.seen.set(d.id, key);
      if (d.state === 'pending' && d.b === me && prev === undefined) { sound.pickup(); say(`⚔ ${josa(name, '이가')} 대결을 신청했어!`, { sec: 6 }); if (!battle.active && !ride && !evo) openDuelModal(d.id); }
      else if (d.state === 'ready' && d.a === me && (prev?.startsWith('pending') || (prev === undefined && duels.created.has(d.id)))) { duels.created.delete(d.id); sound.fanfare(); say(`⚔ ${josa(name, '이가')} 수락했어! 아레나 무대의 파란 1P 자리에 올라서서 포켓몬 ${DUEL_TEAM}마리를 고르고 "대결 시작"을 눌러.`, { sec: 7 }); if (!battle.active && !ride && !evo) openDuelModal(d.id); }
      else if (d.state === 'ready' && prev?.startsWith('ready') && d.ready?.[other] && !d.ready?.[side]) { sound.pickup(); say(`⚔ ${josa(name, '이가')} 팀을 고르고 기다리고 있어! 무대의 ${side === 'a' ? '파란 1P' : '빨간 2P'} 자리에서 팀을 고르고 "대결 시작"을 눌러.`, { sec: 6 }); }
      else if (d.state === 'active' && prev?.startsWith('ready')) { sound.fanfare(); duelAutoEnter = d.id; say(`⚔ 둘 다 준비됐어, 대결 시작! ${josa(d.names.a, '이가')} 먼저 공격해.`, { sec: 6 }); }
      else if (d.state === 'active' && d.a === me && (prev?.startsWith('pending') || (prev === undefined && duels.created.has(d.id)))) { duels.created.delete(d.id); sound.fanfare(); say(`⚔ ${josa(name, '이가')} 수락했어! 아레나로 가서 만나자.`, { sec: 6 }); if (!battle.active && !ride && !evo) openDuelModal(d.id); }
      else if (d.state === 'active' && d.turn === side && prev !== undefined) { sound.pickup(); if (duelModalId !== d.id) say(`⚔ ${josa(name, '과와')}의 대결, 내 차례야! ${zone?.name === 'arena' ? '친구 가까이서 대결! 버튼을' : '도감 → 대결 탭을'} 눌러.`, { sec: 6 }); }
    }
    // 무대에서 보고 있는 대결이면, 새로 쌓인 공격을 그대로 보여 준다 (달려들어 때리기)
    if (duelStage.active && duelPlay && d.id === duelPlay.id) {
      const log = d.log || [];
      let delay = 0;
      for (let i = duelPlay.logSeen; i < log.length; i++) {
        const l = log[i];
        if (l.potion) { const isMe = l.who === duelPlay.side; setTimeout(() => { if (duelStage.active) { sound.pickup(); say(`🧪 ${isMe ? '내' : name + '의'} ${josa(l.potion, '이가')} 물약으로 ❤ ${l.heal} 회복!`, { sec: 3 }); } }, delay); delay += 900; continue; }
        if (l.switch) { // 교체(직접 또는 기절해서 자동): 무대 위 포켓몬을 바꾼다
          const who = l.who, mon = teamOf(d, who).find((m) => m.name === l.switch), isMe = who === duelPlay.side;
          setTimeout(() => { if (!duelStage.active || !mon) return; const mesh = duelMonMesh(mon); if (mesh) duelStage.replace(isMe, { mesh, name: mon.name }); say(`🔄 ${isMe ? '내' : name + '의'} ${josa(mon.name, '이가')} ${l.auto ? '대신 나왔어!' : '교체로 나왔어!'}`, { sec: 4 }); }, delay);
          delay += 1200; continue;
        }
        const skill = teamOf(d, l.who).flatMap((m) => m.skills || []).find((s) => s.name === l.skill);
        setTimeout(() => { if (duelStage.active) duelStage.attack(l.who === duelPlay.side, { dmg: l.dmg, mult: l.mult, kind: skill?.kind || 'tackle' }); }, delay);
        delay += 1500;
      }
      if (delay > 0) duelPlay.tagAt = Date.now() + delay - 600; // 마지막 공격이 맞는 즈음에 체력표를 바꾼다
      duelPlay.logSeen = log.length;
      if (d.state === 'done') {
        const iWon = d.winner === duelPlay.side;
        setTimeout(() => { if (duelStage.active) duelStage.cheer(iWon); }, 1600);
        setTimeout(() => leaveDuelStage(null), 7500); // 보상 말풍선은 아래 done 처리가 띄운다
      }
    }
    if (d.state === 'done' && !d.rewarded?.[me] && !d.rewarding && !(state.duelRecord.ids || []).includes(d.id)) { // 결과 보상은 각자 한 번씩 (문서에 표시 + 내 저장에도 대결 번호를 적어 두 번 받지 않게)
      d.rewarding = true;
      const won = d.winner === side, gain = won ? DUEL_REWARD.win : DUEL_REWARD.lose, oid = d[other];
      cloud.duelTx(d.id, (cur) => (cur.rewarded?.[me] ? null : { rewarded: { ...(cur.rewarded || {}), [me]: true } })).then((ok) => {
        if (!ok || (state.duelRecord.ids || []).includes(d.id)) return;
        state.duelRecord.ids = [...(state.duelRecord.ids || []), d.id].slice(-30);
        setBlocks(Math.min(MAX_BLOCKS, state.blocks + gain)); if (won) { state.balls[DUEL_REWARD.winBall] = (state.balls[DUEL_REWARD.winBall] || 0) + 1; wkAdd('duel'); state.goals.stats.duels++; checkNewStickers(); sound.fanfare(); confetti.burst(160); }
        // 개인 전적: 모두 · 친구마다
        const R = state.duelRecord, v = R.vs[oid] || (R.vs[oid] = { n: name, w: 0, l: 0 }); v.n = String(name).slice(0, 8);
        if (won) { R.w++; v.w++; } else { R.l++; v.l++; }
        say(won ? `🏆 ${josa(name, '과와')}의 대결에서 이겼어! 블록 ${gain}개와 ${BALL_BY_ID[DUEL_REWARD.winBall].name} 1개! (전적 ${R.w}승 ${R.l}패)` : `😢 ${josa(name, '과와')}의 대결에서 졌어… 그래도 블록 ${gain}개! 포켓몬을 더 키워서 다시 도전하자. (전적 ${R.w}승 ${R.l}패)`, { sec: 8 });
        refreshHud(); autosave();
      }).catch(() => {});
    }
    if (d.state === 'done' && now - (d.updatedAt || 0) > DUEL_KEEP_MS) cloud.deleteDuel(d.id); // 일주일 지난 결과는 지운다
  }
  const n = duels.list.filter(duelNeedsMe).length;
  duelBadge.textContent = n; duelBadge.hidden = n === 0;
  if (dex.open && dex.tab === 'friends') renderFriendList();
  if (teamPick) { const t = duels.list.find((x) => x.id === teamPick.id); if (!t || t.state !== 'ready') { teamPick = null; closeDuelModal(); } }
  if (duelModalId) renderDuelModal();
}
/** 친구 탭의 ⚔ 대결: 내 대표 포켓몬의 지금 모습으로 신청 */
async function challengeFriend(f) {
  const L = party.leader;
  if (!L) { say('대표 포켓몬이 있어야 대결할 수 있어!', { sec: 4 }); return; }
  if (party.isFainted(L)) { say(`${josa(party.name(L), '은는')} 기절했어. 오박사님께 치료받고 신청하자.`, { sec: 5 }); return; }
  if (duels.list.some((x) => x.state !== 'done' && (x.players || []).includes(f.uid))) { say(`${josa(f.name, '과와')}는 이미 대결 중이야! 도감 → 대결 탭을 봐.`, { sec: 5 }); return; }
  try { const id = await cloud.createDuel(f, []); duels.created.add(id); sound.click(); say(`⚔ ${f.name}에게 대결을 신청했어! 수락하면 아레나 무대의 자리에서 포켓몬 ${DUEL_TEAM}마리를 골라 시작해.`, { sec: 6 }); } // 팀은 아레나 자리에서 고른다
  catch (e) { say(`😢 ${e.message}`, { sec: 5 }); }
}
// ---------- 주간 순위표: 도감 친구 탭의 "🏆 순위"와 처음 화면의 "이번 주 순위" 버튼이 같은 그림을 그린다 ----------
const rankModal = document.getElementById('rank-modal');
document.getElementById('btn-rank').onclick = () => { sound.ensure(); rankModal.classList.remove('hidden'); renderRank(document.getElementById('rank-modal-body'), false); };
document.getElementById('btn-rank-close').onclick = () => rankModal.classList.add('hidden');
/** 순위 그리기. inGame 이면 내 이번 주 점수 카드와 친구 순위(이름 그대로)도 넣는다. 전체 TOP 20 은 이름을 가려서 보여 준다 */
async function renderRank(el, inGame) {
  checkWeek(false); // 게임을 켜 둔 채 월요일을 넘겼을 수 있다 — 표와 내 점수가 서로 다른 주를 가리키지 않게 먼저 맞춘다
  const week = weekKey(), me = cloud.user?.uid || null;
  const thumb = (id) => { const sp = id ? speciesById[id] : null; return sp ? dex.thumbs(sp)?.color || null : null; };
  el.innerHTML = `<div class="rank-head">🏆 이번 주 순위 <span class="rank-how">(${weekRange(week)})</span></div>
    <div class="rank-how">점수 = 퀴즈 정답 ×${WEIGHTS.quiz} + 포켓몬 잡기 ×${WEIGHTS.caught} + 보스 정복 ×${WEIGHTS.boss} + 친구 대결 승리 ×${WEIGHTS.duel} · 월요일마다 새로 시작</div>
    ${inGame && zone ? `<div class="rank-mine">내 이번 주 <b>${weekScore(state.wk)}</b>점 <span>퀴즈 ${state.wk.quiz || 0} · 잡기 ${state.wk.caught || 0} · 보스 ${state.wk.boss || 0}</span>${state.lastWk ? `<span class="rank-last">지난주(${weekRange(state.lastWeek)}) ${weekScore(state.lastWk)}점</span>` : ''}</div>` : ''}
    ${inGame && me ? `<div class="rank-switch"><button data-list="all" class="on">🌍 전체 TOP ${TOP_N}</button><button data-list="friends">👫 친구 순위</button></div>` : `<div class="friend-me">🌍 전체 TOP ${TOP_N}</div>`}
    <div class="rank-list" id="rank-all"><div class="friend-note">불러오는 중…</div></div>
    ${inGame && me ? '<div class="rank-list hidden" id="rank-friends"><div class="friend-note">불러오는 중…</div></div>' : ''}`;
  // 전체 / 친구 표를 나눠 본다 (한 번에 하나만)
  el.querySelectorAll('.rank-switch button').forEach((b) => { b.onclick = () => { el.querySelectorAll('.rank-switch button').forEach((x) => x.classList.toggle('on', x === b)); el.querySelector('#rank-all').classList.toggle('hidden', b.dataset.list !== 'all'); el.querySelector('#rank-friends')?.classList.toggle('hidden', b.dataset.list !== 'friends'); }; });
  const all = el.querySelector('#rank-all');
  try {
    const entries = (await cloud.leaderboard(week)).filter((e) => (e.s || 0) > 0 || e.uid === me).map((e) => ({ ...e, name: e.n })); // 0점은 안 보이지만 나는 보인다
    renderRankRows(all, entries.sort((a, b) => (b.s || 0) - (a.s || 0)).slice(0, TOP_N), { myUid: me, thumb });
  } catch (e) { all.innerHTML = `<div class="friend-note">순위를 못 읽었어: ${e.message}</div>`; }
  const fr = el.querySelector('#rank-friends');
  if (fr) {
    try {
      const friends = await cloud.listFriends();
      const rows = friends.map((f) => ({ uid: f.uid, name: f.name, l: f.leaderId, t: f.updatedAt, ...(f.week === week ? { s: f.wkScore || weekScore(f.wk), q: f.wk?.quiz, c: f.wk?.caught, b: f.wk?.boss } : { s: 0, q: 0, c: 0, b: 0 }) }));
      if (zone) rows.push({ uid: me, name: state.name, l: party.leader?.speciesId || null, s: weekScore(state.wk), q: state.wk.quiz, c: state.wk.caught, b: state.wk.boss, t: 0 });
      renderRankRows(fr, rows, { myUid: me, thumb, empty: '아직 친구가 없어요. 친구 탭에서 친구를 추가해 봐요!' });
    } catch (e) { fr.innerHTML = `<div class="friend-note">친구 순위를 못 읽었어: ${e.message}</div>`; }
  }
}

// ---------- 배움 탭 (src/learn.js): 무엇을 잘하고 무엇을 같이 연습하면 좋은지 ----------
// 퀴즈를 풀 때마다 종류(더하기·빼기·곱하기…)별로 맞음/틀림이 쌓인다. 여기서 그걸 읽어 보여 준다.
const LEVEL_NAME = ['쉬운 숫자', '보통 숫자', '큰 숫자'];
const escHtml = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let learnWhich = 'wk';   // 'wk' 이번 주 · 'tiers' 전부
function renderLearn(el) {
  checkWeek(false);      // 게임을 켜 둔 채 월요일을 넘겼을 수 있다
  const which = learnWhich;
  const s = learnSummary(state.learn, which);
  const pct = (a) => (a === null ? '—' : `${Math.round(a * 100)}%`);
  const lastAcc = s.last && s.last.ok + s.last.no ? s.last.ok / (s.last.ok + s.last.no) : null;
  const bar = (r) => {
    const w = r.n ? Math.round((r.ok / r.n) * 100) : 0;
    return `<div class="lrn-bar"><i class="ok" style="width:${w}%"></i><i class="no" style="width:${100 - w}%"></i></div>`;
  };
  const rows = s.rows.length ? s.rows.map((r) => `<div class="lrn-row">
      <span class="lrn-name">${escHtml(r.name)}${r.owed ? ' <b class="lrn-again">🔁</b>' : ''}</span>
      ${bar(r)}
      <span class="lrn-num">${r.ok}/${r.n}</span>
      <span class="lrn-lv">${r.level === null ? escHtml(r.where) : LEVEL_NAME[r.level]}</span>
    </div>`).join('') : '<div class="friend-note">아직 푼 문제가 없어요. 숫자블록 친구를 만나 퀴즈를 풀어 보자!</div>';
  const misses = s.misses.length ? `<div class="lrn-head2">🔁 다시 풀어 볼 문제 <span class="rank-how">(최근에 아쉬웠던 것 — 그 지역에 가면 쉬운 걸로 다시 나와요)</span></div>
    ${s.misses.map((m) => `<div class="lrn-miss"><b>${escHtml(TIER_NAME[m.tier] || '')}</b> ${escHtml(m.text)} <span>정답 ${escHtml(m.answer)}</span></div>`).join('')}` : '';
  el.innerHTML = `<div class="rank-head">🌱 배움 카드 <span class="rank-how">${which === 'wk' ? `(이번 주 · ${weekRange(state.week)})` : '(지금까지 전부)'}</span></div>
    <div class="rank-switch"><button data-which="wk" class="${which === 'wk' ? 'on' : ''}">이번 주</button><button data-which="tiers" class="${which === 'tiers' ? 'on' : ''}">전부</button></div>
    <div class="rank-mine"><span>${s.total.ok + s.total.no ? `${s.total.ok + s.total.no}문제 중 <b>${s.total.ok}</b>개 맞혔어 · ${pct(s.acc)}` : '아직 푼 문제가 없어'}</span>${which === 'wk' && lastAcc !== null ? `<span class="rank-last">지난주 ${pct(lastAcc)} (${s.last.ok}/${s.last.ok + s.last.no})</span>` : ''}</div>
    ${s.best ? `<div class="lrn-tip good">👍 제일 잘하는 건 <b>${escHtml(s.best.name)}</b> (${s.best.ok}/${s.best.n})</div>` : ''}
    ${s.weak ? `<div class="lrn-tip weak">🌱 같이 연습하면 좋은 건 <b>${escHtml(s.weak.name)}</b> (${s.weak.ok}/${s.weak.n}) — ${escHtml(s.weak.where)}에서 나와요</div>` : ''}
    <div class="lrn-rows">${rows}</div>
    ${misses}
    <div class="rank-how">잘하는 종류는 숫자가 커지고, 어려워하는 종류는 작아져요. 틀린 종류에는 🔁 가 붙고, 그 지역에 다시 가면 쉬운 문제로 한 번 더 나와요.</div>`;
  el.querySelectorAll('.rank-switch button').forEach((b) => { b.onclick = () => { learnWhich = b.dataset.which; renderLearn(el); }; });
}

// ---------- 미션 탭 (src/goals.js): 오늘의 미션 셋 + 지금까지 모은 스티커 ----------
function renderGoals(el) {
  checkDay();
  const G = state.goals;
  const tasks = G.tasks.map((t) => {
    const m = MISSION_BY_ID[t.id];
    const done = t.n >= t.need, pc = Math.min(100, Math.round((t.n / t.need) * 100));
    return `<div class="goal-row${done ? ' done' : ''}">
      <span class="goal-emoji">${done ? '✅' : m.emoji}</span>
      <span class="goal-text">${escHtml(m.text(m.need))}</span>
      <div class="goal-bar"><i style="width:${pc}%"></i></div>
      <span class="goal-num">${Math.min(t.n, t.need)}/${t.need}</span>
    </div>`;
  }).join('');
  const got = stickerCount(G), nDone = G.tasks.filter((t) => t.n >= t.need).length;
  // 스티커는 받은 것만 크게, 아직 못 받은 건 ❔ 한 칸 (설명은 눌러서 펼칠 때만)
  const board = STICKERS.map((st) => {
    const on = G.stickers[st.id];
    return `<div class="stk${on ? ' on' : ''}" title="${escHtml(st.how)}"><span class="stk-face">${on ? st.emoji : '❔'}</span><span class="stk-name">${escHtml(on ? st.name : st.how)}</span></div>`;
  }).join('');
  const A = state.attend, idx = A.streak > 0 ? (A.streak - 1) % ATTEND_GIFTS.length : -1, next = ATTEND_GIFTS[(idx + 1) % ATTEND_GIFTS.length];
  const stamps = ATTEND_GIFTS.map((g, i) => `<div class="att${i <= idx ? ' on' : ''}${i === idx ? ' today' : ''}"><span class="att-day">${i + 1}일</span><span class="att-gift">${g.emoji}</span></div>`).join('');
  const q = state.profQuest;
  const quest = q ? `<div class="goal-row${q.done ? ' done' : ''}"><span class="goal-emoji">${q.done ? '✅' : '🔬'}</span><span class="goal-text">${escHtml(questText(q))}${q.done ? ' → 오박사님께!' : ''}</span><div class="goal-bar"><i style="width:${Math.min(100, Math.round((q.n / q.need) * 100))}%"></i></div><span class="goal-num">${Math.min(q.n, q.need)}/${q.need}</span></div>` : '';
  // 📖 모험 일지: 지역 챕터 8곳 — 단계마다 👑 보스 · 🚨 로켓단 · 💠 메가 (✅ 끝 / 지금 단계는 강조 / 🔒 아직 이름). 줄을 누르면 그 지역 지도로
  let rocketCard = '';
  if (SHOW_ROCKETS) {
    const N = CHAPTER_ZONES.length, done = chaptersDone(), info = chapterInfo();
    const STEP = { boss: '👑', rocket: '🚨', mega: '💠' };
    const rows = CHAPTER_ZONES.map((z) => {
      const it = info[z], st = it.step, order = ['boss', 'rocket', 'mega'], cur = order.indexOf(st), m = megaOf(z), b = bossFor(z), g = GRUNTS[z];
      const pips = order.map((k, i) => (k === 'mega' && !m) ? '' : `<span class="ch-pip${st === 'done' || i < cur ? ' on' : i === cur ? ' now' : ''}">${STEP[k]}</span>`).join('');
      const next = st === 'done' ? '🏅 완료!' : !it.ready ? (z === 'deepsea' && !state.conquered.sea ? '🔒 물의길 정복 뒤' : `🔒 Lv.${Math.max(1, (ZONE_LEVEL[z]?.[0] ?? 1) - 3)}부터`)
        : st === 'boss' ? `→ 보스 ${escHtml(b?.name || '')}` : st === 'rocket' ? `→ 로켓단 ${escHtml(g?.name || '')}` : `→ ${escHtml(m?.name || '메가 포켓몬')}`;
      return `<button class="ch-row ${st}${it.quest ? ' quest' : ''}${it.ready || st === 'done' ? '' : ' later'}" data-zone="${z}"><b>${escHtml(ZONE_INFO[z]?.name || z)}</b><span class="ch-pips">${pips}</span><span class="ch-next">${next}${it.quest ? ' <em>오박사님 의뢰!</em>' : ''}</span></button>`;
    }).join('');
    const won = rocketsWon();
    rocketCard = `<div class="rank-head">📖 모험 일지 <span class="goal-count">${done}/${N} 지역</span></div>
    <div class="goal-bar rk-bar"><i style="width:${Math.round((done / N) * 100)}%"></i></div>
    <div class="ch-rows">${rows}</div>
    <div class="goal-gift">👑 보스를 잡으면 🚨 숨어 있던 로켓단이 나타나고, 로켓단을 이기면 💠 메가 성역이 열려! (로켓단 ${won}/${ROCKET_ZONES.length} — ${won >= ROCKET_ZONES.length ? '모두 물리쳤어!' : won >= 4 ? '다 물리치면 마스터볼 2개' : '4곳이면 마스터볼 1개'})</div>`;
  }
  // 한눈에: ① 오늘 할 일(미션 셋 + 오박사 의뢰) ② 로켓단 소탕 작전 ③ 출석 도장 한 줄 ④ 스티커는 접어 둔다
  el.innerHTML = `<div class="rank-head">🎯 오늘 할 일 <span class="goal-count">${nDone}/${G.tasks.length}</span></div>
    <div class="goal-rows">${tasks}${quest}</div>
    <div class="goal-gift">${allDone(G) ? '🏅 오늘 미션 끝! 내일 새 미션이 나와요.' : `하나 끝낼 때마다 ${escHtml(BALL_BY_ID[MISSION_BALL].name)}, 셋 다 하면 ${escHtml(BALL_BY_ID[BONUS_BALL].name)} 더!`}</div>
    ${rocketCard}
    <div class="rank-head">📅 출석 <span class="goal-count">🔥 ${A.streak}일 연속</span></div>
    <div class="att-row">${stamps}</div>
    <div class="goal-gift">내일 오면 ${next.emoji} ${escHtml(next.name)}</div>
    <button class="stk-toggle" type="button">🏅 스티커 ${got} / ${STICKERS.length} <span>${goalsStickersOpen ? '접기 ▲' : '보기 ▼'}</span></button>
    <div class="stk-board${goalsStickersOpen ? '' : ' hidden'}">${board}</div>`;
  el.querySelector('.stk-toggle').onclick = () => { sound.click(); goalsStickersOpen = !goalsStickersOpen; renderGoals(el); };
  el.querySelectorAll('.ch-row').forEach((b) => { b.onclick = () => { sound.click(); dex.mapSel = b.dataset.zone; dex.setTab?.('map'); }; }); // 모험 일지 줄 → 그 지역 지도
}
let goalsStickersOpen = false;
cloud.init().then(() => refreshAccountUi()).catch((e) => console.warn('[cloud]', e));

// 한 번만 주는 보정: 저장이 잘못돼 잃어버린 것을 그 클라우드 계정에 돌려준다 (그 계정으로 불러올 때 한 번, 저장의 grants 에 표시해 다시 안 준다)
const ONE_TIME_GRANTS = [
  { id: 'jiu-dex-2026-11-06', account: '지우', fillDex: true }, // 지우: 도감을 다 채웠는데 저장 오류로 일부가 빠졌다 → 못 잡은 종을 모두 잡은 것으로
  { id: 'jiu-levels-2026-11-08', account: '지우', fixLevels: true }, // 위에서 돌려받은 포켓몬이 모두 Lv.1 이라 키우기 어려웠다 → 아직 손대지 않은 Lv.1 포켓몬을 그 종이 사는 곳의 레벨로
];
/** 그 종을 보통 만나는 레벨: 사는 지역의 야생 레벨(보스·전설·메가는 더 높게), 진화형은 진화 레벨, 행성 종은 32 */
function typicalLevel(sp) {
  const band = ZONE_LEVEL[sp.zone] || ZONE_LEVEL[sp.rareIn];
  const from = creatureData.creatures.find((c) => c.evolution?.to === sp.id || (Array.isArray(c.evolution) && c.evolution.some((e) => e.to === sp.id)));
  const evo = from && (Array.isArray(from.evolution) ? from.evolution.find((e) => e.to === sp.id) : from.evolution);
  const byZone = band ? (sp.boss || sp.unlockedBy || sp.mega ? band[1] + 3 : band[0]) : String(sp.zone || '').startsWith('p_') ? 32 : 0;
  return Math.max(byZone, evo?.level || 0) || 10; // 진화형은 적어도 진화 레벨
}
function applyOneTimeGrants(d) {
  state.grants = { ...(d.grants || {}) };
  const acct = (cloud.user?.uid && cloud.user.name || '').trim().toLowerCase();
  for (const g of ONE_TIME_GRANTS) {
    if (state.grants[g.id] || !acct || acct !== g.account.toLowerCase() || (state.name || '').trim().toLowerCase() !== acct) continue;
    let added = 0;
    if (g.fillDex) for (const sp of dex.species) {
      if (!party.members.some((m) => m.speciesId === sp.id)) { party.add(sp.id, buildDraftMesh(sp)); added++; }
      if (!(state.dex[sp.id] > 0)) { state.dex[sp.id] = 1; state.caught += 1; }
    }
    if (g.fixLevels) for (const m of party.members) { // 아직 한 번도 안 키운 Lv.1 (경험치 0) 포켓몬만 — 이미 키운 포켓몬은 그대로
      if ((m.level || 1) > 1 || (m.exp || 0) > 0 || (m.lv0 || 1) > 1) continue;
      const sp = party.species(m), to = Math.min(40, typicalLevel(sp));
      if (to > 1 && party.raiseTo(m, to)) { m.hp = m.maxHp; added++; }
    }
    state.grants[g.id] = dayKey();
    if (added) queueSay(g.fixLevels ? `⬆ 돌려받은 포켓몬 ${added}마리가 원래 사는 곳의 레벨로 올라갔어! 도감을 봐.` : `🎁 저장이 안 됐던 포켓몬 ${added}마리를 돌려받았어! 도감을 봐.`, { sec: 7 });
    refreshHud(); setTimeout(() => doSave(false), 3000); /* 지역이 준비된 뒤 저장 (클라우드에도 올라간다) */
  }
}
function applySave(d) {
  state.name = d.name;
  state.admin = accountAdmin(d.name || '') || (DEBUG_ADMIN && !!d.admin);
  Object.assign(state, { blocks: 0, megaBlocks: d.megaBlocks || 0, glowBlocks: d.glowBlocks || 0, caught: d.caught || 0, rescued: d.rescued || 0, conquered: { ...(d.conquered || {}) }, caughtCreatures: d.caughtCreatures || {}, tutorial: d.tutorial ?? 5, upgradeTold: !!d.upgradeTold, mapTold: !!d.mapTold, glow: !!d.glow });
  // 옛 저장의 보스 전용 id → 합쳐진 종 id (보스로 잡은 기록도 남긴다)
  const ALIAS = { b01: 'm01ee', b03: 'm02ee', b04: 'm05ee', hb01: 'm36', pb02: 'm18', pb05: 'm33', pb08: 'm42', pb10: 'm26', pb01: 'm07', pb04: 'm27', pb09: 'm21e', pb03: 'm34', pb06: 'm03e', pb07: 'm15', m51ee: 'hb02' };
  const BOSS_ALIAS = new Set(['b01', 'b03', 'b04', 'pb02', 'pb05', 'pb08', 'pb10']);
  for (const k of Object.keys(state.dex)) delete state.dex[k];
  for (const k of Object.keys(state.bossDex)) delete state.bossDex[k];
  for (const [k, v] of Object.entries(d.dex || {})) { const id = ALIAS[k] || k; state.dex[id] = (state.dex[id] || 0) + v; if (BOSS_ALIAS.has(k)) state.bossDex[id] = (state.bossDex[id] || 0) + v; }
  Object.assign(state.bossDex, d.bossDex || {});
  // 잡은 야생은 그날만 기억한다(날이 바뀌면 모두 다시 나온다). 옛 저장의 번호 목록(caughtCreatures)은 배치가 바뀌어 믿을 수 없으니 버린다 → 모두 다시 나온다
  state.caughtSpots = d.caughtSpots && d.caughtSpots.day === dayKey() && d.caughtSpots.list ? { day: d.caughtSpots.day, list: { ...d.caughtSpots.list } } : { day: dayKey(), list: {} };
  pendingCaught = state.caughtSpots.list;
  state.returnTo = d.returnTo || null;
  state.carTold = !!d.carTold;
  state.lastWeek = d.lastWeek || null; state.lastWk = d.lastWk ? { ...emptyWeek(), ...d.lastWk } : null;
  state.learn = loadLearn(d.learn); quiz.learn = state.learn;   // 퀴즈도 새로 읽은 기록을 보게 (참조가 바뀐다)
  state.goals = loadGoals(d.goals, d.name);                    // 오늘의 미션 · 스티커
  state.school = loadSchool(d.school);                         // 포켓몬 학교 공부·숙제
  state.week = d.week || weekKey(); state.wk = { ...emptyWeek(), ...(d.wk || {}) }; checkWeek(false); // 지난 주 기록이면 0부터 (지난주 점수는 lastWk 로 옮겨 둔다)
  refreshCarBtn();
  state.balls = { bronze: 3, silver: 0, gold: 0, master: 0, ...(d.balls || {}) };
  if (state.balls.diamond > 0) { const n = state.balls.diamond | 0; state.balls.gold = (state.balls.gold || 0) + n * 2; queueSay(`🎁 메가큐브가 없어져서 가지고 있던 메가큐브 ${n}개를 하이퍼볼 ${n * 2}개로 바꿔 줬어!`, { sec: 7 }); }
  delete state.balls.diamond; // 메가큐브는 없앴다 (옛 저장은 하이퍼볼 2개씩으로)
  state.items = { ...emptyItems(), ...(d.items || {}) };
  state.tower = { best: Math.min(TOWER_TOP, Math.max(1, (d.tower?.best | 0) || 1)), chests: { ...(d.tower?.chests || {}) } }; // 옛 94층 저장은 10층으로 맞춘다
  state.attend = loadAttend(d.attend);                          // 출석 도장
  state.masters = { ...(d.masters || {}) }; state.dexAll = d.dexAll || null; // 마스터 타이틀 · 도감 완성
  state.trainer = trainerOf(d.trainer).id; // 고른 주인공 (옛 저장은 지우)
  state.rockets = { ...(d.rockets || {}) };
  state.rocketPrize = d.rocketPrize | 0;
  state.shrineOpen = { ...(d.shrineOpen || {}) };
  if (!d.chapterV) for (const z of Object.keys(d.conquered || {})) state.shrineOpen[z] = true; // 지역 챕터 전에 정복한 곳: 성역은 이미 열려 있었다 → 그대로
  state.chapterV = 1;
  { const r = d.duelRecord || {}; state.duelRecord = { w: r.w | 0, l: r.l | 0, vs: {}, ids: Array.isArray(r.ids) ? r.ids.filter((x) => typeof x === 'string').slice(-30) : [] }; for (const [k, v] of Object.entries(r.vs || {})) if (v && typeof v === 'object') state.duelRecord.vs[k] = { n: String(v.n || '').slice(0, 8), w: v.w | 0, l: v.l | 0 }; } // 친구 대결 전적
  state.released = { ...(d.released || {}) };
  state.shelterAt = {}; for (const [k, v] of Object.entries(d.shelterAt || {})) if (v && Number.isFinite(v.x) && Number.isFinite(v.z)) state.shelterAt[k] = { x: v.x, z: v.z, w: !!v.w };
  state.stones = {}; for (const t of STONES) if ((d.stones?.[t.id] | 0) > 0) state.stones[t.id] = d.stones[t.id] | 0;
  state.shelter = Array.isArray(d.shelter) ? d.shelter.filter((x) => typeof x === 'string').slice(0, SHELTER_MAX) : []; // 예전 townPets(마을 전체에 모두)는 없앴다
  state.gym = d.gym && d.gym.trained ? { day: d.gym.day || '', trained: { ...d.gym.trained } } : { day: '', trained: {} };
  state.profQuest = d.profQuest && d.profQuest.kind ? { ...d.profQuest } : null; state.profQuests = d.profQuests | 0; state.flyTold = !!d.flyTold; state.swimTold = !!d.swimTold; state.lastRaidZone = d.lastRaidZone || null;
  if (state.profQuest?.kind === 'rocket' && d.rockets?.[state.profQuest.zone] && !state.profQuest.done) state.profQuest = null; // 이미 이긴 지역의 로켓단 의뢰(예전 "다시 나타난 대원")는 지운다 → 다음에 새 의뢰
  for (const z of Object.values(zones)) { applyPendingCaught(z); refreshGruntFlag(z); } // 타이틀 중에 미리 만든 푸른숲에도 적용
  for (const z of Object.values(zones)) for (const sp of creatureData.creatures.filter((c) => c.zone === z.name && c.unlockedBy)) if (megaUnlocked(sp)) spawnUnlocked(z, sp); // 미리 만든 지역에도 이 저장으로 열린 숨은 포켓몬(칠색조 등)을 세운다
  if (state.conquered.forest) removeBoulder();
  // 파티를 먼저 채운다 — 지역을 만들 때 야생 레벨이 대표 레벨을 본다 (wildBonus)
  const seenSpecies = new Set();
  // 게임에서 뺀 지어낸 포켓몬(구회·끼북겅·몰라용·토눈·버빨황·에스퍼·용암냥이): 파티·도감에서 빼고 한 마리에 블록 30개씩 돌려준다 (한 번)
  const REMOVED = { m43: '구회', m44: '끼북겅', m74: '몰라용', m48: '토눈', m49: '버빨황', m50: '에스퍼', m54: '용암냥이' };
  const gone = (d.party || []).filter((m) => REMOVED[m.speciesId]).map((m) => REMOVED[m.speciesId]);
  for (const id of Object.keys(REMOVED)) { delete state.dex[id]; delete state.bossDex[id]; }
  if (gone.length) setTimeout(() => { setBlocks(Math.min(MAX_BLOCKS, state.blocks + gone.length * 30), { quiet: true }); queueSay(`🧹 ${gone.join('·')}${josa(gone.at(-1), '은는').slice(-1)} 이제 넘버랜드를 떠났어. 대신 블록 ${gone.length * 30}개를 받았어!`, { sec: 8 }); refreshHud(); }, 2500);
  for (const m of d.party || []) {
    m.speciesId = ALIAS[m.speciesId] || m.speciesId;
    if (seenSpecies.has(m.speciesId)) continue; // 합쳐진 종이 둘이면 하나만
    seenSpecies.add(m.speciesId);
    const sp = speciesById[m.speciesId];
    if (!sp) continue;
    const member = party.add(m.speciesId, buildDraftMesh(sp));
    Object.assign(member, { atk: m.atk, maxHp: m.maxHp, hp: Math.min(m.hp, m.maxHp), level: m.level || 0, exp: m.exp || 0, lv0: m.lv0 ?? m.level, atk0: m.atk0 ?? m.atk, hp0: m.hp0 ?? m.maxHp });
    party.migrate(member); // 레벨이 없던 옛 저장: 공격력에서 레벨을 어림한다
  }
  const leader = party.healthy().includes(party.members[d.leader]) ? party.members[d.leader] : (party.healthy()[0] || party.members[0]);
  if (leader) party.setLeader(leader); // 대표를 미리 정해 두고(레벨 참고용), 모습은 지역이 준비된 뒤 붙인다
  // 마을을 떼어 내기 전 저장(푸른숲의 옛 마을 자리, z > 30)은 마을 광장에서 시작한다
  const oldVillage = d.zone === 'forest' && d.pos && d.pos.z > 30;
  startGame({ zoneName: oldVillage ? 'town' : BUILDERS[d.zone] ? d.zone : 'town', pos: oldVillage ? null : d.pos });
  if (leader) attachLeader(leader);
  for (const m of party.members) checkMaster(m, true); // 이미 Lv.50 인 포켓몬은 조용히 마스터
  setTimeout(() => checkDexComplete(), 4000); // 이미 다 채웠는데 축하를 못 받았으면 지금
  setBlocks(d.blocks || 0, { quiet: true, mission: false }); // 불러오기: 금빛 블록 축하도, 오늘의 미션 셈도 하지 않는다
  for (const [n, z] of Object.entries(zones)) if (shrineReady(n)) revealShrine(z, true); // 미리 만들어 둔 지역의 성역도 드러낸다
  for (const z of Object.values(zones)) refreshGruntFlag(z); // 미리 만들어 둔 지역의 대원: 저장에 맞춰 숨기거나 드러낸다
  if (state.admin) { adminGrantAll(); showAdminPanel(); }
  applyOneTimeGrants(d);
  sound.fanfare();
  say(`다시 만나서 반가워, ${state.name}! ${leader ? party.name(leader) + '와 ' : ''}모험을 이어서 하자!`, { sec: 6 });
  refreshHud();
}

if (location.search.includes('debug')) {
  window.__game = { openTeamPicker, camera, talkTo, challengeGrunt, beatGrunt, gruntActive, get flying() { return flying; }, mountFly, dismountFly, get gymPets() { return gymPets; }, get gymSpawnQ() { return gymSpawnQ; }, trainPet, profTalk, get player() { return player; }, get switching() { return switching; }, say, state, cloud, presence, ghosts, duels, get parked() { return parked; }, get goingHome() { return goingHome; }, get sailing() { return sailing; }, boardBoat, leaveBoat, landingSpot, renderLearn, zones, getZone, setBlocks, input, renderer, switchZone, startRide, startUfoRide, openPlanetPopup, vehiclesHere, spawnRescue, get zone() { return zone; }, get ride() { return ride; }, battle, bgm, duelStage, duels, cam, dex, party, quiz, study, towerTick, addStarter, attachLeader, evolveMember, conquer, doSave, applySave, listSaves, buildSaveData, showLevelUp };
}

// ---------- 루프 ----------
const clock = new THREE.Clock();
let prevBattle = false;
let lakeTold = false; // 마을 호수에 처음 들어갔을 때 한 번 알려 준다 (켤 때마다)
let whirlToldAt = 0; // 잠긴 소용돌이를 마지막으로 알려 준 때 (다른 안내에 막히지 않게 따로 센다)
let bgmInBattle = false; // 대결이 시작·끝날 때 곡을 바꾼다 (대결 → 대결곡/보스곡, 끝나면 지역 곡)
function frame() {
  state.frames++;
  if (player && (state.frames % 12) === 0 && (zone?.name === 'forest' || zone?.name === 'cave')) ambient.setWater(1 - (zone.name === 'forest' ? streamDist : riverDist)(player.position.x, player.position.z) / 24); // 개울·지하 강에 가까울수록 물소리
  fitRenderer();
  warmTick();
  const fighting = battle.active || duelStage.active;
  if (fighting !== bgmInBattle) { bgmInBattle = fighting; bgmRefresh(); }
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (intro || !zone) {
    intro?.update(dt);
    if (intro) renderer.render(intro.scene, intro.camera);
    input.endFrame();
    requestAnimationFrame(frame);
    return;
  }
  if (saveToastTimer > 0) { saveToastTimer -= dt; if (saveToastTimer <= 0) saveToastEl.classList.add('hidden'); }
  dayTick(dt); // 하루가 바뀌었나 (미션 새로 뽑기 · 출석 도장) — 게임을 켜 둔 채 자정을 넘겨도
  regenTick(dt); // 체력 자연 회복
  presenceTick(dt); // 같이 놀기: 내 위치 올리기 + 같은 지역 친구 유령 (진화 연출·대결 중에도 친구는 보인다)
  towerTick(); // 동굴탑: 지금 층 근처의 포켓몬만 세운다

  if (evo) { // 진화 연출 중에는 그것만 그린다
    updateEvolution(dt);
    updateCtxButton();
    zone.world.animate?.(t);
    tickFx(t);
    zone.shrine?.animate(t, dt);
    particles.update(dt); confetti.update(dt);
    if (msgTimer > 0) { msgTimer -= dt; if (msgTimer <= 0) msgEl.classList.add('hidden'); }
    renderer.render(zone.scene, camera);
    input.endFrame();
    requestAnimationFrame(frame);
    return;
  }
  ctxAction = null; // 이번 프레임에 할 수 있는 일은 아래 탐험 코드가 다시 채운다
  if (input.wasPressed('dex') && !battle.active && !quiz.open && !study.open && !ride) dex.toggle(state.dex);
  if (input.wasPressed('car') && carAllowed() && !battle.active && !quiz.open && !dex.open && !ride && !switching) toggleCar();
  if (dex.open) {
    if (input.wasPressed('cancel')) dex.hide();
  } else if (quiz.open) {
    if (input.wasPressed('cancel')) quiz.finish('skip'); // 답을 고른 뒤라면 그 결과로 닫힌다
  } else if (study.open) { // 학교 자리에 앉아 공부하는 동안은 멈춘다
    if (input.wasPressed('cancel')) study.back();
  } else if (planetOpen) { // 행성 고르기 팝업이 떠 있는 동안은 멈춘다
    if (input.wasPressed('cancel')) closePlanetPopup();
  } else if (battle.active) {
    battle.update(dt);
    chestHint.classList.add('hidden');
  } else if (duelStage.active) {
    duelStage.update(dt); placeDuelTags();
    chestHint.classList.add('hidden');
    if (input.wasPressed('cancel')) leaveDuelStage('무대에서 내려왔어. 자리에 다시 올라서면 이어서 할 수 있어!');
  } else if (ride) {
    updateRide(dt);
    chestHint.classList.add('hidden');
  } else if (!switching) {
    // 카메라 회전: 화면 드래그 또는 Q/R
    const look = input.takeLook();
    cam.yaw -= look.dx * 0.006;
    cam.pitch = Math.max(cam.fp ? -1.62 : -1.25, Math.min(0.6, cam.pitch + look.dy * 0.004)); // 1인칭은 하늘을 더 올려다본다
    if (input.isHeld('camLeft')) cam.yaw += dt * 1.8;
    if (input.isHeld('camRight')) cam.yaw -= dt * 1.8;
    if (input.wasPressed('view') && !battle.active && !dex.open && !quiz.open && !study.open) { sound.click(); setView(!cam.fp); }

    { const w = zone.world, q = player.position; const inWater = !!w.inPond && w.inPond(q.x, q.z, 0.98) && !w.onDock(q.x, q.z) && !flying; // 체육관 연못: 들어가면 헤엄친다
      if (inWater && player.surface == null) { particles.stars(zone.scene, q.clone().add(new THREE.Vector3(0, 0.3, 0)), 14, 0x9fe8ff, 0.45); sound.throw_(); if (w.lake) { if (!lakeTold) { lakeTold = true; say('💦 첨벙! 호수에서 헤엄쳐. 백조랑 같이 놀자! 물에서는 천천히 움직이고 점프는 못 해. 잔교나 물가로 나오면 다시 걸어.', { sec: 6 }); } } else if (!state.swimTold) { state.swimTold = true; say('💦 첨벙! 연못에서 헤엄쳐. 물 포켓몬들이 같이 놀아 줄 거야. 물에서는 천천히 움직이고 점프는 못 해.', { sec: 6 }); } }
      player.surface = inWater ? w.swimY : null; }
    player.update(dt, input, cam.yaw);
    const pp = player.position;
    const near = (pt, r) => Math.hypot(pp.x - pt.x, pp.z - pt.z) < r;
    state.prompt = Math.max(0, state.prompt - dt);

    // ----- 지역 이동 -----
    let moved = false;
    if (zone.name === 'forest' || zone.name === 'town') { // 마을(허브)과 푸른숲은 같은 코드로 만들어 문 좌표가 같은 이름으로 온다 (없는 문은 맵 밖에 있어 닿지 않는다)
      const w = zone.world;
      if (near(w.caveMouth, 2.0)) { // 바위 언덕의 굴 입구로 걸어 들어간다 (떨어지지 않는다)
        moved = true;
        switchZone('cave', getZone('cave').world.spawn, { text: '굴을 따라 지하동굴에 들어왔어! 어두우니 조심해. 포니타를 찾으면 밝아질 거야. 빛나는 포탈로 마을에 돌아갈 수 있어!', sec: 8 });
      } else if (zone.name === 'forest' && state.conquered.forest && near({ x: WORLD.cave.x, z: WORLD.cave.z + 6.5 }, 2.2)) {
        moved = true;
        switchZone('cave', getZone('cave').world.spawn, { text: '지하동굴에 들어왔어! 땅·바위·독 포켓몬이 살아. 포탈로 돌아갈 수 있어.', sec: 6 });
      } else if (w.hiveDoor && near(w.hiveDoor, 4.0)) { // 매달린 벌집 아래 (어느 방향에서 와도. 벌집이 커진 만큼 넓게)
        moved = true;
        switchZone('hive', getZone('hive').world.spawn, { text: '윙윙! 꿀벌집 안으로 들어왔어! 육각형 벌집 칸과 꿀 웅덩이, 꿀벌 떼가 가득해. 북쪽 벌집 탑은 벌집 다리를 따라 걸어서 올라가! 벌레·풀 포켓몬이 살아. 남쪽 포탈로 나갈 수 있어.', sec: 8 });
      } else if (w.volcanoGate && near(w.volcanoGate, 2.4)) {
        moved = true;
        switchZone('volcano', getZone('volcano').world.spawn, { text: '불의산에 들어왔어! 불 포켓몬의 땅이야. 용암은 뜨거우니 조심! 포탈로 돌아갈 수 있어.', sec: 7 });
      } else if (w.gymDoor && near(w.gymDoor, 2.0)) { // 야외 체육관 문
        moved = true;
        switchZone('gym', getZone('gym').world.spawn, { text: '🏃 야외 체육관! 내 포켓몬들이 모두 나와 뛰어놀아. 가까이 가서 💪 훈련하기! 큰 올리브 나무는 줄기 옆에서 점프 버튼을 꾹 누르면 올라가. 남쪽 문으로 나가면 푸른숲이야.', sec: 8 });
      } else if (w.arenaDoor && Math.abs(pp.x - w.arenaDoor.x) < 1.8 && pp.z > w.arenaDoor.z - 1.4 && pp.z < w.arenaDoor.z + 0.9) { // 넘버볼 아레나 문 앞 칸
        moved = true;
        switchZone('arena', getZone('arena').world.spawn, { text: '🏟 넘버볼 아레나에 들어왔어! 친구와 대결하는 경기장이야. 치료 데스크의 봄이가 포켓몬을 치료해 줘. 남쪽 문으로 나가면 푸른숲이야.', sec: 7 });
      } else if (Math.abs(pp.x - w.labDoor.x) < 1.6 && pp.z > w.labDoor.z - 0.6 && pp.z < w.labDoor.z + 1.6) { // 문 앞 네모 칸 (문 틈으로 들어서면 바로)
        moved = true;
        switchZone('lab', getZone('lab').world.spawn, { text: '오박사 연구소에 들어왔어! 오박사님께 가까이 가서 대화 버튼을 눌러 봐. 문으로 나가면 마을이야.', sec: 6 });
      } else if (w.schoolDoor && Math.abs(pp.x - w.schoolDoor.x) < 1.6 && pp.z < w.schoolDoor.z + 0.6 && pp.z > w.schoolDoor.z - 1.6) { // 학교 문 앞 칸 (남쪽에서 들어간다)
        moved = true;
        switchZone('school', getZone('school').world.spawn, { text: '🏫 포켓몬 학교에 들어왔어! 앞줄 ⭐ 내 자리에 앉으면 공부할 수 있어. 오박사님 선생님께 말을 걸어 봐. 문으로 나가면 마을이야.', sec: 7 });
      } else if (w.homeDoor && Math.abs(pp.x - w.homeDoor.x) < 1.2 && pp.z < w.homeDoor.z + 0.6 && pp.z > w.homeDoor.z - 1.6) { // 지우네 집 문 앞 칸
        moved = true;
        switchZone('home', getZone('home').world.spawn, { text: '🏠 우리 집에 왔어! 엄마가 포켓몬을 돌봐 주셔. 침대에서 자면 치료와 저장, 책상에 앉으면 숙제를 할 수 있어. 문으로 나가면 마을이야.', sec: 7 });
      }
    } else if (zone.name === 'sea' && zone.world.dive && sailing && !returning && near(zone.world.dive, zone.world.dive.r)) {
      // 먼바다의 소용돌이: 보스 거북왕을 이긴 뒤부터 심해로 내려갈 수 있다
      if (state.conquered.sea) {
        moved = true;
        switchZone('deepsea', getZone('deepsea').world.spawn, { text: '소용돌이에 빨려 들어갔어… 여긴 심해야! 점프 버튼(스페이스)을 꾹 누르면 헤엄쳐 올라갈 수 있어. 북쪽 해류를 타면 돌아갈 수 있어!', sec: 9 });
      } else if (Date.now() - whirlToldAt > 7000) {
        // 잠긴 이유는 반드시 알려 준다. 예전에는 여러 안내가 나눠 쓰는 state.prompt 를 봤는데, 배를 타면
        // 그 값이 8로 차 있어서 안내가 통째로 막혔다 — 소용돌이 한가운데에 들어가도 아무 일도 안 일어나 보였다.
        whirlToldAt = Date.now();
        say('🔒 소용돌이가 아직 잠겨 있어! 남쪽 섬의 보스 거북왕을 이겨서 물의길을 정복하면 열려. 그때 다시 오자!', { sec: 7 });
      }
    } else if (zone.name === 'cave' && zone.world.towerGate && near(zone.world.towerGate, 2.4)) { // 지하동굴 서쪽 벽의 동굴탑 문
      moved = true;
      switchZone('tower', getZone('tower').world.spawn, { text: '🗼 동굴탑! 오른쪽(동쪽) 벽의 금빛 띠가 둘린 돌계단을 걸어서 올라가 봐. 한 바퀴가 한 층, 10층 단에서 사다리를 타면 11층 꼭대기 무대야! 전설의 뮤츠가 거기서 기다려.', sec: 8 });
    } else if (zone.name === 'tower' && zone.world.exitGate && player.position.y < 1 && near(zone.world.exitGate, 2.2)) { // 동굴탑 바닥의 출구 → 지하동굴
      moved = true;
      const dest = getZone('cave'); switchZone('cave', dest.world.arrivals?.tower || dest.world.spawn, { text: '지하동굴로 나왔어!', sec: 4 });
    } else if (zone.name === 'tower' && player.position.y < 1 && zone.world.checkpoints?.some((cp) => cp.group.visible && near(cp, 1.3))) { // 바닥의 기록석 워프 패드 → 그 층 층계참으로
      moved = true;
      const cp = zone.world.checkpoints.find((cp) => cp.group.visible && near(cp, 1.3)), at = landingAt(cp.n);
      player.teleport(at.x, at.z, at.y); snapCam = true; sound.portal();
      say(cp.n >= TOWER_TOP ? '🗼 10층 꼭대기!' : `🗼 ${cp.n}층 층계참으로 올라왔어!`, { sec: 3 });
    } else if (zone.name === 'cave' && zone.world.thunderGate && near(zone.world.thunderGate, 2.4)) { // 지하동굴 동쪽 벽의 번개 굴
      moved = true;
      switchZone('thunder', getZone('thunder').world.spawn, { text: '⚡ 번개동굴에 들어왔어! 전기 포켓몬의 고향이야. 푸른 웅덩이는 감전되니 들어가지 마. 천장에서 번개가 쳐! 남쪽 노란 포탈로 지하동굴에 돌아가.', sec: 8 });
    } else if (zone.world.portal && near(zone.world.portal, 1.6) && (zone.world.portal.y == null || Math.abs(player.position.y - zone.world.portal.y) < 2)) {
      moved = true;
      const toName = zone.world.portalTo || 'forest'; // 보통은 푸른숲으로, 심해의 해류는 물의길로
      const dest = getZone(toName);
      const back = dest.world.arrivals?.[zone.name] || dest.world.spawn;
      switchZone(toName, back, { text: `${josa(dest.label, '으로')} 돌아왔어!`, sec: 4 });
    }
    if (!moved && zone.name === 'forest' && state.prompt <= 0 && near(zone.world.hiveDoor, 7)) { state.prompt = 8; say('🐝 꿀벌집이야! 매달린 벌집 바로 아래로 걸어가면 안으로 들어가.', { sec: 4 }); }
    // 배 위에서 뭍이 가까우면 "내리기"를 먼저 준다 (루피 대화는 트인 바다에서)
    const landNear = sailing && !returning ? landingSpot(t) : null;
    if (landNear) offer('⚓ 여기 내리기', () => leaveBoat(true), '⚓\n내리기');
    // ----- 세워 둔 이상해꽃 자동차 옆: 타기 -----
    if (!moved && !driving && carAt && carAt.zone === zone.name && near(carAt.car.group.position, 3.4)) offer('🚗 타기', mountCar, '🚗\n타기');
    // ----- 포켓몬 학교: 내 자리에 가면 "공부하기" -----
    if (!moved && zone.world.mySeat && near(zone.world.mySeat, 1.3)) offer(zone.world.seatLabel || '📚 공부하기', sitDown, zone.world.seatLabel ? '📚\n숙제' : '📚\n공부');
    // ----- 지우네 집: 침대 옆에서 "자기" (포켓몬 치료 + 저장) -----
    if (!moved && zone.world.cablecar && !ride && near(zone.world.cablecar.boardPoint, 1.8)) offer(`🚡 ${zone.name === 'town' ? '푸른숲' : '마을'}행 케이블카 타기`, () => startRide(zone.world.cablecar), '🚡\n타기'); // 곤돌라 문 앞: 버튼을 눌러야 탄다
    if (!moved && zone.world.bed && !sleeping && near(zone.world.bed, 1.6) && (zone.world.bed.y == null || Math.abs(pp.y - zone.world.bed.y) < 1.2)) offer('🛏 자기', sleepInBed, '🛏\n자기');
    // ----- 사람과 이야기하기 (지역 안내 NPC, 오박사) -----
    if (!moved) for (const npc of zone.world.npcs || []) {
      if (npc.hidden) continue; // 아직 숨어 있는 넘버로켓단 대원
      const d = Math.hypot(pp.x - npc.x, pp.z - npc.z);
      if (d < 7 && !npc.seated) npc.mesh.rotation.y = Math.atan2(pp.x - npc.x, pp.z - npc.z); // 가까이 오면 이쪽을 본다
      if (d < 2.8 && (npc.y == null || Math.abs(pp.y - npc.y) < 2)) { // 다른 층(도서관 회랑의 사서)은 같은 층에서만
        const foe = npc.rocket && gruntActive(zone.name) ? npc.rocket : null; // 아직 안 이긴 넘버로켓단 대원
        if (foe) offer('⚔ 대결!', () => challengeGrunt(npc), '⚔\n대결');
        else offer('💬 대화', () => talkTo(npc), '💬\n대화');
        if (!npc.talking && !npc.prompted) { npc.prompted = true; say(foe ? `${npc.name}: ${foe.greet}` : npc.rocket ? `흰 깃발을 든 ${npc.name}이야. 대화 버튼을 누르면 이곳의 비밀을 알려 줘!` : npc.prompt || `${npc.name}님이야! 대화 버튼을 눌러 봐.`, { sec: foe ? 7 : npc.rocket ? 5 : 3, faceImg: npcFace(npc) }); } // 다가갈 때 한 번만
      } else if (npc.talking || npc.prompted) { npc.talking = false; npc.prompted = false; if (warpNpc === npc) { warpBtn.classList.add('hidden'); warpNpc = null; } if (lessonNpc === npc) { lessonBtn.classList.add('hidden'); lessonNpc = null; } if (townPetNpc === npc) { townPetBtn.classList.add('hidden'); townPetNpc = null; } if (boardNpc === npc) { boardBtn.classList.add('hidden'); boardNpc = null; } if (ufoNpc === npc) { ufoBtn.classList.add('hidden'); ufoNpc = null; } } // 멀어지면 버튼도 사라진다
    }
    // ----- 넘버볼 아레나: 무대 위 내 자리(1P·2P)에 올라서면 "대결!" 버튼 -----
    if (!moved && zone.name === 'arena' && cloud.user) {
      const me = cloud.user.uid;
      const mineDuels = duels.list.filter((d) => (d.state === 'active' || d.state === 'ready') && sideOf(d, me));
      if (mineDuels.length) {
        const d = mineDuels[0], side = sideOf(d, me), other = side === 'a' ? 'b' : 'a', spot = arenaSpot(side);
        const nm = d.names?.[other] || '친구', mySeat = side === 'a' ? '파란 1P' : '빨간 2P', theirSeat = side === 'a' ? '빨간 2P' : '파란 1P';
        if (near(spot, 2.4)) {
          if (d.state === 'active' && duelAutoEnter === d.id && !duelStage.active) enterDuelStage(d); // 둘 다 "대결 시작"을 눌렀고 자리에 서 있으면 바로 무대로
          else if (d.state === 'active') offer(`⚔ ${josa(nm, '과와')} 대결!`, () => enterDuelStage(d), '⚔\n대결');
          else if (!d.ready?.[side]) offer('⚔ 팀 고르고 대결 시작!', () => openTeamPicker(d), '⚔\n시작');
          else if (state.prompt <= 0) { state.prompt = 10; say(`⏳ ${josa(nm, '이가')} ${theirSeat} 자리에서 "대결 시작"을 누르면 시작돼. 조금만 기다리자!`, { sec: 5 }); }
        } else if (state.prompt <= 0) { // 어디로 올라가야 하는지 알려 준다
          state.prompt = 12;
          say(`⚔ ${nm}와의 대결이 기다리고 있어! 무대 위 ${mySeat} 자리에 올라서서 "${d.state === 'active' ? '대결' : '대결 시작'}" 버튼을 눌러.`, { sec: 7 });
        }
      } else if (near(ARENA.spots.a, 2.4) || near(ARENA.spots.b, 2.4)) { // 대결이 없을 때 자리에 서면: 아레나에 있는 친구에게 바로 신청
        const here = [...presence.friends.values()].filter((f) => f.uid !== me && f.zone === 'arena' && (!f.at || Date.now() - f.at < 60000) && !duels.list.some((x) => x.state !== 'done' && (x.players || []).includes(f.uid)));
        if (here.length) { const f = here[0]; offer(`⚔ ${f.name}에게 대결 신청`, () => challengeFriend({ uid: f.uid, name: f.name }), '⚔\n신청'); }
        else if (state.prompt <= 0) { state.prompt = 12; say('🏟 대결 자리야! 친구가 아레나에 오면 여기서 바로 대결을 신청할 수 있어. (도감 → 친구 탭에서도 신청할 수 있어)', { sec: 6 }); }
      }
    }
    gymTick(dt); // 야외 체육관: 포켓몬들이 뛰어놀고, 가까이 가면 훈련 버튼
    // ----- 연구소 워프 패드: 마지막에 있던 지역으로 -----
    if (!moved && zone.world.warpPad && near(zone.world.warpPad, 1.5)) {
      if (state.returnTo && BUILDERS[state.returnTo.zone]) {
        moved = true;
        const r = state.returnTo; state.returnTo = null;
        switchZone(r.zone, r.spawn, { text: `${josa(ZONE_INFO[r.zone]?.name || r.zone, '으로')} 돌아왔어!`, sec: 4 });
      } else if (state.prompt <= 0) { state.prompt = 8; say('워프 패드야. 다른 지역의 안내원이 데려다줬을 때 그 지역으로 돌아갈 수 있어.', { sec: 4 }); }
    }
    if (returning) updateReturn(dt); // 루피가 배를 몰아 선착장으로 (조작 잠금)
    if (goingHome) updateGoingHome(dt); // 빈 배가 스스로 선착장으로
    if (parked) {                       // 뭍에 댄 배가 기다려 준다
      parked.timer -= dt;
      if (!parked.told && parked.timer < 20) { parked.told = true; say('루피: 슬슬 배를 선착장에 갖다 놔야겠어. 탈 거면 지금 말을 걸어!', { sec: 6, faceImg: npcFace(sailorNpc()) }); }
      if (parked.timer <= 0) sendBoatHome();
    }
    for (const c of zone.creatures) if (returning) c.cooldown = Math.max(c.cooldown, 0.6); // 돌아가는 중엔 대결이 열리지 않는다
    // ----- 배: 루피와 함께 타고 다닌다 (타고 내리는 건 루피에게 말을 걸어서) -----
    if (sailing && boatHere()) {
      const b = boatHere(), surface = waterLevel() ?? 0;
      b.mesh.position.set(pp.x, surface + Math.sin(t * 1.6) * 0.1, pp.z);   // 배가 주인공을 따라다닌다
      b.mesh.rotation.y = player.facing - Math.PI / 2;                       // 뱃머리(+x)가 가는 방향을 본다
      b.mesh.rotation.z = Math.sin(t * 1.3) * 0.05;
      placeSailorOnBoat();                                                   // 루피도 갑판에서 함께 간다
      const fast = input.isHeld('run');
      if (Math.random() < (fast ? 0.6 : 0.25)) particles.stars(zone.scene, b.mesh.position.clone().add(new THREE.Vector3(rand(-1.8, 1.8), 0.2, rand(-1.8, 1.8))), 1, 0xf4f4f8, fast ? 0.4 : 0.25); // 물보라
    }
    // 기차·로켓은 안내원(리리·코리)과 이야기해야 탈 수 있다. 가까이 가면 알려만 준다.
    if (!moved && state.prompt <= 0) for (const v of vehiclesHere()) {
      if (!near(v.boardPoint, 3.6)) continue;
      state.prompt = 8;
      say(v.kind === 'train' ? '기차역이야! 옆에 선 리리에게 말을 걸면 탈 수 있어.' : v.kind === 'ufo' ? 'UFO 정거장이야! 옆에 선 손오공에게 말을 걸면 비행접시를 탈 수 있어.' : '로켓 발사장이야! 옆에 선 코리에게 말을 걸면 탈 수 있어.', { sec: 4 });
      break;
    }

    chestHintTick(dt, pp); // 🧭 보물 탐지기
    // ----- 블록 줍기 -----
    for (let i = zone.pickups.length - 1; i >= 0; i--) {
      const b = zone.pickups[i];
      tickModel(b, dt); // 늦게 도착한 모델의 등장 연출 (이걸 안 부르면 크기 0.001 에 멈춰 안 보인다)
      b.rotation.y = t + b.userData.t;
      b.position.y = terrainHeight(b.position.x, b.position.z) + 0.6 + Math.sin(t * 2 + b.userData.t) * 0.1;
      if (b.position.distanceTo(pp) < 1.1) {
        if (b.userData.chest) { // 수수께끼 상자·바다 보물상자: 숫자블록 친구가 튀어나와 문제를 낸다 (상자 속 블록 수는 풀고 나서 정해진다)
          const at = b.position.clone();
          zone.scene.remove(b);
          zone.pickups.splice(i, 1);
          sound.pickup();
          particles.stars(zone.scene, at.clone().add(new THREE.Vector3(0, 0.8, 0)), 22, 0xffd43b, 0.5);
          const boxName = CHEST_MODEL[zone.name] === '바다보물상자.glb' ? '바다 보물상자' : '수수께끼 상자';
          say(`${boxName}를 열었어! 안에서 문제가 톡 튀어나왔어. 맞히면 상자 속 블록을 다 준대 — 몇 개가 들었을까?`, { sec: 6 });
          input.endFrame();
          const zz2 = zone;
          setTimeout(() => { if (zone === zz2 && !quiz.open && !battle.active && !dex.open) openChest(zz2, at, boxName); }, 900); // 상자가 열리는 연출을 잠깐 보여 준 뒤 문제
          continue;
        }
        if (state.blocks >= MAX_BLOCKS) { if (!state.fullTold) { state.fullTold = true; say(`블록이 ${MAX_BLOCKS}개! 더는 못 들어. 도감 상점에서 넘버볼이나 물약을 사자!`); } continue; }
        zone.scene.remove(b);
        zone.pickups.splice(i, 1);
        setBlocks(state.blocks + blockValue(), { glow: !!b.userData.glow });
        sound.pickup();
        if (b.userData.glow && state.glowBlocks === 1) say('형광 블록이야! 숫자블록이 반짝반짝 빛나!', { sec: 5 });
        if (state.blocks === 5) say('블록 5개! 뒤를 봐, 하늘색 다섯이 모양이 됐어!', { sec: 5 });
        if (state.blocks === 10) say('열 개! 빨강 하나에 하양 아홉, 열이 모양이야!', { sec: 5 });
        if (state.blocks === 11) say('열 개 넘으면 열이 옆에 새 블록이 붙어. 10과 1은 11!', { sec: 5 });
      }
    }
    zone.respawnTimer -= dt;
    const farOut = outwardness(zone, pp.x, pp.z) > 0.5; // 맵 바깥으로 나오면 줍는 것이 조금 더 자주·많이 (상자도 바깥에서 잘 나온다)
    if (zone.respawnTimer <= 0 && zone.pickups.length < (farOut ? 2 : 1) && !zone.world.indoor) { // 블록은 아주 드물게 다시 생긴다 (대결·숫자블록 퀴즈가 주 수입)
      zone.respawnTimer = farOut ? 75 : 120;
      const half = zone.terrain.size / 2 - 4;
      for (let tries = 0; tries < 20; tries++) {
        const x = pp.x + rand(-36, 36), zz = pp.z + rand(-36, 36);
        if (Math.abs(x) > half || Math.abs(zz) > half || inHole(x, zz) || isBlocked(x, zz) || insideObstacle(x, zz, 0.8) || Math.hypot(x - pp.x, zz - pp.z) < 6) continue;
        spawnPickup(zone, x, zz);
        break;
      }
    }

    // ----- 몬스터: 닿으면 내 대표 포켓몬과 대결 -----
    for (const c of zone.creatures) {
      if (c.state === 'caught') continue;
      const ev = c.update(dt, pp);
      if (ev === 'meet') {
        if (flying) { c.becomeShy(); continue; } // 날고 있을 때는 못 덤빈다
        let L = party.leader;
        if (!L) { c.becomeShy(); say('대표 포켓몬이 없어!'); break; }
        if (party.isFainted(L)) {
          const other = party.healthy()[0];
          if (other) { attachLeader(other); L = other; say(`${josa(party.name(L), '이가')} 대신 나서!`, { sec: 3 }); }
          else { c.becomeShy(); say('포켓몬이 모두 기절했어… 오박사 연구소에서 치료받자!', { sec: 5 }); break; }
        }
        const hp = c.hp ?? c.data.baseHp;
        if (c.rocketOf) { say(`${josa(c.rocketOf.name, '이가')} 세뇌한 포켓몬 3마리와 연속 대결! 붉은 숫자를 0으로 깨면 다음 포켓몬이 나와!`, { sec: 5 }); startGruntBattle(c, L); break; }
        say(c.rocketOf ? `${josa(c.rocketOf.name, '이가')} 세뇌한 ${c.data.name}! 머리 위 붉은 ${josa(String(hp), '을를')} 0으로 깎으면 친구로 되돌아와!` : c.isBoss ? `${zone.label}의 보스 ${c.data.name}이다! 체력이 ${hp}이나 돼! 공격력은 ${c.data.baseAtk}!` : `${josa(c.data.name, '이가')} 나타났다! 체력 ${hp}, 공격력 ${c.data.baseAtk}!`, { sec: c.rocketOf ? 5 : 3 });
        battle.start({
          creature: c, player, scene: zone.scene, member: L, onWater: !!c.swim,
          hideMeshes: [...chain.followers.filter((f) => !f.isLeader).map((f) => f.mesh), ...(sailing && boatHere() ? [boatHere().mesh, sailorNpc()?.mesh].filter(Boolean) : [])], decor: zone.world.decor, // 배 위에서는 배와 루피도 잠시 숨긴다 (배가 화면을 다 가린다)
          onCaught: () => {
            const L = battle.member; // 대결 중 교체했을 수 있다
            c.becomeFriend();
            const already = party.members.find((m) => m.speciesId === c.data.id || party.name(m) === c.data.name); // 같은 포켓몬은 파티에 한 마리만 (보스로 만난 이상해꽃 = 진화한 이상해꽃)
            const member = already || party.add(c.data.id, c.mesh, { hp: c.data.baseHp, atk: c.data.baseAtk }, c.level); // 보스로 잡으면 보스 능력치로 들어온다. 잡을 때의 레벨로
            let upgraded = false;
            if (already && c.isBoss) { // 이미 있는 같은 종은 보스 능력치로 올라간다 (낮아지지는 않는다)
              const fs = friendStats(c.data.baseHp, c.data.baseAtk); // 보스 능력치에도 친구 보너스
              const hp = Math.max(already.maxHp, fs.hp), atk = Math.max(already.atk, fs.atk);
              upgraded = hp > already.maxHp || atk > already.atk;
              already.maxHp = hp; already.hp = hp; already.atk = atk;
              if (party.raiseTo(already, c.level)) { upgraded = true; checkMaster(already); } // 레벨도 보스 레벨로
              party.rebase(already); // 올라간 스탯이 다음 레벨업 때 되돌아가지 않게
            } else if (already && c.level > (already.level || 1) && party.raiseTo(already, c.level)) { // 이미 있는 같은 종이 더 낮은 레벨이면, 잡은 포켓몬의 레벨로 올라간다 (지우 계정처럼 Lv.1 로 들어온 종이 야생보다 약하게 남지 않게)
              checkMaster(already);
              setTimeout(() => say(`⬆ 이미 있던 ${josa(party.name(already), '이가')} 잡은 포켓몬처럼 Lv.${already.level}로 올라갔어! (❤ ${already.maxHp} · ⚔ ${already.atk})`, { sec: 6 }), 2600);
            }
            if (c.isBoss && !c.data.floorBoss) state.bossDex[c.data.id] = (state.bossDex[c.data.id] || 0) + 1; // 보스로 잡은 기록 (뮤·메가망나뇽 조건)
            zone.scene.remove(c.mesh); // 볼 안으로. 도감에서 대표로 고르면 다시 나온다
            if (!c.rocketOf && !c.isMega && !zone.world.transient) { if (state.caughtSpots.day !== dayKey()) state.caughtSpots = { day: dayKey(), list: {} }; (state.caughtSpots.list[zone.name] ||= []).push(spotKey(c)); } // 저장용: 어느 몬스터를 잡았는지 (대원이 내보낸 포켓몬은 원래 이 지역 목록에 없고, 전설·메가는 도감으로 세니 빼 둔다)
            // 이겨도 체력은 그대로 (대결에서 깎인 만큼 남는다). 시간이 지나면 천천히 차고, 물약·오박사·엄마·침대로 바로 낫는다
            const expNote = giveExp(L, c); // 경험치 → 레벨업 (진화 조건)
            bump('win'); // 오늘의 미션 "대결 이기기"
            const reward = winReward(c);
            setBlocks(Math.min(MAX_BLOCKS, state.blocks + reward));
            state.dex[c.data.id] = (state.dex[c.data.id] || 0) + 1;
            const cnt = state.dex[c.data.id];
            setTimeout(() => checkDexComplete(), 1200); // 도감을 다 채웠나 (잡기 말풍선 뒤에 큰 축하)
            checkUnlocked(c.data.id); // 이 포켓몬을 잡아서 나타나는 특별 포켓몬이 있나 (메가팬텀 → 메가리자몽X)
            wkAdd('caught');
            bump('catch'); questHit('catch', { id: c.data.id }); chapterCaught(c.data.id);
            if (c.isBoss) wkAdd('boss');
            if (c.data.mega) { // 메가 포켓몬을 잡으면 메가블럭을 준다 (메가 진화에 쓴다)
              state.caught++;
              state.megaBlocks += MEGA_REWARD;
              confetti.burst(200); sound.fanfare();
              say(`✨ ${josa(c.data.name, '이가')} 친구가 됐어! 메가블럭 ${MEGA_REWARD}개를 얻었어! 도감에서 최종 진화한 포켓몬을 메가 진화시킬 수 있어!`, { sec: 10 });
              refreshHud();
            }
            if (c.isBoss && c.data.floorBoss) { // 동굴탑 문지기: 정복은 아니지만 기록석이 켜진다
              const fl = c.towerFloor || 0;
              state.tower.best = Math.max(state.tower.best, fl); zone.world.refreshPads?.(state.tower.best);
              confetti.burst(160);
              say(`🗼 ${fl}층 문지기 ${josa(c.data.name, '을를')} 이겼어! 블록 ${reward}개 획득! 기록석이 켜져서 바닥의 워프 패드로 ${fl}층에 바로 올 수 있어.${upgraded ? ` 내 ${josa(c.data.name, '이가')} 세졌어!` : ''}`, { sec: 8 });
            } else if (c.isBoss) { // 보스이면서 메가(태양의 메가리자몽X)면 위의 메가블럭에 더해 정복도
              conquer(zone.name);
              if (zone.name === 'tower') towerCleared();
              if (zone.name === 'forest') {
                removeBoulder();
                say(`${josa(c.data.name, '이가')} 친구가 됐어! 푸른숲 정복! 북서쪽 산의 지하동굴 뒷문 바위도 치워졌어!${upgraded ? ` 내 이상해꽃이 보스 능력치(체력 ${member.maxHp}·공격 ${member.atk})로 올라갔어!` : ''}`, { sec: 8 });
              } else say(`${josa(c.data.name, '이가')} 친구가 됐어! ${zone.label} 정복! 블록 ${reward}개 획득!${upgraded ? ` 내 ${josa(c.data.name, '이가')} 보스 능력치(체력 ${member.maxHp}·공격 ${member.atk})로 올라갔어!` : ''}`, { sec: 7 });
            } else if (!c.data.mega) {
              if (!c.rocketOf && !zone.world.transient) state.caught++; // 로켓단이 내보낸 포켓몬은 이 지역의 야생 목록에 없으니 "친구 몇/몇" 총합을 넘기지 않게 셈에서 뺀다 (도감 기록은 그대로 남는다)
              const sp = speciesById[c.data.id];
              const evo = sp.evolution;
              const winNote = expNote;
              if (already) say(`${josa(sp.name, '은는')} 이미 내 친구야! 이긴 보상으로 블록 ${reward}개 획득! (누적 ${cnt}마리)${winNote}`, { sec: 6 });
              else say(`${josa(c.data.name, '이가')} 친구가 됐어 (Lv.${member.level})! 블록 ${reward}개 획득!${winNote} 도감에서 대표로 고를 수 있어.`, { sec: 6 });
            }
            if (c.data.id === 'm07' && !state.glow) { state.glow = true; player.lamp.intensity = 13; player.lamp.distance = 30; if (zones.cave) zones.cave.scene.fog.far = 110; say(`${c.data.name}가 동굴을 환하게 밝혀줘!`, { sec: 5 }); }
            if (!already && party.members.length === 2) say(`${josa(party.name(member), '은는')} 볼 안에서 쉬고 있어. 도감에서 "대표로 하기"를 누르면 따라와!`, { sec: 6 });
            refreshHud();
            beatGrunt(c, true); // 넘버로켓단 대원이 내보낸 포켓몬이었다면 대원이 항복한다
            autosave();
          },
          onReleased: () => { // 가짜 숫자를 깬 뒤 볼을 쓰지 않고 풀어줬다: 이긴 것은 이긴 것 — 블록·승수(진화 조건)는 그대로, 넘버볼만 안 쓴다. 포켓몬은 친구가 되지 않고 제자리에 남는다
            const L = battle.member;
            c.becomeShy();
            c.hp = c.data.baseHp; // 기운을 되찾고 제자리로 (다시 도전할 수 있다)
            // 이겨도 체력은 그대로 (위와 같다)
            const winNote = giveExp(L, c); // 경험치 → 레벨업 (잡을 때와 같다)
            bump('win'); bump('release'); // 오늘의 미션 "대결 이기기"·"풀어주기"
            const again = !!state.released[c.data.id]; // 같은 종을 전에도 풀어준 적이 있으면 블록은 없다 (같은 포켓몬을 풀어주기만 되풀이해서 블록을 모으지 않게). 경험치는 받는다
            state.released[c.data.id] = true;
            const reward = again ? 0 : winReward(c);
            const blockNote = again ? `전에 한 번 풀어줬던 포켓몬이라 블록은 없어.` : `블록 ${reward}개 획득!`;
            setBlocks(Math.min(MAX_BLOCKS, state.blocks + reward));
            if (c.rocketOf) say(`${josa(c.data.name, '이가')} 붉은 숫자를 떨치고 돌아갔어! ${blockNote}${winNote}`, { sec: 6 });
            else if (c.isBoss && c.data.floorBoss) { const fl = c.towerFloor || 0; state.tower.best = Math.max(state.tower.best, fl); zone.world.refreshPads?.(state.tower.best); say(`🗼 ${fl}층 문지기 ${josa(c.data.name, '을를')} 풀어줬어. ${blockNote}${winNote} 기록석이 켜졌어!`, { sec: 7 }); }
            else if (c.isBoss) say(`보스 ${josa(c.data.name, '을를')} 풀어줬어. ${blockNote}${winNote} (${zone.label}을 정복하려면 넘버볼로 잡아야 해)`, { sec: 7 });
            else say(`${josa(c.data.name, '을를')} 풀어줬어. 넘버볼은 안 쓰고 ${blockNote}${winNote}`, { sec: 6 });
            refreshHud();
            beatGrunt(c, true); // 넘버로켓단 대원이 내보낸 포켓몬이었다면 붉은 숫자가 깨진 것이니 대원은 항복한다
            autosave();
          },
          onLost: () => {
            const L = battle.member;
            c.becomeShy();
            c.hp = c.data.baseHp; // 이긴 몬스터는 기운을 되찾는다
            L.hp = 0; // 기절. 올린 스탯은 그대로
            const other = party.healthy()[0];
            if (other) {
              attachLeader(other);
              say(`${josa(party.name(L), '이가')} 기절했어… ${josa(party.name(other), '이가')} 대표로 나서! 오박사님께 가면 치료해 줘.`, { sec: 7 });
            } else {
              say('포켓몬이 모두 기절했어… 눈앞이 캄캄해…', { sec: 3 });
              setTimeout(() => goToLab('오박사님이 연구소로 데려왔어. 오박사님께 가까이 가서 대화 버튼을 누르면 치료해 줘!'), 900);
            }
            refreshHud();
            beatGrunt(c, false);
          },
          onEscaped: () => { // 넘버볼에서 튀어나와 도망: 승리 아님, 블록·승수 없음. 한동안 사라졌다가 돌아온다
            c.flee();
            say(`${josa(c.data.name, '이가')} 도망쳤어… 등급이 높은 포켓몬은 더 좋은 넘버볼이 필요해. 도감 넘버볼 탭에서 블록으로 바꾸자!`, { sec: 7 });
            refreshHud();
            beatGrunt(c, false);
          },
          onLeave: () => { c.becomeShy(); say('괜찮아, 블록을 모아서 더 강해진 다음 다시 오자!'); refreshHud(); beatGrunt(c, false); },
        });
        break;
      }
    }

    // ----- 숫자블록 퀴즈: 랜덤 출몰, 가까이 가서 퀴즈 풀기 버튼 → 문제 -----
    zone.nbTimer -= dt;
    if (zone.rescues.length < MAX_RESCUES && zone.nbTimer <= 0 && !zone.world.indoor) spawnRescue(zone);
    let nearNb = null; // 가장 가까운 퀴즈 친구 (퀴즈 풀기 버튼은 하나만)
    for (const nb of [...zone.rescues]) {
      nb.t += dt;
      nb.life -= dt;
      nb.mesh.position.y = terrainHeight(nb.position.x, nb.position.z) + Math.abs(Math.sin(nb.t * 3)) * 0.12;
      nb.mesh.rotation.y = Math.atan2(pp.x - nb.position.x, pp.z - nb.position.z); // 주인공을 본다
      animateNumberblock(nb.mesh, dt, true);
      if (nb.life <= 0) removeRescue(zone, nb, true);
      else if (!nb.prize && nb.position.distanceTo(pp) < 2.4 && (!nearNb || nb.position.distanceTo(pp) < nearNb.position.distanceTo(pp))) nearNb = nb; // 상자에서 상품으로 나온 친구는 문제를 내지 않는다
    }
    if (nearNb) {
      const nb = nearNb;
      offer(`🧩 ${nb.data.name} 퀴즈 풀기`, () => { input.endFrame(); askRescueQuiz(zone, nb); }, '🧩\n퀴즈');
    }
    if (msgQueue.length && msgTimer <= 0) { const m = msgQueue.shift(); say(m.text, m.opts); } // 줄 세워 둔 말풍선 (앞의 말이 끝난 뒤 하나씩)
    tickCar(); tickFly();
    if (flying && !ctxAction) offer('🛬 내리기', () => dismountFly(), '🛬\n내리기');
    if (driving && !ctxAction) offer('🚶 내리기', () => dismountCar(), '🚶\n내리기'); // 차 안에서 다른 할 일이 없으면 액션 버튼은 '내리기' (버튼 처리보다 먼저 등록해야 눌러진다)
    // 버튼을 눌렀거나 E키를 눌렀으면 지금 할 수 있는 일을 한다
    if (ctxAction && (ctxClicked || input.wasPressed('action'))) ctxAction.run();

    // 헤엄쳐 올라가는 동안 발밑에서 물방울이 보글보글 올라온다
    if (player.swimming && input.isHeld('jump') && Math.random() < 0.5) {
      particles.stars(zone.scene, pp.clone().add(new THREE.Vector3(rand(-0.4, 0.4), 0.2, rand(-0.4, 0.4))), 1, 0xdff6ff, 0.3);
    }
    if (!sailing) chain.update(dt); // 사진 중에도 돌린다 (모델 등장·걷기 애니메이션이 여기서 돈다). 포즈는 그 뒤 photo.update 가 다시 잡는다
    else for (const f of chain.followers) if (!(battle.active && f.isLeader)) f.mesh.visible = false; // 대결이 끝나 돌아와도 물 위를 걷지 않게 (대결 중인 대표는 수면 무대에 선다)
    // 따라오는 친구가 카메라와 주인공 사이에 정말로 끼었을 때만 반투명하게 — 카메라에서 주인공 머리로 가는 시선 가까이(1m 안)에 있고 카메라 쪽에 가까울 때.
    // 전에는 "주인공보다 카메라에 가까우면" 이었는데, 뒤따르는 포켓몬은 늘 주인공보다 카메라에 가까워서 큰 포켓몬(뮤·갸라도스)이 걸핏하면 흐려지고 깜빡였다
    const headPos = pp.clone().add(new THREE.Vector3(0, 1.2, 0));
    for (const f of chain.followers) {
      const fp = f.mesh.position.clone().add(new THREE.Vector3(0, 0.8 * (f.mesh.scale.x || 1), 0));
      const seg = headPos.clone().sub(camera.position), len = seg.length() || 1; seg.divideScalar(len);
      const t = fp.clone().sub(camera.position).dot(seg); // 시선 위의 자리 (0 = 카메라, len = 머리)
      const perp = fp.clone().sub(camera.position).addScaledVector(seg, -t).length();
      const occluding = !cam.fp && t > 0.5 && t < len - 1.0 && perp < 1.0;
      const target = occluding ? 0.35 : 1;
      const cur = f.mesh.userData.opacity ?? 1;
      if (Math.abs(cur - target) < 0.01) continue;
      const next = cur + (target - cur) * Math.min(1, dt * 8); // 스르륵 (툭툭 바뀌지 않게)
      f.mesh.userData.opacity = next;
      f.mesh.traverse((o) => {
        if (!o.material || o.isLine) return;
        if (!o.userData.ownMaterial) { o.material = o.material.clone(); o.userData.ownMaterial = true; }
        o.material.transparent = next < 0.995;
        o.material.opacity = next;
      });
    }
    if (myStack.mesh && myStack.pop > 0) {
      myStack.pop = Math.max(0, myStack.pop - dt * 3);
      myStack.mesh.scale.setScalar(STACK_SCALE * (1 + Math.sin(myStack.pop * Math.PI) * 0.25));
    }
    const glow = myStack.mesh?.userData.glow;
    if (glow) {
      const wave = Math.sin(t * 5);
      for (const m of glow.mats) m.emissiveIntensity = glow.base * (1 + wave * 0.45);
      glow.light.intensity = glow.lightBase * (0.8 + wave * 0.4);
      state.sparkleTimer = (state.sparkleTimer || 0) - dt;
      if (state.sparkleTimer <= 0 && glow.base >= 0.5) { // 형광(동굴·우주)일 때만 반짝이 입자
        state.sparkleTimer = 0.9;
        particles.stars(zone.scene, myStack.mesh.position.clone().add(new THREE.Vector3(rand(-0.5, 0.5), 0.6 + Math.random() * state.blocks * 0.3, rand(-0.5, 0.5))), 3, 0xfff6a0, 0.22);
      }
    }
    tutorial();
    state.autosave -= dt;
    if (state.autosave <= 0) autosave();

    // 카메라 따라가기 (대결이 막 끝났으면 눈높이에서 바로 원래 자리로 복귀)
    if (photo.active) photo.update(dt); // 사진 찍는 동안에는 카메라를 photo 가 잡아 둔 자리에 그대로 둔다
    else if (cam.fp) { // 1인칭: 주인공 눈높이에서 보는 방향으로 (주인공 모습은 숨긴다)
      fpHideSelf();
      const head = pp.clone(); head.y += player.car ? 1.9 : player.swimming ? 1.0 : 1.55;
      camera.position.copy(head);
      camera.lookAt(head.clone().add(fpLookDir()));
      for (const o of hiddenByCam) o.visible = true; hiddenByCam.clear(); // 3인칭에서 숨겨 둔 장식이 있으면 되돌린다
      hideTreesOnSight(pp, null); // 1인칭: 감춘 나무도 되돌린다
    } else {
      const camTarget = resolveCamera(pp.clone().add(camOffset()));
      { const c = zone.world.tower ? towerCeiling(camTarget.x, camTarget.z, pp.y) : zone.terrain.ceiling ? zone.terrain.ceiling(camTarget.x, camTarget.z, pp.y) : Infinity; if (c < Infinity) camTarget.y = Math.min(camTarget.y, Math.max(pp.y + 1.0, c - 0.7)); } // 동굴탑: 위 바퀴·꼭대기 단 아래로 카메라를 누른다 (천장 너머로 올라가면 주인공이 안 보였다)
      if (prevBattle || snapCam) { camera.position.copy(camTarget); snapCam = false; }
      else camera.position.lerp(camTarget, look.dx || look.dy || input.isHeld('camLeft') || input.isHeld('camRight') ? 0.35 : 0.08);
      camera.lookAt(pp.x, pp.y + camLookY(), pp.z);
      hideTreesOnSight(pp, camera.position); // 카메라(지금 자리)와 주인공 사이에 낀 숲 나무는 잠깐 감춘다
    }
  }
  ctxClicked = false;
  updateCtxButton();
  prevBattle = battle.active;
  document.body.classList.toggle('battle', battle.active); // 대결 중엔 말풍선을 위로 올린다 (패널과 안 겹치게)

  if (zone.world.setBoard) { // 학교 칠판: 오늘의 숙제 (날이 바뀌거나 숙제를 끝내면 다시 적는다)
    const S = rollSchoolDay(state.school), hw = homeworkOf(S.day), key = `${S.day}/${S.hwDone}/${S.hwPaid}/${state.name}`;
    if (zone.boardKey !== key) { zone.boardKey = key; zone.world.setBoard({ homework: `${hw.emoji} ${hw.name}`, done: S.hwDone, name: state.name }); }
  }
  if (zone.name === 'lab' && zone.world.setScreenSubjects && (zone.screenFedAt == null || t - zone.screenFedAt > 20)) { // 연구 모니터에 내가 만난 포켓몬 그림을 넣는다
    zone.screenFedAt = t;
    const ids = Object.keys(state.dex).filter((id) => state.dex[id] > 0 && speciesById[id]);
    const list = (ids.length ? ids : ['m01', 'm02', 'm05', 'm03']).slice(0, 8).map((id) => speciesById[id]).map((sp) => ({ name: sp.name, type: sp.type, hp: sp.baseHp, atk: sp.baseAtk, src: dex.thumbs(sp)?.color })).filter((s) => s.src);
    if (list.length) zone.world.setScreenSubjects(list);
  }
  zone.world.animate?.(t);
  tickFx(t); /* 물 셰이더·바람 흔들림 시계 */
  zone.shrine?.animate(t, dt); // 메가 성역·명소 움직임 (예전엔 진화 연출 중에만 돌아 솟아오르기·빛점·포자가 멈춰 있었다)
  const sun = zone.world.sun;
  if (sun) { sun.position.set(player.position.x + 20, 30, player.position.z + 10); sun.target.position.copy(player.position); }
  particles.update(dt);
  confetti.update(dt);
  warp.update(dt, ride ? 1.6 : 1); // UFO 하이퍼스페이스 (켜져 있을 때만 그린다)
  if (msgTimer > 0) { msgTimer -= dt; if (msgTimer <= 0) msgEl.classList.add('hidden'); }
  if (zoneBannerTimer > 0) { zoneBannerTimer -= dt; if (zoneBannerTimer <= 0) zoneBannerEl.classList.add('hidden'); }

  perfTick();
  if (!dex.open || (state.frames & 3) === 0) renderer.render(zone.scene, camera); // 도감이 열려 있으면 뒤 게임 화면은 4프레임에 한 번만 (아이폰 GPU·메모리 여유)
  photo.afterRender(renderer); // 그린 직후에만 캔버스를 읽을 수 있다 (preserveDrawingBuffer 가 꺼져 있다)
  input.endFrame();
  requestAnimationFrame(frame);
}
frame();
