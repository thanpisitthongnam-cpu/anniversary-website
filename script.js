/**
 * Anniversary Website
 * - Password gate
 * - Scene transitions
 * - Background music player
 * - Photo lightbox
 * - Ambient hearts / surprise hearts
 */
(() => {
  'use strict';

  // --------------------------------------------------
  // Config
  // --------------------------------------------------
  const PASSCODE = '1009';

  // --------------------------------------------------
  // Elements
  // --------------------------------------------------
  const scenes = Array.from(document.querySelectorAll('.scene[data-scene]'));
  const lockForm = document.getElementById('lockForm');
  const passcodeInput = document.getElementById('passcodeInput');
  const lockError = document.getElementById('lockError');
  const peekBtn = document.getElementById('peekBtn');
  const toLetterBtn = document.getElementById('toLetterBtn');
  const toMemoriesBtn = document.getElementById('toMemoriesBtn');
  const toSurpriseBtn = document.getElementById('toSurpriseBtn');
  const replayBtn = document.getElementById('replayBtn');

  // Music
  const musicPlayer = document.getElementById('musicPlayer');
  const musicToggle = document.getElementById('musicToggle');
  const bgMusic = document.getElementById('bgMusic');
  const volumeSlider = document.getElementById('volumeSlider');
  const musicStatus = document.getElementById('musicStatus');

  // Lightbox
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxClose = document.getElementById('lightboxClose');
  const lightboxBackdrop = document.getElementById('lightboxBackdrop');

  // Hearts
  const heartParticles = document.getElementById('heartParticles');
  const floatingHeartsLayer = document.getElementById('floatingHeartsLayer');

  // --------------------------------------------------
  // State
  // --------------------------------------------------
  let currentScene = 'lock';
  let isTransitioning = false;
  let musicReady = false;
  let musicErrorMessage = '';
  let surpriseHeartsTimer = null;
  let ambientHeartsTimer = null;
  let lastFocusedBeforeLightbox = null;

  // --------------------------------------------------
  // Utilities
  // --------------------------------------------------
  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function setStatus(message) {
    musicStatus.textContent = message || '';
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  // --------------------------------------------------
  // Scene navigation
  // --------------------------------------------------
  function getScene(name) {
    return scenes.find(s => s.dataset.scene === name);
  }

  function showScene(name, options) {
    const opts = options || {};
    const next = getScene(name);
    const current = getScene(currentScene);
    if (!next || isTransitioning) return;
    if (next === current) return;

    isTransitioning = true;

    const reduce = prefersReducedMotion();
    const outDuration = reduce ? 0 : 260;
    const inDelay = reduce ? 0 : 30;

    function activateNext() {
      scenes.forEach(s => {
        s.classList.remove('active', 'visible', 'fading-out');
      });
      next.classList.add('active');
      // force reflow so transition applies
      void next.offsetWidth;
      next.classList.add('visible');
      currentScene = name;
      isTransitioning = false;

      // Scene-specific hooks
      onSceneEnter(name);

      // Move focus to the scene heading for accessibility (without jumping)
      if (!opts.silentFocus) {
        const focusTarget = next.querySelector('h1, h2, button, [tabindex]');
        if (focusTarget) {
          focusTarget.focus({ preventScroll: true });
        }
      }

      // Keep the page aligned nicely on small screens
      if (!opts.preserveScroll) {
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      }
    }

    if (current) {
      current.classList.add('fading-out');
      current.classList.remove('visible');
      window.setTimeout(() => {
        activateNext();
      }, outDuration + inDelay);
    } else {
      activateNext();
    }
  }

  function onSceneEnter(name) {
    if (name === 'surprise') {
      startSurpriseHearts();
    } else {
      stopSurpriseHearts();
    }
  }

  // --------------------------------------------------
  // Password
  // --------------------------------------------------
  function normalizePasscode(value) {
    return String(value || '').trim();
  }

  function showLockError(message) {
    lockError.textContent = message;
    passcodeInput.classList.remove('shake');
    // restart shake animation
    void passcodeInput.offsetWidth;
    passcodeInput.classList.add('shake');
  }

  function clearLockError() {
    lockError.textContent = '';
    passcodeInput.classList.remove('shake');
  }

  function handleUnlock(event) {
    event.preventDefault();
    const value = normalizePasscode(passcodeInput.value);

    if (!value) {
      showLockError('ลองใส่รหัสก่อนนะ 😊');
      passcodeInput.focus();
      return;
    }

    if (value === PASSCODE) {
      clearLockError();
      unlockSite();
      return;
    }

    showLockError('รหัสยังไม่ถูกนะ ลองใหม่อีกครั้งน้า');
    passcodeInput.focus();
    passcodeInput.select();
  }

  function unlockSite() {
    // Show music player (accessible on every section after unlocking)
    revealMusicPlayer();
    showScene('welcome');
  }

  // Peek password
  function togglePeek() {
    const isHidden = passcodeInput.type === 'password';
    passcodeInput.type = isHidden ? 'text' : 'password';
    peekBtn.setAttribute('aria-pressed', String(isHidden));
    peekBtn.setAttribute('aria-label', isHidden ? 'ซ่อนรหัส' : 'แสดงรหัส');
    passcodeInput.focus({ preventScroll: true });
  }

  // --------------------------------------------------
  // Music player
  // --------------------------------------------------
  function revealMusicPlayer() {
    musicPlayer.classList.add('show');
    // animate in
    requestAnimationFrame(() => {
      musicPlayer.classList.add('visible');
    });
  }

  function setVolumeFromSlider() {
    const value = clamp(Number(volumeSlider.value) / 100, 0, 1);
    bgMusic.volume = value;
    volumeSlider.style.setProperty('--vol', (value * 100) + '%');
  }

  function syncMusicUI() {
    const playing = !bgMusic.paused && !bgMusic.ended;
    musicPlayer.classList.toggle('playing', playing);
    musicToggle.setAttribute('aria-pressed', String(playing));
    musicToggle.setAttribute('aria-label', playing ? 'หยุดเพลง' : 'เล่นเพลง');
  }

  function friendlyAudioError() {
    // Map common media errors to a friendly message.
    const err = bgMusic.error;
    if (!err) return 'ยังเปิดเพลงไม่ได้ในตอนนี้ ลองใหม่อีกครั้งนะ';
    // MEDIA_ERR_SRC_NOT_SUPPORTED (4) or MEDIA_ERR_NETWORK (2) often happen when file missing
    if (err.code === 4 || err.code === 2) {
      return 'ยังไม่พบไฟล์เพลง ฝากใส่ไฟล์เพลงไว้ที่ public/music/rak-raek-phop.mp3 นะ';
    }
    return 'ยังเปิดเพลงไม่ได้ในตอนนี้ ลองตรวจสอบไฟล์เพลงอีกครั้งนะ';
  }

  async function toggleMusic() {
    // User-initiated action: allowed to play.
    if (bgMusic.paused || bgMusic.ended) {
      setStatus('');
      try {
        const playPromise = bgMusic.play();
        if (playPromise && typeof playPromise.then === 'function') {
          await playPromise;
        }
        musicErrorMessage = '';
        syncMusicUI();
      } catch (e) {
        // If the file is missing or browser blocks it, show a friendly message.
        musicErrorMessage = friendlyAudioError();
        setStatus(musicErrorMessage);
        syncMusicUI();
      }
    } else {
      bgMusic.pause();
      syncMusicUI();
    }
  }

  function handleMusicError() {
    // Don't break the site; show a friendly message.
    musicErrorMessage = friendlyAudioError();
    // Only show the message if the user tried to play / interact or if it's visible.
    setStatus(musicErrorMessage);
    syncMusicUI();
  }

  function handleMusicCanPlay() {
    // Clear file-missing style error once it can actually play.
    if (musicErrorMessage && musicErrorMessage.indexOf('ยังไม่พบไฟล์เพลง') !== -1) {
      musicErrorMessage = '';
      setStatus('');
    }
  }

  // --------------------------------------------------
  // Lightbox
  // --------------------------------------------------
  const lightboxPrev = document.getElementById('lightboxPrev');
  const lightboxNext = document.getElementById('lightboxNext');
  const lightboxCounter = document.getElementById('lightboxCounter');
  let galleryItems = [];
  let currentLightboxIndex = 0;

  function collectGalleryItems() {
    galleryItems = Array.from(document.querySelectorAll('[data-lightbox]')).map((btn) => {
      const img = btn.querySelector('img');
      return {
        src: btn.getAttribute('data-lightbox') || '',
        caption: btn.getAttribute('data-caption') || '',
        alt: (img && img.getAttribute('alt')) || btn.getAttribute('data-caption') || 'รูปความทรงจำ'
      };
    }).filter(item => item.src);
  }

  function renderLightboxItem(index) {
    if (!galleryItems.length) return;
    const total = galleryItems.length;
    currentLightboxIndex = (index + total) % total;
    const item = galleryItems[currentLightboxIndex];
    lightboxImg.src = item.src;
    lightboxImg.alt = item.alt || item.caption || 'รูปความทรงจำ';
    lightboxCaption.textContent = item.caption || '';
    if (lightboxCounter) {
      lightboxCounter.textContent = (currentLightboxIndex + 1) + ' / ' + total;
    }
  }

  function openLightbox(index) {
    collectGalleryItems();
    if (!galleryItems.length) return;
    lastFocusedBeforeLightbox = document.activeElement;
    renderLightboxItem(index);
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    window.requestAnimationFrame(() => {
      lightboxClose.focus({ preventScroll: true });
    });
  }

  function closeLightbox() {
    if (!lightbox.classList.contains('open')) return;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    const imgToClear = lightboxImg;
    const src = imgToClear.getAttribute('src');
    window.setTimeout(() => {
      if (imgToClear.getAttribute('src') === src) {
        imgToClear.removeAttribute('src');
        imgToClear.alt = '';
      }
    }, 150);

    if (lastFocusedBeforeLightbox && typeof lastFocusedBeforeLightbox.focus === 'function') {
      lastFocusedBeforeLightbox.focus({ preventScroll: true });
    }
  }

  function stepLightbox(direction) {
    if (!lightbox.classList.contains('open')) return;
    renderLightboxItem(currentLightboxIndex + direction);
  }

  function handleGalleryClick(event) {
    const btn = event.target.closest('[data-lightbox]');
    if (!btn) return;
    event.preventDefault();
    collectGalleryItems();
    const src = btn.getAttribute('data-lightbox');
    const index = galleryItems.findIndex(item => item.src === src);
    openLightbox(index >= 0 ? index : 0);
  }

  // --------------------------------------------------
  // Ambient hearts (subtle)
  // --------------------------------------------------
  function spawnAmbientHeart() {
    if (!heartParticles) return;
    if (prefersReducedMotion()) return;
    // Keep it subtle: limit total hearts
    if (heartParticles.childElementCount > 14) return;

    const heart = document.createElement('span');
    heart.className = 'ambient-heart';
    heart.textContent = Math.random() > 0.45 ? '♡' : '❤';

    const size = 10 + Math.random() * 14;
    const left = Math.random() * 100;
    const duration = 10 + Math.random() * 8;
    const drift = (Math.random() - 0.5) * 70;
    const rot = (Math.random() - 0.5) * 50;
    const opacity = 0.18 + Math.random() * 0.2;

    heart.style.left = left + 'vw';
    heart.style.fontSize = size + 'px';
    heart.style.animationDuration = duration + 's';
    heart.style.setProperty('--heart-drift', drift.toFixed(1) + 'px');
    heart.style.setProperty('--heart-rot', rot.toFixed(1) + 'deg');
    heart.style.setProperty('--heart-opacity', opacity.toFixed(2));

    heartParticles.appendChild(heart);

    window.setTimeout(() => {
      heart.remove();
    }, duration * 1000);
  }

  function startAmbientHearts() {
    if (ambientHeartsTimer) return;
    // A few initial hearts
    for (let i = 0; i < 4; i++) {
      window.setTimeout(spawnAmbientHeart, i * 700);
    }
    ambientHeartsTimer = window.setInterval(spawnAmbientHeart, 1800);
  }

  // --------------------------------------------------
  // Surprise hearts
  // --------------------------------------------------
  function spawnSurpriseHeart() {
    if (!floatingHeartsLayer) return;
    if (prefersReducedMotion()) return;
    if (floatingHeartsLayer.childElementCount > 18) return;

    const el = document.createElement('span');
    el.className = 'surprise-float-heart';
    const hearts = ['❤', '♡', '♥'];
    el.textContent = hearts[Math.floor(Math.random() * hearts.length)];

    const size = 14 + Math.random() * 20;
    const left = 8 + Math.random() * 84;
    const duration = 5.5 + Math.random() * 4.5;
    const drift = (Math.random() - 0.5) * 80;
    const rot = (Math.random() - 0.5) * 50;
    const opacity = 0.35 + Math.random() * 0.35;
    const scale = 0.85 + Math.random() * 0.5;

    el.style.left = left + '%';
    el.style.fontSize = size + 'px';
    el.style.animationDuration = duration + 's';
    el.style.setProperty('--hd', drift.toFixed(1) + 'px');
    el.style.setProperty('--hr', rot.toFixed(1) + 'deg');
    el.style.setProperty('--ho', opacity.toFixed(2));
    el.style.setProperty('--hs', scale.toFixed(2));

    floatingHeartsLayer.appendChild(el);

    window.setTimeout(() => {
      el.remove();
    }, duration * 1000);
  }

  function startSurpriseHearts() {
    if (surpriseHeartsTimer) return;
    // Small initial burst
    for (let i = 0; i < 8; i++) {
      window.setTimeout(spawnSurpriseHeart, i * 220);
    }
    surpriseHeartsTimer = window.setInterval(spawnSurpriseHeart, 700);
  }

  function stopSurpriseHearts() {
    if (surpriseHeartsTimer) {
      window.clearInterval(surpriseHeartsTimer);
      surpriseHeartsTimer = null;
    }
  }

  // --------------------------------------------------
  // Events
  // --------------------------------------------------
  function bindEvents() {
    // Lock
    lockForm.addEventListener('submit', handleUnlock);
    passcodeInput.addEventListener('input', clearLockError);
    peekBtn.addEventListener('click', togglePeek);

    // Navigation
    toLetterBtn.addEventListener('click', () => showScene('letter'));
    toMemoriesBtn.addEventListener('click', () => showScene('memories'));
    toSurpriseBtn.addEventListener('click', () => showScene('surprise'));
    replayBtn.addEventListener('click', () => showScene('welcome'));

    // Music
    musicToggle.addEventListener('click', toggleMusic);
    volumeSlider.addEventListener('input', setVolumeFromSlider);
    bgMusic.addEventListener('play', syncMusicUI);
    bgMusic.addEventListener('pause', syncMusicUI);
    bgMusic.addEventListener('ended', syncMusicUI);
    bgMusic.addEventListener('error', handleMusicError);
    bgMusic.addEventListener('canplay', handleMusicCanPlay);

    // Gallery lightbox
    const scrapbook = document.getElementById('scrapbook');
    if (scrapbook) {
      scrapbook.addEventListener('click', handleGalleryClick);
    }
    lightboxClose.addEventListener('click', closeLightbox);
    lightboxBackdrop.addEventListener('click', closeLightbox);
    if (lightboxPrev) lightboxPrev.addEventListener('click', () => stepLightbox(-1));
    if (lightboxNext) lightboxNext.addEventListener('click', () => stepLightbox(1));

    // Keyboard support
    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepLightbox(1);
      }
    });

    // Prevent image drag ghosting in gallery
    document.querySelectorAll('.photo-frame img').forEach(img => {
      img.addEventListener('dragstart', (e) => e.preventDefault());
    });
  }

  // --------------------------------------------------
  // Init
  // --------------------------------------------------
  function init() {
    // Ensure only lock scene is visible at start
    scenes.forEach(s => {
      s.classList.remove('active', 'visible', 'fading-out');
    });
    const lock = getScene('lock');
    lock.classList.add('active');
    // Fade in lock screen
    requestAnimationFrame(() => {
      lock.classList.add('visible');
    });

    // Audio defaults
    bgMusic.volume = 0.7;
    setVolumeFromSlider();
    syncMusicUI();

    bindEvents();
    startAmbientHearts();

    // If user arrives and file is clearly missing later, we only show message on interaction.
    // But we can also listen for a load error triggered by preload metadata attempts in some browsers.
    // We set preload="none" so it won't fetch until play.

    // Focus passcode for convenience on desktop
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      window.setTimeout(() => {
        if (currentScene === 'lock') passcodeInput.focus({ preventScroll: true });
      }, 350);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
