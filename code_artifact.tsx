import React, { useState, useEffect, useMemo } from 'react';
import { TrendingUp, TrendingDown, DollarSign, Activity, Settings2, Package, Users, Globe, AlertCircle, Zap, Loader2 } from 'lucide-react';

// 시뮬레이션을 위한 가상의 기업 데이터 (구글 검색 기반 2026.05 최신 주가 반영)
const initialCompanies = [
  {
    id: 'samsung',
    name: '삼성전자',
    ticker: '005930',
    product: '프리미엄 스마트폰',
    baseStockPrice: 220500, // 최신 검색 데이터
    baseDemand: 80, // 기준 수요 절편
    baseSupply: 20, // 기준 공급 절편
    insights: [
      { title: "AI 반도체 수요 블랙홀", desc: "AI 인프라 투자 확대로 HBM 등 고성능 메모리 수요가 폭발하며 기업 수익성에 강력한 상방 압력을 가하고 있습니다.", icon: "zap" },
      { title: "파운드리 및 스마트폰 경쟁", desc: "경쟁사들의 기술 추격 및 점유율 확대가 프리미엄 스마트폰 및 반도체 단가 경쟁을 심화시키는 주요 위협 요인입니다.", icon: "alert" },
      { title: "고환율 고착화 수혜", desc: "원/달러 환율이 높은 수준에서 유지될 경우, 주요 수출 기업으로서 막대한 원화 환산 이익을 기대할 수 있습니다.", icon: "trending" }
    ]
  },
  {
    id: 'tesla',
    name: '테슬라',
    ticker: 'TSLA',
    product: '전기자동차',
    baseStockPrice: 390.82, // 최신 검색 데이터
    isUSD: true,
    baseDemand: 85,
    baseSupply: 30,
    insights: [
      { title: "로보택시 및 완전자율주행(FSD)", desc: "로보택시 서비스 상용화와 FSD 채택률 증가는 하드웨어를 넘어 소프트웨어 마진을 극대화시켜 질적 성장을 견인합니다.", icon: "zap" },
      { title: "저가형 EV 치킨게임", desc: "중국 전기차의 글로벌 저가 공세가 확산되면서, 가격 인하 압박으로 인한 이익률 훼손 우려가 상존합니다.", icon: "alert" },
      { title: "배터리 원자재 및 보조금 향방", desc: "전기차 보조금 정책 변화 및 주요 배터리 광물(리튬 등) 확보망 이슈가 생산 원가와 소비자 수요를 크게 좌우합니다.", icon: "trending" }
    ]
  },
  {
    id: 'apple',
    name: '애플',
    ticker: 'AAPL',
    product: '태블릿 PC',
    baseStockPrice: 280.25, // 최신 검색 데이터
    isUSD: true,
    baseDemand: 90,
    baseSupply: 25,
    insights: [
      { title: "온디바이스 AI 슈퍼사이클", desc: "자체 AI 시스템(Apple Intelligence)을 탑재한 신형 기기 출시가 억눌렸던 전 세계 대규모 교체 수요를 자극하고 있습니다.", icon: "zap" },
      { title: "글로벌 반독점 규제 리스크", desc: "미국과 유럽연합(EU)의 앱스토어 폐쇄성 관련 강력한 규제는 고마진 서비스 부문의 장기적 수익성에 큰 위협입니다.", icon: "alert" },
      { title: "중국 내 애국소비 심화", desc: "최대 시장 중 하나인 중국 내 '자국 브랜드 선호 현상' 및 점유율 경쟁 격화 등 지역적 불확실성 리스크가 존재합니다.", icon: "trending" }
    ]
  }
];

export default function App() {
  const [companies, setCompanies] = useState(initialCompanies);
  const [selectedCompany, setSelectedCompany] = useState(initialCompanies[0]);
  const [livePrice, setLivePrice] = useState(initialCompanies[0].baseStockPrice);
  const [priceChange, setPriceChange] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // 시뮬레이터 변수 상태
  const [variables, setVariables] = useState({
    rawMaterial: 0,   // 원자재 가격 (-20 ~ 20) -> 공급 곡선 이동 (위로)
    techEfficiency: 0, // 생산 효율성 (-20 ~ 20) -> 공급 곡선 이동 (아래로)
    consumerIncome: 0, // 소비자 소득 (-20 ~ 20) -> 수요 곡선 이동 (위로)
    competitorPrice: 0 // 경쟁사 가격 (-20 ~ 20) -> 수요 곡선 이동 (위로)
  });

  // 실시간 주가 변동 시뮬레이션 (2초마다 업데이트)
  useEffect(() => {
    setLivePrice(selectedCompany.baseStockPrice);
    setPriceChange(0);

    const interval = setInterval(() => {
      setLivePrice(prev => {
        const volatility = selectedCompany.isUSD ? 0.5 : 500;
        const change = (Math.random() - 0.5) * volatility;
        const newPrice = prev + change;
        setPriceChange(newPrice - selectedCompany.baseStockPrice);
        return newPrice;
      });
    }, 2000);

    return () => clearInterval(interval);
  }, [selectedCompany]);

  // 슬라이더 변경 핸들러
  const handleVariableChange = (key, value) => {
    setVariables(prev => ({
      ...prev,
      [key]: parseFloat(value)
    }));
  };

  // 초기화 버튼
  const resetVariables = () => {
    setVariables({
      rawMaterial: 0,
      techEfficiency: 0,
      consumerIncome: 0,
      competitorPrice: 0
    });
  };

  // API 재시도 헬퍼 함수
  const fetchWithRetry = async (url, options, retries = 5) => {
    const delays = [1000, 2000, 4000, 8000, 16000];
    for (let i = 0; i < retries; i++) {
      try {
        const res = await fetch(url, options);
        if (res.ok) return await res.json();
        if (i === retries - 1) throw new Error(`HTTP error! status: ${res.status}`);
      } catch (err) {
        if (i === retries - 1) throw err;
        await new Promise(resolve => setTimeout(resolve, delays[i]));
      }
    }
  };

  // 종목 검색 핸들러 (Gemini API + 구글 검색 연동)
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim() || isLoading) return;
    
    setIsLoading(true);
    
    try {
      const apiKey = ""; // 런타임 환경 제공 키
      const promptText = `2026년 현재 기준으로 증권거래소에 상장된 기업 '${searchQuery}'에 대해 구글 검색을 수행하고 다음 정보를 반환해주세요.
      1. 현재 주가 (숫자만, 기호 제외)
      2. 통화 (USD 등 달러면 true, KRW 등 원화면 false)
      3. 이 기업의 주력 제품명 (예: 반도체, 전기차, 생성형 AI 등)
      4. 현재 이 기업에 영향을 미치는 가장 핵심적인 거시경제 및 외부환경 요인 3가지 (각 요인별로 짧은 제목(title), 상세 설명(desc), 그리고 아이콘 타입(icon: 'zap', 'alert', 'trending' 중 택1) 지정)`;

      const response = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          tools: [{ google_search: {} }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                price: { type: "NUMBER" },
                isUSD: { type: "BOOLEAN" },
                product: { type: "STRING" },
                insights: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      title: { type: "STRING" },
                      desc: { type: "STRING" },
                      icon: { type: "STRING" }
                    }
                  }
                }
              }
            }
          }
        })
      });

      const textResult = response.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textResult) throw new Error("No data returned");
      
      const parsedData = JSON.parse(textResult);

      const newCompany = {
        id: searchQuery.toLowerCase(),
        name: searchQuery,
        ticker: searchQuery.toUpperCase(),
        product: parsedData.product || '주력 제품',
        baseStockPrice: parsedData.price || 100,
        isUSD: parsedData.isUSD || false,
        baseDemand: 70 + Math.floor(Math.random() * 20),
        baseSupply: 20 + Math.floor(Math.random() * 20),
        insights: parsedData.insights?.length > 0 ? parsedData.insights : [
          { title: "검색 정보 부족", desc: "해당 기업의 최신 동향을 파악할 수 없습니다.", icon: "alert" }
        ]
      };
      
      setCompanies(prev => [...prev, newCompany]);
      setSelectedCompany(newCompany);
    } catch (error) {
      console.error("데이터 연동 실패, 모의 데이터로 대체합니다.", error);
      // Fallback: API 실패 시 기존 방식의 모의 데이터 생성
      const isUSD = !(/^[0-9]+$/.test(searchQuery) || /[가-힣]/.test(searchQuery));
      const newCompany = {
        id: searchQuery.toLowerCase(),
        name: searchQuery,
        ticker: searchQuery.toUpperCase(),
        product: '검색된 제품 (모의)',
        baseStockPrice: isUSD ? (Math.random() * 500 + 50) : (Math.random() * 100000 + 50000),
        isUSD: isUSD,
        baseDemand: 70 + Math.floor(Math.random() * 20),
        baseSupply: 20 + Math.floor(Math.random() * 20),
        insights: [
          { title: "데이터 연동 오류", desc: "검색 중 오류가 발생하여 모의 데이터를 제공합니다.", icon: "alert" }
        ]
      };
      setCompanies(prev => [...prev, newCompany]);
      setSelectedCompany(newCompany);
    } finally {
      setIsLoading(false);
      setSearchQuery('');
      resetVariables();
    }
  };

  // 균형점 및 곡선 계산
  const chartData = useMemo(() => {
    // P = a - bQ (수요)
    // P = c + dQ (공급)
    // 임의의 기울기 b, d 설정 (화면에 맞게 조정)
    const b = 0.6;
    const d = 0.6;

    // 변수에 따른 절편 이동 계산
    // 수요 증가 요인: 소득 증가, 경쟁사 가격 상승
    const demandShift = variables.consumerIncome + variables.competitorPrice;
    const currentDemandIntercept = selectedCompany.baseDemand + demandShift;

    // 공급 감소 요인: 원자재 가격 상승. 공급 증가 요인: 기술 향상
    const supplyShift = variables.rawMaterial - variables.techEfficiency;
    const currentSupplyIntercept = selectedCompany.baseSupply + supplyShift;

    // 균형점 (Intersection): a - bQ = c + dQ  =>  Q = (a - c) / (b + d)
    const eqQuantity = (currentDemandIntercept - currentSupplyIntercept) / (b + d);
    const eqPrice = currentSupplyIntercept + (d * eqQuantity);

    return {
      demandIntercept: currentDemandIntercept,
      supplyIntercept: currentSupplyIntercept,
      eqQuantity: Math.max(0, Math.min(100, eqQuantity)), // 0~100 사이로 제한
      eqPrice: Math.max(0, Math.min(100, eqPrice)),
      slopeB: b,
      slopeD: d
    };
  }, [selectedCompany, variables]);

  const formatPrice = (price, isUSD) => {
    if (isUSD) return `$${price.toFixed(2)}`;
    return `${Math.floor(price).toLocaleString()}원`;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* 헤더 및 종목 선택 영역 */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-800">
              <Activity className="text-blue-600" />
              실시간 경제 시뮬레이터 v2.0
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              거시 경제 변수가 개별 기업 제품의 수요와 공급에 미치는 영향을 분석합니다.
            </p>
          </div>
          
          <div className="w-full md:w-auto flex flex-col sm:flex-row gap-3">
            <form onSubmit={handleSearch} className="flex gap-2 w-full sm:w-auto">
              <input 
                type="text" 
                placeholder="기업명 또는 티커 검색..." 
                className="flex-1 w-full sm:w-48 p-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                disabled={isLoading}
              />
              <button 
                type="submit" 
                disabled={isLoading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 whitespace-nowrap disabled:bg-blue-400 flex items-center justify-center min-w-[70px]"
              >
                {isLoading ? <Loader2 size={16} className="animate-spin" /> : "조회"}
              </button>
            </form>
            <select 
              className="flex-1 w-full sm:w-48 p-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium disabled:opacity-50"
              value={selectedCompany.id}
              onChange={(e) => {
                setSelectedCompany(companies.find(c => c.id === e.target.value));
                resetVariables();
              }}
              disabled={isLoading}
            >
              {companies.map(company => (
                <option key={company.id} value={company.id}>
                  {company.name} ({company.ticker})
                </option>
              ))}
            </select>
          </div>
        </header>

        {/* 실시간 주가 요약 카드 */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
              <DollarSign size={24} />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-500">실시간 주가 (모의)</p>
              <div className="flex items-end gap-3">
                <span className="text-3xl font-bold tracking-tight">
                  {formatPrice(livePrice, selectedCompany.isUSD)}
                </span>
                <span className={`flex items-center text-sm font-medium mb-1 ${priceChange >= 0 ? 'text-red-500' : 'text-blue-500'}`}>
                  {priceChange >= 0 ? <TrendingUp size={16} className="mr-1"/> : <TrendingDown size={16} className="mr-1"/>}
                  {formatPrice(Math.abs(priceChange), selectedCompany.isUSD)} ({((priceChange / selectedCompany.baseStockPrice) * 100).toFixed(2)}%)
                </span>
              </div>
            </div>
          </div>
          <div className="w-full sm:w-auto text-left sm:text-right px-4 sm:px-0 border-l-0 sm:border-l-2 border-slate-100">
            <p className="text-sm font-semibold text-slate-500">분석 대상 제품</p>
            <p className="text-lg font-bold text-slate-800">{selectedCompany.product}</p>
          </div>
        </div>

        {/* 메인 시뮬레이션 영역 (2단 그리드) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* 차트 영역 */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col">
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <TrendingUp size={20} className="text-slate-400" />
              수요-공급 균형 차트
            </h2>
            
            <div className="flex-1 w-full relative min-h-[300px] bg-slate-50 rounded-xl p-4 flex items-center justify-center overflow-hidden">
              {/* 반응형 SVG 차트 */}
              <svg viewBox="0 0 100 100" className="w-full h-full max-w-[400px] overflow-visible">
                {/* 배경 그리드 */}
                {[20, 40, 60, 80].map(val => (
                  <g key={val}>
                    <line x1="0" y1={val} x2="100" y2={val} stroke="#e2e8f0" strokeWidth="0.5" />
                    <line x1={val} y1="0" x2={val} y2="100" stroke="#e2e8f0" strokeWidth="0.5" />
                  </g>
                ))}
                
                {/* Y축 (가격), X축 (수량) */}
                <line x1="0" y1="0" x2="0" y2="100" stroke="#94a3b8" strokeWidth="1" />
                <line x1="0" y1="100" x2="100" y2="100" stroke="#94a3b8" strokeWidth="1" />
                
                <text x="-5" y="5" fontSize="3" fill="#64748b" textAnchor="end">가격(P)</text>
                <text x="95" y="105" fontSize="3" fill="#64748b" textAnchor="start">수량(Q)</text>

                {/* 수요 곡선 (파란색) P = a - bQ => y = 100 - (a - bx) */}
                <line 
                  x1="0" 
                  y1={100 - chartData.demandIntercept} 
                  x2="100" 
                  y2={100 - (chartData.demandIntercept - chartData.slopeB * 100)} 
                  stroke="#3b82f6" 
                  strokeWidth="2" 
                />
                <text x="95" y={100 - (chartData.demandIntercept - chartData.slopeB * 100) - 2} fontSize="3" fill="#3b82f6" fontWeight="bold">D</text>

                {/* 공급 곡선 (빨간색) P = c + dQ => y = 100 - (c + dx) */}
                <line 
                  x1="0" 
                  y1={100 - chartData.supplyIntercept} 
                  x2="100" 
                  y2={100 - (chartData.supplyIntercept + chartData.slopeD * 100)} 
                  stroke="#ef4444" 
                  strokeWidth="2" 
                />
                <text x="95" y={100 - (chartData.supplyIntercept + chartData.slopeD * 100) + 4} fontSize="3" fill="#ef4444" fontWeight="bold">S</text>

                {/* 균형점 표시 */}
                {chartData.eqQuantity >= 0 && chartData.eqQuantity <= 100 && chartData.eqPrice >= 0 && chartData.eqPrice <= 100 && (
                  <>
                    {/* 점선 가이드 */}
                    <line x1={chartData.eqQuantity} y1="100" x2={chartData.eqQuantity} y2={100 - chartData.eqPrice} stroke="#10b981" strokeWidth="0.5" strokeDasharray="2" />
                    <line x1="0" y1={100 - chartData.eqPrice} x2={chartData.eqQuantity} y2={100 - chartData.eqPrice} stroke="#10b981" strokeWidth="0.5" strokeDasharray="2" />
                    
                    {/* 교차점 마커 */}
                    <circle cx={chartData.eqQuantity} cy={100 - chartData.eqPrice} r="2.5" fill="#10b981" />
                    
                    {/* 균형점 라벨 백그라운드 & 텍스트 */}
                    <rect x={chartData.eqQuantity + 3} y={100 - chartData.eqPrice - 8} width="22" height="6" rx="1" fill="#10b981" opacity="0.9"/>
                    <text x={chartData.eqQuantity + 14} y={100 - chartData.eqPrice - 4} fontSize="2.5" fill="white" textAnchor="middle" fontWeight="bold">
                      균형점 (Eq)
                    </text>
                  </>
                )}
              </svg>
            </div>
            
            {/* 결과 요약 */}
            <div className="mt-4 flex justify-between items-center text-sm p-3 bg-emerald-50 rounded-lg text-emerald-800">
              <span className="font-semibold">예상 시장 균형</span>
              <div className="flex gap-4">
                <span>가격: <strong className="text-base">{chartData.eqPrice.toFixed(1)}</strong></span>
                <span>수량: <strong className="text-base">{chartData.eqQuantity.toFixed(1)}</strong></span>
              </div>
            </div>
          </div>

          {/* 컨트롤 패널 영역 */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Settings2 size={20} className="text-slate-400" />
                시장 변수 조절 레버
              </h2>
              <button 
                onClick={resetVariables}
                className="text-xs px-3 py-1.5 bg-slate-100 text-slate-600 rounded-md hover:bg-slate-200 transition-colors font-medium"
              >
                초기화
              </button>
            </div>

            <div className="space-y-6">
              {/* 공급 관련 변수 */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-red-500 flex items-center gap-1 border-b pb-2">
                  <Package size={16} /> 공급 요인 (Supply Factors)
                </h3>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-700 font-medium">원자재 가격</span>
                    <span className="text-slate-500 font-mono">{variables.rawMaterial > 0 ? '+' : ''}{variables.rawMaterial}</span>
                  </div>
                  <input 
                    type="range" min="-20" max="20" step="1"
                    value={variables.rawMaterial}
                    onChange={(e) => handleVariableChange('rawMaterial', e.target.value)}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-red-500"
                  />
                  <p className="text-xs text-slate-400">상승 시 생산비용 증가로 공급 감소(좌측 이동)</p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-700 font-medium">생산 혁신 (수율/효율성)</span>
                    <span className="text-slate-500 font-mono">{variables.techEfficiency > 0 ? '+' : ''}{variables.techEfficiency}</span>
                  </div>
                  <input 
                    type="range" min="-20" max="20" step="1"
                    value={variables.techEfficiency}
                    onChange={(e) => handleVariableChange('techEfficiency', e.target.value)}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-red-500"
                  />
                  <p className="text-xs text-slate-400">상승 시 생산단가 하락으로 공급 증가(우측 이동)</p>
                </div>
              </div>

              {/* 수요 관련 변수 */}
              <div className="space-y-4 pt-4">
                <h3 className="text-sm font-bold text-blue-500 flex items-center gap-1 border-b pb-2">
                  <Users size={16} /> 수요 요인 (Demand Factors)
                </h3>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-700 font-medium">소비자 평균 소득</span>
                    <span className="text-slate-500 font-mono">{variables.consumerIncome > 0 ? '+' : ''}{variables.consumerIncome}</span>
                  </div>
                  <input 
                    type="range" min="-20" max="20" step="1"
                    value={variables.consumerIncome}
                    onChange={(e) => handleVariableChange('consumerIncome', e.target.value)}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                  <p className="text-xs text-slate-400">증가 시 구매력 상승으로 수요 증가(우측 이동)</p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-700 font-medium">경쟁사 제품 가격</span>
                    <span className="text-slate-500 font-mono">{variables.competitorPrice > 0 ? '+' : ''}{variables.competitorPrice}</span>
                  </div>
                  <input 
                    type="range" min="-20" max="20" step="1"
                    value={variables.competitorPrice}
                    onChange={(e) => handleVariableChange('competitorPrice', e.target.value)}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                  <p className="text-xs text-slate-400">상승 시 대체재 효과로 자사 제품 수요 증가(우측 이동)</p>
                </div>
              </div>
            </div>
            
          </div>
        </div>

        {/* 2026 거시경제 외부환경 요인 패널 추가 (기업별 맞춤 반영) */}
        <div className="bg-slate-800 text-slate-100 p-6 rounded-2xl shadow-sm mt-6">
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-white">
            <Globe size={20} className="text-blue-400" />
            {selectedCompany.name} 핵심 외부환경 요인 (Market Insights)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {selectedCompany.insights.map((insight, idx) => {
              let IconComponent = Zap;
              let titleColor = "text-blue-300";
              if (insight.icon === "alert") { IconComponent = AlertCircle; titleColor = "text-red-300"; }
              if (insight.icon === "trending") { IconComponent = TrendingUp; titleColor = "text-emerald-300"; }
              
              return (
                <div key={idx} className="bg-slate-700/50 p-4 rounded-xl border border-slate-600">
                  <h3 className={`font-semibold ${titleColor} flex items-center gap-2 mb-2`}>
                    <IconComponent size={16} /> {insight.title}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {insight.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}