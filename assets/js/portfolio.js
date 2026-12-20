/**
* The Workstation — redesign behaviour
* Additive; assets/js/main.js is left untouched.
*/
(function () {
  "use strict";

  /**
   * Scroll progress bar
   */
  const progress = document.querySelector('.scroll-progress span');
  if (progress) {
    const updateProgress = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      progress.style.width = (max > 0 ? (doc.scrollTop / max) * 100 : 0) + '%';
    };
    document.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();
  }

  /**
   * Sliding rail that follows the nav item main.js marks active
   */
  const navList = document.querySelector('#navmenu ul');
  if (navList) {
    const rail = document.createElement('span');
    rail.className = 'nav-rail';
    navList.appendChild(rail);

    // The rail lives inside the observed subtree, and classList.add() queues a
    // mutation record even when the class is already set — so toggle only on
    // an actual change, or the observer re-triggers itself forever.
    const setReady = (on) => {
      if (rail.classList.contains('is-ready') !== on) {
        rail.classList.toggle('is-ready', on);
      }
    };

    const moveRail = () => {
      const active = navList.querySelector('a.active');
      if (!active || !active.parentElement) {
        setReady(false);
        return;
      }
      const item = active.parentElement;
      rail.style.height = item.offsetHeight + 'px';
      rail.style.transform = 'translateY(' + item.offsetTop + 'px)';
      setReady(true);
    };

    new MutationObserver(moveRail).observe(navList, {
      subtree: true,
      attributes: true,
      attributeFilter: ['class']
    });
    window.addEventListener('resize', moveRail);
    window.addEventListener('load', moveRail);
    moveRail();
  }

  /**
   * Scrollspy replacement.
   *
   * main.js activates a section only once its top passes 200px below the
   * viewport top. The last section is short, so the page runs out of scroll
   * before Contact ever qualifies. This runs after main.js's handler (this
   * file loads later, so its listeners fire later) and wins.
   */
  const spyLinks = Array.from(document.querySelectorAll('.navmenu a[href^="#"]'))
    .filter(a => document.querySelector(a.hash));

  if (spyLinks.length) {
    const spySections = spyLinks.map(a => document.querySelector(a.hash));

    const spy = () => {
      const doc = document.documentElement;
      const atBottom = window.scrollY + window.innerHeight >= doc.scrollHeight - 2;

      let index = 0;
      if (atBottom) {
        index = spySections.length - 1;
      } else {
        const line = window.scrollY + window.innerHeight * 0.35;
        spySections.forEach((section, i) => {
          if (section.getBoundingClientRect().top + window.scrollY <= line) index = i;
        });
      }

      spyLinks.forEach((link, i) => {
        const on = i === index;
        if (link.classList.contains('active') !== on) link.classList.toggle('active', on);
      });
    };

    document.addEventListener('scroll', spy, { passive: true });
    window.addEventListener('resize', spy);
    window.addEventListener('load', spy);
    spy();
  }

  /**
   * Backdrop for the slide-over sidebar below 1200px, where the panel sits on
   * top of the page content instead of beside it. The page stays scrollable
   * while it is open.
   */
  const header = document.querySelector('#header');
  if (header) {
    const backdrop = document.createElement('div');
    backdrop.className = 'nav-backdrop';
    document.body.appendChild(backdrop);

    backdrop.addEventListener('click', () => {
      document.querySelector('.header-toggle')?.click();
    });

    new MutationObserver(() => {
      document.body.classList.toggle('nav-open', header.classList.contains('header-show'));
    }).observe(header, { attributes: true, attributeFilter: ['class'] });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && header.classList.contains('header-show')) {
        document.querySelector('.header-toggle')?.click();
      }
    });
  }

  /**
   * Skills category filter
   */
  const filterBar = document.querySelector('.stack-filters');
  const stackCards = document.querySelectorAll('.stack-card');
  if (filterBar && stackCards.length) {
    filterBar.addEventListener('click', (e) => {
      const button = e.target.closest('button[data-filter]');
      if (!button) return;

      filterBar.querySelectorAll('button').forEach(b => b.classList.remove('filter-active'));
      button.classList.add('filter-active');

      const filter = button.dataset.filter;
      stackCards.forEach(card => {
        card.classList.toggle('is-hidden', filter !== '*' && !card.classList.contains(filter));
      });
    });
  }

  /**
   * Turn the obfuscated contact cards into real links. The address and number
   * are assembled here so they are not plain text in the served markup.
   */
  document.querySelectorAll('.contact-card[data-contact]').forEach(card => {
    const value = card.querySelector('.contact-value');
    if (!value) return;

    if (card.dataset.contact === 'email') {
      const address = card.dataset.user + '@' + card.dataset.domain;
      value.innerHTML = '<a href="mailto:' + address + '">' + address + '</a>';
    } else if (card.dataset.contact === 'tel') {
      const digits = card.dataset.a + card.dataset.b + card.dataset.c;
      const pretty = card.dataset.a + '-' + card.dataset.b + '-' + card.dataset.c;
      value.innerHTML = '<a href="tel:+1' + digits + '">' + pretty + '</a>';
    }
  });

  /**
   * Drifting recommendations.
   *
   * Bubbles rise from the bottom of the viewport to the top, alternating right
   * and left, cycling through every quote without pausing. The layer is
   * position:fixed and each bubble is driven by a CSS animation, so scrolling
   * never alters one in flight.
   *
   * The rise runs in every motion mode; reduced motion only drops the
   * decorative sideways sway (see the matching CSS).
   */
  const revSky = document.querySelector('.rev-sky');
  const revSource = document.querySelectorAll('.rev-source .rev-card');

  if (revSky && revSource.length) {
    const canFloat = window.matchMedia('(min-width: 768px)');

    const LIFE = 26000;      // time for one bubble to cross the screen
    const INTERVAL = 9000;   // gap between launches

    let next = 0;
    let onRight = true;
    let ticker = null;

    const launch = () => {
      const life = LIFE;
      const bubble = document.createElement('div');
      bubble.className = 'rev-bubble ' + (onRight ? 'is-right' : 'is-left');
      bubble.style.setProperty('--rise', life + 'ms');
      bubble.style.setProperty('--sway', (8 + Math.random() * 4).toFixed(1) + 's');
      const card = revSource[next].cloneNode(true);

      // Cloud silhouette layer, behind the text (see .rev-cloud in the CSS)
      const cloud = document.createElement('span');
      cloud.className = 'rev-cloud';
      cloud.setAttribute('aria-hidden', 'true');
      card.insertBefore(cloud, card.firstChild);

      bubble.appendChild(card);

      revSky.appendChild(bubble);

      // Clear it up whichever variant ran, and don't rely on the event alone.
      const sweep = setTimeout(() => bubble.remove(), life + 1200);
      bubble.addEventListener('animationend', (e) => {
        if (e.animationName === 'revRise') {
          clearTimeout(sweep);
          bubble.remove();
        }
      });

      next = (next + 1) % revSource.length;
      onRight = !onRight;
    };

    const stop = () => {
      clearInterval(ticker);
      ticker = null;
      revSky.replaceChildren();
    };

    const start = () => {
      if (ticker || !canFloat.matches) return;
      launch();
      ticker = setInterval(launch, INTERVAL);
    };

    canFloat.addEventListener('change', () => {
      if (canFloat.matches) {
        stop();
        start();
      } else {
        stop();
      }
    });

    start();
  }

  /**
   * Reach out panel.
   *
   * NOT CONNECTED YET. Set FORM_ENDPOINT to a form service URL (Formspree,
   * Web3Forms or similar) and submissions will be posted there. While it is
   * empty the forms validate and run the full flow but send nothing, and the
   * confirmation says so rather than claiming a message was delivered.
   */
  const FORM_ENDPOINT = '';

  const reachBtn = document.querySelector('.reach-btn');
  const reachPanel = document.querySelector('.reach-panel');

  if (reachBtn && reachPanel) {
    const views = reachPanel.querySelectorAll('[data-view]');
    const doneBox = reachPanel.querySelector('.reach-done');
    let doneTimer = null;

    const showView = (name) => {
      views.forEach(v => { v.hidden = v.dataset.view !== name; });
    };

    const openPanel = () => {
      reachPanel.hidden = false;
      requestAnimationFrame(() => reachPanel.classList.add('is-open'));
      reachBtn.setAttribute('aria-expanded', 'true');
      document.body.classList.add('reach-open');
      reachPanel.querySelector('.reach-opt')?.focus();
    };

    const closePanel = () => {
      reachPanel.classList.remove('is-open');
      reachBtn.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('reach-open');
      setTimeout(() => {
        reachPanel.hidden = true;
        clearTimeout(doneTimer);
        showView('menu');
      }, 240);
    };

    reachBtn.addEventListener('click', () => {
      if (reachPanel.hidden) openPanel();
      else closePanel();
    });

    reachPanel.querySelector('.reach-close').addEventListener('click', closePanel);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !reachPanel.hidden) closePanel();
    });

    document.addEventListener('click', (e) => {
      if (reachPanel.hidden) return;
      if (!reachPanel.contains(e.target) && !reachBtn.contains(e.target)) closePanel();
    });

    reachPanel.querySelectorAll('.reach-opt').forEach(opt => {
      opt.addEventListener('click', () => {
        showView(opt.dataset.open);
        reachPanel.querySelector('[data-view="' + opt.dataset.open + '"] input, '
          + '[data-view="' + opt.dataset.open + '"] textarea')?.focus();
      });
    });

    reachPanel.querySelectorAll('.rf-back').forEach(back => {
      back.addEventListener('click', () => showView('menu'));
    });

    const clearErrors = (form) => {
      form.querySelectorAll('.rf-field.is-invalid').forEach(f => f.classList.remove('is-invalid'));
      form.querySelectorAll('.rf-error').forEach(e => e.remove());
    };

    const flagError = (control, message) => {
      const wrap = control.closest('.rf-field');
      if (!wrap || wrap.querySelector('.rf-error')) return;
      wrap.classList.add('is-invalid');
      const note = document.createElement('span');
      note.className = 'rf-error';
      note.textContent = message;
      wrap.appendChild(note);
    };

    const validate = (form) => {
      clearErrors(form);
      let firstBad = null;

      form.querySelectorAll('input, textarea').forEach(control => {
        const value = control.value.trim();
        if (control.required && !value) {
          flagError(control, 'This one is needed.');
          firstBad = firstBad || control;
        } else if (control.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          flagError(control, 'That email does not look right.');
          firstBad = firstBad || control;
        }
      });

      if (firstBad) firstBad.focus();
      return !firstBad;
    };

    const finish = (sent) => {
      doneBox.querySelector('.rd-title').textContent = sent ? 'Sent' : 'Looks good';
      doneBox.querySelector('.rd-note').textContent = sent
        ? 'Thanks — I will get back to you soon.'
        : 'Preview only: this form is not connected yet, so nothing was sent.';
      showView('done');
      doneTimer = setTimeout(() => showView('menu'), 5000);
    };

    reachPanel.querySelectorAll('.reach-form').forEach(form => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validate(form)) return;

        const button = form.querySelector('.rf-send');
        button.disabled = true;

        if (!FORM_ENDPOINT) {
          form.reset();
          button.disabled = false;
          finish(false);
          return;
        }

        try {
          const res = await fetch(FORM_ENDPOINT, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: new FormData(form)
          });
          if (!res.ok) throw new Error('Request failed');
          form.reset();
          finish(true);
        } catch (err) {
          flagError(form.querySelector('textarea'), 'Could not send just now — please try again.');
        } finally {
          button.disabled = false;
        }
      });
    });
  }

  /**
   * Project video.
   *
   * The source is only attached when the player opens, so the file is never
   * fetched for visitors who do not press play. It is detached again on close
   * so playback stops and the download is abandoned.
   */
  const vidModal = document.querySelector('.vid-modal');
  const vidPlayer = vidModal ? vidModal.querySelector('.vid-player') : null;

  if (vidModal && vidPlayer) {
    let lastTrigger = null;

    const openVideo = (src, title, trigger) => {
      lastTrigger = trigger || null;
      vidModal.querySelector('.vid-title').textContent = title || '';
      vidPlayer.src = src;
      vidModal.hidden = false;
      requestAnimationFrame(() => vidModal.classList.add('is-open'));
      document.body.classList.add('reach-open');
      vidPlayer.play().catch(() => { /* autoplay blocked; controls are there */ });
      vidModal.querySelector('.vid-close').focus();
    };

    const closeVideo = () => {
      vidModal.classList.remove('is-open');
      vidPlayer.pause();
      setTimeout(() => {
        vidPlayer.removeAttribute('src');
        vidPlayer.load();
        vidModal.hidden = true;
        document.body.classList.remove('reach-open');
        lastTrigger?.focus();
      }, 250);
    };

    document.querySelectorAll('[data-video]').forEach(btn => {
      btn.addEventListener('click', () => {
        openVideo(btn.dataset.video, btn.dataset.title, btn);
      });
    });

    vidModal.querySelector('.vid-close').addEventListener('click', closeVideo);

    vidModal.addEventListener('click', (e) => {
      if (e.target === vidModal) closeVideo();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !vidModal.hidden) closeVideo();
    });
  }

  /**
   * Local time in the sidebar status line
   */
  const clock = document.querySelector('[data-local-time]');
  if (clock) {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'America/Moncton'
    });
    const tick = () => { clock.textContent = formatter.format(new Date()); };
    tick();
    setInterval(tick, 30000);
  }

})();
