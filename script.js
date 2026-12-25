(() => {
  const scrollStage = document.getElementById('scrollStage');
  const bgBlueprint = document.getElementById('bgBlueprint');
  const techGrid = document.getElementById('techGrid');

  const spideyCard = document.getElementById('spideyCard');
  const spideyFaceMask = document.getElementById('spideyFaceMask');
  const doodleOverlay = document.getElementById('doodleOverlay');
  const doodleLabels = doodleOverlay.querySelector('.doodle-labels');
  const drawLines = Array.from(doodleOverlay.querySelectorAll('.draw-line'));
  const spideyCallout = document.getElementById('spideyCallout');

  const heroBoxWrap = document.getElementById('heroBoxWrap');

  const ironmanLayer = document.getElementById('ironmanLayer');
  const ironmanFrame = document.getElementById('ironmanFrame');
  const ironmanHudRing = document.getElementById('ironmanHudRing');
  const starkHudBar = document.getElementById('starkHudBar');

  const progressFill = document.getElementById('scrollProgressFill');
  const chapterRail = document.querySelector('.chapter-rail');
  const chapterDots = Array.from(document.querySelectorAll('.chapter-dot'));
  const replayBtn = document.getElementById('replayIntroBtn');

  // Portfolio sections, nav, and swinging Spider-Man
  const portfolioMain = document.getElementById('portfolio-content');
  const sections = Array.from(portfolioMain.querySelectorAll('section.section, footer.section'));
  const navLinks = Array.from(document.querySelectorAll('.main-nav a[data-open-sec]'));
  const spideySwinger = document.getElementById('spideySwinger');
  const swingerBadge = document.getElementById('swingerBadge');
  const swingerSpriteBtn = document.getElementById('swingerSpriteBtn');

  // Initialize SVG line dash lengths
  drawLines.forEach((line) => {
    const length = line.getTotalLength ? line.getTotalLength() : Number(line.dataset.len || 1000);
    line.dataset.totalLen = String(length);
    line.style.strokeDasharray = `${length}`;
    line.style.strokeDashoffset = `${length}`;
  });

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (edge0, edge1, x) => {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
  };

  let targetProgress = 0;
  let currentProgress = 0;
  let openedSectionId = 'summary';

  function getMetrics() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw <= 820;

    const h0 = isMobile ? Math.max(vh * 0.72, (vw * 1.1) * 9 / 16) : vh;
    const w0 = (h0 * 16) / 9;
    const x0 = isMobile ? -w0 * 0.04 : 0;
    const y0 = 0;

    const targetScale = isMobile ? 1.48 : 1.52;
    const focusRatioX = 0.51;
    const focusRatioY = 0.44;
    const targetCenterX = isMobile ? vw * 0.48 : vw * 0.44;
    const targetCenterY = vh * 0.49;

    const x1 = targetCenterX - focusRatioX * w0 * targetScale;
    const y1 = targetCenterY - focusRatioY * h0 * targetScale;

    // Deep zoom straight into Spider-Man's white eye (45.5%, 42.3%) for the eye match-cut
    const eyeScale = isMobile ? 4.4 : 5.2;
    const eyeRatioX = 0.455;
    const eyeRatioY = 0.423;
    const xEye = vw * 0.50 - eyeRatioX * w0 * eyeScale;
    const yEye = vh * 0.48 - eyeRatioY * h0 * eyeScale;

    return { vw, vh, isMobile, w0, h0, x0, y0, targetScale, x1, y1, eyeScale, xEye, yEye };
  }

  let metrics = getMetrics();
  window.addEventListener('resize', () => {
    metrics = getMetrics();
    positionSwinger(false);
  });

  function readScrollProgress() {
    const stageRect = scrollStage.getBoundingClientRect();
    const scrollableDistance = Math.max(1, scrollStage.offsetHeight - window.innerHeight);
    const scrolled = -stageRect.top;
    targetProgress = clamp01(scrolled / scrollableDistance);
  }

  function updateChapterRail(p) {
    const inPortfolio = portfolioMain.getBoundingClientRect().top < window.innerHeight * 0.55;
    if (chapterRail) {
      chapterRail.classList.toggle('is-hidden', inPortfolio);
    }
    let activeIndex = 0;
    if (inPortfolio) {
      activeIndex = 3;
    } else if (p >= 0.58) {
      activeIndex = 2;
    } else if (p >= 0.18) {
      activeIndex = 1;
    }
    chapterDots.forEach((dot, idx) => {
      dot.classList.toggle('is-active', idx === activeIndex);
    });
  }

  // Update per-section scroll-feather variable (--sec-p) & detect active scrolled section
  function updateSectionScrollFeathers() {
    const vh = window.innerHeight;
    let bestSection = null;
    let bestScore = -Infinity;

    sections.forEach((sec) => {
      const rect = sec.getBoundingClientRect();
      // Normalized progress from entering bottom (0) to leaving top (1)
      const secP = clamp01((vh - rect.top) / (vh + rect.height));
      sec.style.setProperty('--sec-p', secP.toFixed(4));

      // Trigger reveal animation once visible
      if (rect.top < vh * 0.85 && rect.bottom > vh * 0.1) {
        if (!sec.classList.contains('is-visible')) {
          sec.classList.add('is-visible');
          animateCountersInside(sec);
        }
      }

      // Determine which section is currently centered/opened in view
      const overlap = Math.max(0, Math.min(rect.bottom, vh * 0.8) - Math.max(rect.top, 80));
      if (overlap > bestScore) {
        bestScore = overlap;
        bestSection = sec;
      }
    });

    if (
      bestSection &&
      bestScore > 120 &&
      bestSection.id !== openedSectionId &&
      !isManualJumping
    ) {
      setOpenedSection(bestSection.id, { toggleCollapse: false, triggerDrop: true });
    }
  }

  function animateCountersInside(sec) {
    const counters = sec.querySelectorAll('.stat-num[data-count]');
    counters.forEach((el) => {
      if (el.dataset.counted) return;
      el.dataset.counted = '1';
      const target = Number(el.dataset.count);
      const decimals = Number(el.dataset.decimals || 0);
      const suffix = el.dataset.suffix || '';
      const start = performance.now();
      const duration = 900;

      function step(now) {
        const t = clamp01((now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const val = (target * eased).toFixed(decimals);
        el.textContent = `${val}${suffix}`;
        if (t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  // Position Spider-Man right below the currently opened section's web ledge
  function positionSwinger(triggerDrop = false) {
    const sec = document.getElementById(openedSectionId);
    if (!sec || !spideySwinger) return;

    const ledge = sec.querySelector('.section-web-ledge');
    const anchorTop = ledge
      ? sec.offsetTop + ledge.offsetTop - 3
      : sec.offsetTop + sec.offsetHeight - 148;

    spideySwinger.style.top = `${anchorTop}px`;
    const label = sec.dataset.label || openedSectionId.toUpperCase();
    swingerBadge.textContent = `SWINGING // ${label}`;

    // Alternate left/right subtly across odd/even sections for playful motion
    const idx = sections.indexOf(sec);
    if (idx % 2 === 1 && window.innerWidth > 820) {
      spideySwinger.style.right = 'auto';
      spideySwinger.style.left = '8vw';
    } else {
      spideySwinger.style.left = 'auto';
      spideySwinger.style.right = window.innerWidth <= 820 ? '5vw' : '8vw';
    }

    if (triggerDrop) {
      spideySwinger.classList.remove('is-dropping');
      void spideySwinger.offsetWidth;
      spideySwinger.classList.add('is-dropping');
    }
  }

  function setOpenedSection(secId, { toggleCollapse = false, triggerDrop = true } = {}) {
    const targetSec = document.getElementById(secId);
    if (!targetSec) return;

    if (toggleCollapse && openedSectionId === secId) {
      const willCollapse = !targetSec.classList.contains('is-collapsed');
      targetSec.classList.toggle('is-collapsed', willCollapse);
      const btn = targetSec.querySelector('.section-toggle-btn');
      if (btn) {
        btn.setAttribute('aria-expanded', String(!willCollapse));
        btn.textContent = willCollapse ? 'CLOSED ▸' : 'OPENED ▾';
      }
      setTimeout(() => positionSwinger(true), 60);
      return;
    }

    // Ensure target section is expanded when opened
    targetSec.classList.remove('is-collapsed');
    targetSec.classList.add('is-visible');
    animateCountersInside(targetSec);

    sections.forEach((sec) => {
      const isTarget = sec.id === secId;
      sec.classList.toggle('is-opened', isTarget);
      const btn = sec.querySelector('.section-toggle-btn');
      if (btn && !sec.classList.contains('is-collapsed')) {
        btn.setAttribute('aria-expanded', 'true');
        btn.textContent = isTarget ? 'OPENED ▾' : 'FOCUS ▾';
      }
    });

    navLinks.forEach((link) => {
      link.classList.toggle('is-current', link.dataset.openSec === secId);
    });

    openedSectionId = secId;
    positionSwinger(triggerDrop);
  }

  let isManualJumping = false;
  let jumpTimer = null;

  function openAndScrollToSection(secId) {
    const sec = document.getElementById(secId);
    if (!sec) return;

    isManualJumping = true;
    clearTimeout(jumpTimer);
    setOpenedSection(secId, { toggleCollapse: false, triggerDrop: true });

    const headerOffset = 64;
    const targetY = sec.getBoundingClientRect().top + window.scrollY - headerOffset;
    window.scrollTo({ top: targetY, behavior: 'smooth' });

    jumpTimer = setTimeout(() => {
      isManualJumping = false;
      positionSwinger(false);
    }, 850);
  }

  // Click handlers for section bars (open / collapse + summon Spider-Man below it)
  sections.forEach((sec) => {
    const bar = sec.querySelector('.section-bar');
    if (!bar) return;
    bar.addEventListener('click', () => {
      if (openedSectionId === sec.id) {
        setOpenedSection(sec.id, { toggleCollapse: true, triggerDrop: true });
      } else {
        setOpenedSection(sec.id, { toggleCollapse: false, triggerDrop: true });
      }
    });
  });

  // Nav links open that section & swing Spider-Man underneath
  navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      openAndScrollToSection(link.dataset.openSec);
    });
  });

  // Clicking Spider-Man triggers a playful boost swing
  if (swingerSpriteBtn) {
    swingerSpriteBtn.addEventListener('click', () => {
      spideySwinger.classList.remove('is-boosted');
      void spideySwinger.offsetWidth;
      spideySwinger.classList.add('is-boosted');
    });
  }

  // Mouse-follow spotlight glow on Project cards
  document.querySelectorAll('.project-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });

  function render(p) {
    const { vw, vh, w0, h0, x0, y0, targetScale, x1, y1, eyeScale, xEye, yEye } = metrics;

    progressFill.style.width = `${(p * 100).toFixed(2)}%`;

    const boxOut = smoothstep(0.02, 0.22, p);
    heroBoxWrap.style.opacity = String(1 - boxOut);
    heroBoxWrap.style.transform = `translate3d(${lerp(0, 70, boxOut)}px, ${lerp(0, -28, boxOut)}px, 0)`;
    heroBoxWrap.style.pointerEvents = boxOut > 0.7 ? 'none' : 'auto';

    // Stage 1 -> 2: Focus on Spider-Man side, then zoom straight IN to Spider-Man's eye
    const focusT = smoothstep(0.03, 0.34, p);
    const eyeZoomIn = smoothstep(0.35, 0.54, p);
    const spideyOut = smoothstep(0.49, 0.58, p);

    const baseScale = lerp(1, targetScale, focusT);
    const baseX = lerp(x0, x1, focusT);
    const baseY = lerp(y0, y1, focusT);

    const curScale = lerp(baseScale, eyeScale, eyeZoomIn);
    const curX = lerp(baseX, xEye, eyeZoomIn);
    const curY = lerp(baseY, yEye, eyeZoomIn);

    spideyCard.style.width = `${w0}px`;
    spideyCard.style.height = `${h0}px`;
    spideyCard.style.transform = `translate3d(${curX}px, ${curY}px, 0) scale(${curScale})`;
    spideyCard.style.opacity = String(1 - spideyOut);

    spideyFaceMask.style.opacity = String(smoothstep(0.10, 0.30, p));

    const doodleIn = smoothstep(0.14, 0.28, p);
    const doodleDraw = smoothstep(0.16, 0.36, p);
    const doodleOut = smoothstep(0.36, 0.45, p);

    doodleOverlay.style.opacity = String(doodleIn * (1 - doodleOut));
    drawLines.forEach((line, idx) => {
      const len = Number(line.dataset.totalLen);
      const stagger = idx * 0.015;
      const localT = clamp01((doodleDraw - stagger) / Math.max(0.25, 1 - stagger));
      line.style.strokeDashoffset = String(len * (1 - localT));
    });
    doodleLabels.style.opacity = doodleDraw > 0.55 ? String(smoothstep(0.55, 0.85, doodleDraw)) : '0';

    const calloutIn = smoothstep(0.22, 0.32, p);
    const calloutOut = smoothstep(0.37, 0.45, p);
    const calloutVis = calloutIn * (1 - calloutOut);
    spideyCallout.style.opacity = String(calloutVis);
    spideyCallout.style.transform = `translate3d(0, ${lerp(22, 0, calloutIn)}px, 0)`;

    const bgMorph = smoothstep(0.44, 0.58, p);
    bgBlueprint.style.opacity = String(bgMorph);
    techGrid.style.opacity = String(smoothstep(0.20, 0.36, p) * 0.55 * (1 - bgMorph) + bgMorph * 0.22);

    // Stage 3: Match-cut from Spider-Man's eye -> zoom OUT from Iron Man's cyan eye!
    const ironIn = smoothstep(0.48, 0.57, p);
    const zoomOutT = smoothstep(0.50, 0.90, p);
    const ironScale = lerp(5.2, 1.0, zoomOutT);
    const ironOffsetX = lerp(vw * 0.012, 0, zoomOutT);
    const ironOffsetY = lerp(vh * 0.16, 0, zoomOutT);

    ironmanLayer.style.opacity = String(ironIn);
    ironmanLayer.classList.toggle('is-interactive', ironIn > 0.5);
    ironmanFrame.style.transform = `translate3d(${ironOffsetX}px, ${ironOffsetY}px, 0) scale(${ironScale})`;
    ironmanHudRing.style.opacity = String(smoothstep(0.52, 0.62, p) * (1 - smoothstep(0.76, 0.90, p)));

    const hudVis = smoothstep(0.80, 0.94, p);
    starkHudBar.style.opacity = String(hudVis);
    starkHudBar.style.transform = `translate3d(0, ${lerp(20, 0, hudVis)}px, 0)`;

    updateChapterRail(p);
    updateSectionScrollFeathers();
  }

  function tick() {
    readScrollProgress();
    currentProgress += (targetProgress - currentProgress) * 0.14;
    if (Math.abs(targetProgress - currentProgress) < 0.0004) {
      currentProgress = targetProgress;
    }
    render(currentProgress);
    requestAnimationFrame(tick);
  }

  chapterDots.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.target;
      if (target === 'portfolio') {
        openAndScrollToSection('summary');
        return;
      }
      const p = Number(target);
      const scrollableDistance = Math.max(1, scrollStage.offsetHeight - window.innerHeight);
      const y = scrollStage.offsetTop + p * scrollableDistance;
      window.scrollTo({ top: y, behavior: 'smooth' });
    });
  });

  if (replayBtn) {
    replayBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Initial setup
  readScrollProgress();
  currentProgress = targetProgress;
  setOpenedSection('summary', { toggleCollapse: false, triggerDrop: false });
  render(currentProgress);
  requestAnimationFrame(tick);
})();
