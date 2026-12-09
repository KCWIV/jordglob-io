import { JordglobAudio } from './audio.js';
import { VoxelGlobe } from './globe.js';

const audio = new JordglobAudio();

const stage = document.getElementById('world-stage');
const ambientLayer = document.getElementById('ambient-layer');
const splashBtn = document.getElementById('splash-btn');
const xpFill = document.getElementById('xp-fill');
const xpLevelEl = document.getElementById('xp-level');
const xpCountEl = document.getElementById('xp-count');
const levelToast = document.getElementById('level-toast');

const sfxToggleBtn = document.getElementById('sfx-toggle');
const musicToggleBtn = document.getElementById('music-toggle');

const modal = document.getElementById('book-modal');
const tabLetter = document.getElementById('tab-letter');
const tabInquiry = document.getElementById('tab-inquiry');
const paneLetter = document.getElementById('pane-letter');
const paneInquiry = document.getElementById('pane-inquiry');
const inquiryForm = document.getElementById('inquiry-form');
const submitBtn = document.getElementById('submit-btn');
const formStatus = document.getElementById('form-status');

let currentBiome = 'overworld';
let totalSparks = 0;
let level = 0;
let toastTimer = null;

// =========================================================================
// VOXEL GLOBE & XP COLLECTOR
// =========================================================================
const globe = new VoxelGlobe(document.getElementById('globe-canvas'), {
  onTap: () => {
    totalSparks++;
    audio.playGlobeTap(currentBiome);

    const progressInLevel = totalSparks % 10;
    const newLevel = Math.floor(totalSparks / 10);

    xpCountEl.textContent = `SPARKS: ${totalSparks}`;

    if (newLevel > level) {
      level = newLevel;
      xpLevelEl.textContent = level;
      xpFill.style.width = '100%';
      setTimeout(() => {
        xpFill.style.width = '0%';
      }, 240);
      audio.playLevelUp();
      globe.celebrateCenter();
      showLevelToast(`LEVEL ${level} REACHED!`);
    } else {
      xpFill.style.width = `${progressInLevel * 10}%`;
    }
  }
});

function showLevelToast(message) {
  levelToast.textContent = `★ ${message}`;
  levelToast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    levelToast.classList.remove('show');
  }, 2200);
}

// =========================================================================
// BIOME SWITCHER & AMBIENT PARTICLES
// =========================================================================
const biomeButtons = document.querySelectorAll('[data-set-biome]');

function setBiome(biome) {
  if (biome === currentBiome) return;
  currentBiome = biome;
  stage.setAttribute('data-biome', biome);
  globe.buildBiome(biome);
  audio.playBiomeSwitch(biome);

  biomeButtons.forEach((btn) => {
    const active = btn.dataset.setBiome === biome;
    btn.classList.toggle('mc-btn-green', active);
    btn.classList.toggle('mc-btn', !active);
  });

  renderAmbientParticles(biome);
}

function renderAmbientParticles(biome) {
  ambientLayer.innerHTML = '';
  if (biome === 'overworld') return;

  const isSnow = biome === 'snow';
  const count = isSnow ? 28 : 22;

  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = isSnow ? 'snowflake' : 'ember';
    p.style.left = `${Math.random() * 100}%`;
    p.style.animationDuration = `${(isSnow ? 5.5 : 4.2) + Math.random() * 5}s`;
    p.style.animationDelay = `${-Math.random() * 8}s`;
    const size = 4 + Math.floor(Math.random() * 4);
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    ambientLayer.appendChild(p);
  }
}

biomeButtons.forEach((btn) => {
  btn.addEventListener('click', () => setBiome(btn.dataset.setBiome));
});

// =========================================================================
// SPLASH TEXT CYCLER
// =========================================================================
const splashes = [
  'Swedish for Globe!',
  '100% Blocky!',
  'Tap the globe for XP!',
  'Waiting for Stockholm!',
  'Built block by block!',
  'No creepers harmed!'
];
let splashIdx = 0;

splashBtn.addEventListener('click', () => {
  splashIdx = (splashIdx + 1) % splashes.length;
  splashBtn.textContent = splashes[splashIdx];
  audio.playUiClick();
});

// =========================================================================
// AUDIO CONTROLS (SFX & OPTIONAL AMBIENT PIANO)
// =========================================================================
sfxToggleBtn.addEventListener('click', () => {
  audio.sfxEnabled = !audio.sfxEnabled;
  sfxToggleBtn.textContent = audio.sfxEnabled ? '🔊 SFX: ON' : '🔇 SFX: OFF';
  if (audio.sfxEnabled) audio.playUiClick();
});

musicToggleBtn.addEventListener('click', () => {
  const playing = audio.toggleMusic();
  musicToggleBtn.textContent = playing ? '🎵 Music: ON' : '🎵 Music: OFF';
  musicToggleBtn.classList.toggle('mc-btn-amber', playing);
  musicToggleBtn.classList.toggle('mc-btn', !playing);
});

// =========================================================================
// BOOK & QUILL MODAL (LETTER + CONTACT FORM)
// =========================================================================
function openModal(mode) {
  modal.classList.remove('hidden');
  switchBookTab(mode);
  audio.playUiClick();
}

function closeModal() {
  modal.classList.add('hidden');
  audio.playUiClick();
}

function switchBookTab(mode) {
  const isInquiry = mode === 'inquiry';
  tabLetter.classList.toggle('active', !isInquiry);
  tabInquiry.classList.toggle('active', isInquiry);
  paneLetter.classList.toggle('hidden', isInquiry);
  paneInquiry.classList.toggle('hidden', !isInquiry);
}

document.querySelectorAll('[data-open-book]').forEach((btn) => {
  btn.addEventListener('click', () => openModal(btn.dataset.openBook));
});

document.getElementById('book-close').addEventListener('click', closeModal);
tabLetter.addEventListener('click', () => { switchBookTab('letter'); audio.playUiClick(); });
tabInquiry.addEventListener('click', () => { switchBookTab('inquiry'); audio.playUiClick(); });

modal.addEventListener('click', (e) => {
  if (e.target === modal) closeModal();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
    closeModal();
  }
});

// FormSubmit AJAX delivery -> kenny@kcwlabs.com
inquiryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  audio.playUiClick();

  const formData = new FormData(inquiryForm);
  const name = (formData.get('name') || '').toString().trim();
  const email = (formData.get('email') || '').toString().trim();
  const message = (formData.get('message') || '').toString().trim();
  const honeypot = (formData.get('_honey') || '').toString();

  if (honeypot) return; // Spam bot caught

  submitBtn.disabled = true;
  submitBtn.textContent = 'Sending...';
  formStatus.className = 'form-status hidden';

  try {
    const res = await fetch('https://formsubmit.co/ajax/kenny@kcwlabs.com', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        name,
        email,
        message,
        _subject: `jordglob.io Domain Inquiry from ${name}`,
        _template: 'table',
        _captcha: 'false'
      })
    });

    if (!res.ok) throw new Error('Submission failed');

    formStatus.textContent = '✓ Page signed & sent! Expect a reply within 24 hours.';
    formStatus.className = 'form-status success';
    inquiryForm.reset();
    audio.playLevelUp();
  } catch (err) {
    formStatus.innerHTML =
      'Could not send automatically right now. You can also email <a href="mailto:kenny@kcwlabs.com?subject=jordglob.io%20Inquiry" style="color:#593514;text-decoration:underline;">kenny@kcwlabs.com</a> directly.';
    formStatus.className = 'form-status error';
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Sign & Send';
  }
});

// Subtle programmer Easter egg in DevTools console
console.log(
  '%c🌍 JORDGLOB.IO %c\nHey there, builder! If you opened DevTools, you are probably the exact person this domain was saved for.\nReach out anytime via the Book & Quill on the page.',
  'background:#4ea331;color:#fff;font-size:14px;font-weight:bold;padding:4px 8px;border-radius:3px;',
  'color:#94a3b8;font-size:12px;'
);
