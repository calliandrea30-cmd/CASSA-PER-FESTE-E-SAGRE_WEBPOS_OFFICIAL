/* ==========================================================================
   SagraPOS v2.0 — Distribution Site Interactions
   - Seamless rAF video fade-loop (no hard cuts, reduced-motion safe)
   - Fail-safe entrance animation cleanup (.is-in)
   - Scroll-linked word-by-word manifesto reveal (Orvante technique)
   - Viewport staggered reveals, simulator, OS switcher, FAQ, mobile menu
   ========================================================================== */

(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --------------------------------------------------------------------------
  // 1. Fail-Safe Entrance Choreography Cleanup (releases transform for :hover)
  // --------------------------------------------------------------------------
  const appearEls = Array.from(document.querySelectorAll('.appear'));
  appearEls.forEach((el) => {
    el.addEventListener('animationend', (e) => {
      if (e.target === el) el.classList.add('is-in');
    });
  });

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const anyRunning = appearEls.some((el) =>
        (el.getAnimations ? el.getAnimations() : []).some(
          (a) => a.playState === 'running' || a.playState === 'finished'
        )
      );
      if (!anyRunning || reduceMotion) {
        appearEls.forEach((el) => el.classList.add('is-in'));
      }
    });
  });

  // --------------------------------------------------------------------------
  // 2. Seamless rAF Video Fade Loop (Zero Hard Cut, Pauses Off-Screen)
  // --------------------------------------------------------------------------
  const heroVideo = document.getElementById('heroVideo');
  if (heroVideo) {
    heroVideo.muted = true;
    heroVideo.playsInline = true;
    heroVideo.loop = false;

    if (reduceMotion) {
      heroVideo.removeAttribute('autoplay');
      heroVideo.pause();
      heroVideo.style.opacity = '0.88';
    } else {
      let raf = 0;
      let timer = 0;
      let fadingOut = false;

      const fadeTo = (target, ms = 550) => {
        cancelAnimationFrame(raf);
        const from = parseFloat(heroVideo.style.opacity) || 0;
        const t0 = performance.now();
        const tick = (now) => {
          const p = Math.min((now - t0) / ms, 1);
          heroVideo.style.opacity = String((from + (target - from) * p).toFixed(3));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      };

      const startPlayback = (fadeIn) => {
        fadingOut = false;
        heroVideo.play().catch(() => {});
        if (fadeIn) {
          fadeTo(0.94, 650);
        } else {
          heroVideo.style.opacity = '0.94';
        }
      };

      heroVideo.addEventListener('loadeddata', () => startPlayback(false));
      heroVideo.addEventListener('canplay', () => {
        if (heroVideo.paused) heroVideo.play().catch(() => {});
      });
      heroVideo.addEventListener('timeupdate', () => {
        const left = heroVideo.duration - heroVideo.currentTime;
        if (!fadingOut && left > 0 && left <= 0.55) {
          fadingOut = true;
          fadeTo(0, 520);
        }
      });
      heroVideo.addEventListener('ended', () => {
        cancelAnimationFrame(raf);
        heroVideo.style.opacity = '0';
        timer = setTimeout(() => {
          heroVideo.currentTime = 0;
          startPlayback(true);
        }, 100);
      });

      if (heroVideo.readyState >= 2) startPlayback(false);

      // Pause video when scrolled past hero to save battery/GPU
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
          if (entry.isIntersecting) {
            heroVideo.play().catch(() => {});
          } else {
            clearTimeout(timer);
            heroVideo.pause();
          }
        }).observe(heroVideo);
      }
    }
  }

  // --------------------------------------------------------------------------
  // 3. Full-Screen Mobile Menu (Burger Morph + Esc + Resize >= 901px)
  // --------------------------------------------------------------------------
  const burgerBtn = document.getElementById('burgerBtn');
  const siteNav = document.getElementById('siteNav');
  const menuBackdrop = document.getElementById('menuBackdrop');

  const closeMenu = () => {
    document.body.classList.remove('menu-open');
    if (burgerBtn) {
      burgerBtn.setAttribute('aria-expanded', 'false');
      burgerBtn.setAttribute('aria-label', 'Apri menu');
    }
  };

  if (burgerBtn) {
    burgerBtn.addEventListener('click', () => {
      const open = document.body.classList.toggle('menu-open');
      burgerBtn.setAttribute('aria-expanded', String(open));
      burgerBtn.setAttribute('aria-label', open ? 'Chiudi menu' : 'Apri menu');
    });
  }

  if (siteNav) {
    siteNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });
  }
  if (menuBackdrop) menuBackdrop.addEventListener('click', closeMenu);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
  window.matchMedia('(min-width: 901px)').addEventListener('change', (e) => {
    if (e.matches) closeMenu();
  });

  // --------------------------------------------------------------------------
  // 4. Scroll-Linked Word-by-Word Manifesto Reveal (Orvante Pattern)
  // --------------------------------------------------------------------------
  const manifestoEl = document.getElementById('manifestoReveal');
  if (manifestoEl) {
    const splitWords = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.ELEMENT_NODE) {
          splitWords(child);
          return;
        }
        if (child.nodeType !== Node.TEXT_NODE) return;
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.append(' ');
          } else {
            const span = document.createElement('span');
            span.className = 'sp';
            span.textContent = part;
            frag.append(span);
          }
        });
        child.replaceWith(frag);
      });
    };

    splitWords(manifestoEl);
    const pieces = Array.from(manifestoEl.querySelectorAll('.sp'));
    const N = pieces.length;

    let lastP = -1;
    let ticking = false;

    const updateManifesto = () => {
      ticking = false;
      if (reduceMotion) {
        pieces.forEach((s) => (s.style.opacity = '1'));
        return;
      }
      const r = manifestoEl.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (0.82 * vh - r.top) / (0.58 * vh + r.height)));
      if (Math.abs(p - lastP) < 0.001) return;
      lastP = p;

      pieces.forEach((s, i) => {
        const a = i / N - 0.1;
        const b = i / N + 0.06;
        const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
        s.style.opacity = (0.18 + 0.82 * t).toFixed(3);
      });
    };

    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateManifesto);
        }
      },
      { passive: true }
    );
    window.addEventListener('resize', updateManifesto);
    updateManifesto();
  }

  // --------------------------------------------------------------------------
  // 5. Viewport-Triggered Staggered Reveals (Below the Fold + Hash Fail-Safe)
  // --------------------------------------------------------------------------
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  const revealVisible = () => {
    const vh = window.innerHeight || 900;
    revealEls.forEach((el) => {
      if (el.classList.contains('is-in')) return;
      const r = el.getBoundingClientRect();
      if (r.top <= vh + 40) el.classList.add('is-in');
    });
  };

  if (revealEls.length > 0 && 'IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.02, rootMargin: '0px 0px 40px 0px' }
    );
    revealEls.forEach((el) => io.observe(el));
    window.addEventListener('hashchange', () => setTimeout(revealVisible, 60));
    window.addEventListener('scroll', revealVisible, { passive: true });
    if (window.location.hash) setTimeout(revealVisible, 80);
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
  }

  // --------------------------------------------------------------------------
  // 6. Interactive Festa Simulator
  // --------------------------------------------------------------------------
  const elCasse = document.getElementById('simCasse');
  const elOrdini = document.getElementById('simOrdini');
  const elSerate = document.getElementById('simSerate');
  const valCasse = document.getElementById('valCasse');
  const valOrdini = document.getElementById('valOrdini');
  const valSerate = document.getElementById('valSerate');
  const outRisparmio = document.getElementById('outRisparmio');
  const outOrdiniAnno = document.getElementById('outOrdiniAnno');
  const outSetup = document.getElementById('outSetup');
  const outTempo = document.getElementById('outTempo');

  const euroFmt = new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });
  const numFmt = new Intl.NumberFormat('it-IT');

  const updateRangeTrack = (input) => {
    if (!input) return;
    const pct = ((Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100;
    input.style.background = `linear-gradient(90deg, #ffffff 0%, #ffffff ${pct}%, rgba(255,255,255,0.16) ${pct}%)`;
  };

  const updateSimulator = () => {
    if (!elCasse || !elOrdini || !elSerate) return;
    const casse = Number(elCasse.value);
    const ordini = Number(elOrdini.value);
    const serate = Number(elSerate.value);

    updateRangeTrack(elCasse);
    updateRangeTrack(elOrdini);
    updateRangeTrack(elSerate);

    valCasse.textContent = casse === 1 ? '1 cassa' : `${casse} casse`;
    valOrdini.textContent = `${numFmt.format(ordini)} ordini`;
    valSerate.textContent = serate === 1 ? '1 serata' : `${serate} serate`;

    const ordiniAnno = ordini * serate;
    const risparmio = Math.round(casse * serate * 60);
    const minsSaved = Math.round((ordiniAnno * 6) / 60);
    const hrs = Math.floor(minsSaved / 60);
    const mins = minsSaved % 60;

    outRisparmio.textContent = euroFmt.format(risparmio);
    outOrdiniAnno.textContent = numFmt.format(ordiniAnno);
    outTempo.textContent = hrs > 0 ? `~${hrs}h ${mins}m` : `~${mins} min`;
    outSetup.textContent =
      casse === 1 ? '1 PC Cassa Server' : `1 Server + ${casse - 1} Client`;
  };

  [elCasse, elOrdini, elSerate].forEach((el) => {
    if (el) el.addEventListener('input', updateSimulator);
  });
  updateSimulator();

  // --------------------------------------------------------------------------
  // 7. OS Switcher (Auto-detects Windows vs macOS) + Copy git clone
  // --------------------------------------------------------------------------
  const btnWindows = document.getElementById('btnWindows');
  const btnMac = document.getElementById('btnMac');
  const dlLauncherBadge = document.getElementById('dlLauncherBadge');
  const dlQuickSteps = document.getElementById('dlQuickSteps');

  const osConfigs = {
    windows: {
      badge: 'SagraPOS.bat',
      steps:
        '<strong>Avvio Windows:</strong> estrai tutto lo ZIP e fai doppio clic su <code>SagraPOS.bat</code>. Se manca Node.js premi <strong>[S]</strong> per l\'installazione automatica.',
    },
    macos: {
      badge: 'SagraPOS.app',
      steps:
        '<strong>Avvio macOS:</strong> estrai lo ZIP e fai doppio clic su <code>SagraPOS.app</code> (o <code>SagraPOS.command</code>). Al primo avvio: tasto destro → Apri.',
    },
  };

  const setOS = (os) => {
    const isWin = os === 'windows';
    const cfg = osConfigs[os] || osConfigs.windows;
    if (btnWindows && btnMac) {
      btnWindows.classList.toggle('is-active', isWin);
      btnWindows.setAttribute('aria-selected', String(isWin));
      btnMac.classList.toggle('is-active', !isWin);
      btnMac.setAttribute('aria-selected', String(!isWin));
    }
    if (dlLauncherBadge) dlLauncherBadge.textContent = cfg.badge;
    if (dlQuickSteps) dlQuickSteps.innerHTML = cfg.steps;
  };

  if (btnWindows) btnWindows.addEventListener('click', () => setOS('windows'));
  if (btnMac) btnMac.addEventListener('click', () => setOS('macos'));
  setOS(/Macintosh|Mac OS X/i.test(navigator.userAgent || '') ? 'macos' : 'windows');

  const copyBtn = document.getElementById('copyCloneBtn');
  const copyLabel = document.getElementById('copyCloneLabel');
  const cloneCmd =
    'git clone https://github.com/calliandrea30-cmd/CASSA-PER-FESTE-E-SAGRE_WEBPOS_OFFICIAL.git';

  if (copyBtn && copyLabel) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(cloneCmd);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = cloneCmd;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      copyBtn.classList.add('is-copied');
      copyLabel.textContent = 'Copiato ✓';
      setTimeout(() => {
        copyBtn.classList.remove('is-copied');
        copyLabel.textContent = 'Copia git clone';
      }, 2000);
    });
  }

  // --------------------------------------------------------------------------
  // 8. Hairline FAQ Accordion
  // --------------------------------------------------------------------------
  const faqItems = Array.from(document.querySelectorAll('.faq-item'));
  faqItems.forEach((item) => {
    const btn = item.querySelector('.faq-btn');
    const panel = item.querySelector('.faq-panel');
    if (!btn || !panel) return;

    btn.addEventListener('click', () => {
      const open = item.getAttribute('data-open') === 'true';
      faqItems.forEach((other) => {
        if (other !== item && other.getAttribute('data-open') === 'true') {
          other.setAttribute('data-open', 'false');
          const ob = other.querySelector('.faq-btn');
          const op = other.querySelector('.faq-panel');
          if (ob) ob.setAttribute('aria-expanded', 'false');
          if (op) op.style.maxHeight = '0px';
        }
      });
      const next = !open;
      item.setAttribute('data-open', String(next));
      btn.setAttribute('aria-expanded', String(next));
      panel.style.maxHeight = next ? `${panel.scrollHeight}px` : '0px';
    });
  });
})();
