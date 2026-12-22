'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { normalizeStorefrontCategoryHref } from '@/lib/categorySlug';
import { hasShowcaseBannerImage } from '@/lib/showcaseBannerImages';
import { useInfiniteBannerCarousel } from '@/lib/useInfiniteBannerCarousel';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const STUDIO_SRC = '/banners/hamody-oud-studio.jpg';
const COURTYARD_SRC = '/banners/hamody-oud-courtyard.jpg';
const IMAGE_W = 3840;
const IMAGE_H = 1784;
const BRAND = 'HAMODY';
const WORD = 'BHAKOOR BURNER';
const COLLECTION_HREF = '/shop?search=bakhour%20burner';

const T = {
  introOut: [0.05, 0.09],
  fog: [0.06, 0.13],
  wordIn: [0.08, 0.15],
  alive: [0.18, 0.34],
  prefixOut: [0.24, 0.35],
  slide: [0.27, 0.39],
  cam1: [0.38, 0.54],
  wordOut: [0.57, 0.71],
  cam2: [0.57, 0.71],
  cam3: [0.74, 0.86],
  beats: [
    [0.12, 0.17, 0.26, 0.3],
    [0.31, 0.36, 0.44, 0.48],
    [0.49, 0.54, 0.58, 0.62],
    [0.63, 0.68, 0.73, 0.76],
    [0.79, 0.85, 2, 2],
  ],
};

const WIDE = {
  wide: true,
  wordW: 0.74,
  word1Y: 0.42,
  word3Y: 0.36,
  cams: [
    { z: 1, x: 0.6, by: 0.9 },
    { z: 1.16, x: 0.62, by: 0.92 },
    { z: 1.45, x: 0.62, by: 1.06 },
    { z: 1.18, x: 0.64, by: 0.95 },
  ],
};

const TALL = {
  wide: false,
  wordW: 0.9,
  word1Y: 0.43,
  word3Y: 0.44,
  cams: [
    { z: 1, x: 0.5, by: 0.94 },
    { z: 1.06, x: 0.5, by: 0.95 },
    { z: 1.3, x: 0.5, by: 1.06 },
    { z: 0.84, x: 0.5, by: 0.86 },
  ],
};

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function span(progress, window) {
  return clamp01((progress - window[0]) / (window[1] - window[0]));
}

function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

function easeOut(t) {
  return 1 - ((1 - t) ** 3);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function bgZoom(z) {
  return Math.max(1, 1 + (z - 1) * 0.55);
}

function camAt(progress, keys) {
  const a = easeInOut(span(progress, T.cam1));
  const b = easeInOut(span(progress, T.cam2));
  const c = easeInOut(span(progress, T.cam3));
  const cam = {
    z: mix(keys[0].z, keys[1].z, a),
    x: mix(keys[0].x, keys[1].x, a),
    by: mix(keys[0].by, keys[1].by, a),
  };
  cam.z = mix(cam.z, keys[2].z, b);
  cam.x = mix(cam.x, keys[2].x, b);
  cam.by = mix(cam.by, keys[2].by, b);
  cam.z = mix(cam.z, keys[3].z, c);
  cam.x = mix(cam.x, keys[3].x, c);
  cam.by = mix(cam.by, keys[3].by, c);
  return cam;
}

function bannerHref(item) {
  const raw = String(item?.link || '').trim();
  if (!raw || raw === '#') return '';
  const href = normalizeStorefrontCategoryHref(raw);
  return href && href !== '#' ? href : raw;
}

function beatState(progress, window) {
  const enter = easeOut(span(progress, [window[0], window[1]]));
  const exit = easeInOut(span(progress, [window[2], window[3]]));
  return { o: enter * (1 - exit), y: (1 - enter) * 14 - exit * 14 };
}

function stickyHeaderOffset() {
  const headers = [...document.querySelectorAll('div,header,nav')].filter((el) => {
    const style = getComputedStyle(el);
    return style.position === 'sticky' && el.getBoundingClientRect().height > 40;
  });
  const header = headers.find((el) => {
    const top = el.getBoundingClientRect().top;
    return top <= 1 && top >= -1;
  }) || headers.find((el) => el.getBoundingClientRect().height > 40);
  return header ? Math.round(header.getBoundingClientRect().height) : 0;
}

function hazeArt(width, height, wide, brand, font) {
  const clean = String(brand || '').trim();
  const dpr = Math.min(wide ? 1.5 : 1.25, window.devicePixelRatio || 1);
  const canvasW = Math.max(1, Math.round(width * dpr));
  const canvasH = Math.max(1, Math.round(height * dpr));
  const make = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return [canvas, ctx];
  };
  const mask = make();
  const ink = make();
  const maskCtx = mask[1];
  const inkCtx = ink[1];
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const soft = (ctx, blur, draw) => {
    ctx.save();
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = blur * dpr;
    ctx.shadowOffsetX = 1e4 * dpr;
    ctx.translate(-1e4, 0);
    draw();
    ctx.restore();
  };

  maskCtx.fillStyle = '#000';
  maskCtx.fillRect(0, 0, width, height);
  if (!clean) return [mask[0], ink[0]];

  const family = font.family || 'sans-serif';
  const weight = font.weight || '400';
  maskCtx.font = `${weight} 100px ${family}`;
  const chars = clean.split('');
  const tracking = 0.1;
  const widths = chars.map((char) => maskCtx.measureText(char).width / 100);
  const em = widths.reduce((sum, value) => sum + value, 0) + tracking * (chars.length - 1);
  const fontSize = wide
    ? Math.min((width * 0.34) / em, height * 0.24)
    : Math.min((width * 0.8) / em, height * 0.15);
  const textWidth = em * fontSize;
  const x0 = wide ? width * 0.08 : (width - textWidth) / 2;
  const base = wide ? height * 0.5 + fontSize * 0.36 : height * 0.66 + fontSize * 0.36;
  const face = `${weight} ${fontSize.toFixed(1)}px ${family}`;
  const each = (ctx, cb) => {
    let x = x0;
    chars.forEach((char, index) => {
      cb(char, x, index);
      x += (widths[index] + tracking) * fontSize;
    });
  };
  const text = (ctx, how) => {
    ctx.font = face;
    ctx.textBaseline = 'alphabetic';
    each(ctx, (char, x) => {
      if (how === 's') ctx.strokeText(char, x, base);
      else ctx.fillText(char, x, base);
    });
  };

  const beads = [];
  for (let i = 0; i < 170; i += 1) {
    const near = rnd() < 0.55;
    beads.push({
      x: near ? x0 - fontSize * 0.3 + rnd() * (textWidth + fontSize * 0.6) : rnd() * width,
      y: near ? base - fontSize * 1.1 + rnd() * fontSize * 1.5 : rnd() * height,
      r: (0.5 + (rnd() ** 4) * 2.2) * Math.max(1, fontSize / 160),
    });
  }

  maskCtx.globalCompositeOperation = 'destination-out';
  maskCtx.fillStyle = 'rgba(0,0,0,.8)';
  maskCtx.strokeStyle = 'rgba(0,0,0,.8)';
  soft(maskCtx, fontSize * 0.022, () => {
    text(maskCtx);
    maskCtx.lineWidth = fontSize * 0.018;
    maskCtx.lineJoin = 'round';
    text(maskCtx, 's');
  });
  maskCtx.fillStyle = 'rgba(0,0,0,.3)';
  beads.forEach((bead) => {
    maskCtx.beginPath();
    maskCtx.arc(bead.x, bead.y, bead.r, 0, 6.2832);
    maskCtx.fill();
  });

  inkCtx.strokeStyle = 'rgba(255,251,242,.75)';
  inkCtx.fillStyle = 'rgba(255,251,242,.75)';
  inkCtx.lineJoin = 'round';
  soft(inkCtx, fontSize * 0.008, () => {
    inkCtx.lineWidth = fontSize * 0.05;
    text(inkCtx, 's');
  });
  inkCtx.globalCompositeOperation = 'destination-out';
  inkCtx.fillStyle = '#000';
  inkCtx.strokeStyle = '#000';
  soft(inkCtx, fontSize * 0.012, () => {
    text(inkCtx);
    inkCtx.lineWidth = fontSize * 0.012;
    text(inkCtx, 's');
  });
  inkCtx.globalCompositeOperation = 'source-over';
  inkCtx.save();
  inkCtx.globalCompositeOperation = 'destination-over';
  inkCtx.strokeStyle = 'rgba(96,70,40,.22)';
  inkCtx.lineWidth = fontSize * 0.02;
  inkCtx.translate(0, fontSize * 0.012);
  text(inkCtx, 's');
  inkCtx.restore();
  beads.forEach((bead) => {
    inkCtx.fillStyle = 'rgba(120,92,60,.07)';
    inkCtx.beginPath();
    inkCtx.arc(bead.x + bead.r * 0.15, bead.y + bead.r * 0.2, bead.r, 0, 6.2832);
    inkCtx.fill();
    inkCtx.fillStyle = 'rgba(255,253,246,.55)';
    inkCtx.beginPath();
    inkCtx.arc(bead.x - bead.r * 0.3, bead.y - bead.r * 0.32, bead.r * 0.42, 0, 6.2832);
    inkCtx.fill();
  });

  return [mask[0], ink[0]];
}

function OudBannerDiveCinematic({ config = null }) {
  const { isArabic } = useStorefrontI18n();
  const [desktopTick, setDesktopTick] = useState(0);
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const panDryRef = useRef(null);
  const panWetRef = useRef(null);
  const aliveRef = useRef(null);
  const lineRef = useRef(null);
  const dryImgRef = useRef(null);
  const wetImgRef = useRef(null);
  const wordRef = useRef(null);
  const fogRef = useRef(null);
  const inkRef = useRef(null);
  const introRef = useRef(null);
  const veilRef = useRef(null);
  const beatRefs = useRef([]);

  const slides = useMemo(() => {
    const items = (Array.isArray(config?.brandsBannerItems) ? config.brandsBannerItems : [])
      .filter((item) => hasShowcaseBannerImage(item));
    const firstItem = items[0] || null;
    const secondItem = items.length > 1 ? items[items.length - 1] : firstItem;
    return {
      first: STUDIO_SRC,
      second: COURTYARD_SRC,
      firstLink: bannerHref(firstItem) || COLLECTION_HREF,
      secondLink: bannerHref(secondItem) || bannerHref(firstItem) || COLLECTION_HREF,
    };
  }, [config]);

  const wordChars = useMemo(() => WORD.split(''), []);
  const prefixCount = WORD.startsWith(`${BRAND} `) ? BRAND.length + 1 : 0;

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setDesktopTick((value) => value + 1);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const panDry = panDryRef.current;
    const panWet = panWetRef.current;
    const alive = aliveRef.current;
    const line = lineRef.current;
    const dryImg = dryImgRef.current;
    const wetImg = wetImgRef.current;
    const word = wordRef.current;
    const fog = fogRef.current;
    const ink = inkRef.current;
    const intro = introRef.current;
    const veil = veilRef.current;
    const beats = beatRefs.current.filter(Boolean);
    if (!root || !stage || !panDry || !panWet || !alive || !word) return undefined;
    if (!window.matchMedia('(min-width: 1024px)').matches) {
      root.classList.remove('is-live');
      root.removeAttribute('data-ready');
      root.style.height = '';
      return undefined;
    }

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduceMotion) {
      root.classList.remove('is-live');
      root.removeAttribute('data-ready');
      root.style.height = '';
      return undefined;
    }

    let dead = false;
    let ready = false;
    let raf = 0;
    let last = 0;
    let cur = -1;
    let visible = true;
    let W = 0;
    let H = 0;
    let layout = WIDE;
    let ax = 0.6;
    let ay = 0.9;
    let keys = WIDE.cams;
    let zMax = 1;
    let bzMax = 1;
    let bw0 = 0;
    let bh0 = 0;
    let top = 0;
    let run = 0;
    let scrollY = window.scrollY;
    let fs1 = 40;
    let fs3 = 40;
    let fsBase = 40;
    let c1 = 0;
    let c3 = 0;
    let mainL = 0;
    let mainEm = 1;
    let preR = 0;
    let preEm = 0;
    let pre = prefixCount;
    let spans = [];
    let hazeKey = '';
    let fogUrl = '';

    const setHeight = () => {
      const header = stickyHeaderOffset();
      root.style.setProperty('--oud-sticky-top', `${header}px`);
      const tall = stage.clientWidth < stage.clientHeight * 1.05;
      const screens = tall ? 5 : 6;
      const stageH = Math.max(stage.clientHeight, 560);
      root.style.height = `${stageH * (screens + 1)}px`;
    };

    const measure = () => {
      W = stage.clientWidth;
      H = stage.clientHeight;
      layout = W >= H * 1.05 ? WIDE : TALL;
      const rtl = getComputedStyle(root).direction === 'rtl';
      ax = layout.wide ? 0.6 : 0.4;
      ay = 0.9;
      if (rtl) ax = 1 - ax;
      keys = layout.cams.map((key) => ({
        z: key.z,
        x: rtl ? 1 - key.x : key.x,
        by: key.by,
      }));
      zMax = Math.max(...keys.map((key) => key.z));
      bzMax = bgZoom(zMax);
      const iw = dryImg?.naturalWidth || IMAGE_W;
      const ih = dryImg?.naturalHeight || IMAGE_H;
      const s0 = Math.max(W / iw, H / ih);
      bw0 = iw * s0 * bzMax;
      bh0 = ih * s0 * bzMax;
      panDry.style.width = `${bw0.toFixed(1)}px`;
      panDry.style.height = `${bh0.toFixed(1)}px`;
      panWet.style.width = `${bw0.toFixed(1)}px`;
      panWet.style.height = `${bh0.toFixed(1)}px`;
      panDry.style.transform = 'translate3d(0, 0, 0)';
      panWet.style.transform = 'translate3d(0, 0, 0)';

      word.style.fontSize = '100px';
      word.style.transform = 'none';
      spans = [...word.children];
      spans.forEach((spanEl) => {
        spanEl.style.transform = 'none';
      });
      const wordBox = word.getBoundingClientRect();
      const lefts = spans.map((spanEl) => (spanEl.getBoundingClientRect().left - wordBox.left) / 100);
      const rights = spans.map((spanEl) => (spanEl.getBoundingClientRect().right - wordBox.left) / 100);
      pre = spans.findIndex((spanEl) => spanEl.classList.contains('is-main'));
      if (pre < 0) pre = prefixCount;
      const last = spans.length - 1;
      const fullEm = Math.max(0.1, rights[last] - lefts[0]);
      mainEm = Math.max(0.1, rights[last] - lefts[pre]);
      fs1 = Math.min((layout.wordW * W) / fullEm, H * 0.26);
      fs3 = Math.min((layout.wordW * W) / mainEm, H * 0.3);
      c1 = lefts[0] + fullEm / 2;
      c3 = lefts[pre] + mainEm / 2;
      mainL = lefts[pre];
      preR = pre >= 2 ? rights[pre - 2] : lefts[0];
      preEm = Math.max(0, preR - lefts[0]);
      fsBase = Math.max(40, H * 0.3);
      word.style.fontSize = `${fsBase.toFixed(1)}px`;

      const style = getComputedStyle(word);
      const key = `${W}x${H}|${style.fontFamily}|${layout.wide ? 1 : 0}`;
      if ((fog || ink) && key !== hazeKey) {
        hazeKey = key;
        const art = hazeArt(W, H, layout.wide, BRAND, {
          family: style.fontFamily,
          weight: style.fontWeight,
        });
        if (ink) {
          ink.textContent = '';
          art[1].className = 'oud-dive__cv';
          ink.appendChild(art[1]);
        }
        if (fog) {
          if (fogUrl) {
            URL.revokeObjectURL(fogUrl);
            fogUrl = '';
          }
          if (layout.wide) {
            fog.textContent = '';
            fog.style.background = '';
            art[0].toBlob((blob) => {
              if (!blob || dead) return;
              fogUrl = URL.createObjectURL(blob);
              fog.style.webkitMaskImage = `url(${fogUrl})`;
              fog.style.maskImage = `url(${fogUrl})`;
            });
          } else {
            const ctx = art[0].getContext('2d');
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = 'source-in';
            ctx.fillStyle = '#f3e6d3';
            ctx.globalAlpha = 0.82;
            ctx.fillRect(0, 0, art[0].width, art[0].height);
            fog.style.webkitMaskImage = 'none';
            fog.style.maskImage = 'none';
            fog.style.background = 'none';
            fog.textContent = '';
            art[0].className = 'oud-dive__cv';
            fog.appendChild(art[0]);
          }
        }
      }
    };

    const place = () => {
      scrollY = window.scrollY;
      top = root.getBoundingClientRect().top + scrollY;
      run = root.offsetHeight - stage.clientHeight;
    };

    const target = () => (run > 0 ? clamp01((scrollY - top) / run) : 0);

    const setVisible = (el, opacity) => {
      if (!el) return;
      el.style.opacity = opacity < 0.002 ? '0' : opacity > 0.998 ? '1' : opacity.toFixed(3);
      el.style.visibility = opacity < 0.002 ? 'hidden' : 'visible';
    };

    const render = (progress) => {
      const cam = camAt(progress, keys);
      const cx = cam.x * W;
      const foot = cam.by * H;
      const bz = bgZoom(cam.z);
      const bk = bz / bzMax;
      const bw = bw0 * bk;
      const bh = bh0 * bk;
      const footBg = mix(foot, H * 0.9, 0.35);
      const left = Math.min(0, Math.max(W - bw, cx - ax * bw));
      const topPan = Math.min(0, Math.max(H - bh, footBg - ay * bh));
      panDry.style.width = `${bw.toFixed(1)}px`;
      panDry.style.height = `${bh.toFixed(1)}px`;
      panDry.style.transform = `translate3d(${left.toFixed(1)}px, ${topPan.toFixed(1)}px, 0)`;

      const aliveT = easeInOut(span(progress, T.alive));
      const lineY = mix(H + 4, -0.06 * H, aliveT);
      const ly = Math.max(0, Math.min(H, lineY));
      alive.style.transform = `translate3d(0, ${ly.toFixed(1)}px, 0)`;
      setVisible(alive, aliveT > 0 ? 1 : 0);
      panWet.style.width = `${bw.toFixed(1)}px`;
      panWet.style.height = `${bh.toFixed(1)}px`;
      panWet.style.transform = `translate3d(${left.toFixed(1)}px, ${(topPan - ly).toFixed(1)}px, 0)`;

      if (line) {
        line.style.transform = `translate3d(0, ${lineY.toFixed(1)}px, 0)`;
        setVisible(line, aliveT > 0 && lineY > -2 ? Math.min(1, (H - lineY) / 40) : 0);
      }

      const wIn = easeOut(span(progress, T.wordIn));
      const pOut = easeInOut(span(progress, T.prefixOut));
      const camBlend = easeInOut(span(progress, T.cam1));
      const rtl = getComputedStyle(root).direction === 'rtl';
      const sd = rtl ? -1 : 1;
      let fs;
      let wx;
      let preShift = 0;
      let swap = 1;
      if (layout.wide) {
        const gapH = 0;
        const after = sd > 0 ? W * 0.96 - (cx + gapH) : cx - gapH - W * 0.04;
        const before = sd > 0 ? cx - gapH - W * 0.05 : W * 0.95 - (cx + gapH);
        let f1 = Math.min(H * 0.26, after / mainEm);
        if (pre > 0 && preEm > 0) f1 = Math.min(f1, (before + W * 0.01) / preEm);
        const f3 = Math.min(H * 0.3, before / mainEm);
        fs = mix(f1, f3, camBlend);
        const w1 = mainEm * f1;
        const wNow = mainEm * fs;
        const left1 = sd > 0 ? cx + gapH : cx - gapH - w1;
        const slide = span(progress, T.slide);
        swap = slide < 0.5 ? 1 - easeInOut(slide * 2) : easeInOut(slide * 2 - 1);
        const mainLeft = slide < 0.5 ? left1 : (sd > 0 ? cx - gapH - wNow : cx + gapH);
        wx = mainLeft - mainL * fs;
        if (sd < 0) wx = mainLeft + wNow - (mainL + mainEm) * fs;
        if (pre > 0) preShift = cx - gapH - (wx + preR * fs);
      } else {
        fs = mix(fs1, fs3, camBlend);
        const mid = mix(c1, c3, Math.max(camBlend, pOut));
        wx = cx - mid * fs;
      }
      let wy = mix(layout.word1Y, layout.word3Y, camBlend) * H - 0.5 * fs;
      if (!layout.wide) {
        const capTop = foot - H * 0.025;
        const floorY = H * 0.255;
        const room = capTop - floorY;
        if (fs * 0.78 > room) {
          const nextFs = Math.max(room / 0.78, fs * 0.62);
          wx += (fs - nextFs) * (layout.wide ? 0 : mix(c1, c3, Math.max(camBlend, pOut)));
          fs = nextFs;
        }
        wy = Math.max(floorY - fs * 0.12, Math.min(wy, capTop - fs * 0.9));
      }
      const ws = fs / fsBase;
      word.style.transform = `translate3d(${wx.toFixed(1)}px, ${wy.toFixed(1)}px, 0) scale(${ws.toFixed(4)})`;

      const outT = span(progress, T.wordOut);
      spans.forEach((spanEl, index) => {
        let opacity = wIn;
        let ty = (1 - wIn) * fs * 0.06;
        let tx = 0;
        if (index < pre) {
          opacity *= 1 - pOut;
          ty -= pOut * fs * 0.12;
          tx = preShift;
        } else {
          opacity *= swap;
          const remain = spans.length - 1 - index;
          const stagger = Math.min(0.06, 0.38 / Math.max(1, spans.length - 1));
          const fadeSpan = Math.max(0.42, 1 - stagger * Math.max(0, spans.length - 1));
          const t = clamp01((outT - remain * stagger) / fadeSpan);
          ty -= easeInOut(t) * H * (0.2 + 0.03 * Math.sin(index * 1.7));
          opacity *= 1 - clamp01((t - 0.35) / 0.65);
        }
        setVisible(spanEl, opacity);
        spanEl.style.transform = opacity >= 0.002 && (tx || ty)
          ? `translate3d(${(tx / ws).toFixed(1)}px, ${(ty / ws).toFixed(1)}px, 0)`
          : 'none';
      });

      const fogT = easeInOut(span(progress, T.fog));
      setVisible(fog, 1 - fogT);
      setVisible(ink, 1 - fogT);

      const showCopy = (el, opacity, y) => {
        if (!el) return;
        setVisible(el, opacity);
        el.style.transform = opacity >= 0.002 && y ? `translate3d(0, ${y.toFixed(1)}px, 0)` : 'none';
        const on = opacity > 0.5;
        el.style.pointerEvents = on ? 'auto' : 'none';
        el.setAttribute('aria-hidden', on ? 'false' : 'true');
      };

      const introT = 1 - easeInOut(span(progress, T.introOut));
      showCopy(intro, introT, -(1 - introT) * 14);

      let shade = 0;
      beats.forEach((beat, index) => {
        const state = beatState(progress, T.beats[index] || [2, 2, 2, 2]);
        showCopy(beat, state.o, state.y);
        shade = Math.max(shade, state.o);
      });
      if (veil) {
        veil.style.opacity = shade < 0.002 ? '0' : shade > 0.998 ? '1' : shade.toFixed(3);
      }

      root.dataset.scene = progress >= 0.34 ? 'courtyard' : 'studio';
    };

    const tick = (now) => {
      raf = 0;
      if (dead || !ready) return;
      const dt = Math.min(64, now - last);
      last = now;
      const goal = target();
      if (cur < 0) cur = goal;
      cur += (goal - cur) * (1 - ((1 - 0.16) ** (dt / 16.67)));
      if (Math.abs(goal - cur) < 0.00005) cur = goal;
      render(cur);
      if (cur !== goal && visible && !document.hidden) {
        raf = requestAnimationFrame(tick);
      }
    };

    const kick = () => {
      if (!ready || raf || !visible || document.hidden || dead) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      scrollY = window.scrollY;
      kick();
    };

    const go = () => {
      if (dead || ready) return;
      ready = true;
      root.classList.add('is-live');
      setHeight();
      measure();
      place();
      root.setAttribute('data-ready', '');
      kick();
    };

    const waits = [dryImg, wetImg].filter(Boolean).map((img) => new Promise((resolve) => {
      if (img.complete && img.naturalWidth) {
        resolve();
        return;
      }
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    }));
    if (document.fonts?.ready) waits.push(document.fonts.ready);

    Promise.all(waits).then(go, go);
    const timer = window.setTimeout(go, 5000);

    window.addEventListener('scroll', onScroll, { passive: true });
    const resizeObserver = new ResizeObserver(() => {
      if (!ready || dead) return;
      setHeight();
      measure();
      place();
      kick();
    });
    resizeObserver.observe(stage);
    resizeObserver.observe(document.body);

    const intersection = new IntersectionObserver((entries) => {
      visible = entries[0] ? entries[0].isIntersecting : true;
      if (visible) {
        place();
        kick();
      }
    });
    intersection.observe(root);

    const onVisibility = () => {
      if (!document.hidden) kick();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      resizeObserver.disconnect();
      intersection.disconnect();
      if (fogUrl) URL.revokeObjectURL(fogUrl);
    };
  }, [desktopTick, prefixCount, slides.first, slides.second]);

  const introTitle = isArabic ? 'تشكيلة مبخرة البخور' : 'Bhakoor burner collection';
  const introSub = isArabic
    ? 'مباخر تراثية تحوّل كل رائحة إلى قطعة محورية في البيت والمجلس.'
    : 'Heritage burners that turn every scent into a centerpiece for the home and majlis.';
  const introCta = isArabic ? 'تسوق التشكيلة' : 'Explore the collection';
  const beats = isArabic
    ? [
        { title: 'فن تراثي', sub: 'مباخر مشغولة يدوياً للعود والبخور.' },
        { title: 'دفء المناسبات', sub: 'دخان يملأ المجلس بهدوء.' },
        { title: 'طقس الفناء', sub: 'أشعل المبخرة ودع الرائحة تستقر.' },
        { title: 'كل رائحة تصبح قطعة محورية', sub: 'فن تراثي، ودفء احتفالي.' },
        { title: 'مبخرة البخور', sub: 'تسوق التشكيلة', cta: true },
      ]
    : [
        { title: 'Heritage art', sub: 'Hand-finished burners for oud and bakhoor.' },
        { title: 'Festive warmth', sub: 'Smoke that fills the majlis, slowly.' },
        { title: 'A courtyard ritual', sub: 'Light the burner and let the scent settle.' },
        { title: 'Turn every scent into a centerpiece', sub: 'Heritage art, festive warmth.' },
        { title: 'Bhakoor burner', sub: 'Explore the collection', cta: true },
      ];

  return (
    <section
      ref={rootRef}
      className="oud-dive"
      aria-label={introTitle}
      data-scene="studio"
      dir={isArabic ? 'rtl' : 'ltr'}
    >
      <div ref={stageRef} className="oud-dive__stage">
        <div className="oud-dive__scene">
          <div className="oud-dive__layer" aria-hidden="true">
            <div ref={panDryRef} className="oud-dive__pan">
              <img
                ref={dryImgRef}
                src={slides.first}
                alt=""
                width={IMAGE_W}
                height={IMAGE_H}
                className="oud-dive__bg oud-dive__bg--dry"
                draggable={false}
              />
            </div>
          </div>
          <div ref={aliveRef} className="oud-dive__layer oud-dive__alive" aria-hidden="true">
            <div ref={panWetRef} className="oud-dive__pan">
              <img
                ref={wetImgRef}
                src={slides.second}
                alt=""
                width={IMAGE_W}
                height={IMAGE_H}
                className="oud-dive__bg oud-dive__bg--alive"
                draggable={false}
              />
            </div>
          </div>
          <span ref={lineRef} className="oud-dive__line" aria-hidden="true" />
          <div className="oud-dive__layer" aria-hidden="true">
            <div ref={wordRef} className="oud-dive__word">
              {wordChars.map((char, index) => (
                <span
                  key={`${char}-${index}`}
                  className={`oud-dive__w ${index < prefixCount ? 'is-pre' : 'is-main'}`}
                >
                  {char === ' ' ? '\u00a0' : char}
                </span>
              ))}
            </div>
          </div>
          <div ref={fogRef} className="oud-dive__fog" aria-hidden="true" />
          <div ref={inkRef} className="oud-dive__ink" aria-hidden="true" />
          <div className="oud-dive__copy">
            <div ref={veilRef} className="oud-dive__veil" aria-hidden="true" />
            <div ref={introRef} className="oud-dive__block oud-dive__intro">
              <p className="oud-dive__kicker">{isArabic ? 'هامودي' : 'Hamody'}</p>
              <h2 className="oud-dive__title">{introTitle}</h2>
              <p className="oud-dive__sub">{introSub}</p>
              <Link href={slides.firstLink} className="oud-dive__btn">
                {introCta}
              </Link>
            </div>
            {beats.map((beat, index) => (
              <div
                key={beat.title}
                ref={(node) => {
                  beatRefs.current[index] = node;
                }}
                className={`oud-dive__block oud-dive__beat${beat.cta ? ' oud-dive__buy' : ''}`}
                aria-hidden="true"
              >
                <h3 className="oud-dive__title">{beat.title}</h3>
                <p className="oud-dive__sub">{beat.sub}</p>
                {beat.cta ? (
                  <Link href={slides.secondLink} className="oud-dive__btn">
                    {introCta}
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
          <Link
            href={slides.firstLink}
            className="oud-dive__hit oud-dive__hit--studio"
            aria-label={introCta}
          />
          <Link
            href={slides.secondLink}
            className="oud-dive__hit oud-dive__hit--courtyard"
            aria-label={introCta}
          />
        </div>
      </div>
    </section>
  );
}

function OudBannerSlider({ config = null }) {
  const { isArabic } = useStorefrontI18n();
  const rootRef = useRef(null);
  const [copyVisible, setCopyVisible] = useState(false);
  const slides = useMemo(() => {
    const items = (Array.isArray(config?.brandsBannerItems) ? config.brandsBannerItems : [])
      .filter((item) => hasShowcaseBannerImage(item));
    const firstItem = items[0] || null;
    const secondItem = items.length > 1 ? items[items.length - 1] : firstItem;
    return [
      {
        id: 'oud-studio',
        image: STUDIO_SRC,
        href: bannerHref(firstItem) || COLLECTION_HREF,
        alt: isArabic ? 'تشكيلة مبخرة البخور' : 'Bhakoor burner collection',
        kicker: isArabic ? 'هامودي' : 'Hamody',
        title: isArabic ? 'مبخرة البخور' : 'Bhakoor burner',
        sub: isArabic
          ? 'مباخر تراثية للبيت والمجلس.'
          : 'Heritage burners for home and majlis.',
        cta: isArabic ? 'تسوق الآن' : 'Shop Now',
        imagePosition: '72% center',
      },
      {
        id: 'oud-courtyard',
        image: COURTYARD_SRC,
        href: bannerHref(secondItem) || bannerHref(firstItem) || COLLECTION_HREF,
        alt: isArabic ? 'مبخرة البخور' : 'Bhakoor burner',
        kicker: isArabic ? 'هامودي' : 'Hamody',
        title: isArabic ? 'مبخرة البخور' : 'Bhakoor burner',
        sub: isArabic
          ? 'أشعل المبخرة ودع الرائحة تستقر.'
          : 'Light the burner. Let the scent settle.',
        cta: isArabic ? 'تسوق الآن' : 'Shop Now',
        imagePosition: '82% center',
      },
    ];
  }, [config, isArabic]);

  const {
    loopSlides,
    slideCount,
    slideWidthPercent,
    trackRef,
    trackStyle,
    viewportHandlers,
    handleTrackTransitionEnd,
    goPrev,
    goNext,
    goToSlide,
    activeDotIndex,
    shouldSuppressClick,
  } = useInfiniteBannerCarousel({
    slides,
    enabled: true,
    interval: 4000,
    pauseOnHover: true,
  });

  const activeCopy = slides[activeDotIndex] || slides[0];

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      setCopyVisible(true);
      return undefined;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setCopyVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setCopyVisible(true);
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={rootRef}
      className="oud-banner-slider relative w-full overflow-hidden bg-[#e6d6bd] lg:hidden"
      aria-label={isArabic ? 'تشكيلة مبخرة البخور' : 'Bhakoor burner collection'}
      dir="ltr"
    >
      <div className="oud-banner-slider__viewport relative touch-pan-y overflow-hidden" {...viewportHandlers}>
        <div
          ref={trackRef}
          className="flex h-full select-none"
          dir="ltr"
          onTransitionEnd={handleTrackTransitionEnd}
          style={trackStyle}
        >
          {loopSlides.map((slide, index) => (
            <Link
              key={`${slide.id}-${index}`}
              href={slide.href}
              className="relative block h-full shrink-0 grow-0 overflow-hidden"
              style={{ width: `${slideWidthPercent}%` }}
              onClick={(event) => {
                if (shouldSuppressClick()) {
                  event.preventDefault();
                  event.stopPropagation();
                }
              }}
              draggable={false}
            >
              <img
                src={slide.image}
                alt={slide.alt}
                width={IMAGE_W}
                height={IMAGE_H}
                className="pointer-events-none h-full w-full object-cover"
                style={{ objectPosition: slide.imagePosition || 'center' }}
                draggable={false}
              />
            </Link>
          ))}
        </div>
      </div>

      <div className="oud-banner-slider__veil" aria-hidden="true" />

      {activeCopy ? (
        <div
          key={`${activeCopy.id}-${activeDotIndex}`}
          className={`oud-banner-slider__copy${copyVisible ? ' is-in' : ''}`}
          dir={isArabic ? 'rtl' : 'ltr'}
        >
          <p className="oud-banner-slider__kicker">{activeCopy.kicker}</p>
          <h2 className="oud-banner-slider__title">{activeCopy.title}</h2>
          <p className="oud-banner-slider__sub">{activeCopy.sub}</p>
          <Link href={activeCopy.href} className="oud-banner-slider__btn">
            {activeCopy.cta}
          </Link>
        </div>
      ) : null}

      {slideCount > 1 ? (
        <>
          <button
            type="button"
            aria-label="Previous banner"
            data-banner-ignore-drag
            onClick={goPrev}
            className="oud-banner-slider__arrow oud-banner-slider__arrow--prev absolute z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#1c3a2a] shadow-md"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Next banner"
            data-banner-ignore-drag
            onClick={goNext}
            className="oud-banner-slider__arrow oud-banner-slider__arrow--next absolute z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#1c3a2a] shadow-md"
          >
            <ChevronRight size={18} />
          </button>
          <div className="oud-banner-slider__dots pointer-events-none absolute bottom-2 z-10 flex justify-center gap-1.5">
            {slides.map((slide, index) => (
              <button
                type="button"
                key={slide.id}
                data-banner-ignore-drag
                onClick={() => goToSlide(index)}
                aria-label={`Go to banner ${index + 1}`}
                className={`pointer-events-auto h-1.5 rounded-full transition-all duration-300 ${
                  index === activeDotIndex ? 'w-4 bg-white shadow-sm' : 'w-1.5 bg-white/55'
                }`}
              />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

export default function OudBannerDive({ config = null }) {
  return (
    <>
      <div className="hidden lg:block">
        <OudBannerDiveCinematic config={config} />
      </div>
      <OudBannerSlider config={config} />
    </>
  );
}
