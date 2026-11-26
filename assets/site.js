/* ==================================================================
   MindBloom — site behaviour
   One rAF loop drives smooth scroll, cursor, parallax, nav and progress.
   Everything respects Calm Mode and prefers-reduced-motion.
   ================================================================== */
(function () {
  'use strict';

  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const body = document.body;
  const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const isCalm = () => body.classList.contains('calm-mode');
  const motionOK = () => !reducedMQ.matches && !isCalm();
  const escapeHTML = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Calm mode must apply before anything animates */
  if (localStorage.getItem('mindbloom_calm_mode') === 'true') body.classList.add('calm-mode');

  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(Math.max(2025, new Date().getFullYear()));

  /* ----------------------------------------------------------------
     SMOOTH SCROLL (Lenis, optional — falls back to native)
  ---------------------------------------------------------------- */
  let lenis = null;
  function startLenis() {
    if (lenis || !window.Lenis || !motionOK()) return;
    lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 1 });
  }
  function stopLenis() { if (lenis) { lenis.destroy(); lenis = null; } }
  startLenis();

  function scrollToTarget(target) {
    const navH = $('#site-nav')?.offsetHeight || 70;
    if (lenis) lenis.scrollTo(target, { offset: target === 0 ? 0 : -navH + 4, duration: 1.4 });
    else if (target === 0) window.scrollTo({ top: 0, behavior: motionOK() ? 'smooth' : 'auto' });
    else target.scrollIntoView({ behavior: motionOK() ? 'smooth' : 'auto', block: 'start' });
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    scrollToTarget(id === '#about' ? 0 : target);
    history.replaceState(null, '', id);
    if (id === '#main') target.setAttribute('tabindex', '-1'), target.focus({ preventScroll: true });
  });

  /* ----------------------------------------------------------------
     MAIN LOOP — cursor, parallax, nav hide, progress
  ---------------------------------------------------------------- */
  const nav = $('#site-nav');
  const progress = $('#nav-progress');
  const parallaxEls = $$('[data-speed]');
  let lastY = window.scrollY;
  let menuOpen = false;

  // Parallax anchors are measured once (and on resize), never inside the frame loop
  let anchors = [];
  let docMax = 1;
  function measure() {
    const sy = window.scrollY;
    anchors = parallaxEls.map((el) => {
      const r = el.parentElement.getBoundingClientRect();
      return { el, speed: parseFloat(el.dataset.speed), mid: r.top + sy + r.height / 2, h: r.height };
    });
    docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    lastFrameY = -1; // force a redraw
  }
  let lastFrameY = -1;
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.body);
  measure();

  function frame(time) {
    if (lenis) lenis.raf(time);
    const y = window.scrollY;
    if (y !== lastFrameY) {
      const vh = window.innerHeight;
      if (progress) progress.style.transform = `scaleX(${Math.min(1, y / docMax)})`;

      // hide nav when scrolling down, reveal on the way up
      if (!menuOpen) {
        if (y > 160 && y > lastY + 3) nav.classList.add('nav-hidden');
        else if (y < lastY - 3 || y < 160) nav.classList.remove('nav-hidden');
      }
      lastY = y;

      // parallax — pure math from cached positions, writes only
      if (motionOK()) {
        const centre = y + vh / 2;
        for (const a of anchors) {
          if (Math.abs(a.mid - centre) > vh + a.h) continue;
          a.el.style.translate = `0 ${((a.mid - centre) * a.speed).toFixed(1)}px`;
        }
      }
      lastFrameY = y;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ----------------------------------------------------------------
     REVEALS — staggered, then classes are removed so hover states own
     the element again
  ---------------------------------------------------------------- */
  $$('[data-stagger]').forEach((group) => {
    $$(':scope > .reveal', group).forEach((el, i) => {
      if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', `${i * 90}ms`);
    });
  });

  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      revealIO.unobserve(el);
      el.classList.add('in');
      const delay = parseFloat(el.style.getPropertyValue('--d')) || 0;
      setTimeout(() => { el.classList.remove('reveal', 'in'); }, delay + 1250);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

  // hero reveals are triggered by the intro sequence instead
  $$('.reveal').forEach((el) => { if (!el.closest('.hero')) revealIO.observe(el); });

  /* stickers pop on when they enter */
  const stickIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('stuck'); stickIO.unobserve(e.target); } });
  }, { threshold: 0.3 });

  /* one-shot "in" for things that keep their state (ransom letters) */
  const onceIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); onceIO.unobserve(e.target); } });
  }, { threshold: 0.35 });
  $$('.ransom').forEach((el) => onceIO.observe(el));

  /* ----------------------------------------------------------------
     HERO INTRO
  ---------------------------------------------------------------- */
  const fontsReady = document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]) : Promise.resolve();
  fontsReady.then(() => {
    requestAnimationFrame(() => {
      body.classList.add('is-ready');
      $$('.hero .reveal').forEach((el) => revealIO.observe(el));
      $$('.sticker').forEach((el) => {
        if (el.closest('.hero')) setTimeout(() => el.classList.add('stuck'), 900);
        else stickIO.observe(el);
      });
      if ($('#hero-card') && motionOK() && !sessionStorage.getItem('mindbloom_bloomed')) {
        sessionStorage.setItem('mindbloom_bloomed', '1');
        setTimeout(petalBurst, 1300);
      }
    });
  });

  /* Petal burst — a light, physics-y bloom from the hero card */
  function petalBurst() {
    const card = $('#hero-card');
    const r = card ? card.getBoundingClientRect() : null;
    const ox = r && r.width ? r.left + r.width / 2 : innerWidth / 2;
    const oy = r && r.width ? r.top + r.height * 0.35 : innerHeight / 2;
    const glyphs = ['🌸', '✨', '🌼', '💖', '🌱', '🦋', '🌸', '✿'];
    const count = innerWidth < 700 ? 18 : 30;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'petal';
      p.textContent = glyphs[i % glyphs.length];
      p.setAttribute('aria-hidden', 'true');
      p.style.fontSize = `${14 + Math.random() * 22}px`;
      body.appendChild(p);
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const dist = 140 + Math.random() * Math.min(innerWidth, 900) * 0.45;
      const dx = Math.cos(ang) * dist;
      const dy = Math.sin(ang) * dist * 0.7 - 60;
      const spin = (Math.random() - 0.5) * 540;
      const anim = p.animate([
        { transform: `translate3d(${ox}px, ${oy}px, 0) scale(.2) rotate(0deg)`, opacity: 0 },
        { transform: `translate3d(${ox + dx * 0.55}px, ${oy + dy * 0.55}px, 0) scale(1) rotate(${spin * 0.4}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate3d(${ox + dx}px, ${oy + dy + 220}px, 0) scale(.75) rotate(${spin}deg)`, opacity: 0 }
      ], { duration: 2200 + Math.random() * 900, easing: 'cubic-bezier(.2,.75,.35,1)', delay: Math.random() * 120 });
      anim.onfinish = () => p.remove();
    }
  }

  /* ----------------------------------------------------------------
     MICRO-INTERACTIONS — magnetic buttons, 3D tilt
  ---------------------------------------------------------------- */
  if (finePointer) {
    $$('[data-magnetic]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        if (!motionOK()) return;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) / r.width;
        const dy = (e.clientY - r.top - r.height / 2) / r.height;
        el.style.translate = `${dx * 10}px ${dy * 8}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = ''; });
    });

    $$('[data-tilt]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        if (!motionOK()) return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateY(${px * 9}deg) rotateX(${-py * 7}deg) translateY(-4px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ----------------------------------------------------------------
     COUNT-UP + METER BARS
  ---------------------------------------------------------------- */
  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      countIO.unobserve(e.target);
      const el = e.target;
      const end = parseFloat(el.dataset.count);
      if (!motionOK()) { el.textContent = end; return; }
      const t0 = performance.now(), dur = 1600;
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        const eased = 1 - Math.pow(2, -10 * k);
        el.textContent = Math.round(end * (k === 1 ? 1 : eased));
        if (k < 1) requestAnimationFrame(tick);
      };
      el.textContent = '0';
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.6 });
  $$('[data-count]').forEach((el) => countIO.observe(el));

  const meterIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      meterIO.unobserve(e.target);
      $$('.mfill', e.target).forEach((f, i) => {
        setTimeout(() => {
          f.style.transform = `scaleX(${f.dataset.target / 100})`;
          f.setAttribute('aria-valuenow', f.dataset.target);
        }, 250 + i * 180);
      });
    });
  }, { threshold: 0.4 });
  const stressCard = $('#card-stress');
  if (stressCard) meterIO.observe(stressCard);

  /* ----------------------------------------------------------------
     ACTIVE NAV LINK
  ---------------------------------------------------------------- */
  const navLinks = $$('.nav-links a[href^="#"]');
  const sectionIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      navLinks.forEach((a) => {
        if (a.getAttribute('href') === `#${e.target.id}`) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['programs', 'stories', 'join'].forEach((id) => { const s = document.getElementById(id); if (s) sectionIO.observe(s); });

  /* ----------------------------------------------------------------
     MOBILE MENU
  ---------------------------------------------------------------- */
  (function () {
    const btn = $('#hamburger');
    const links = $('#nav-links');
    if (!btn || !links) return;
    const setOpen = (open) => {
      menuOpen = open;
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      btn.classList.toggle('open', open);
      links.classList.toggle('open', open);
      if (open) nav.classList.remove('nav-hidden');
    };
    btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
    links.querySelectorAll('a').forEach((el) => el.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) { setOpen(false); btn.focus(); } });
    window.addEventListener('resize', () => { if (window.innerWidth > 820 && menuOpen) setOpen(false); });
  })();

  /* ----------------------------------------------------------------
     HERO CARD — this month's theme
  ---------------------------------------------------------------- */
  (function () {
    const themes = [
      { title: 'MENTAL WELLNESS', statNum: '1 in 5', statDesc: "adults experience mental illness each year. Let's start the year with a focus on wellness." },
      { title: 'EATING DISORDER', statNum: '9%', statDesc: 'of the global population suffers from an eating disorder. Early intervention is key.' },
      { title: 'SELF-HARM', statNum: '17%', statDesc: 'of adolescents will self-harm at some point. Reach out and check on loved ones.' },
      { title: 'STRESS', statNum: '33%', statDesc: "of people report feeling extreme stress. Let's manage it together." },
      { title: 'MENTAL HEALTH', statNum: '1 in 5', statDesc: 'adults in America experience a mental illness.' },
      { title: 'PTSD', statNum: '70%', statDesc: 'of adults in the U.S. have experienced some type of traumatic event.' },
      { title: 'MINORITY', statNum: '1 in 7', statDesc: 'teens globally lives with a mental disorder. Most go unaddressed.' },
      { title: 'GRIEF RECOVERY', statNum: '2.5M', statDesc: 'people die annually in the US, leaving millions grieving. Support is vital.' },
      { title: 'SUICIDE PREVENTION', statNum: '700k', statDesc: 'people die by suicide each year. Every life is precious.' },
      { title: 'DEPRESSION', statNum: '280M', statDesc: "people globally have depression. It's okay to not be okay." },
      { title: "MEN'S HEALTH", statNum: '1 in 8', statDesc: 'men will experience depression. Break the stigma.' },
      { title: 'SEASONAL AFFECTIVE', statNum: '5%', statDesc: 'of adults in the US experience Seasonal Affective Disorder.' }
    ];
    const months = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
    const m = new Date().getMonth();
    const theme = themes[m];
    const titleEl = $('#hero-month-title');
    const statEl = $('#hero-month-stat');
    const tilesEl = $('#hero-month-tiles');
    const nameEl = $('#hero-month-name');
    const ACRONYMS = /^(PTSD|ADHD|OCD)$/;
    const titleCase = (s) => s.split(' ').map((w) => (ACRONYMS.test(w) ? w
      : w.toLowerCase().replace(/(^|-)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()))).join(' ');
    if (nameEl) nameEl.textContent = titleCase(months[m]);
    if (titleEl) titleEl.textContent = titleCase(theme.title);
    if (statEl) {
      statEl.innerHTML = '<span class="num"></span><p></p>';
      statEl.querySelector('.num').textContent = theme.statNum;
      statEl.querySelector('p').textContent = theme.statDesc;
    }
    if (tilesEl) {
      tilesEl.setAttribute('aria-label', months[m]);
      tilesEl.innerHTML = [...months[m]].map((c, i) => `<span class="tile" style="--i:${i}" aria-hidden="true">${c}</span>`).join('');
    }
  })();

  /* ----------------------------------------------------------------
     AWARENESS CALENDAR — current month + next 4
  ---------------------------------------------------------------- */
  (function () {
    const M_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const UN_DAYS = {
      1: [[4, 'World Braille Day'], [24, 'International Day of Education'], [26, 'International Day of Clean Energy'], [27, 'International Day of Commemoration in Memory of the Victims of the Holocaust'], [28, 'International Day of Peaceful Coexistence']],
      2: [[1, 'World Interfaith Harmony Week, 1-7 February'], [2, 'World Wetlands Day'], [4, 'International Day of Human Fraternity'], [6, 'International Day of Zero Tolerance to Female Genital Mutilation'], [10, 'World Pulses Day'], [10, 'International Day of the Arabian Leopard'], [11, 'International Day of Women and Girls in Science'], [12, 'International Day for the Prevention of Violent Extremism as and when Conducive to Terrorism'], [13, 'World Radio Day'], [17, 'Global Tourism Resilience Day'], [20, 'World Day of Social Justice'], [21, 'International Mother Language Day']],
      3: [[1, 'Zero Discrimination Day'], [1, 'World Seagrass Day'], [3, 'World Wildlife Day'], [5, 'International Day for Disarmament and Non-Proliferation Awareness'], [8, "International Women's Day"], [10, 'International Day of Women Judges'], [15, 'International Day to Combat Islamophobia'], [20, 'International Day of Happiness'], [20, 'French Language Day'], [21, 'World Day for Glaciers'], [21, 'International Day of Forests'], [21, 'Week of Solidarity with the Peoples Struggling against Racism and Racial Discrimination, 21-27 March'], [21, 'International Day for the Elimination of Racial Discrimination'], [21, 'World Poetry Day'], [21, 'International Day of Nowruz'], [21, 'World Down Syndrome Day'], [22, 'World Water Day'], [23, 'World Meteorological Day'], [24, 'World Tuberculosis Day'], [24, 'International Day for the Right to the Truth concerning Gross Human Rights Violations and for the Dignity of Victims'], [25, 'International Day of Remembrance of the Victims of Slavery and the Transatlantic Slave Trade'], [25, 'International Day of Solidarity with Detained and Missing Staff Members'], [30, 'International Day of Zero Waste']],
      4: [[2, 'World Autism Awareness Day'], [4, 'International Day for Mine Awareness and Assistance in Mine Action'], [5, 'International Day of Conscience'], [6, 'International Day of Sport for Development and Peace'], [7, 'International Day of Reflection on the 1994 Genocide against the Tutsi in Rwanda'], [7, 'World Health Day'], [12, 'International Day of Human Space Flight'], [14, 'World Chagas Disease Day'], [15, 'International Wellness Day'], [20, 'Chinese Language Day'], [21, 'World Creativity and Innovation Day'], [22, 'International Mother Earth Day'], [23, 'International Girls in ICT Day'], [23, 'World Book and Copyright Day'], [23, 'English Language Day'], [23, 'Spanish Language Day'], [24, 'World Immunization Week, 24-30 April'], [24, 'International Day of Multilateralism and Diplomacy for Peace'], [25, 'World Malaria Day'], [25, 'International Delegate’s Day'], [26, 'International Chernobyl Disaster Remembrance Day'], [26, 'World Intellectual Property Day'], [28, 'World Day for Safety and Health at Work'], [29, 'International Day in Memory of the Victims of Earthquakes'], [30, 'International Jazz Day']],
      5: [[1, 'Vesak, the Day of the Full Moon'], [2, 'World Tuna Day'], [3, 'World Press Freedom Day'], [5, 'World Portuguese Language Day'], [8, 'Time of Remembrance and Reconciliation for Those Who Lost Their Lives During the Second World War'], [9, 'World Migratory Bird Day'], [10, 'International Day of Argania'], [12, 'International Day of Plant Health'], [15, 'International Day of Families'], [16, 'International Day of Living Together in Peace'], [16, 'International Day of Light'], [17, 'World Telecommunication and Information Society Day'], [19, 'World Fair Play Day'], [20, 'World Bee Day'], [21, 'International Tea Day'], [21, 'World Day for Cultural Diversity for Dialogue and Development'], [22, 'International Day for Biological Diversity'], [23, 'International Day to End Obstetric Fistula'], [24, 'International Day of the Markhor'], [25, 'World Football Day'], [25, 'Week of Solidarity with the Peoples of Non-Self-Governing Territories, 25-31 May'], [29, 'International Day of UN Peacekeepers'], [30, 'International Day of Potato'], [31, 'World No-Tobacco Day']],
      6: [[1, 'Global Day of Parents'], [3, 'World Bicycle Day'], [4, 'International Day of Innocent Children Victims of Aggression'], [5, 'World Environment Day'], [5, 'International Day for the Fight against Illegal, Unreported and Unregulated Fishing'], [6, 'Russian Language Day'], [7, 'World Food Safety Day'], [8, 'World Oceans Day'], [10, 'International Day for Dialogue among Civilizations'], [11, 'International Day of Play'], [12, 'World Day Against Child Labour'], [13, 'International Albinism Awareness Day'], [14, 'World Blood Donor Day'], [15, 'World Elder Abuse Awareness Day'], [16, 'International Day of Family Remittances'], [17, 'World Day to Combat Desertification and Drought'], [18, 'Sustainable Gastronomy Day'], [18, 'International Day for Countering Hate Speech'], [19, 'International Day for the Elimination of Sexual Violence in Conflict'], [20, 'World Refugee Day'], [21, 'International Day of Yoga'], [21, 'International Day of the Celebration of the Solstice'], [23, 'United Nations Public Service Day'], [23, "International Widows' Day"], [24, 'International Day of Women in Diplomacy'], [25, 'Day of the Seafarer'], [26, 'International Day against Drug Abuse and Illicit Trafficking'], [26, 'United Nations International Day in Support of Victims of Torture'], [27, 'International Day of Deafblindness'], [27, 'Micro-, Small and Medium-sized Enterprises Day'], [29, 'International Day of the Tropics'], [30, 'International Asteroid Day'], [30, 'International Day of Parliamentarism']],
      7: [[5, 'International Day of Cooperatives'], [6, 'World Rural Development Day'], [7, 'World Kiswahili Language Day'], [11, 'International Day of Reflection and Commemoration of the 1995 Genocide in Srebrenica'], [11, 'World Population Day'], [11, 'World Horse Day'], [12, 'International Day of Combating Sand and Dust Storms'], [12, 'International Day of Hope'], [15, 'World Youth Skills Day'], [18, 'Nelson Mandela International Day'], [20, 'World Chess Day'], [20, 'International Moon Day'], [25, 'International Day of Women and Girls of African Descent'], [25, 'World Drowning Prevention Day'], [25, 'International Day for Judicial Well-being'], [28, 'World Hepatitis Day'], [30, 'International Day of Friendship'], [30, 'World Day against Trafficking in Persons']],
      8: [[1, 'World Breastfeeding Week, 1-7 August'], [6, 'International Day of Awareness of the Special Development Needs and Challenges of Landlocked Developing Countries'], [9, "International Day of the World's Indigenous Peoples"], [11, 'World Steelpan Day'], [12, 'International Youth Day'], [19, 'World Humanitarian Day'], [21, 'International Day of Remembrance and Tribute to the Victims of Terrorism'], [22, 'International Day Commemorating the Victims of Acts of Violence Based on Religion or Belief'], [23, 'International Day for the Remembrance of the Slave Trade and Its Abolition'], [27, 'World Lake Day'], [29, 'International Day against Nuclear Tests'], [30, 'International Day of the Victims of Enforced Disappearances'], [31, 'International Day for People of African Descent']],
      9: [[5, 'International Day of Charity'], [5, 'International Day of the World’s Indigenous Women and Girls'], [7, 'International Day of Clean Air for Blue Skies'], [7, 'International Day of Police Cooperation'], [7, 'World Duchenne Awareness Day'], [8, 'International Literacy Day'], [9, 'International Day to Protect Education from Attack'], [10, 'World Suicide Prevention Day'], [12, 'United Nations Day for South-South Cooperation'], [15, 'International Day of Democracy'], [16, 'International Day of Science, Technology and Innovation for the South'], [16, 'International Day for Interventional Cardiology'], [16, 'International Day for the Preservation of the Ozone Layer'], [17, 'World Patient Safety Day'], [18, 'International Equal Pay Day'], [20, 'World Cleanup Day'], [21, 'International Day of Peace'], [23, 'International Day of Sign Languages'], [24, 'World Maritime Day'], [26, 'International Day for the Total Elimination of Nuclear Weapons'], [27, 'World Tourism Day'], [28, 'International Day for Universal Access to Information'], [29, 'International Day of Awareness of Food Loss and Waste'], [30, 'International Translation Day']],
      10: [[1, 'International Coffee Day'], [1, 'International Day of Older Persons'], [2, 'International Day of Non-Violence'], [4, 'World Space Week, 4-10 October'], [5, 'World Teachers’ Day'], [6, 'World Habitat Day'], [7, 'World Cotton Day'], [9, 'World Post Day'], [10, 'World Mental Health Day'], [11, 'International Day of the Girl Child'], [13, 'International Day for Disaster Risk Reduction'], [15, 'International Day of Rural Women'], [16, 'World Food Day'], [17, 'International Day for the Eradication of Poverty'], [23, 'International Day of the Snow Leopard'], [24, 'Disarmament Week, 24-30 October'], [24, 'United Nations Day'], [24, 'World Development Information Day'], [24, 'Global Media and Information Literacy Week, 24-31 October'], [27, 'World Day for Audiovisual Heritage'], [29, 'International Day of Care and Support'], [31, 'World Cities Day']],
      11: [[2, 'International Day to End Impunity for Crimes against Journalists'], [5, 'World Tsunami Awareness Day'], [6, 'International Day for Preventing the Exploitation of the Environment in War and Armed Conflict'], [9, 'International Week of Science and Peace, 9-15 November'], [10, 'World Science Day for Peace and Development'], [14, 'World Diabetes Day'], [15, 'International Day for the Prevention of and Fight against All Forms of Transnational Organized Crime'], [16, 'International Day of the Mediterranean Diet'], [16, 'International Day for Tolerance'], [17, 'World Day of Remembrance for Road Traffic Victims'], [18, 'World Antimicrobial Resistance Awareness Week, 18-24 November'], [18, 'World Day for the Prevention of and Healing from Child Sexual Exploitation, Abuse and Violence'], [19, 'World Toilet Day'], [19, "International Men's Day"], [20, 'Africa Industrialization Day'], [20, "World Children's Day"], [21, 'World Philosophy Day'], [21, 'World Television Day'], [24, 'World Conjoined Twins Day'], [25, 'International Day for the Elimination of Violence against Women'], [26, 'World Sustainable Transport Day'], [29, 'International Day of Solidarity with the Palestinian People'], [30, 'Day of Remembrance for all Victims of Chemical Warfare']],
      12: [[1, 'World AIDS Day'], [2, 'International Day for the Abolition of Slavery'], [3, 'International Day of Persons with Disabilities'], [4, 'International Day of Banks'], [4, 'International Day Against Unilateral Coercive Measures'], [5, 'International Volunteer Day for Economic and Social Development'], [5, 'World Soil Day'], [7, 'International Civil Aviation Day'], [9, 'International Day of Commemoration and Dignity of the Victims of the Crime of Genocide and of the Prevention of this Crime'], [9, 'International Anti-Corruption Day'], [10, 'Human Rights Day'], [11, 'International Mountain Day'], [12, 'International Day of Neutrality'], [12, 'International Universal Health Coverage Day'], [14, 'International Day against Colonialism in All its Forms and Manifestations'], [15, 'World Turkic Language Family Day'], [18, 'International Migrants Day'], [18, 'Arabic Language Day'], [20, 'International Human Solidarity Day'], [21, 'World Meditation Day'], [21, 'World Basketball Day'], [24, 'International Anti-Cybercrime Day'], [27, 'International Day of Epidemic Preparedness']]
    };
    const PER_PAGE = 5;
    const container = $('#calendar-detail-container');
    const list = $('.month-list');
    if (!container || !list) return;

    const now = new Date();
    const cm = now.getMonth();
    let tabs = '', panels = '';

    for (let i = 0; i < 5; i++) {
      const mi = (cm + i) % 12;
      const key = M_NAMES[mi].toLowerCase();
      const evs = UN_DAYS[mi + 1] || [];
      tabs += `<li class="month-item${i === 0 ? ' active' : ''}" role="tab" id="tab-${key}" aria-controls="detail-${key}" aria-selected="${i === 0}" data-month="${key}" tabindex="${i === 0 ? 0 : -1}"><span class="month-dot"></span>${M_NAMES[mi]}${i === 0 ? '<span class="now">now</span>' : ''}</li>`;

      let body = '';
      if (!evs.length) {
        body = '<p class="ev-empty">No major UN awareness days this month.</p>';
      } else {
        const pages = Math.ceil(evs.length / PER_PAGE);
        for (let p = 0; p < pages; p++) {
          body += `<div class="cal-page" data-page="${p}"${p ? ' hidden' : ''}>`;
          evs.slice(p * PER_PAGE, (p + 1) * PER_PAGE).forEach(([d, t], k) => {
            const today = i === 0 && d === now.getDate();
            body += `<div class="cal-event${today ? ' today' : ''}" style="--i:${k}"><span class="ev-dot"></span><div><p class="ev-date">${today ? 'Today' : `${M_NAMES[mi].slice(0, 3)} ${d}`}</p><p class="ev-name">${escapeHTML(t)}</p></div></div>`;
          });
          body += '</div>';
        }
        if (pages > 1) {
          body += `<div class="cal-pagination"><button type="button" class="cal-btn prev" disabled>← Prev</button><span class="cal-page-ind">1 / ${pages}</span><button type="button" class="cal-btn next">Next →</button></div>`;
        }
      }
      panels += `<div id="detail-${key}" class="cal-panel${i === 0 ? '' : ' detail-hidden'}" role="tabpanel" aria-labelledby="tab-${key}"><div class="cal-month-name">${M_NAMES[mi]}<small>${evs.length} days to mark</small></div><div class="cal-events">${body}</div></div>`;
    }
    list.innerHTML = tabs;
    container.innerHTML = panels;

    const items = $$('.month-item', list);
    const panelEls = $$('[role="tabpanel"]', container);
    function show(key, focus) {
      panelEls.forEach((p) => {
        const on = p.id === `detail-${key}`;
        p.classList.toggle('detail-hidden', !on);
        if (on) { p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; }
      });
      items.forEach((it) => {
        const on = it.dataset.month === key;
        it.classList.toggle('active', on);
        it.setAttribute('aria-selected', String(on));
        it.tabIndex = on ? 0 : -1;
        if (on && focus) it.focus();
      });
    }
    items.forEach((it, idx) => {
      it.addEventListener('click', () => show(it.dataset.month));
      it.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(it.dataset.month); }
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); show(items[(idx + 1) % items.length].dataset.month, true); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); show(items[(idx - 1 + items.length) % items.length].dataset.month, true); }
      });
    });

    $$('.cal-pagination', container).forEach((pag) => {
      const pages = $$('.cal-page', pag.parentElement);
      const prev = $('.prev', pag), next = $('.next', pag), ind = $('.cal-page-ind', pag);
      let cur = 0;
      const update = () => {
        pages.forEach((p, i) => { p.hidden = i !== cur; });
        $$('.cal-event', pages[cur]).forEach((ev) => { ev.style.animation = 'none'; void ev.offsetWidth; ev.style.animation = ''; });
        ind.textContent = `${cur + 1} / ${pages.length}`;
        prev.disabled = cur === 0;
        next.disabled = cur === pages.length - 1;
      };
      prev.addEventListener('click', () => { if (cur > 0) { cur--; update(); } });
      next.addEventListener('click', () => { if (cur < pages.length - 1) { cur++; update(); } });
    });
  })();

  /* ----------------------------------------------------------------
     STORY WALL — API-connected
  ---------------------------------------------------------------- */
  (function () {
    const API = '/api';
    const form = $('#story-form');
    const ta = $('#story-text');
    const cc = $('#char-count');
    const wall = $('#sticker-wall');
    const loading = $('#wall-loading');
    const offline = $('#wall-offline');
    const banner = $('#form-banner');
    const submitBtn = $('#submit-story');
    const countBadge = $('#story-count-badge');
    if (!form || !wall) return;

    const ROTS = ['-2.5deg', '1.5deg', '-1deg', '2.2deg', '-1.8deg', '1deg', '0.6deg', '-0.5deg'];
    const COLORS = ['sn-y', 'sn-m', 'sn-l', 'sn-p', 'sn-b', 'sn-k'];
    let count = 0;

    function setCount(n) {
      count = n;
      if (n > 0) {
        countBadge.textContent = `${n} voice${n !== 1 ? 's' : ''}`;
        countBadge.classList.remove('show'); void countBadge.offsetWidth; countBadge.classList.add('show');
      }
    }

    function showBanner(msg, type) {
      banner.textContent = msg;
      banner.className = `form-banner ${type}`;
      clearTimeout(banner._t);
      if (type !== 'error') banner._t = setTimeout(() => { banner.className = 'form-banner'; }, 5000);
    }

    function buildSticker(story, i) {
      const note = document.createElement('div');
      const cls = COLORS.includes(story.sticker_color) ? story.sticker_color : COLORS[Math.floor(Math.random() * COLORS.length)];
      note.className = `sticker-note ${cls}`;
      note.style.setProperty('--r', ROTS[Math.floor(Math.random() * ROTS.length)]);
      if (i != null) note.style.setProperty('--i', i);
      if (story.id != null) note.dataset.id = story.id;
      const time = story.created_at ? new Date(story.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
      let r = { heart: 0, hug: 0, bloom: 0 };
      try { if (story.reactions) r = typeof story.reactions === 'string' ? JSON.parse(story.reactions) : story.reactions; } catch (_) {}
      const reacted = (t) => (story.id != null && localStorage.getItem(`mindbloom_reacted_${story.id}_${t}`) ? ' reacted' : '');

      note.innerHTML =
        '<span class="pin" aria-hidden="true"></span>' +
        `<span class="s-emoji" aria-hidden="true">${escapeHTML(story.emoji || '🌸')}</span>` +
        `<p>“${escapeHTML(story.text)}”</p>` +
        (time ? `<span class="s-time">${escapeHTML(time)}</span>` : '') +
        (story.id != null ? `<div class="reactions-bar">
          <button type="button" class="react-btn${reacted('heart')}" data-type="heart" aria-label="Send love">❤️ <span>${+r.heart || 0}</span></button>
          <button type="button" class="react-btn${reacted('hug')}" data-type="hug" aria-label="Send a hug">🫂 <span>${+r.hug || 0}</span></button>
          <button type="button" class="react-btn${reacted('bloom')}" data-type="bloom" aria-label="Send a bloom">🌸 <span>${+r.bloom || 0}</span></button>
        </div>` : '');

      $$('.react-btn', note).forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.preventDefault();
          const type = btn.dataset.type;
          const key = `mindbloom_reacted_${story.id}_${type}`;
          if (localStorage.getItem(key)) return;
          const span = $('span', btn);
          span.textContent = (parseInt(span.textContent, 10) || 0) + 1;
          btn.classList.add('reacted', 'bump');
          setTimeout(() => btn.classList.remove('bump'), 500);
          localStorage.setItem(key, '1');
          try {
            await fetch(`${API}/stories/${story.id}/react`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type }) });
          } catch (err) { console.error('React failed', err); }
        });
      });
      return note;
    }

    function addNew(story) {
      const note = buildSticker(story);
      note.classList.add('is-new');
      wall.prepend(note);
      $('.wall-empty', wall)?.remove();
    }

    async function loadStories() {
      try {
        const res = await fetch(`${API}/stories`);
        if (!res.ok) throw new Error('bad response');
        const stories = await res.json();
        loading.remove();
        wall.hidden = false;
        wall.innerHTML = '';
        if (!stories.length) {
          wall.innerHTML = '<p class="wall-empty">No stories yet — be the first to share yours 🌸</p>';
        } else {
          stories.forEach((s, i) => { const n = buildSticker(s, Math.min(i, 8)); n.classList.add('is-new'); wall.appendChild(n); });
          setCount(stories.length);
        }
        startPolling();
      } catch (_) {
        loading.remove();
        offline.style.display = 'block';
        const samples = [
          { emoji: '😰', text: 'I cried in the school bathroom and went back to class like nothing happened.', sticker_color: 'sn-y' },
          { emoji: '🏃', text: 'Football practice is literally the only 2 hours I stop thinking about exams.', sticker_color: 'sn-m' },
          { emoji: '😔', text: 'I have 400 followers and still feel completely alone at lunch.', sticker_color: 'sn-l' },
          { emoji: '🌱', text: "My coach said 'I believe in you' and that was the first time I believed in myself.", sticker_color: 'sn-p' },
          { emoji: '🥱', text: "I'm not lazy. I'm exhausted from pretending everything is fine.", sticker_color: 'sn-b' },
          { emoji: '💬', text: "Finally somewhere I don't have to explain why I'm sad.", sticker_color: 'sn-k' }
        ];
        wall.hidden = false;
        samples.forEach((s, i) => { const n = buildSticker(s, i); n.classList.add('is-new'); wall.appendChild(n); });
      }
    }

    let pollTimer = null;
    function startPolling() {
      if (pollTimer) return;
      pollTimer = setInterval(async () => {
        if (document.hidden) return;
        try {
          const res = await fetch(`${API}/stories`);
          if (!res.ok) return;
          const stories = await res.json();
          let added = false;
          for (const story of stories.slice().reverse()) {
            if (!wall.querySelector(`.sticker-note[data-id="${CSS.escape(String(story.id))}"]`)) { addNew(story); added = true; }
          }
          if (added) setCount(stories.length);
        } catch (_) { /* silent */ }
      }, 5000);
    }

    loadStories();

    ta.addEventListener('input', () => {
      cc.textContent = `${ta.value.length} / 280`;
      cc.classList.toggle('warn', ta.value.length > 250);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      banner.className = 'form-banner';
      const feeling = $('#story-feeling').value;
      const text = ta.value.trim();
      if (!feeling) { showBanner('Please select how you are feeling 🌸', 'error'); $('#story-feeling').focus(); return; }
      if (!text || text.length < 8) { showBanner('Write a little more — at least 8 characters 🌱', 'error'); ta.focus(); return; }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Posting…';
      try {
        const res = await fetch(`${API}/stories`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ feeling, text }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { showBanner(data.error || 'We couldn’t post that just now. Please try again.', 'error'); return; }
        addNew(data.story);
        setCount(count + 1);
        showBanner('🌸 Your story has been added to the wall. You are not alone.', 'success');
        form.reset();
        cc.textContent = '0 / 280';
        cc.classList.remove('warn');
      } catch (_) {
        showBanner('We couldn’t reach the server. Check your connection and try again.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Add to the Community Wall';
      }
    });
  })();

  /* ----------------------------------------------------------------
     CRISIS BANNER — geo-targeted hotline
  ---------------------------------------------------------------- */
  (function () {
    const banner = $('#crisis-banner');
    const closeBtn = $('#close-crisis');
    const content = $('#crisis-banner-content');
    if (!banner || !closeBtn || !content) return;
    const syncHeight = () => document.documentElement.style.setProperty('--crisis-h', banner.classList.contains('show') ? `${banner.offsetHeight}px` : '0px');

    if (!localStorage.getItem('mindbloom_crisis_closed')) {
      banner.hidden = false;
      setTimeout(() => { banner.classList.add('show'); syncHeight(); }, 1600);
      window.addEventListener('resize', syncHeight);
      const hotlines = {
        IN: { name: 'AASRA', phone: '+919820466726', label: '98204 66726' },
        US: { name: 'Suicide & Crisis Lifeline', phone: '988', label: '988' },
        GB: { name: 'Samaritans', phone: '116123', label: '116 123' },
        AU: { name: 'Lifeline', phone: '131114', label: '13 11 14' },
        CA: { name: 'Talk Suicide Canada', phone: '18334564566', label: '1-833-456-4566' },
        NZ: { name: 'Lifeline Aotearoa', phone: '0800543354', label: '0800 543 354' }
      };
      fetch('https://get.geojs.io/v1/ip/country.json')
        .then((r) => r.json())
        .then((d) => {
          const h = hotlines[d.country];
          if (!h) return;
          content.innerHTML = `You are not alone. Call ${escapeHTML(h.name)} in your country at: <a href="tel:${h.phone}">${h.label}</a>`;
          syncHeight();
        })
        .catch(() => {});
    }
    closeBtn.addEventListener('click', () => {
      banner.classList.remove('show');
      syncHeight();
      localStorage.setItem('mindbloom_crisis_closed', '1');
      setTimeout(() => { banner.hidden = true; }, 800);
    });
  })();

  /* ----------------------------------------------------------------
     CALM MODE
  ---------------------------------------------------------------- */
  (function () {
    const btns = $$('[data-calm-toggle]');
    if (!btns.length) return;
    const sync = () => btns.forEach((b) => b.setAttribute('aria-pressed', String(isCalm())));
    sync();
    btns.forEach((btn) => btn.addEventListener('click', () => {
      const calm = !isCalm();
      body.classList.toggle('calm-mode', calm);
      localStorage.setItem('mindbloom_calm_mode', String(calm));
      if (calm) {
        stopLenis();
        parallaxEls.forEach((el) => { el.style.translate = ''; });
      } else startLenis();
      sync();
    }));
    reducedMQ.addEventListener?.('change', () => (motionOK() ? startLenis() : stopLenis()));
  })();

  /* ----------------------------------------------------------------
     HELPLINE MODAL — animated open/close
  ---------------------------------------------------------------- */
  (function () {
    const btn = $('#helpline-btn');
    const modal = $('#helpline-modal');
    const closeBtn = $('#close-helpline');
    if (!btn || !modal || !closeBtn) return;
    const close = () => {
      if (!modal.open) return;
      if (!motionOK()) { modal.close(); return; }
      modal.classList.add('closing');
      setTimeout(() => { modal.classList.remove('closing'); modal.close(); }, 280);
    };
    const open = (e) => { if (e) e.preventDefault(); if (!modal.open) { modal.showModal(); lenis?.stop(); } };
    btn.addEventListener('click', open);
    $$('[data-open-help]').forEach((el) => el.addEventListener('click', open));
    modal.addEventListener('close', () => lenis?.start());
    closeBtn.addEventListener('click', close);
    modal.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    modal.addEventListener('click', (e) => {
      const r = $('.help-modal-inner', modal).getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    });
  })();
})();
