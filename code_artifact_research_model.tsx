import React, { useState, useRef } from 'react';
import { UploadCloud, FileText, Loader2, RefreshCw, AlertCircle, CheckCircle2, Sliders, BookOpen, Activity, ExternalLink, Info, LayoutTemplate } from 'lucide-react';

const App = () => {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [base64Data, setBase64Data] = useState(null);
  const [mimeType, setMimeType] = useState(null);
  
  const [loading, setLoading] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('summary');

  const [simulatorValues, setSimulatorValues] = useState({});

  const fileInputRef = useRef(null);
  const apiKey = "";

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setMimeType(selectedFile.type || 'application/octet-stream');
    setError(null);
    setParsedData(null);
    setActiveTab('summary');

    const reader = new FileReader();
    reader.onload = (event) => {
      setPreviewUrl(event.target.result);
      const base64 = event.target.result.split(',')[1];
      setBase64Data(base64);
    };
    reader.readAsDataURL(selectedFile);
  };

  const handleSliderChange = (variable, value) => {
    setSimulatorValues(prev => ({
      ...prev,
      [variable]: parseInt(value, 10)
    }));
  };

  const resetAll = () => {
    setFile(null);
    setPreviewUrl(null);
    setBase64Data(null);
    setMimeType(null);
    setParsedData(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4 font-sans text-slate-800">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="text-center space-y-3 pt-6 pb-4">
          <h1 className="text-4xl font-extrabold text-slate-900">
            연구모형 분석 & 시뮬레이터
          </h1>
          <p className="text-slate-500 max-w-2xl mx-auto">
            논문 다이어그램을 업로드하면 AI가 구조를 파악하고 시뮬레이션을 제공합니다.
          </p>
        </div>

        <div className="flex gap-8">
          <div className="w-5/12">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-lg font-bold mb-4">파일 업로드</h2>
              <div 
                className="border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer hover:border-indigo-400 hover:bg-slate-50"
                onClick={() => fileInputRef.current.click()}
              >
                {!previewUrl ? (
                  <div className="space-y-4">
                    <FileText className="w-16 h-16 mx-auto text-indigo-500" />
                    <div>
                      <p className="font-semibold text-slate-700">파일을 드래그하거나 클릭하세요</p>
                      <p className="text-sm text-slate-400">PDF, 이미지 지원</p>
                    </div>
                  </div>
                ) : (
                  <div className="w-full">
                    {mimeType?.startsWith('image/') ? (
                      <img src={previewUrl} alt="Preview" className="max-h-60 mx-auto rounded" />
                    ) : (
                      <div className="flex items-center justify-center text-slate-400 py-10">
                        <FileText className="w-12 h-12" />
                      </div>
                    )}
                    <p className="text-xs font-bold mt-3">{file?.name}</p>
                  </div>
                )}
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
              </div>

              {error && (
                <div className="mt-4 bg-rose-50 text-rose-700 p-4 rounded-xl text-sm border border-rose-100">
                  <AlertCircle className="w-5 h-5 inline mr-2" />
                  {error}
                </div>
              )}

              <button
                onClick={() => setParsedData({ hypotheses: [] })}
                className="w-full mt-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold"
              >
                분석 시작
              </button>
            </div>
          </div>

          <div className="w-7/12">
            {!parsedData ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center h-96 flex items-center justify-center">
                <div className="text-slate-400">
                  <LayoutTemplate className="w-16 h-16 mx-auto mb-4 opacity-20" />
                  <p>좌측에서 파일을 업로드하고 분석을 시작하세요.</p>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="flex border-b border-slate-100 p-2 gap-2 bg-slate-50">
                  <button
                    onClick={() => setActiveTab('summary')}
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                      activeTab === 'summary'
                        ? 'bg-white text-indigo-600 shadow-sm'
                        : 'text-slate-500 hover:bg-slate-100'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 inline mr-2" /> 구조 요약
                  </button>
                  <button
                    onClick={() => setActiveTab('simulator')}
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                      activeTab === 'simulator'
                        ? 'bg-white text-indigo-600 shadow-sm'
                        : 'text-slate-500 hover:bg-slate-100'
                    }`}
                  >
                    <Sliders className="w-4 h-4 inline mr-2" /> 가설 시뮬레이터
                  </button>
                </div>

                <div className="p-6">
                  {activeTab === 'summary' && (
                    <div className="space-y-4">
                      <p className="text-slate-600">분석된 연구모형의 구조가 표시됩니다.</p>
                    </div>
                  )}
                  {activeTab === 'simulator' && (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-500 mb-4">
                        슬라이더를 움직여 변수를 조작하고 결과를 확인하세요.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;