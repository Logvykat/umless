"use client";

import { useEffect, useRef } from "react";
import { isDark, onThemeChange } from "@/lib/theme";

// The timer ring's dither: 2px dots on a 4px grid.
const PITCH = 4;
const RADIUS = 1;

/**
 * The name set in dots, across the full width. Only dots that fit inside the letters
 * are drawn, so no edge ever slices through one.
 */
export function DitheredWordmark({ text, className }: { text: string; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const mask = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx || !mask) return;

    let drawnFor = "";
    const draw = () => {
      const width = canvas.parentElement?.clientWidth ?? 0;
      const dpr = window.devicePixelRatio;
      const key = `${width} ${dpr} ${isDark()}`;
      if (width === 0 || drawnFor === key) return;
      drawnFor = key;

      const { fontFamily, fontWeight, color } = getComputedStyle(canvas);
      const font = (size: number) => `${fontWeight} ${size}px ${fontFamily}`;

      // Scale the letters until their ink spans the container exactly.
      mask.font = font(100);
      const probe = mask.measureText(text);
      const size = (100 * width) / (probe.actualBoundingBoxLeft + probe.actualBoundingBoxRight);
      mask.font = font(size);
      const ink = mask.measureText(text);
      const height = Math.ceil(ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent);

      mask.canvas.width = width;
      mask.canvas.height = height;
      mask.font = font(size); // resizing resets it
      mask.fillText(text, ink.actualBoundingBoxLeft, ink.actualBoundingBoxAscent);
      const { data } = mask.getImageData(0, 0, width, height);
      const inside = (x: number, y: number) =>
        x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 127;

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let y = PITCH / 2; y < height; y += PITCH) {
        for (let x = PITCH / 2; x < width; x += PITCH) {
          // The dot covers the four pixels around (x, y).
          if (inside(x - 1, y - 1) && inside(x, y - 1) && inside(x - 1, y) && inside(x, y)) {
            ctx.moveTo(x + RADIUS, y);
            ctx.arc(x, y, RADIUS, 0, Math.PI * 2);
          }
        }
      }
      ctx.fill();
    };

    const observer = new ResizeObserver(draw);
    const unsubscribe = onThemeChange(draw);
    document.fonts.ready.then(() => {
      if (canvas.parentElement) observer.observe(canvas.parentElement);
    });
    return () => {
      observer.disconnect();
      unsubscribe();
    };
  }, [text]);

  return <canvas ref={canvasRef} aria-hidden className={className} />;
}
