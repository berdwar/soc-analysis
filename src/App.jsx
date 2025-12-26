import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Play, RotateCcw, Activity, Settings, 
  Upload, AlertCircle, Tag, ZoomIn, 
  ZoomOut, Move, Info, Users, BarChart2,
  ChevronRight, HelpCircle, Target
} from 'lucide-react';

/**
 * КУРСОВИЙ ПРОЄКТ: Алгоритми та побудови рекомендаційних систем
 * Варіант 27: Розробка додатку для аналізу соціологічного опитування
 * Метод: Кластеризація Fuzzy C-Means (Нечіткі C-середні)
 * Оновлення: Видалено блок з додатковим поясненням про кількість кластерів.
 */

// --- ГЕНЕРАЦІЯ ТЕСТОВИХ ДАНИХ ---
const generateInitialData = (count = 60) => {
  const data = [];
  for (let i = 0; i < count; i++) {
    let type = Math.random();
    let x, y, age, sleep;
    if (type < 0.33) {
      x = 1 + Math.random() * 3; 
      y = 10 + Math.random() * 30;
      age = Math.floor(18 + Math.random() * 3);
      sleep = Math.floor(7 + Math.random() * 3);
    } else if (type < 0.66) {
      x = 4 + Math.random() * 4;
      y = 40 + Math.random() * 30;
      age = Math.floor(19 + Math.random() * 4);
      sleep = Math.floor(5 + Math.random() * 3);
    } else {
      x = 7 + Math.random() * 5;
      y = 60 + Math.random() * 35;
      age = Math.floor(20 + Math.random() * 5);
      sleep = Math.floor(3 + Math.random() * 3);
    }
    data.push({ id: i, x, y, label: `Користувач ${i + 1}`, age, sleep });
  }
  return data;
};

// --- МАТЕМАТИЧНІ ФУНКЦІЇ ---
const calculateDistance = (p1, p2) => {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
};

const getGroupTitle = (x, y) => {
  const uLabel = x < 3.5 ? "Офлайн-орієнтовані" : x < 7.5 ? "Активні" : "Залежні";
  const aLabel = y < 35 ? "Спокійні" : y < 65 ? "Помірна тривога" : "Висока тривога";
  return `${aLabel}, ${uLabel}`;
};

// --- КОМПОНЕНТ ГРАФІКА ---
const DataVisualization = ({ data, centroids, membership, getLabel }) => {
  const [zoom, setZoom] = useState({ x: 0, y: 0, w: 16, h: 110 });
  const width = 800;
  const height = 600;
  const p = 50;

  const toX = (v) => p + ((v - zoom.x) / zoom.w) * (width - 2 * p);
  const toY = (v) => height - p - ((v - zoom.y) / zoom.h) * (height - 2 * p);

  return (
    <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden group">
      <div className="absolute top-4 right-4 flex flex-col gap-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => setZoom(z => ({...z, w: z.w*0.8, h: z.h*0.8}))} className="p-3 bg-white/90 shadow-md rounded-xl hover:bg-blue-50 text-blue-600 border border-slate-100"><ZoomIn size={20}/></button>
        <button onClick={() => setZoom(z => ({...z, w: z.w*1.2, h: z.h*1.2}))} className="p-3 bg-white/90 shadow-md rounded-xl hover:bg-blue-50 text-blue-600 border border-slate-100"><ZoomOut size={20}/></button>
        <button onClick={() => setZoom({ x: 0, y: 0, w: 16, h: 110 })} className="p-3 bg-white/90 shadow-md rounded-xl hover:bg-blue-50 text-xs font-bold border border-slate-100">1:1</button>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-slate-50">
        <defs><clipPath id="chart-area"><rect x={p} y={p} width={width - 2*p} height={height - 2*p} /></clipPath></defs>
        
        {[0, 20, 40, 60, 80, 100].map(v => (
          <g key={v}>
            <line x1={p} y1={toY(v)} x2={width - p} y2={toY(v)} stroke="#e2e8f0" strokeDasharray="4 4" />
            <text x={p - 12} y={toY(v) + 4} textAnchor="end" className="text-[12px] fill-slate-400 font-mono">{v}</text>
          </g>
        ))}

        <g clipPath="url(#chart-area)">
          {data.map((point, i) => {
            let maxM = 0, cIdx = 0;
            if (membership[i]) {
              membership[i].forEach((m, idx) => { if (m > maxM) { maxM = m; cIdx = idx; } });
            }
            const color = centroids[cIdx]?.color || '#94a3b8';
            return (
              <circle 
                key={point.id} 
                cx={toX(point.x)} 
                cy={toY(point.y)} 
                r={6} 
                fill={color} 
                className="transition-all duration-500 hover:r-8 hover:stroke-black hover:stroke-2 cursor-help"
                style={{ opacity: 0.5 + maxM * 0.5 }}
              >
                <title>{`${point.label}\nГодин: ${point.x.toFixed(1)}\nТривога: ${point.y.toFixed(0)}\nВік: ${point.age}\nСон: ${point.sleep}г`}</title>
              </circle>
            );
          })}

          {centroids.map((c, i) => (
            <g key={c.id}>
              <circle cx={toX(c.x)} cy={toY(c.y)} r={16} fill={c.color} stroke="white" strokeWidth="4" className="shadow-2xl" />
              <text x={toX(c.x)} y={toY(c.y) + 5} textAnchor="middle" className="text-[12px] font-bold fill-white pointer-events-none">C{i+1}</text>
              <rect x={toX(c.x) - 40} y={toY(c.y) - 35} width="80" height="18" rx="4" fill="white" fillOpacity="0.8" />
              <text x={toX(c.x)} y={toY(c.y) - 22} textAnchor="middle" className="text-[9px] font-bold fill-slate-700 uppercase tracking-tighter">{getLabel(c.x, c.y).split(',')[0]}</text>
            </g>
          ))}
        </g>
        
        <text x={width/2} y={height - 10} textAnchor="middle" className="text-sm font-bold fill-slate-500">Час у соцмережах (годин/день)</text>
        <text x={15} y={height/2} textAnchor="middle" transform={`rotate(-90, 15, ${height/2})`} className="text-sm font-bold fill-slate-500">Рівень тривожності (бали)</text>
      </svg>
    </div>
  );
};

// --- ОСНОВНИЙ ДОДАТОК ---
export default function App() {
  const [data, setData] = useState(generateInitialData(60));
  const [clusters, setClusters] = useState(3);
  const [fuzziness, setFuzziness] = useState(2.0);
  const [centroids, setCentroids] = useState([]);
  const [membership, setMembership] = useState([]);
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState('viz');
  const fileInput = useRef(null);

  const initCentroids = useCallback(() => {
    const fresh = Array.from({ length: clusters }, (_, i) => ({
      id: i,
      x: 1 + Math.random() * 12,
      y: 10 + Math.random() * 80,
      color: `hsl(${i * (360 / clusters)}, 70%, 50%)`
    }));
    setCentroids(fresh);
    setMembership([]);
  }, [clusters]);

  useEffect(() => { initCentroids(); }, [initCentroids]);

  const runIteration = useCallback(() => {
    if (!data.length || !centroids.length) return;

    const X = data.map(p => [p.x, p.y]);
    const C = centroids.map(c => [c.x, c.y]);
    const m = fuzziness;

    const nextU = X.map(x => {
      const dists = C.map(c => Math.sqrt(Math.pow(x[0]-c[0], 2) + Math.pow(x[1]-c[1], 2)) || 0.0001);
      const mbs = dists.map(d => {
        const sum = dists.reduce((acc, dk) => acc + Math.pow(d / dk, 2 / (m - 1)), 0);
        return 1 / sum;
      });
      return mbs;
    });

    const nextC = centroids.map((c, j) => {
      let numX = 0, numY = 0, den = 0;
      data.forEach((p, i) => {
        const u_m = Math.pow(nextU[i][j], m);
        numX += u_m * p.x;
        numY += u_m * p.y;
        den += u_m;
      });
      return { ...c, x: numX / (den || 1), y: numY / (den || 1) };
    });

    setMembership(nextU);
    setCentroids(nextC);
  }, [data, centroids, fuzziness]);

  useEffect(() => {
    let timer;
    if (running) {
      timer = setInterval(runIteration, 150);
      setTimeout(() => setRunning(false), 3000);
    }
    return () => clearInterval(timer);
  }, [running, runIteration]);

  const onFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rows = ev.target.result.split('\n').slice(1);
      const parsed = rows.filter(r => r.includes(',')).map((r, i) => {
        const [x, y, label, age, sleep] = r.split(',');
        return { id: i, x: parseFloat(x), y: parseFloat(y), label: label || `Resp_${i+1}`, age: parseInt(age) || 20, sleep: parseInt(sleep) || 7 };
      });
      setData(parsed);
      initCentroids();
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-[#f1f5f9] text-slate-900 font-sans selection:bg-blue-100">
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-18 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2.5 rounded-2xl shadow-lg shadow-blue-200">
              <Activity className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-slate-900">SOCANALYSIS <span className="text-blue-600 italic">WEB</span></h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Варіант 27: Fuzzy C-Means</p>
            </div>
          </div>
          
          <nav className="flex bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'viz', label: 'Візуалізація', icon: BarChart2 },
              { id: 'data', label: 'Таблиця', icon: Users },
              { id: 'info', label: 'Метод/Інструкція', icon: Info }
            ].map(t => (
              <button 
                key={t.id} 
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${tab === t.id ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                <t.icon size={16} /> <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-4 space-y-6">
          <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
            <h2 className="text-lg font-black mb-6 flex items-center gap-2 uppercase tracking-wide text-slate-700">
              <Settings size={20} className="text-blue-500" /> Налаштування
            </h2>
            
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-slate-500">Кластери (c)</span>
                  <span className="text-blue-600 bg-blue-50 px-2 rounded">{clusters}</span>
                </div>
                <input type="range" min="2" max="6" value={clusters} onChange={e => setClusters(parseInt(e.target.value))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"/>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-slate-500">Нечіткість (m)</span>
                  <span className="text-blue-600 bg-blue-50 px-2 rounded">{fuzziness.toFixed(1)}</span>
                </div>
                <input type="range" min="1.1" max="4.0" step="0.1" value={fuzziness} onChange={e => setFuzziness(parseFloat(e.target.value))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"/>
              </div>

              <div className="pt-4 space-y-3">
                <button 
                  onClick={() => setRunning(!running)}
                  className={`w-full py-4 rounded-2xl font-black uppercase tracking-widest text-sm transition-all shadow-lg ${running ? 'bg-rose-500 text-white shadow-rose-200' : 'bg-blue-600 text-white shadow-blue-200 hover:bg-blue-700'}`}
                >
                  {running ? 'Зупинити' : 'Запустити Аналіз'}
                </button>
                <button onClick={initCentroids} className="w-full py-3 bg-slate-50 text-slate-600 rounded-2xl font-bold text-sm border border-slate-200 hover:bg-slate-100 flex items-center justify-center gap-2">
                  <RotateCcw size={16} /> Скинути стан
                </button>
              </div>
            </div>
          </section>

          <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
            <h2 className="text-lg font-black mb-4 uppercase tracking-wide text-slate-700 flex items-center justify-between">
              Результати груп
              <HelpCircle size={16} className="text-slate-300 cursor-help" onClick={() => setTab('info')} title="Як читати ці дані?" />
            </h2>
            <div className="space-y-3">
              {centroids.map((c, i) => (
                <div key={c.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-4 transition-all hover:bg-white hover:shadow-md cursor-pointer group" onClick={() => setTab('viz')}>
                  <div className="w-5 h-5 rounded-full shadow-inner flex items-center justify-center text-[8px] text-white font-bold" style={{backgroundColor: c.color}}>C{i+1}</div>
                  <div className="flex-1">
                    <div className="text-[10px] font-black text-slate-800 uppercase tracking-tighter group-hover:text-blue-600 transition-colors">
                      {getGroupTitle(c.x, c.y).split(',')[0]}
                    </div>
                    <div className="text-[9px] text-slate-400 font-mono mt-0.5">
                      <span className="font-bold text-slate-500">{c.x.toFixed(1)}год</span> / <span className="font-bold text-slate-500">{c.y.toFixed(0)}бал</span>
                    </div>
                  </div>
                  <Target size={14} className="text-slate-200 group-hover:text-blue-400 transition-colors" />
                </div>
              ))}
            </div>
          </section>
        </aside>

        <div className="lg:col-span-8">
          {tab === 'viz' && (
            <div className="h-full flex flex-col gap-6">
              <div className="bg-blue-600 p-8 rounded-[2rem] text-white shadow-xl shadow-blue-100 relative overflow-hidden">
                <div className="relative z-10">
                  <h2 className="text-2xl font-black mb-2 uppercase tracking-tight">Мапа кластерів</h2>
                  <p className="text-blue-100 text-sm max-w-md italic opacity-90">Зірки — це центри ваших груп. Кожна точка підтягується до свого центру.</p>
                </div>
                <Activity className="absolute -right-8 -bottom-8 text-blue-500/30 rotate-12" size={200} />
              </div>
              <DataVisualization data={data} centroids={centroids} membership={membership} getLabel={getGroupTitle} />
            </div>
          )}

          {tab === 'data' && (
            <div className="bg-white rounded-[2rem] shadow-sm border border-slate-200 overflow-hidden flex flex-col h-full">
              <div className="p-8 border-b flex justify-between items-center bg-slate-50/50">
                <h2 className="text-xl font-black text-slate-800 uppercase tracking-tight">Персональні результати</h2>
                <button 
                  onClick={() => fileInput.current.click()}
                  className="px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-xs hover:bg-blue-700 transition-colors flex items-center gap-2 shadow-lg shadow-blue-100"
                >
                  <Upload size={14}/> Імпорт CSV
                </button>
                <input type="file" accept=".csv" ref={fileInput} onChange={onFile} className="hidden"/>
              </div>
              <div className="overflow-auto max-h-[600px] p-4">
                <table className="w-full text-sm text-left border-separate border-spacing-y-2">
                  <thead className="bg-white sticky top-0 z-10">
                    <tr className="text-slate-400 uppercase text-[10px] font-black tracking-[0.2em]">
                      <th className="px-6 py-4">ID</th>
                      <th className="px-6 py-4">Екранний час</th>
                      <th className="px-6 py-4">Тривожність</th>
                      <th className="px-6 py-4">Вік</th>
                      <th className="px-6 py-4">Сон</th>
                      <th className="px-6 py-4">Тип групи</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((p, i) => {
                      const cIdx = membership[i] ? membership[i].indexOf(Math.max(...membership[i])) : -1;
                      return (
                        <tr key={p.id} className="bg-slate-50/50 hover:bg-blue-50/50 transition-colors rounded-xl overflow-hidden group">
                          <td className="px-6 py-4 font-bold text-slate-400 group-hover:text-blue-600">{p.label}</td>
                          <td className="px-6 py-4 font-mono font-bold">{p.x.toFixed(1)} год</td>
                          <td className="px-6 py-4 font-mono font-bold">{p.y.toFixed(0)} бал.</td>
                          <td className="px-6 py-4 text-slate-500 font-bold">{p.age} р.</td>
                          <td className="px-6 py-4 text-slate-500 font-bold">{p.sleep}г сну</td>
                          <td className="px-6 py-4">
                            {cIdx !== -1 ? (
                              <span className="px-3 py-1 rounded-lg text-[9px] font-black uppercase text-white shadow-sm" style={{backgroundColor: centroids[cIdx].color}}>
                                {getGroupTitle(data[i].x, data[i].y).split(',')[0]}
                              </span>
                            ) : <span className="text-slate-300">—</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'info' && (
            <div className="bg-white p-10 rounded-[2rem] shadow-sm border border-slate-200 overflow-auto h-full prose prose-slate max-w-none">
              <h2 className="text-3xl font-black uppercase tracking-tighter text-blue-600 flex items-center gap-3">
                <HelpCircle size={32} /> Посібник користувача
              </h2>
              
              <div className="mt-8 p-6 bg-blue-50 rounded-3xl border border-blue-100 border-l-8 border-l-blue-500">
                <h4 className="m-0 text-blue-800 uppercase tracking-widest text-xs font-black">Як працюють цифри в меню результатів?</h4>
                <p className="text-sm text-blue-700 mt-2">
                  Поруч з кожною групою (C1, C2...) ви бачите показники на кшталт <b>"5.4год / 42бал"</b>. 
                  Це <b>Середньоарифметичне значення</b> всіх учасників цієї групи. Програма розраховує «центр мас» групи, щоб визначити її загальний характер.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12">
                <div className="bg-rose-50 p-6 rounded-3xl border border-rose-100">
                  <h3 className="text-rose-700 text-lg font-black uppercase flex items-center gap-2">
                    <AlertCircle size={20} /> Шкала Тривоги (Y)
                  </h3>
                  <div className="mt-4 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-8 rounded-lg bg-green-500 flex items-center justify-center text-[10px] font-bold text-white shadow-sm">0-35</div>
                      <div className="text-sm font-bold text-slate-700">Спокійні: <span className="font-normal text-slate-500 italic text-xs">мінімальний стрес.</span></div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-8 rounded-lg bg-amber-500 flex items-center justify-center text-[10px] font-bold text-white shadow-sm">35-65</div>
                      <div className="text-sm font-bold text-slate-700">Помірна тривога: <span className="font-normal text-slate-500 italic text-xs">стресова реакція.</span></div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-8 rounded-lg bg-rose-600 flex items-center justify-center text-[10px] font-bold text-white shadow-sm">65-100</div>
                      <div className="text-sm font-bold text-slate-700">Висока тривога: <span className="font-normal text-slate-500 italic text-xs">критичний стан.</span></div>
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 p-6 rounded-3xl border border-blue-100">
                  <h3 className="text-blue-700 text-lg font-black uppercase flex items-center gap-2">
                    <BarChart2 size={20} /> Екранний час (X)
                  </h3>
                  <div className="mt-4 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-8 rounded-lg bg-sky-400 flex items-center justify-center text-[10px] font-bold text-white shadow-sm">&lt; 3.5год</div>
                      <div className="text-sm font-bold text-slate-700">Офлайн: <span className="font-normal text-slate-500 italic text-xs">живе спілкування.</span></div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-8 rounded-lg bg-blue-500 flex items-center justify-center text-[10px] font-bold text-white shadow-sm">3.5-7.5год</div>
                      <div className="text-sm font-bold text-slate-700">Активні: <span className="font-normal text-slate-500 italic text-xs">робота/навчання.</span></div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-8 rounded-lg bg-indigo-700 flex items-center justify-center text-[10px] font-bold text-white shadow-sm">&gt; 7.5год</div>
                      <div className="text-sm font-bold text-slate-700">Залежні: <span className="font-normal text-slate-500 italic text-xs">надмірне залучення.</span></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
      
      <footer className="max-w-7xl mx-auto px-6 py-12 text-center text-slate-400 text-[10px] font-bold uppercase tracking-[0.3em]">
        © 2025 SocAnalysis Pro • Курсовий проєкт • Варіант 27
      </footer>
    </div>
  );
}