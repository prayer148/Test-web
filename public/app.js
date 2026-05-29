const preview = document.querySelector("#wallpaperPreview");
const moodLabel = document.querySelector("#moodLabel");
const storyLine = document.querySelector("#storyLine");
const musicText = document.querySelector("#musicText");
const moodButtons = document.querySelector("#moodButtons");
const soundButtons = document.querySelector("#soundButtons");
const newImageButton = document.querySelector("#newImage");
const setWallpaperButton = document.querySelector("#setWallpaper");
const toggleSoundButton = document.querySelector("#toggleSound");
const statusText = document.querySelector("#status");
const canvas = document.querySelector("#shader");
const context = canvas.getContext("2d");

const stories = {
  calm: [
    "A quiet horizon opens, and the desktop exhales.",
    "Mist settles into clean lines and soft attention.",
    "The room becomes slower than the clock."
  ],
  focus: [
    "Light aligns into a path for deep work.",
    "Every edge clears until only the next thought remains.",
    "The screen becomes a calm instrument."
  ],
  dream: [
    "Night folds into color and leaves one door open.",
    "A distant glow carries the desktop somewhere softer.",
    "The background remembers a place just outside waking."
  ],
  energy: [
    "The morning arrives in motion and color.",
    "A bright current moves under every open window.",
    "The desktop lifts its head and starts again."
  ],
  human: [
    "A presence crosses the light and warms the machine.",
    "The screen keeps a trace of someone passing through.",
    "Silence gathers around a human shape."
  ]
};

let moods = {};
let currentMood = "calm";
let currentImageUrl = "";
let audioContext;
let masterGain;
let activeNodes = [];
let activeTimers = [];
let soundPlaying = false;
let shaderHue = 184;
let currentSound = "yoga";

const soundscapes = {
  yoga: {
    label: "Pilgrim yoga",
    description: "classic pilgrim yoga, breath bowls, soft tanpura",
    base: 110,
    type: "drone"
  },
  temple: {
    label: "Temple vibe",
    description: "temple bell, incense air, low hall resonance",
    base: 146.83,
    type: "bell"
  },
  spa: {
    label: "Spring spa",
    description: "Japanese spring spa, water, bamboo, warm stone",
    base: 196,
    type: "water"
  },
  nature: {
    label: "Natural noise",
    description: "forest rain, soft wind, grounded room tone",
    base: 174,
    type: "noise"
  },
  piano: {
    label: "True piano",
    description: "true piano-inspired keys, soft felt, clean space",
    base: 220,
    type: "piano"
  }
};

const moodSoundMap = {
  calm: "yoga",
  focus: "piano",
  dream: "temple",
  energy: "spa",
  human: "nature"
};

function sourceUrl(moodKey) {
  const mood = moods[moodKey] || moods.calm;
  return mood.images[Math.floor(Math.random() * mood.images.length)];
}

function chooseStory(moodKey) {
  const pool = stories[moodKey] || stories.calm;
  return pool[Math.floor(Math.random() * pool.length)];
}

function setStatus(text) {
  statusText.textContent = text;
}

function setMood(moodKey, refreshImage = true) {
  currentMood = moodKey;
  currentSound = moodSoundMap[moodKey] || currentSound;
  const mood = moods[moodKey];
  document.documentElement.style.setProperty("--accent", `hsl(${mood.hue} 68% 72%)`);
  document.documentElement.style.setProperty("--hue", mood.hue);
  shaderHue = mood.hue;
  moodLabel.textContent = mood.label;
  storyLine.textContent = chooseStory(moodKey);
  musicText.textContent = soundscapes[currentSound].description;

  document.querySelectorAll(".mood-button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.mood === moodKey));
  });
  updateSoundButtons();

  if (refreshImage) {
    loadImageForMood(moodKey);
  }

  if (soundPlaying) {
    restartSoundscape();
  }
}

function loadImageForMood(moodKey) {
  currentImageUrl = sourceUrl(moodKey);
  setStatus("Drawing from the HD wallpaper pool...");
  preview.onload = () => setStatus("Preview ready. Apply it when the mood feels right.");
  preview.onerror = () => setStatus("The source pool did not answer. Try a new source.");
  preview.src = currentImageUrl;
}

function buildButtons() {
  moodButtons.innerHTML = "";
  Object.entries(moods).forEach(([key, mood]) => {
    const button = document.createElement("button");
    button.className = "mood-button";
    button.type = "button";
    button.dataset.mood = key;
    button.textContent = mood.label;
    button.addEventListener("click", () => setMood(key));
    moodButtons.append(button);
  });
}

function buildSoundButtons() {
  soundButtons.innerHTML = "";
  Object.entries(soundscapes).forEach(([key, sound]) => {
    const button = document.createElement("button");
    button.className = "sound-button";
    button.type = "button";
    button.dataset.sound = key;
    button.textContent = sound.label;
    button.setAttribute("aria-pressed", String(key === currentSound));
    button.addEventListener("click", () => setSoundscape(key));
    soundButtons.append(button);
  });
}

function updateSoundButtons() {
  document.querySelectorAll(".sound-button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.sound === currentSound));
  });
}

function setSoundscape(soundKey) {
  currentSound = soundscapes[soundKey] ? soundKey : "yoga";
  musicText.textContent = soundscapes[currentSound].description;
  updateSoundButtons();

  if (soundPlaying) {
    restartSoundscape();
  }
}

function moodFrequency() {
  const base = soundscapes[currentSound].base;
  return {
    calm: base,
    focus: base * 1.125,
    dream: base * 0.875,
    energy: base * 1.25,
    human: base * 1.0625
  }[currentMood] || base;
}

function trackNode(node) {
  activeNodes.push(node);
  return node;
}

function stopSoundscape() {
  activeTimers.forEach((timer) => clearInterval(timer));
  activeTimers = [];
  activeNodes.forEach((node) => {
    try {
      if (typeof node.stop === "function") {
        node.stop();
      }
      if (typeof node.disconnect === "function") {
        node.disconnect();
      }
    } catch (error) {
      // Some nodes may already be stopped by their envelope.
    }
  });
  activeNodes = [];
}

function createNoiseSource(filterType, frequency, gainValue) {
  const bufferSize = audioContext.sampleRate * 2;
  const buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = trackNode(audioContext.createBufferSource());
  const filter = trackNode(audioContext.createBiquadFilter());
  const gain = trackNode(audioContext.createGain());
  source.buffer = buffer;
  source.loop = true;
  filter.type = filterType;
  filter.frequency.value = frequency;
  gain.gain.value = gainValue;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  source.start();
}

function playBell(frequency, when = audioContext.currentTime) {
  const oscillator = trackNode(audioContext.createOscillator());
  const gain = trackNode(audioContext.createGain());
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, when);
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(0.16, when + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 2.4);
  oscillator.connect(gain);
  gain.connect(masterGain);
  oscillator.start(when);
  oscillator.stop(when + 2.6);
}

function playPianoNote(frequency, when = audioContext.currentTime) {
  const gain = trackNode(audioContext.createGain());
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(0.12, when + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.5);

  [1, 2.01, 3.01].forEach((multiple, index) => {
    const oscillator = trackNode(audioContext.createOscillator());
    oscillator.type = index === 0 ? "triangle" : "sine";
    oscillator.frequency.setValueAtTime(frequency * multiple, when);
    oscillator.connect(gain);
    oscillator.start(when);
    oscillator.stop(when + 1.55);
  });

  gain.connect(masterGain);
}

function startDrone() {
  const base = moodFrequency();
  [base, base * 1.5, base * 2].forEach((frequency, index) => {
    const oscillator = trackNode(audioContext.createOscillator());
    const gain = trackNode(audioContext.createGain());
    oscillator.type = index === 0 ? "sine" : "triangle";
    oscillator.frequency.value = frequency;
    gain.gain.value = index === 0 ? 0.04 : 0.018;
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start();
  });
  createNoiseSource("lowpass", 900, 0.008);
}

function startTemple() {
  startDrone();
  playBell(moodFrequency() * 3);
  activeTimers.push(setInterval(() => playBell(moodFrequency() * (2.5 + Math.random() * 1.2)), 5200));
}

function startWater() {
  createNoiseSource("bandpass", 760, 0.026);
  createNoiseSource("highpass", 2200, 0.008);
  activeTimers.push(setInterval(() => playBell(moodFrequency() * 2.2), 6800));
}

function startNature() {
  createNoiseSource("lowpass", 620, 0.032);
  createNoiseSource("bandpass", 1400, 0.01);
}

function startPiano() {
  const root = moodFrequency();
  const pattern = [1, 1.25, 1.5, 2, 1.5, 1.25];
  let step = 0;
  playPianoNote(root);
  activeTimers.push(setInterval(() => {
    playPianoNote(root * pattern[step % pattern.length]);
    step += 1;
  }, 1250));
}

function startSoundscape() {
  if (!audioContext || !masterGain) {
    return;
  }

  const type = soundscapes[currentSound].type;
  if (type === "bell") {
    startTemple();
  } else if (type === "water") {
    startWater();
  } else if (type === "noise") {
    startNature();
  } else if (type === "piano") {
    startPiano();
  } else {
    startDrone();
  }
}

function restartSoundscape() {
  stopSoundscape();
  startSoundscape();
}

async function toggleSound() {
  if (!audioContext) {
    audioContext = new AudioContext();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }

  soundPlaying = !soundPlaying;
  toggleSoundButton.textContent = soundPlaying ? "Pause mood" : "Play mood";
  const target = soundPlaying ? 0.58 : 0;
  masterGain.gain.setTargetAtTime(target, audioContext.currentTime, 0.18);

  if (soundPlaying) {
    restartSoundscape();
  } else {
    stopSoundscape();
  }
}

async function setWallpaper() {
  setWallpaperButton.disabled = true;
  setStatus("Downloading and setting your PC wallpaper...");

  try {
    const response = await fetch("/api/wallpaper", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mood: currentMood, imageUrl: currentImageUrl })
    });
    const result = await response.json();

    if (!result.ok) {
      throw new Error(result.error || "Could not set wallpaper.");
    }

    setStatus(`Wallpaper set from ${moods[currentMood].label}.`);
  } catch (error) {
    setStatus(error.message);
  } finally {
    setWallpaperButton.disabled = false;
  }
}

function resizeCanvas() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * ratio);
  canvas.height = Math.floor(window.innerHeight * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function drawShader(time = 0) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  context.clearRect(0, 0, width, height);

  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, `hsl(${shaderHue} 34% 9%)`);
  gradient.addColorStop(0.52, "hsl(150 14% 8%)");
  gradient.addColorStop(1, `hsl(${(shaderHue + 64) % 360} 30% 12%)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  for (let i = 0; i < 5; i += 1) {
    const phase = time * 0.00018 + i;
    const x = width * (0.5 + Math.sin(phase * 1.3) * 0.34);
    const y = height * (0.5 + Math.cos(phase * 0.9) * 0.28);
    const radius = Math.max(width, height) * (0.2 + i * 0.035);
    const wash = context.createRadialGradient(x, y, 0, x, y, radius);
    wash.addColorStop(0, `hsla(${(shaderHue + i * 24) % 360} 72% 64% / 0.08)`);
    wash.addColorStop(1, "transparent");
    context.fillStyle = wash;
    context.fillRect(0, 0, width, height);
  }

  requestAnimationFrame(drawShader);
}

function breathePreview(time = 0) {
  const zoom = 1.025 + Math.sin(time * 0.00042) * 0.012;
  const x = 50 + Math.sin(time * 0.00016) * 4;
  const y = 50 + Math.cos(time * 0.00014) * 4;
  document.documentElement.style.setProperty("--image-zoom", zoom.toFixed(4));
  document.documentElement.style.setProperty("--image-x", `${x.toFixed(2)}%`);
  document.documentElement.style.setProperty("--image-y", `${y.toFixed(2)}%`);
  requestAnimationFrame(breathePreview);
}

async function init() {
  const response = await fetch("/api/moods");
  const data = await response.json();
  moods = data.moods;
  buildButtons();
  buildSoundButtons();
  setMood("calm");
  setSoundscape("yoga");
  resizeCanvas();
  drawShader();
  breathePreview();
}

newImageButton.addEventListener("click", () => setMood(currentMood));
setWallpaperButton.addEventListener("click", setWallpaper);
toggleSoundButton.addEventListener("click", toggleSound);
window.addEventListener("resize", resizeCanvas);

init().catch((error) => {
  setStatus(error.message);
});
