import React, { useState, useRef, useEffect } from 'react';
import VisualBackground from './components/VisualBackground';
import { correctOCRText, processScannedDocument } from './services/geminiService';
import { ProcessingState } from './types';

// 19MB Safety Limit (API limit is ~20MB for inlineData)
const MAX_FILE_SIZE_BYTES = 19 * 1024 * 1024;

// SVG Icons
const UploadIcon = () => (
  <svg className="w-8 h-8 text-stone-500 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path></svg>
);

const PdfIcon = () => (
  <svg className="w-8 h-8 text-red-500/80 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
);

const FileIcon = () => (
  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
);

const DownloadIcon = () => (
  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
);

const RefreshIcon = () => (
  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
);

function App() {
  const [status, setStatus] = useState<ProcessingState>(ProcessingState.IDLE);
  const [rawContent, setRawContent] = useState<string>('');
  const [correctedContent, setCorrectedContent] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [inputType, setInputType] = useState<'text' | 'image' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Check file size immediately
    if (file.size > MAX_FILE_SIZE_BYTES) {
        setFileName(file.name);
        setStatus(ProcessingState.ERROR);
        setCorrectedContent(
            `⚠️ Dosya boyutu çok büyük (${(file.size / 1024 / 1024).toFixed(1)} MB). ` +
            `Lütfen 20MB'ın altındaki dosyaları yükleyin. Büyük PDF kitaplar için dosyayı 50-100 sayfalık parçalara bölerek yüklemeniz gerekmektedir.`
        );
        return;
    }

    setFileName(file.name);
    setStatus(ProcessingState.UPLOADING);

    // Reset previous state
    setRawContent('');
    setCorrectedContent('');

    const reader = new FileReader();

    if (file.type.includes('image') || file.type === 'application/pdf') {
      setInputType('image'); // Using 'image' mode for visual processing (works for PDF too)
      reader.onload = (e) => {
        const base64 = e.target?.result as string;
        // Store base64 but don't display raw content for PDFs/Images in the text area
        setRawContent(base64); 
        processFile(base64, file.type, 'image');
      };
      reader.readAsDataURL(file);
    } else if (file.type === 'text/plain') {
      setInputType('text');
      reader.onload = (e) => {
        const text = e.target?.result as string;
        setRawContent(text);
        processFile(text, file.type, 'text');
      };
      reader.readAsText(file);
    } else {
        alert("Please upload a Text file (.txt), PDF (.pdf), or Image (.jpg, .png).");
        setStatus(ProcessingState.IDLE);
    }
  };

  const processFile = async (content: string, mimeType: string, type: 'image' | 'text') => {
    setStatus(ProcessingState.PROCESSING);
    try {
      let result = '';
      if (type === 'text') {
        result = await correctOCRText(content);
      } else {
        // Remove data url prefix
        const base64Data = content.split(',')[1];
        result = await processScannedDocument(base64Data, mimeType);
      }

      // Extra check: if result is the specific error string, handle it as error state for UI
      if (result.includes("Could not generate text") || result.includes("Error:") || result.includes("processed but no text")) {
          setCorrectedContent(result); // Show the message
          setStatus(ProcessingState.ERROR);
      } else {
          setCorrectedContent(result);
          setStatus(ProcessingState.COMPLETE);
      }
    } catch (e) {
      console.error(e);
      setCorrectedContent("An unexpected network or API error occurred. If the file is large, please try splitting it.");
      setStatus(ProcessingState.ERROR);
    }
  };

  const downloadResult = () => {
    const element = document.createElement("a");
    const file = new Blob([correctedContent], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = `corrected_${fileName.replace(/\.[^/.]+$/, "")}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="relative min-h-screen w-full text-stone-800">
      <VisualBackground />

      <div className="relative z-10 max-w-6xl mx-auto px-4 py-12 md:py-20">
        {/* Header */}
        <header className="mb-16 text-center">
          <h2 className="text-sm uppercase tracking-[0.3em] text-stone-500 mb-4 font-semibold">Archive Restoration Project</h2>
          <h1 className="text-5xl md:text-7xl font-serif text-stone-900 mb-6 tracking-tight">
            Lumina OCR
          </h1>
          <p className="text-xl text-stone-600 max-w-2xl mx-auto font-light leading-relaxed">
            Advanced restoration for scanned books. We fix merged letters (ri/n), shadows, and grammatical errors. <br/>
            <span className="font-medium text-stone-800 mt-2 inline-block">Optimized for Turkish & English.</span>
          </p>
        </header>

        {/* Main Interface */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Panel: Upload & Info */}
          <div className="lg:col-span-4 space-y-6 sticky top-8">
            <div className="bg-white/80 backdrop-blur-xl p-8 rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-stone-100 transition-all hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)]">
              <h3 className="text-2xl font-serif mb-6">Source Material</h3>
              
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/png, image/jpeg, image/jpg, text/plain, application/pdf"
                onChange={handleFileSelect}
              />
              
              <button 
                onClick={triggerFileInput}
                disabled={status === ProcessingState.PROCESSING}
                className="w-full group relative overflow-hidden bg-stone-900 text-stone-50 px-6 py-6 rounded-lg transition-all hover:bg-stone-800 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="flex flex-col items-center justify-center relative z-10">
                  <div className="flex space-x-4 mb-3">
                    <UploadIcon />
                    <div className="w-px h-8 bg-stone-700"></div>
                    <PdfIcon />
                  </div>
                  <span className="font-medium text-lg">Upload PDF or Scan</span>
                  <span className="text-xs text-stone-400 mt-2 font-light tracking-wide">MAX SIZE: 20MB (~50-80 Pages)</span>
                </div>
              </button>

              {status === ProcessingState.PROCESSING && (
                <div className="mt-6 text-center">
                  <div className="inline-block w-6 h-6 border-2 border-stone-300 border-t-stone-900 rounded-full animate-spin mb-2"></div>
                  <p className="text-sm text-stone-500 animate-pulse">
                     Processing with Gemini 3 Pro...<br/>
                     <span className="text-xs opacity-70">Larger PDFs may take longer.</span>
                  </p>
                </div>
              )}

              {status === ProcessingState.ERROR && (
                 <div className="mt-6 p-4 bg-red-50 text-red-700 rounded-lg text-sm border border-red-100">
                   <strong>Processing Error:</strong> 
                   {correctedContent ? (
                     <span className="block mt-1">{correctedContent}</span>
                   ) : (
                     " Could not generate text. If the PDF is large (>20MB), please split it into smaller parts."
                   )}
                 </div>
              )}
            </div>

            <div className="hidden lg:block bg-white/60 backdrop-blur-md p-6 rounded-xl border border-stone-100">
              <h4 className="font-serif text-lg mb-3">Capabilities</h4>
              <ul className="space-y-3 text-sm text-stone-600">
                <li className="flex items-start">
                  <span className="mr-2 text-stone-400">01.</span>
                  <strong>Gemini 3 Pro:</strong> Using the most advanced model for complex layout analysis.
                </li>
                <li className="flex items-start">
                  <span className="mr-2 text-stone-400">02.</span>
                  <strong>Turkish Grammar:</strong> Fixes nonsensical phrases using dictionary logic.
                </li>
                <li className="flex items-start">
                  <span className="mr-2 text-stone-400">03.</span>
                  <strong>Character Fix:</strong> Separates 'm' into 'rn' or 'n' into 'ri' based on context.
                </li>
              </ul>
            </div>
          </div>

          {/* Right Panel: Results */}
          <div className="lg:col-span-8">
            <div className="bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl border border-stone-100 overflow-hidden min-h-[600px] flex flex-col">
              
              {/* Toolbar */}
              <div className="border-b border-stone-100 p-4 flex justify-between items-center bg-stone-50/50">
                <div className="flex items-center space-x-4">
                  <div className="flex items-center text-sm font-medium text-stone-600">
                    <span className={`w-2 h-2 rounded-full mr-2 ${status === ProcessingState.COMPLETE ? 'bg-green-500' : (status === ProcessingState.ERROR ? 'bg-red-500' : 'bg-stone-300')}`}></span>
                    Result
                  </div>
                  {fileName && <div className="flex items-center text-xs text-stone-400 bg-stone-100 px-2 py-1 rounded max-w-[200px] truncate"><FileIcon /> {fileName}</div>}
                </div>
                
                {status === ProcessingState.COMPLETE && (
                  <div className="flex space-x-2">
                    <button 
                      onClick={() => {
                        setCorrectedContent('');
                        setRawContent('');
                        setFileName('');
                        setStatus(ProcessingState.IDLE);
                      }}
                      className="flex items-center px-3 py-2 text-xs font-medium text-stone-600 hover:text-stone-900 transition-colors"
                    >
                      <RefreshIcon /> Reset
                    </button>
                    <button 
                      onClick={downloadResult}
                      className="flex items-center px-4 py-2 text-xs font-medium bg-stone-900 text-white rounded hover:bg-stone-800 transition-colors shadow-md"
                    >
                      <DownloadIcon /> Download .txt
                    </button>
                  </div>
                )}
              </div>

              {/* Content Area */}
              <div className="flex-grow p-8 md:p-12 relative">
                {status === ProcessingState.COMPLETE ? (
                  <div className="prose prose-stone max-w-none">
                    <p className="whitespace-pre-wrap text-lg leading-loose font-serif text-stone-800">
                      {correctedContent}
                    </p>
                  </div>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-stone-300">
                     {status === ProcessingState.PROCESSING ? (
                       <div className="max-w-md text-center space-y-4">
                         <div className="h-2 bg-stone-100 rounded-full overflow-hidden w-full">
                           <div className="h-full bg-stone-800 animate-[loading_2s_ease-in-out_infinite] w-1/2"></div>
                         </div>
                         <p className="font-serif text-xl text-stone-400">Analyzing document context (Turkish)...</p>
                       </div>
                     ) : (
                      <div className="text-center px-6">
                        <p className="text-6xl mb-4 opacity-20">Aa</p>
                        <p className="font-light mb-2">Upload a PDF or scan to see the restored result here.</p>
                        <p className="text-xs text-stone-400">For 300+ page books, please split the PDF into chunks under 20MB.</p>
                      </div>
                     )}
                  </div>
                )}
              </div>
              
              {/* Footer of Card */}
              <div className="bg-stone-50 p-4 text-xs text-center text-stone-400 border-t border-stone-100">
                Powered by Gemini 3 Pro • Optimized for Turkish Accessibility
              </div>
            </div>

            {/* Comparison / Raw View (Only if Text Input and Complete) */}
            {inputType === 'text' && status === ProcessingState.COMPLETE && (
              <div className="mt-8 opacity-60 hover:opacity-100 transition-opacity duration-500">
                <details className="group">
                  <summary className="flex items-center cursor-pointer list-none text-sm font-medium text-stone-500 mb-4">
                    <span className="mr-2 transition-transform group-open:rotate-90">▶</span>
                    View Original Raw Text
                  </summary>
                  <div className="bg-stone-100 p-6 rounded-lg border border-stone-200 font-mono text-xs text-stone-600 whitespace-pre-wrap leading-relaxed h-64 overflow-y-auto">
                    {rawContent}
                  </div>
                </details>
              </div>
            )}
          </div>

        </main>
      </div>

      <style>{`
        @keyframes loading {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
      `}</style>
    </div>
  );
}

export default App;