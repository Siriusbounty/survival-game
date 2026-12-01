// Every pixel of Emberwood: the forest floor, the pond, the trees and rocks, the
// forager and the wolves, the campfire's light punched out of the night, the rain,
// and the HUD in the same wood-and-ember art. All art is drawn in code; no image
// is loaded. The renderer keeps the ground on an offscreen canvas and repaints
// only what moves.
import { CYCLE, FIRE, TORCH, VIEW, WORLD } from './config.js';
import { KIND_BUSH, KIND_MUSHROOM, KIND_ROCK, KIND_TREE } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_WIN = 4;

const FONT_HUD = '600 15px "Trebuchet MS", Verdana, sans-serif';
const FONT_BIG = '700 26px Georgia, "Times New Roman", serif';
const FONT_TITLE = '700 92px Georgia, "Times New Roman", serif';

function hashNoise(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return (((h ^ (h >> 16)) >>> 0) % 1000) / 1000;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  const lightCtx = lightCanvas.getContext('2d');
  const groundCanvas = document.createElement('canvas');
  groundCanvas.width = WORLD.width;
  groundCanvas.height = WORLD.height;
  const groundCtx = groundCanvas.getContext('2d');
  let groundReady = false;
  let time = 0;

  const camera = { x: 0, y: 0, scale: 1 };

  function paintGround(state) {
    const g = groundCtx;
    g.fillStyle = '#3d5a2e';
    g.fillRect(0, 0, WORLD.width, WORLD.height);
    // Mottled meadow: darker and lighter patches, dirt clearings, grass tufts.
    for (let i = 0; i < 2600; i += 1) {
      const x = hashNoise(i, 7) * WORLD.width;
      const y = hashNoise(i, 13) * WORLD.height;
      const r = 14 + hashNoise(i, 29) * 46;
      g.fillStyle = hashNoise(i, 41) < 0.5 ? 'rgba(46,74,34,0.28)' : 'rgba(96,122,58,0.22)';
      g.beginPath();
      g.ellipse(x, y, r, r * 0.7, hashNoise(i, 53) * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 900; i += 1) {
      const x = hashNoise(i, 71) * WORLD.width;
      const y = hashNoise(i, 83) * WORLD.height;
      g.strokeStyle = hashNoise(i, 97) < 0.5 ? '#55703a' : '#6d8a45';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 3, y - 7);
      g.moveTo(x + 5, y);
      g.lineTo(x + 7, y - 8);
      g.stroke();
    }
    for (let i = 0; i < 60; i += 1) {
      const x = hashNoise(i, 101) * WORLD.width;
      const y = hashNoise(i, 113) * WORLD.height;
      g.fillStyle = ['#d97b9c', '#e8c85a', '#c9d6e8'][i % 3];
      g.beginPath();
      g.arc(x, y, 3, 0, Math.PI * 2);
      g.fill();
    }
    // The pond, drawn once: deep water, a pale rim, drifting reeds.
    const pond = state.pond;
    g.fillStyle = '#2e5d6b';
    g.beginPath();
    g.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3f7d90';
    g.beginPath();
    g.ellipse(pond.x, pond.y, pond.rx - 16, pond.ry - 12, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(214,236,240,0.5)';
    g.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      g.beginPath();
      g.ellipse(pond.x - 60 + i * 34, pond.y - 20 + (i % 2) * 44, 34, 7, 0, 0, Math.PI * 2);
      g.stroke();
    }
    groundReady = true;
  }

  function updateCamera(player) {
    camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2));
    camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2));
  }

  function drawPine(x, y, s, variant, depleted) {
    if (depleted) {
      ctx.fillStyle = '#6b4a2c';
      ctx.beginPath();
      ctx.ellipse(x, y, 12 * s, 5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6b3f';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 9 * s, 3.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7fae56';
      ctx.beginPath();
      ctx.arc(x + 8, y - 4, 4, 0, Math.PI * 2);
      ctx.arc(x - 7, y - 6, 3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const greens = ['#2c5226', '#35632c', '#2a4d2a'];
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x + 6, y + 4, 26 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(x - 4 * s, y - 26 * s, 8 * s, 28 * s);
    ctx.fillStyle = greens[variant % 3];
    for (let i = 0; i < 3; i += 1) {
      const w = (34 - i * 9) * s;
      const top = y - (86 - i * 26) * s;
      const base = y - (34 - i * 26) * s;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x - w / 2, base);
      ctx.lineTo(x + w / 2, base);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.moveTo(x, y - 86 * s);
    ctx.lineTo(x - 8 * s, y - 40 * s);
    ctx.lineTo(x + 2 * s, y - 40 * s);
    ctx.closePath();
    ctx.fill();
  }

  function drawRock(x, y, s, variant, depleted) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 5, 20 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = depleted ? '#7d838c' : '#8d939e';
    ctx.beginPath();
    ctx.moveTo(x - 20 * s, y + 4);
    ctx.lineTo(x - 12 * s, y - 16 * s);
    ctx.lineTo(x + 6 * s, y - 20 * s);
    ctx.lineTo(x + 20 * s, y - 2);
    ctx.lineTo(x + 12 * s, y + 8);
    ctx.lineTo(x - 10 * s, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, y - 16 * s);
    ctx.lineTo(x + 6 * s, y - 20 * s);
    ctx.lineTo(x + 2 * s, y - 8 * s);
    ctx.lineTo(x - 8 * s, y - 6 * s);
    ctx.closePath();
    ctx.fill();
    if (!depleted) {
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath();
      ctx.arc(x - 4 * s, y - 12 * s, 3, 0, Math.PI * 2);
      ctx.arc(x + 8 * s, y - 6 * s, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBush(x, y, s, variant, depleted) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 4, 18 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f6b2f';
    ctx.beginPath();
    ctx.arc(x - 8 * s, y - 4, 10 * s, 0, Math.PI * 2);
    ctx.arc(x + 6 * s, y - 6, 12 * s, 0, Math.PI * 2);
    ctx.arc(x + 12 * s, y, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4d7f38';
    ctx.beginPath();
    ctx.arc(x - 2 * s, y - 10, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    if (!depleted) {
      ctx.fillStyle = '#d94f5e';
      const spots = [[-10, -8], [2, -14], [12, -4], [-2, -2], [8, -12]];
      for (const [dx, dy] of spots) {
        ctx.beginPath();
        ctx.arc(x + dx * s, y + dy * s, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(x - 11 * s, y - 9 * s, 1.2, 0, Math.PI * 2);
      ctx.arc(x + 1 * s, y - 15 * s, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawMushroom(x, y, s, depleted, glow) {
    if (depleted) {
      ctx.fillStyle = '#7a6a4f';
      ctx.beginPath();
      ctx.arc(x, y - 2, 3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 3, 9 * s, 3.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(x - 2.5 * s, y - 8 * s, 5 * s, 9 * s);
    ctx.fillStyle = glow ? '#e0533d' : '#c94f3d';
    ctx.beginPath();
    ctx.arc(x, y - 7 * s, 9 * s, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f6ead2';
    ctx.beginPath();
    ctx.arc(x - 4 * s, y - 11 * s, 1.8, 0, Math.PI * 2);
    ctx.arc(x + 3 * s, y - 13 * s, 1.5, 0, Math.PI * 2);
    ctx.arc(x + 5 * s, y - 8 * s, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFire(fire, flicker) {
    const x = fire.x;
    const y = fire.y;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 4, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d939e';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 13, y - 2);
    ctx.lineTo(x + 13, y + 3);
    ctx.moveTo(x + 13, y - 2);
    ctx.lineTo(x - 13, y + 3);
    ctx.stroke();
    const h = 26 + flicker * 8;
    ctx.fillStyle = '#ff7b2e';
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.quadraticCurveTo(x + 13, y - h * 0.45, x + 7, y);
    ctx.quadraticCurveTo(x, y + 4, x - 7, y);
    ctx.quadraticCurveTo(x - 13, y - h * 0.45, x, y - h);
    ctx.fill();
    ctx.fillStyle = '#ffc93d';
    ctx.beginPath();
    ctx.moveTo(x, y - h * 0.62);
    ctx.quadraticCurveTo(x + 8, y - h * 0.3, x + 4, y);
    ctx.quadraticCurveTo(x, y + 3, x - 4, y);
    ctx.quadraticCurveTo(x - 8, y - h * 0.3, x, y - h * 0.62);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.ellipse(x, y - h * 0.22, 3.4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTrap(trap) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(trap.x + 2, trap.y + 3, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!trap.armed) {
      ctx.strokeStyle = '#7a6a4f';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(trap.x - 12 + i * 12, trap.y);
        ctx.lineTo(trap.x - 6 + i * 12, trap.y + 4);
        ctx.stroke();
      }
      return;
    }
    ctx.fillStyle = '#d8c27a';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(trap.x + i * 11 - 4, trap.y + 4);
      ctx.lineTo(trap.x + i * 11, trap.y - 12);
      ctx.lineTo(trap.x + i * 11 + 4, trap.y + 4);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWolf(wolf, t) {
    const x = wolf.x;
    const y = wolf.y;
    const run = wolf.lungeTimer > 0 ? 0 : Math.sin(t * 11 + wolf.x * 0.05) * 3;
    const dir = Math.cos(wolf.angle) >= 0 ? 1 : -1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath();
    ctx.ellipse(x, y, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - dir * 20, y - 4);
    ctx.lineTo(x - dir * 34, y - 12 + run * 0.4);
    ctx.lineTo(x - dir * 30, y + 2);
    ctx.closePath();
    ctx.fill();
    const hx = x + dir * 22;
    ctx.beginPath();
    ctx.arc(hx, y - 5, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6, y - 12);
    ctx.lineTo(hx - 3, y - 20);
    ctx.lineTo(hx + 1, y - 12);
    ctx.moveTo(hx + 3, y - 12);
    ctx.lineTo(hx + 7, y - 20);
    ctx.lineTo(hx + 9, y - 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c3038';
    ctx.beginPath();
    ctx.ellipse(hx + dir * 10, y - 2, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(hx + dir * 3, y - 7, 2.7, 0, Math.PI * 2);
    ctx.arc(hx + dir * 8, y - 7, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2c3038';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    const legSwing = Math.sin(t * 11 + wolf.x * 0.05) * 4;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 6);
    ctx.lineTo(x - 12 + legSwing, y + 14);
    ctx.moveTo(x + 12, y + 6);
    ctx.lineTo(x + 12 - legSwing, y + 14);
    ctx.stroke();
    if (wolf.hp < 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x - 14, y - 30, 28, 5);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(x - 13, y - 29, 26 * (wolf.hp / 3), 3);
    }
  }

  function drawPlayer(player, t, torchTime) {
    const x = player.x;
    const y = player.y;
    const bob = player.moving ? Math.sin(t * 12) * 2 : Math.sin(t * 2.5) * 1;
    const blink = player.invulnerable > 0 && Math.floor(t * 14) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 13, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = '#7a4a2b';
    ctx.beginPath();
    ctx.moveTo(x, y - 26 + bob);
    ctx.quadraticCurveTo(x - 15, y - 2 + bob, x - 13, y + 12);
    ctx.lineTo(x + 13, y + 12);
    ctx.quadraticCurveTo(x + 15, y - 2 + bob, x, y - 26 + bob);
    ctx.fill();
    ctx.fillStyle = '#8f5a34';
    ctx.beginPath();
    ctx.moveTo(x, y - 26 + bob);
    ctx.quadraticCurveTo(x - 9, y - 8 + bob, x - 7, y + 10);
    ctx.lineTo(x + 7, y + 10);
    ctx.quadraticCurveTo(x + 9, y - 8 + bob, x, y - 26 + bob);
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = '#5d3a22';
    ctx.beginPath();
    ctx.arc(x, y - 24 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b1a10';
    ctx.beginPath();
    ctx.arc(x + Math.cos(player.angle) * 3, y - 23 + bob, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(x + Math.cos(player.angle) * 5, y - 23 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // The hatchet, raised while swinging.
    const swing = player.swingTimer > 0 ? 1 - player.swingTimer / 0.45 : 0;
    const armA = player.swingAngle + (swing > 0 ? (1 - swing) * 1.6 - 0.8 : 0);
    const hx = x + Math.cos(armA) * 18;
    const hy = y - 8 + bob + Math.sin(armA) * 18;
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x, y - 8 + bob);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(hx + Math.cos(armA) * 5, hy + Math.sin(armA) * 5, 5, 0, Math.PI * 2);
    ctx.fill();
    if (swing > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${0.65 * (1 - swing)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y - 6, 52, player.swingAngle - 1.1, player.swingAngle + 1.1);
      ctx.stroke();
    }
    // The lantern, swinging at the belt.
    const lx = x - Math.cos(player.angle) * 12 + Math.sin(t * 3) * 2;
    const ly = y + 4 + bob;
    ctx.fillStyle = '#3a2c18';
    ctx.fillRect(lx - 3, ly - 6, 6, 9);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(lx, ly - 1, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (torchTime > 0) {
      ctx.fillStyle = '#ffb347';
      ctx.font = '600 11px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`TORCH ${Math.ceil(torchTime)}s`, x, y - 38);
    }
  }

  function drawGatherRing(state) {
    const target = state.gatherTarget;
    if (target === null || state.gatherProgress <= 0) return;
    const p = state.gatherProgress;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(target.x, target.y - 26, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(target.x, target.y - 26, 14, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
  }

  function drawDarkness(state) {
    const l = lightCtx;
    l.clearRect(0, 0, VIEW.width, VIEW.height);
    l.globalCompositeOperation = 'source-over';
    const dark = Math.min(0.86, (1 - state.light) * 0.88);
    if (dark <= 0.01) return;
    l.fillStyle = `rgba(8,12,30,${dark})`;
    l.fillRect(0, 0, VIEW.width, VIEW.height);
    l.globalCompositeOperation = 'destination-out';
    function hole(wx, wy, radius, strength) {
      const sx = wx - camera.x;
      const sy = wy - camera.y;
      if (sx < -radius || sx > VIEW.width + radius || sy < -radius || sy > VIEW.height + radius) return;
      const g = l.createRadialGradient(sx, sy, radius * 0.12, sx, sy, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = g;
      l.beginPath();
      l.arc(sx, sy, radius, 0, Math.PI * 2);
      l.fill();
    }
    hole(state.player.x, state.player.y, 130, 0.85);
    for (const fire of state.fires) {
      const radius = (state.rain > 0 ? FIRE.rainRadius : FIRE.lightRadius) * (0.96 + Math.sin(time * 7 + fire.x) * 0.05);
      hole(fire.x, fire.y, radius, 0.97);
    }
    if (state.torchTime > 0) hole(state.player.x, state.player.y, TORCH.lightRadius, 0.9);
    if (state.light < 0.5) {
      for (const r of state.resources) {
        if (r.kind === KIND_MUSHROOM && r.hitsLeft > 0) hole(r.x, r.y - 6, 34, 0.5);
      }
    }
    ctx.drawImage(lightCanvas, 0, 0);
    // Warm tint around each fire, laid over the dark.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const fire of state.fires) {
      const sx = fire.x - camera.x;
      const sy = fire.y - camera.y;
      const radius = (state.rain > 0 ? FIRE.rainRadius : FIRE.lightRadius) * 0.7;
      const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, radius);
      g.addColorStop(0, 'rgba(255,150,50,0.20)');
      g.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRain(state) {
    if (state.rain <= 0) return;
    ctx.strokeStyle = 'rgba(180,200,220,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 90; i += 1) {
      const x = ((hashNoise(i, 5) * 1600 + time * 420) % (VIEW.width + 80)) - 40;
      const y = ((hashNoise(i, 11) * 900 + time * 900) % (VIEW.height + 40)) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 16);
    }
    ctx.stroke();
  }

  function drawFireflies(state) {
    if (state.light > 0.4) return;
    ctx.fillStyle = '#d8f79a';
    for (let i = 0; i < 26; i += 1) {
      const bx = hashNoise(i, 17) * WORLD.width;
      const by = hashNoise(i, 23) * WORLD.height;
      const x = bx + Math.sin(time * 0.7 + i * 2.1) * 26 - camera.x;
      const y = by + Math.cos(time * 0.55 + i * 1.3) * 20 - camera.y;
      if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(time * 2 + i);
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * frac), h - 4, 3);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 8, y + h / 2 + 4);
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.ceil(value)), x + w - 8, y + h / 2 + 4);
  }

  function drawHud(state, best) {
    const p = state.player;
    ctx.save();
    // Top-left vitals.
    ctx.fillStyle = 'rgba(12,18,14,0.55)';
    ctx.beginPath();
    ctx.roundRect(14, 12, 268, 108, 10);
    ctx.fill();
    bar(24, 22, 248, 20, p.health / 100, p.health < 30 ? '#c0392b' : '#d94f5e', '♥ HEALTH', p.health);
    bar(24, 48, 248, 20, p.hunger / 100, p.hunger < 25 ? '#e67e22' : '#e8a33d', '◆ HUNGER', p.hunger);
    bar(24, 74, 248, 20, p.warmth / 100, p.warmth < 25 ? '#5dade2' : '#e86a2e', '▲ WARMTH', p.warmth);
    if (state.torchTime > 0) {
      bar(24, 96, 248, 14, state.torchTime / TORCH.burnSeconds, '#ffb347', 'TORCH', state.torchTime);
    }
    // Top-centre day dial.
    const cx = VIEW.width / 2;
    const total = CYCLE.daySeconds + CYCLE.nightSeconds;
    const t = state.phase === 'day' ? state.cycleT : CYCLE.daySeconds + state.cycleT;
    const frac = t / total;
    ctx.fillStyle = 'rgba(12,18,14,0.55)';
    ctx.beginPath();
    ctx.roundRect(cx - 150, 12, 300, 64, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, 60, 13, Math.PI, 0);
    ctx.stroke();
    const a = Math.PI + frac * Math.PI;
    const sx = cx + Math.cos(a) * 13;
    const sy = 60 + Math.sin(a) * 13;
    ctx.fillStyle = state.phase === 'day' ? '#ffd94d' : '#dfe8ff';
    ctx.beginPath();
    ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`DAY ${state.day} — ${state.phase === 'day' ? '☀ Day' : '☾ Night'}${state.rain > 0 ? ' · Rain' : ''}`, cx, 32);
    // Top-right score.
    ctx.fillStyle = 'rgba(12,18,14,0.55)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width - 214, 12, 200, 56, 10);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd98a';
    ctx.font = '700 20px Georgia, serif';
    ctx.fillText(`SCORE ${state.score}`, VIEW.width - 26, 36);
    ctx.fillStyle = '#fff';
    ctx.font = '600 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`Best ${best} · Wolves driven off ${state.wolvesDown}`, VIEW.width - 26, 56);
    // Bottom inventory.
    const items = [
      ['WOOD', state.inv.wood, '#a9804f', ''],
      ['STONE', state.inv.stone, '#9aa0a8', ''],
      ['BERRY', state.inv.berry, '#d94f5e', 'Q eat'],
      ['SHROOM', state.inv.mushroom, '#c94f3d', 'Q eat'],
      ['MEAT', state.inv.meat, '#b06a5a', 'E cook'],
      ['ROAST', state.inv.roast, '#e8a33d', 'Q eat'],
    ];
    const slotW = 98;
    const totalW = items.length * slotW + (items.length - 1) * 8;
    let x0 = (VIEW.width - totalW) / 2;
    const y0 = VIEW.height - 62;
    items.forEach(([name, count, color, hint], i) => {
      const x = x0 + i * (slotW + 8);
      ctx.fillStyle = count > 0 ? 'rgba(20,28,20,0.72)' : 'rgba(20,28,20,0.45)';
      ctx.beginPath();
      ctx.roundRect(x, y0, slotW, 50, 8);
      ctx.fill();
      ctx.strokeStyle = count > 0 ? color : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + 16, y0 + 16, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`×${count}`, x + 28, y0 + 21);
      ctx.font = '700 11px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#d8e4d0';
      ctx.fillText(name, x + 8, y0 + 40);
      if (hint) {
        ctx.font = '600 10px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillStyle = '#ffd98a';
        ctx.textAlign = 'right';
        ctx.fillText(hint, x + slotW - 8, y0 + 40);
      }
    });
    // Build keys, bottom-left.
    ctx.textAlign = 'left';
    ctx.font = '600 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('1 Campfire (3 wood · 2 stone)    2 Spike trap (2 wood · 1 stone)    3 Torch (2 wood)', 16, VIEW.height - 72);
    // Context hint, bottom-centre above the inventory.
    const hint = contextHint(state);
    if (hint) {
      ctx.font = '700 16px "Trebuchet MS", Verdana, sans-serif';
      const w = ctx.measureText(hint).width + 28;
      ctx.fillStyle = 'rgba(12,18,14,0.66)';
      ctx.beginPath();
      ctx.roundRect((VIEW.width - w) / 2, VIEW.height - 122, w, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.textAlign = 'center';
      ctx.fillText(hint, VIEW.width / 2, VIEW.height - 102);
    }
    // Toasts.
    ctx.textAlign = 'center';
    ctx.font = '600 15px "Trebuchet MS", Verdana, sans-serif';
    state.toasts.forEach((toast, i) => {
      ctx.globalAlpha = Math.min(1, toast.ttl);
      ctx.fillStyle = '#fff';
      ctx.fillText(toast.text, VIEW.width / 2, 92 + i * 22);
    });
    ctx.globalAlpha = 1;
    // Low-health pulse.
    if (p.health < 30) {
      const pulse = 0.10 + 0.06 * Math.sin(time * 6);
      const g = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.32, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.72);
      g.addColorStop(0, 'rgba(192,57,43,0)');
      g.addColorStop(1, `rgba(192,57,43,${pulse})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    ctx.restore();
  }

  function contextHint(state) {
    const target = state.gatherTarget;
    if (target !== null) {
      if (target.kind === KIND_TREE) return 'E — Chop the pine  (+2 Wood)';
      if (target.kind === KIND_ROCK) return 'E — Break the rock  (+2 Stone)';
      if (target.kind === KIND_BUSH) return 'E — Pick berries  (+2 Berries)';
      return 'E — Gather the mushroom  (+1 Mushroom)';
    }
    const near = state.fires.length > 0;
    if (near) {
      let bestD = Infinity;
      for (const f of state.fires) bestD = Math.min(bestD, Math.hypot(f.x - state.player.x, f.y - state.player.y));
      if (bestD < 100) {
        if (state.inv.meat > 0) return 'E — Cook the raw meat at the fire';
        if (state.inv.wood > 0) return 'E — Feed the fire with wood';
        return 'Warm by the fire — wolves keep their distance';
      }
    }
    if (state.phase === 'night') return 'Night! Get to your campfire — or light a torch (3)';
    if (state.inv.wood >= 3 && state.inv.stone >= 2 && state.fires.length === 0) return 'You can build a campfire — press 1';
    return 'WASD move · E gather · Click / Space swing the hatchet';
  }

  function panel(title, lines, best) {
    ctx.fillStyle = 'rgba(8,14,11,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffd98a';
    ctx.textAlign = 'center';
    let size = 92;
    ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
    while (size > 40 && ctx.measureText(title).width > VIEW.width - 80) {
      size -= 4;
      ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
    }
    ctx.fillText(title, VIEW.width / 2, 240);
    ctx.fillStyle = '#fff';
    ctx.font = FONT_BIG;
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 310 + i * 40);
    });
    ctx.font = '600 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#cfe8c0';
    ctx.fillText(`Best score ${best} — Press Space or click to play again`, VIEW.width / 2, 310 + lines.length * 40 + 26);
  }

  function draw(state, screen, best) {
    time += 1 / 60;
    if (!groundReady) paintGround(state);
    updateCamera(state.player);
    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.translate(-camera.x, -camera.y);
    ctx.drawImage(groundCanvas, 0, 0);
    const flicker = Math.sin(time * 9) * 0.5 + Math.sin(time * 23) * 0.5;
    for (const trap of state.traps) drawTrap(trap);
    for (const fire of state.fires) drawFire(fire, flicker);
    // Resources, wolves, pickups and the player, sorted by depth.
    const drawables = [];
    for (const r of state.resources) drawables.push({ y: r.y, fn: () => {
      if (r.kind === KIND_TREE) drawPine(r.x, r.y, 1, r.variant, r.hitsLeft <= 0);
      else if (r.kind === KIND_ROCK) drawRock(r.x, r.y, 1, r.variant, r.hitsLeft <= 0);
      else if (r.kind === KIND_BUSH) drawBush(r.x, r.y, 1, r.variant, r.hitsLeft <= 0);
      else drawMushroom(r.x, r.y, 1, r.hitsLeft <= 0, state.light < 0.5);
    } });
    for (const p of state.pickups) drawables.push({ y: p.y, fn: () => {
      ctx.fillStyle = '#b06a5a';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 10, 7, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8b4a0';
      ctx.beginPath();
      ctx.ellipse(p.x - 2, p.y - 2, 5, 3, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } });
    for (const wolf of state.wolves) {
      if (wolf.hp > 0) drawables.push({ y: wolf.y, fn: () => drawWolf(wolf, time) });
    }
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state.player, time, state.torchTime) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawGatherRing(state);
    ctx.restore();
    drawFireflies(state);
    drawRain(state);
    drawDarkness(state);
    // Vignette: the world's mood at the edges of the frame.
    const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(8,14,11,0.45)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#ffd98a';
      ctx.font = FONT_TITLE;
      ctx.textAlign = 'center';
      ctx.fillText('EMBERWOOD', VIEW.width / 2, 250);
      ctx.fillStyle = '#fff';
      ctx.font = 'italic 700 26px Georgia, serif';
      ctx.fillText('Survive the Long Night', VIEW.width / 2, 292);
      ctx.font = '600 18px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#e8e4d0';
      ctx.fillText('Gather wood, stone and berries by day. Build a campfire before dark.', VIEW.width / 2, 348);
      ctx.fillText('When the ash-wolves come, the fire is the only safe place.', VIEW.width / 2, 376);
      ctx.fillStyle = '#ffd98a';
      ctx.font = '700 18px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('WASD move · E gather / cook · Click or Space swing · 1 campfire · 2 trap · 3 torch · Q eat · P pause', VIEW.width / 2, 438);
      ctx.fillStyle = '#fff';
      ctx.font = '700 22px Georgia, serif';
      ctx.fillText(`Best score ${best} — Press Space or click to begin`, VIEW.width / 2, 500);
      ctx.font = '600 14px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#cfe8c0';
      ctx.fillText('Survive 3 nights. Dawn of day 4 is yours.', VIEW.width / 2, 534);
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,14,11,0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#fff';
      ctx.font = FONT_TITLE;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW.width / 2, 330);
      ctx.font = '600 18px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('Press P or Space to keep surviving', VIEW.width / 2, 380);
    } else if (screen === SCREEN_OVER) {
      panel('THE EMBERWOOD CLAIMS YOU', [
        `You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} — score ${state.score}`,
        `${state.gathers} gathers · ${state.wolvesDown} wolves driven off · ${state.cooks} meals cooked`,
      ], best);
    } else if (screen === SCREEN_WIN) {
      panel('DAWN BREAKS — YOU SURVIVED', [
        `Three nights in the Emberwood, and the sun is yours — score ${state.score}`,
        `${state.gathers} gathers · ${state.wolvesDown} wolves driven off · ${state.cooks} meals cooked`,
      ], best);
    }
  }

  return { draw, camera };
}
