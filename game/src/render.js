// Gobble Dash — every pixel the player sees, drawn with the canvas 2D API: the
// turkey, the farmer, the farmyard / barn / kitchen, the hazards, the HUD and the
// title, pause and end screens. Original art, drawn in code; no image files.
import { FIELD, FONT, PALETTE, PX_PER_METRE, STAGES, TURKEY } from './config.js';
import { FARMER } from './config.js';
import { KIND_BLADE, KIND_FENCE, KIND_HAY, KIND_OVEN, KIND_PUDDLE } from './world.js';
import { BLADE_ROPE, BLADE_SPEED, BLADE_SWING } from './world.js';
import { PICKUP_CORN, PICKUP_FEATHER, PICKUP_PIE } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  ctx.fill();
}

function heart(ctx, x, y, size, filled) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.9);
  ctx.bezierCurveTo(x - size * 1.2, y, x - size * 0.6, y - size, x, y - size * 0.3);
  ctx.bezierCurveTo(x + size * 0.6, y - size, x + size * 1.2, y, x, y + size * 0.9);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#ff5a6e';
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255, 246, 224, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawCloud(ctx, x, y, scale) {
  ctx.fillStyle = PALETTE.cloud;
  ellipse(ctx, x, y, 46 * scale, 18 * scale);
  ellipse(ctx, x - 28 * scale, y + 6 * scale, 30 * scale, 14 * scale);
  ellipse(ctx, x + 30 * scale, y + 6 * scale, 32 * scale, 14 * scale);
}

function drawPumpkin(ctx, x, y, size) {
  ctx.fillStyle = PALETTE.pumpkin;
  ellipse(ctx, x, y, size, size * 0.78);
  ctx.fillStyle = '#d45f16';
  ellipse(ctx, x - size * 0.45, y, size * 0.32, size * 0.6);
  ellipse(ctx, x + size * 0.45, y, size * 0.32, size * 0.6);
  ctx.strokeStyle = '#5d8a38';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.7);
  ctx.quadraticCurveTo(x + 4, y - size * 1.15, x + 12, y - size * 1.1);
  ctx.stroke();
}

function drawTurkey(ctx, state, centreX, feetY, scale) {
  const player = state.player;
  const x = centreX;
  const airborne = !player.grounded;
  const dashing = player.dashTime > 0;
  const blink = player.invulnerable > 0 && Math.floor(state.elapsed * 14) % 2 === 0;
  const phase = player.runPhase;
  const lean = dashing ? 0.28 : airborne ? 0.12 : 0.06;

  ctx.save();
  ctx.translate(x, feetY);
  ctx.scale(scale, scale);
  ctx.rotate(state.over === 'caught' ? 0.35 : lean * 0.4);
  if (blink) ctx.globalAlpha = 0.45;

  // Shield glow from a golden feather.
  if (player.shieldTime > 0) {
    ctx.strokeStyle = 'rgba(255, 217, 77, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -30, 52 + Math.sin(state.elapsed * 6) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Legs: two scrawny legs pumping; tucked when airborne.
  ctx.strokeStyle = '#e8a33c';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const legSwing = airborne ? 0.5 : Math.sin(phase) * 0.7;
  ctx.beginPath();
  ctx.moveTo(-6, -14);
  ctx.lineTo(-6 + legSwing * 14, 0);
  ctx.moveTo(8, -14);
  ctx.lineTo(8 - legSwing * 14, 0);
  ctx.stroke();

  // Tail fan: five autumn feathers fanned behind.
  ctx.save();
  ctx.translate(-22, -26);
  for (let index = 0; index < 5; index += 1) {
    const angle = -0.9 + index * 0.45;
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.tailFeathers[index];
    ctx.beginPath();
    ctx.ellipse(-14, 0, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
    ctx.beginPath();
    ctx.ellipse(-30, 0, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Body: a plump brown oval.
  ctx.fillStyle = PALETTE.turkeyBody;
  ellipse(ctx, 0, -28, 30, 24);
  ctx.fillStyle = PALETTE.turkeyWing;
  const wingFlap = airborne ? -0.9 : Math.sin(phase * 1.4) * 0.25;
  ctx.save();
  ctx.translate(-2, -28);
  ctx.rotate(wingFlap);
  ctx.beginPath();
  ctx.ellipse(-4, 0, 18, 10, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Head, beak, wattle and a worried eye.
  ctx.fillStyle = PALETTE.turkeyHead;
  ellipse(ctx, 24, -52, 13, 12);
  ctx.fillStyle = PALETTE.turkeyBeak;
  ctx.beginPath();
  ctx.moveTo(34, -54);
  ctx.lineTo(46, -50);
  ctx.lineTo(34, -47);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.turkeyWattle;
  ctx.beginPath();
  ctx.ellipse(32, -42, 4, 8, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1410';
  ellipse(ctx, 28, -55, 2.6, 3.4);
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, 29, -56.5, 1, 1.2);

  ctx.restore();
}

function drawFarmer(ctx, state, centreX, feetY, scale, grab = false) {
  const farmer = state.farmer;
  const x = centreX;
  const phase = state.elapsed * 11;
  const legSwing = Math.sin(phase) * 0.6;

  ctx.save();
  ctx.translate(x, feetY);
  ctx.scale(scale, scale);
  if (farmer.lunge && !grab) ctx.rotate(0.12);

  // Legs in blue overalls, pumping.
  ctx.strokeStyle = PALETTE.farmerOveralls;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -34);
  ctx.lineTo(-8 + legSwing * 16, 0);
  ctx.moveTo(8, -34);
  ctx.lineTo(8 - legSwing * 16, 0);
  ctx.stroke();

  // Red shirt and overall straps.
  ctx.fillStyle = PALETTE.farmerShirt;
  roundRect(ctx, -20, -72, 40, 42, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.farmerOveralls;
  ctx.fillRect(-14, -72, 7, 26);
  ctx.fillRect(7, -72, 7, 26);
  ctx.fillRect(-20, -40, 40, 12);

  // One arm reaches forward with a pitchfork; the other pumps.
  ctx.strokeStyle = PALETTE.farmerSkin;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(16, -62);
  ctx.lineTo(34 + Math.sin(phase) * 4, -44);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-16, -62);
  ctx.lineTo(-30, -40 - legSwing * 10);
  ctx.stroke();

  // Pitchfork.
  ctx.strokeStyle = '#8a6a44';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(36, -92);
  ctx.lineTo(44, -20);
  ctx.stroke();
  ctx.strokeStyle = '#c9ced6';
  ctx.lineWidth = 3;
  for (let tine = -1; tine <= 1; tine += 1) {
    ctx.beginPath();
    ctx.moveTo(36 + tine * 7, -92);
    ctx.lineTo(38 + tine * 8, -106);
    ctx.stroke();
  }

  // Head: angry brows, moustache, straw hat.
  ctx.fillStyle = PALETTE.farmerSkin;
  ellipse(ctx, 0, -84, 15, 14);
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.ellipse(0, -74, 10, 4, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#1c1410';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-9, -90);
  ctx.lineTo(-2, -87);
  ctx.moveTo(9, -90);
  ctx.lineTo(2, -87);
  ctx.stroke();
  ctx.fillStyle = '#1c1410';
  ellipse(ctx, -6, -85, 1.8, 2.2);
  ellipse(ctx, 6, -85, 1.8, 2.2);
  // Straw hat.
  ctx.fillStyle = PALETTE.farmerHat;
  ellipse(ctx, 0, -94, 24, 5);
  ctx.beginPath();
  ctx.ellipse(0, -98, 13, 8, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#e5534b';
  ctx.fillRect(-13, -97, 26, 3);

  // "!" when he lunges.
  if (farmer.lunge && !grab) {
    ctx.fillStyle = '#fff6e0';
    ctx.font = `900 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', 34, -118);
  }
  ctx.restore();
}

function drawHay(ctx, item) {
  ctx.fillStyle = '#d9a83c';
  roundRect(ctx, item.x, item.y, item.width, item.height, 10);
  ctx.fill();
  ctx.strokeStyle = '#a87c22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(item.x + 8, item.y + 16);
  ctx.quadraticCurveTo(item.x + item.width / 2, item.y + 30, item.x + item.width - 8, item.y + 14);
  ctx.moveTo(item.x + 8, item.y + 38);
  ctx.quadraticCurveTo(item.x + item.width / 2, item.y + 52, item.x + item.width - 8, item.y + 36);
  ctx.stroke();
  ctx.strokeStyle = '#7a4a26';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(item.x + item.width / 2 - 10, item.y);
  ctx.lineTo(item.x + item.width / 2 - 10, item.y + item.height);
  ctx.moveTo(item.x + item.width / 2 + 10, item.y);
  ctx.lineTo(item.x + item.width / 2 + 10, item.y + item.height);
  ctx.stroke();
}

function drawFence(ctx, item) {
  ctx.fillStyle = PALETTE.fence;
  ctx.fillRect(item.x, item.y, 8, item.height);
  ctx.fillRect(item.x + item.width - 8, item.y, 8, item.height);
  ctx.fillRect(item.x - 6, item.y + 12, item.width + 12, 9);
  ctx.fillRect(item.x - 6, item.y + 40, item.width + 12, 9);
  ctx.fillStyle = '#e5534b';
  ellipse(ctx, item.x + item.width / 2, item.y - 8, 12, 8);
}

function drawOven(ctx, item, flameLevel) {
  // Body and door.
  ctx.fillStyle = PALETTE.ovenBody;
  roundRect(ctx, item.x, item.y, item.width, item.height, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.ovenDoor;
  roundRect(ctx, item.x + 12, item.y + 16, item.width - 24, item.height - 30, 6);
  ctx.fill();
  // Glowing door window.
  ctx.fillStyle = flameLevel > 0.55 ? '#ff8a2a' : '#5a3a22';
  roundRect(ctx, item.x + 26, item.y + 30, item.width - 52, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#c9ced6';
  ctx.fillRect(item.x + 18, item.y + 66, item.width - 36, 6);
  // Chimney with a puff of smoke.
  ctx.fillStyle = '#4a4440';
  ctx.fillRect(item.x + item.width - 30, item.y - 22, 18, 24);
  ctx.fillStyle = 'rgba(255, 248, 230, 0.5)';
  ellipse(ctx, item.x + item.width - 20, item.y - 34, 10, 7);
  // The flame jet on top: three tongues, tall only when the jet is on.
  if (flameLevel > 0.25) {
    const height = 100 * flameLevel;
    for (let tongue = 0; tongue < 3; tongue += 1) {
      ctx.fillStyle = PALETTE.flame[tongue];
      ctx.beginPath();
      const baseX = item.x + 24 + tongue * 32;
      ctx.moveTo(baseX, item.y + 2);
      ctx.quadraticCurveTo(baseX - 12, item.y - height * 0.55, baseX + 2, item.y - height * (0.9 - tongue * 0.12));
      ctx.quadraticCurveTo(baseX + 16, item.y - height * 0.5, baseX + 14, item.y + 2);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawBlade(ctx, item, tip) {
  // A low branch the knife hangs from.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(item.x - 70, item.y - 6);
  ctx.lineTo(item.x + 70, item.y + 4);
  ctx.stroke();
  ctx.fillStyle = '#5d8a38';
  ellipse(ctx, item.x - 52, item.y - 14, 14, 7, -0.4);
  ellipse(ctx, item.x + 48, item.y - 4, 14, 7, 0.4);
  ctx.strokeStyle = '#8a6a44';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(item.x, item.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  // The carving knife: wooden handle, wide steel blade.
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(tip.angle + Math.PI / 2);
  ctx.fillStyle = PALETTE.knifeHandle;
  roundRect(ctx, -6, -26, 12, 26, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.knifeBlade;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(8, 0);
  ctx.lineTo(0, 46);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-3, 4);
  ctx.lineTo(-1, 34);
  ctx.stroke();
  ctx.restore();
}

function drawPuddle(ctx, item) {
  ctx.fillStyle = '#6e4a26';
  ellipse(ctx, item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2 + 4);
  ctx.fillStyle = 'rgba(255, 246, 224, 0.35)';
  ellipse(ctx, item.x + item.width / 2 - 18, item.y + 4, 22, 3);
  ctx.fillStyle = '#fff6e0';
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('MUD — SLOWS YOU DOWN', item.x + item.width / 2, item.y - 8);
}

function drawCorn(ctx, item, time) {
  const bobY = Math.sin(item.bob) * 4;
  ctx.save();
  ctx.translate(item.x, item.y + bobY);
  ctx.fillStyle = PALETTE.cornHusk;
  ctx.beginPath();
  ctx.moveTo(-12, 10);
  ctx.quadraticCurveTo(-22, 16, -16, 26);
  ctx.lineTo(-6, 12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, 10);
  ctx.quadraticCurveTo(22, 16, 16, 26);
  ctx.lineTo(6, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.corn;
  ellipse(ctx, 0, 0, 12, 16);
  ctx.fillStyle = '#d9a83c';
  for (let row = -1; row <= 1; row += 1) {
    for (let col = -1; col <= 1; col += 1) {
      ellipse(ctx, col * 6, row * 8, 2, 2.6);
    }
  }
  ctx.restore();
}

function drawFeather(ctx, item, time) {
  const glow = 0.6 + 0.4 * Math.sin(time * 5);
  ctx.save();
  ctx.translate(item.x, item.y + Math.sin(item.bob) * 4);
  ctx.strokeStyle = `rgba(255, 217, 77, ${glow})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(-0.6);
  ctx.fillStyle = PALETTE.featherGold;
  ctx.beginPath();
  ctx.ellipse(0, -6, 9, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9962a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(0, 16);
  ctx.stroke();
  ctx.restore();
}

function drawPie(ctx, item, time) {
  ctx.save();
  ctx.translate(item.x, item.y + Math.sin(item.bob) * 4);
  ctx.fillStyle = PALETTE.pie;
  ctx.beginPath();
  ctx.moveTo(-16, 10);
  ctx.lineTo(16, 10);
  ctx.lineTo(0, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8b06a';
  ctx.beginPath();
  ctx.moveTo(-16, 10);
  ctx.lineTo(16, 10);
  ctx.lineTo(16, 14);
  ctx.lineTo(-16, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ellipse(ctx, 2, -2, 5, 4);
  ctx.restore();
}

function drawBackground(ctx, state) {
  const stage = state.stage;
  const scroll = state.scroll;
  const skyTop = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  skyTop.addColorStop(0, PALETTE.skyTop[stage]);
  skyTop.addColorStop(0.62, PALETTE.skyBottom[stage]);
  skyTop.addColorStop(0.621, PALETTE.ground[stage]);
  skyTop.addColorStop(1, PALETTE.ground[stage]);
  ctx.fillStyle = skyTop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  if (stage === 2) {
    // The kitchen: tiled wall, a window onto the farm, hanging pans.
    ctx.fillStyle = '#c98f5e';
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    ctx.strokeStyle = 'rgba(120, 70, 30, 0.5)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 8; row += 1) {
      ctx.beginPath();
      ctx.moveTo(0, row * 78);
      ctx.lineTo(FIELD.width, row * 78);
      ctx.stroke();
    }
    for (let col = 0; col < 17; col += 1) {
      ctx.beginPath();
      ctx.moveTo(col * 78, 0);
      ctx.lineTo(col * 78, FIELD.groundY);
      ctx.stroke();
    }
    // Window with the farm outside.
    ctx.fillStyle = '#7a4a26';
    roundRect(ctx, 880, 90, 300, 220, 10);
    ctx.fill();
    ctx.fillStyle = '#fde6a8';
    ctx.fillRect(896, 106, 268, 188);
    ctx.fillStyle = '#f7b733';
    ellipse(ctx, 1000, 160, 34, 34);
    ctx.fillStyle = '#7fae4c';
    ctx.fillRect(896, 250, 268, 44);
    ctx.fillStyle = '#fff6e0';
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('THE KITCHEN — ALMOST FREE!', 1030, 330);
    // Hanging pans.
    for (let index = 0; index < 4; index += 1) {
      const x = 120 + index * 110;
      ctx.strokeStyle = '#5a3a22';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x, 84);
      ctx.stroke();
      ctx.fillStyle = index % 2 === 0 ? '#3a3a3a' : '#8a6a44';
      ellipse(ctx, x, 112, 26, 8);
    }
    // Wooden floor.
    ctx.fillStyle = '#8a5a30';
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.strokeStyle = 'rgba(60, 35, 15, 0.6)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 3; row += 1) {
      ctx.beginPath();
      ctx.moveTo(0, FIELD.groundY + 30 + row * 30);
      ctx.lineTo(FIELD.width, FIELD.groundY + 30 + row * 30);
      ctx.stroke();
    }
    return;
  }

  // Sun and clouds.
  ctx.fillStyle = PALETTE.sun;
  ellipse(ctx, 1060, 110, 52, 52);
  for (let index = 0; index < 5; index += 1) {
    const x = (((index * 397 - scroll * 0.12) % 1560) + 1560) % 1560 - 140;
    drawCloud(ctx, x, 70 + index * 34, 0.8 + (index % 3) * 0.25);
  }

  // Far hills, then near hills with a barn silhouette in the barn stage.
  ctx.fillStyle = PALETTE.hillFar[stage];
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  for (let x = 0; x <= FIELD.width; x += 40) {
    const worldX = x + scroll * 0.3;
    ctx.lineTo(x, FIELD.groundY - 90 - Math.sin(worldX * 0.004) * 46 - Math.sin(worldX * 0.011) * 18);
  }
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.hillNear[stage];
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  for (let x = 0; x <= FIELD.width; x += 40) {
    const worldX = x + scroll * 0.55;
    ctx.lineTo(x, FIELD.groundY - 34 - Math.sin(worldX * 0.006 + 2) * 22);
  }
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.closePath();
  ctx.fill();

  if (stage === 1) {
    // The big red barn on the horizon.
    const barnX = (((-scroll * 0.55) % 2200) + 2200) % 2200 - 500;
    ctx.fillStyle = PALETTE.barnRed;
    ctx.fillRect(barnX, FIELD.groundY - 190, 260, 190);
    ctx.beginPath();
    ctx.moveTo(barnX - 16, FIELD.groundY - 190);
    ctx.lineTo(barnX + 130, FIELD.groundY - 260);
    ctx.lineTo(barnX + 276, FIELD.groundY - 190);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.barnTrim;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(barnX + 130, FIELD.groundY - 190);
    ctx.lineTo(barnX + 130, FIELD.groundY);
    ctx.moveTo(barnX, FIELD.groundY - 190);
    ctx.lineTo(barnX + 260, FIELD.groundY);
    ctx.moveTo(barnX + 260, FIELD.groundY - 190);
    ctx.lineTo(barnX, FIELD.groundY);
    ctx.stroke();
  }

  // Fence posts scrolling past.
  ctx.fillStyle = PALETTE.fence;
  for (let index = 0; index < 16; index += 1) {
    const x = (((index * 92 - scroll * 0.75) % 1472) + 1472) % 1472 - 96;
    ctx.fillRect(x, FIELD.groundY - 52, 8, 52);
    ctx.fillRect(x - 40, FIELD.groundY - 44, 96, 6);
    ctx.fillRect(x - 40, FIELD.groundY - 26, 96, 6);
  }

  // Ground: grass strip, dirt, pumpkins.
  ctx.fillStyle = PALETTE.grass[stage];
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 16);
  ctx.fillStyle = PALETTE.ground[stage];
  ctx.fillRect(0, FIELD.groundY + 16, FIELD.width, FIELD.height - FIELD.groundY - 16);
  for (let index = 0; index < 6; index += 1) {
    const x = (((index * 263 - scroll) % 1578) + 1578) % 1578 - 150;
    drawPumpkin(ctx, x, FIELD.groundY + 78, 16 + (index % 3) * 4);
  }
}

function drawHUD(ctx, state, best, distanceMetres) {
  const scoreText = String(Math.floor(state.score));
  const distanceText = `${Math.floor(distanceMetres)}m / ${1000}m`;

  // Top-left: score panel.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 16, 14, 218, 72, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', 32, 38);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 28px ${FONT}`;
  ctx.fillText(scoreText, 32, 68);

  // Top-centre: the escape progress bar with stage ticks.
  const barX = 420;
  const barWidth = 440;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, barX - 12, 14, barWidth + 24, 72, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`ESCAPE — ${STAGES[state.stage].name}`, barX + barWidth / 2, 36);
  ctx.fillStyle = 'rgba(255, 246, 224, 0.25)';
  roundRect(ctx, barX, 48, barWidth, 12, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.good;
  roundRect(ctx, barX, 48, Math.min(barWidth, (barWidth * distanceMetres) / 1000), 12, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.panelEdge;
  for (const tick of [300, 700]) {
    ctx.fillRect(barX + (barWidth * tick) / 1000 - 1, 46, 2, 16);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 16px ${FONT}`;
  ctx.fillText(distanceText, barX + barWidth / 2, 80);

  // Top-right: hearts (lives) and the farmer meter.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 1030, 14, 234, 72, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let index = 0; index < 3; index += 1) {
    heart(ctx, 1078 + index * 34, 42, 11, index < state.lives);
  }
  ctx.fillStyle = state.farmer.lunge ? PALETTE.danger : PALETTE.muted;
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(state.farmer.lunge ? 'FARMER IS LUNGING!' : 'FARMER', 1046, 74);
  const gap = Math.max(0, Math.min(1, (TURKEY.x - state.farmer.x) / 240));
  ctx.fillStyle = 'rgba(255, 246, 224, 0.25)';
  roundRect(ctx, 1140, 64, 108, 10, 5);
  ctx.fill();
  ctx.fillStyle = state.farmer.lunge ? PALETTE.danger : '#e8a33c';
  roundRect(ctx, 1140, 64, 108 * gap, 10, 5);
  ctx.fill();

  // Dash cooldown, bottom-left.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 16, 664, 150, 34, 10);
  ctx.fill();
  ctx.fillStyle = state.player.dashCooldown <= 0 ? PALETTE.featherGold : PALETTE.muted;
  ctx.font = `900 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(state.player.dashCooldown <= 0 ? 'DASH READY [SHIFT]' : 'DASH…', 28, 687);

  // Best score, bottom-right.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`BEST ${Math.floor(best)}`, 1264, 687);

  // Stage banner.
  if (state.bannerTime > 0) {
    const alpha = Math.min(1, state.bannerTime);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(43, 26, 14, 0.9)';
    ctx.lineWidth = 8;
    ctx.strokeText(state.banner, FIELD.width / 2, 190);
    ctx.fillText(state.banner, FIELD.width / 2, 190);
    ctx.restore();
  }
}

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, width, height, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function bigText(ctx, text, x, y, size, color) {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(43, 26, 14, 0.95)';
  ctx.lineWidth = 10;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(30, 16, 8, 0.30)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  bigText(ctx, 'GOBBLE DASH', FIELD.width / 2, 150, 96, '#ffd94d');
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('The Great Thanksgiving Escape', FIELD.width / 2, 196);

  // The hero pair on the right: the turkey, big, with Farmer Jed closing in.
  drawFarmer(ctx, state, 860, 600, 1.0, false);
  drawTurkey(ctx, state, 1060, 600, 2.0);

  panel(ctx, 90, 240, 660, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 21px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Farmer Jed is coming for dinner — and YOU are dinner.', 420, 282);
  ctx.fillText('Run 1000m to the woods. Jump the hay, the fences', 420, 316);
  ctx.fillText('and the ovens. Mind the swinging carving knife.', 420, 344);
  ctx.fillStyle = PALETTE.featherGold;
  ctx.fillText('SPACE / CLICK — jump      SHIFT — dash through hay', 420, 392);
  ctx.fillText('Grab corn to slow him down. P — pause, M — mute.', 420, 420);
  ctx.fillStyle = '#ffd94d';
  ctx.font = `900 28px ${FONT}`;
  ctx.fillText('PRESS SPACE OR CLICK TO RUN', 420, 468);
  if (best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText(`Best score: ${Math.floor(best)}`, 420, 540);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(30, 16, 8, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  bigText(ctx, 'PAUSED', FIELD.width / 2, 320, 72, PALETTE.text);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Press P or click to keep running.', FIELD.width / 2, 370);
}

function drawOver(ctx, state, best, distanceMetres) {
  const escaped = state.over === 'escaped';
  ctx.fillStyle = escaped ? 'rgba(60, 45, 5, 0.55)' : 'rgba(40, 8, 5, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  bigText(ctx, escaped ? 'ESCAPED!' : 'CAUGHT!', FIELD.width / 2, 180, 96, escaped ? '#8fd14f' : '#ff5a3c');
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'center';
  if (escaped) {
    ctx.fillText('You made it 1000m to the woods — Thanksgiving is cancelled!', FIELD.width / 2, 236);
    ctx.fillText('Farmer Jed is still looking for his dinner.', FIELD.width / 2, 270);
  } else {
    ctx.fillText(`Farmer Jed got you at ${Math.floor(distanceMetres)}m — dinner is served.`, FIELD.width / 2, 236);
    ctx.fillText('The oven was already warm. So close!', FIELD.width / 2, 270);
  }
  panel(ctx, 440, 310, 400, 150);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('SCORE', FIELD.width / 2, 348);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 44px ${FONT}`;
  ctx.fillText(String(Math.floor(state.score)), FIELD.width / 2, 396);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText(`Best: ${Math.floor(best)}   •   Distance: ${Math.floor(distanceMetres)}m`, FIELD.width / 2, 432);
  ctx.fillStyle = '#ffd94d';
  ctx.font = `900 26px ${FONT}`;
  ctx.fillText('PRESS SPACE OR CLICK TO RUN AGAIN', FIELD.width / 2, 530);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const viewWidth = window.innerWidth;
    const viewHeight = window.innerHeight;
    canvas.width = Math.round(viewWidth * dpr);
    canvas.height = Math.round(viewHeight * dpr);
    canvas.style.width = `${viewWidth}px`;
    canvas.style.height = `${viewHeight}px`;
    const scale = Math.max(viewWidth / FIELD.width, viewHeight / FIELD.height) * dpr;
    const offsetX = (canvas.width - FIELD.width * scale) / 2;
    const offsetY = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  }

  window.addEventListener('resize', resize);
  resize();

  function draw(state, screen, best) {
    ctx.save();
    if (state.shake > 0) {
      const magnitude = state.shake * 14;
      ctx.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
    }
    drawBackground(ctx, state);
    const distanceMetres = state.distancePx / PX_PER_METRE;

    for (let index = 0; index < state.obstacles.length; index += 1) {
      const item = state.obstacles[index];
      if (!item.active) continue;
      if (item.kind === KIND_HAY) drawHay(ctx, item);
      else if (item.kind === KIND_FENCE) drawFence(ctx, item);
      else if (item.kind === KIND_OVEN) drawOven(ctx, item, item.flame);
      else if (item.kind === KIND_PUDDLE) drawPuddle(ctx, item);
      // Blades swing, so they are drawn in the loop below with their live angle.
    }
    // Blades need their swinging tip: draw them with the live angle.
    for (let index = 0; index < state.obstacles.length; index += 1) {
      const item = state.obstacles[index];
      if (!item.active || item.kind !== KIND_BLADE) continue;
      const angle = Math.sin(state.elapsed * BLADE_SPEED + item.phase) * BLADE_SWING;
      const tip = {
        x: item.x + Math.sin(angle) * BLADE_ROPE,
        y: item.y + Math.cos(angle) * BLADE_ROPE,
        angle,
      };
      drawBlade(ctx, item, tip);
    }

    for (let index = 0; index < state.pickups.length; index += 1) {
      const item = state.pickups[index];
      if (!item.active) continue;
      if (item.kind === PICKUP_CORN) drawCorn(ctx, item, state.elapsed);
      else if (item.kind === PICKUP_FEATHER) drawFeather(ctx, item, state.elapsed);
      else if (item.kind === PICKUP_PIE) drawPie(ctx, item, state.elapsed);
    }

    for (let index = 0; index < state.particles.length; index += 1) {
      const particle = state.particles[index];
      if (!particle.active) continue;
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ellipse(ctx, particle.x, particle.y, particle.size, particle.size);
      ctx.globalAlpha = 1;
    }

    if (screen !== SCREEN_TITLE) {
      if (state.over === 'caught') drawFarmer(ctx, state, TURKEY.x + 12, FIELD.groundY, FARMER.width / 66, true);
      else drawFarmer(ctx, state, state.farmer.x + FARMER.width / 2, FIELD.groundY, FARMER.width / 66, false);
      drawTurkey(ctx, state, TURKEY.x + TURKEY.width / 2, state.player.y, TURKEY.width / 58);
    }

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHUD(ctx, state, best, distanceMetres);
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
    else if (screen === SCREEN_PAUSED) drawPaused(ctx);
    else if (screen === SCREEN_OVER) drawOver(ctx, state, best, distanceMetres);
    ctx.restore();
  }

  return { draw, resize };
}
