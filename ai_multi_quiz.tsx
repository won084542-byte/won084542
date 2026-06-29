import React, { useState, useRef, useEffect } from 'react';
import { 
  UploadCloud, 
  FileText, 
  CheckCircle, 
  AlertCircle, 
  ChevronRight, 
  RefreshCw, 
  BookOpen, 
  Image as ImageIcon,
  X,
  BrainCircuit,
  Award,
  Lightbulb
} from 'lucide-react';

const apiKey = ""; // 실행 환경에서 자동으로 주입됩니다.

// --- API Helper ---
const callGeminiAPI = async (prompt, images = [], retries = 3, isJson = true) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
  
  const parts = [{ text: prompt }];
  
  if (images && images.length > 0) {
    images.forEach(img => {
      // img.data is base64 string, img.mimeType is like 'image/jpeg'
      const base64Data = img.data.split(',')[1] || img.data;
      parts.push({
        inlineData: {
          mimeType: img.mimeType,
          data: base64Data
        }
      });
    });
  }

  const payload = {
    contents: [{ parts }],
    generationConfig: isJson ? { responseMimeType: "application/json" } : {}
  };

  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.status}`);
      }

      const data = await response.json();
      const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!textResponse) throw new Error("No text response from API");

      if (isJson) {
        try {
          return JSON.parse(textResponse);
        } catch (e) {
          // Fallback parsing if model returned markdown wrapped JSON
          const cleanJson = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
          return JSON.parse(cleanJson);
        }
      }
      return textResponse;
    } catch (error) {
      console.error(`Attempt ${i + 1} failed:`, error);
      if (i === retries - 1) throw error;
      await delay(Math.pow(2, i) * 1000); // Exponential backoff
    }
  }
};

// --- Components ---

const Stepper = ({ currentStep }) => {
  const steps = [
    { id: 1, name: '자료 업로드', icon: UploadCloud },
    { id: 2, name: '문제 풀이', icon: FileText },
    { id: 3, name: '결과 및 오답노트', icon: CheckCircle },
  ];

  return (
    <div className="flex items-center justify-center w-full mb-8">
      {steps.map((step, index) => {
        const Icon = step.icon;
        const isActive = currentStep >= step.id;
        const isCurrent = currentStep === step.id;
        
        return (
          <React.Fragment key={step.id}>
            <div className="flex flex-col items-center">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-300 ${
                isActive ? 'bg-indigo-600 text-white shadow-md' : 'bg-gray-200 text-gray-400'
              } ${isCurrent ? 'ring-4 ring-indigo-100' : ''}`}>
                <Icon size={20} />
              </div>
              <span className={`text-xs mt-2 font-medium ${isActive ? 'text-indigo-800' : 'text-gray-400'}`}>
                {step.name}
              </span>
            </div>
            {index < steps.length - 1 && (
              <div className={`w-16 sm:w-32 h-1 mx-2 sm:mx-4 rounded-full transition-colors duration-300 ${
                currentStep > step.id ? 'bg-indigo-600' : 'bg-gray-200'
              }`} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default function App() {
  const [step, setStep] = useState(1);
  const [loadingMsg, setLoadingMsg] = useState("");
  
  // Data States
  const [textContent, setTextContent] = useState("");
  const [images, setImages] = useState([]);
  const fileInputRef = useRef(null);
  
  const [quizData, setQuizData] = useState([]);
  const [userAnswers, setUserAnswers] = useState({});
  const [analysis, setAnalysis] = useState(null);

  // --- Handlers ---
  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        setImages(prev => [...prev, {
          id: Date.now() + Math.random(),
          mimeType: file.type,
          data: event.target.result
        }]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (id) => {
    setImages(images.filter(img => img.id !== id));
  };

  const generateQuiz = async () => {
    if (!textContent.trim() && images.length === 0) {
      alert("학습할 자료(텍스트 또는 이미지)를 입력해주세요.");
      return;
    }

    setLoadingMsg("AI가 학습 자료를 분석하여 맞춤형 퀴즈를 생성하고 있습니다...");
    setStep(1.5); // Loading step for generation

    const prompt = `
      당신은 최고의 교육 전문가입니다. 제공된 학습 자료(텍스트 및 이미지)를 바탕으로 핵심을 찌르는 5개의 객관식 문제를 만들어주세요.
      반드시 아래 제시된 JSON 스키마에 맞게 응답해야 합니다.
      
      JSON 스키마:
      {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": { "type": "number", "description": "문제 번호 (1부터 시작)" },
            "question": { "type": "string", "description": "문제 내용" },
            "options": {
              "type": "array",
              "items": { "type": "string" },
              "description": "정확히 4개의 보기"
            },
            "correctAnswer": { "type": "number", "description": "정답의 인덱스 (0~3 사이)" },
            "explanation": { "type": "string", "description": "정답에 대한 상세한 해설" },
            "topic": { "type": "string", "description": "이 문제와 관련된 구체적인 핵심 개념 또는 주제명" }
          },
          "required": ["id", "question", "options", "correctAnswer", "explanation", "topic"]
        }
      }

      학습 자료 텍스트:
      ${textContent || "이미지 자료만 제공됨"}
    `;

    try {
      const generatedQuiz = await callGeminiAPI(prompt, images, 3, true);
      if (Array.isArray(generatedQuiz) && generatedQuiz.length > 0) {
        setQuizData(generatedQuiz);
        setUserAnswers({});
        setStep(2);
      } else {
        throw new Error("Invalid quiz data format");
      }
    } catch (error) {
      console.error(error);
      alert("퀴즈 생성에 실패했습니다. 자료를 다시 확인하거나 잠시 후 시도해주세요.");
      setStep(1);
    }
  };

  const selectAnswer = (questionId, optionIndex) => {
    setUserAnswers(prev => ({
      ...prev,
      [questionId]: optionIndex
    }));
  };

  const submitQuiz = async () => {
    if (Object.keys(userAnswers).length < quizData.length) {
      alert("모든 문제를 풀어주세요!");
      return;
    }

    setLoadingMsg("AI가 답안을 채점하고 취약점을 분석하여 오답노트를 작성 중입니다...");
    setStep(2.5); // Loading step for analysis

    const resultData = quizData.map(q => ({
      question: q.question,
      topic: q.topic,
      userAnswerIndex: userAnswers[q.id],
      correctAnswerIndex: q.correctAnswer,
      isCorrect: userAnswers[q.id] === q.correctAnswer
    }));

    const score = resultData.filter(r => r.isCorrect).length;
    const total = resultData.length;

    const evalPrompt = `
      사용자가 방금 퀴즈를 풀었습니다. ${total}문제 중 ${score}문제를 맞췄습니다.
      다음은 각 문제에 대한 사용자의 결과입니다:
      ${JSON.stringify(resultData, null, 2)}

      이 결과를 바탕으로 사용자의 현재 학습 상태를 분석해주세요.
      반드시 아래 JSON 스키마를 엄격히 준수하여 응답하세요.

      JSON 스키마:
      {
        "type": "object",
        "properties": {
          "overallComment": { "type": "string", "description": "점수에 따른 전반적인 격려 및 평가 한 줄 평" },
          "weakPoints": {
            "type": "array",
            "items": { "type": "string" },
            "description": "틀린 문제의 topic을 기반으로 파악한 사용자의 취약 개념 2~3가지. 다 맞았다면 심화 학습 주제 추천."
          },
          "studyAdvice": { "type": "string", "description": "취약점을 극복하기 위한 구체적이고 실천 가능한 학습 조언" }
        },
        "required": ["overallComment", "weakPoints", "studyAdvice"]
      }
    `;

    try {
      const evaluation = await callGeminiAPI(evalPrompt, [], 3, true);
      setAnalysis({
        score,
        total,
        ...evaluation
      });
      setStep(3);
    } catch (error) {
      console.error(error);
      alert("결과 분석에 실패했습니다. 다시 시도해주세요.");
      setStep(2);
    }
  };

  const resetAll = () => {
    setTextContent("");
    setImages([]);
    setQuizData([]);
    setUserAnswers({});
    setAnalysis(null);
    setStep(1);
  };

  // --- Views ---

  const renderUploadView = () => (
    <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8 animate-fade-in border border-indigo-50">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">학습 자료 업로드</h2>
        <p className="text-gray-500 text-sm">PDF 노트, 교과서 사진, 요약 텍스트 등 무엇이든 올려주세요. AI가 분석하여 퀴즈를 만들어 드립니다.</p>
      </div>

      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
            <FileText size={16} className="mr-2 text-indigo-600"/> 텍스트 자료 입력
          </label>
          <textarea
            value={textContent}
            onChange={(e) => setTextContent(e.target.value)}
            className="w-full h-40 p-4 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none text-gray-700"
            placeholder="여기에 학습할 내용을 복사하여 붙여넣으세요..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
            <ImageIcon size={16} className="mr-2 text-indigo-600"/> 이미지 자료 추가 (옵션)
          </label>
          <div 
            className="border-2 border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center text-center hover:bg-gray-50 transition-colors cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadCloud size={40} className="text-indigo-400 mb-4" />
            <p className="text-gray-600 font-medium mb-1">클릭하여 이미지 업로드</p>
            <p className="text-xs text-gray-400">교재 사진, 필기 노트 등을 스캔하여 올려주세요</p>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImageUpload} 
              multiple 
              accept="image/*" 
              className="hidden" 
            />
          </div>

          {images.length > 0 && (
            <div className="flex gap-4 mt-4 overflow-x-auto pb-2">
              {images.map((img) => (
                <div key={img.id} className="relative flex-shrink-0 group">
                  <img src={img.data} alt="uploaded" className="w-24 h-24 object-cover rounded-lg border border-gray-200" />
                  <button 
                    onClick={() => removeImage(img.id)}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-md"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <button 
          onClick={generateQuiz}
          disabled={!textContent.trim() && images.length === 0}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <BrainCircuit className="mr-2" />
          AI 맞춤형 퀴즈 생성 시작
        </button>
      </div>
    </div>
  );

  const renderLoadingView = () => (
    <div className="bg-white rounded-2xl shadow-xl p-12 flex flex-col items-center justify-center min-h-[400px] animate-fade-in">
      <RefreshCw size={48} className="text-indigo-600 animate-spin mb-6" />
      <h3 className="text-xl font-bold text-gray-800 mb-2">분석 중입니다...</h3>
      <p className="text-gray-500 text-center">{loadingMsg}</p>
    </div>
  );

  const renderQuizView = () => (
    <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8 animate-fade-in border border-indigo-50">
      <div className="flex justify-between items-center mb-8 border-b pb-4">
        <h2 className="text-2xl font-bold text-gray-800 flex items-center">
          <FileText className="mr-2 text-indigo-600" /> 맞춤형 퀴즈
        </h2>
        <span className="bg-indigo-100 text-indigo-800 text-sm font-semibold px-3 py-1 rounded-full">
          총 {quizData.length}문제
        </span>
      </div>

      <div className="space-y-10">
        {quizData.map((q, index) => (
          <div key={q.id} className="bg-gray-50 p-6 rounded-xl border border-gray-100">
            <div className="mb-4">
              <span className="text-sm font-bold text-indigo-500 mb-1 block">Question {index + 1}</span>
              <h3 className="text-lg font-semibold text-gray-800">{q.question}</h3>
            </div>
            
            <div className="space-y-3">
              {q.options.map((opt, optIdx) => {
                const isSelected = userAnswers[q.id] === optIdx;
                return (
                  <div 
                    key={optIdx}
                    onClick={() => selectAnswer(q.id, optIdx)}
                    className={`p-4 rounded-lg border-2 cursor-pointer transition-all flex items-center ${
                      isSelected 
                        ? 'border-indigo-500 bg-indigo-50 shadow-sm' 
                        : 'border-gray-200 bg-white hover:border-indigo-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center mr-3 ${
                      isSelected ? 'border-indigo-500' : 'border-gray-300'
                    }`}>
                      {isSelected && <div className="w-3 h-3 bg-indigo-500 rounded-full" />}
                    </div>
                    <span className={`text-base ${isSelected ? 'font-medium text-indigo-900' : 'text-gray-700'}`}>
                      {opt}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-10 border-t pt-6">
        <button 
          onClick={submitQuiz}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center"
        >
          제출 및 결과 분석하기
          <ChevronRight className="ml-2" />
        </button>
      </div>
    </div>
  );

  const renderResultView = () => {
    if (!analysis) return null;
    
    const percentage = Math.round((analysis.score / analysis.total) * 100);
    let scoreColor = 'text-green-500';
    if (percentage < 60) scoreColor = 'text-red-500';
    else if (percentage < 80) scoreColor = 'text-yellow-500';

    const incorrectQuestions = quizData.filter(q => userAnswers[q.id] !== q.correctAnswer);

    return (
      <div className="space-y-6 animate-fade-in">
        {/* 요약 카드 */}
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-indigo-50 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full -mr-10 -mt-10 opacity-50"></div>
          
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="flex-shrink-0 text-center">
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90 absolute">
                  <circle cx="64" cy="64" r="56" fill="none" stroke="#f3f4f6" strokeWidth="12" />
                  <circle cx="64" cy="64" r="56" fill="none" stroke={percentage >= 80 ? "#10b981" : percentage >= 60 ? "#f59e0b" : "#ef4444"} strokeWidth="12" strokeDasharray={`${2 * Math.PI * 56}`} strokeDashoffset={`${2 * Math.PI * 56 * (1 - percentage / 100)}`} className="transition-all duration-1000 ease-out" />
                </svg>
                <div className="flex flex-col items-center">
                  <span className={`text-3xl font-bold ${scoreColor}`}>{analysis.score}</span>
                  <span className="text-gray-400 text-sm">/ {analysis.total}</span>
                </div>
              </div>
            </div>
            
            <div className="flex-grow text-center md:text-left z-10">
              <h2 className="text-2xl font-bold text-gray-800 mb-2 flex items-center justify-center md:justify-start">
                <Award className={`mr-2 ${scoreColor}`} />
                학습 결과 보고서
              </h2>
              <p className="text-gray-600 mb-4 font-medium">{analysis.overallComment}</p>
              
              <div className="bg-indigo-50 p-4 rounded-xl">
                <h4 className="text-sm font-bold text-indigo-800 mb-2 flex items-center">
                  <AlertCircle size={16} className="mr-1" /> 발견된 취약점
                </h4>
                <div className="flex flex-wrap gap-2">
                  {analysis.weakPoints.map((point, idx) => (
                    <span key={idx} className="bg-white border border-indigo-200 text-indigo-700 px-3 py-1 rounded-full text-sm shadow-sm">
                      {point}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-gray-100">
            <h4 className="text-sm font-bold text-gray-800 mb-2 flex items-center">
              <Lightbulb size={16} className="mr-1 text-yellow-500" /> AI 맞춤 학습 조언
            </h4>
            <p className="text-gray-600 text-sm leading-relaxed">{analysis.studyAdvice}</p>
          </div>
        </div>

        {/* 오답노트 섹션 */}
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-indigo-50">
          <h3 className="text-xl font-bold text-gray-800 mb-6 flex items-center border-b pb-4">
            <BookOpen className="mr-2 text-indigo-600" /> 
            나만의 오답노트 
            <span className="ml-2 text-sm font-normal text-red-500 bg-red-50 px-2 py-0.5 rounded-full">
              틀린 문제 {incorrectQuestions.length}개
            </span>
          </h3>

          {incorrectQuestions.length === 0 ? (
            <div className="text-center py-10 bg-green-50 rounded-xl border border-green-100">
              <CheckCircle size={48} className="mx-auto text-green-500 mb-3" />
              <h4 className="text-lg font-bold text-green-800">모든 문제를 맞췄습니다!</h4>
              <p className="text-green-600 mt-1">완벽하게 이해하셨네요. 훌륭합니다!</p>
            </div>
          ) : (
            <div className="space-y-8">
              {incorrectQuestions.map((q, idx) => (
                <div key={q.id} className="bg-white border-2 border-red-100 rounded-xl overflow-hidden shadow-sm">
                  <div className="bg-red-50 px-6 py-4 border-b border-red-100 flex justify-between items-center">
                    <span className="font-bold text-red-700">오답 #{idx + 1}</span>
                    <span className="text-xs font-semibold bg-white text-red-600 px-2 py-1 rounded border border-red-200">
                      관련 주제: {q.topic}
                    </span>
                  </div>
                  
                  <div className="p-6">
                    <p className="text-lg font-semibold text-gray-800 mb-4">{q.question}</p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      <div className="p-4 rounded-lg bg-red-50 border border-red-200">
                        <span className="text-xs font-bold text-red-500 mb-1 block">내가 선택한 답 (오답)</span>
                        <p className="text-gray-700 line-through decoration-red-400">{q.options[userAnswers[q.id]]}</p>
                      </div>
                      <div className="p-4 rounded-lg bg-green-50 border border-green-200">
                        <span className="text-xs font-bold text-green-600 mb-1 block">정답</span>
                        <p className="text-gray-800 font-medium">{q.options[q.correctAnswer]}</p>
                      </div>
                    </div>

                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                      <span className="text-sm font-bold text-gray-700 mb-2 flex items-center">
                        <BrainCircuit size={16} className="mr-1 text-indigo-500" /> AI 해설
                      </span>
                      <p className="text-gray-600 text-sm leading-relaxed">{q.explanation}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-center pt-4">
          <button 
            onClick={resetAll}
            className="bg-white border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50 font-bold py-3 px-8 rounded-xl shadow-sm transition-all flex items-center"
          >
            <RefreshCw className="mr-2" size={18} />
            새로운 자료로 다시 시작하기
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-gray-800 pb-12">
      {/* Navbar */}
      <nav className="bg-white shadow-sm border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="bg-indigo-600 p-1.5 rounded-lg">
              <BrainCircuit className="text-white" size={24} />
            </div>
            <span className="text-xl font-black bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600 tracking-tight">
              AI Multi Quiz
            </span>
          </div>
          <div className="text-sm text-gray-500 font-medium hidden sm:block">
            학습 자료 업로드 &gt; AI 퀴즈 풀이 &gt; 오답노트
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 pt-8 sm:pt-12">
        <Stepper currentStep={Math.floor(step)} />
        
        {step === 1 && renderUploadView()}
        {step === 1.5 && renderLoadingView()}
        {step === 2 && renderQuizView()}
        {step === 2.5 && renderLoadingView()}
        {step === 3 && renderResultView()}
      </main>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fadeIn 0.4s ease-out forwards;
        }
      `}} />
    </div>
  );
}