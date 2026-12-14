// Geluidseffecten, volledig gesynthetiseerd met WebAudio: geen audiobestanden nodig.
import { on, type FxEvent } from './bus';

let ctx: AudioContext | null = null;
let enabled = true;
let lastStamp = 0;
let lastHire = 0;

export function setSoundEnabled(v: boolean) {
  enabled = v;
}

function ac(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  // Na een paar seconden stilte de audio-thread pauzeren: anders kost hij continu processortijd.
  clearTimeout(idle);
  idle = setTimeout(() => void ctx?.suspend(), 3000);
  return ctx;
}
let idle: ReturnType<typeof setTimeout> | undefined;

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.08, delay = 0, slide?: number) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function thud(vol = 0.25) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  // korte ruisstoot + lage toon = stempel op papier
  const len = Math.floor(c.sampleRate * 0.06);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 900;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
  tone(110, 0.09, 'sine', 0.12, 0, 60);
}

const play = (e: FxEvent) => {
  if (!enabled) return;
  switch (e.type) {
    case 'stamp': {
      const now = performance.now();
      if (now - lastStamp < 45) return;
      lastStamp = now;
      thud();
      if (e.completed) {
        tone(880, 0.08, 'triangle', 0.05, 0.05);
        tone(1320, 0.12, 'triangle', 0.05, 0.11);
      }
      break;
    }
    case 'hire':
      if (performance.now() - lastHire < 350) return;
      lastHire = performance.now();
      tone(660, 0.07, 'square', 0.025);
      tone(990, 0.1, 'square', 0.025, 0.06);
      break;
    case 'mail':
      if (e.ok) tone(520 + Math.min(e.combo, 20) * 30, 0.07, 'triangle', 0.05);
      else tone(150, 0.2, 'sawtooth', 0.04);
      break;
    case 'promotion':
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.06, i * 0.07));
      break;
    case 'floor':
      [196, 262, 330].forEach((f, i) => tone(f, 0.14, 'square', 0.03, i * 0.07));
      break;
    case 'upgrade':
      [523, 659, 784].forEach((f, i) => tone(f, 0.12, 'triangle', 0.05, i * 0.06));
      break;
    case 'milestone':
      tone(1047, 0.08, 'triangle', 0.03); // heel subtiel
      break;
    case 'landmark':
      [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', 0.06, i * 0.09));
      break;
    case 'phase':
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.035, i * 0.12));
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f * 2, 0.35, 'triangle', 0.03, i * 0.12));
      break;
    case 'event':
      tone(1200, 0.08, 'sine', 0.06);
      tone(1600, 0.1, 'sine', 0.05, 0.07);
      break;
    case 'prestige':
      [784, 659, 523, 392, 523, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.05, i * 0.1));
      break;
  }
};

on(play);
