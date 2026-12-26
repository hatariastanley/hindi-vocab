(() => {
  'use strict';

  const WORDS_KEY = 'hindiFlashcards.words.v1';
  const ACTIVITY_KEY = 'hindiFlashcards.activity.v1';
  const MAX_DECK_SIZE = 12;
  const DEFAULTS_VERSION = 5;
  const SEED_CORRECTIONS_VERSION = 4;
  const DEFAULTS_VERSION_KEY = 'hindiFlashcards.defaultsVersion.v1';
  const DELETED_SEEDS_KEY = 'hindiFlashcards.deletedSeedIds.v1';

  const DEFAULT_WORDS = window.HINDI_SEED_WORDS || [];
  const LEGACY_SEED_HINDI = window.HINDI_LEGACY_SEED_HINDI || {};
  const SEED_CORRECTIONS = {
    'seed-gray': { hindi: ['कोरा', 'धूसर'], transliteration: ['kora', 'dhoosar'] },
    'seed-turn-on': { hindi: ['जलाना', 'चालू करना'], transliteration: ['jalana', 'chaaloo karna'] },
    'seed-turn-off': { hindi: ['बुझाना', 'बंद करना'], transliteration: ['bujhana', 'band karna'] },
    'seed-white': { transliteration: ['safeed', 'safed'] },
    'seed-kitchen-orange-juice': { transliteration: ['santre ka ras nikalna', 'santre ka ras nikaalna'] },
    'seed-watermelon': { hindi: ['तरबूज़', 'तरबूज़'], transliteration: ['tarbooj', 'tarbooz'] },
    'seed-was': { hindi: ['था', 'था / थी'], transliteration: ['tha', 'tha / thi'] },
    'seed-will-be': { hindi: ['होगा', 'होगा / होगी'], transliteration: ['hoga', 'hoga / hogi'] },
    'seed-is-doing': { hindi: ['कर रहा है', 'कर रहा है / कर रही है'], transliteration: ['kar raha hai', 'kar raha hai / kar rahi hai'] },
    'seed-listen': { hindi: ['सुनो।', 'सुनिए।'], transliteration: ['suno.', 'suniye.'] },
    'seed-come-here': { hindi: ['यहाँ आओ।', 'यहाँ आइए।'], transliteration: ['yahan aao.', 'yahan aaiye.'] },
    'seed-how-are-you': { english: ['How are you?', 'How are you? (informal)'] },
    'seed-turquoise': { hindi: ['फ़िरोज़ा', 'फ़िरोज़ी'], transliteration: ['firoza', 'firozi'] },
    'seed-fast': { hindi: ['तेज', 'तेज़'] },
    'seed-onion': { hindi: ['प्याज', 'प्याज़'] },
    'seed-old': { english: ['old', 'old (thing)'] },
    'seed-kitchen-sabzi-fruit-sort': { hindi: ['सब्ज़ी और फल अलग करना', 'सब्ज़ियाँ और फल अलग करना'], transliteration: ['sabzi aur phal alag karna', 'sabziyaan aur phal alag karna'] },
    'seed-brave': { hindi: ['साहसी', 'बहादुर'], transliteration: ['saahsi', 'bahadur'] },
    'seed-shukriya': { english: ['Thank you (shukriya)', 'Thank you (alternate)'] },
    'seed-bittergourd': { english: ['bittergourd', 'bitter gourd'] },
    'seed-kitchen-eat-meal': { english: ['eating meal', 'eating a meal'] },
    'seed-orange-fruit': { english: ['orange', 'orange (fruit)'], transliteration: ['santara', 'santra'] }
  };
  const SEED_LABEL_CORRECTIONS = {
    'seed-core-now': { english: ['now', 'right now'] },
    'seed-core-work': { english: ['work', 'to work'] },
    'seed-core-kaam': { english: ['work', 'work / job'] },
    'seed-core-ke': { english: ['of / plural marker', 'of (masculine plural/oblique)'] }
  };
  const CONVERSATION_IDS = [
    'seed-hello',
    'seed-how-are-you',
    'seed-i-am-fine',
    'seed-whats-your-name',
    'seed-see-you-again',
    'seed-thank-you',
    'seed-please',
    'seed-sure',
    'seed-what',
    'seed-where',
    'seed-what-time',
    'seed-okay',
    'seed-namaskar',
    'seed-sorry',
    'seed-yes',
    'seed-no',
    'seed-aap-kaise-hain',
    'seed-my-name-simmi',
    'seed-i-need-water',
    'seed-i-need-apple',
    'seed-what-is-this',
    'seed-yes-i-am-fine',
    'seed-listen',
    'seed-come-here',
    'seed-shukriya',
    'seed-i-am-ravi'
  ];
  const PLAYFUL_THEMES = [
    { bg: '#ff7b7b', bg2: '#ffe4e6', accent: '#e11d48', soft: '#ffe4e6' },
    { bg: '#67c7ff', bg2: '#e0f2fe', accent: '#0369a1', soft: '#e0f2fe' },
    { bg: '#f879df', bg2: '#fdf4ff', accent: '#a21caf', soft: '#fae8ff' },
    { bg: '#bef264', bg2: '#f7fee7', accent: '#4d7c0f', soft: '#ecfccb' },
    { bg: '#facc15', bg2: '#fefce8', accent: '#a16207', soft: '#fef9c3' },
    { bg: '#a78bfa', bg2: '#f5f3ff', accent: '#6d28d9', soft: '#ede9fe' },
    { bg: '#5eead4', bg2: '#f0fdfa', accent: '#0f766e', soft: '#ccfbf1' }
  ];

  const $ = (id) => document.getElementById(id);
  const cardStage = $('cardStage');
  const talkStage = $('talkStage');
  const wordList = $('wordList');
  const wordSearch = $('wordSearch');
  const wordForm = $('wordForm');
  const wordFormWrap = $('wordFormWrap');
  const imagePreview = $('imagePreview');

  let words = loadWords();
  mergeMissingSeedWords();
  let activity = loadActivity();
  let deck = [];
  let deckIndex = 0;
  let revealed = false;
  let session = { correct: 0, practice: 0 };
  let pendingImageDataUrl = null;
  let conversationIndex = 0;
  let conversationLang = 'english';
  let wordSearchQuery = '';
  let parentUnlocked = false;
  let playDirection = localStorage.getItem('hindiFlashcards.playDirection.v1') || 'english-hindi';
  let colorOffset = 0;
  let popAudioContext = null;

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeImageUrl(url) {
    const value = String(url || '').trim();
    if (!value) return '';
    if (/^(javascript|data:text|vbscript):/i.test(value)) return '';
    return value;
  }

  function hashString(value) {
    let hash = 0;
    String(value).split('').forEach((character) => {
      hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0;
    });
    return hash;
  }

  function applyPlayfulTheme(seed) {
    const baseIndex = typeof seed === 'number' ? seed : hashString(seed);
    const themeIndex = (((baseIndex + colorOffset) % PLAYFUL_THEMES.length) + PLAYFUL_THEMES.length) % PLAYFUL_THEMES.length;
    const theme = PLAYFUL_THEMES[themeIndex];
    const root = document.documentElement;
    root.style.setProperty('--theme-bg', theme.bg);
    root.style.setProperty('--theme-bg-2', theme.bg2);
    root.style.setProperty('--theme-accent', theme.accent);
    root.style.setProperty('--theme-soft', theme.soft);
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', theme.bg);
  }

  function playPop(frequency = 620) {
    try {
      const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextConstructor) return;
      if (!popAudioContext) popAudioContext = new AudioContextConstructor();
      if (popAudioContext.state === 'suspended') popAudioContext.resume();
      const now = popAudioContext.currentTime;
      const oscillator = popAudioContext.createOscillator();
      const gain = popAudioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.45, now + 0.08);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      oscillator.connect(gain);
      gain.connect(popAudioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.13);
    } catch (error) {
      // Sound effects are decorative; pronunciation still works without them.
    }
  }

  function dateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function offsetDateKey(offset) {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return dateKey(date);
  }

  function normalizeWord(word, index = 0) {
    return {
      id: String(word.id || `word-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 7)}`),
      english: String(word.english || '').trim(),
      hindi: String(word.hindi || '').trim(),
      transliteration: String(word.transliteration || '').trim(),
      emoji: String(word.emoji || '✨').trim() || '✨',
      image: String(word.image || '').trim(),
      audio: String(word.audio || '').trim(),
      active: word.active !== false,
      box: Math.min(3, Math.max(1, Number(word.box) || 1)),
      correct: Math.max(0, Number(word.correct) || 0),
      incorrect: Math.max(0, Number(word.incorrect) || 0),
      lastSeen: word.lastSeen || null,
      createdAt: Number(word.createdAt) || Date.now()
    };
  }

  function loadWords() {
    const raw = localStorage.getItem(WORDS_KEY);
    if (raw === null) {
      const initial = DEFAULT_WORDS.map((word, index) => normalizeWord(word, index));
      localStorage.setItem(WORDS_KEY, JSON.stringify(initial));
      return initial;
    }

    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((word, index) => normalizeWord(word, index)).filter((word) => word.english && word.hindi);
      }
    } catch (error) {
      // Fall through to defaults below.
    }

    const initial = DEFAULT_WORDS.map((word, index) => normalizeWord(word, index));
    localStorage.setItem(WORDS_KEY, JSON.stringify(initial));
    return initial;
  }

  function saveWords(list = words) {
    try {
      localStorage.setItem(WORDS_KEY, JSON.stringify(list));
      return true;
    } catch (error) {
      window.alert('Could not save the word list. Storage may be full; try smaller pictures or export first.');
      return false;
    }
  }

  function applyCorrectionMap(word, correctionMap) {
    const corrections = correctionMap[word.id];
    if (!corrections) return false;
    let changed = false;

    Object.entries(corrections).forEach(([field, [from, to]]) => {
      const current = String(word[field] || '');
      if (current.normalize('NFC') === from.normalize('NFC')) {
        word[field] = to.normalize('NFC');
        changed = true;
      }
    });

    return changed;
  }

  function applySeedCorrections(word) {
    return applyCorrectionMap(word, SEED_CORRECTIONS);
  }

  function applySeedLabelCorrections(word) {
    return applyCorrectionMap(word, SEED_LABEL_CORRECTIONS);
  }

  function knownSeedAudioTarget(word) {
    const seed = DEFAULT_WORDS.find((candidate) => candidate.id === word.id);
    if (seed) return { hindi: seed.hindi, audio: seed.audio };
    const legacyHindi = LEGACY_SEED_HINDI[word.id];
    if (!legacyHindi) return null;
    return { hindi: legacyHindi, audio: `assets/audio/${word.id}.mp3` };
  }

  function clearMismatchedSeedAudio(word) {
    const target = knownSeedAudioTarget(word);
    if (!target || word.audio !== target.audio) return false;
    if (String(word.hindi || '').normalize('NFC') === String(target.hindi || '').normalize('NFC')) return false;
    word.audio = '';
    return true;
  }

  function sanitizeSeedAudio() {
    return words.reduce((changed, word) => clearMismatchedSeedAudio(word) || changed, false);
  }

  function loadDeletedSeedIds() {
    try {
      const parsed = JSON.parse(localStorage.getItem(DELETED_SEEDS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch (error) {
      return [];
    }
  }

  function saveDeletedSeedIds(ids) {
    try {
      localStorage.setItem(DELETED_SEEDS_KEY, JSON.stringify([...new Set(ids)]));
    } catch (error) {
      // Deletion still applies to this install even if the tombstone cannot be saved.
    }
  }

  function migrateSeedCorrections(storedVersion) {
    if (storedVersion >= SEED_CORRECTIONS_VERSION) return false;
    return words.reduce((changed, word) => applySeedCorrections(word) || changed, false);
  }

  function mergeMissingSeedWords() {
    const storedVersion = Number(localStorage.getItem(DEFAULTS_VERSION_KEY) || 0);
    if (storedVersion >= DEFAULTS_VERSION) {
      if (sanitizeSeedAudio()) saveWords();
      return;
    }

    const deletedSeedIds = new Set(loadDeletedSeedIds());
    const byId = new Map(words.map((word) => [word.id, word]));
    const byKey = new Map(words.map((word) => [wordKey(word), word]));
    let changed = migrateSeedCorrections(storedVersion);
    if (storedVersion < 5) {
      changed = words.reduce((labelChanged, word) => applySeedLabelCorrections(word) || labelChanged, changed);
    }
    changed = sanitizeSeedAudio() || changed;

    DEFAULT_WORDS.forEach((seed, index) => {
      const normalized = normalizeWord(seed, words.length + index);
      if (deletedSeedIds.has(normalized.id)) return;
      const existing = byId.get(normalized.id) || byKey.get(wordKey(normalized));

      if (!existing) {
        words.push(normalized);
        byId.set(normalized.id, normalized);
        byKey.set(wordKey(normalized), normalized);
        changed = true;
        return;
      }

      ['transliteration', 'emoji', 'image', 'audio'].forEach((field) => {
        if (field === 'audio'
          && String(existing.hindi || '').normalize('NFC') !== String(normalized.hindi || '').normalize('NFC')) {
          return;
        }
        if (!existing[field] && normalized[field]) {
          existing[field] = normalized[field];
          changed = true;
        }
      });
    });

    if (changed) saveWords();
    localStorage.setItem(DEFAULTS_VERSION_KEY, String(DEFAULTS_VERSION));
  }

  function loadActivity() {
    const raw = localStorage.getItem(ACTIVITY_KEY);
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function saveActivity(value = activity) {
    try {
      localStorage.setItem(ACTIVITY_KEY, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function todayActivity(create = false) {
    const key = dateKey();
    if (!activity[key] && create) {
      activity[key] = { correct: 0, practice: 0, attempts: 0, points: 0 };
    }
    return activity[key] || { correct: 0, practice: 0, attempts: 0, points: 0 };
  }

  function hasActivityFor(key) {
    return Boolean(activity[key] && activity[key].attempts > 0);
  }

  function computeStreak() {
    const today = dateKey();
    let cursor = hasActivityFor(today) ? 0 : -1;
    let streak = 0;

    while (true) {
      const key = offsetDateKey(cursor);
      if (!hasActivityFor(key)) break;
      streak += 1;
      cursor -= 1;
    }

    return streak;
  }

  function renderStats() {
    const today = todayActivity(false);
    $('statPoints').textContent = String(today.points || 0);
    $('statCorrect').textContent = String(today.correct || 0);
    $('statPractice').textContent = String(today.practice || 0);
    $('statStreak').textContent = String(computeStreak());
  }

  function shuffle(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function weightedSample(items, count) {
    const pool = [...items];
    const selected = [];

    while (selected.length < count && pool.length > 0) {
      const weights = pool.map((word) => Math.max(1, 5 - (word.box || 1)));
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      let random = Math.random() * total;
      let index = 0;

      for (let i = 0; i < weights.length; i += 1) {
        random -= weights[i];
        if (random <= 0) {
          index = i;
          break;
        }
      }

      selected.push(pool.splice(index, 1)[0]);
    }

    return selected;
  }

  function buildDeck() {
    const active = words.filter((word) => word.active);
    if (active.length <= MAX_DECK_SIZE) return shuffle(active).map((word) => word.id);
    return weightedSample(active, MAX_DECK_SIZE).map((word) => word.id);
  }

  function findWord(id) {
    return words.find((word) => word.id === id) || null;
  }

  function currentWord() {
    return findWord(deck[deckIndex]) || null;
  }

  function pictureHtml(word, accessibleLabel, labelLang = 'en') {
    const image = safeImageUrl(word.image);
    const label = accessibleLabel || word.english;
    const langAttribute = ` lang="${escapeHtml(labelLang)}"`;
    if (image) {
      return `<img src="${escapeHtml(image)}" alt="${escapeHtml(label)}"${langAttribute}>`;
    }
    return `<span class="emoji-fallback" role="img" aria-label="${escapeHtml(label)}"${langAttribute}>${escapeHtml(word.emoji || '✨')}</span>`;
  }

  function renderCard() {
    if (deckIndex >= deck.length) {
      renderComplete();
      return;
    }

    const word = currentWord();
    if (!word) {
      deckIndex += 1;
      renderCard();
      return;
    }

    const englishToHindi = playDirection !== 'hindi-english';
    const promptText = englishToHindi
      ? `How do you say “${escapeHtml(word.english)}” in Hindi?`
      : `What does “${escapeHtml(word.hindi)}” mean in English?`;
    const answerMain = englishToHindi ? word.hindi : word.english;
    const answerLabel = englishToHindi ? word.english : word.hindi;
    const answerSub = word.transliteration;
    const frontSoundAction = englishToHindi ? 'hear-english' : 'hear-hindi';
    const frontSoundLabel = englishToHindi ? '🔊 Hear English' : '🔊 Hear Hindi';

    const directionToggle = `
      <div class="direction-toggle" role="group" aria-label="Practice direction">
        <button class="lang-pill${englishToHindi ? ' active' : ''}" type="button" data-action="direction-english-hindi">English → Hindi</button>
        <button class="lang-pill${!englishToHindi ? ' active' : ''}" type="button" data-action="direction-hindi-english">हिंदी → English</button>
      </div>
    `;

    const answerPanel = revealed
      ? `
        <div class="answer-panel">
          <p class="english-answer"${englishToHindi ? '' : ' lang="hi"'}>${escapeHtml(answerLabel)}</p>
          <p class="hindi-word"${englishToHindi ? ' lang="hi"' : ''}>${escapeHtml(answerMain)}</p>
          ${answerSub ? `<div class="transliteration" lang="hi-Latn">${escapeHtml(answerSub)}</div>` : ''}
          <div class="actions" style="margin-top: 18px;">
            <button class="btn secondary" type="button" data-action="hear-english">🔊 English</button>
            <button class="btn secondary" type="button" data-action="hear-hindi">🔊 Hindi</button>
            <button class="btn good" type="button" data-action="correct">✅ I knew it</button>
            <button class="btn practice-btn" type="button" data-action="practice">🔁 Practice</button>
          </div>
        </div>
      `
      : '';

    const frontActions = revealed
      ? ''
      : `
        <div class="actions">
          <button class="btn secondary" type="button" data-action="${frontSoundAction}">${frontSoundLabel}</button>
          <button class="btn primary" type="button" data-action="show-answer">👀 Show answer</button>
          <button class="btn secondary" type="button" data-action="skip">⏭️ Skip</button>
        </div>
      `;

    cardStage.innerHTML = `
      <div class="flashcard">
        ${directionToggle}
        <button class="picture-wrap picture-button" type="button" data-action="picture-sound">
          ${pictureHtml(word, englishToHindi ? word.english : word.hindi, englishToHindi ? 'en' : 'hi')}
        </button>
        <div class="prompt">${promptText}</div>
        ${frontActions}
        ${answerPanel}
      </div>
    `;
    applyPlayfulTheme(deckIndex);
  }

  function renderEmpty() {
    cardStage.innerHTML = `
      <div class="empty-card">
        <h2>No words yet</h2>
        <p class="hint">Add a word in the Words tab to start practicing.</p>
        <div class="actions" style="margin-top: 18px;">
          <button class="btn primary" type="button" data-action="manage-words">Open Words</button>
        </div>
      </div>
    `;
  }

  function renderComplete() {
    const today = todayActivity(false);
    const totalCards = session.correct + session.practice;
    const completionMessage = session.correct === 0
      ? 'Great effort! Try the sound button and say each word out loud.'
      : totalCards > 0 && session.practice === 0
        ? 'Amazing! Every card was a win.'
        : 'Nice work! Keep going tomorrow.';

    cardStage.innerHTML = `
      <div class="complete-card">
        <h2>🎉 Great job!</h2>
        <p class="hint">${escapeHtml(completionMessage)}</p>
        <div class="summary-grid">
          <div class="summary-item"><strong>${today.points || 0}</strong><span>points today</span></div>
          <div class="summary-item"><strong>${today.correct || 0}</strong><span>got today</span></div>
          <div class="summary-item"><strong>${today.practice || 0}</strong><span>practice today</span></div>
          <div class="summary-item"><strong>${computeStreak()}</strong><span>day streak</span></div>
        </div>
        <div class="actions">
          <button class="btn primary" type="button" data-action="play-again">🔁 Play again</button>
          <button class="btn secondary" type="button" data-action="manage-words">📝 Manage words</button>
        </div>
      </div>
    `;

    if (session.correct + session.practice > 0) {
      celebrate();
    }
  }

  function startPlay() {
    deck = buildDeck();
    deckIndex = 0;
    colorOffset = 0;
    revealed = false;
    session = { correct: 0, practice: 0 };
    if (deck.length === 0) {
      renderEmpty();
    } else {
      renderCard();
    }
    renderStats();
  }

  function nextCard() {
    deckIndex += 1;
    revealed = false;
    renderCard();
  }

  function recordResult(word, result, countSession = true) {
    const points = result === 'correct' ? 10 + (word.box || 1) * 2 : 2;
    const today = todayActivity(true);

    if (result === 'correct') {
      word.correct += 1;
      today.correct += 1;
      if (countSession) session.correct += 1;
      word.box = Math.min(3, (word.box || 1) + 1);
    } else {
      word.incorrect += 1;
      today.practice += 1;
      if (countSession) session.practice += 1;
      word.box = Math.max(1, (word.box || 1) - 1);
    }

    word.lastSeen = Date.now();
    today.attempts += 1;
    today.points += points;

    saveWords();
    saveActivity();
    renderStats();
  }

  function safeAudioUrl(url) {
    const value = String(url || '').trim();
    if (!value) return '';
    if (/^(javascript|data:text|vbscript):/i.test(value)) return '';
    if (value.startsWith('data:') && !value.startsWith('data:audio/')) return '';
    return value;
  }

  let currentAudio = null;

  function stopSpeech() {
    if (window.AndroidTTS && typeof window.AndroidTTS.stop === 'function') {
      window.AndroidTTS.stop();
    }
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      currentAudio = null;
    }
  }

  function speak(text, lang, rate = 0.9) {
    const value = String(text || '').trim();
    if (!value) return;

    stopSpeech();
    if (window.AndroidTTS && typeof window.AndroidTTS.speak === 'function') {
      window.AndroidTTS.speak(value, lang, rate);
      return;
    }
    if (!window.speechSynthesis) return;

    const utterance = new SpeechSynthesisUtterance(value);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.pitch = lang.startsWith('hi') ? 1.05 : 1;
    window.speechSynthesis.speak(utterance);
  }

  function speakHindi(word) {
    const audioUrl = safeAudioUrl(word && word.audio);
    stopSpeech();
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      currentAudio = audio;
      audio.addEventListener('ended', () => {
        if (currentAudio === audio) currentAudio = null;
      });
      audio.play().catch(() => {
        if (currentAudio === audio) currentAudio = null;
        speak(word.hindi, 'hi-IN', 0.82);
      });
      return;
    }
    speak(word.hindi, 'hi-IN', 0.82);
  }

  function conversationWords() {
    return CONVERSATION_IDS
      .map((id) => findWord(id))
      .filter((word) => word && word.active);
  }

  function renderConversation() {
    const deck = conversationWords();
    if (deck.length === 0) {
      talkStage.innerHTML = `
        <div class="empty-card">
          <h2>No conversation phrases yet</h2>
          <p class="hint">The starter conversation words are missing. You can re-import them from the Words tab.</p>
        </div>
      `;
      return;
    }

    const index = ((conversationIndex % deck.length) + deck.length) % deck.length;
    const word = deck[index];
    const isHindi = conversationLang === 'hindi';
    const mainText = isHindi ? word.hindi : word.english;
    const subText = isHindi ? word.transliteration : '';

    talkStage.innerHTML = `
      <div class="flashcard conversation-card">
        <div class="conversation-topline">
          <span class="conversation-badge">💬 Phrase ${index + 1} of ${deck.length}</span>
          <div class="lang-toggle" role="group" aria-label="Choose language">
            <button class="lang-pill${conversationLang === 'english' ? ' active' : ''}" type="button" data-action="talk-lang-english">English</button>
            <button class="lang-pill${conversationLang === 'hindi' ? ' active' : ''}" type="button" data-action="talk-lang-hindi">हिंदी</button>
          </div>
        </div>
        <button class="conversation-bubble conversation-sound ${isHindi ? 'hindi' : 'english'}" type="button" data-action="talk-bubble-sound">
          <span class="conversation-speaker" aria-hidden="true">${isHindi ? '🧒' : '🧑'}</span>
          <span class="conversation-body">
            <span class="conversation-text"${isHindi ? ' lang="hi"' : ''}>${escapeHtml(mainText)}</span>
            ${subText ? `<span class="transliteration" lang="hi-Latn">${escapeHtml(subText)}</span>` : ''}
          </span>
        </button>
        <p class="hint">Toggle the language, listen, then say it out loud.</p>
        <div class="actions">
          <button class="btn secondary" type="button" data-action="talk-hear-english">🔊 English</button>
          <button class="btn secondary" type="button" data-action="talk-hear-hindi">🔊 Hindi</button>
        </div>
        <div class="actions">
          <button class="btn good" type="button" data-action="talk-correct">✅ Got it</button>
          <button class="btn practice-btn" type="button" data-action="talk-practice">🔁 Practice</button>
          <button class="btn secondary" type="button" data-action="talk-prev">⬅️ Back</button>
          <button class="btn primary" type="button" data-action="talk-next">Next ➡️</button>
        </div>
        <div class="actions conversation-reset">
          <button class="btn secondary" type="button" data-action="talk-restart">↩️ Start over</button>
        </div>
      </div>
    `;
    applyPlayfulTheme(index);
  }

  function handleTalkAction(action) {
    const deck = conversationWords();
    if (deck.length === 0) return;

    const index = ((conversationIndex % deck.length) + deck.length) % deck.length;
    const word = deck[index];

    switch (action) {
      case 'talk-lang-english':
        conversationLang = 'english';
        renderConversation();
        break;
      case 'talk-lang-hindi':
        conversationLang = 'hindi';
        renderConversation();
        break;
      case 'talk-hear-english':
        playPop();
        speak(word.english, 'en-US', 0.95);
        break;
      case 'talk-hear-hindi':
        playPop();
        speakHindi(word);
        break;
      case 'talk-bubble-sound': {
        colorOffset = (colorOffset + 1) % PLAYFUL_THEMES.length;
        applyPlayfulTheme(index);
        const bubble = talkStage.querySelector('.conversation-sound');
        if (bubble) {
          bubble.classList.remove('tap-pop');
          void bubble.offsetWidth;
          bubble.classList.add('tap-pop');
        }
        playPop();
        if (conversationLang === 'hindi') {
          speakHindi(word);
        } else {
          speak(word.english, 'en-US', 0.95);
        }
        break;
      }
      case 'talk-correct':
        playPop(760);
        recordResult(word, 'correct', false);
        conversationIndex += 1;
        renderConversation();
        break;
      case 'talk-practice':
        playPop(420);
        recordResult(word, 'practice', false);
        conversationIndex += 1;
        renderConversation();
        break;
      case 'talk-next':
        conversationIndex += 1;
        renderConversation();
        break;
      case 'talk-prev':
        conversationIndex -= 1;
        renderConversation();
        break;
      case 'talk-restart':
        conversationIndex = 0;
        colorOffset = 0;
        renderConversation();
        break;
      default:
        break;
    }
  }

  function handleCardAction(action) {
    const word = currentWord();

    switch (action) {
      case 'direction-english-hindi':
        playDirection = 'english-hindi';
        revealed = false;
        localStorage.setItem('hindiFlashcards.playDirection.v1', playDirection);
        renderCard();
        break;
      case 'direction-hindi-english':
        playDirection = 'hindi-english';
        revealed = false;
        localStorage.setItem('hindiFlashcards.playDirection.v1', playDirection);
        renderCard();
        break;
      case 'hear-english':
        if (word) {
          playPop();
          speak(word.english, 'en-US', 0.95);
        }
        break;
      case 'picture-sound': {
        if (!word) return;
        colorOffset = (colorOffset + 1) % PLAYFUL_THEMES.length;
        applyPlayfulTheme(deckIndex);
        const pictureButton = cardStage.querySelector('.picture-button');
        if (pictureButton) {
          pictureButton.classList.remove('tap-pop');
          void pictureButton.offsetWidth;
          pictureButton.classList.add('tap-pop');
        }
        playPop();
        if (playDirection === 'hindi-english') {
          speakHindi(word);
        } else {
          speak(word.english, 'en-US', 0.95);
        }
        break;
      }
      case 'show-answer':
        if (!word) return;
        revealed = true;
        renderCard();
        if (playDirection === 'hindi-english') {
          speak(word.english, 'en-US', 0.95);
        } else {
          speakHindi(word);
        }
        break;
      case 'hear-hindi':
        if (word) {
          playPop();
          speakHindi(word);
        }
        break;
      case 'skip':
        nextCard();
        break;
      case 'correct':
        if (!word) return;
        playPop(760);
        recordResult(word, 'correct');
        nextCard();
        break;
      case 'practice':
        if (!word) return;
        playPop(420);
        recordResult(word, 'practice');
        nextCard();
        break;
      case 'play-again':
        startPlay();
        break;
      case 'manage-words':
        switchTab('words');
        break;
      default:
        break;
    }
  }

  function celebrate() {
    const container = $('celebration');
    const pieces = ['🎉', '✨', '⭐', '🌟', '🎈', '👏'];

    for (let i = 0; i < 42; i += 1) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.textContent = pieces[Math.floor(Math.random() * pieces.length)];
      piece.style.left = `${Math.random() * 100}vw`;
      piece.style.animationDuration = `${1.4 + Math.random() * 1.1}s`;
      piece.style.animationDelay = `${Math.random() * 0.45}s`;
      piece.style.fontSize = `${1.4 + Math.random() * 1.4}rem`;
      container.appendChild(piece);
      window.setTimeout(() => piece.remove(), 2600);
    }
  }

  function switchTab(tabName) {
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.tab === tabName);
    });
    $('talkView').classList.toggle('active', tabName === 'talk');
    $('playView').classList.toggle('active', tabName === 'play');
    $('wordsView').classList.toggle('active', tabName === 'words');
    if (tabName === 'talk') renderConversation();
    if (tabName === 'play' && deckIndex < deck.length) applyPlayfulTheme(deckIndex);
    renderStats();
  }

  function filteredWords() {
    const query = wordSearchQuery.trim().toLowerCase();
    if (!query) return words;
    return words.filter((word) => [word.english, word.hindi, word.transliteration]
      .some((field) => String(field || '').toLowerCase().includes(query)));
  }

  function renderWordList() {
    const visibleWords = filteredWords();
    if (visibleWords.length === 0) {
      const hasWords = words.length > 0;
      const title = hasWords ? 'No matches' : 'No words yet';
      const hint = hasWords ? 'Try a different search.' : 'Use the Add word button to create your first flashcard.';
      wordList.innerHTML = `<div class="empty-card"><h2>${title}</h2><p class="hint">${hint}</p></div>`;
      return;
    }

    wordList.innerHTML = visibleWords.map((word) => {
      const image = safeImageUrl(word.image);
      const thumb = image
        ? `<img src="${escapeHtml(image)}" alt="">`
        : `<div class="emoji-fallback" aria-hidden="true">${escapeHtml(word.emoji || '✨')}</div>`;

      return `
        <article class="word-card">
          <div class="word-card-top">
            <div class="thumb">${thumb}</div>
            <div class="word-title">
              <strong>${escapeHtml(word.english)}</strong>
              <span>${escapeHtml(word.hindi)}${word.transliteration ? ` • ${escapeHtml(word.transliteration)}` : ''}</span>
            </div>
          </div>
          <div class="badge-row">
            <span class="badge">Level ${word.box}</span>
            <span class="badge">✅ ${word.correct}</span>
            <span class="badge">🔁 ${word.incorrect}</span>
            ${word.active ? '' : '<span class="badge inactive">Inactive</span>'}
          </div>
          <div class="word-actions">
            <button class="btn secondary" type="button" data-action="listen-word" data-id="${escapeHtml(word.id)}" title="Listen in Hindi">🔊 Listen</button>
            ${parentUnlocked ? `<button class="btn secondary" type="button" data-action="edit-word" data-id="${escapeHtml(word.id)}">Edit</button>
            <button class="btn secondary" type="button" data-action="delete-word" data-id="${escapeHtml(word.id)}">Delete</button>` : ''}
          </div>
        </article>
      `;
    }).join('');
  }

  function resetWordForm() {
    wordForm.reset();
    $('wordId').value = '';
    pendingImageDataUrl = null;
    renderImagePreview('');
  }

  function renderImagePreview(url) {
    if (!imagePreview) return;
    const safeUrl = safeImageUrl(url);
    if (!safeUrl) {
      imagePreview.classList.add('hidden');
      imagePreview.innerHTML = '';
      return;
    }
    imagePreview.classList.remove('hidden');
    imagePreview.innerHTML = `<img src="${escapeHtml(safeUrl)}" alt="Preview">`;
  }

  function openWordForm(word = null) {
    if (!parentUnlocked) return;
    resetWordForm();
    if (word) {
      $('wordId').value = word.id;
      $('fEnglish').value = word.english;
      $('fHindi').value = word.hindi;
      $('fTransliteration').value = word.transliteration || '';
      $('fEmoji').value = word.emoji || '';
      $('fActive').checked = word.active !== false;

      if (word.image.startsWith('data:image/') || word.image.startsWith('blob:')) {
        pendingImageDataUrl = word.image;
        $('fImageUrl').value = '';
        renderImagePreview(word.image);
      } else {
        pendingImageDataUrl = null;
        $('fImageUrl').value = word.image || '';
        renderImagePreview(word.image);
      }
    }
    wordFormWrap.classList.remove('hidden');
    $('fEnglish').focus();
  }

  function closeWordForm() {
    wordFormWrap.classList.add('hidden');
    resetWordForm();
  }

  function fileToCompressedDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Please choose an image file.'));
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        reject(new Error('That image is too large. Please choose one under 8 MB.'));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read that image.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not load that image.'));
        img.onload = () => {
          const maxSize = 640;
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d');
          context.drawImage(img, 0, 0, width, height);

          let dataUrl = canvas.toDataURL('image/webp', 0.82);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.86);
          }
          resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function wordKey(word) {
    return `${String(word.english || '').trim().toLowerCase()}|${String(word.hindi || '').trim()}`;
  }

  function exportWords() {
    const payload = {
      version: 2,
      seedVersion: DEFAULTS_VERSION,
      exportedAt: new Date().toISOString(),
      words,
      activity
    };
    const json = JSON.stringify(payload, null, 2);
    if (window.AndroidExport && typeof window.AndroidExport.saveJson === 'function') {
      window.AndroidExport.saveJson(json, 'hindi-flashcards-backup.json');
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'hindi-flashcards-backup.json';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function importWordsFile(file) {
    const reader = new FileReader();
    reader.onerror = () => window.alert('Could not read that file.');
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const importedList = Array.isArray(parsed) ? parsed : parsed.words;
        if (!Array.isArray(importedList)) throw new Error('bad shape');

        const imported = importedList
          .map((word, index) => normalizeWord(word, index))
          .filter((word) => word.english && word.hindi);
        const importedSeedVersion = Array.isArray(parsed) ? 0 : Number(parsed.seedVersion) || 0;
        if (importedSeedVersion < SEED_CORRECTIONS_VERSION) {
          imported.forEach(applySeedCorrections);
        }
        if (importedSeedVersion < 5) {
          imported.forEach(applySeedLabelCorrections);
        }
        imported.forEach(clearMismatchedSeedAudio);
        if (imported.length === 0) throw new Error('empty');

        const merged = [...words];
        let added = 0;
        let updated = 0;

        imported.forEach((word) => {
          let index = merged.findIndex((existing) => existing.id === word.id);
          if (index < 0) {
            index = merged.findIndex((existing) => wordKey(existing) === wordKey(word));
          }
          if (index < 0) {
            merged.push(word);
            added += 1;
            return;
          }

          const existing = merged[index];
          const useExistingProgress = (existing.lastSeen || 0) >= (word.lastSeen || 0);
          const next = {
            ...existing,
            ...word,
            id: existing.id || word.id,
            box: useExistingProgress ? existing.box || 1 : word.box || 1,
            correct: Math.max(existing.correct || 0, word.correct || 0),
            incorrect: Math.max(existing.incorrect || 0, word.incorrect || 0),
            lastSeen: Math.max(existing.lastSeen || 0, word.lastSeen || 0) || null,
            createdAt: Math.min(existing.createdAt || word.createdAt, word.createdAt || existing.createdAt)
          };
          merged[index] = next;
          if (['english', 'hindi', 'transliteration', 'emoji', 'image', 'audio', 'active', 'box', 'correct', 'incorrect', 'lastSeen', 'createdAt']
            .some((field) => existing[field] !== next[field])) {
            updated += 1;
          }
        });

        const nextActivity = JSON.parse(JSON.stringify(activity));
        if (parsed && parsed.activity && typeof parsed.activity === 'object') {
          Object.entries(parsed.activity).forEach(([key, value]) => {
            if (!value || typeof value !== 'object') return;
            const fields = ['correct', 'practice', 'attempts', 'points'];
            const current = nextActivity[key] || { correct: 0, practice: 0, attempts: 0, points: 0 };
            const incoming = {};
            const existingCounts = {};
            fields.forEach((field) => {
              existingCounts[field] = Math.max(0, Number(current[field]) || 0);
              incoming[field] = Math.max(0, Number(value[field]) || 0);
            });
            const currentCoversIncoming = fields.every((field) => existingCounts[field] >= incoming[field]);
            const incomingCoversCurrent = fields.every((field) => incoming[field] >= existingCounts[field]);
            nextActivity[key] = {};
            fields.forEach((field) => {
              nextActivity[key][field] = currentCoversIncoming
                ? existingCounts[field]
                : incomingCoversCurrent
                  ? incoming[field]
                  : existingCounts[field] + incoming[field];
            });
          });
        }

        if (saveWords(merged)) {
          const importedSeedIds = new Set(imported.map((word) => word.id).filter((wordId) => wordId.startsWith('seed-')));
          if (importedSeedIds.size) {
            saveDeletedSeedIds(loadDeletedSeedIds().filter((wordId) => !importedSeedIds.has(wordId)));
          }
          words = merged;
          if (saveActivity(nextActivity)) {
            activity = nextActivity;
          } else {
            window.alert('Words were imported, but progress could not be saved because storage is full.');
          }
          renderWordList();
          renderStats();
          window.alert(`Imported ${added} new and updated ${updated} word${updated === 1 ? '' : 's'}. Existing words were kept.`);
        }
      } catch (error) {
        window.alert('That file does not look like a valid flashcard word list.');
      }
    };
    reader.readAsText(file);
  }

  function updateParentControls() {
    document.querySelectorAll('.parent-control').forEach((control) => {
      control.classList.toggle('hidden', !parentUnlocked);
    });
    $('parentGateBtn').textContent = parentUnlocked ? 'Lock parent tools' : 'Parent';
    if (!parentUnlocked) closeWordForm();
  }

  function handleParentGate() {
    if (parentUnlocked) {
      parentUnlocked = false;
      updateParentControls();
      renderWordList();
      return;
    }

    const first = 3 + Math.floor(Math.random() * 6);
    const second = 2 + Math.floor(Math.random() * 7);
    const answer = window.prompt(`Parent check: what is ${first} + ${second}?`);
    if (answer !== null && Number(answer.trim()) === first + second) {
      parentUnlocked = true;
      updateParentControls();
      renderWordList();
    } else if (answer !== null) {
      window.alert('That answer was not correct. Parent tools stayed locked.');
    }
  }

  cardStage.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    handleCardAction(button.dataset.action);
  });

  talkStage.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    handleTalkAction(button.dataset.action);
  });

  wordList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const id = button.dataset.id;
    const word = findWord(id);

    if (button.dataset.action === 'listen-word' && word) {
      speakHindi(word);
    } else if (button.dataset.action === 'edit-word' && word) {
      openWordForm(word);
    } else if (button.dataset.action === 'delete-word' && word) {
      const ok = window.confirm(`Delete "${word.english}" (${word.hindi})?`);
      if (!ok) return;
      words = words.filter((item) => item.id !== id);
      if (id.startsWith('seed-')) {
        saveDeletedSeedIds([...loadDeletedSeedIds(), id]);
      }
      saveWords();
      renderWordList();
      if ($('wordId').value === id) closeWordForm();
    }
  });

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });

  $('parentGateBtn').addEventListener('click', handleParentGate);
  $('addWordBtn').addEventListener('click', () => openWordForm());
  wordSearch.addEventListener('input', () => {
    wordSearchQuery = wordSearch.value;
    renderWordList();
  });
  $('cancelWord').addEventListener('click', closeWordForm);
  $('exportWords').addEventListener('click', exportWords);
  $('importWords').addEventListener('click', () => $('importFile').click());
  $('importFile').addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) importWordsFile(file);
    event.target.value = '';
  });

  $('fImageUrl').addEventListener('input', () => {
    pendingImageDataUrl = null;
    renderImagePreview($('fImageUrl').value);
  });

  $('fImageFile').addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    try {
      pendingImageDataUrl = await fileToCompressedDataUrl(file);
      $('fImageUrl').value = '';
      renderImagePreview(pendingImageDataUrl);
    } catch (error) {
      window.alert(error.message || 'Could not use that image.');
      event.target.value = '';
    }
  });

  wordForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const id = $('wordId').value;
    const english = $('fEnglish').value.trim();
    const hindi = $('fHindi').value.trim();
    if (!english || !hindi) return;

    const image = pendingImageDataUrl || $('fImageUrl').value.trim();
    const base = {
      english,
      hindi,
      transliteration: $('fTransliteration').value.trim(),
      emoji: $('fEmoji').value.trim() || '✨',
      image,
      active: $('fActive').checked
    };

    if (id) {
      const index = words.findIndex((word) => word.id === id);
      if (index >= 0) {
        const previous = words[index];
        words[index] = {
          ...previous,
          ...base,
          audio: previous.hindi === hindi ? previous.audio : ''
        };
      }
    } else {
      words.push(normalizeWord({ ...base, id: `word-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` }, words.length));
    }

    if (saveWords()) {
      renderWordList();
      closeWordForm();
      window.alert('Word saved.');
    }
  });

  updateParentControls();
  renderStats();
  renderWordList();
  renderConversation();
  startPlay();
})();
