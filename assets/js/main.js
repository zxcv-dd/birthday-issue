/* ==========================================================================
   Twenty · Birthday Issue
   - scroll reveal + reading progress
   - masonry gallery lightbox (keyboard / swipe)
   - top-right music box: synthesized "Happy Birthday" music-box loop.
     The vinyl's CSS animation is bound to the same playing state as the audio:
     playing -> spin, paused -> freezes at the current angle.
   ========================================================================== */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const prefersReducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* Defer the full Chinese serif face until after the first paint/load so slow
     connections can show the name gate and cover right away with system serif. */
  const loadSerifFont = () => {
    if (document.documentElement.classList.contains('fonts-loaded')) return;
    const fontStyle = document.createElement('style');
    fontStyle.textContent = '@font-face{font-family:"Noto Serif SC";src:url("assets/fonts/NotoSerifSC-Birthday.woff") format("woff");font-weight:200 900;font-style:normal;font-display:swap;}';
    document.head.appendChild(fontStyle);
    if (document.fonts && typeof document.fonts.load === 'function') {
      Promise.all([
        document.fonts.load('500 16px "Noto Serif SC"', '二十岁生日快乐'),
        document.fonts.load('600 16px "Noto Serif SC"', '写给二十岁的你'),
      ]).then(() => document.documentElement.classList.add('fonts-loaded'))
        .catch(() => document.documentElement.classList.add('fonts-loaded'));
    } else {
      document.documentElement.classList.add('fonts-loaded');
    }
  };
  if (document.readyState === 'complete') window.setTimeout(loadSerifFont, 0);
  else window.addEventListener('load', () => window.setTimeout(loadSerifFont, 0), { once: true });

  /* ------------------------------------------------------------------------
     Name gate — only the intended reader's name unlocks the issue. The name
     itself is not written in the source: input is checked against a salted
     fingerprint, then shown on the cover and finale. The gate is intentionally
     not remembered: every fresh page load starts locked and asks again.
     ------------------------------------------------------------------------ */
  const NAME_KEY = 'bday20:name:v1';
  const NAME_MAX = 12;
  const NAME_FINGERPRINT = '15566fd179add';
  const nameFingerprint = (value) => {
    const str = `bday20::${value}::issue`;
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  };
  const isUnlockedName = (value) => {
    const clean = normalizeName(value);
    return clean.length > 0 && nameFingerprint(clean) === NAME_FINGERPRINT;
  };
  const normalizeName = (value) => Array.from(
    String(value || '')
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  ).slice(0, NAME_MAX).join('');
  // Always start locked, and clear any name remembered by older versions.
  let guestName = '';
  try { localStorage.removeItem(NAME_KEY); } catch (error) { /* private mode / file:// */ }
  const nameGate = $('#nameGate');
  const nameForm = $('#nameForm');
  const nameInput = $('#nameInput');
  const nameError = $('#nameError');
  let gateReturnFocus = null;
  let isGateOpen = false;
  let gateHideTimer = null;

  const applyGuestName = (name) => {
    const clean = normalizeName(name);
    const has = clean.length > 0;
    guestName = clean;

    const heroFor = $('#heroFor');
    if (heroFor) heroFor.textContent = has ? `给二十岁的${clean}` : '给二十岁的你';

    const finaleSub = $('#finaleSub');
    if (finaleSub) {
      finaleSub.textContent = '';
      if (has) {
        finaleSub.append(clean);
        finaleSub.append(document.createElement('br'));
        finaleSub.append('生日快乐');
      } else {
        finaleSub.append('二十岁，生日快乐。');
      }
    }

    document.body.classList.toggle('has-name', has);
    if (has) document.body.dataset.guestName = clean;
    else delete document.body.dataset.guestName;
  };

  const hideNameGate = () => {
    if (!nameGate || nameGate.hidden) return;
    nameGate.hidden = true;
    nameGate.classList.remove('is-leaving', 'is-shaking');
    isGateOpen = false;
    document.body.classList.remove('no-scroll');
    if (gateReturnFocus && typeof gateReturnFocus.focus === 'function' && document.contains(gateReturnFocus)) {
      gateReturnFocus.focus({ preventScroll: true });
    }
    gateReturnFocus = null;
  };

  const closeNameGate = () => {
    if (!nameGate || nameGate.hidden) return;
    nameGate.classList.add('is-leaving');
    gateHideTimer = window.setTimeout(hideNameGate, prefersReducedMotion ? 0 : 380);
  };

  const openNameGate = () => {
    if (!nameGate) return;
    if (gateHideTimer) {
      window.clearTimeout(gateHideTimer);
      gateHideTimer = null;
    }
    gateReturnFocus = document.activeElement;
    nameGate.hidden = false;
    nameGate.classList.remove('is-leaving', 'is-shaking');
    isGateOpen = true;
    document.body.classList.add('no-scroll');
    if (nameError) nameError.hidden = true;
    if (nameInput) {
      nameInput.value = guestName;
      nameInput.removeAttribute('aria-invalid');
      const finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (finePointer) window.setTimeout(() => nameInput.focus({ preventScroll: true }), 80);
    }
  };

  const submitName = () => {
    if (!nameGate) return;
    const clean = normalizeName(nameInput ? nameInput.value : '');
    if (!isUnlockedName(clean)) {
      if (nameInput) {
        nameInput.setAttribute('aria-invalid', 'true');
        nameInput.focus({ preventScroll: true });
        nameInput.select();
      }
      if (nameError) nameError.hidden = false;
      nameGate.classList.remove('is-shaking');
      void nameGate.offsetWidth;
      nameGate.classList.add('is-shaking');
      window.setTimeout(() => nameGate.classList.remove('is-shaking'), 430);
      return;
    }
    if (nameInput) {
      nameInput.value = clean;
      nameInput.removeAttribute('aria-invalid');
    }
    if (nameError) nameError.hidden = true;
    applyGuestName(clean);
    closeNameGate();
  };

  if (nameForm) {
    nameForm.addEventListener('submit', (event) => {
      event.preventDefault();
      submitName();
    });
  }
  if (nameInput) {
    nameInput.addEventListener('input', () => {
      if (nameError && !nameError.hidden) {
        nameError.hidden = true;
        nameInput.removeAttribute('aria-invalid');
      }
    });
  }
  if (nameGate) {
    document.addEventListener('keydown', (event) => {
      if (!isGateOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = $$('button, input, [href], select, textarea', nameGate)
        .filter((el) => !el.disabled && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  applyGuestName(guestName);
  if (nameGate) {
    openNameGate();
  }

  /* ------------------------------------------------------------------------
     Scroll reveal
     ------------------------------------------------------------------------ */
  const revealEls = $$('[data-reveal]');
  revealEls.forEach((el) => {
    const parent = el.parentElement;
    if (!parent) return;
    const siblings = Array.from(parent.children).filter((child) => child.hasAttribute('data-reveal'));
    const index = siblings.indexOf(el);
    if (index > 0) el.style.setProperty('--reveal-delay', `${Math.min(index, 5) * 70}ms`);
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        obs.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
  }

  /* ------------------------------------------------------------------------
     Reading progress
     ------------------------------------------------------------------------ */
  const progressBar = $('#progressBar');
  if (progressBar) {
    let scheduled = false;
    const paintProgress = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, doc.scrollTop / max)) : 0;
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
      scheduled = false;
    };
    window.addEventListener('scroll', () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(paintProgress);
    }, { passive: true });
    window.addEventListener('resize', () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(paintProgress);
    });
    paintProgress();
  }

  /* ------------------------------------------------------------------------
     Booklet page numbers — small folios on every numbered sheet
     ------------------------------------------------------------------------ */
  $$('[data-page]').forEach((page) => {
    if (page.dataset.folio === 'off') return;
    if (Array.from(page.children).some((child) => child.classList.contains('page-folio'))) return;
    const folio = document.createElement('span');
    folio.className = 'page-folio';
    folio.setAttribute('aria-hidden', 'true');
    const num = document.createElement('b');
    num.textContent = `P.${page.dataset.page || ''}`;
    const title = document.createElement('span');
    title.textContent = page.dataset.pageTitle || '';
    folio.appendChild(num);
    folio.appendChild(title);
    page.appendChild(folio);
  });

  /* ------------------------------------------------------------------------
     Page transitions
     - scrolling: each sheet physically settles onto the stack
     - jumping (contents / scroll cue): a paper veil sweeps up, the target is
       swapped underneath it, and the veil lifts off the top
     ------------------------------------------------------------------------ */
  const pageSheets = $$('.page-sheet');

  /* Small-screen chapter menu, following the page currently in view. */
  const mobileNav = $('#mobileNav');
  const mobileNavMenu = $('#mobileNavMenu');
  const mobileNavLinks = $('#mobileNavLinks');
  const mobileNavNumber = $('#mobileNavNumber');
  const mobileNavTitle = $('#mobileNavTitle');
  if (mobileNav && mobileNavMenu && mobileNavLinks && mobileNavNumber && mobileNavTitle) {
    const navPages = pageSheets.filter((page) => page.id && page.dataset.page);
    const navItems = $$('.mobile-nav-item', mobileNavLinks);
    navItems.forEach((link) => link.addEventListener('click', () => { mobileNavMenu.open = false; }));

    const setCurrentPage = (page) => {
      mobileNavNumber.textContent = 'P.' + page.dataset.page;
      mobileNavTitle.textContent = page.dataset.pageTitle || page.id;
      navItems.forEach((link) => {
        const active = link.getAttribute('href') === '#' + page.id;
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
    };
    const updateMobilePage = () => {
      const marker = window.innerHeight * 0.4;
      let current = navPages.find((page) => {
        const rect = page.getBoundingClientRect();
        return rect.top <= marker && rect.bottom > marker;
      });
      if (!current) {
        current = navPages.reduce((best, page) => {
          const rect = page.getBoundingClientRect();
          const distance = Math.min(Math.abs(rect.top - marker), Math.abs(rect.bottom - marker));
          return !best || distance < best.distance ? { page, distance } : best;
        }, null).page;
      }
      if (current) setCurrentPage(current);
    };
    let navUpdateScheduled = false;
    const scheduleMobilePageUpdate = () => {
      if (navUpdateScheduled) return;
      navUpdateScheduled = true;
      requestAnimationFrame(() => {
        updateMobilePage();
        navUpdateScheduled = false;
      });
    };
    window.addEventListener('scroll', scheduleMobilePageUpdate, { passive: true });
    window.addEventListener('resize', scheduleMobilePageUpdate);
    updateMobilePage();
  }
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const settleObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        requestAnimationFrame(() => entry.target.classList.add('is-settled'));
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.01 });
    pageSheets.forEach((page) => {
      if (page.id === 'cover') return;
      page.classList.add('page-anim');
      settleObserver.observe(page);
    });
  } else {
    pageSheets.forEach((page) => page.classList.add('is-settled'));
  }

  const pageTurner = $('#pageTurner');
  const pageTurnerNo = $('#pageTurnerNo');
  const pageTurnerTitle = $('#pageTurnerTitle');
  let isTurningPage = false;

  const getLayoutTop = (el) => {
    let top = 0;
    let node = el;
    while (node) {
      top += node.offsetTop;
      node = node.offsetParent;
    }
    return top;
  };

  const jumpToPage = (target) => {
    // offsetTop ignores the arrival transform of an un-settled sheet.
    const top = Math.max(0, getLayoutTop(target) - 12);
    const rootStyle = document.documentElement.style;
    const previousBehavior = rootStyle.scrollBehavior;
    rootStyle.scrollBehavior = 'auto';
    window.scrollTo(0, top);
    rootStyle.scrollBehavior = previousBehavior;
    if (target.classList.contains('page-anim')) target.classList.add('is-settled');
    try { history.replaceState(null, '', `#${target.id}`); } catch (error) { /* file:// or sandboxed */ }
  };

  if (pageTurner) {
    document.addEventListener('click', (event) => {
      const link = event.target.closest ? event.target.closest('a[href^="#"]') : null;
      if (!link || link.closest('.lightbox')) return;
      const hash = link.getAttribute('href') || '';
      if (hash.length < 2) return;
      const target = document.getElementById(hash.slice(1));
      if (!target) return;
      event.preventDefault();
      if (isTurningPage) return;
      if (prefersReducedMotion || !target.classList.contains('page-anim')) {
        target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
        return;
      }
      isTurningPage = true;
      if (pageTurnerNo) pageTurnerNo.textContent = `P.${target.dataset.page || ''}`;
      if (pageTurnerTitle) pageTurnerTitle.textContent = target.dataset.pageTitle || '';
      pageTurner.classList.add('is-turning');
      window.setTimeout(() => jumpToPage(target), 360);
      window.setTimeout(() => {
        pageTurner.classList.remove('is-turning');
        isTurningPage = false;
      }, 820);
    });
  }

  /* ------------------------------------------------------------------------
     Pocket booklet — a six-page mini zine nested inside the insert page
     ------------------------------------------------------------------------ */
  const miniBook = $('#miniBook');
  if (miniBook) {
    const miniPages = $$('.mini-page', miniBook);
    const miniPrev = $('#miniPrev');
    const miniNext = $('#miniNext');
    const miniDotsWrap = $('#miniDots');
    const miniCount = $('#miniCount');
    const miniDots = [];
    let miniIndex = 0;

    const paintMini = (index) => {
      if (!miniPages.length) return;
      miniIndex = (index + miniPages.length) % miniPages.length;
      miniPages.forEach((page, i) => {
        const active = i === miniIndex;
        page.classList.toggle('is-active', active);
        page.setAttribute('aria-hidden', active ? 'false' : 'true');
      });
      miniDots.forEach((dot, i) => {
        const active = i === miniIndex;
        dot.classList.toggle('is-active', active);
        if (active) dot.setAttribute('aria-current', 'page');
        else dot.removeAttribute('aria-current');
      });
      if (miniCount) {
        miniCount.textContent = `${String(miniIndex + 1).padStart(2, '0')} / ${String(miniPages.length).padStart(2, '0')}`;
      }
    };

    if (miniDotsWrap) {
      miniPages.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'mini-dot';
        dot.setAttribute('aria-label', `翻到小册子第 ${i + 1} 页`);
        dot.addEventListener('click', () => paintMini(i));
        miniDotsWrap.appendChild(dot);
        miniDots.push(dot);
      });
    }
    if (miniPrev) miniPrev.addEventListener('click', () => paintMini(miniIndex - 1));
    if (miniNext) miniNext.addEventListener('click', () => paintMini(miniIndex + 1));
    paintMini(0);
  }

  /* ------------------------------------------------------------------------
     Photo lightbox — every photo on the page appears exactly once, in its own
     chapter. There is no duplicated thumbnail wall; the lightbox order is
     built from the 30 full images actually present in the page (sorted 01–30).
     ------------------------------------------------------------------------ */
  const PHOTO_CAPTIONS = {
    1: '旧胶片里的光 · 把二十岁，拍成一张旧胶片',
    2: '夜色把祝福写得很大',
    3: '把这一刻，留在取景框里',
    4: '镜头之外，是满地散落的旧时光',
    5: '橘色的风，吹进二十岁',
    6: '番茄红的心事',
    7: '万有引力',
    8: '夏天被装进了房间',
    9: '做一场彩色的梦',
    10: '光与影之间',
    11: '另一种安静',
    12: '把热闹调成静音',
    13: '侧过脸，也是风景',
    14: '少年与帽檐',
    15: '半格留白',
    16: '向上看的时候',
    17: '暖光落在眼睛里',
    18: '白西装与粉领带',
    19: '月光落在舞台上',
    20: '黑亮片在蓝海里闪',
    21: '一笑，灯就亮了',
    22: '潮汐漫溢时',
    23: '在雪里，滑出自己的方向',
    24: '侧过脸，柴犬也替你温柔',
    25: '一杯热咖啡，一只小狗，一个下午',
    26: '把世界安静成一场雪',
    27: '海风把夏天吹成了汽水味',
    28: '镜头对着你，你对着镜头',
    29: '把海的颜色，穿在身上',
    30: '张开手，去抱一整个夏天',
    31: '接住一片雪',
    32: '缆车窗外，是慢慢后退的雪山',
    33: '在雪山之间，偷睡一个午觉',
    34: '躺在雪里，笑成一束光',
    35: '雪地里的一抹暖黄',
    36: '海风经过的时候，侧过脸',
    37: '低头的时候，海也在看你',
    38: '蓝色工装，和一整片海',
    39: '闭上眼睛，听一会儿海',
    40: '躺在沙滩上，把夏天喝掉',
  };
  const lightbox = $('#lightbox');
  const lbImg = $('#lbImg');
  const lbCaption = $('#lbCaption');
  const lbCount = $('#lbCount');
  const lbClose = $('#lbClose');
  const lbPrev = $('#lbPrev');
  const lbNext = $('#lbNext');
  const lbSave = $('#lbSave');
  const lbHint = $('#lbHint');
  const LB_HINT_DEFAULT = lbHint ? lbHint.textContent : '';
  const heroMedia = $('.hero-media');
  const photoCards = $$('.photo-card');

  // One record per photo number; repeated sources are intentionally ignored.
  const photoItemsByNumber = new Map();
  const registerPhoto = (img) => {
    if (!img) return;
    const src = img.getAttribute('src') || '';
    // Page images are light previews (or responsive cover variants); the
    // full-resolution file is resolved separately and only fetched by lightbox.
    const match = src.match(/(?:full|preview|hero)\/(\d{2})(?:-\d+)?\.webp$/);
    if (!match) return;
    const num = Number(match[1]);
    if (photoItemsByNumber.has(num)) return;
    const numText = String(num).padStart(2, '0');
    photoItemsByNumber.set(num, {
      num,
      full: `assets/img/full/${numText}.webp`,
      alt: img.getAttribute('alt') || '',
      caption: `${numText} · ${PHOTO_CAPTIONS[num] || '生日特刊'}`,
    });
  };
  if (heroMedia) registerPhoto($('img', heroMedia));
  photoCards.forEach((figure) => registerPhoto($('img', figure)));
  const galleryItems = Array.from(photoItemsByNumber.values()).sort((a, b) => a.num - b.num);

  let currentIndex = 0;
  let lastFocused = null;

  const preloadNeighbor = (index) => {
    if (!galleryItems.length) return;
    const item = galleryItems[(index + galleryItems.length) % galleryItems.length];
    if (!item.full) return;
    const img = new Image();
    img.src = item.full;
  };

  const paintLightbox = (index) => {
    if (!galleryItems.length) return;
    currentIndex = (index + galleryItems.length) % galleryItems.length;
    const item = galleryItems[currentIndex];
    lightbox.classList.add('is-loading');
    lbImg.src = item.full;
    lbImg.alt = item.alt;
    lbCaption.textContent = item.caption;
    lbCount.textContent = `${String(currentIndex + 1).padStart(2, '0')} / ${String(galleryItems.length).padStart(2, '0')}`;
    const num = String(item.num).padStart(2, '0');
    if (lbSave) {
      lbSave.href = `assets/img/save/${num}.jpg`;
      lbSave.setAttribute('download', `二十岁生日特刊_${num}.jpg`);
      lbSave.setAttribute('aria-label', `保存第 ${item.num} 张照片`);
    }
    if (lbHint) lbHint.textContent = LB_HINT_DEFAULT;
    preloadNeighbor(currentIndex + 1);
    preloadNeighbor(currentIndex - 1);
  };

  const openLightbox = (index) => {
    if (!lightbox) return;
    lastFocused = document.activeElement;
    paintLightbox(index);
    lightbox.hidden = false;
    document.body.classList.add('no-scroll');
    lbClose.focus({ preventScroll: true });
  };

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    lightbox.classList.remove('is-loading');
    document.body.classList.remove('no-scroll');
    lbImg.removeAttribute('src');
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus({ preventScroll: true });
    }
  };

  if (lightbox && lbImg && lbCaption && lbCount) {
    lbImg.addEventListener('load', () => lightbox.classList.remove('is-loading'));
    lbImg.addEventListener('error', () => lightbox.classList.remove('is-loading'));
    const photoNumberFromImg = (img) => {
      const src = img ? (img.getAttribute('src') || '') : '';
      const match = src.match(/(?:full|preview|hero)\/(\d{2})(?:-\d+)?\.webp$/);
      return match ? Number(match[1]) : null;
    };
    const photoIndexByNumber = new Map();
    galleryItems.forEach((item, index) => photoIndexByNumber.set(item.num, index));
    const enhanceZoomTarget = (element, index) => {
      element.classList.add('is-zoomable');
      element.setAttribute('role', 'button');
      element.setAttribute('tabindex', '0');
      element.setAttribute('aria-label', `放大查看：${galleryItems[index].caption}`);
      element.addEventListener('click', () => openLightbox(index));
      element.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openLightbox(index);
        }
      });
    };
    photoCards.forEach((figure) => {
      const img = $('img', figure);
      if (!img) return;
      const num = photoNumberFromImg(img);
      const index = num !== null ? photoIndexByNumber.get(num) : undefined;
      if (index !== undefined) enhanceZoomTarget(figure, index);
    });
    if (heroMedia) {
      const heroImg = $('img', heroMedia);
      const heroNum = photoNumberFromImg(heroImg);
      const heroIndex = heroNum !== null ? photoIndexByNumber.get(heroNum) : undefined;
      if (heroIndex !== undefined) enhanceZoomTarget(heroMedia, heroIndex);
    }

    lbClose.addEventListener('click', closeLightbox);
    lbPrev.addEventListener('click', () => paintLightbox(currentIndex - 1));
    lbNext.addEventListener('click', () => paintLightbox(currentIndex + 1));
    if (lbSave) {
      lbSave.addEventListener('click', () => {
        if (!lbHint) return;
        lbHint.textContent = '已开始保存… 若没有弹出下载，请长按图片保存，或再点一次「保存图片」。';
        window.setTimeout(() => {
          if (lbHint && !lightbox.hidden) lbHint.textContent = LB_HINT_DEFAULT;
        }, 3500);
      });
    }
    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) closeLightbox();
    });
    window.addEventListener('keydown', (event) => {
      if (lightbox.hidden) return;
      if (event.key === 'Tab') {
        const focusables = $('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])', lightbox)
          .filter((el) => el.offsetParent !== null);
        if (focusables.length) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        paintLightbox(currentIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        paintLightbox(currentIndex + 1);
      }
    });
    // Basic touch swipe support
    let touchStartX = 0;
    let touchStartY = 0;
    lightbox.addEventListener('touchstart', (event) => {
      if (event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    }, { passive: true });
    lightbox.addEventListener('touchend', (event) => {
      if (event.touches.length > 0) return;
      if (event.target.closest('button, a')) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        paintLightbox(currentIndex + (dx < 0 ? 1 : -1));
      }
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     Music box — a tiny browser music-box synth playing the public-domain
     "Happy Birthday to You" melody, with a gentle waltz accompaniment.
     No audio file, no external request, no copyrighted recording.
     ------------------------------------------------------------------------ */
  const musicBox = $('#musicBox');
  const musicState = $('#musicState');

  if (musicBox && musicState) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    const BPM = 80;
    const BEAT = 60 / BPM;
    const MELODY_START_BEAT = 3;      // one gentle intro bar before the tune
    const LOOP_BEATS = 30;            // intro 3 + melody 24 + turnaround 3
    const LOOP_SECONDS = LOOP_BEATS * BEAT;
    const LOOKAHEAD = 1.5;            // schedule at most this far ahead
    const SCHEDULE_EVERY = 400;       // ms between scheduler ticks

    // Melody notes: [beat offset from the start of the melody, MIDI note, beats]
    // C major: G G A G C B | G G A G D C | G G G' E C B A | F' F' E C D C
    const MELODY = [
      [0, 67, 0.5], [0.5, 67, 0.5], [1, 69, 1], [2, 67, 1], [3, 72, 1], [4, 71, 2],
      [6, 67, 0.5], [6.5, 67, 0.5], [7, 69, 1], [8, 67, 1], [9, 74, 1], [10, 72, 2],
      [12, 67, 0.5], [12.5, 67, 0.5], [13, 79, 1], [14, 76, 1], [15, 72, 1], [16, 71, 1], [17, 69, 1],
      [18, 77, 0.5], [18.5, 77, 0.5], [19, 76, 1], [20, 72, 1], [21, 74, 1], [22, 72, 2.2],
    ];

    // Ten 3/4 bars: one intro bar, eight melody bars, one turnaround bar.
    const BARS = ['C', 'C', 'G7', 'C', 'G7', 'C', 'F', 'F', 'G7', 'G7'];
    const CHORDS = {
      C: [60, 64, 67, 72, 67, 64],
      G7: [55, 59, 62, 65, 62, 59],
      F: [57, 60, 65, 69, 65, 60],
    };

    let ctx = null;
    let scheduleTimer = null;
    let nextLoopTime = 0;
    let hasScheduledFirstLoop = false;
    let isPlaying = false;
    let toggling = false;

    const makeReverbImpulse = (seconds, decay) => {
      const rate = ctx.sampleRate;
      const length = Math.max(1, Math.floor(rate * seconds));
      const impulse = ctx.createBuffer(2, length, rate);
      for (let channel = 0; channel < 2; channel += 1) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
        }
      }
      return impulse;
    };

    let masterBus = null;
    let reverbSend = null;

    const initAudio = () => {
      if (!AudioCtor) return false;
      ctx = new AudioCtor({ latencyHint: 'interactive' });

      masterBus = ctx.createGain();
      masterBus.gain.value = 0.86;

      // Safety net: keeps overlapping music-box partials from clipping.
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 20;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.24;
      masterBus.connect(compressor);
      compressor.connect(ctx.destination);

      // Light, short room so the tines do not sound dry on phone speakers.
      const convolver = ctx.createConvolver();
      convolver.buffer = makeReverbImpulse(2.0, 2.8);
      const wetBus = ctx.createGain();
      wetBus.gain.value = 0.24;
      reverbSend = ctx.createGain();
      reverbSend.gain.value = 1;
      reverbSend.connect(convolver);
      convolver.connect(wetBus);
      wetBus.connect(masterBus);
      return true;
    };

    /**
     * One music-box tine, built from a few decaying sine partials.
     * The slightly inharmonic upper partials give the bell-like sparkle.
     */
    const tine = (midi, when, level, ringSeconds, pan = 0) => {
      const frequency = 440 * Math.pow(2, (midi - 69) / 12);
      const partials = [
        { ratio: 1, amp: 1.0, decay: 1.0 },
        { ratio: 2.003, amp: 0.25, decay: 0.7 },
        { ratio: 3.012, amp: 0.1, decay: 0.46 },
        { ratio: 4.13, amp: 0.06, decay: 0.32 },
        { ratio: 6.28, amp: 0.028, decay: 0.22 },
      ];
      let lastStop = when + ringSeconds;

      let destination = masterBus;
      if (typeof ctx.createStereoPanner === 'function' && pan !== 0) {
        const panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        panner.connect(masterBus);
        panner.connect(reverbSend);
        destination = panner;
      } else {
        // If panners are unavailable, send straight to the reverb as well.
        destination = ctx.createGain();
        destination.gain.value = 1;
        destination.connect(masterBus);
        destination.connect(reverbSend);
      }

      partials.forEach((partial) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = frequency * partial.ratio;

        const envelope = ctx.createGain();
        const peak = Math.max(0.0002, level * partial.amp);
        const stopAt = when + Math.max(0.08, ringSeconds * partial.decay);
        envelope.gain.setValueAtTime(0.0001, when);
        envelope.gain.exponentialRampToValueAtTime(peak, when + 0.006);
        envelope.gain.exponentialRampToValueAtTime(0.0001, stopAt);

        osc.connect(envelope);
        envelope.connect(destination);
        osc.start(when);
        osc.stop(stopAt + 0.04);
        lastStop = Math.max(lastStop, stopAt + 0.04);
      });
      return lastStop;
    };

    const scheduleAccompaniment = (startTime) => {
      BARS.forEach((chordName, barIndex) => {
        const chord = CHORDS[chordName];
        const barStart = startTime + barIndex * 3 * BEAT;
        chord.forEach((midi, noteIndex) => {
          const noteTime = barStart + noteIndex * 0.5 * BEAT;
          const pan = noteIndex % 2 === 0 ? -0.32 : 0.32;
          tine(midi, noteTime, 0.045, 0.95, pan);
        });
      });
    };

    const scheduleMelody = (startTime) => {
      MELODY.forEach(([beat, midi, beats], index) => {
        const when = startTime + (MELODY_START_BEAT + beat) * BEAT;
        const ring = Math.max(0.7, beats * BEAT * 1.7);
        // A tiny accent on phrase openings, and a gentler last note.
        const accent = (index === 0 || beat === 6 || beat === 12 || beat === 18) ? 1.08 : 1;
        tine(midi, when, 0.148 * accent, ring, 0);
      });
    };

    const scheduleLoop = (startTime) => {
      scheduleAccompaniment(startTime);
      scheduleMelody(startTime);
    };

    const schedulerTick = () => {
      if (!ctx) return;
      const horizon = ctx.currentTime + LOOKAHEAD;
      while (nextLoopTime < horizon) {
        scheduleLoop(nextLoopTime);
        nextLoopTime += LOOP_SECONDS;
      }
    };

    const ensureScheduler = () => {
      if (scheduleTimer) return;
      schedulerTick();
      scheduleTimer = window.setInterval(schedulerTick, SCHEDULE_EVERY);
    };

    const paintMusicUi = (playing) => {
      isPlaying = playing;
      musicBox.classList.toggle('is-playing', playing);
      musicBox.setAttribute('aria-checked', String(playing));
      musicState.textContent = playing ? 'ON · 播放中' : 'OFF · 点击播放';
      musicBox.setAttribute(
        'aria-label',
        playing ? '八音盒：开，正在播放生日快乐。点击暂停' : '八音盒：关。点击播放生日快乐八音盒'
      );
    };

    const toggleMusic = async () => {
      if (toggling) return;
      toggling = true;
      try {
        if (!ctx) {
          if (!initAudio()) {
            musicState.textContent = '此浏览器不支持音频';
            return;
          }
        }
        if (!isPlaying) {
          if (ctx.state !== 'running') await ctx.resume();
          if (!hasScheduledFirstLoop) {
            // A short silence at the very beginning lets the first arpeggio
            // breathe before the tune starts.
            nextLoopTime = ctx.currentTime + 0.12;
            hasScheduledFirstLoop = true;
          }
          ensureScheduler();
          paintMusicUi(true);
        } else {
          // Freeze the same AudioContext that carries the music. All scheduled
          // tines pause, then continue from the same point on resume.
          await ctx.suspend();
          paintMusicUi(false);
        }
      } catch (error) {
        // If audio could not be started (rare browser policy / device error),
        // keep the visual state honest and surface a small hint.
        console.warn('Music box unavailable:', error);
        if (ctx && ctx.state !== 'running') {
          paintMusicUi(false);
          musicState.textContent = '播放未启动 · 再试一次';
        }
      } finally {
        toggling = false;
      }
    };

    paintMusicUi(false);
    musicBox.addEventListener('click', () => { toggleMusic(); });
  }

  /* ------------------------------------------------------------------------
     Twenty birthday slips — draw without repeats, collect all 20.
     Drawn slips are remembered in localStorage so the collection can continue
     when she comes back to the page on the same device.
     ------------------------------------------------------------------------ */
  const SLIPS = [
    { yi: '被人偏爱', ji: '自我怀疑', text: '你值得的，比你以为的还要多。' },
    { yi: '大胆许愿', ji: '小看自己', text: '二十岁，愿望可以许大一点。' },
    { yi: '说走就走', ji: '反复纠结', text: '有些风景，只有出发才会遇见。' },
    { yi: '认真喜欢', ji: '偷偷比较', text: '喜欢的人和事，都不用跟谁比。' },
    { yi: '睡个好觉', ji: '深夜内耗', text: '明天的事，交给明天的你。' },
    { yi: '搞怪一点', ji: '端得太稳', text: '允许自己偶尔不那么懂事。' },
    { yi: '穿喜欢的颜色', ji: '等别人先夸', text: '你觉得好看，就是今天最好的配色。' },
    { yi: '吃顿好的', ji: '委屈胃口', text: '生日快乐，先把自己喂饱。' },
    { yi: '慢慢来', ji: '急着证明', text: '你有自己的时区，不用赶。' },
    { yi: '大声笑', ji: '憋着不哭', text: '情绪都可以有自己的位置。' },
    { yi: '多拍几张', ji: '只活在镜头里', text: '记得也要用眼睛记住今天。' },
    { yi: '去见想见的人', ji: '把话留到以后', text: '想说的话，今天就送达。' },
    { yi: '做个小决定', ji: '等完美时机', text: '先迈一步，路会自己出现。' },
    { yi: '给自己买花', ji: '等别人来爱', text: '先爱自己，是一辈子的浪漫。' },
    { yi: '追一场现场', ji: '把热情收起', text: '喜欢就尽兴，青春不用留白。' },
    { yi: '原谅过去', ji: '反复翻旧账', text: '二十岁的你，轻装上场。' },
    { yi: '尝试新东西', ji: '怕出洋相', text: '第一次笨拙一点，也很可爱。' },
    { yi: '依赖朋友', ji: '一个人硬扛', text: '被你麻烦的人，其实很乐意。' },
    { yi: '记录小确幸', ji: '忽略已经拥有的', text: '今天也有好多瞬间值得收好。' },
    { yi: '相信自己的节奏', ji: '照着别人长大', text: '你就是你自己的标准答案。' },
  ];

  const slipDraw = $('#slipDraw');
  const slipJar = $('#slipJar');
  const slipCard = $('#slipCard');
  const slipEmpty = $('#slipEmpty');
  const slipContent = $('#slipContent');
  const slipNo = $('#slipNo');
  const slipYi = $('#slipYi');
  const slipJi = $('#slipJi');
  const slipText = $('#slipText');
  const slipCount = $('#slipCount');
  const slipProgressBar = $('#slipProgressBar');

  if (slipDraw && slipJar && slipCard && slipEmpty && slipContent) {
    const SLIP_KEY = 'bday20:slips:v1';
    let drawnSlips = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(SLIP_KEY) || '[]');
      if (Array.isArray(parsed)) {
        drawnSlips = [...new Set(parsed.filter((n) => Number.isInteger(n) && n >= 0 && n < SLIPS.length))];
      }
    } catch (_) { /* storage can be unavailable in private mode */ }
    let drawingSlip = false;

    const saveSlips = () => {
      try { localStorage.setItem(SLIP_KEY, JSON.stringify(drawnSlips)); } catch (_) {}
    };

    const paintSlip = (index) => {
      const slip = SLIPS[index];
      slipNo.textContent = `NO. ${String(index + 1).padStart(2, '0')}`;
      slipYi.textContent = slip.yi;
      slipJi.textContent = slip.ji;
      slipText.textContent = slip.text;
      slipEmpty.hidden = true;
      slipContent.hidden = false;
      slipCard.classList.remove('is-empty', 'is-revealed');
      void slipCard.offsetWidth;
      slipCard.classList.add('is-revealed');
    };

    const paintSlipStats = () => {
      const count = drawnSlips.length;
      slipCount.textContent = count >= SLIPS.length
        ? '20 / 20 · 全部抽完啦，再抽一轮'
        : `已抽 ${count} / ${SLIPS.length} 张`;
      slipProgressBar.style.width = `${Math.round((count / SLIPS.length) * 100)}%`;
      slipDraw.textContent = count >= SLIPS.length ? '再抽一轮' : '抽一张';
    };

    const drawSlip = () => {
      if (drawingSlip) return;
      drawingSlip = true;
      slipDraw.disabled = true;
      slipJar.disabled = true;
      slipJar.classList.remove('is-shaking');
      void slipJar.offsetWidth;
      slipJar.classList.add('is-shaking');
      slipCard.classList.remove('is-revealed');

      const finish = () => {
        if (drawnSlips.length >= SLIPS.length) {
          drawnSlips = [];
          saveSlips();
        }
        let candidates = SLIPS.map((_, i) => i).filter((i) => !drawnSlips.includes(i));
        const lastDrawn = drawnSlips[drawnSlips.length - 1];
        if (candidates.length > 1) candidates = candidates.filter((i) => i !== lastDrawn);
        const index = candidates[Math.floor(Math.random() * candidates.length)];
        drawnSlips.push(index);
        saveSlips();
        paintSlip(index);
        paintSlipStats();
        drawingSlip = false;
        slipDraw.disabled = false;
        slipJar.disabled = false;
        slipJar.classList.remove('is-shaking');
      };
      window.setTimeout(finish, prefersReducedMotion ? 40 : 420);
    };

    if (drawnSlips.length > 0) paintSlip(drawnSlips[drawnSlips.length - 1]);
    paintSlipStats();
    slipDraw.addEventListener('click', drawSlip);
    slipJar.addEventListener('click', drawSlip);
  }

  /* ------------------------------------------------------------------------
     Wish — blow out the "2" and "0" candles (tap or optional microphone puff)
     ------------------------------------------------------------------------ */
  const wishStage = $('#wishStage');
  const cakeScene = $('#cakeScene');
  const candles = $$('.candle');
  const wishStatus = $('#wishStatus');
  const wishReveal = $('#wishReveal');
  const micBlow = $('#micBlow');
  const wishReset = $('#wishReset');

  if (wishStage && cakeScene && candles.length && wishStatus && wishReveal && micBlow && wishReset) {
    const defaultWishText = wishStatus.textContent;
    const micSupported = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (window.AudioContext || window.webkitAudioContext));
    let mic = { stream: null, ctx: null, analyser: null, raf: 0, timeout: 0, listening: false };

    if (!micSupported) micBlow.hidden = true;

    const allCandlesOut = () => candles.every((candle) => candle.classList.contains('is-out'));

    const stopMic = (message, silent = false) => {
      if (mic.raf) cancelAnimationFrame(mic.raf);
      if (mic.timeout) clearTimeout(mic.timeout);
      if (mic.stream) mic.stream.getTracks().forEach((track) => track.stop());
      if (mic.ctx) { try { mic.ctx.close(); } catch (_) {} }
      mic = { stream: null, ctx: null, analyser: null, raf: 0, timeout: 0, listening: false };
      micBlow.classList.remove('is-listening');
      micBlow.textContent = '用麦克风吹一下';
      if (message && !silent) wishStatus.textContent = message;
    };

    const spawnSparks = () => {
      if (prefersReducedMotion) return;
      const colors = ['#ffd36a', '#ff9d32', '#f1b6c6', '#bba8ff', '#fff3df', '#e9a44d'];
      for (let i = 0; i < 26; i += 1) {
        const spark = document.createElement('i');
        spark.className = 'spark';
        const angle = Math.random() * Math.PI * 2;
        const distance = 70 + Math.random() * 150;
        spark.style.setProperty('--dx', `${(Math.cos(angle) * distance).toFixed(1)}px`);
        spark.style.setProperty('--dy', `${(Math.sin(angle) * distance - 20).toFixed(1)}px`);
        const size = 3 + Math.random() * 4;
        spark.style.width = `${size.toFixed(1)}px`;
        spark.style.height = `${size.toFixed(1)}px`;
        spark.style.background = colors[i % colors.length];
        spark.style.animationDelay = `${(Math.random() * 0.18).toFixed(2)}s`;
        spark.style.animationDuration = `${(1.25 + Math.random() * 0.5).toFixed(2)}s`;
        cakeScene.appendChild(spark);
        window.setTimeout(() => spark.remove(), 2300);
      }
    };

    const completeWish = () => {
      if (wishStage.classList.contains('is-wished')) return;
      wishStage.classList.add('is-wished');
      stopMic('', true);
      wishStatus.hidden = true;
      wishReveal.hidden = false;
      micBlow.hidden = true;
      wishReset.hidden = false;
      spawnSparks();
    };

    const resetWish = () => {
      if (mic.listening) stopMic('', true);
      cakeScene.querySelectorAll('.spark').forEach((spark) => spark.remove());
      wishStage.classList.remove('is-wished');
      candles.forEach((candle) => {
        candle.classList.remove('is-out');
        candle.setAttribute('aria-pressed', 'false');
      });
      wishStatus.hidden = false;
      wishStatus.textContent = defaultWishText;
      wishReveal.hidden = true;
      micBlow.hidden = !micSupported;
      wishReset.hidden = true;
      micBlow.classList.remove('is-listening');
      micBlow.textContent = '用麦克风吹一下';
    };

    candles.forEach((candle) => {
      candle.addEventListener('click', () => {
        if (wishStage.classList.contains('is-wished') || candle.classList.contains('is-out')) return;
        candle.classList.add('is-out');
        candle.setAttribute('aria-pressed', 'true');
        if (allCandlesOut()) {
          completeWish();
        } else {
          const left = candles.filter((c) => !c.classList.contains('is-out')).length;
          wishStatus.textContent = `还有 ${left} 支蜡烛，轻轻再吹一下～`;
        }
      });
    });

    wishReset.addEventListener('click', resetWish);

    const startMic = async () => {
      if (mic.listening || wishStage.classList.contains('is-wished')) return;
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      let ac = null;
      if (AudioCtor) {
        try { ac = new AudioCtor(); } catch (_) {}
        if (ac && ac.state === 'suspended') {
          try { await ac.resume(); } catch (_) {}
        }
      }
      try {
        wishStatus.textContent = '正在准备麦克风…';
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
        if (!ac) {
          stream.getTracks().forEach((track) => track.stop());
          wishStatus.textContent = '这个环境用不了麦克风，直接点蜡烛许愿吧。';
          return;
        }
        const source = ac.createMediaStreamSource(stream);
        const analyser = ac.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        mic = { stream, ctx: ac, analyser, raf: 0, timeout: 0, listening: true };
        micBlow.classList.add('is-listening');
        micBlow.textContent = '正在听… 点此停止';
        wishStatus.textContent = '对着手机下方轻轻吹一口气吧～';

        const data = new Float32Array(analyser.fftSize);
        let loudFrames = 0;
        const listen = () => {
          if (!mic.listening) return;
          analyser.getFloatTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
          const rms = Math.sqrt(sum / data.length);
          if (rms > 0.085) loudFrames += 1;
          else loudFrames = Math.max(0, loudFrames - 1);

          if (loudFrames >= 4) {
            stopMic('', true);
            candles.forEach((candle) => {
              candle.classList.add('is-out');
              candle.setAttribute('aria-pressed', 'true');
            });
            completeWish();
            return;
          }
          mic.raf = requestAnimationFrame(listen);
        };
        mic.raf = requestAnimationFrame(listen);
        mic.timeout = window.setTimeout(() => {
          if (mic.listening) stopMic('没听到吹气声，也可以直接点蜡烛许愿。');
        }, 12000);
      } catch (error) {
        if (ac) { try { ac.close(); } catch (_) {} }
        stopMic('没有拿到麦克风权限，直接点蜡烛许愿吧。');
      }
    };

    micBlow.addEventListener('click', () => {
      if (mic.listening) stopMic('停止聆听。也可以直接点蜡烛许愿。');
      else startMic();
    });
    window.addEventListener('pagehide', () => { if (mic.listening) stopMic('', true); });
  }

  /* ------------------------------------------------------------------------
     Time capsule — a note for her 30-year-old self, kept only on this device
     ------------------------------------------------------------------------ */
  const capsuleToggle = $('#capsuleToggle');
  const capsulePanel = $('#capsulePanel');
  const capsuleText = $('#capsuleText');
  const capsuleSave = $('#capsuleSave');
  const capsuleNote = $('#capsuleNote');
  const capsuleSaved = $('#capsuleSaved');
  const capsuleSavedText = $('#capsuleSavedText');
  const capsuleSavedKicker = $('.capsule-saved-kicker', capsuleSaved);
  const capsuleEdit = $('#capsuleEdit');

  if (capsuleToggle && capsulePanel && capsuleText && capsuleSave && capsuleSaved) {
    const CAPSULE_KEY = 'bday20:capsule:v1';
    const capsuleActions = $('.capsule-actions', capsulePanel);
    const normalNote = capsuleNote ? capsuleNote.textContent : '';
    let savedCapsule = null;
    try {
      const parsed = JSON.parse(localStorage.getItem(CAPSULE_KEY) || 'null');
      if (parsed && typeof parsed.text === 'string' && parsed.text.trim()) savedCapsule = parsed;
    } catch (_) {}

    const paintSaved = (data, stored = true) => {
      if (!capsuleSavedKicker) return;
      capsuleSavedKicker.textContent = stored ? `SEALED · ${data.date}` : `SEALED · ${data.date} · 未写入浏览器缓存，可截图留念`;
      capsuleSavedText.textContent = data.text;
      capsuleText.hidden = true;
      capsuleActions.hidden = true;
      capsuleSaved.hidden = false;
    };

    const paintEditor = () => {
      capsuleSaved.hidden = true;
      capsuleText.hidden = false;
      capsuleActions.hidden = false;
      capsuleNote.textContent = normalNote;
      capsuleText.focus({ preventScroll: true });
    };

    if (savedCapsule) {
      capsuleText.value = savedCapsule.text;
      paintSaved(savedCapsule);
    }

    capsuleToggle.addEventListener('click', () => {
      const expanded = capsuleToggle.getAttribute('aria-expanded') === 'true';
      capsuleToggle.setAttribute('aria-expanded', String(!expanded));
      capsulePanel.hidden = expanded;
      if (!expanded && savedCapsule) paintSaved(savedCapsule);
    });

    capsuleSave.addEventListener('click', () => {
      const text = capsuleText.value.trim();
      if (!text) {
        capsuleNote.textContent = '先写下一句话，再把它封存起来。';
        capsuleText.focus();
        return;
      }
      const now = new Date();
      const date = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
      savedCapsule = { text, date };
      let stored = true;
      try { localStorage.setItem(CAPSULE_KEY, JSON.stringify(savedCapsule)); } catch (_) { stored = false; }
      paintSaved(savedCapsule, stored);
    });

    if (capsuleEdit) {
      capsuleEdit.addEventListener('click', () => {
        capsuleText.value = savedCapsule ? savedCapsule.text : '';
        paintEditor();
      });
    }
  }
  /* ------------------------------------------------------------------------
     Birthday keepsake — render a personalized card locally and offer the
     native share sheet on phones, with a download fallback.
     ------------------------------------------------------------------------ */
  const saveKeepsake = $('#saveKeepsake');
  const keepsakeNote = $('#keepsakeNote');
  if (saveKeepsake && keepsakeNote) {
    const makeKeepsakeBlob = async () => {
      if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready; } catch (_) {}
      }
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas-unavailable');

      const roundedRect = (x, y, w, h, r) => {
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
        else ctx.rect(x, y, w, h);
      };
      ctx.fillStyle = '#f3e8d8';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(217, 90, 48, 0.09)';
      ctx.beginPath(); ctx.arc(970, 120, 180, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(95, 1260, 145, 0, Math.PI * 2); ctx.fill();

      roundedRect(48, 48, 984, 1254, 28);
      ctx.fillStyle = '#fffaf1'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#d8c4aa'; ctx.stroke();
      ctx.strokeStyle = 'rgba(217, 90, 48, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(112, 192); ctx.lineTo(968, 192); ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#8a7667';
      ctx.font = '600 22px Arial, sans-serif';
      ctx.fillText('BIRTHDAY ISSUE  ·  VOL. 20', 540, 132);
      ctx.fillStyle = '#d95a30';
      ctx.font = '700 92px serif';
      ctx.fillText('二十岁', 540, 330);
      ctx.fillStyle = '#4d3e32';
      ctx.font = '500 46px serif';
      ctx.fillText('生日快乐', 540, 404);

      const name = guestName ? '送给 ' + guestName : '送给今天的主角';
      ctx.fillStyle = '#8a7667';
      ctx.font = '400 30px serif';
      ctx.fillText(name, 540, 486);

      ctx.fillStyle = '#d95a30';
      ctx.beginPath(); ctx.arc(540, 594, 46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fffaf1';
      ctx.font = '700 38px Georgia, serif';
      ctx.fillText('20', 540, 607);

      ctx.fillStyle = '#8a7667';
      ctx.font = '600 20px Arial, sans-serif';
      ctx.fillText('写给未来的你', 540, 710);
      ctx.strokeStyle = 'rgba(139, 117, 102, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(230, 738); ctx.lineTo(850, 738); ctx.stroke();

      const capsule = $('#capsuleText');
      const savedText = $('#capsuleSavedText');
      const message = (capsule && !capsule.hidden && capsule.value.trim()) ||
        (savedText && savedText.textContent.trim()) ||
        '愿你多出一些好时光，常青，也常安。';
      const maxWidth = 770;
      const maxLines = 9;
      let fontSize = 34;
      let lines = [];
      const getLines = (size) => {
        ctx.font = size + 'px serif';
        const output = [];
        String(message).split(/\n/).forEach((paragraph) => {
          let line = '';
          Array.from(paragraph).forEach((char) => {
            if (line && ctx.measureText(line + char).width > maxWidth) {
              output.push(line);
              line = char;
            } else {
              line += char;
            }
          });
          if (line) output.push(line);
        });
        return output;
      };
      lines = getLines(fontSize);
      while (lines.length > maxLines && fontSize > 26) {
        fontSize -= 2;
        lines = getLines(fontSize);
      }
      if (lines.length > maxLines) {
        lines = lines.slice(0, maxLines);
        lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
      }
      ctx.font = fontSize + 'px serif';
      ctx.fillStyle = '#4d3e32';
      const lineHeight = fontSize * 1.65;
      const firstY = 800;
      lines.forEach((line, index) => ctx.fillText(line, 540, firstY + index * lineHeight, maxWidth));

      const issueDate = ($('#cover .hero-date strong') || {}).textContent || '2026.12.26';
      ctx.fillStyle = '#8a7667';
      ctx.font = '500 22px Arial, sans-serif';
      ctx.fillText(issueDate.trim(), 540, 1164);
      ctx.fillStyle = '#4d3e32';
      ctx.font = '400 24px serif';
      ctx.fillText('故事还长，我们慢慢写。', 540, 1226);

      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('canvas-export-failed')), 'image/png');
      });
    };

    saveKeepsake.addEventListener('click', async () => {
      saveKeepsake.disabled = true;
      keepsakeNote.textContent = '正在生成纪念卡…';
      try {
        const blob = await makeKeepsakeBlob();
        const file = new File([blob], '二十岁生日纪念卡.png', { type: 'image/png' });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: '二十岁生日纪念卡',
            text: '把今天的祝福收好。',
          });
          keepsakeNote.textContent = '纪念卡已准备好，可以在分享菜单里保存图片。';
        } else {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = file.name;
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 60000);
          keepsakeNote.textContent = '纪念卡已生成；如果没有自动保存，请长按图片或再点一次保存。';
        }
      } catch (error) {
        if (error && error.name === 'AbortError') {
          keepsakeNote.textContent = '已取消保存；你可以随时再生成纪念卡。';
        } else {
          console.warn('Keepsake card unavailable:', error);
          keepsakeNote.textContent = '这台设备暂时无法生成图片，请试试更新浏览器后再保存。';
        }
      } finally {
        saveKeepsake.disabled = false;
      }
    });
  }

})();
