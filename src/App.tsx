import { useState, useRef, ChangeEvent, DragEvent, useEffect, MouseEvent } from "react";
import { UploadCloud, Image as ImageIcon, Copy, Check, Palette, Sparkles, MousePointerClick, Download, History as HistoryIcon, Trash2, BarChart2, X, Plus, Pipette } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { extractColors, ExtractedColor, getBestTextColor, generateColorSchemes, ColorScheme, createThumbnail, mixColors, rgbToHexStr } from "./lib/colorExtractor";
import { ColorWheel } from "./components/ColorWheel";
import { ColorCard } from "./components/ColorCard";

interface HistoryItem {
  id: string;
  thumbnail: string;
  colors: ExtractedColor[];
  date: number;
}

export default function App() {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [colors, setColors] = useState<ExtractedColor[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [baseColor, setBaseColor] = useState<[number, number, number] | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [contrastGroup, setContrastGroup] = useState<ExtractedColor[]>([]);
  const [isPickerActive, setIsPickerActive] = useState(false);
  const [pickedColor, setPickedColor] = useState<{rgb: [number, number, number], hex: string, pos: {x: number, y: number}, mag?: {nX: number, nY: number, nW: number, nH: number}} | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("请上传有效的图像文件。");
      return;
    }

    setIsProcessing(true);
    const reader = new FileReader();
    
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      setImageSrc(dataUrl);
      
      try {
        const extracted = await extractColors(dataUrl, 10);
        setColors(extracted);
        if (extracted.length > 0) {
          setBaseColor(extracted[0].rgb);
        } else {
          setBaseColor(null);
        setIsPickerActive(false);
        setPickedColor(null);
        }
        
        // Save to history
        const thumbnail = await createThumbnail(dataUrl, 400); // 400px ensures small size
        setHistory((prev) => {
          const newItem: HistoryItem = {
            id: Date.now().toString(),
            thumbnail,
            colors: extracted,
            date: Date.now(),
          };
          return [newItem, ...prev].slice(0, 5); // Keep last 5
        });

      } catch (err) {
        console.error("Color extraction failed", err);
        alert("无法处理此图像，请重试。");
      } finally {
        setIsProcessing(false);
      }
    };
    
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  const copyToClipboard = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(null), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const exportSchemes = (format: "json" | "css") => {
    if (!baseColor) return;
    const schemes = generateColorSchemes(baseColor[0], baseColor[1], baseColor[2]);
    let content = "";
    let filename = "chroma-extract-schemes";
    let mimeType = "text/plain";

    if (format === "json") {
      const jsonObj = schemes.reduce((acc, s) => {
        // use english keys for formatting compatibility
        const key = s.name.includes("互补") ? "complementary" : 
                    s.name.includes("类比") ? "analogous" : "triadic";
        acc[key] = s.colors;
        return acc;
      }, {} as Record<string, string[]>);
      content = JSON.stringify(jsonObj, null, 2);
      filename += ".json";
      mimeType = "application/json";
    } else if (format === "css") {
      content = ":root {\n";
      schemes.forEach((scheme) => {
        const prefix = scheme.name.includes("互补") ? "complementary" : 
                       scheme.name.includes("类比") ? "analogous" : "triadic";
        scheme.colors.forEach((cHex, idx) => {
          content += `  --color-${prefix}-${idx + 1}: ${cHex};\n`;
        });
      });
      content += "}\n";
      filename += ".css";
      mimeType = "text/css";
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const loadHistoryItem = (item: HistoryItem) => {
    setImageSrc(item.thumbnail);
    setColors(item.colors);
    if (item.colors.length > 0) {
      setBaseColor(item.colors[0].rgb);
    } else {
      setBaseColor(null);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const clearHistory = () => {
    setHistory([]);
  };

  const getPixelColor = (e: MouseEvent<HTMLImageElement>, img: HTMLImageElement, cb: (rgb: [number,number,number], hex: string, mag: {nX: number, nY: number, nW: number, nH: number}) => void) => {
    const rect = img.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Adjust for object-contain
    let actualWidth = rect.width;
    let actualHeight = rect.height;
    let offsetX = 0;
    let offsetY = 0;

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = rect.width / rect.height;

    if (imgRatio > boxRatio) {
      actualHeight = rect.width / imgRatio;
      offsetY = (rect.height - actualHeight) / 2;
    } else {
      actualWidth = rect.height * imgRatio;
      offsetX = (rect.width - actualWidth) / 2;
    }

    const imageX = x - offsetX;
    const imageY = y - offsetY;

    if (imageX < 0 || imageY < 0 || imageX >= actualWidth || imageY >= actualHeight) return;

    const scaleX = img.naturalWidth / actualWidth;
    const scaleY = img.naturalHeight / actualHeight;
    
    const naturalX = Math.floor(imageX * scaleX);
    const naturalY = Math.floor(imageY * scaleY);
    
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
        ctx.drawImage(img, naturalX, naturalY, 1, 1, 0, 0, 1, 1);
        const data = ctx.getImageData(0,0,1,1).data;
        const rgb: [number, number, number] = [data[0], data[1], data[2]];
        const hex = rgbToHexStr(data[0], data[1], data[2]);
        cb(rgb, hex, {nX: naturalX, nY: naturalY, nW: img.naturalWidth, nH: img.naturalHeight});
    }
  };

  const handleImageClick = (e: MouseEvent<HTMLImageElement>) => {
    if (!isPickerActive) return;
    getPixelColor(e, e.currentTarget, (rgb, hex) => {
        const newColor: ExtractedColor = {
            hex,
            rgb,
            percentage: 0
        };
        
        setColors(prev => {
             const existIdx = prev.findIndex(c => c.hex === hex);
             const validPrev = existIdx >= 0 ? prev.filter((_, i) => i !== existIdx) : prev;
             return [newColor, ...validPrev];
        });
        setBaseColor(rgb);
        setIsPickerActive(false); 
        setPickedColor(null);
    });
  };

  const handleImageMouseMove = (e: MouseEvent<HTMLImageElement>) => {
    if (!isPickerActive) return;
    getPixelColor(e, e.currentTarget, (rgb, hex, mag) => {
        setPickedColor({ rgb, hex, pos: { x: e.clientX, y: e.clientY }, mag });
    });
  };

  const toggleCompare = (color: ExtractedColor) => {
    setContrastGroup(prev => {
      if (prev.find(c => c.hex === color.hex)) {
        return prev.filter(c => c.hex !== color.hex);
      }
      if (prev.length >= 2) {
        return [prev[1], color];
      }
      return [...prev, color];
    });
  };

  return (
    <div className="min-h-screen p-4 sm:p-6 md:p-8 lg:p-12 font-sans flex flex-col items-center w-full overflow-x-hidden">
      {/* Header */}
      <div className="w-full max-w-7xl mb-8 md:mb-10 text-center space-y-3 md:space-y-4">
        <div className="inline-flex items-center justify-center p-3 bg-zinc-100 rounded-2xl mb-1 md:mb-2 text-zinc-800">
          <Palette className="w-5 h-5 md:w-6 md:h-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-zinc-900">
          Chroma Extract
        </h1>
        <p className="text-sm md:text-base text-zinc-500 font-medium">实时图像色彩分析图谱</p>
      </div>

      <div className="w-full max-w-7xl flex flex-col lg:grid lg:grid-cols-2 gap-6 lg:gap-8 xl:gap-12">
        {/* Left Column: Uploader & Preview */}
        <div className="space-y-6 max-lg:space-y-0 max-lg:contents">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`
              max-lg:order-1
              relative flex flex-col items-center justify-center w-full h-48 sm:h-56 md:h-64 
              border-2 border-dashed rounded-3xl cursor-pointer transition-all duration-200
              ${
                isDragging
                  ? "border-zinc-800 bg-zinc-100/50"
                  : "border-zinc-300 hover:border-zinc-400 hover:bg-zinc-50/80"
              }
              ${imageSrc ? "hidden" : "flex"}
            `}
          >
            <UploadCloud
              className={`w-8 h-8 md:w-10 md:h-10 mb-3 md:mb-4 transition-colors ${
                isDragging ? "text-zinc-800" : "text-zinc-400"
              }`}
            />
            <div className="text-center space-y-1 px-4">
              <p className="text-sm md:text-base font-medium text-zinc-700">
                点击或拖拽图像文件至此
              </p>
              <p className="text-xs sm:text-sm text-zinc-500">
                支持 PNG, JPG, WebP, GIF, SVG 等格式
              </p>
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileInput}
              accept="image/*"
              className="hidden"
            />
          </div>

          {imageSrc && (
            <div 
               className={`max-lg:order-1 w-full rounded-3xl overflow-hidden bg-zinc-100 border border-zinc-200 shadow-sm group relative ${isPickerActive ? 'cursor-crosshair' : ''}`}
               onMouseLeave={() => setPickedColor(null)}
            >
              <img
                src={imageSrc}
                crossOrigin="anonymous"
                onMouseMove={handleImageMouseMove}
                onClick={handleImageClick}
                alt="Uploaded preview"
                className={`w-full h-auto object-contain max-h-[500px] transition-opacity duration-300 ${isProcessing ? "opacity-50" : "opacity-100"}`}
              />
              {!isProcessing && (
                <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                  <button
                    onClick={() => {
                        setIsPickerActive(!isPickerActive);
                        setPickedColor(null);
                    }}
                    className={`flex items-center gap-1.5 backdrop-blur text-sm font-medium px-4 py-2 rounded-full shadow-sm transition-colors ${isPickerActive ? 'bg-indigo-600/90 text-white' : 'bg-white/90 text-zinc-900 hover:bg-zinc-50'}`}
                  >
                    <Pipette className="w-4 h-4" />
                    {isPickerActive ? '取色中...' : '吸管取色'}
                  </button>
                  <button
                    onClick={() => {
                      setImageSrc(null);
                      setColors([]);
                      setBaseColor(null);
                      setIsPickerActive(false);
                      setPickedColor(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="bg-white/90 hover:bg-red-50 hover:text-red-600 backdrop-blur text-zinc-900 text-sm font-medium px-4 py-2 rounded-full shadow-sm transition-colors"
                  >
                    清除图像
                  </button>
                </div>
              )}
              {isProcessing && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-900"></div>
                </div>
              )}
            </div>
          )}

          {/* Smart Recommendations moved here */}
          {!isProcessing && baseColor && (
            <div className="max-lg:order-3 bg-white rounded-3xl border border-zinc-200 p-5 sm:p-6 shadow-sm w-full">
              <div className="mb-4 md:mb-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-zinc-100 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-500" />
                  <h2 className="text-sm md:text-base font-semibold text-zinc-800">
                    智能推荐配色
                  </h2>
                </div>
                <div className="flex items-center flex-wrap gap-2">
                  <div className="hidden xl:flex text-xs text-zinc-400 items-center mr-2">
                    <MousePointerClick className="w-3.5 h-3.5 mr-1" />
                    点击色卡切换基色
                  </div>
                  <button
                    onClick={() => exportSchemes("json")}
                    className="text-[11px] font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 px-2.5 py-1.5 rounded transition-colors flex items-center gap-1"
                    title="下载 JSON 格式"
                  >
                    <Download className="w-3 h-3" /> JSON
                  </button>
                  <button
                    onClick={() => exportSchemes("css")}
                    className="text-[11px] font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 px-2.5 py-1.5 rounded transition-colors flex items-center gap-1"
                    title="下载 CSS 变量格式"
                  >
                    <Download className="w-3 h-3" /> CSS
                  </button>
                </div>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-3">
                {/* Interactive Color Wheel */}
                <div className="flex flex-col items-center justify-center bg-zinc-50 border border-zinc-100 rounded-2xl p-4 min-h-[160px] sm:min-h-0">
                  <p className="text-zinc-400 text-xs mb-2 font-medium">交互式色轮选取</p>
                  <div className="flex-1 flex items-center justify-center">
                    <ColorWheel 
                      size={120} 
                      currentRgb={baseColor} 
                      onColorSelect={(rgb) => setBaseColor(rgb)} 
                    />
                  </div>
                </div>

                {/* Schemes Grid */}
                <div className="grid grid-cols-1 gap-3">
                  {generateColorSchemes(
                    baseColor[0], 
                    baseColor[1], 
                    baseColor[2]
                  ).map((scheme: ColorScheme, sIdx: number) => (
                    <div key={sIdx} className="flex flex-col justify-center bg-zinc-50 border border-zinc-100 rounded-xl p-2.5">
                      <h3 className="text-[11px] font-medium text-zinc-500 mb-1.5 pl-1">{scheme.name}</h3>
                      <div className="flex h-8 rounded-lg overflow-hidden shadow-sm border border-zinc-200/60">
                        {scheme.colors.map((cHex, cIdx) => {
                          const cRgbType = getBestTextColor(
                            parseInt(cHex.slice(1, 3), 16),
                            parseInt(cHex.slice(3, 5), 16),
                            parseInt(cHex.slice(5, 7), 16)
                          );
                          return (
                            <div 
                              key={cIdx} 
                              className="flex-1 flex items-center justify-center transition-all duration-300 hover:flex-[1.5] group relative cursor-pointer"
                              style={{ backgroundColor: cHex, color: cRgbType.textColor }}
                              onClick={() => copyToClipboard(cHex)}
                              title="点击复制"
                            >
                              <span 
                                className="opacity-0 group-hover:opacity-100 font-mono text-[9px] font-medium tracking-wide transition-opacity bg-white/90 backdrop-blur px-1 py-0.5 rounded shadow-sm text-zinc-900 absolute"
                              >
                                {copiedHex === cHex ? "已复制" : cHex.toUpperCase()}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* History */}
          {history.length > 0 && (
            <div className="max-lg:order-5 bg-white rounded-3xl border border-zinc-200 p-5 sm:p-6 shadow-sm w-full">
              <div className="mb-4 flex justify-between items-center gap-3 border-b border-zinc-100 pb-3">
                <div className="flex items-center gap-2">
                  <HistoryIcon className="w-5 h-5 text-emerald-500" />
                  <h2 className="text-sm md:text-base font-semibold text-zinc-800">
                    最近分析记录
                  </h2>
                </div>
                <button
                  onClick={clearHistory}
                  className="text-xs font-medium text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" /> 清空
                </button>
              </div>
              
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {history.slice(0, 4).map((item) => (
                  <div 
                    key={item.id} 
                    onClick={() => loadHistoryItem(item)}
                    className="group cursor-pointer flex flex-col border border-zinc-200 hover:border-zinc-300 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all"
                  >
                    <div className="aspect-[4/3] bg-zinc-100 overflow-hidden relative">
                      <img src={item.thumbnail} alt="History thumbnail" className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                    </div>
                    <div className="p-2 sm:p-3 bg-white flex flex-col gap-1.5 sm:gap-2">
                      <div className="flex h-2.5 sm:h-3 w-full rounded overflow-hidden shadow-sm opacity-90 group-hover:opacity-100 transition-opacity">
                        {item.colors.slice(0, 5).map((c, i) => (
                          <div key={i} className="flex-1" style={{ backgroundColor: c.hex }}></div>
                        ))}
                      </div>
                      <div className="text-[10px] text-zinc-400 font-medium">
                        {new Date(item.date).toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Extracted Palette Grid */}
        <div className="space-y-6 lg:space-y-8 max-lg:space-y-0 max-lg:contents">
          <div className="max-lg:order-2 max-lg:w-full bg-white rounded-3xl border border-zinc-200 p-5 sm:p-6 md:p-8 shadow-sm flex-col flex w-full">
            <div className="mb-5 md:mb-6 flex items-center gap-2 border-b border-zinc-100 pb-4">
            <ImageIcon className="w-5 h-5 text-zinc-400" />
            <h2 className="text-base md:text-lg font-semibold text-zinc-800">
              颜色解构图谱
            </h2>
          </div>

          {!imageSrc && !isProcessing && (
            <div className="h-48 flex items-center justify-center text-zinc-400 text-xs sm:text-sm text-center px-4">
              尚未上传图像，色彩图谱将在此显示。
            </div>
          )}

          {isProcessing && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-2 gap-4 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-20 sm:h-24 bg-zinc-100 rounded-2xl"></div>
              ))}
            </div>
          )}

          {!isProcessing && colors.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-2 gap-3 sm:gap-4">
              {colors.map((color, idx) => {
                const isSelected = baseColor && color.rgb[0] === baseColor[0] && color.rgb[1] === baseColor[1] && color.rgb[2] === baseColor[2];
                const isComparing = contrastGroup.some(c => c.hex === color.hex);
                return (
                  <ColorCard
                    key={`${color.hex}-${idx}`}
                    color={color}
                    isSelected={isSelected ?? false}
                    onSelect={() => setBaseColor(color.rgb)}
                    onCopy={copyToClipboard}
                    copiedValue={copiedHex}
                    isComparing={isComparing}
                    onToggleCompare={() => toggleCompare(color)}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Histogram moved here */}
        {!isProcessing && colors.length > 0 && (
          <div className="max-lg:order-4 max-lg:w-full bg-white rounded-3xl border border-zinc-200 p-5 sm:p-6 md:p-8 shadow-sm w-full">
            <div className="flex items-center gap-2 mb-6 border-b border-zinc-100 pb-4">
              <BarChart2 className="w-5 h-5 text-indigo-500" />
              <h2 className="text-base md:text-lg font-semibold text-zinc-800">色彩占比分布</h2>
            </div>
            <div className="h-48 sm:h-56 w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={colors} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <XAxis 
                    dataKey="hex" 
                    tick={{ fontSize: 10, fill: '#71717a' }} 
                    axisLine={false} 
                    tickLine={false} 
                    tickFormatter={(val) => val.toUpperCase().replace('#', '')}
                  />
                  <YAxis 
                    tickFormatter={(val) => `${val}%`} 
                    tick={{ fontSize: 10, fill: '#71717a' }} 
                    axisLine={false} 
                    tickLine={false} 
                  />
                  <Tooltip 
                    cursor={{ fill: '#f4f4f5', radius: 4 }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload as ExtractedColor;
                        return (
                          <div className="bg-white/95 backdrop-blur px-3 py-2 border border-zinc-200 rounded-lg shadow-sm">
                            <div className="flex items-center gap-2">
                              <div className="w-3 h-3 rounded-full border border-zinc-200" style={{ backgroundColor: data.hex }}></div>
                              <span className="text-xs font-mono font-bold text-zinc-900">{data.hex.toUpperCase()}</span>
                            </div>
                            <div className="text-xs text-zinc-500 mt-1 font-medium">占比: {data.percentage}%</div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="percentage" radius={[4, 4, 0, 0]} maxBarSize={40}>
                    {colors.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.hex} stroke="rgba(0,0,0,0.05)" strokeWidth={1} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>

      {/* Floating Contrast Preview Bar */}
      {contrastGroup.length === 2 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-white rounded-2xl shadow-xl border border-zinc-200 px-4 py-3 sm:px-6 w-[96%] max-w-[500px] z-[100] animate-in fade-in slide-in-from-bottom-8 duration-300">
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
            <div className="flex-1 flex w-full rounded-xl overflow-hidden shadow-inner ring-1 ring-black/5">
               <div 
                  className="flex-1 h-14 flex flex-col items-center justify-center font-bold" 
                  style={{ backgroundColor: contrastGroup[0].hex, color: contrastGroup[1].hex }}
                  title="背景色1, 前景色2"
               >
                  <span className="text-sm">文字对比</span>
                  <span className="font-mono text-[10px] opacity-80 font-normal">{contrastGroup[1].hex.toUpperCase()}</span>
               </div>
               <div 
                  className="flex-1 h-14 flex flex-col items-center justify-center font-bold" 
                  style={{ backgroundColor: contrastGroup[1].hex, color: contrastGroup[0].hex }}
                  title="背景色2, 前景色1"
               >
                  <span className="text-sm">文字对比</span>
                  <span className="font-mono text-[10px] opacity-80 font-normal">{contrastGroup[0].hex.toUpperCase()}</span>
               </div>
            </div>
            
            <div className="flex items-center gap-3 w-full sm:w-auto shrink-0 border-t sm:border-t-0 sm:border-l border-zinc-100 pt-3 sm:pt-0 sm:pl-6 justify-between sm:justify-start">
               <div className="flex flex-col items-center">
                 <span className="text-[10px] text-zinc-400 font-medium mb-1">混合色</span>
                 {(() => {
                    const mixed = mixColors(contrastGroup[0].rgb, contrastGroup[1].rgb);
                    const mixedHex = '#' + mixed.map(x => x.toString(16).padStart(2, '0')).join('');
                    return (
                        <div 
                          className="w-8 h-8 rounded-full shadow-inner ring-1 ring-black/5" 
                          style={{ backgroundColor: mixedHex }} 
                          title={`混合颜色: ${mixedHex.toUpperCase()}`}
                        ></div>
                    );
                 })()}
               </div>
               
               <button 
                 onClick={() => setContrastGroup([])} 
                 className="p-2 text-zinc-400 hover:text-red-500 bg-zinc-50 hover:bg-red-50 rounded-full transition-colors ml-2 sm:ml-4"
                 title="关闭对比"
               >
                 <X className="w-4 h-4" />
               </button>
            </div>
          </div>
        </div>
      )}

      {/* Picked color bubble */}
      {isPickerActive && pickedColor && pickedColor.mag && (
        <div 
          className="fixed pointer-events-none z-[110] flex flex-col items-center gap-2 transition-all duration-75"
          style={{ 
            left: pickedColor.pos.x + 15, 
            top: pickedColor.pos.y + 15 
          }}
        >
          {/* Magnifier Loupe */}
          <div className="w-24 h-24 rounded-full border-[3px] border-white shadow-xl overflow-hidden relative bg-zinc-100 ring-1 ring-black/10">
             <div 
                className="absolute inset-0"
                style={{
                   backgroundImage: `url(${imageSrc})`,
                   backgroundRepeat: 'no-repeat',
                   backgroundSize: `${pickedColor.mag.nW * 8}px ${pickedColor.mag.nH * 8}px`,
                   backgroundPosition: `${-pickedColor.mag.nX * 8 + 44}px ${-pickedColor.mag.nY * 8 + 44}px`,
                   imageRendering: 'pixelated'
                }}
             />
             {/* Center Crosshair */}
             <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[8px] h-[8px] border-[0.5px] border-black/50 ring-[0.5px] ring-white/50 box-border pointer-events-none shadow-sm"></div>
          </div>

          <div className="flex items-center gap-2 bg-white/95 backdrop-blur-md px-3 py-2 rounded-xl shadow-lg border border-zinc-200">
            <div className="w-6 h-6 rounded-md shadow-inner ring-1 ring-black/10" style={{ backgroundColor: pickedColor.hex }}></div>
            <div className="flex flex-col">
              <span className="text-xs font-mono font-bold text-zinc-900">{pickedColor.hex.toUpperCase()}</span>
              <span className="text-[10px] text-zinc-500">点击提取并设为基准</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
