// Gobble Dash — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the spawn pattern. ?shot=title|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createSoundBank } from './audio.js';
import {
  createWorld,
  EVENT_CORN,
  EVENT_ESCAPED,
  EVENT_FEATHER,
  EVENT_HIT,
  EVENT_OVER,
  EVENT_PIE,
  EVENT_SMASH,
  EVENT_STAGE,
} from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sounds = createSoundBank();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      window.__shotInfo = {
        screen: scene.screen,
        score: Math.floor(world.state.score),
        distance: Math.floor(world.state.distancePx / 40),
        stage: world.state.stage,
        lives: world.state.lives,
        over: world.state.over,
      };
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sounds.unlock();
    sounds.gobble();
    announce(`Playing. ${LIVES} lives. Run 1000 metres to escape.`);
  }

  function endGame(escaped) {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (escaped) {
      sounds.escaped();
      announce(`Escaped! Score ${Math.floor(world.state.score)}. Best ${Math.floor(best)}.`);
    } else {
      sounds.caught();
      announce(`Caught. Score ${Math.floor(world.state.score)}. Best ${Math.floor(best)}.`);
    }
  }

  function handleEvents(events) {
    if (events & EVENT_CORN) sounds.pickup();
    if (events & EVENT_FEATHER) sounds.feather();
    if (events & EVENT_PIE) sounds.pickup();
    if (events & EVENT_SMASH) sounds.dash();
    if (events & EVENT_STAGE) {
      sounds.stage();
      announce(`${world.state.stage === 1 ? 'The barn' : 'The kitchen'} — it gets harder now.`);
    }
    if (events & EVENT_HIT) {
      sounds.hit();
      announce(world.state.lives === 1 ? 'Hit. 1 life left. The farmer is close!' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_OVER) endGame(Boolean(events & EVENT_ESCAPED));
  }

  function handleActions(actions, jumpHeld) {
    if (actions & ACTION_MUTE) {
      const muted = sounds.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      sounds.click();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function step(jump, dash) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, false, false, true);
      return;
    }
    const events = world.step(STEP, jump, dash, false);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const input = createInputOnce();
    const actions = input.takeActions();
    handleActions(actions, input.jumpHeld);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let jumped = false;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const jump = !jumped && Boolean(actions & ACTION_JUMP) && screen === SCREEN_PLAY;
        const dash = !jumped && Boolean(actions & ACTION_DASH) && screen === SCREEN_PLAY;
        if (jump) {
          jumped = true;
          if (world.state.player.grounded) sounds.jump();
        }
        if (dash) jumped = true;
        step(jump, dash);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (screen === SCREEN_PLAY) sounds.music(1 / 60);
    renderer.draw(world.state, screen, best);
  }

  let inputInstance = null;
  function createInputOnce() {
    if (inputInstance !== null) return inputInstance;
    inputInstance = createInput(canvas, () => {
      sounds.unlock();
    });
    return inputInstance;
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch the turkey unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Gobble Dash. Press Space or click to run from the farmer.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
