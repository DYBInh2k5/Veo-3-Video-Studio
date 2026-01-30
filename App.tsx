import React, { useState, useEffect, useCallback, useRef } from 'react';
import { VeoModel, AspectRatio, Resolution, VideoGenerationRef } from './types';
import { GeminiService } from './services/geminiService';
import { LoadingSpinner } from './components/LoadingSpinner';

const App: React.FC = () => {
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState<VeoModel>(VeoModel.FAST);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [resolution, setResolution] = useState<Resolution>('720p');
  const [refImages, setRefImages] = useState<{ data: string; mimeType: string; preview: string }[]>([]);
  const [generations, setGenerations] = useState<VideoGenerationRef[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentStatus, setCurrentStatus] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      } else {
        // If not in AI Studio environment, assume process.env.API_KEY works
        setHasApiKey(true);
      }
    };
    checkKey();
  }, []);

  const handleOpenKeySelection = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      setHasApiKey(true);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    // Fix: Cast file as File to resolve 'unknown' type errors for .type and use in Blob-expecting functions
    Array.from(files).slice(0, 3 - refImages.length).forEach((file: File) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        setRefImages(prev => [
          ...prev,
          { 
            data: base64, 
            mimeType: file.type, 
            preview: URL.createObjectURL(file) 
          }
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setRefImages(prev => prev.filter((_, i) => i !== index));
  };

  const generateVideo = async () => {
    if (!prompt.trim()) return;

    setIsGenerating(true);
    setCurrentStatus('Khởi tạo...');
    
    const newGen: VideoGenerationRef = {
      id: Math.random().toString(36).substring(7),
      prompt,
      status: 'processing',
      model,
      createdAt: Date.now(),
    };

    setGenerations(prev => [newGen, ...prev]);

    try {
      const videoUrl = await GeminiService.generateVideo(
        { model, aspectRatio, resolution, prompt },
        (msg) => setCurrentStatus(msg),
        refImages.map(img => ({ data: img.data, mimeType: img.mimeType }))
      );

      setGenerations(prev => 
        prev.map(g => g.id === newGen.id ? { ...g, status: 'completed', videoUri: videoUrl } : g)
      );
      
      // Clear inputs
      setPrompt('');
      setRefImages([]);
    } catch (error: any) {
      console.error(error);
      const isAuthError = error.message === 'AUTH_REQUIRED';
      
      setGenerations(prev => 
        prev.map(g => g.id === newGen.id ? { 
          ...g, 
          status: 'failed', 
          error: isAuthError ? 'Yêu cầu chọn lại API Key trả phí.' : (error.message || 'Lỗi không xác định') 
        } : g)
      );

      if (isAuthError) {
        setHasApiKey(false);
        handleOpenKeySelection();
      }
    } finally {
      setIsGenerating(false);
      setCurrentStatus('');
    }
  };

  if (hasApiKey === false) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-950 text-white">
        <div className="max-w-md text-center space-y-6">
          <h1 className="text-4xl font-bold tracking-tight text-blue-400">Veo 3 Studio</h1>
          <p className="text-slate-400 text-lg">
            Để sử dụng các mô hình Veo 3.1, bạn cần chọn một API Key từ một dự án Google Cloud có tính phí (Paid project).
          </p>
          <a 
            href="https://ai.google.dev/gemini-api/docs/billing" 
            target="_blank" 
            className="text-blue-500 hover:underline block mb-4"
          >
            Xem tài liệu về thanh toán
          </a>
          <button
            onClick={handleOpenKeySelection}
            className="w-full py-4 px-6 bg-blue-600 hover:bg-blue-700 rounded-xl font-semibold transition-all shadow-lg shadow-blue-900/20"
          >
            Chọn API Key của bạn
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      {/* Header */}
      <header className="border-b border-slate-800/50 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <span className="font-bold text-lg">V</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-400">
              Veo 3 Video Studio
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs px-2 py-1 bg-green-500/10 text-green-400 rounded-full border border-green-500/20 font-medium">
              API Active
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Controls */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 shadow-xl">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <span className="w-2 h-6 bg-blue-500 rounded-full"></span>
              Cấu hình Video
            </h2>

            <div className="space-y-4">
              {/* Model Select */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Mô hình</label>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={() => setModel(VeoModel.FAST)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-all border ${model === VeoModel.FAST ? 'bg-blue-600 border-blue-500' : 'bg-slate-800 border-slate-700 hover:border-slate-600'}`}
                  >
                    Veo 3.1 Fast
                  </button>
                  <button 
                    onClick={() => setModel(VeoModel.HQ)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-all border ${model === VeoModel.HQ ? 'bg-blue-600 border-blue-500' : 'bg-slate-800 border-slate-700 hover:border-slate-600'}`}
                  >
                    Veo 3.1 (Refs)
                  </button>
                </div>
                <p className="mt-2 text-[10px] text-slate-500">
                  {model === VeoModel.FAST 
                    ? "Nhanh hơn, hỗ trợ 1080p và tỷ lệ 9:16." 
                    : "Hỗ trợ ảnh tham chiếu. Chỉ 720p, 16:9."}
                </p>
              </div>

              {/* Prompt */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Mô tả video (Prompt)</label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Một phi hành gia đang trượt ván trên vành đai sao Thổ, phong cách cyberpunk neon..."
                  className="w-full bg-slate-800/50 border border-slate-700 rounded-xl p-4 text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all h-32 resize-none"
                />
              </div>

              {/* Reference Images (Only for HQ) */}
              {model === VeoModel.HQ && (
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-2">
                    Ảnh tham chiếu (Tối đa 3)
                  </label>
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    {refImages.map((img, idx) => (
                      <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-slate-700">
                        <img src={img.preview} alt="Ref" className="w-full h-full object-cover" />
                        <button 
                          onClick={() => removeImage(idx)}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </div>
                    ))}
                    {refImages.length < 3 && (
                      <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="aspect-square rounded-lg border-2 border-dashed border-slate-700 hover:border-blue-500/50 hover:bg-blue-500/5 transition-all flex flex-col items-center justify-center text-slate-500"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        <span className="text-[10px]">Thêm ảnh</span>
                      </button>
                    )}
                  </div>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileChange} 
                    multiple 
                    accept="image/*" 
                    className="hidden" 
                  />
                </div>
              )}

              {/* Advanced Settings */}
              {model === VeoModel.FAST && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-2">Tỷ lệ</label>
                    <select 
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                      className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      <option value="16:9">Ngang (16:9)</option>
                      <option value="9:16">Dọc (9:16)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-2">Độ phân giải</label>
                    <select 
                      value={resolution}
                      onChange={(e) => setResolution(e.target.value as Resolution)}
                      className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      <option value="720p">720p</option>
                      <option value="1080p">1080p</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Action Button */}
              <button
                onClick={generateVideo}
                disabled={isGenerating || !prompt.trim()}
                className={`w-full py-4 rounded-xl font-bold text-lg shadow-lg flex items-center justify-center gap-3 transition-all ${isGenerating ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white hover:scale-[1.02] active:scale-95 shadow-blue-500/20'}`}
              >
                {isGenerating ? (
                  <>
                    <LoadingSpinner size="sm" />
                    <span>{currentStatus || "Đang tạo..."}</span>
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Tạo Video
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Tips Section */}
          <div className="p-4 bg-blue-500/5 border border-blue-500/20 rounded-xl">
            <h4 className="text-blue-400 text-sm font-semibold mb-2 flex items-center gap-1">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M11 3a1 1 0 10-2 0v1a1 1 0 102 0V3zM15.657 5.757a1 1 0 00-1.414-1.414l-.707.707a1 1 0 001.414 1.414l.707-.707zM18 10a1 1 0 01-1 1h-1a1 1 0 110-2h1a1 1 0 011 1zM5.05 6.464A1 1 0 106.464 5.05l-.707-.707a1 1 0 00-1.414 1.414l.707.707zM5 10a1 1 0 01-1 1H3a1 1 0 110-2h1a1 1 0 011 1zM8 16v-1a1 1 0 112 0v1a1 1 0 11-2 0zM13.464 15.05a1 1 0 010 1.414l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1z" />
              </svg>
              Mẹo nhỏ
            </h4>
            <p className="text-slate-400 text-xs leading-relaxed">
              Mô tả chi tiết về ánh sáng, phong cách nghệ thuật và góc quay sẽ giúp kết quả chính xác hơn. Ví dụ: "Góc quay điện ảnh 8k, phong cách anime Studio Ghibli, hoàng hôn màu vàng rực rỡ".
            </p>
          </div>
        </div>

        {/* Right Column: Results Gallery */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-semibold">Thư viện sáng tạo</h2>
            <span className="text-slate-500 text-sm">{generations.length} video</span>
          </div>

          <div className="space-y-6 overflow-y-auto max-h-[800px] pr-2 custom-scrollbar">
            {generations.length === 0 ? (
              <div className="h-96 border-2 border-dashed border-slate-800 rounded-3xl flex flex-col items-center justify-center text-slate-500">
                <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center mb-4">
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </div>
                <p>Bắt đầu tạo video đầu tiên của bạn ngay!</p>
              </div>
            ) : (
              generations.map((gen) => (
                <div 
                  key={gen.id} 
                  className={`bg-slate-900/60 border rounded-2xl overflow-hidden transition-all duration-300 ${gen.status === 'processing' ? 'border-blue-500/50' : 'border-slate-800'}`}
                >
                  <div className="p-4 flex items-start justify-between bg-slate-900/40">
                    <div className="flex-1 min-w-0 pr-4">
                      <p className="text-sm font-medium line-clamp-2 text-slate-200">{gen.prompt}</p>
                      <div className="flex items-center gap-3 mt-2">
                        <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500">
                          {gen.model === VeoModel.FAST ? 'Fast Mode' : 'High Quality'}
                        </span>
                        <span className="text-[10px] text-slate-600">
                          {new Date(gen.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                    {gen.status === 'processing' && (
                      <div className="flex items-center gap-2 text-blue-400 text-xs">
                        <LoadingSpinner size="sm" />
                        <span>Đang xử lý...</span>
                      </div>
                    )}
                    {gen.status === 'completed' && (
                      <a 
                        href={gen.videoUri} 
                        download={`veo-video-${gen.id}.mp4`}
                        className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white transition-colors"
                        title="Tải video"
                      >
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                      </a>
                    )}
                  </div>

                  <div className="relative aspect-video bg-black flex items-center justify-center">
                    {gen.status === 'completed' ? (
                      <video 
                        src={gen.videoUri} 
                        controls 
                        autoPlay 
                        muted 
                        loop 
                        className="w-full h-full"
                      />
                    ) : gen.status === 'failed' ? (
                      <div className="p-10 text-center">
                        <div className="text-red-500 mb-2">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <p className="text-red-400 text-sm">{gen.error}</p>
                        <button 
                          onClick={() => generateVideo()}
                          className="mt-4 text-xs font-semibold text-blue-400 hover:text-blue-300 underline"
                        >
                          Thử lại
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-4">
                        <LoadingSpinner size="lg" />
                        <p className="text-blue-400 text-sm font-medium animate-pulse">
                          {currentStatus || "Đang kết xuất vũ trụ của bạn..."}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      {/* Persistent Call to Action (Floating Progress if any) */}
      {isGenerating && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-sm px-4 z-50">
          <div className="bg-slate-900 border border-blue-500/50 rounded-2xl p-4 shadow-2xl shadow-blue-500/20 backdrop-blur-xl flex items-center gap-4">
            <LoadingSpinner size="md" />
            <div className="flex-1">
              <p className="text-sm font-bold text-white">Đang thực hiện yêu cầu</p>
              <p className="text-xs text-blue-400">{currentStatus}</p>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #1e293b;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #334155;
        }
      `}</style>
    </div>
  );
};

export default App;