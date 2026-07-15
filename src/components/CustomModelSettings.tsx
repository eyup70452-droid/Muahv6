import React, { useState, useEffect } from "react";
import { Settings, Save, X, Plus, Trash2, CheckCircle2, ExternalLink, Shield, Cpu, RefreshCw, AlertTriangle } from "lucide-react";
import { CustomProvider } from "../types";
import { logger } from "../core/utils/systemLogger";

interface CustomModelSettingsProps {
  isOpen: boolean;
  onClose: () => void;
  providers: CustomProvider[];
  onSave: (providers: CustomProvider[]) => void;
}

export default function CustomModelSettings({ isOpen, onClose, providers, onSave }: CustomModelSettingsProps) {
  const [localProviders, setLocalProviders] = useState<CustomProvider[]>(providers);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; models?: string[] } | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [form, setForm] = useState<CustomProvider>({
    id: "",
    name: "",
    baseUrl: "",
    apiKey: "",
    modelId: "",
    isActive: false,
    fetchedModels: []
  });

  // Sync state with parent's providers list when modal is opened or changed
  useEffect(() => {
    if (isOpen) {
      setLocalProviders(providers);
    }
  }, [isOpen, providers]);

  if (!isOpen) return null;

  const handleAdd = () => {
    setEditingIndex(-1);
    setTestResult(null);
    setValidationError(null);
    setForm({
      id: `custom-${Date.now()}`,
      name: "",
      baseUrl: "https://transfer-api.eypng140.workers.dev/v1/chat/completions",
      apiKey: "",
      modelId: "",
      isActive: true,
      fetchedModels: []
    });
  };

  const handleEdit = (index: number) => {
    setEditingIndex(index);
    setTestResult(null);
    setValidationError(null);
    setForm(localProviders[index]);
  };

  const handleTest = async () => {
    if (!form.baseUrl) return;
    setIsTesting(true);
    setTestResult(null);
    logger.addLog('info', `Özel model testi başlatılıyor: ${form.baseUrl}`, { form }, 'CustomSettings');
    
    try {
      const isLocalhost = form.baseUrl.includes('localhost') || form.baseUrl.includes('127.0.0.1');
      const modelsUrl = form.baseUrl.replace(/\/chat\/completions\/?$/, "/models");
      
      let data;
      if (isLocalhost) {
        logger.addLog('info', `Localhost tespiti: Direkt tarayıcı testi yapılıyor.`, { modelsUrl }, 'CustomSettings');
        const res = await fetch(modelsUrl, {
          headers: { 
            "Authorization": `Bearer ${form.apiKey || ""}`,
            "Content-Type": "application/json"
          }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
        const rawData = await res.json();
        const models = (rawData.data || rawData.models || rawData).map((m: any) => m.id || m.name || m).filter((m: any) => typeof m === 'string');
        data = { success: true, models };
      } else {
        logger.addLog('info', `Bulut testi: Proxy kullanılıyor.`, { modelsUrl }, 'CustomSettings');
        const res = await fetch("/api/proxy-test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: modelsUrl, apiKey: form.apiKey })
        });
        data = await res.json();
      }
      
      if (data.success && data.models?.length > 0) {
        logger.addLog('info', `Test başarılı, ${data.models.length} model bulundu.`, data.models, 'CustomSettings');
        setTestResult({ success: true, message: `${data.models.length} model başarıyla çekildi`, models: data.models });
        setForm(prev => ({ ...prev, fetchedModels: data.models }));
      } else if (data.success) {
        logger.addLog('warn', 'Bağlantı başarılı ancak model listesi boş döndü.', data, 'CustomSettings');
        setTestResult({ success: true, message: "Bağlantı başarılı. Model listesi boş döndüğü için lütfen aşağıda Model ID alanını kendiniz girin." });
      } else {
        logger.addLog('error', `Bağlantı hatası: ${data.error}`, data, 'CustomSettings');
        setTestResult({ success: false, message: `Hata: ${data.error}` });
      }
    } catch (e: any) {
      const isLocalhost = form.baseUrl.includes('localhost') || form.baseUrl.includes('127.0.0.1');
      logger.addLog('error', `Bağlantı hatası: ${e.message}`, e, 'CustomSettings');
      
      let msg = `Bağlantı kurulamadı: ${e.message}.`;
      if (isLocalhost) {
        msg = `Tarayıcı Güvenlik Engeli: HTTPS adresinden güvensiz yerel localhost bağlantısı engellendi.\n\nLütfen tarayıcı adres satırındaki kilit simgesine tıklayarak 'Site Ayarları' altından 'Güvensiz İçerik' (Insecure Content) seçeneğini 'İzin Ver' (Allow) yapıp sayfayı yenileyin.`;
      }
      
      setTestResult({ success: false, message: msg });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveForm = () => {
    if (!form.name || !form.baseUrl) {
      setValidationError("Lütfen sağlayıcı adı ve endpoint alanlarını boş bırakmayın.");
      return;
    }

    let newList = [...localProviders];
    const newProvider = { ...form };
    
    if (newProvider.isActive) {
      newList = newList.map(p => ({ ...p, isActive: false }));
    }

    if (editingIndex === -1) {
      newList.push(newProvider);
    } else if (editingIndex !== null) {
      newList[editingIndex] = newProvider;
    }

    setLocalProviders(newList);
    onSave(newList);
    setEditingIndex(null);
    setValidationError(null);
    onClose();
    logger.addLog('system', `Özel model yapılandırması kaydedildi: ${form.name}`, { provider: form }, 'CustomSettings');
  };

  const handleDelete = (index: number) => {
    const newList = localProviders.filter((_, i) => i !== index);
    setLocalProviders(newList);
    onSave(newList);
  };

  const toggleActive = (index: number) => {
    const newList = localProviders.map((p, i) => ({
      ...p,
      isActive: i === index ? !p.isActive : false
    }));
    setLocalProviders(newList);
    onSave(newList);
  };

  return (
    <div className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 animate-fade-in">
      <div className="w-full max-w-2xl bg-zinc-950 border border-zinc-850 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-850 bg-zinc-900/10">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-500/10 rounded-xl border border-rose-500/20 text-rose-400">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-100 tracking-tight">Özel Model Sağlayıcıları</h2>
              <p className="text-[10px] text-zinc-500 mt-0.5">Kendi API anahtarlarınızı ve OpenAI uyumlu servislerinizi ekleyin.</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="p-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 hover:bg-zinc-800 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {editingIndex === null ? (
            <div className="space-y-4">
              {localProviders.length === 0 ? (
                <div className="text-center py-10 border border-dashed border-zinc-800 rounded-xl bg-zinc-900/5">
                  <div className="p-3.5 bg-zinc-900 rounded-full w-fit mx-auto mb-3 border border-zinc-800">
                    <Plus className="w-6 h-6 text-zinc-500" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-300">Özel Sağlayıcı Bulunmuyor</h3>
                  <p className="text-[11px] text-zinc-500 mt-1 max-w-sm mx-auto">Sınırsız havuz, yerel Ollama veya diğer OpenAI uyumlu modelleri buraya bağlayın.</p>
                  <button 
                    type="button"
                    onClick={handleAdd}
                    className="mt-5 px-4 py-2 bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white rounded-xl text-xs font-semibold tracking-wide transition-all cursor-pointer border border-rose-500/20 flex items-center gap-1.5 mx-auto"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Özel Sağlayıcı Ekle
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider font-mono">Eklenmiş Sağlayıcılar</h3>
                    <button 
                      type="button"
                      onClick={handleAdd}
                      className="text-xs text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Ekle
                    </button>
                  </div>
                  <div className="grid gap-3">
                    {localProviders.map((provider, idx) => (
                      <div 
                        key={provider.id}
                        className={`p-4 rounded-xl border transition-all ${
                          provider.isActive 
                            ? "bg-rose-500/5 border-rose-500/30" 
                            : "bg-zinc-900/10 border-zinc-850 hover:border-zinc-800"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                            <div className={`p-2 rounded-xl shrink-0 border ${provider.isActive ? "bg-rose-500/10 text-rose-400 border-rose-500/20" : "bg-zinc-900 border-zinc-800 text-zinc-500"}`}>
                              <Cpu className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center flex-wrap gap-2">
                                <h4 className="font-semibold text-zinc-200 text-sm truncate">{provider.name}</h4>
                                {provider.isActive && (
                                  <span className="text-[8px] bg-rose-500/10 text-rose-400 px-1.5 py-0.5 rounded border border-rose-500/20 font-bold uppercase font-mono tracking-wider">AKTİF</span>
                                )}
                              </div>
                              <p className="text-[10px] text-zinc-500 font-mono mt-0.5 truncate">{provider.modelId || "Varsayılan Model ID belirtilmemiş"}</p>
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2 w-full sm:w-auto border-t sm:border-0 border-zinc-850 pt-3 sm:pt-0 shrink-0">
                            <button 
                              type="button"
                              onClick={() => toggleActive(idx)}
                              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                provider.isActive 
                                  ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" 
                                  : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850 border border-zinc-800"
                              }`}
                            >
                              {provider.isActive ? "Pasifleştir" : "Aktifleştir"}
                            </button>
                            <button 
                              type="button"
                              onClick={() => handleEdit(idx)} 
                              className="p-2 bg-zinc-900 border border-zinc-800 hover:bg-zinc-850 rounded-lg text-zinc-400 hover:text-zinc-200 transition cursor-pointer" 
                              title="Düzenle"
                            >
                              <Settings className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              type="button"
                              onClick={() => handleDelete(idx)} 
                              className="p-2 bg-zinc-900/40 border border-zinc-850 hover:bg-red-500/10 hover:border-red-500/20 rounded-lg text-red-500/80 hover:text-red-400 transition cursor-pointer" 
                              title="Sil"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center justify-between">
                <h3 className="text-zinc-200 font-semibold text-sm">{editingIndex === -1 ? "Yeni Sağlayıcı Ekle" : "Sağlayıcı Detayları"}</h3>
                <button 
                  type="button"
                  onClick={() => setEditingIndex(null)} 
                  className="text-xs text-zinc-500 hover:text-zinc-300 font-semibold cursor-pointer"
                >
                  Vazgeç
                </button>
              </div>

              {validationError && (
                <div className="p-3 bg-red-500/5 border border-red-500/15 rounded-xl text-[11px] text-red-400 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              <div className="grid gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5 font-mono">Sağlayıcı Adı</label>
                  <input 
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({...form, name: e.target.value})}
                    placeholder="Örn: Ollama, OpenRouter vb."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500/40 transition-all font-sans"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5 font-mono">Endpoint URL (Completions)</label>
                  <div className="relative">
                    <input 
                      type="text"
                      value={form.baseUrl}
                      onChange={(e) => setForm({...form, baseUrl: e.target.value})}
                      placeholder="https://.../v1/chat/completions"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 pl-10 text-xs text-white focus:outline-none focus:border-rose-500/40 transition-all font-mono"
                    />
                    <ExternalLink className="w-3.5 h-3.5 text-zinc-600 absolute left-3.5 top-3" />
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-1.5 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3 h-3 text-rose-500" /> OpenAI Chat Completions standart API uç noktası girilmelidir.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5 font-mono">API Key (Opsiyonel)</label>
                    <input 
                      type="password"
                      value={form.apiKey}
                      onChange={(e) => setForm({...form, apiKey: e.target.value})}
                      placeholder="sk-..."
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500/40 transition-all font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5 font-mono">Model ID</label>
                    <input 
                      type="text"
                      value={form.modelId}
                      onChange={(e) => setForm({...form, modelId: e.target.value})}
                      placeholder="gpt-4o, llama3 vb."
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500/40 transition-all font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 p-4 bg-rose-500/5 rounded-xl border border-rose-500/10 mt-2">
                  <input 
                    type="checkbox"
                    id="isActive"
                    checked={form.isActive}
                    onChange={(e) => setForm({...form, isActive: e.target.checked})}
                    className="w-4 h-4 rounded border-zinc-800 bg-zinc-900 text-rose-500 focus:ring-rose-500 cursor-pointer accent-rose-500"
                  />
                  <label htmlFor="isActive" className="text-xs text-zinc-300 font-medium cursor-pointer select-none">
                    Bu sağlayıcıyı varsayılan olarak aktifleştir ve kullan
                  </label>
                </div>

                <div className="space-y-3 pt-2">
                  <button
                    type="button"
                    onClick={handleTest}
                    disabled={isTesting || !form.baseUrl}
                    className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-300 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isTesting ? (
                      <><RefreshCw className="w-3.5 h-3.5 text-rose-400 animate-spin" /> Modeller çekiliyor...</>
                    ) : (
                      <><ExternalLink className="w-3.5 h-3.5 text-rose-400/80" /> Bağlantıyı Sına & Modelleri Çek</>
                    )}
                  </button>

                  {testResult && (
                    <div className={`p-3.5 rounded-xl border text-xs animate-fade-in ${testResult.success ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400" : "bg-red-500/5 border-red-500/20 text-red-400"}`}>
                      <div className="flex items-start gap-2.5 font-medium">
                        {testResult.success ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
                        <div className="flex-1 whitespace-pre-wrap leading-relaxed">
                          {testResult.message}
                          {!testResult.success && form.baseUrl.includes('localhost') && (
                             <div className="mt-2 p-2 bg-zinc-900 border border-zinc-800/80 rounded text-[9px] text-zinc-400">
                               💡 Yerel localhost bağlantısı için HTTPS/HTTP protokol kuralını esnetmek üzere tarayıcı site ayarlarından güvensiz içerik izni vermeniz gerekebilir.
                             </div>
                          )}
                        </div>
                      </div>
                      {testResult.models && testResult.models.length > 0 && (
                        <div className="mt-3.5 pt-3.5 border-t border-emerald-500/10 space-y-2">
                          <p className="text-[9px] text-zinc-400 uppercase font-bold tracking-wider font-mono">Çekilen Uyumlu Modeller — Seçmek için tıklayın:</p>
                          <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto pr-1 scrollbar-thin">
                            {testResult.models.map((m, idx) => (
                              <button
                                key={`${m}-${idx}`}
                                type="button"
                                onClick={() => setForm({ ...form, modelId: m })}
                                className={`text-[10px] px-2 py-1 rounded-lg border font-mono transition-all cursor-pointer ${
                                  form.modelId === m 
                                    ? "bg-rose-500/20 border-rose-500/40 text-rose-300 font-bold" 
                                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-rose-500/30 hover:text-zinc-200"
                                }`}
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <button 
                type="button"
                onClick={handleSaveForm}
                className="w-full py-3 bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 shadow-xl shadow-rose-500/10 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Kaydet ve Uygula
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-zinc-900/10 border-t border-zinc-850 flex justify-between items-center px-6">
          <div className="flex items-center gap-2 text-[9px] text-zinc-500 uppercase font-bold tracking-widest font-mono">
            <div className="w-1.5 h-1.5 rounded-full bg-rose-500"></div>
            Sistem Güvenli
          </div>
          <p className="text-[9px] text-zinc-600 font-sans italic">Bilgiler tarayıcı önbelleğinizde güvenle saklanır.</p>
        </div>
      </div>
    </div>
  );
}
