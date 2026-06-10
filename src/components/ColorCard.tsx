import React, { useState } from "react";
import { Check, Copy, Plus, Minus } from "lucide-react";
import { ExtractedColor, getBestTextColor, rgbToHsl, rgbToCmyk } from "../lib/colorExtractor";
import { getColorName } from "../lib/colorNamer";

interface ColorCardProps {
  color: ExtractedColor;
  isSelected: boolean;
  onSelect: () => void;
  onCopy: (value: string) => void;
  copiedValue: string | null;
  isComparing?: boolean;
  onToggleCompare?: () => void;
}

export const ColorCard: React.FC<ColorCardProps> = ({ color, isSelected, onSelect, onCopy, copiedValue, isComparing, onToggleCompare }) => {
  const [format, setFormat] = useState<"HEX" | "RGB" | "HSL" | "CMYK">("HEX");
  const contrastInfo = getBestTextColor(color.rgb[0], color.rgb[1], color.rgb[2]);
  const colorName = getColorName(color.rgb[0], color.rgb[1], color.rgb[2]);

  let displayValue = "";
  if (format === "HEX") {
    displayValue = color.hex.toUpperCase();
  } else if (format === "RGB") {
    displayValue = `RGB(${color.rgb.join(", ")})`;
  } else if (format === "HSL") {
    const [h, s, l] = rgbToHsl(color.rgb[0], color.rgb[1], color.rgb[2]);
    displayValue = `HSL(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
  } else if (format === "CMYK") {
    const [c, m, y, k] = rgbToCmyk(color.rgb[0], color.rgb[1], color.rgb[2]);
    displayValue = `CMYK(${c}%, ${m}%, ${y}%, ${k}%)`;
  }

  return (
    <div
      onClick={onSelect}
      className={`group relative flex flex-col sm:flex-row items-stretch border rounded-2xl overflow-hidden hover:shadow-md transition-all cursor-pointer ${
        isSelected ? "border-zinc-800 shadow-md ring-1 ring-zinc-800" : "border-zinc-200"
      }`}
    >
      {/* Color Swatch Panel */}
      <div
        className="h-16 sm:h-auto sm:w-20 md:w-24 shrink-0 transition-transform group-hover:scale-105 flex flex-col items-center justify-center font-medium"
        style={{ backgroundColor: color.hex, color: contrastInfo.textColor }}
        title={`推荐搭配${contrastInfo.textName}色文字`}
      >
        <span className="text-sm md:text-base opacity-90 hidden sm:inline-block">Aa</span>
      </div>

      {/* Color Details Panel */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-center bg-white relative">
        <div className="text-xs font-medium text-zinc-500 mb-1 line-clamp-1">{colorName}</div>
        <div className="flex justify-between items-start gap-2 mb-1">
          <div className="font-mono text-sm xl:text-base font-semibold text-zinc-900 tracking-tight flex-1 break-all pr-12">
            {displayValue}
          </div>
          <select 
            value={format}
            onChange={(e) => { e.stopPropagation(); setFormat(e.target.value as "HEX" | "RGB" | "HSL" | "CMYK"); }}
            onClick={(e) => e.stopPropagation()}
            className="absolute top-3 right-3 text-[10px] sm:text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-500 hover:text-zinc-700 rounded px-1.5 py-1 min-w-[60px] outline-none cursor-pointer border border-transparent hover:border-zinc-300 z-10 text-center"
          >
            <option value="HEX">HEX</option>
            <option value="RGB">RGB</option>
            <option value="HSL">HSL</option>
            <option value="CMYK">CMYK</option>
          </select>
        </div>
        
        <div className="flex flex-wrap items-center gap-2 mt-1 sm:mt-1.5 pr-8">
          <div className="text-[10px] sm:text-xs text-zinc-400">
             {color.percentage}% 占比
          </div>
          <div 
            className="px-1.5 py-0.5 rounded text-[10px] font-medium tracking-wide bg-zinc-100 text-zinc-500 cursor-help transition-colors hover:bg-zinc-200"
            title={`与${contrastInfo.textName}色文字对比度: ${contrastInfo.contrast}:1`}
          >
            WCAG {contrastInfo.grade}
          </div>
        </div>

        {/* Actions Container */}
        <div className="absolute right-3 sm:right-4 bottom-3 sm:bottom-4 sm:top-1/2 sm:-translate-y-1/2 flex items-center gap-1.5 z-10 lg:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          {/* Compare Action */}
          {onToggleCompare && (
            <button
              onClick={(e) => { e.stopPropagation(); onToggleCompare(); }}
              className={`p-2 rounded-full transition-colors shadow-sm sm:shadow-none ${
                isComparing 
                  ? "text-indigo-600 bg-indigo-50 hover:bg-indigo-100 opacity-100" 
                  : "text-zinc-400 hover:text-zinc-900 bg-zinc-50 hover:bg-zinc-100"
              }`}
              title={isComparing ? "从对比组移除" : "加入对比组"}
            >
              {isComparing ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          )}
          
          {/* Copy Action */}
          <button
            onClick={(e) => { e.stopPropagation(); onCopy(displayValue); }}
            className="text-zinc-400 hover:text-zinc-900 bg-zinc-50 hover:bg-zinc-100 p-2 rounded-full transition-colors shadow-sm sm:shadow-none"
            title="复制颜色代码"
          >
            {copiedValue === displayValue ? (
              <Check className="w-4 h-4 text-green-600" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
