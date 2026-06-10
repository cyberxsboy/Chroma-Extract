export interface ExtractedColor {
  hex: string;
  rgb: [number, number, number];
  percentage: number;
}

const rgbToHex = (r: number, g: number, b: number): string =>
  "#" +
  [r, g, b]
    .map((x) => {
      const hex = x.toString(16);
      return hex.length === 1 ? "0" + hex : hex;
    })
    .join("");

const colorDistance = (
  rgb1: [number, number, number],
  rgb2: [number, number, number]
): number => {
  return Math.sqrt(
    Math.pow(rgb1[0] - rgb2[0], 2) +
      Math.pow(rgb1[1] - rgb2[1], 2) +
      Math.pow(rgb1[2] - rgb2[2], 2)
  );
};

export const extractColors = async (
  imageUrl: string,
  maxColors: number = 8
): Promise<ExtractedColor[]> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "Anonymous"; // In case of external image, though user uploads are localized blobs/dataURLs
    
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Failed to get canvas context"));
        return;
      }

      // Downscale for performance while preserving enough detail for color extraction
      const MAX_SIZE = 250;
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > MAX_SIZE) {
          height *= MAX_SIZE / width;
          width = MAX_SIZE;
        }
      } else {
        if (height > MAX_SIZE) {
          width *= MAX_SIZE / height;
          height = MAX_SIZE;
        }
      }

      width = Math.floor(width);
      height = Math.floor(height);

      canvas.width = width;
      canvas.height = height;
      
      // Paint white background in case image is transparent SVG/PNG
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;

      const colorMap = new Map<
        string,
        { r: number; g: number; b: number; count: number }
      >();
      
      // Quantization level: smaller = more granular, larger = more grouped
      const QUANTIZATION = 32;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];

        // Ignore highly transparent pixels
        if (a < 125) continue;
        
        // Ignore pure white/black extremes if we want more vibrant colors, but 
        // since we want accurate spectrum, we keep them unless it's just pure white background.
        if (r > 250 && g > 250 && b > 250) continue; // skip pure white

        const qR = Math.round(r / QUANTIZATION) * QUANTIZATION;
        const qG = Math.round(g / QUANTIZATION) * QUANTIZATION;
        const qB = Math.round(b / QUANTIZATION) * QUANTIZATION;
        const key = `${qR},${qG},${qB}`;

        if (colorMap.has(key)) {
          const existing = colorMap.get(key)!;
          existing.r += r;
          existing.g += g;
          existing.b += b;
          existing.count++;
        } else {
          colorMap.set(key, { r, g, b, count: 1 });
        }
      }

      const sortedColors = Array.from(colorMap.values())
        .sort((a, b) => b.count - a.count)
        .map((v) => {
          const avgR = Math.round(v.r / v.count);
          const avgG = Math.round(v.g / v.count);
          const avgB = Math.round(v.b / v.count);
          return {
            rgb: [avgR, avgG, avgB] as [number, number, number],
            hex: rgbToHex(avgR, avgG, avgB),
            count: v.count,
          };
        });

      const distinctColors: typeof sortedColors = [];

      // Filter colors that are too visually similar
      for (const color of sortedColors) {
        if (distinctColors.length >= maxColors) break;
        let isSimilar = false;
        for (const distinct of distinctColors) {
          // Adjust threshold: higher means more visually distinct colors
          if (colorDistance(color.rgb, distinct.rgb) < 55) {
            isSimilar = true;
            break;
          }
        }
        if (!isSimilar) {
          distinctColors.push(color);
        }
      }

      // If we filtered too aggressively, fallback to top N regardless of similarity
      if (distinctColors.length === 0 && sortedColors.length > 0) {
        resolve(
          sortedColors.slice(0, maxColors).map((c) => ({
            hex: c.hex,
            rgb: c.rgb,
            percentage: 0, // Placeholder
          }))
        );
        return;
      }

      const totalValidPixels = distinctColors.reduce(
        (sum, c) => sum + c.count,
        0
      );

      resolve(
        distinctColors.map((c) => ({
          hex: c.hex,
          rgb: c.rgb,
          percentage: Math.max(1, Math.round((c.count / totalValidPixels) * 100)),
        }))
      );
    };

    img.onerror = () => {
      reject(new Error("Failed to load image"));
    };

    img.src = imageUrl;
  });
};

export const createThumbnail = (dataUrl: string, maxSize: number = 100): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      let { width, height } = img;
      if (width > height) {
         if (width > maxSize) {
            height *= maxSize / width;
            width = maxSize;
         }
      } else {
         if (height > maxSize) {
            width *= maxSize / height;
            height = maxSize;
         }
      }
      canvas.width = Math.floor(width);
      canvas.height = Math.floor(height);
      const ctx = canvas.getContext("2d");
      if (ctx) {
         ctx.fillStyle = "#ffffff";
         ctx.fillRect(0, 0, canvas.width, canvas.height);
         ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
         resolve(canvas.toDataURL("image/jpeg", 0.7));
      } else {
         resolve(dataUrl); // fallback
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
};

export const getLuminance = (r: number, g: number, b: number): number => {
  const a = [r, g, b].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
};

export const getContrastRatio = (l1: number, l2: number): number => {
  const lightest = Math.max(l1, l2);
  const darkest = Math.min(l1, l2);
  return (lightest + 0.05) / (darkest + 0.05);
};

export const getBestTextColor = (r: number, g: number, b: number) => {
  const l = getLuminance(r, g, b);
  const whiteContrast = getContrastRatio(l, 1);
  const blackContrast = getContrastRatio(l, 0);

  const bestContrast = Math.max(whiteContrast, blackContrast);
  const isWhite = whiteContrast > blackContrast;
  const textColor = isWhite ? "#ffffff" : "#000000";
  const textName = isWhite ? "白" : "黑";
  
  let grade = "Fail";
  if (bestContrast >= 7) grade = "AAA";
  else if (bestContrast >= 4.5) grade = "AA";
  else if (bestContrast >= 3) grade = "AA(大字)";

  return {
    contrast: bestContrast.toFixed(1),
    textColor,
    textName,
    grade,
  };
};

export const rgbToHexStr = (r: number, g: number, b: number): string =>
  "#" +
  [r, g, b]
    .map((x) => {
      const hex = x.toString(16);
      return hex.length === 1 ? "0" + hex : hex;
    })
    .join("");

export const rgbToHsl = (r: number, g: number, b: number) => {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [h * 360, s, l];
};

export const hslToRgb = (h: number, s: number, l: number) => {
  let r, g, b;
  h /= 360;
  if (s === 0) {
    r = g = b = l; // achromatic
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
};

export const rgbToCmyk = (r: number, g: number, b: number) => {
  let c = 1 - r / 255;
  let m = 1 - g / 255;
  let y = 1 - b / 255;
  let k = Math.min(c, Math.min(m, y));
  
  if (k === 1) {
    return [0, 0, 0, 100];
  }
  
  c = Math.round(((c - k) / (1 - k)) * 100);
  m = Math.round(((m - k) / (1 - k)) * 100);
  y = Math.round(((y - k) / (1 - k)) * 100);
  k = Math.round(k * 100);
  
  return [c, m, y, k];
};

export const mixColors = (c1: [number, number, number], c2: [number, number, number]): [number, number, number] => {
  return [
    Math.round((c1[0] + c2[0]) / 2),
    Math.round((c1[1] + c2[1]) / 2),
    Math.round((c1[2] + c2[2]) / 2),
  ];
};

export interface ColorScheme {
  name: string;
  colors: string[];
}

export const generateColorSchemes = (r: number, g: number, b: number): ColorScheme[] => {
  const [h, s, l] = rgbToHsl(r, g, b);

  const toHex = (hVal: number, sVal: number, lVal: number) => {
    const [rr, gg, bb] = hslToRgb(((hVal % 360) + 360) % 360, sVal, lVal);
    return rgbToHexStr(rr, gg, bb);
  };

  const baseHex = toHex(h, s, l);

  return [
    {
      name: "互补色 (Complementary)",
      colors: [baseHex, toHex(h + 180, s, l)],
    },
    {
      name: "类比色 (Analogous)",
      colors: [toHex(h - 30, s, l), baseHex, toHex(h + 30, s, l)],
    },
    {
      name: "三元色 (Triadic)",
      colors: [baseHex, toHex(h + 120, s, l), toHex(h + 240, s, l)],
    },
  ];
};
