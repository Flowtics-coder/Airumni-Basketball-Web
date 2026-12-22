/**
 * Airumni High-DPI Canvas 2D Shareable PNG Graphics Studio
 *
 * Generates crisp, zero-dependency PNG posters ready for Messenger, Zalo, and Instagram Stories:
 * 1. Player Card PNG (900x1200)
 * 2. Match Recap / Scoreboard Graphic PNG (1200x720)
 * 3. Championship Podium PNG (1080x1080 — supports 2-step & 3-step podiums)
 * 4. Club Records Poster PNG (1080x1260)
 */

import { getOvrTier } from './ovrEngine.js';

function slugify(str = 'airumni') {
  return String(str)
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 48) || 'airumni';
}

function getInitials(name = 'A') {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase();
}

async function ensureFontsReady() {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with system fallback fonts
    }
  }
}

function loadImageSafe(url, timeoutMs = 2500) {
  return new Promise((resolve) => {
    if (!url || typeof window === 'undefined') {
      resolve(null);
      return;
    }
    const img = new window.Image();
    let settled = false;
    const done = (val) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };
    const timer = setTimeout(() => done(null), timeoutMs);
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      clearTimeout(timer);
      done(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    img.src = url;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawEllipsisText(ctx, text, x, y, maxWidth, align = 'center') {
  const raw = String(text || '');
  ctx.textAlign = align;
  if (ctx.measureText(raw).width <= maxWidth) {
    ctx.fillText(raw, x, y);
    return;
  }
  let clipped = raw;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  ctx.fillText(`${clipped}…`, x, y);
}

function drawCourtWatermark(ctx, w, h) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 3;

  // Center circle
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.44, Math.min(w, h) * 0.22, 0, Math.PI * 2);
  ctx.stroke();

  // Dashed outer arc
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.44, Math.min(w, h) * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Half-court horizon line
  ctx.beginPath();
  ctx.moveTo(40, h * 0.68);
  ctx.lineTo(w - 40, h * 0.68);
  ctx.stroke();
  ctx.restore();
}

function drawCircularPortrait(ctx, img, fallbackName, cx, cy, radius, ringColors, textColor = '#FBBF24') {
  // Metallic outer ring
  const ringGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  ringGrad.addColorStop(0, ringColors[0]);
  ringGrad.addColorStop(1, ringColors[1]);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 7, 0, Math.PI * 2);
  ctx.fillStyle = ringGrad;
  ctx.fill();

  // Inner clip circle
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  if (img) {
    // Center-crop square
    const side = Math.min(img.width, img.height);
    const sx = (img.width - side) / 2;
    const sy = (img.height - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    const bgGrad = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
    bgGrad.addColorStop(0, '#1B2130');
    bgGrad.addColorStop(1, '#0B0D12');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    ctx.fillStyle = textColor;
    ctx.font = `700 ${Math.round(radius * 0.72)}px "Oswald", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getInitials(fallbackName), cx, cy + 4);
  }
  ctx.restore();
}

function drawFooterWatermark(ctx, w, h, leftText = 'AIRUMNI BASKETBALL', rightText = '') {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(56, h - 68);
  ctx.lineTo(w - 56, h - 68);
  ctx.stroke();

  ctx.fillStyle = '#F59E0B';
  ctx.font = '700 22px "Oswald", "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(leftText, 56, h - 36);

  if (rightText) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 18px "Inter", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(rightText, w - 56, h - 36);
  }
  ctx.restore();
}

function triggerCanvasPngDownload(canvas, filename) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to render PNG image.'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      resolve(filename);
    }, 'image/png');
  });
}

function getTierPalette(ovr, isEvaluated, memberTier) {
  const tier = getOvrTier(ovr, isEvaluated);
  switch (tier) {
    case 'galaxy':
      return {
        frame: ['#22D3EE', '#D946EF'],
        innerTop: '#0F1830',
        innerBot: '#090B12',
        spot: 'rgba(34,211,238,0.28)',
        accent: '#67E8F9',
      };
    case 'purple':
      return {
        frame: ['#C084FC', '#7C3AED'],
        innerTop: '#1A112A',
        innerBot: '#0A0B12',
        spot: 'rgba(168,85,247,0.28)',
        accent: '#D8B4FE',
      };
    case 'gold':
      return {
        frame: ['#FDE68A', '#EA580C'],
        innerTop: '#21180E',
        innerBot: '#0B0D12',
        spot: 'rgba(245,158,11,0.28)',
        accent: '#FBBF24',
      };
    case 'silver':
      return {
        frame: ['#E2E8F0', '#64748B'],
        innerTop: '#171C26',
        innerBot: '#0B0D12',
        spot: 'rgba(148,163,184,0.22)',
        accent: '#E2E8F0',
      };
    case 'bronze':
      return {
        frame: ['#D97706', '#78350F'],
        innerTop: '#1E1510',
        innerBot: '#0B0D12',
        spot: 'rgba(194,65,12,0.25)',
        accent: '#F59E0B',
      };
    default:
      if (memberTier === 'retired') {
        return {
          frame: ['#94A3B8', '#334155'],
          innerTop: '#151822',
          innerBot: '#090B10',
          spot: 'rgba(148,163,184,0.14)',
          accent: '#CBD5E1',
        };
      }
      return {
        frame: memberTier === 'core' ? ['#FBBF24', '#EA580C'] : ['#CBD5E1', '#475569'],
        innerTop: '#161B26',
        innerBot: '#090B10',
        spot: memberTier === 'core' ? 'rgba(245,158,11,0.22)' : 'rgba(148,163,184,0.18)',
        accent: '#FBBF24',
      };
  }
}

/**
 * 1. Export Player Collectible Card as PNG (900 x 1200)
 */
export async function exportPlayerCardPng(player, t) {
  await ensureFontsReady();

  const W = 900;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const isEval = Boolean(player.isEvaluated && typeof player.ovr === 'number');
  const pal = getTierPalette(player.ovr, isEval, player.memberTier);

  // Outer metallic frame
  const frameGrad = ctx.createLinearGradient(0, 0, W, H);
  frameGrad.addColorStop(0, pal.frame[0]);
  frameGrad.addColorStop(1, pal.frame[1]);
  ctx.fillStyle = frameGrad;
  drawRoundedRect(ctx, 0, 0, W, H, 48);
  ctx.fill();

  // Inner dark studio card
  const innerGrad = ctx.createLinearGradient(0, 14, 0, H - 14);
  innerGrad.addColorStop(0, pal.innerTop);
  innerGrad.addColorStop(1, pal.innerBot);
  ctx.fillStyle = innerGrad;
  drawRoundedRect(ctx, 14, 14, W - 28, H - 28, 38);
  ctx.fill();

  // Spotlight
  const spotGrad = ctx.createRadialGradient(W / 2, H * 0.37, 20, W / 2, H * 0.37, 360);
  spotGrad.addColorStop(0, pal.spot);
  spotGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spotGrad;
  ctx.fillRect(14, 14, W - 28, H - 28);

  drawCourtWatermark(ctx, W, H);

  // Top-Left OVR Rating Banner
  ctx.save();
  drawRoundedRect(ctx, 56, 56, 152, 208, 28);
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = pal.accent;
  ctx.font = '700 72px "Oswald", "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isEval ? String(player.ovr) : t('common.tbe'), 132, 118);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 20px "Inter", sans-serif';
  ctx.fillText('OVR', 132, 168);

  if (player.primaryPosition) {
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(86, 192);
    ctx.lineTo(178, 192);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 30px "Oswald", "Inter", sans-serif';
    ctx.fillText(player.primaryPosition, 132, 226);
  }
  ctx.restore();

  // Top-Right Brand + Jersey + CORE Pill
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#F59E0B';
  ctx.font = '700 32px "Oswald", "Inter", sans-serif';
  ctx.fillText('AIRUMNI', W - 56, 58);

  if (player.jerseyNumber !== null && player.jerseyNumber !== undefined) {
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.font = '700 72px "Oswald", "Inter", sans-serif';
    ctx.fillText(`#${player.jerseyNumber}`, W - 56, 102);
  }

  if (player.memberTier === 'core') {
    const pillW = 104;
    const pillH = 38;
    const pillY = player.jerseyNumber != null ? 184 : 108;
    drawRoundedRect(ctx, W - 56 - pillW, pillY, pillW, pillH, 19);
    ctx.fillStyle = 'rgba(245,158,11,0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FCD34D';
    ctx.font = '800 18px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CORE', W - 56 - pillW / 2, pillY + pillH / 2 + 1);
  }
  ctx.restore();

  // Center Portrait
  const avatarImg = await loadImageSafe(player.avatarUrl);
  drawCircularPortrait(ctx, avatarImg, player.nickname || player.fullName, W / 2, 455, 165, pal.frame, pal.accent);

  // Nameplate Ribbon
  const plateY = 672;
  drawRoundedRect(ctx, 56, plateY, W - 112, 136, 26);
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251,191,36,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 54px "Oswald", "Inter", sans-serif';
  ctx.textBaseline = 'middle';
  drawEllipsisText(ctx, player.fullName.toUpperCase(), W / 2, plateY + 54, W - 160, 'center');

  const subtitleParts = [
    player.nickname ? `“${player.nickname}”` : null,
    player.archetype || null,
    !player.nickname && !player.archetype ? t(`tiers.${player.memberTier}`) : null,
  ].filter(Boolean);
  ctx.fillStyle = '#FBBF24';
  ctx.font = '600 24px "Inter", sans-serif';
  drawEllipsisText(ctx, subtitleParts.join(' • '), W / 2, plateY + 104, W - 160, 'center');

  // 6-Axis Mini Stat Strip
  const statY = 838;
  const axes = [
    { axis: 'Inside', label: t('cards.miniIns') },
    { axis: 'Outside', label: t('cards.miniOut') },
    { axis: 'Playmaking', label: t('cards.miniPly') },
    { axis: 'Defense', label: t('cards.miniDef') },
    { axis: 'Rebounding', label: t('cards.miniReb') },
    { axis: 'Athleticism', label: t('cards.miniAth') },
  ];
  const barW = W - 112;
  const colW = barW / 6;

  drawRoundedRect(ctx, 56, statY, barW, 122, 24);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  axes.forEach((ax, idx) => {
    const cx = 56 + colW * idx + colW / 2;
    const found = (player.radarAxes || []).find((a) => a.axis === ax.axis);
    const val = isEval && found && !found.isTbe ? String(found.value) : '—';

    if (idx > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.moveTo(56 + colW * idx, statY + 22);
      ctx.lineTo(56 + colW * idx, statY + 100);
      ctx.stroke();
    }

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 16px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawEllipsisText(ctx, ax.label.toUpperCase(), cx, statY + 38, colW - 12, 'center');

    ctx.fillStyle = val !== '—' ? '#FFFFFF' : '#64748B';
    ctx.font = '700 38px "Oswald", "Inter", sans-serif';
    ctx.fillText(val, cx, statY + 84);
  });

  // Badges Preview Row (up to 3 pills)
  const badges = (player.badges || []).slice(0, 3);
  if (badges.length > 0) {
    const bY = 995;
    const pillGap = 14;
    ctx.font = '700 18px "Inter", sans-serif';
    const widths = badges.map((b) => Math.min(240, ctx.measureText(b.name).width + 38));
    const totalW = widths.reduce((s, v) => s + v, 0) + pillGap * (badges.length - 1);
    let startX = (W - totalW) / 2;

    const badgeColors = {
      bronze: ['rgba(180,83,9,0.35)', '#F59E0B'],
      silver: ['rgba(148,163,184,0.28)', '#E2E8F0'],
      gold: ['rgba(245,158,11,0.3)', '#FDE68A'],
      hof: ['rgba(147,51,234,0.35)', '#E9D5FF'],
    };

    badges.forEach((b, i) => {
      const [bg, fg] = badgeColors[b.tier] || badgeColors.bronze;
      drawRoundedRect(ctx, startX, bY, widths[i], 44, 14);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = fg;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      drawEllipsisText(ctx, b.name, startX + widths[i] / 2, bY + 23, widths[i] - 20, 'center');
      startX += widths[i] + pillGap;
    });
  }

  drawFooterWatermark(
    ctx,
    W,
    H,
    'AIRUMNI',
    [player.heightCm ? `${player.heightCm} cm` : null, player.weightKg ? `${player.weightKg} kg` : null]
      .filter(Boolean)
      .join(' • ') || t('cards.title')
  );

  return triggerCanvasPngDownload(canvas, `airumni-card-${slugify(player.fullName)}.png`);
}

/**
 * 2. Export Match Recap / Scoreboard Graphic as PNG (1200 x 720)
 */
export async function exportMatchRecapPng(match, { isFriendly = false, t }) {
  await ensureFontsReady();

  const W = 1200;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Background studio obsidian gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0B0E17');
  bg.addColorStop(0.5, '#131826');
  bg.addColorStop(1, '#090B10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Warm amber left glow + cool cyan right glow
  const leftGlow = ctx.createRadialGradient(260, 320, 10, 260, 320, 340);
  leftGlow.addColorStop(0, 'rgba(245,158,11,0.22)');
  leftGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, W, H);

  const rightGlow = ctx.createRadialGradient(W - 260, 320, 10, W - 260, 320, 340);
  rightGlow.addColorStop(0, 'rgba(6,182,212,0.2)');
  rightGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, W, H);

  drawCourtWatermark(ctx, W, H);

  // Outer sleek frame
  drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 34);
  ctx.strokeStyle = 'rgba(245,158,11,0.35)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Header Brand & Format
  ctx.fillStyle = '#F59E0B';
  ctx.font = '700 34px "Oswald", "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('AIRUMNI', 60, 74);

  const modeLabel = isFriendly
    ? `${t('nav.friendlies').toUpperCase()} • ${match.format.toUpperCase()}`
    : t(`modes.${match.format}`).toUpperCase();
  const statusLabel = t(`common.${match.status}`).toUpperCase();
  const pillText = `${modeLabel}  •  ${statusLabel}`;
  ctx.font = '700 18px "Inter", sans-serif';
  const pillW = ctx.measureText(pillText).width + 40;
  drawRoundedRect(ctx, W - 60 - pillW, 52, pillW, 42, 21);
  ctx.fillStyle = 'rgba(245,158,11,0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,158,11,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#FCD34D';
  ctx.textAlign = 'center';
  ctx.fillText(pillText, W - 60 - pillW / 2, 74);

  // Sub-header: Tournament or Court + Date
  const contextName = isFriendly
    ? match.location || ''
    : match.tournamentId?.name || match.roundLabel || '';
  const dateStr = match.playedAt ? new Date(match.playedAt).toLocaleDateString() : '';
  const subTitle = [contextName, dateStr].filter(Boolean).join('  •  ');
  if (subTitle) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 20px "Inter", sans-serif';
    ctx.textAlign = 'center';
    drawEllipsisText(ctx, subTitle, W / 2, 134, W - 160, 'center');
  }

  const isKotc = !isFriendly && (match.format === 'kotc' || match.matchType === 'kotc_session');

  if (isKotc) {
    // KOTC Top 3 Leaderboard Visual
    const sorted = [...(match.kotcStandings || [])]
      .sort((a, b) => Number(b.points || 0) - Number(a.points || 0))
      .slice(0, 3);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 36px "Oswald", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((match.roundLabel || 'KOTC SESSION').toUpperCase(), W / 2, 198);

    const cardW = 320;
    const cardH = 260;
    const gap = 36;
    const startX = (W - (sorted.length * cardW + Math.max(0, sorted.length - 1) * gap)) / 2;

    sorted.forEach((st, idx) => {
      const x = startX + idx * (cardW + gap);
      const y = 250;
      const pName =
        typeof st.playerId === 'object'
          ? st.playerId.nickname || st.playerId.fullName
          : 'Player';
      const isWinner = idx === 0;

      drawRoundedRect(ctx, x, y, cardW, cardH, 24);
      ctx.fillStyle = isWinner ? 'rgba(245,158,11,0.16)' : 'rgba(255,255,255,0.05)';
      ctx.fill();
      ctx.strokeStyle = isWinner ? 'rgba(251,191,36,0.75)' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = isWinner ? 3 : 1.5;
      ctx.stroke();

      ctx.fillStyle = isWinner ? '#FBBF24' : '#94A3B8';
      ctx.font = '700 26px "Oswald", "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`#${idx + 1}`, x + cardW / 2, y + 42);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 28px "Inter", sans-serif';
      drawEllipsisText(ctx, pName, x + cardW / 2, y + 96, cardW - 36, 'center');

      ctx.fillStyle = isWinner ? '#FBBF24' : '#38BDF8';
      ctx.font = '700 72px "Oswald", "Inter", sans-serif';
      ctx.fillText(`${st.points ?? 0}`, x + cardW / 2, y + 172);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 17px "Inter", sans-serif';
      ctx.fillText(`PTS • ${st.rebounds ?? 0} REB • ${st.maxStreak ?? 0} STRK`, x + cardW / 2, y + 226);
    });
  } else {
    // Standard Broadcast Scoreboard
    const sideAName = isFriendly ? t('brand.name') : match.sideA?.name || 'Side A';
    const sideBName = isFriendly ? match.opponent?.name || 'Opponent' : match.sideB?.name || 'Side B';
    const scoreA = Number(isFriendly ? match.ourTeam?.score ?? 0 : match.sideA?.score ?? 0);
    const scoreB = Number(isFriendly ? match.opponent?.score ?? 0 : match.sideB?.score ?? 0);
    const winA = match.status === 'completed' && scoreA > scoreB;
    const winB = match.status === 'completed' && scoreB > scoreA;

    // Score Panel Container
    drawRoundedRect(ctx, 60, 175, W - 120, 295, 30);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left Side (Side A / Airumni)
    if (winA) {
      ctx.fillStyle = '#FBBF24';
      ctx.font = '800 18px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`★ ${t('share.winnerBadge').toUpperCase()}`, 315, 214);
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 34px "Oswald", "Inter", sans-serif';
    drawEllipsisText(ctx, sideAName.toUpperCase(), 315, 260, 420, 'center');

    ctx.fillStyle = '#F59E0B';
    ctx.font = '700 132px "Oswald", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(scoreA), 315, 378);

    // Center VS Divider
    ctx.fillStyle = '#64748B';
    ctx.font = '700 42px "Oswald", "Inter", sans-serif';
    ctx.fillText('VS', W / 2, 340);

    // Right Side (Side B / Opponent)
    if (winB) {
      ctx.fillStyle = '#22D3EE';
      ctx.font = '800 18px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`★ ${t('share.winnerBadge').toUpperCase()}`, W - 315, 214);
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 34px "Oswald", "Inter", sans-serif';
    drawEllipsisText(ctx, sideBName.toUpperCase(), W - 315, 260, 420, 'center');

    ctx.fillStyle = '#22D3EE';
    ctx.font = '700 132px "Oswald", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(scoreB), W - 315, 378);

    // Bottom Top Performers Strip (only if real boxScore stats exist)
    const activeRows = (match.boxScore || [])
      .filter(
        (b) =>
          Number(b.pts || 0) > 0 ||
          Number(b.reb || 0) > 0 ||
          Number(b.ast || 0) > 0 ||
          Number(b.stl || 0) > 0 ||
          Number(b.blk || 0) > 0
      )
      .sort((a, b) => Number(b.pts || 0) - Number(a.pts || 0) || Number(b.reb || 0) - Number(a.reb || 0))
      .slice(0, 3);

    if (activeRows.length > 0) {
      ctx.fillStyle = '#F59E0B';
      ctx.font = '800 16px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(t('share.topPerformers').toUpperCase(), 60, 506);

      const pCardW = (W - 120 - (activeRows.length - 1) * 18) / activeRows.length;
      activeRows.forEach((row, idx) => {
        const x = 60 + idx * (pCardW + 18);
        const y = 526;
        const guest = isFriendly
          ? match.ourTeam?.guestPlayers?.find((g) => g.tempId === row.guestTempId)
          : null;
        const pName = row.playerId
          ? row.playerId.nickname || row.playerId.fullName
          : guest?.name || 'Player';

        drawRoundedRect(ctx, x, y, pCardW, 96, 18);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 22px "Inter", sans-serif';
        drawEllipsisText(ctx, pName, x + 20, y + 34, pCardW - 40, 'left');

        const statParts = [`${row.pts ?? 0} PTS`];
        if (Number(row.reb || 0) > 0) statParts.push(`${row.reb} REB`);
        if (match.format !== '1v1' && Number(row.ast || 0) > 0) statParts.push(`${row.ast} AST`);
        if (Number(row.stl || 0) > 0) statParts.push(`${row.stl} STL`);
        if (Number(row.blk || 0) > 0) statParts.push(`${row.blk} BLK`);

        ctx.fillStyle = '#FBBF24';
        ctx.font = '700 19px "Oswald", "Inter", sans-serif';
        drawEllipsisText(ctx, statParts.join('  •  '), x + 20, y + 68, pCardW - 40, 'left');
      });
    }
  }

  drawFooterWatermark(
    ctx,
    W,
    H,
    'AIRUMNI BASKETBALL',
    match.scoringConfig?.pointSystem === '2_3' ? t('common.sys23') : t('common.sys12')
  );

  const fileSlug = isFriendly
    ? `friendly-${slugify(match.opponent?.name || 'match')}`
    : `${slugify(match.format)}-${slugify(match.roundLabel || 'match')}`;
  return triggerCanvasPngDownload(canvas, `airumni-${fileSlug}.png`);
}

/**
 * 3. Export Tournament Champion & Dynamic 2-Step / 3-Step Podium PNG (1080 x 1080)
 */
export async function exportPodiumGraphicPng({ tournament, podium = [], t }) {
  await ensureFontsReady();

  const W = 1080;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Dark Obsidian Gold Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#1A140B');
  bg.addColorStop(0.5, '#121622');
  bg.addColorStop(1, '#090B10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, 260, 20, W / 2, 260, 480);
  glow.addColorStop(0, 'rgba(245,158,11,0.28)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  drawCourtWatermark(ctx, W, H);

  // Outer Gold Border
  drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 38);
  ctx.strokeStyle = 'rgba(245,158,11,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  const first = podium.find((s) => s.rank === 1) || podium[0];
  const second = podium.find((s) => s.rank === 2) || null;
  const third = podium.find((s) => s.rank === 3) || null;
  const isTwoStep = podium.length <= 2;
  const ordered = isTwoStep ? [first, second].filter(Boolean) : [second, first, third].filter(Boolean);

  // Top Header
  ctx.fillStyle = '#F59E0B';
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`AIRUMNI  •  ${t('podium.championCrown').toUpperCase()}`, W / 2, 82);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 54px "Oswald", "Inter", sans-serif';
  drawEllipsisText(ctx, (tournament?.name || 'TOURNAMENT').toUpperCase(), W / 2, 146, W - 140, 'center');

  const metaParts = [
    tournament?.format ? t(`modes.${tournament.format}`) : null,
    tournament?.endDate ? new Date(tournament.endDate).toLocaleDateString() : null,
  ].filter(Boolean);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "Inter", sans-serif';
  ctx.fillText(metaParts.join('  •  '), W / 2, 198);

  // Champion Highlight Banner
  if (first) {
    drawRoundedRect(ctx, 110, 236, W - 220, 128, 28);
    ctx.fillStyle = 'rgba(245,158,11,0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,0.65)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#FCD34D';
    ctx.font = '800 18px "Inter", sans-serif';
    ctx.fillText(`★ ${t('podium.firstPlace').toUpperCase()} ★`, W / 2, 270);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 46px "Oswald", "Inter", sans-serif';
    drawEllipsisText(ctx, first.name.toUpperCase(), W / 2, 318, W - 280, 'center');
  }

  // Preload first player avatar for each podium slot
  const slotImages = await Promise.all(
    ordered.map((s) => {
      const p0 = s.players?.[0];
      return loadImageSafe(p0?.avatarUrl || '');
    })
  );

  // Draw Podium Pedestals (Strictly 2 columns for 2-team, 3 columns for 3+)
  const baseLineY = 968;
  const colGap = 28;
  const colW = isTwoStep ? 380 : 286;
  const totalW = ordered.length * colW + (ordered.length - 1) * colGap;
  const startX = (W - totalW) / 2;

  const styleByRank = {
    1: { pedH: 250, grad: ['#FDE68A', '#EA580C'], text: '#0B0D12', ring: ['#FDE68A', '#F59E0B'], label: t('podium.firstPlace') },
    2: { pedH: 180, grad: ['#CBD5E1', '#64748B'], text: '#0B0D12', ring: ['#E2E8F0', '#94A3B8'], label: t('podium.secondPlace') },
    3: { pedH: 130, grad: ['#B45309', '#78350F'], text: '#FEF3C7', ring: ['#D97706', '#92400E'], label: t('podium.thirdPlace') },
  };

  ordered.forEach((slot, idx) => {
    const st = styleByRank[slot.rank] || styleByRank[3];
    const x = startX + idx * (colW + colGap);
    const cx = x + colW / 2;
    const pedY = baseLineY - st.pedH;

    // Pedestal block
    const pedGrad = ctx.createLinearGradient(x, pedY, x, baseLineY);
    pedGrad.addColorStop(0, st.grad[0]);
    pedGrad.addColorStop(1, st.grad[1]);
    ctx.fillStyle = pedGrad;
    drawRoundedRect(ctx, x, pedY, colW, st.pedH, 24);
    ctx.fill();

    // Rank # inside pedestal
    ctx.fillStyle = st.text;
    ctx.font = '700 84px "Oswald", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${slot.rank}`, cx, pedY + st.pedH / 2);

    // Info card floating above pedestal
    const infoH = 215;
    const infoY = pedY - infoH - 16;
    drawRoundedRect(ctx, x, infoY, colW, infoH, 24);
    ctx.fillStyle = slot.rank === 1 ? 'rgba(245,158,11,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = slot.rank === 1 ? 'rgba(251,191,36,0.55)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawCircularPortrait(ctx, slotImages[idx], slot.name, cx, infoY + 64, 44, st.ring, st.grad[0]);

    ctx.fillStyle = st.grad[0];
    ctx.font = '800 15px "Inter", sans-serif';
    ctx.fillText(st.label.toUpperCase(), cx, infoY + 132);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 24px "Inter", sans-serif';
    drawEllipsisText(ctx, slot.name, cx, infoY + 164, colW - 28, 'center');

    if (slot.recordLabel) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 16px "Inter", sans-serif';
      drawEllipsisText(ctx, slot.recordLabel, cx, infoY + 194, colW - 28, 'center');
    }
  });

  drawFooterWatermark(ctx, W, H, 'AIRUMNI', t('champions.title'));
  return triggerCanvasPngDownload(canvas, `airumni-champion-${slugify(tournament?.name || 'podium')}.png`);
}

/**
 * 4. Export Airumni Club Records Poster PNG (1080 x 1260)
 */
export async function exportClubRecordsPng({ singleGameRecords = {}, clubMilestones = {}, t }) {
  await ensureFontsReady();

  const W = 1080;
  const H = 1260;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0E111B');
  bg.addColorStop(0.5, '#151925');
  bg.addColorStop(1, '#090B10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawCourtWatermark(ctx, W, H);

  drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 36);
  ctx.strokeStyle = 'rgba(245,158,11,0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#F59E0B';
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AIRUMNI BASKETBALL', W / 2, 78);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 58px "Oswald", "Inter", sans-serif';
  ctx.fillText(t('records.title').toUpperCase(), W / 2, 144);

  const cards = [
    { key: 'mostPts', label: t('records.mostPts'), rec: singleGameRecords.mostPts, suffix: ' PTS' },
    { key: 'mostReb', label: t('records.mostReb'), rec: singleGameRecords.mostReb, suffix: ' REB' },
    { key: 'mostAst', label: t('records.mostAst'), rec: singleGameRecords.mostAst, suffix: ' AST' },
    { key: 'most3pm', label: t('records.most3pm'), rec: singleGameRecords.most3pm, suffix: ' 3PM' },
    { key: 'mostStl', label: t('records.mostStl'), rec: singleGameRecords.mostStl, suffix: ' STL' },
    { key: 'mostBlk', label: t('records.mostBlk'), rec: singleGameRecords.mostBlk, suffix: ' BLK' },
    { key: 'bestGmSc', label: t('records.bestGmSc'), rec: singleGameRecords.bestGmSc, suffix: '' },
    {
      key: 'longestWinStreak',
      label: t('records.longestWinStreak'),
      rec: clubMilestones.longestWinStreak,
      suffix: 'W',
    },
  ];

  const colW = 460;
  const cardH = 190;
  const gapX = 36;
  const gapY = 26;
  const startX = (W - (colW * 2 + gapX)) / 2;
  const startY = 210;

  cards.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = startX + col * (colW + gapX);
    const y = startY + row * (cardH + gapY);

    drawRoundedRect(ctx, x, y, colW, cardH, 24);
    ctx.fillStyle = item.rec ? 'rgba(245,158,11,0.09)' : 'rgba(255,255,255,0.04)';
    ctx.fill();
    ctx.strokeStyle = item.rec ? 'rgba(245,158,11,0.4)' : 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.font = '800 17px "Inter", sans-serif';
    ctx.textAlign = 'left';
    drawEllipsisText(ctx, item.label.toUpperCase(), x + 28, y + 38, colW - 56, 'left');

    if (item.rec) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 62px "Oswald", "Inter", sans-serif';
      ctx.fillText(`${item.rec.value}${item.suffix}`, x + 28, y + 102);

      const holder = item.rec.player?.nickname || item.rec.player?.fullName || '—';
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '700 21px "Inter", sans-serif';
      drawEllipsisText(ctx, holder, x + 28, y + 156, colW - 56, 'left');
    } else {
      ctx.fillStyle = '#64748B';
      ctx.font = '700 44px "Oswald", "Inter", sans-serif';
      ctx.fillText('—', x + 28, y + 102);

      ctx.fillStyle = '#64748B';
      ctx.font = '600 17px "Inter", sans-serif';
      ctx.fillText(t('common.noData'), x + 28, y + 156);
    }
  });

  drawFooterWatermark(ctx, W, H, 'AIRUMNI', new Date().toLocaleDateString());
  return triggerCanvasPngDownload(canvas, 'airumni-club-records.png');
}
