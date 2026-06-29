import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, FileText, Loader2, RefreshCw, AlertCircle, CheckCircle2, Sliders, BookOpen, Activity, ExternalLink, Share2, Info, LayoutTemplate } from 'lucide-react';

const App = () => {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [base64Data, setBase64Data] = useState(null);
  const [mimeType, setMimeType] = useState(null);
  
  const [loading, setLoading] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('summary'); // summary, simulator, links

  // Simulator State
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

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(e.dataTransfer.files[0]);
      fileInputRef.current.files = dataTransfer.files;
      handleFileChange({ target: { files: dataTransfer.files } });
    }
  };

  const extractResearchModel = async () => {
    if (!base64Data) {
      setError('먼저 파일을 업로드해주세요.');
      return;
    }

    setLoading(true);
    setError(null);
    setParsedData(null);

    const promptText = `
    당신은 학술 논문 분석 전문가입니다. 첨부된 파일(이미지 또는 문서)에서 '연구모형(Research Model)'과 관련된 다이어그램이나 텍스트를 찾아 분석해주세요.
    반드시 JSON 형식으로 응답해야 합니다.
    `;

    const payload = {
      contents: [
        {
          role: "user",
          parts: [
            { text: promptText },
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Data
              }
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            hasModel: { type: "BOOLEAN", description: "연구모형이 존재하면 true, 아니면 false" },
            topic: { type: "STRING", description: "연구모형의 핵심 주제 요약" },
            independentVars: { type: "ARRAY", items: { type: "STRING" } },
            dependentVars: { type: "ARRAY", items: { type: "STRING" } },
            mediatingVars: { type: "ARRAY", items: { type: "STRING" } },
            moderatingVars: { type: "ARRAY", items: { type: "STRING" } },
            hypotheses: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  source: { type: "STRING", description: "원인 변수" },
                  target: { type: "STRING", description: "결과 변수" },
                  effect: { type: "STRING", description: "positive, negative, 또는 neutral" },
                  description: { type: "STRING", description: "관계에 대한 설명" }
                }
              }
            },
            searchKeywords: { type: "ARRAY", items: { type: "STRING" }, description: "Google Scholar 검색을 위한 관련 학술 키워드 3~5개" }
          },
          required: ["hasModel"]
        }
      }
    };

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;

    const fetchWithRetry = async (retries = 5) => {
      for (let i = 0; i < retries; i++) {
        try {
          const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!response.ok) throw new Error(`API 호출 실패: ${response.status}`);
          return await response.json();
        } catch (err) {
          if (i === retries - 1) throw err;
          await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
        }
      }
    };

    try {
      const data = await fetchWithRetry();
      const extractedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (extractedText) {
        const jsonResult = JSON.parse(extractedText);
        if (!jsonResult.hasModel) {
          setError('해당 파일에서 연구모형을 찾을 수 없습니다. 다른 파일을 업로드해주세요.');
        } else {
          setParsedData(jsonResult);
          
          // 시뮬레이터 초기값 설정 (입력 변수만 슬라이더 할당)
          const initSimVals = {};
          const targets = new Set(jsonResult.hypotheses?.map(h => h.target?.trim()));
          
          // 1. 명시적 독립변수 추가
          jsonResult.independentVars?.forEach(iv => {
            if (iv) initSimVals[iv.trim()] = 50;
          });
          
          // 2. 가설 중 결과(target)로 지목되지 않은 근본 원인(source) 변수도 추가
          jsonResult.hypotheses?.forEach(h => {
            const sName = h.source?.trim();
            if (sName && !targets.has(sName)) {
               initSimVals[sName] = 50;
            }
          });
          
          setSimulatorValues(initSimVals);
        }
      } else {
        setError('결과를 추출하지 못했습니다. 다른 파일을 시도해보세요.');
      }
    } catch (err) {
      console.error(err);
      setError('분석 중 오류가 발생했습니다. 지원되지 않는 파일 형식이거나 파일이 너무 클 수 있습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleSliderChange = (variable, value) => {
    setSimulatorValues(prev => ({
      ...prev,
      [variable]: parseInt(value, 10)
    }));
  };

  // 시뮬레이터 종속변수 계산 로직 (연쇄적 영향 고려 및 유연한 매칭)
  const calculateNodeValue = (nodeName, depth = 0) => {
    if (!parsedData?.hypotheses || depth > 5) return 50; // 무한 루프 방지
    
    let baseValue = 50;
    let hasInfluencers = false;

    parsedData.hypotheses.forEach(hypo => {
      const sName = hypo.source?.trim();
      const tName = hypo.target?.trim();
      const targetNode = nodeName?.trim();

      if (tName === targetNode && sName) {
        // 부모 노드 값 가져오기 (슬라이더 입력값이면 바로 사용, 아니면 재귀적으로 탐색)
        let sourceVal = 50;
        if (simulatorValues[sName] !== undefined) {
          sourceVal = simulatorValues[sName];
        } else {
          sourceVal = calculateNodeValue(sName, depth + 1);
        }

        const diff = sourceVal - 50;
        const effectStr = String(hypo.effect).toLowerCase();

        // 관계의 방향성에 따라 증감 계산 (유연한 텍스트 매칭)
        if (effectStr.includes('positive') || effectStr.includes('+') || effectStr.includes('정') || effectStr.includes('양')) {
          baseValue += diff * 0.6;
          hasInfluencers = true;
        } else if (effectStr.includes('negative') || effectStr.includes('-') || effectStr.includes('부') || effectStr.includes('음')) {
          baseValue -= diff * 0.6;
          hasInfluencers = true;
        }
      }
    });
    
    return hasInfluencers ? Math.max(0, Math.min(100, Math.round(baseValue))) : 50;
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
    <div className="min-h-screen bg-slate-50 py-6 px-4 sm:px-6 lg:px-8 font-sans text-slate-800 selection:bg-indigo-200">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="text-center space-y-3 pt-6 pb-4">
          <div className="inline-flex items-center justify-center p-3 bg-indigo-100 rounded-2xl mb-2 text-indigo-600">
            <Activity className="w-8 h-8" />
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
            연구모형 분석 & 시뮬레이터
          </h1>
          <p className="text-slate-500 max-w-2xl mx-auto text-sm md:text-base">
            논문 다이어그램이나 텍스트를 업로드하면 AI가 구조를 파악하고, 가설 기반의 인터랙티브 시뮬레이션을 제공합니다.
          </p>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          
          {/* Left Panel: Upload Area */}
          <div className="w-full lg:w-5/12 flex flex-col gap-4">
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-indigo-500" />
                파일 업로드
              </h2>
              <div 
                className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all duration-200 flex flex-col items-center justify-center min-h-[280px] ${
                  previewUrl ? 'border-indigo-300 bg-indigo-50/50' : 'border-slate-300 hover:border-indigo-400 hover:bg-slate-50 cursor-pointer'
                }`}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={!previewUrl ? () => fileInputRef.current.click() : undefined}
              >
                <input type="file" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
                
                {!previewUrl ? (
                  <div className="space-y-4 pointer-events-none">
                    <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center text-indigo-500 mx-auto">
                      <FileText className="w-8 h-8" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700 text-lg">파일을 드래그하거나 클릭하세요</p>
                      <p className="text-sm text-slate-400 mt-2">이미지 캡처본 또는 PDF 문서 (최대 10MB)</p>
                    </div>
                  </div>
                ) : (
                  <div className="w-full space-y-4">
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-white p-2 flex justify-center items-center aspect-auto min-h-[200px]">
                      {mimeType?.startsWith('image/') ? (
                        <img src={previewUrl} alt="Preview" className="max-h-60 object-contain rounded" />
                      ) : mimeType === 'application/pdf' ? (
                        <embed src={previewUrl} type="application/pdf" className="w-full h-60 rounded" />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-slate-400 py-10">
                          <FileText className="w-12 h-12 mb-3 opacity-50" />
                          <span className="text-sm font-medium">{file?.name}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex justify-between items-center bg-white px-4 py-3 rounded-xl border border-slate-100 shadow-sm">
                      <span className="truncate text-sm font-medium text-slate-600 max-w-[60%]">{file?.name}</span>
                      <button onClick={resetAll} className="text-xs font-bold text-rose-500 hover:text-rose-600 bg-rose-50 px-3 py-1.5 rounded-lg transition-colors">
                        다시 선택
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="mt-4 bg-rose-50 text-rose-700 p-4 rounded-xl flex items-start gap-3 text-sm border border-rose-100">
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <p className="leading-relaxed">{error}</p>
                </div>
              )}

              <button
                onClick={extractResearchModel}
                disabled={!base64Data || loading}
                className={`w-full mt-4 py-4 px-4 rounded-2xl text-white font-bold text-lg flex items-center justify-center gap-2 transition-all duration-300 ${
                  !base64Data ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                  : loading ? 'bg-indigo-400 cursor-wait' 
                  : 'bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200 hover:shadow-xl hover:-translate-y-0.5'
                }`}
              >
                {loading ? <><Loader2 className="w-6 h-6 animate-spin" /> 데이터 추출 및 분석 중...</> 
                         : <><RefreshCw className="w-6 h-6" /> 모형 분석 시작</>}
              </button>
            </div>
          </div>

          {/* Right Panel: Results & Simulator */}
          <div className="w-full lg:w-7/12 flex flex-col h-full min-h-[600px]">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden flex flex-col flex-1">
              
              {/* Tabs */}
              <div className="flex border-b border-slate-100 p-2 gap-2 bg-slate-50/50 overflow-x-auto custom-scrollbar">
                <button
                  onClick={() => setActiveTab('summary')}
                  disabled={!parsedData}
                  className={`flex-shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all ${
                    activeTab === 'summary' ? 'bg-white text-indigo-600 shadow-sm border border-slate-200' : 'text-slate-500 hover:bg-slate-100 disabled:opacity-50 disabled:hover:bg-transparent'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" /> 구조 요약
                </button>
                <button
                  onClick={() => setActiveTab('simulator')}
                  disabled={!parsedData}
                  className={`flex-shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all ${
                    activeTab === 'simulator' ? 'bg-white text-indigo-600 shadow-sm border border-slate-200' : 'text-slate-500 hover:bg-slate-100 disabled:opacity-50 disabled:hover:bg-transparent'
                  }`}
                >
                  <Sliders className="w-4 h-4" /> 가설 시뮬레이터
                </button>
                <button
                  onClick={() => setActiveTab('links')}
                  disabled={!parsedData}
                  className={`flex-shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all ${
                    activeTab === 'links' ? 'bg-white text-indigo-600 shadow-sm border border-slate-200' : 'text-slate-500 hover:bg-slate-100 disabled:opacity-50 disabled:hover:bg-transparent'
                  }`}
                >
                  <BookOpen className="w-4 h-4" /> 관련 자료
                </button>
              </div>

              {/* Content Area */}
              <div className="p-6 md:p-8 flex-1 overflow-y-auto">
                {!parsedData && !loading && (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4 py-20">
                    <LayoutTemplate className="w-16 h-16 opacity-20" />
                    <p className="text-center font-medium">좌측에서 파일을 업로드하고 분석을 시작하세요.</p>
                  </div>
                )}

                {loading && (
                  <div className="h-full flex flex-col items-center justify-center text-indigo-500 space-y-5 py-20">
                    <Loader2 className="w-12 h-12 animate-spin" />
                    <div className="text-center">
                      <p className="font-bold text-lg mb-1 animate-pulse">AI가 문서 구조를 해독 중입니다</p>
                      <p className="text-sm text-slate-400">변수와 가설 관계를 구조화하고 있습니다...</p>
                    </div>
                  </div>
                )}

                {parsedData && activeTab === 'summary' && (
                  <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
                    <div>
                      <h3 className="text-sm font-bold text-indigo-500 uppercase tracking-wider mb-2">핵심 주제</h3>
                      <p className="text-xl font-bold text-slate-800 leading-snug">{parsedData.topic}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-blue-50/50 p-5 rounded-2xl border border-blue-100">
                        <h4 className="font-bold text-blue-800 mb-3 flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-blue-500"></div> 독립 변수 (원인)
                        </h4>
                        <ul className="space-y-2">
                          {parsedData.independentVars?.length > 0 ? parsedData.independentVars.map((v, i) => (
                            <li key={i} className="bg-white px-3 py-2 rounded-lg text-sm shadow-sm border border-blue-50 font-medium text-slate-700">{v}</li>
                          )) : <li className="text-sm text-slate-400">없음</li>}
                        </ul>
                      </div>
                      
                      <div className="bg-emerald-50/50 p-5 rounded-2xl border border-emerald-100">
                        <h4 className="font-bold text-emerald-800 mb-3 flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-emerald-500"></div> 종속 변수 (결과)
                        </h4>
                        <ul className="space-y-2">
                          {parsedData.dependentVars?.length > 0 ? parsedData.dependentVars.map((v, i) => (
                            <li key={i} className="bg-white px-3 py-2 rounded-lg text-sm shadow-sm border border-emerald-50 font-medium text-slate-700">{v}</li>
                          )) : <li className="text-sm text-slate-400">없음</li>}
                        </ul>
                      </div>

                      {(parsedData.mediatingVars?.length > 0 || parsedData.moderatingVars?.length > 0) && (
                        <div className="bg-purple-50/50 p-5 rounded-2xl border border-purple-100 md:col-span-2">
                          <h4 className="font-bold text-purple-800 mb-3 flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-purple-500"></div> 매개 / 조절 변수
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {parsedData.mediatingVars?.map((v, i) => (
                              <span key={`med-${i}`} className="bg-white px-3 py-1.5 rounded-lg text-xs shadow-sm border border-purple-100 font-medium text-purple-700">매개: {v}</span>
                            ))}
                            {parsedData.moderatingVars?.map((v, i) => (
                              <span key={`mod-${i}`} className="bg-white px-3 py-1.5 rounded-lg text-xs shadow-sm border border-purple-100 font-medium text-pink-700">조절: {v}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">가설 및 관계</h3>
                      <div className="space-y-3">
                        {parsedData.hypotheses?.map((hypo, idx) => (
                          <div key={idx} className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100">
                            <div className="flex items-center gap-2 font-bold text-slate-700 min-w-max">
                              <span className="px-2 py-1 bg-slate-200 rounded text-xs">H{idx + 1}</span>
                              {hypo.source}
                            </div>
                            <div className="flex-1 flex items-center gap-2">
                              <div className="h-px bg-slate-300 flex-1 relative">
                                <div className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-500">
                                  {hypo.effect === 'positive' ? '+ (정의 관계)' : hypo.effect === 'negative' ? '- (부의 관계)' : '관계'}
                                </div>
                                <div className="absolute right-0 -top-1.5 w-3 h-3 border-t-2 border-r-2 border-slate-300 transform rotate-45"></div>
                              </div>
                            </div>
                            <div className="font-bold text-indigo-700 min-w-max bg-indigo-50 px-3 py-1 rounded-lg">
                              {hypo.target}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {parsedData && activeTab === 'simulator' && (
                  <div className="space-y-8 animate-in fade-in duration-500">
                    <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-2xl flex gap-3 items-start">
                      <Info className="w-5 h-5 text-indigo-500 flex-shrink-0 mt-0.5" />
                      <p className="text-sm text-indigo-800 leading-relaxed">
                        추출된 가설을 바탕으로 변수 간의 영향을 테스트합니다. 슬라이더를 움직여 <strong>독립/매개 변수</strong>의 수준을 변경하면, 가설 방향(+/-)에 따라 <strong>종속 변수</strong>의 예상 결과값이 실시간으로 변동됩니다.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                      {/* Controls (IVs) */}
                      <div className="space-y-6">
                        <h3 className="font-bold text-slate-800 border-b pb-2">영향 변수 조작 (입력)</h3>
                        {Object.keys(simulatorValues).map((iv) => (
                          <div key={iv} className="space-y-2">
                            <div className="flex justify-between items-end">
                              <label className="text-sm font-bold text-slate-700">{iv}</label>
                              <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">{simulatorValues[iv]}</span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="100" 
                              value={simulatorValues[iv]}
                              onChange={(e) => handleSliderChange(iv, e.target.value)}
                              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                            />
                            <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                              <span>Low</span>
                              <span>High</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Outcomes (DVs) */}
                      <div className="space-y-6 bg-slate-50 p-6 rounded-2xl border border-slate-100">
                        <h3 className="font-bold text-slate-800 border-b pb-2">예상 결과 (출력)</h3>
                        {/* 가설의 타겟이 되는 모든 변수(매개/종속)를 출력 결과로 표시 */}
                        {Array.from(new Set(parsedData.hypotheses?.map(h => h.target?.trim()))).filter(Boolean).map((dv) => {
                          const val = calculateNodeValue(dv);
                          let colorClass = "bg-emerald-500";
                          if (val < 30) colorClass = "bg-rose-400";
                          else if (val < 50) colorClass = "bg-amber-400";
                          else if (val > 70) colorClass = "bg-teal-500";

                          return (
                            <div key={dv} className="space-y-2">
                              <div className="flex justify-between items-center">
                                <span className="text-sm font-bold text-slate-800">{dv}</span>
                                <span className="text-lg font-black text-slate-800">{val}</span>
                              </div>
                              <div className="w-full h-4 bg-slate-200 rounded-full overflow-hidden">
                                <div 
                                  className={`h-full ${colorClass} transition-all duration-300 ease-out`} 
                                  style={{ width: `${val}%` }}
                                ></div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {parsedData && activeTab === 'links' && (
                  <div className="space-y-6 animate-in fade-in duration-500">
                    <p className="text-slate-600">추출된 핵심 키워드를 바탕으로 학술 자료를 바로 검색할 수 있습니다.</p>
                    <div className="grid gap-3">
                      {parsedData.searchKeywords?.map((keyword, idx) => (
                        <a 
                          key={idx}
                          href={`https://scholar.google.com/scholar?q=${encodeURIComponent(keyword)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl hover:border-indigo-300 hover:shadow-md transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                              <BookOpen className="w-5 h-5" />
                            </div>
                            <span className="font-bold text-slate-700 group-hover:text-indigo-700 transition-colors">
                              {keyword}
                            </span>
                          </div>
                          <ExternalLink className="w-5 h-5 text-slate-400 group-hover:text-indigo-500" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;