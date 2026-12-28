// High-resolution 9:16 HTML5 Canvas Reel renderer (1080 x 1920 logical resolution)
// Draws cinematic animated gradients, rotating wreel motif, ambient bokeh,
// optional user background images with Ken Burns motion, and viral captions.

import { PALETTES } from './palettes.js';

export const REEL_WIDTH = 1080;
export const REEL_HEIGHT = 1920;

export class ReelCanvasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.canvas.width = REEL_WIDTH;
    this.canvas.height = REEL_HEIGHT;
    this.grainCanvas = this.buildGrainTile();
  }

  buildGrainTile() {
    const tile = document.createElement('canvas');
    tile.width = 160;
    tile.height = 160;
    const tctx = tile.getContext('2d');
    const img = tctx.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    tctx.putImageData(img, 0, 0);
    return tile;
  }

  getTotalDuration(reel) {
    if (!reel?.scenes?.length) return 1;
    return reel.scenes.reduce((sum, s) => sum + Math.max(1, Number(s.duration) || 4), 0);
  }

  getSceneAtTime(reel, t) {
    const scenes = reel.scenes || [];
    const total = this.getTotalDuration(reel);
    const clamped = Math.max(0, Math.min(t, total));
    let elapsed = 0;
    for (let i = 0; i < scenes.length; i += 1) {
      const dur = Math.max(1, Number(scenes[i].duration) || 4);
      if (clamped < elapsed + dur || i === scenes.length - 1) {
        const localT = Math.min(Math.max(0, clamped - elapsed), dur);
        return {
          index: i,
          scene: scenes[i],
          localT,
          duration: dur,
          progress: dur > 0 ? localT / dur : 0,
          total,
          globalProgress: total > 0 ? clamped / total : 0,
        };
      }
      elapsed += dur;
    }
    return {
      index: 0,
      scene: scenes[0],
      localT: 0,
      duration: 4,
      progress: 0,
      total,
      globalProgress: 0,
    };
  }

  render(reel, timeSec, imageCache = new Map()) {
    const ctx = this.ctx;
    const w = REEL_WIDTH;
    const h = REEL_HEIGHT;
    const palette = PALETTES[reel.paletteId] || PALETTES.coral;
    const info = this.getSceneAtTime(reel, timeSec);
    const { scene, index, localT, duration, progress, globalProgress } = info;

    if (!scene) return info;

    // 1. Base cinematic gradient background
    const bgGrad = ctx.createLinearGradient(0, 0, w * 0.4, h);
    bgGrad.addColorStop(0, palette.bgStops[0]);
    bgGrad.addColorStop(0.52, palette.bgStops[1]);
    bgGrad.addColorStop(1, palette.bgStops[2]);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Ambient moving studio light orbs
    const drift = timeSec * 0.35 + index * 1.4;
    this.drawOrb(ctx, w * (0.28 + 0.18 * Math.sin(drift)), h * (0.24 + 0.08 * Math.cos(drift * 0.8)), 580, palette.orbA);
    this.drawOrb(ctx, w * (0.76 + 0.14 * Math.cos(drift * 0.7)), h * (0.68 + 0.1 * Math.sin(drift * 0.9)), 640, palette.orbB);
    this.drawOrb(ctx, w * (0.5 + 0.2 * Math.sin(drift * 0.5)), h * (0.48 + 0.12 * Math.cos(drift)), 460, palette.orbC);

    // 3. Subtle rotating wreel geometry watermark behind text
    this.drawWreelGeometry(ctx, w * 0.5, h * 0.42, 410, timeSec * 0.12 + index * 0.4, palette);

    // 4. Optional custom scene background photo with Ken Burns motion
    const customImg = imageCache.get(scene.id);
    if (customImg && customImg.complete && customImg.naturalWidth > 0) {
      this.drawCoverImage(ctx, customImg, w, h, progress, scene.motion || 'zoom-in');
      // Readability scrim over photo
      const scrim = ctx.createLinearGradient(0, 0, 0, h);
      scrim.addColorStop(0, 'rgba(10, 10, 14, 0.52)');
      scrim.addColorStop(0.45, 'rgba(10, 10, 14, 0.62)');
      scrim.addColorStop(1, 'rgba(10, 10, 14, 0.84)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, w, h);
    }

    // 5. Film grain overlay
    ctx.save();
    ctx.globalAlpha = palette.grain;
    const pattern = ctx.createPattern(this.grainCanvas, 'repeat');
    if (pattern) {
      ctx.translate((timeSec * 37) % 160, (timeSec * 29) % 160);
      ctx.fillStyle = pattern;
      ctx.fillRect(-160, -160, w + 320, h + 320);
    }
    ctx.restore();

    // 6. Subtle top progress bars (Instagram Stories/Reels style segments)
    this.drawSceneProgressBars(ctx, reel.scenes, index, progress, palette);

    // 7. Compute smooth entrance & subtle exit animation
    const fadeIn = Math.min(1, localT / 0.32);
    const easeIn = 1 - Math.pow(1 - fadeIn, 3);
    const fadeOut = Math.min(1, (duration - localT) / 0.22);
    const alpha = Math.max(0, Math.min(easeIn, fadeOut));
    const slideY = (1 - easeIn) * 44;

    // 8. Top badge + subtle scene counter
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, slideY);

    const badgeText = String(scene.badge || scene.role || 'REEL').toUpperCase();
    this.drawBadge(ctx, badgeText, w * 0.5, 430, palette);

    // 9. Main Headline + Kinetic Caption Style
    const style = reel.captionStyle || 'bold-pop';
    this.drawTypography(ctx, scene, progress, style, palette, w, h);

    // 10. Clean visual accent bar under headline block
    ctx.fillStyle = palette.accent;
    this.roundRect(ctx, w * 0.5 - 48, 1295, 96 * Math.max(0.2, easeIn), 7, 4);
    ctx.fill();

    // Subtle scene number chip
    ctx.font = '500 30px "JetBrains Mono", monospace';
    ctx.fillStyle = palette.subtext;
    ctx.globalAlpha = alpha * 0.78;
    ctx.textAlign = 'center';
    ctx.fillText(`0${index + 1} / 0${reel.scenes.length}`, w * 0.5, 1365);

    ctx.restore();

    // 11. Subtle creator watermark handle inside Instagram safe area
    const handle = String(reel.handle || '').trim();
    if (handle) {
      ctx.save();
      ctx.font = '600 34px "Space Grotesk", system-ui, sans-serif';
      ctx.fillStyle = palette.text;
      ctx.globalAlpha = 0.62;
      ctx.textAlign = 'center';
      ctx.fillText(handle, w * 0.5, h - 175);
      ctx.restore();
    }

    // 12. Global bottom thin progress line
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, h - 10, w, 10);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(0, h - 10, w * globalProgress, 10);

    return info;
  }

  drawOrb(ctx, cx, cy, radius, color) {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWreelGeometry(ctx, cx, cy, r, angle, palette) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.globalAlpha = palette.id === 'cream' ? 0.08 : 0.07;
    ctx.strokeStyle = palette.text;
    ctx.lineWidth = 3;

    // Outer reel circle
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Inner hub ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.stroke();

    // 5 film reel sprocket holes
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65, r * 0.16, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawCoverImage(ctx, img, w, h, progress, motion) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const targetRatio = w / h;
    let drawW = w;
    let drawH = h;
    if (imgRatio > targetRatio) {
      drawH = h;
      drawW = h * imgRatio;
    } else {
      drawW = w;
      drawH = w / imgRatio;
    }

    let scale = 1.04;
    let ox = 0;
    let oy = 0;
    if (motion === 'zoom-in') scale = 1.02 + progress * 0.11;
    else if (motion === 'zoom-out') scale = 1.13 - progress * 0.1;
    else if (motion === 'pan-right') {
      scale = 1.12;
      ox = (progress - 0.5) * 60;
    } else if (motion === 'pan-left') {
      scale = 1.12;
      ox = (0.5 - progress) * 60;
    } else {
      scale = 1.05 + Math.sin(progress * Math.PI) * 0.06;
    }

    ctx.save();
    ctx.translate(w * 0.5 + ox, h * 0.5 + oy);
    ctx.scale(scale, scale);
    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
  }

  drawSceneProgressBars(ctx, scenes, activeIdx, activeProgress, palette) {
    const padX = 56;
    const gap = 12;
    const topY = 74;
    const barH = 8;
    const totalW = REEL_WIDTH - padX * 2;
    const segW = (totalW - gap * (scenes.length - 1)) / scenes.length;

    for (let i = 0; i < scenes.length; i += 1) {
      const x = padX + i * (segW + gap);
      ctx.fillStyle = palette.id === 'cream' ? 'rgba(27,24,21,0.16)' : 'rgba(255,255,255,0.22)';
      this.roundRect(ctx, x, topY, segW, barH, 4);
      ctx.fill();

      const fillPct = i < activeIdx ? 1 : i === activeIdx ? activeProgress : 0;
      if (fillPct > 0) {
        ctx.fillStyle = palette.accent;
        this.roundRect(ctx, x, topY, segW * fillPct, barH, 4);
        ctx.fill();
      }
    }
  }

  drawBadge(ctx, text, cx, cy, palette) {
    ctx.save();
    ctx.font = '700 32px "JetBrains Mono", monospace';
    const textW = ctx.measureText(text).width;
    const padX = 38;
    const h = 68;
    const boxW = Math.min(REEL_WIDTH - 140, textW + padX * 2);

    ctx.fillStyle = palette.accentSoft;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2.5;
    this.roundRect(ctx, cx - boxW / 2, cy - h / 2, boxW, h, 34);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.id === 'cream' ? palette.accent : palette.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 2);
    ctx.restore();
  }

  drawTypography(ctx, scene, progress, style, palette, w) {
    const maxTextW = w - 168;
    const headline = String(scene.headline || '').trim();
    const subtext = String(scene.subtext || '').trim();

    const cx = w * 0.5;
    let headlineY = 740;

    if (style === 'cinema-card') {
      // Soft translucent card behind main copy
      ctx.save();
      ctx.fillStyle = palette.id === 'cream' ? 'rgba(255,255,255,0.68)' : 'rgba(14,15,20,0.62)';
      ctx.strokeStyle = palette.id === 'cream' ? 'rgba(27,24,21,0.12)' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      this.roundRect(ctx, 76, 520, w - 152, 700, 42);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      headlineY = 740;
    } else if (style === 'typewriter') {
      headlineY = 860;
    }

    // Headline with word-by-word highlight in "bold-pop" preset
    const hFontSize = headline.length > 48 ? 68 : headline.length > 32 ? 78 : 88;
    ctx.font = `700 ${hFontSize}px "Space Grotesk", system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    const hLines = this.wrapLines(ctx, headline, maxTextW);
    const hLineHeight = hFontSize * 1.14;
    const totalHeadlineH = hLines.length * hLineHeight;
    const startHY = headlineY - totalHeadlineH / 2 + hLineHeight / 2;

    if (style === 'bold-pop') {
      const wordsFlat = headline.split(/\s+/).filter(Boolean);
      const activeWordIdx = Math.min(
        wordsFlat.length - 1,
        Math.floor(Math.min(0.99, progress * 1.18) * wordsFlat.length)
      );
      let globalWordCounter = 0;

      hLines.forEach((line, li) => {
        const lineWords = line.split(/\s+/).filter(Boolean);
        const spaceW = ctx.measureText(' ').width;
        const totalLineW = lineWords.reduce((acc, wd) => acc + ctx.measureText(wd).width, 0)
          + Math.max(0, lineWords.length - 1) * spaceW;
        let curX = cx - totalLineW / 2;
        const ly = startHY + li * hLineHeight;

        lineWords.forEach((wd) => {
          const wdW = ctx.measureText(wd).width;
          const isCurrent = globalWordCounter === activeWordIdx;
          if (isCurrent) {
            ctx.fillStyle = palette.highlightBg;
            this.roundRect(ctx, curX - 14, ly - hFontSize * 0.56, wdW + 28, hFontSize * 1.1, 18);
            ctx.fill();
            ctx.fillStyle = palette.highlightText;
          } else {
            ctx.fillStyle = palette.text;
          }
          ctx.textAlign = 'left';
          ctx.fillText(wd, curX, ly);
          curX += wdW + spaceW;
          globalWordCounter += 1;
        });
      });
    } else {
      ctx.fillStyle = palette.text;
      ctx.textAlign = 'center';
      hLines.forEach((line, li) => {
        ctx.fillText(line, cx, startHY + li * hLineHeight);
      });
    }

    // Subtext / caption body
    if (subtext) {
      const sFontSize = subtext.length > 90 ? 40 : 45;
      ctx.font = `400 ${sFontSize}px "Inter", system-ui, sans-serif`;
      const sLines = this.wrapLines(ctx, subtext, maxTextW - 30);
      const sLineHeight = sFontSize * 1.38;
      const startSY = startHY + totalHeadlineH + 54;
      ctx.fillStyle = palette.subtext;
      ctx.textAlign = 'center';
      sLines.slice(0, 5).forEach((line, li) => {
        ctx.fillText(line, cx, startSY + li * sLineHeight);
      });
    }
  }

  wrapLines(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const next = `${current} ${words[i]}`;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines;
  }

  roundRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }
}
