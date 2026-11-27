// The screenshot scenes behind ?shot=title|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (jump when a hazard is close, dash when the farmer is near, grab the
// corn when it is safe), so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_BLADE, KIND_PUDDLE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 4;
const PLAY_SECONDS = 55;
const END_LIMIT_SECONDS = 300;

/** px ahead of the turkey's front at which the autopilot jumps a ground hazard. */
const JUMP_RANGE = 130;
/** px ahead at which it jumps a swinging blade (earlier: the knife moves). */
const BLADE_JUMP_RANGE = 175;

/** The next solid hazard the turkey will meet, or null. */
function nextHazard(state) {
  let best = null;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active || item.kind === KIND_PUDDLE) continue;
    if (item.x + item.width < FIELD.width * 0.2) continue;
    if (best === null || item.x < best.x) best = item;
  }
  return best;
}

/** Jump when a hazard is in range and the turkey is on the ground; dash when the farmer closes in. */
function autopilot(state, skillful) {
  const player = state.player;
  const hazard = nextHazard(state);
  let jump = false;
  let dash = false;
  if (skillful && player.grounded && hazard !== null) {
    // distance from the turkey's front (x 358) to the hazard's left edge.
    const distance = hazard.x - 358;
    const range = hazard.kind === KIND_BLADE ? BLADE_JUMP_RANGE : JUMP_RANGE;
    if (distance < range && distance > -20) jump = true;
  }
  if (skillful && player.dashCooldown <= 0 && state.farmer.x > 190) dash = true;
  return { jump, dash };
}

/**
 * Set `world` to the named scene (title, play or end; any other name is title) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) world.step(STEP, false, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const skillful = name === 'play';
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const intent = autopilot(world.state, skillful);
    if (world.step(STEP, intent.jump, intent.dash, false) & EVENT_OVER) break;
  }
  const over = world.state.over !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
}
