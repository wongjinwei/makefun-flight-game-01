// hud.js — the lit instrument overlay: a 2D canvas drawn over the 3D view.
// Altitude, speed and heading up top, a compass strip, fuel and damage
// bars, rings and the objective, and a working attitude indicator.
const FONT = 'bold 20px "Courier New", monospace';
const SMALL = 'bold 14px "Courier New", monospace';
const BIG = 'bold 30px "Courier New", monospace';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 14, 24, 0.62)';
  ctx.strokeStyle = 'rgba(140, 220, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function glowText(ctx, text, x, y, color, font) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
}

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');
  let flashText = '';
  let flashUntil = 0;

  function flash(text, ms = 1600) {
    flashText = text;
    flashUntil = performance.now() + ms;
  }

  function drawCompass(ctx, headingDeg, cx, y, w) {
    const pxPerDeg = 2.2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - w / 2, y - 16, w, 34);
    ctx.clip();
    ctx.font = SMALL;
    ctx.textAlign = 'center';
    for (let d = -60; d <= 60; d += 15) {
      const deg = Math.round((headingDeg + d + 360) % 360);
      const x = cx + d * pxPerDeg;
      const major = deg % 45 === 0;
      ctx.strokeStyle = major ? '#9fdcff' : 'rgba(159,220,255,0.4)';
      ctx.beginPath();
      ctx.moveTo(x, y + (major ? -4 : 2));
      ctx.lineTo(x, y + 10);
      ctx.stroke();
      if (major) {
        const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg);
        ctx.fillStyle = '#cfeeff';
        ctx.fillText(label, x, y + 26);
      }
    }
    ctx.restore();
    // Centre caret.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(cx - 7, y - 18);
    ctx.lineTo(cx + 7, y - 18);
    ctx.lineTo(cx, y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.textAlign = 'left';
  }

  function drawAttitude(ctx, cx, cy, r, roll, pitch) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-roll);
    const offset = Math.max(-r, Math.min(r, pitch * r * 1.4));
    ctx.fillStyle = '#3a6ea8';
    ctx.fillRect(-r, -r - offset, r * 2, r + offset);
    ctx.fillStyle = '#8a5a30';
    ctx.fillRect(-r, -offset, r * 2, r + offset);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r, -offset);
    ctx.lineTo(r, -offset);
    ctx.stroke();
    ctx.restore();
    // Bezel and fixed wings.
    ctx.strokeStyle = '#9fdcff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy);
    ctx.lineTo(cx - r * 0.18, cy);
    ctx.moveTo(cx + r * 0.18, cy);
    ctx.lineTo(cx + r * 0.55, cy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd94d';
    ctx.fill();
  }

  function drawBar(ctx, x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.strokeStyle = 'rgba(159,220,255,0.6)';
    ctx.strokeRect(x, y, w, h);
    glowText(ctx, label, x, y - 6, '#cfeeff', SMALL);
  }

  function draw(s) {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Top-left: ALT / SPD / HDG.
    panel(ctx, 16, 14, 250, 108);
    glowText(ctx, `ALT ${String(Math.round(s.alt)).padStart(4, ' ')} m`, 30, 44, '#9fdcff', FONT);
    glowText(ctx, `SPD ${String(Math.round(s.speed)).padStart(3, ' ')} m/s`, 30, 74, '#9fdcff', FONT);
    glowText(ctx, `HDG ${String(Math.round(s.headingDeg)).padStart(3, '0')}°`, 30, 104, '#9fdcff', FONT);

    // Top-centre: compass strip.
    panel(ctx, W / 2 - 170, 14, 340, 52);
    drawCompass(ctx, s.headingDeg, W / 2, 30, 320);

    // Top-right: objective and rings.
    const obj = s.objective ?? '';
    panel(ctx, W - 366, 14, 350, 108);
    ctx.save();
    ctx.font = SMALL;
    ctx.fillStyle = '#ffd94d';
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 8;
    wrapText(ctx, obj.toUpperCase(), W - 352, 40, 322, 18);
    ctx.restore();
    glowText(ctx, `RINGS  ${s.ringsPassed}/${s.ringsTotal}`, W - 352, 100, '#9fdcff', FONT);

    // Bottom-left: fuel and damage.
    panel(ctx, 16, H - 118, 250, 102);
    drawBar(ctx, 30, H - 86, 222, 16, s.fuel / 100, s.fuel < 25 ? '#ff5a3c' : '#37d67a', `FUEL ${Math.round(s.fuel)}%`);
    drawBar(ctx, 30, H - 44, 222, 16, s.damage / 100, s.damage > 60 ? '#ff5a3c' : '#ffc23d', `DAMAGE ${Math.round(s.damage)}%`);

    // Bottom-right: attitude indicator.
    panel(ctx, W - 176, H - 176, 160, 160);
    drawAttitude(ctx, W - 96, H - 96, 58, s.roll, s.pitch);

    // Centre flash message.
    const now = performance.now();
    if (flashText && now < flashUntil) {
      const alpha = Math.min(1, (flashUntil - now) / 400);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = BIG;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd94d';
      ctx.shadowColor = '#ffd94d';
      ctx.shadowBlur = 16;
      ctx.fillText(flashText, W / 2, H * 0.32);
      ctx.restore();
      ctx.textAlign = 'left';
    }

    // Low-fuel warning.
    if (s.fuel > 0 && s.fuel < 20 && Math.floor(now / 500) % 2 === 0) {
      glowText(ctx, 'FUEL LOW — LAND OR WALK HOME', W / 2 - 170, H - 140, '#ff5a3c', FONT);
    }
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, yy);
        line = w;
        yy += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, yy);
  }

  function clear() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  return { draw, flash, clear };
}
