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
    setStep(1.5);

    const prompt = `당신은 최고의 교육 전문가입니다. 제공된 학습 자료(텍스트 및 이미지)를 바탕으로 핵심을 찌르는 5개의 객관식 문제를 만들어주세요.`;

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
      alert("퀴즈 생성에 실패했습니다.");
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

    setLoadingMsg("AI가 답안을 채점하고 있습니다...");
    setStep(2.5);

    const score = quizData.filter((q, idx) => userAnswers[q.id] === q.correctAnswer).length;
    const total = quizData.length;

    try {
      setAnalysis({
        score,
        total,
        timestamp: new Date().toLocaleString()
      });
      setStep(3);
    } catch (error) {
      console.error(error);
      alert("결과 분석에 실패했습니다.");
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

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-gray-800 pb-12">
      <nav className="bg-white shadow-sm border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="bg-indigo-600 p-1.5 rounded-lg">
              <BrainCircuit className="text-white" size={24} />
            </div>
            <span className="text-xl font-black text-slate-800">
              AI Multi Quiz
            </span>
          </div>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-4 pt-8">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          {step === 1 && (
            <div>
              <h2 className="text-2xl font-bold mb-4">학습 자료 업로드</h2>
              <textarea
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                className="w-full h-40 p-4 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
                placeholder="학습 내용을 입력해주세요..."
              />
              <button
                onClick={generateQuiz}
                className="w-full mt-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl"
              >
                <BrainCircuit className="inline mr-2" />
                AI 퀴즈 생성
              </button>
            </div>
          )}
          {step === 2 && quizData.length > 0 && (
            <div>
              <h2 className="text-2xl font-bold mb-6">퀴즈 풀이</h2>
              {quizData.map((q, idx) => (
                <div key={q.id} className="mb-6 p-4 bg-gray-50 rounded-xl">
                  <p className="font-bold mb-3">{idx + 1}. {q.question}</p>
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => (
                      <button
                        key={optIdx}
                        onClick={() => selectAnswer(q.id, optIdx)}
                        className={`w-full text-left p-3 rounded-lg border-2 transition-all ${
                          userAnswers[q.id] === optIdx
                            ? 'border-indigo-500 bg-indigo-50'
                            : 'border-gray-200 bg-white hover:border-indigo-300'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <button
                onClick={submitQuiz}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl"
              >
                제출하기
              </button>
            </div>
          )}
          {step === 3 && analysis && (
            <div className="text-center">
              <Award className="inline mb-4" size={48} />
              <h2 className="text-2xl font-bold mb-4">결과</h2>
              <p className="text-xl font-bold text-indigo-600 mb-6">
                {analysis.score} / {analysis.total} 정답
              </p>
              <button
                onClick={resetAll}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-8 rounded-xl"
              >
                <RefreshCw className="inline mr-2" />
                다시 시작
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}