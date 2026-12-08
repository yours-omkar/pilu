(() => {
  // Add your tracks inside the /music folder (next to /Images) and list them here.
  // Single track loops continuously; multiple tracks play in order and loop back to the start.
  const MUSIC_TRACKS = [
    { title: 'Track 1', src: './music/music.mp3' }
    // { title: 'Track 2', src: './music/song2.mp3' },
    // { title: 'Track 3', src: './music/song3.mp3' }
  ];

  const deck = document.getElementById('deck');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const hud = document.getElementById('hud');
  const progressBar = document.getElementById('progressBar');
  const hudChapter = document.getElementById('hudChapter');
  const peekBtn = document.getElementById('peekBtn');
  const unpeekBtn = document.getElementById('unpeekBtn');
  const tapHintBtn = document.getElementById('tapHintBtn');
  const soundBtn = document.getElementById('soundBtn');
  const soundLabel = document.getElementById('soundLabel');
  const startBtn = document.getElementById('startBtn');
  const bgMusic = document.getElementById('bgMusic');
  const musicToggleBtn = document.getElementById('musicToggleBtn');
  const musicNextBtn = document.getElementById('musicNextBtn');
  const musicPlayIcon = document.getElementById('musicPlayIcon');
  const musicPauseIcon = document.getElementById('musicPauseIcon');
  const musicLabel = document.getElementById('musicLabel');

  const TOTAL_CHAPTERS = 11;
  let currentIndex = 0; // 0 = cover, 1..11 = chapters
  let soundEnabled = false;
  let audioCtx = null;
  let confettiRunning = false;
  let trackIndex = 0;
  let musicPlaying = false;

  const answers = new Map();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function syncMusicUI(stateLabel) {
    if (!musicToggleBtn) return;
    musicToggleBtn.setAttribute('aria-pressed', String(musicPlaying));
    musicToggleBtn.setAttribute(
      'aria-label',
      musicPlaying ? `Pause ${MUSIC_TRACKS[trackIndex].title}` : `Play ${MUSIC_TRACKS[trackIndex].title}`
    );
    if (musicPlayIcon) musicPlayIcon.hidden = musicPlaying;
    if (musicPauseIcon) musicPauseIcon.hidden = !musicPlaying;
    if (musicLabel) {
      if (stateLabel) {
        musicLabel.textContent = stateLabel;
      } else {
        musicLabel.textContent = musicPlaying ? 'Pause' : 'Music';
      }
    }
  }

  function loadTrack(index, autoplay = false) {
    if (!bgMusic || MUSIC_TRACKS.length === 0) return;
    trackIndex = (index + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
    const track = MUSIC_TRACKS[trackIndex];
    bgMusic.src = track.src;
    bgMusic.loop = MUSIC_TRACKS.length === 1;
    if (autoplay) {
      playMusic();
    } else {
      syncMusicUI();
    }
  }

  function playMusic() {
    if (!bgMusic || MUSIC_TRACKS.length === 0) return;
    if (!bgMusic.getAttribute('src')) {
      loadTrack(trackIndex, false);
    }
    bgMusic.volume = 0.55;
    bgMusic.play().then(() => {
      musicPlaying = true;
      syncMusicUI();
    }).catch(() => {
      musicPlaying = false;
      syncMusicUI();
    });
  }

  function pauseMusic() {
    if (!bgMusic) return;
    bgMusic.pause();
    musicPlaying = false;
    syncMusicUI();
  }

  if (bgMusic) {
    loadTrack(0, false);

    bgMusic.addEventListener('ended', () => {
      if (MUSIC_TRACKS.length > 1) {
        loadTrack(trackIndex + 1, true);
      } else {
        bgMusic.currentTime = 0;
        playMusic();
      }
    });

    bgMusic.addEventListener('error', () => {
      musicPlaying = false;
      syncMusicUI('No mp3');
    });
  }

  if (musicToggleBtn) {
    musicToggleBtn.addEventListener('click', () => {
      if (musicPlaying) pauseMusic();
      else playMusic();
    });
  }

  if (musicNextBtn) {
    musicNextBtn.addEventListener('click', () => {
      if (MUSIC_TRACKS.length > 1) {
        loadTrack(trackIndex + 1, true);
      } else if (bgMusic) {
        bgMusic.currentTime = 0;
        playMusic();
      }
    });
  }

  // Gentle Web Audio chime synthesizer (zero external audio files needed)
  function ensureAudio() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playNote(freq, delay = 0, duration = 0.55, gainPeak = 0.045) {
    if (!soundEnabled || !audioCtx) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function playChime(type) {
    if (!soundEnabled) return;
    ensureAudio();
    if (type === 'step') {
      playNote(523.25, 0, 0.45, 0.035); // C5
      playNote(659.25, 0.08, 0.55, 0.03); // E5
    } else if (type === 'choice') {
      playNote(587.33, 0, 0.4, 0.032); // D5
      playNote(783.99, 0.07, 0.5, 0.028); // G5
    } else if (type === 'yes') {
      [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, idx) => {
        playNote(f, idx * 0.11, 1.1, 0.045);
      });
    }
  }

  // Build 11 chapter segments in top HUD
  const segments = [];
  for (let i = 1; i <= TOTAL_CHAPTERS; i += 1) {
    const seg = document.createElement('button');
    seg.type = 'button';
    seg.className = 'hud__seg';
    seg.setAttribute('aria-label', `Jump to chapter ${i}`);
    seg.dataset.chapter = String(i);
    seg.addEventListener('click', () => goTo(i));
    progressBar.appendChild(seg);
    segments.push(seg);
  }

  function preloadAround(index) {
    [index, index + 1, index + 2].forEach((i) => {
      const target = slides[i];
      if (!target) return;
      const img = target.querySelector('img[src]');
      if (img && !img.complete) {
        const pre = new Image();
        pre.src = img.getAttribute('src');
      }
    });
  }

  function setPeek(active) {
    const slide = slides[currentIndex];
    const hasImage = slide && slide.dataset.hasImage === 'true';
    const isRevealed = slide && slide.classList.contains('is-revealed');
    const nextState = Boolean(active && hasImage && isRevealed);
    deck.classList.toggle('is-peeking', nextState);
    peekBtn.setAttribute('aria-pressed', String(nextState));
  }

  function revealSlide(slide) {
    if (!slide || slide.dataset.hasImage !== 'true') return;
    if (slide.classList.contains('is-revealed')) return;
    slide.classList.add('is-revealed');
    updateHud();
    playChime('choice');
  }

  function updateHud() {
    if (currentIndex === 0) {
      hud.hidden = true;
      if (tapHintBtn) tapHintBtn.hidden = true;
      setPeek(false);
      return;
    }
    hud.hidden = false;
    hudChapter.textContent = `Chapter ${currentIndex} of ${TOTAL_CHAPTERS}`;

    segments.forEach((seg, idx) => {
      const chapterNum = idx + 1;
      if (chapterNum < currentIndex) seg.dataset.state = 'done';
      else if (chapterNum === currentIndex) seg.dataset.state = 'active';
      else seg.dataset.state = 'upcoming';
    });

    const activeSlide = slides[currentIndex];
    const hasImage = activeSlide.dataset.hasImage === 'true';
    const isRevealed = activeSlide.classList.contains('is-revealed');

    if (tapHintBtn) {
      tapHintBtn.hidden = !(hasImage && !isRevealed);
    }
    peekBtn.hidden = !(hasImage && isRevealed);
    if (!hasImage || !isRevealed) setPeek(false);
  }

  function goTo(nextIndex) {
    const clamped = Math.max(0, Math.min(slides.length - 1, nextIndex));
    if (clamped === currentIndex) return;

    setPeek(false);
    currentIndex = clamped;

    slides.forEach((slide, idx) => {
      slide.classList.remove('is-revealed');
      slide.classList.toggle('is-active', idx === currentIndex);
      if (idx < currentIndex) slide.dataset.pos = 'before';
      else if (idx > currentIndex) slide.dataset.pos = 'after';
      else slide.dataset.pos = 'active';
    });

    // Reset sheet scroll position cleanly on mobile
    const activeSheet = slides[currentIndex].querySelector('.slide__sheet, .letter');
    if (activeSheet) activeSheet.scrollTop = 0;

    updateHud();
    preloadAround(currentIndex);
    playChime('step');
  }

  // Cover start button (enables gentle audio & starts background music if available)
  if (startBtn) {
    startBtn.addEventListener('click', () => {
      soundEnabled = true;
      soundBtn.setAttribute('aria-pressed', 'true');
      soundLabel.textContent = 'Sound on';
      ensureAudio();
      playMusic();
      goTo(1);
    });
  }

  soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.setAttribute('aria-pressed', String(soundEnabled));
    soundLabel.textContent = soundEnabled ? 'Sound on' : 'Sound off';
    if (soundEnabled) {
      ensureAudio();
      playChime('choice');
    }
  });

  peekBtn.addEventListener('click', () => {
    setPeek(!deck.classList.contains('is-peeking'));
  });

  unpeekBtn.addEventListener('click', () => setPeek(false));

  if (tapHintBtn) {
    tapHintBtn.addEventListener('click', () => {
      revealSlide(slides[currentIndex]);
    });
  }

  // Single tap on photo reveals the question card, or restores it from peek mode
  slides.forEach((slide) => {
    const media = slide.querySelector('.slide__media');
    if (media) {
      media.addEventListener('click', () => {
        if (slide !== slides[currentIndex]) return;
        if (deck.classList.contains('is-peeking')) {
          setPeek(false);
          return;
        }
        if (!slide.classList.contains('is-revealed')) {
          revealSlide(slide);
        }
      });
    }
  });

  // Slide navigation buttons
  document.querySelectorAll('[data-action="next"]').forEach((btn) => {
    btn.addEventListener('click', () => goTo(currentIndex + 1));
  });

  document.querySelectorAll('[data-action="prev"]').forEach((btn) => {
    btn.addEventListener('click', () => goTo(currentIndex - 1));
  });

  // Interactive questions on slides 1-9
  document.querySelectorAll('.prompt-box[data-question-id]').forEach((box) => {
    const qId = box.dataset.questionId;
    const replyEl = box.querySelector('.prompt-box__reply');
    const choices = Array.from(box.querySelectorAll('.choice-btn'));
    const nextBtn = box.closest('.slide__sheet')?.querySelector('.nav-btn--next');
    const chapterTitle = box.closest('.slide')?.querySelector('.slide__title')?.textContent?.trim() || '';

    choices.forEach((choice) => {
      choice.addEventListener('click', () => {
        choices.forEach((c) => c.classList.remove('is-selected'));
        choice.classList.add('is-selected');

        const reply = choice.dataset.reply || '';
        replyEl.textContent = reply;
        replyEl.classList.add('is-visible');

        answers.set(qId, {
          chapter: chapterTitle,
          choice: choice.textContent.trim()
        });

        if (nextBtn) {
          nextBtn.classList.add('nav-btn--pulse');
        }
        playChime('choice');
      });
    });
  });

  // Slide 10 — Multi-beat black screen confession
  const letterMoreBtn = document.getElementById('letterMoreBtn');
  const letterReadyBtn = document.getElementById('letterReadyBtn');
  const letterPromptText = document.getElementById('letterPromptText');
  const letterBeats = Array.from(document.querySelectorAll('.letter__beat'));
  let revealedBeats = 1;

  if (letterMoreBtn && letterReadyBtn) {
    letterMoreBtn.addEventListener('click', () => {
      revealedBeats += 1;
      const nextBeat = letterBeats[revealedBeats - 1];
      if (nextBeat) {
        nextBeat.hidden = false;
        nextBeat.classList.add('is-entering');
        nextBeat.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
        playChime('choice');
      }
      if (revealedBeats >= letterBeats.length) {
        letterMoreBtn.hidden = true;
        letterReadyBtn.hidden = false;
        letterPromptText.textContent = 'Ready for what I’ve been wanting to ask you?';
      }
    });

    letterReadyBtn.addEventListener('click', () => {
      goTo(11);
    });
  }

  // Slide 11 — Proposal interaction & celebration
  const yesBtn = document.getElementById('yesBtn');
  const teaseBtn = document.getElementById('teaseBtn');
  const proposalBox = document.getElementById('proposalBox');
  const proposalReply = document.getElementById('proposalReply');
  const celebrationCard = document.getElementById('celebrationCard');
  const keepsakeList = document.getElementById('keepsakeList');
  const replayBtn = document.getElementById('replayBtn');

  const teaseMessages = [
    'Look at my face in this picture, Pilu… how can you say wait?',
    'What if I promise endless road trips, Dadar pickups, and sunflowers?',
    'Okay, no more stalling. There is really only one right answer.'
  ];
  let teaseStep = 0;

  function celebrateYes() {
    proposalBox.hidden = true;
    celebrationCard.classList.add('is-visible');

    keepsakeList.innerHTML = '';
    if (answers.size > 0) {
      answers.forEach((entry) => {
        const li = document.createElement('li');
        li.textContent = `${entry.chapter}: "${entry.choice}"`;
        keepsakeList.appendChild(li);
      });
    } else {
      const li = document.createElement('li');
      li.textContent = 'Every single chapter led right here.';
      keepsakeList.appendChild(li);
    }

    playChime('yes');
    if (!reducedMotion) {
      launchConfetti();
    }
  }

  if (teaseBtn) {
    teaseBtn.addEventListener('click', () => {
      if (teaseStep < teaseMessages.length) {
        proposalReply.textContent = teaseMessages[teaseStep];
        proposalReply.classList.add('is-visible');
        teaseStep += 1;
        playChime('choice');
        if (teaseStep === teaseMessages.length) {
          teaseBtn.textContent = 'Okay fine, YES';
        }
      } else {
        celebrateYes();
      }
    });
  }

  if (yesBtn) {
    yesBtn.addEventListener('click', celebrateYes);
  }

  if (replayBtn) {
    replayBtn.addEventListener('click', () => {
      goTo(1);
    });
  }

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      goTo(currentIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      goTo(currentIndex - 1);
    }
  });

  // Touch horizontal swipe navigation (does not conflict with vertical scrolling)
  let touchStartX = 0;
  let touchStartY = 0;
  let touchTracking = false;

  deck.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchTracking = true;
  }, { passive: true });

  deck.addEventListener('touchend', (e) => {
    if (!touchTracking || e.changedTouches.length !== 1) return;
    touchTracking = false;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;

    if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      if (dx < 0) goTo(currentIndex + 1);
      else goTo(currentIndex - 1);
    }
  }, { passive: true });

  // Lightweight warm confetti celebration
  function launchConfetti() {
    if (confettiRunning) return;
    confettiRunning = true;

    const canvas = document.getElementById('confettiCanvas');
    const ctx = canvas.getContext('2d');
    const styles = getComputedStyle(document.documentElement);
    const palette = [
      styles.getPropertyValue('--color-gold').trim() || '#e4b363',
      styles.getPropertyValue('--color-accent').trim() || '#912f3c',
      styles.getPropertyValue('--color-ink').trim() || '#f5ece4',
      styles.getPropertyValue('--color-ink-soft').trim() || '#dfd0c4'
    ];

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 85 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height * 0.6 - 20,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 1.8 + Math.random() * 2.8,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.1,
      color: palette[Math.floor(Math.random() * palette.length)],
      alpha: 0.9
    }));

    let frames = 0;
    function tick() {
      frames += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let alive = false;
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        if (frames > 170) p.alpha = Math.max(0, p.alpha - 0.015);
        if (p.y < canvas.height + 30 && p.alpha > 0.02) alive = true;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (alive && frames < 300) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiRunning = false;
      }
    }

    requestAnimationFrame(tick);
  }

  // Initialize positions cleanly
  slides.forEach((slide, idx) => {
    slide.dataset.pos = idx === 0 ? 'active' : 'after';
  });
  updateHud();
  preloadAround(0);
})();
