"use client";

import { useEffect, useRef } from "react";

export function playTap() {
  tone(740, 0.045, "sine", 0.035);
}

export function playSelect() {
  tone(520, 0.09, "triangle", 0.04, 820);
}

export function playSuccess() {
  chime();
}

export function playError() {
  tone(294, 0.12, "square", 0.03);
  window.setTimeout(() => tone(196, 0.18, "square", 0.03), 90);
}

export function useFormTone(error?: string) {
  const previous = useRef("");
  useEffect(() => {
    if (!error) {
      previous.current = "";
      return;
    }
    if (error === previous.current) return;
    previous.current = error;
    playError();
  }, [error]);
}

export function playClaim() {
  burst();
  chime();
}

function audioContext() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const Context = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return null;
  if (!shared || shared.state === "closed") shared = new Context();
  if (shared.state === "suspended") void shared.resume();
  return shared;
}

function tone(frequency: number, duration: number, type: OscillatorType, level: number, slideTo?: number) {
  const audio = audioContext();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const at = audio.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + duration);
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(at);
  osc.stop(at + duration + 0.02);
}

function chime() {
  const audio = audioContext();
  if (!audio) return;
  [523, 659, 784, 1047].forEach((frequency, index) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const at = audio.currentTime + index * 0.07;
    osc.type = "triangle";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.08, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.28);
  });
}

let shared: AudioContext | null = null;

function burst() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.style.position = "fixed";
  canvas.style.inset = "0";
  canvas.style.zIndex = "80";
  canvas.style.pointerEvents = "none";
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);
  const context = canvas.getContext("2d");
  if (!context) {
    canvas.remove();
    return;
  }
  const colours = ["#c6ff3d", "#f5f5f2", "#9be15d"];
  const pieces = Array.from({ length: 70 }, () => ({
    x: canvas.width / 2 + (Math.random() - 0.5) * 80,
    y: canvas.height * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 12 - 4,
    size: 4 + Math.random() * 6,
    colour: colours[Math.floor(Math.random() * colours.length)] ?? colours[0],
    spin: Math.random() * 0.3,
    angle: Math.random() * 6,
  }));
  const started = performance.now();
  function frame(now: number) {
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const piece of pieces) {
      piece.vy += 0.25;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.angle += piece.spin;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.angle);
      context.fillStyle = piece.colour;
      context.fillRect(-piece.size / 2, -piece.size / 2, piece.size, piece.size * 0.6);
      context.restore();
    }
    if (now - started < 1400) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}
