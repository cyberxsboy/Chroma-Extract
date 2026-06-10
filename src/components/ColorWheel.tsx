import { useRef, useEffect, MouseEvent } from "react";
import { hslToRgb, rgbToHsl, rgbToHexStr } from "../lib/colorExtractor";

interface ColorWheelProps {
  size: number;
  className?: string;
  onColorSelect: (rgb: [number, number, number]) => void;
  currentRgb?: [number, number, number];
}

export function ColorWheel({ size, className = "", onColorSelect, currentRgb }: ColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const radius = size / 2;
    const cx = radius;
    const cy = radius;

    const imageData = ctx.createImageData(size, size);
    const data = imageData.data;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance <= radius) {
          let angle = Math.atan2(dy, dx);
          let hue = (angle * 180) / Math.PI;
          if (hue < 0) hue += 360;

          const saturation = distance / radius;
          // Keep lightness at 0.5 for a vibrant and predictable color wheel
          const [r, g, b] = hslToRgb(hue, saturation, 0.5);

          const i = (y * size + x) * 4;
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = 255;
        } else {
          // Transparent outside the circle
          const i = (y * size + x) * 4;
          data[i] = 0;
          data[i + 1] = 0;
          data[i + 2] = 0;
          data[i + 3] = 0;
        }
      }
    }
    ctx.putImageData(imageData, 0, 0);
  }, [size]);

  const handleClick = (e: MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    
    // Scale for true coordinate matching in case of CSS transforms or flexible sizes
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    
    const radius = size / 2;
    const cx = radius;
    const cy = radius;

    const dx = x - cx;
    const dy = y - cy;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance <= radius) {
      let angle = Math.atan2(dy, dx);
      let hue = (angle * 180) / Math.PI;
      if (hue < 0) hue += 360;

      const saturation = distance / radius;
      // Extract RGB using 0.5 lightness for harmony matching
      const [r, g, b] = hslToRgb(hue, saturation, 0.5);
      onColorSelect([r, g, b]);
    }
  };

  let dotStyle: any = { display: "none" };
  if (currentRgb) {
    const [h, s] = rgbToHsl(currentRgb[0], currentRgb[1], currentRgb[2]);
    const angle = (h * Math.PI) / 180;
    // Map saturation to radius. 
    // We treat incoming color's saturation as distance factor.
    const radius = s * (size / 2);
    const dotX = size / 2 + Math.cos(angle) * radius;
    const dotY = size / 2 + Math.sin(angle) * radius;
    dotStyle = {
      display: "block",
      left: `${(dotX / size) * 100}%`,
      top: `${(dotY / size) * 100}%`,
      transform: "translate(-50%, -50%)",
      backgroundColor: rgbToHexStr(currentRgb[0], currentRgb[1], currentRgb[2]),
    };
  }

  return (
    <div className={`relative inline-block ${className}`} style={{ width: size, height: size }}>
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        onClick={handleClick}
        className="cursor-crosshair w-full h-full rounded-full border border-zinc-200 shadow-sm transition-transform active:scale-95"
        style={{ display: "block" }}
      />
      <div 
        className="absolute w-4 h-4 border-[2px] border-white rounded-full pointer-events-none shadow-md transition-all duration-300 ease-out"
        style={dotStyle} 
      />
    </div>
  );
}
