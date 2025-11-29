import React, { useState, useCallback, useRef } from 'react';
import { 
  Upload, 
  Wand2, 
  Image as ImageIcon, 
  Download, 
  Sparkles, 
  Trash2,
  CheckCircle2,
  Copy,
  LayoutTemplate,
  AlertCircle,
  Play
} from 'lucide-react';
import { ComparisonSlider } from './components/ComparisonSlider';
import { ScanningOverlay } from './components/ScanningOverlay';
import { BatchSummary } from './components/BatchSummary';
import { cleanupImage, generateSmartCaptions } from './services/geminiService';
import { MediaItem, EnhancementPreset, AspectRatio, PRESET_DESCRIPTIONS } from './types';

const App: React.FC = () => {
  const [mediaQueue, setMediaQueue] = useState<MediaItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [batchSummary, setBatchSummary] = useState<{
    processed: number;
    success: number;
    failures: { fileName: string; reason: string }[];
  } | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeItem = mediaQueue.find(item => item.id === activeId);
  const pendingItemsCount = mediaQueue.filter(i => i.status === 'idle' || i.status === 'failed').length;

  // -- Actions --

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(Array.from(e.target.files));
    }
    // Reset input to allow re-uploading same file if needed
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const processFiles = (files: File[]) => {
    const newItems: MediaItem[] = files.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      file,
      originalPreview: URL.createObjectURL(file),
      processedPreview: null,
      status: 'idle',
      captions: null,
      selectedPreset: EnhancementPreset.CLEAN,
      selectedRatio: AspectRatio.ORIGINAL,
    }));

    setMediaQueue(prev => [...prev, ...newItems]);
    if (!activeId && newItems.length > 0) {
      setActiveId(newItems[0].id);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(Array.from(e.dataTransfer.files));
    }
  };

  const updateItem = (id: string, updates: Partial<MediaItem>) => {
    setMediaQueue(prev => prev.map(item => item.id === id ? { ...item, ...updates } : item));
  };

  const handleOneTapCleanup = async () => {
    if (!activeItem) return;
    
    // Update status to processing and clear previous errors
    updateItem(activeItem.id, { status: 'processing', error: undefined });

    try {
      // 1. Image Cleanup
      const processedImageBase64 = await cleanupImage(
        activeItem.file, 
        activeItem.selectedPreset, 
        activeItem.selectedRatio
      );

      // 2. Generate Captions
      const captions = await generateSmartCaptions(activeItem.file);

      // 3. Update State
      updateItem(activeItem.id, {
        status: 'completed',
        processedPreview: processedImageBase64,
        captions: captions
      });

    } catch (error: any) {
      console.error(error);
      const errorMessage = error.message || "An unexpected error occurred during cleanup.";
      updateItem(activeItem.id, { status: 'failed', error: errorMessage });
    }
  };

  const handleBatchCleanup = async () => {
    const itemsToProcess = mediaQueue.filter(item => item.status === 'idle' || item.status === 'failed');
    if (itemsToProcess.length === 0) return;

    const failures: { fileName: string; reason: string }[] = [];
    let successCount = 0;

    // Process sequentially to manage resources and provide steady feedback
    for (const item of itemsToProcess) {
      // Switch active view to current item being processed so user can see progress
      setActiveId(item.id);
      
      updateItem(item.id, { status: 'processing', error: undefined });

      try {
        const processedImageBase64 = await cleanupImage(item.file, item.selectedPreset, item.selectedRatio);
        const captions = await generateSmartCaptions(item.file);
        
        updateItem(item.id, { 
          status: 'completed', 
          processedPreview: processedImageBase64, 
          captions 
        });
        successCount++;
      } catch (error: any) {
        console.error(`Failed to process ${item.file.name}:`, error);
        const errorMessage = error.message || "Unknown error";
        
        updateItem(item.id, { status: 'failed', error: errorMessage });
        failures.push({ fileName: item.file.name, reason: errorMessage });
      }
    }

    setBatchSummary({
      processed: itemsToProcess.length,
      success: successCount,
      failures
    });
  };

  const deleteItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setMediaQueue(prev => {
      const filtered = prev.filter(item => item.id !== id);
      if (activeId === id) {
        setActiveId(filtered.length > 0 ? filtered[filtered.length - 1].id : null);
      }
      return filtered;
    });
  };

  // -- Render Helpers --

  const renderEmptyState = () => (
    <div 
      className={`flex flex-col items-center justify-center h-full border-2 border-dashed rounded-2xl transition-all duration-300 ${
        isDragOver ? 'border-indigo-500 bg-indigo-50 scale-[0.99]' : 'border-slate-300 hover:border-slate-400'
      }`}
      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
    >
      <div className="p-6 bg-white rounded-full shadow-lg mb-6">
        <Upload className="w-8 h-8 text-indigo-600" />
      </div>
      <h3 className="text-xl font-semibold text-slate-800 mb-2">Upload Photo</h3>
      <p className="text-slate-500 text-center max-w-xs mb-6">
        Drag & drop or tap to select. <br/> Supports JPG, PNG.
      </p>
      <button className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-medium shadow-md hover:bg-indigo-700 transition-colors">
        Select File
      </button>
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileUpload} 
        className="hidden" 
        accept="image/*"
        multiple
      />
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-slate-50 md:flex-row">
      
      {/* Batch Summary Modal */}
      {batchSummary && (
        <BatchSummary 
          summary={batchSummary} 
          onClose={() => setBatchSummary(null)} 
        />
      )}

      {/* --- Sidebar / Bottom Sheet (Controls) --- */}
      <div className="order-2 md:order-1 w-full md:w-80 bg-white border-t md:border-t-0 md:border-r border-slate-200 flex flex-col z-20 shadow-xl md:shadow-none h-[45%] md:h-full">
        
        {/* Header (Logo) */}
        <div className="p-6 border-b border-slate-100 hidden md:block">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
              <Sparkles size={18} />
            </div>
            <h1 className="font-bold text-lg text-slate-900 tracking-tight">One-Tap Cleanup</h1>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          
          {activeItem && activeItem.status !== 'processing' ? (
            <>
              {/* Presets */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Enhancement Style</label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.values(EnhancementPreset).map((preset) => (
                    <button
                      key={preset}
                      onClick={() => updateItem(activeItem.id, { selectedPreset: preset })}
                      className={`p-3 rounded-xl text-left border transition-all ${
                        activeItem.selectedPreset === preset
                          ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className={`w-3 h-3 rounded-full mb-2 ${
                        preset === EnhancementPreset.CLEAN ? 'bg-emerald-400' :
                        preset === EnhancementPreset.WARM ? 'bg-amber-400' :
                        preset === EnhancementPreset.CINEMATIC ? 'bg-teal-600' : 'bg-rose-500'
                      }`} />
                      <div className="text-sm font-medium text-slate-900 leading-tight">{preset}</div>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-500 italic mt-1">
                  {PRESET_DESCRIPTIONS[activeItem.selectedPreset]}
                </p>
              </div>

              {/* Crop / Ratio */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Smart Crop</label>
                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                  {Object.values(AspectRatio).map((ratio) => (
                    <button
                      key={ratio}
                      onClick={() => updateItem(activeItem.id, { selectedRatio: ratio })}
                      className={`px-4 py-2 rounded-lg text-sm font-medium border whitespace-nowrap transition-colors ${
                        activeItem.selectedRatio === ratio
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

               {/* Error Display for Single Item */}
               {activeItem.status === 'failed' && activeItem.error && (
                <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-start gap-2">
                  <AlertCircle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <h4 className="text-sm font-semibold text-red-700">Cleanup Failed</h4>
                    <p className="text-xs text-red-600 mt-1">{activeItem.error}</p>
                  </div>
                </div>
              )}

              {/* Generated Captions (Only when completed) */}
              {activeItem.status === 'completed' && activeItem.captions && (
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                    <Sparkles size={12} className="text-indigo-500"/> AI Generated
                  </label>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <h4 className="font-semibold text-slate-800 text-sm mb-1">{activeItem.captions.title}</h4>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {activeItem.captions.hashtags.map(tag => (
                        <span key={tag} className="text-xs text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <button className="mt-3 flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 transition-colors">
                      <Copy size={12} /> Copy to clipboard
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-10 text-slate-400">
              {activeItem?.status === 'processing' 
                ? <p className="animate-pulse">Analyzing image pixels...</p>
                : <p>Select an image to configure settings.</p>
              }
            </div>
          )}
        </div>

        {/* Studio Tray (Horizontal List) */}
        <div className="p-4 border-t border-slate-200 bg-slate-50">
          <div className="flex justify-between items-center mb-2">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Studio Tray</label>
            {pendingItemsCount > 1 && (
              <button 
                onClick={handleBatchCleanup}
                disabled={mediaQueue.some(i => i.status === 'processing')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 uppercase flex items-center gap-1 disabled:opacity-50"
              >
                <Play size={10} fill="currentColor"/> Clean All ({pendingItemsCount})
              </button>
            )}
          </div>
          
          <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
            {/* Add New Button */}
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="flex-shrink-0 w-16 h-16 rounded-lg border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400 hover:border-indigo-400 hover:text-indigo-500 transition-colors bg-white"
            >
              <Upload size={20} />
            </button>

            {mediaQueue.map((item) => (
              <div 
                key={item.id} 
                onClick={() => setActiveId(item.id)}
                className={`relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden cursor-pointer border-2 transition-all group ${
                  activeId === item.id ? 'border-indigo-600 ring-2 ring-indigo-100' : 'border-transparent hover:border-slate-300'
                }`}
              >
                <img 
                  src={item.processedPreview || item.originalPreview} 
                  className="w-full h-full object-cover" 
                  alt="thumbnail" 
                />
                
                {/* Status Indicator */}
                {item.status === 'completed' && (
                  <div className="absolute top-1 right-1 bg-green-500 rounded-full p-0.5 shadow-sm">
                    <CheckCircle2 size={10} className="text-white" />
                  </div>
                )}
                
                {/* Failed Indicator */}
                {item.status === 'failed' && (
                  <div className="absolute top-1 right-1 bg-red-500 rounded-full p-0.5 shadow-sm" title={item.error}>
                    <AlertCircle size={10} className="text-white" />
                  </div>
                )}
                
                {/* Delete Button */}
                <button 
                  onClick={(e) => deleteItem(item.id, e)}
                  className="absolute bottom-0 left-0 w-full bg-black/50 p-1 flex justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 size={12} className="text-white hover:text-red-300" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* --- Main Stage --- */}
      <div className="order-1 md:order-2 flex-1 flex flex-col relative h-[55%] md:h-full bg-slate-100">
        
        {/* Mobile Header */}
        <div className="md:hidden absolute top-0 left-0 right-0 p-4 z-10 bg-gradient-to-b from-slate-900/50 to-transparent pointer-events-none">
          <h1 className="text-white font-bold drop-shadow-md flex items-center gap-2">
            <Sparkles size={16} /> One-Tap Cleanup
          </h1>
        </div>

        {/* Canvas */}
        <div className="flex-1 p-4 md:p-8 flex items-center justify-center overflow-hidden">
          <div className="relative w-full h-full max-w-4xl max-h-[80vh] flex items-center justify-center">
            
            {!activeItem ? (
              renderEmptyState()
            ) : (
              <div className="relative w-full h-full flex items-center justify-center rounded-2xl overflow-hidden shadow-2xl bg-slate-800 ring-1 ring-slate-900/10">
                {activeItem.status === 'processing' && <ScanningOverlay />}
                
                {activeItem.status === 'completed' && activeItem.processedPreview ? (
                  <ComparisonSlider 
                    beforeImage={activeItem.originalPreview}
                    afterImage={activeItem.processedPreview}
                  />
                ) : (
                  <img 
                    src={activeItem.originalPreview} 
                    className="max-w-full max-h-full object-contain" 
                    alt="Original" 
                  />
                )}
              </div>
            )}

            {/* Floating Action Button (FAB) */}
            {activeItem && activeItem.status !== 'processing' && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-3 z-30">
                
                {activeItem.status === 'completed' ? (
                  <a 
                    href={activeItem.processedPreview!} 
                    download={`cleanup-${activeItem.id}.png`}
                    className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-full shadow-xl hover:bg-slate-800 transform hover:scale-105 transition-all font-medium"
                  >
                    <Download size={18} />
                    Download
                  </a>
                ) : (
                  <div className="flex gap-3">
                    <button 
                      onClick={handleOneTapCleanup}
                      className="flex items-center gap-2 px-8 py-3 bg-indigo-600 text-white rounded-full shadow-xl shadow-indigo-500/30 hover:bg-indigo-700 transform hover:scale-105 transition-all font-semibold text-lg"
                    >
                      {activeItem.status === 'failed' ? (
                         <>
                           <Wand2 size={20} /> Retry
                         </>
                      ) : (
                         <>
                           <Wand2 size={20} className="animate-pulse" /> One-Tap Cleanup
                         </>
                      )}
                    </button>
                    
                    {/* Secondary Batch Button if multiple are pending but user is focusing on one */}
                    {pendingItemsCount > 1 && (
                      <button 
                        onClick={handleBatchCleanup}
                        className="flex items-center gap-2 px-4 py-3 bg-white text-indigo-600 rounded-full shadow-xl hover:bg-indigo-50 transform hover:scale-105 transition-all font-semibold"
                        title="Clean all pending items"
                      >
                         <Play size={18} fill="currentColor" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;