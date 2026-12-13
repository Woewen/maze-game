// Lantern Keeper — boot, the fixed-step loop and screen flow. Wires
// input, world rules, sound and rendering together; every other module
// does one job and this one conducts.

import { VIEW, LEVELS } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  SCREEN,
  createGame,
  startRun,
  stepRun,
  orderWalkTo,
} from './world.js';
import { render, visibleButtons, boardGeometry } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas, VIEW.width, VIEW.height);
const audio = createAudio();
const game = createGame();

// A garden stands behind the title screen from the first frame.
startRun(game, 0, game.runSeed);
game.screen = SCREEN.title;

const params = new URLSearchParams(location.search);
if (params.has('shot')) {
  const seed = Number(params.get('seed') || 20261213) >>> 0;
  stageShot(game, params.get('shot'), seed);
}

// Fit the 1280x800 stage into the window while keeping its shape.
function fitStage() {
  const scale = Math.min(
    window.innerWidth / VIEW.width,
    window.innerHeight / VIEW.height,
  );
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitStage);
fitStage();

function beginLevel(levelIndex) {
  audio.unlock();
  audio.click();
  startRun(game, levelIndex, (Date.now() % 1000000000) >>> 0);
  audio.startPad();
}

function toMenu() {
  audio.stopPad();
  startRun(game, game.levelIndex, game.runSeed);
  game.screen = SCREEN.title;
}

function handleAction(action) {
  if (action === 'mute') {
    audio.toggleMute();
    return;
  }
  if (game.screen === SCREEN.title) {
    if (action === 'confirm') beginLevel(0);
    if (action === 'level1') beginLevel(0);
    if (action === 'level2') beginLevel(1);
    if (action === 'level3') beginLevel(2);
    return;
  }
  if (action === 'pause') {
    if (game.screen === SCREEN.playing) {
      game.screen = SCREEN.paused;
      audio.stopPad();
    } else if (game.screen === SCREEN.paused) {
      game.screen = SCREEN.playing;
      audio.startPad();
    }
    return;
  }
  if (action === 'restart') {
    beginLevel(game.levelIndex);
    return;
  }
  if (game.screen === SCREEN.won || game.screen === SCREEN.lost) {
    if (action === 'confirm') {
      if (game.screen === SCREEN.won && game.levelIndex < LEVELS.length - 1) {
        beginLevel(game.levelIndex + 1);
      } else {
        beginLevel(game.levelIndex);
      }
    }
  }
}

function handleClick(click) {
  audio.unlock();
  for (const button of visibleButtons(game, audio.muted)) {
    if (click.x < button.x || click.x > button.x + button.w ||
        click.y < button.y || click.y > button.y + button.h) {
      continue;
    }
    if (button.id === 'mute') audio.toggleMute();
    else if (button.id === 'pause') handleAction('pause');
    else if (button.id === 'resume') handleAction('pause');
    else if (button.id === 'restart') beginLevel(game.levelIndex);
    else if (button.id === 'retry' || button.id === 'replay') beginLevel(game.levelIndex);
    else if (button.id === 'next') beginLevel(game.levelIndex + 1);
    else if (button.id === 'menu') toMenu();
    else if (button.id.startsWith('level')) beginLevel(Number(button.id.slice(5)) - 1);
    return;
  }
  if (game.screen !== SCREEN.playing) return;
  const geo = boardGeometry(game.maze);
  const tileX = Math.floor((click.x - geo.originX) / geo.tile);
  const tileY = Math.floor((click.y - geo.originY) / geo.tile);
  if (orderWalkTo(game, tileX, tileY)) audio.click();
}

const EVENT_SOUNDS = {
  step: () => audio.step(),
  firefly: () => audio.firefly(),
  star: () => audio.star(),
  key: () => audio.key(),
  lockedGate: () => audio.lockedGate(),
  wispHit: () => audio.wispHit(),
  win: () => { audio.stopPad(); audio.win(); },
  lose: () => { audio.stopPad(); audio.lose(); },
};

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.25) dt = 0.25;
  game.clock += dt;

  for (const action of input.takeActions()) handleAction(action);
  for (const click of input.takeClicks()) handleClick(click);

  if (game.screen === SCREEN.playing) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = stepRun(game, STEP, input.walkVector());
      for (const event of events) {
        const sound = EVENT_SOUNDS[event];
        if (sound) sound();
      }
      if (game.screen !== SCREEN.playing) break;
    }
  } else {
    accumulator = 0;
  }

  render(ctx, game, audio.muted);
}
requestAnimationFrame(frame);

// A small handle for the maker's own play-tests and screenshot staging.
window.__lantern = { game, startRun, stepRun, orderWalkTo, SCREEN };
