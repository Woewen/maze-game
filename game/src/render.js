// Drawing the dusk garden: hedge walls and stone paths under a lantern's
// warm pool of light, the golden EXIT gate glowing through the dim, a
// minimap that fills in as corridors are explored, and the HUD that
// times and counts the run.

import { VIEW, LEVELS, PALETTE, FONT, PLAYER } from './config.js';
import { SCREEN, exploredShare } from './world.js';
import { isOpen, tileIndex } from './maze.js';

export function formatTime(seconds) {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  const tenths = Math.floor((total * 10) % 10);
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function boardGeometry(maze) {
  const tile = Math.min(VIEW.board.w / maze.cols, VIEW.board.h / maze.rows);
  return {
    tile,
    originX: VIEW.board.x + (VIEW.board.w - tile * maze.cols) / 2,
    originY: VIEW.board.y + (VIEW.board.h - tile * maze.rows) / 2,
  };
}

function tileHash(x, y) {
  let h = Math.imul(x + 1, 0x9e3779b1) ^ Math.imul(y + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Buttons the player can click, by screen. Render draws exactly these
// rectangles and main hit-tests clicks against them.
export function visibleButtons(game, muted) {
  const buttons = [];
  if (game.screen === SCREEN.title) {
    LEVELS.forEach((level, i) => {
      buttons.push({
        id: `level${i + 1}`,
        x: 340 + i * 210,
        y: 548,
        w: 190,
        h: 104,
        label: `Level ${i + 1}`,
      });
    });
    return buttons;
  }
  const panelButtons = [
    { id: 'pause', label: game.screen === SCREEN.paused ? 'Resume' : 'Pause' },
    { id: 'restart', label: 'Restart' },
    { id: 'mute', label: muted ? 'Sound: off' : 'Sound: on' },
  ];
  panelButtons.forEach((b, i) => {
    buttons.push({ ...b, x: VIEW.panel.x + i * 116, y: 724, w: 108, h: 40 });
  });
  if (game.screen === SCREEN.won) {
    if (game.levelIndex < LEVELS.length - 1) {
      buttons.push({ id: 'next', x: 330, y: 592, w: 170, h: 48, label: 'Next garden' });
    }
    buttons.push({ id: 'replay', x: 520, y: 592, w: 150, h: 48, label: 'Replay' });
    buttons.push({ id: 'menu', x: 690, y: 592, w: 150, h: 48, label: 'Menu' });
  }
  if (game.screen === SCREEN.lost) {
    buttons.push({ id: 'retry', x: 390, y: 592, w: 170, h: 48, label: 'Try again' });
    buttons.push({ id: 'menu', x: 590, y: 592, w: 150, h: 48, label: 'Menu' });
  }
  if (game.screen === SCREEN.paused) {
    buttons.push({ id: 'resume', x: 390, y: 470, w: 170, h: 48, label: 'Resume' });
    buttons.push({ id: 'menu', x: 590, y: 470, w: 150, h: 48, label: 'Menu' });
  }
  return buttons;
}

function drawButton(ctx, button, accent = false) {
  ctx.fillStyle = accent ? '#8a5a12' : '#1b2a47';
  roundRect(ctx, button.x, button.y, button.w, button.h, 9);
  ctx.fill();
  ctx.strokeStyle = accent ? PALETTE.gold : PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.bodyBold;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
}

function drawTopBar(ctx, game) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.width, VIEW.topBarHeight);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, VIEW.topBarHeight - 2, VIEW.width, 2);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 26px Georgia, "Times New Roman", serif';
  ctx.fillText('Lantern Keeper', 22, VIEW.topBarHeight / 2);

  const stats = [
    ['TIME', formatTime(game.elapsed)],
    ['STEPS', String(game.steps)],
    ['EXPLORED', `${Math.round(exploredShare(game) * 100)}%`],
  ];
  let x = 430;
  for (const [label, value] of stats) {
    ctx.font = FONT.hudLabel;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(label, x, 18);
    ctx.font = FONT.hudBig;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(value, x, 44);
    x += label === 'EXPLORED' ? 190 : 165;
  }

  const level = LEVELS[game.levelIndex];
  ctx.textAlign = 'right';
  ctx.font = FONT.hudLabel;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText(`LEVEL ${game.levelIndex + 1} OF ${LEVELS.length}`, VIEW.width - 22, 18);
  ctx.font = '700 24px Georgia, "Times New Roman", serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(level.name, VIEW.width - 22, 44);
}

function drawMazeTiles(ctx, game, geo) {
  const { maze } = game;
  const { tile, originX, originY } = geo;
  ctx.fillStyle = '#0e1729';
  ctx.fillRect(VIEW.board.x - 6, VIEW.board.y - 6, VIEW.board.w + 12, VIEW.board.h + 12);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = originX + x * tile;
      const py = originY + y * tile;
      if (isOpen(maze, x, y)) {
        const seen = game.visited[tileIndex(maze, x, y)];
        ctx.fillStyle = seen ? PALETTE.pathLit : PALETTE.path;
        ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
        if (tileHash(x, y) > 0.72) {
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(px + tile * 0.18, py + tile * 0.62, tile * 0.3, Math.max(1.4, tile * 0.06));
        }
      } else {
        ctx.fillStyle = PALETTE.hedge;
        ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
        ctx.fillStyle = PALETTE.hedgeTop;
        const inset = Math.max(1.5, tile * 0.1);
        ctx.fillRect(px + inset, py + inset, tile - inset * 2, tile * 0.34);
        ctx.fillStyle = PALETTE.hedgeShade;
        ctx.fillRect(px, py + tile * 0.82, tile + 0.5, tile * 0.18);
        const speck = tileHash(x * 3 + 1, y * 5 + 2);
        if (speck > 0.55) {
          ctx.fillStyle = 'rgba(190,255,205,0.20)';
          const sx = px + tile * (0.2 + speck * 0.55);
          const sy = py + tile * (0.18 + tileHash(y, x) * 0.3);
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.1, tile * 0.055), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function drawPickups(ctx, game, geo) {
  const { maze, clock } = game;
  const { tile, originX, originY } = geo;
  const centre = (t) => ({
    x: originX + (t.x + 0.5) * tile,
    y: originY + (t.y + 0.5) * tile,
  });

  for (const firefly of maze.fireflies) {
    if (firefly.taken) continue;
    const c = centre(firefly);
    const bob = Math.sin(clock * 2.4 + firefly.phase) * tile * 0.1;
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 0, c.x, c.y + bob, tile * 0.62);
    glow.addColorStop(0, 'rgba(255,233,138,0.85)');
    glow.addColorStop(0.35, 'rgba(255,210,90,0.35)');
    glow.addColorStop(1, 'rgba(255,210,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob, tile * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob, Math.max(2, tile * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const star of maze.stars) {
    if (star.taken) continue;
    const c = centre(star);
    const r = tile * 0.3;
    const pulse = 1 + Math.sin(clock * 3 + star.x) * 0.08;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffe27a';
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const radius = i % 2 === 0 ? r : r * 0.45;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (!maze.key.taken) {
    const c = centre(maze.key);
    const bob = Math.sin(clock * 2.8) * tile * 0.07;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.rotate(-0.5);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(2.4, tile * 0.1);
    ctx.beginPath();
    ctx.arc(-tile * 0.16, 0, tile * 0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-tile * 0.04, 0);
    ctx.lineTo(tile * 0.3, 0);
    ctx.moveTo(tile * 0.18, 0);
    ctx.lineTo(tile * 0.18, tile * 0.14);
    ctx.moveTo(tile * 0.3, 0);
    ctx.lineTo(tile * 0.3, tile * 0.18);
    ctx.stroke();
    ctx.restore();
  }
}

// The golden gate: arch, glowing doorway, beacon and an EXIT sign that
// reads at a glance even when the screenshot is shrunk.
function drawExitGate(ctx, game, geo) {
  const { maze, clock } = game;
  const { tile, originX, originY } = geo;
  const cx = originX + (maze.exit.x + 0.5) * tile;
  const cy = originY + (maze.exit.y + 0.5) * tile;
  const pulse = 0.75 + Math.sin(clock * 2.6) * 0.25;

  const beacon = ctx.createRadialGradient(cx, cy, 0, cx, cy, tile * 2.1);
  beacon.addColorStop(0, `rgba(255,201,77,${0.5 * pulse})`);
  beacon.addColorStop(0.5, `rgba(255,170,50,${0.2 * pulse})`);
  beacon.addColorStop(1, 'rgba(255,170,50,0)');
  ctx.fillStyle = beacon;
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 2.1, 0, Math.PI * 2);
  ctx.fill();

  const w = tile * 0.86;
  const h = tile * 0.98;
  ctx.fillStyle = '#5a3c0d';
  ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
  const doorGlow = ctx.createLinearGradient(cx, cy - h / 2, cx, cy + h / 2);
  doorGlow.addColorStop(0, '#ffe9a8');
  doorGlow.addColorStop(1, '#ffb84d');
  ctx.fillStyle = doorGlow;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.32, cy + h / 2);
  ctx.lineTo(cx - w * 0.32, cy - h * 0.08);
  ctx.quadraticCurveTo(cx, cy - h * 0.52, cx + w * 0.32, cy - h * 0.08);
  ctx.lineTo(cx + w * 0.32, cy + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(2.4, tile * 0.09);
  ctx.stroke();
  ctx.fillStyle = PALETTE.goldDeep;
  ctx.fillRect(cx - w / 2, cy - h / 2, w * 0.16, h);
  ctx.fillRect(cx + w / 2 - w * 0.16, cy - h / 2, w * 0.16, h);

  if (!game.hasKey) {
    // A small padlock tells the story: gate found, key still needed.
    ctx.fillStyle = '#3a2a10';
    roundRect(ctx, cx - tile * 0.15, cy + tile * 0.02, tile * 0.3, tile * 0.26, 3);
    ctx.fill();
    ctx.strokeStyle = '#3a2a10';
    ctx.lineWidth = Math.max(2, tile * 0.07);
    ctx.beginPath();
    ctx.arc(cx, cy + tile * 0.02, tile * 0.11, Math.PI, 0);
    ctx.stroke();
  }

  const labelW = Math.max(52, tile * 1.5);
  const labelH = 22;
  const labelY = cy - h / 2 - labelH - 7;
  ctx.fillStyle = 'rgba(20,14,2,0.88)';
  roundRect(ctx, cx - labelW / 2, labelY, labelW, labelH, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', cx, labelY + labelH / 2 + 1);
}

function drawDarknessAndLantern(ctx, game, geo) {
  const { keeper, clock } = game;
  const { tile, originX, originY } = geo;
  const cx = originX + keeper.x * tile;
  const cy = originY + keeper.y * tile;
  const fuelShare = Math.max(0, keeper.fuel / PLAYER.maxFuel);
  const flicker = 1 + Math.sin(clock * 11) * 0.015 + Math.sin(clock * 23.7) * 0.01;
  const radius = tile * (2.1 + fuelShare * 3.6) * flicker;

  const shade = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius);
  shade.addColorStop(0, 'rgba(6,10,26,0)');
  shade.addColorStop(0.62, 'rgba(6,10,26,0.16)');
  shade.addColorStop(1, 'rgba(6,10,26,0.58)');
  ctx.fillStyle = shade;
  ctx.fillRect(VIEW.board.x - 6, VIEW.board.y - 6, VIEW.board.w + 12, VIEW.board.h + 12);

  const warm = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 0.8);
  warm.addColorStop(0, 'rgba(255,186,92,0.30)');
  warm.addColorStop(0.55, 'rgba(255,160,70,0.12)');
  warm.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = warm;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawWisps(ctx, game, geo) {
  const { tile, originX, originY } = geo;
  for (const wisp of game.wisps) {
    const cx = originX + wisp.x * tile;
    const cy = originY + wisp.y * tile + Math.sin(game.clock * 3 + wisp.phase) * tile * 0.06;
    const r = tile * 0.34;
    const smoke = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.9);
    smoke.addColorStop(0, 'rgba(150,110,230,0.55)');
    smoke.addColorStop(1, 'rgba(150,110,230,0)');
    ctx.fillStyle = smoke;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c1e4d';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.15, r * 0.82, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(cx + r * 0.5, cy + r * 0.75, cx + r * 0.22, cy + r * 0.42);
    ctx.quadraticCurveTo(cx, cy + r * 0.85, cx - r * 0.22, cy + r * 0.42);
    ctx.quadraticCurveTo(cx - r * 0.5, cy + r * 0.75, cx - r * 0.82, cy - r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wispCore;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + side * r * 0.3, cy - r * 0.18, Math.max(1.8, r * 0.13), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawKeeper(ctx, game, geo) {
  const { keeper, clock } = game;
  const { tile, originX, originY } = geo;
  const cx = originX + keeper.x * tile;
  const bob = keeper.moving ? Math.abs(Math.sin(keeper.walkPhase)) * tile * 0.07 : 0;
  const cy = originY + keeper.y * tile - bob;
  const blink = keeper.invulnerable > 0 && Math.floor(clock * 14) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, originY + keeper.y * tile + tile * 0.34, tile * 0.3, tile * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  const cloakW = tile * 0.62;
  const cloakH = tile * 0.78;
  ctx.fillStyle = '#274b73';
  ctx.beginPath();
  ctx.moveTo(cx - cloakW / 2, cy + cloakH / 2);
  ctx.quadraticCurveTo(cx - cloakW / 2, cy - cloakH * 0.28, cx, cy - cloakH / 2);
  ctx.quadraticCurveTo(cx + cloakW / 2, cy - cloakH * 0.28, cx + cloakW / 2, cy + cloakH / 2);
  ctx.quadraticCurveTo(cx, cy + cloakH * 0.34, cx - cloakW / 2, cy + cloakH / 2);
  ctx.fill();
  ctx.strokeStyle = '#16293f';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(cx, cy - cloakH * 0.22, tile * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d3a5c';
  ctx.beginPath();
  ctx.arc(cx, cy - cloakH * 0.3, tile * 0.21, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(cx, cy - cloakH * 0.52, cx - tile * 0.21, cy - cloakH * 0.3);
  ctx.fill();

  // The lantern, held out to the side the keeper faces.
  const lx = cx + keeper.facing * tile * 0.42;
  const ly = cy + tile * 0.05 + Math.sin(clock * 5.2) * tile * 0.02;
  ctx.strokeStyle = '#f2c99a';
  ctx.lineWidth = Math.max(2.4, tile * 0.09);
  ctx.beginPath();
  ctx.moveTo(cx + keeper.facing * tile * 0.2, cy + tile * 0.08);
  ctx.lineTo(lx, ly - tile * 0.14);
  ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lx, ly, 0, lx, ly, tile * 0.75);
  lampGlow.addColorStop(0, 'rgba(255,214,120,0.95)');
  lampGlow.addColorStop(0.4, 'rgba(255,180,80,0.4)');
  lampGlow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(lx, ly, tile * 0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a10';
  const lampW = tile * 0.26;
  const lampH = tile * 0.34;
  roundRect(ctx, lx - lampW / 2, ly - lampH / 2, lampW, lampH, 3);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, lx - lampW * 0.32, ly - lampH * 0.34, lampW * 0.64, lampH * 0.68, 2);
  ctx.fill();
  ctx.restore();
}

function drawClickPath(ctx, game, geo) {
  if (!game.clickPath || game.pathFlash <= 0) return;
  const { tile, originX, originY } = geo;
  ctx.fillStyle = `rgba(255,233,168,${Math.min(0.85, game.pathFlash)})`;
  for (const step of game.clickPath) {
    ctx.beginPath();
    ctx.arc(
      originX + (step.x + 0.5) * tile,
      originY + (step.y + 0.5) * tile,
      Math.max(2, tile * 0.09),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

// The map that fills as you go: explored corridors in amber, hedge walls
// sketched where they border explored ground, the rest still night.
function drawMinimap(ctx, game) {
  const { maze } = game;
  const boxX = VIEW.panel.x;
  const boxY = VIEW.panel.y + 34;
  const boxW = VIEW.panel.w;
  const boxH = 252;
  ctx.fillStyle = PALETTE.mapUnknown;
  roundRect(ctx, boxX, boxY, boxW, boxH, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const cell = Math.min((boxW - 16) / maze.cols, (boxH - 16) / maze.rows);
  const ox = boxX + (boxW - cell * maze.cols) / 2;
  const oy = boxY + (boxH - cell * maze.rows) / 2;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = game.visited[tileIndex(maze, x, y)];
      if (isOpen(maze, x, y)) {
        if (!seen) continue;
        ctx.fillStyle = PALETTE.mapPath;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.4, cell + 0.4);
      } else {
        let bordersSeen = false;
        for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
          const nx = x + d.x;
          const ny = y + d.y;
          if (nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows &&
              game.visited[tileIndex(maze, nx, ny)]) {
            bordersSeen = true;
            break;
          }
        }
        if (!bordersSeen) continue;
        ctx.fillStyle = PALETTE.mapWall;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.4, cell + 0.4);
      }
    }
  }

  const dot = (tx, ty, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (tx + 0.5) * cell, oy + (ty + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const firefly of maze.fireflies) {
    if (!firefly.taken && game.visited[tileIndex(maze, firefly.x, firefly.y)]) {
      dot(firefly.x, firefly.y, '#ffe98a', Math.max(1.6, cell * 0.2));
    }
  }
  if (!maze.key.taken && game.visited[tileIndex(maze, maze.key.x, maze.key.y)]) {
    dot(maze.key.x, maze.key.y, PALETTE.gold, Math.max(2.6, cell * 0.34));
  }
  // The gate is marked on the map from the first step: worth finding,
  // and the map proves how much garden still lies between you and it.
  const ex = ox + (maze.exit.x + 0.5) * cell;
  const ey = oy + (maze.exit.y + 0.5) * cell;
  const er = Math.max(5, cell * 0.62);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(ex, ey - er);
  ctx.lineTo(ex + er, ey);
  ctx.lineTo(ex, ey + er);
  ctx.lineTo(ex - er, ey);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a3c0d';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', ex, ey - er - 9);

  dot(game.keeper.x - 0.5, game.keeper.y - 0.5, '#ffffff', Math.max(3, cell * 0.36));
  ctx.strokeStyle = '#274b73';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + game.keeper.x * cell, oy + game.keeper.y * cell, Math.max(3, cell * 0.36), 0, Math.PI * 2);
  ctx.stroke();
}

function drawPanel(ctx, game) {
  const { panel } = VIEW;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, panel.x - 8, panel.y - 8, panel.w + 16, panel.h + 16, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = FONT.hudLabel;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('MAP — FILLS AS YOU EXPLORE', panel.x, panel.y + 12);
  ctx.textAlign = 'right';
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`${Math.round(exploredShare(game) * 100)}%`, panel.x + panel.w, panel.y + 12);

  drawMinimap(ctx, game);

  let y = panel.y + 316;
  ctx.textAlign = 'left';
  ctx.font = FONT.hudLabel;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('LANTERN OIL', panel.x, y);
  ctx.textAlign = 'right';
  ctx.font = FONT.bodyBold;
  ctx.fillStyle = game.keeper.fuel < 25 ? PALETTE.danger : PALETTE.ink;
  ctx.fillText(`${Math.ceil(game.keeper.fuel)}%`, panel.x + panel.w, y);
  y += 16;
  ctx.fillStyle = '#0e1729';
  roundRect(ctx, panel.x, y, panel.w, 18, 6);
  ctx.fill();
  const fuelShare = Math.max(0, Math.min(1, game.keeper.fuel / PLAYER.maxFuel));
  const oil = ctx.createLinearGradient(panel.x, y, panel.x + panel.w, y);
  oil.addColorStop(0, '#e09a1f');
  oil.addColorStop(1, '#ffc94d');
  ctx.fillStyle = game.keeper.fuel < 25 ? PALETTE.danger : oil;
  if (fuelShare > 0.01) {
    roundRect(ctx, panel.x + 2, y + 2, (panel.w - 4) * fuelShare, 14, 5);
    ctx.fill();
  }

  y += 52;
  const inventory = [
    ['BRASS KEY', game.hasKey ? 'in hand' : 'not found'],
    ['FIREFLIES', `${game.firefliesTaken} caught`],
    ['STARS', `${game.starsTaken} / ${game.maze.stars.length}`],
  ];
  inventory.forEach(([label, value], i) => {
    const ix = panel.x + i * 116;
    ctx.textAlign = 'left';
    ctx.font = FONT.hudLabel;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(label, ix, y);
    ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = i === 0 && game.hasKey ? PALETTE.gold : PALETTE.ink;
    ctx.fillText(value, ix, y + 24);
  });

  y += 72;
  const level = LEVELS[game.levelIndex];
  const best = game.bestTimes[String(game.levelIndex)];
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.textAlign = 'left';
  ctx.fillText(`Par ${formatTime(level.parSeconds)}`, panel.x, y);
  ctx.fillText(best ? `Best ${formatTime(best)}` : 'Best —', panel.x + 116, y);
  ctx.fillText(`Seed ${game.runSeed}`, panel.x + 232, y);

  y += 34;
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.ink;
  wrapText(
    ctx,
    'Find the brass key, then reach the golden EXIT gate before your lantern dies. Fireflies refill the oil; shadow wisps drink it.',
    panel.x,
    y,
    panel.w,
    23,
  );

  y += 96;
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  const help = [
    'WASD / arrows — walk',
    'Click a corridor — walk there',
    'P pause · R restart · M mute',
  ];
  help.forEach((line, i) => ctx.fillText(line, panel.x, y + i * 21));
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

function drawOverlayCard(ctx, title, titleColour) {
  ctx.fillStyle = 'rgba(5,8,18,0.62)';
  ctx.fillRect(0, VIEW.topBarHeight, VIEW.board.x + VIEW.board.w + 14, VIEW.height - VIEW.topBarHeight);
  const card = { x: 250, y: 196, w: 590, h: 452 };
  ctx.fillStyle = 'rgba(17,28,48,0.97)';
  roundRect(ctx, card.x, card.y, card.w, card.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = FONT.heading;
  ctx.fillStyle = titleColour;
  ctx.fillText(title, card.x + card.w / 2, card.y + 52);
  return card;
}

function drawResultStats(ctx, game, card) {
  const r = game.result;
  const rows = [
    ['Time', formatTime(r.time)],
    ['Steps', String(r.steps)],
    ['Explored', `${Math.round(r.explored * 100)}%`],
    ['Fireflies', String(r.fireflies)],
    ['Stars', `${r.stars} / ${game.maze.stars.length}`],
  ];
  const startY = card.y + 196;
  rows.forEach(([label, value], i) => {
    const y = startY + i * 40;
    ctx.textAlign = 'left';
    ctx.font = FONT.body;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(label, card.x + 150, y);
    ctx.textAlign = 'right';
    ctx.font = FONT.bodyBold;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(value, card.x + card.w - 150, y);
  });
}

function drawWinScreen(ctx, game) {
  const card = drawOverlayCard(ctx, 'Through the golden gate!', PALETTE.gold);
  ctx.textAlign = 'center';
  ctx.font = '700 92px Georgia, "Times New Roman", serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(game.result.grade, card.x + card.w / 2, card.y + 128);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText(
    game.result.newBest ? 'A new best time for this garden' : `Level ${game.levelIndex + 1} — ${LEVELS[game.levelIndex].name}`,
    card.x + card.w / 2,
    card.y + 172,
  );
  drawResultStats(ctx, game, card);
}

function drawLoseScreen(ctx, game) {
  const card = drawOverlayCard(ctx, 'The dark took your lantern', '#c9b8ff');
  ctx.textAlign = 'center';
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('The hedges keep their secret tonight.', card.x + card.w / 2, card.y + 104);
  ctx.fillText('Catch more fireflies, and mind the wisps.', card.x + card.w / 2, card.y + 132);
  drawResultStats(ctx, game, card);
}

function drawPauseScreen(ctx) {
  const card = drawOverlayCard(ctx, 'Paused', PALETTE.ink);
  ctx.textAlign = 'center';
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('The lantern waits. P or Esc to walk on.', card.x + card.w / 2, card.y + 120);
}

function drawTitleScreen(ctx, game) {
  ctx.fillStyle = 'rgba(5,8,18,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = FONT.title;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('Lantern Keeper', VIEW.width / 2, 128);
  ctx.font = 'italic 400 22px Georgia, "Times New Roman", serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('Carry your light through the hedge maze at dusk.', VIEW.width / 2, 182);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.inkDim;
  const lines = [
    'Find the brass key, then reach the glowing golden EXIT gate',
    'before your lantern oil runs out. Fireflies refill the light;',
    'shadow wisps drink it. The map fills in as you explore,',
    'and every run is timed and counted.',
    '',
    'WASD / arrow keys to walk · click a corridor to walk there',
    'P pause · R restart · M mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 244 + i * 30));

  ctx.font = FONT.bodyBold;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('Choose a garden — or press Enter', VIEW.width / 2, 516);
  // Garden cards carry their own name, size and par; visibleButtons
  // returns the same rectangles for click handling.
  LEVELS.forEach((level, i) => {
    const card = { x: 340 + i * 210, y: 548, w: 190, h: 104 };
    const best = game.bestTimes[String(i)];
    ctx.fillStyle = 'rgba(27,42,71,0.95)';
    roundRect(ctx, card.x, card.y, card.w, card.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = FONT.hudLabel;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`LEVEL ${i + 1}`, card.x + card.w / 2, card.y + 24);
    ctx.font = '700 21px Georgia, "Times New Roman", serif';
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(level.name, card.x + card.w / 2, card.y + 52);
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(
      `${level.cols}×${level.rows} · par ${formatTime(level.parSeconds)}`,
      card.x + card.w / 2,
      card.y + 76,
    );
    ctx.fillText(best ? `best ${formatTime(best)}` : 'not yet lit', card.x + card.w / 2, card.y + 94);
  });
}

export function render(ctx, game, muted) {
  ctx.fillStyle = PALETTE.sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (!game.maze) return;
  const geo = boardGeometry(game.maze);

  drawMazeTiles(ctx, game, geo);
  drawPickups(ctx, game, geo);
  drawDarknessAndLantern(ctx, game, geo);
  drawClickPath(ctx, game, geo);
  drawExitGate(ctx, game, geo);
  drawWisps(ctx, game, geo);
  drawKeeper(ctx, game, geo);

  if (game.screen === SCREEN.title) {
    // The title sits over the dimmed garden alone — no HUD, no panel —
    // and draws its own garden cards.
    drawTitleScreen(ctx, game);
    return;
  }

  drawTopBar(ctx, game);
  drawPanel(ctx, game);

  if (game.screen === SCREEN.won) drawWinScreen(ctx, game);
  if (game.screen === SCREEN.lost) drawLoseScreen(ctx, game);
  if (game.screen === SCREEN.paused) drawPauseScreen(ctx);

  for (const button of visibleButtons(game, muted)) {
    drawButton(ctx, button, button.id === 'next' || button.id === 'retry');
  }
}
