/* ==========================================================================
   SagraPOS Landing Page — Interactive Behaviors
   Zero external dependencies, crisp accessible interactions
   ========================================================================== */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. Mobile Navigation Drawer + Scroll Spy
  // --------------------------------------------------------------------------
  const navToggle = document.getElementById('navToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');

  if (navToggle && mobileDrawer) {
    navToggle.addEventListener('click', () => {
      const open = mobileDrawer.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileDrawer.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  const navLinks = Array.from(document.querySelectorAll('.nav-links .nav-link'));
  const observedSections = navLinks
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  if (observedSections.length > 0 && 'IntersectionObserver' in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = '#' + entry.target.id;
            navLinks.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === id));
          }
        });
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );
    observedSections.forEach((sec) => spy.observe(sec));
  }

  // --------------------------------------------------------------------------
  // 2. Interactive Festa / Sagra Simulator
  // --------------------------------------------------------------------------
  const elCasse = document.getElementById('simCasse');
  const elOrdini = document.getElementById('simOrdini');
  const elSerate = document.getElementById('simSerate');

  const valCasse = document.getElementById('valCasse');
  const valOrdini = document.getElementById('valOrdini');
  const valSerate = document.getElementById('valSerate');

  const outRisparmio = document.getElementById('outRisparmio');
  const outCostoAlt = document.getElementById('outCostoAlt');
  const outOrdiniAnno = document.getElementById('outOrdiniAnno');
  const outTempo = document.getElementById('outTempo');
  const outSetup = document.getElementById('outSetup');
  const outRete = document.getElementById('outRete');
  const gaugeArc = document.getElementById('simGaugeArc');

  const euroFmt = new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });

  const numFmt = new Intl.NumberFormat('it-IT');

  function updateRangeFill(input) {
    if (!input) return;
    const min = Number(input.min);
    const max = Number(input.max);
    const val = Number(input.value);
    const pct = ((val - min) / (max - min)) * 100;
    input.style.background = `linear-gradient(90deg, #2563eb 0%, #3b82f6 ${pct}%, #e2e8f0 ${pct}%)`;
  }

  function updateSimulator() {
    if (!elCasse || !elOrdini || !elSerate) return;

    const casse = Number(elCasse.value);
    const ordini = Number(elOrdini.value);
    const serate = Number(elSerate.value);

    updateRangeFill(elCasse);
    updateRangeFill(elOrdini);
    updateRangeFill(elSerate);

    valCasse.textContent = casse === 1 ? '1 cassa' : `${casse} casse`;
    valOrdini.textContent = `${numFmt.format(ordini)} ordini`;
    valSerate.textContent = serate === 1 ? '1 serata' : `${serate} serate`;

    // Annual receipts
    const ordiniAnno = ordini * serate;

    // Conservative market estimate: ~€60/station/evening rental/software fee (capped reasonably per event pack)
    // e.g. 3 casse * 6 serate * €60 = €1.080/year
    const costoAlt = Math.round(casse * serate * 60);

    // Time saved in queue: ~6 seconds saved per receipt (direct ESC/POS print + fast cash calc)
    const totalMinutesSaved = Math.round((ordiniAnno * 6) / 60);
    const hours = Math.floor(totalMinutesSaved / 60);
    const mins = totalMinutesSaved % 60;
    const tempoText = hours > 0 ? `~${hours}h ${mins}m` : `~${mins} min`;

    // Recommended architecture
    let setupText = '1 PC Cassa Server';
    if (casse === 2) {
      setupText = '1 Server + 1 Client';
    } else if (casse > 2) {
      setupText = `1 Server + ${casse - 1} Client`;
    }

    const reteText = casse <= 3 ? 'Hotspot o Wi-Fi' : 'Router Wi-Fi / LAN';

    outRisparmio.textContent = euroFmt.format(costoAlt);
    outCostoAlt.textContent = euroFmt.format(costoAlt);
    outOrdiniAnno.textContent = numFmt.format(ordiniAnno);
    outTempo.textContent = tempoText;
    outSetup.textContent = setupText;
    outRete.textContent = reteText;

    // Animate SVG gauge arc (circumference = 2 * pi * 56 = 351.86)
    if (gaugeArc) {
      const circumference = 351.86;
      const ratio = Math.min(1, Math.max(0.14, ordiniAnno / 18000));
      gaugeArc.style.strokeDashoffset = String(circumference * (1 - ratio));
    }
  }

  [elCasse, elOrdini, elSerate].forEach((el) => {
    if (el) el.addEventListener('input', updateSimulator);
  });
  updateSimulator();

  // --------------------------------------------------------------------------
  // 3. Interactive OS Switcher in Download Showcase Card (Auto-detects OS)
  // --------------------------------------------------------------------------
  const btnWindows = document.getElementById('btnWindows');
  const btnMac = document.getElementById('btnMac');
  const dlCardSub = document.getElementById('dlCardSub');
  const dlLauncherBadge = document.getElementById('dlLauncherBadge');
  const dlQuickSteps = document.getElementById('dlQuickSteps');

  const osConfigs = {
    windows: {
      sub: 'Include auto-installer Node.js 1-clic, sblocco Firewall Hotspot e Daemon Stampa <5ms.',
      badge: 'SagraPOS.bat',
      steps:
        '<strong>Avvio rapido Windows:</strong> estrai tutto lo ZIP e fai doppio clic su <code>SagraPOS.bat</code> (se manca Node.js, premi <strong>[S]</strong> per installarlo in automatico!).',
    },
    macos: {
      sub: 'Include nuova icona macOS (Apple Silicon & Intel), rimozione quarantena e avvio 1-clic.',
      badge: 'SagraPOS.app',
      steps:
        '<strong>Avvio rapido macOS:</strong> estrai lo ZIP, assicurati di avere <strong>Node.js LTS</strong> e fai doppio clic su <code>SagraPOS.app</code> (al primo avvio: tasto destro → Apri).',
    },
  };

  function setOS(os) {
    const cfg = osConfigs[os] || osConfigs.windows;
    if (btnWindows && btnMac) {
      const isWin = os === 'windows';
      btnWindows.classList.toggle('is-active', isWin);
      btnWindows.setAttribute('aria-selected', String(isWin));
      btnMac.classList.toggle('is-active', !isWin);
      btnMac.setAttribute('aria-selected', String(!isWin));
    }
    if (dlCardSub) dlCardSub.textContent = cfg.sub;
    if (dlLauncherBadge) dlLauncherBadge.textContent = cfg.badge;
    if (dlQuickSteps) dlQuickSteps.innerHTML = cfg.steps;
  }

  if (btnWindows) btnWindows.addEventListener('click', () => setOS('windows'));
  if (btnMac) btnMac.addEventListener('click', () => setOS('macos'));

  // Auto-detect visitor OS for a thoughtful first impression
  const ua = navigator.userAgent || '';
  if (/Macintosh|Mac OS X/i.test(ua)) {
    setOS('macos');
  } else {
    setOS('windows');
  }

  // --------------------------------------------------------------------------
  // 4. Copy git clone command button
  // --------------------------------------------------------------------------
  const copyBtn = document.getElementById('copyCloneBtn');
  const copyLabel = document.getElementById('copyCloneLabel');
  const cloneCmd =
    'git clone https://github.com/calliandrea30-cmd/CASSA-PER-FESTE-E-SAGRE_WEBPOS_OFFICIAL.git';

  if (copyBtn && copyLabel) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(cloneCmd);
        copyBtn.classList.add('is-copied');
        copyLabel.textContent = 'Copiato ✓';
        setTimeout(() => {
          copyBtn.classList.remove('is-copied');
          copyLabel.textContent = 'Copia git clone';
        }, 2000);
      } catch {
        // Fallback for non-HTTPS local preview
        const ta = document.createElement('textarea');
        ta.value = cloneCmd;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        copyBtn.classList.add('is-copied');
        copyLabel.textContent = 'Copiato ✓';
        setTimeout(() => {
          copyBtn.classList.remove('is-copied');
          copyLabel.textContent = 'Copia git clone';
        }, 2000);
      }
    });
  }

  // --------------------------------------------------------------------------
  // 5. Accessible FAQ Accordion
  // --------------------------------------------------------------------------
  const faqItems = Array.from(document.querySelectorAll('.faq-item'));

  faqItems.forEach((item) => {
    const trigger = item.querySelector('.faq-trigger');
    const panel = item.querySelector('.faq-panel');
    if (!trigger || !panel) return;

    trigger.addEventListener('click', () => {
      const isOpen = item.getAttribute('data-open') === 'true';

      // Close sibling items cleanly
      faqItems.forEach((other) => {
        if (other !== item && other.getAttribute('data-open') === 'true') {
          other.setAttribute('data-open', 'false');
          const otherBtn = other.querySelector('.faq-trigger');
          const otherPanel = other.querySelector('.faq-panel');
          if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
          if (otherPanel) otherPanel.style.maxHeight = '0px';
        }
      });

      const nextOpen = !isOpen;
      item.setAttribute('data-open', String(nextOpen));
      trigger.setAttribute('aria-expanded', String(nextOpen));
      panel.style.maxHeight = nextOpen ? `${panel.scrollHeight}px` : '0px';
    });
  });

  // --------------------------------------------------------------------------
  // 6. Crisp Scroll Reveal
  // --------------------------------------------------------------------------
  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if (revealEls.length > 0 && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.02, rootMargin: '0px 0px 40px 0px' }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }
})();
