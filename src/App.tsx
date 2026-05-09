/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useMemo } from 'react';
import { 
  Zap, Search, AlertCircle, CheckCircle2, ChevronRight, 
  Languages, FileText, Plus, Trash2, Copy, Play, 
  Download, ListCheck, X, RefreshCw, Clipboard, LayoutGrid, Rows
} from 'lucide-react';
import { analyzeContent } from './services/analysisService';
import { VideoEntry, AnalysisResult, AnalysisStatus, YouTubeMetadata } from './types';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const emptyInput: YouTubeMetadata = { title: '', description: '', keywords: '' };

export default function App() {
  const [videos, setVideos] = useState<VideoEntry[]>([
    { id: crypto.randomUUID(), input: { ...emptyInput }, result: null, status: 'pending' }
  ]);
  const [isProcessingAll, setIsProcessingAll] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkValue, setBulkValue] = useState('');

  const addVideo = useCallback(() => {
    setVideos(prev => [...prev, { id: crypto.randomUUID(), input: { ...emptyInput }, result: null, status: 'pending' }]);
  }, []);

  const removeVideo = useCallback((id: string) => {
    setVideos(prev => prev.filter(v => v.id !== id));
  }, []);

  const duplicateVideo = useCallback((id: string) => {
    const video = videos.find(v => v.id === id);
    if (video) {
      setVideos(prev => [...prev, { ...video, id: crypto.randomUUID(), result: null, status: 'pending' }]);
    }
  }, [videos]);

  const updateInput = useCallback((id: string, field: keyof YouTubeMetadata, value: string) => {
    setVideos(prev => prev.map(v => v.id === id ? { ...v, input: { ...v.input, [field]: value } } : v));
  }, []);

  const analyzeVideo = async (id: string) => {
    const video = videos.find(v => v.id === id);
    if (!video || !video.input.title) return;

    setVideos(prev => prev.map(v => v.id === id ? { ...v, status: 'processing', error: undefined } : v));

    try {
      const result = await analyzeContent(video.input, '');
      setVideos(prev => prev.map(v => v.id === id ? { ...v, result, status: 'completed' } : v));
    } catch (err) {
      setVideos(prev => prev.map(v => v.id === id ? { ...v, status: 'error', error: err instanceof Error ? err.message : '分析失败' } : v));
    }
  };

  const generateAll = async () => {
    setIsProcessingAll(true);
    const pendingVideos = videos.filter(v => v.status !== 'completed' && v.input.title);
    
    // Process in sequence to avoid hitting rate limits too hard if many
    for (const video of pendingVideos) {
      await analyzeVideo(video.id);
    }
    setIsProcessingAll(false);
  };

  const handleBulkPaste = () => {
    const lines = bulkValue.split('\n').filter(l => l.trim());
    const newEntries: VideoEntry[] = lines.map(line => {
      // Basic split by pipe or tab or comma
      const parts = line.split(/[|\t,]/);
      return {
        id: crypto.randomUUID(),
        input: {
          title: parts[0]?.trim() || '',
          description: parts[1]?.trim() || '',
          keywords: parts[2]?.trim() || ''
        },
        result: null,
        status: 'pending'
      };
    });
    setVideos(prev => [...prev, ...newEntries]);
    setShowBulkPaste(false);
    setBulkValue('');
  };

  const exportToCSV = () => {
    const completed = videos.filter(v => v.result);
    if (completed.length === 0) return;

    const headers = ['Title', 'Language', 'Recommended Product', 'CTA 1', 'CTA 2', 'CTA 3', 'Translation 1', 'Reason'];
    const rows = completed.map(v => [
      v.result?.title,
      v.result?.detectedLanguage,
      v.result?.recommendedProduct,
      v.result?.ctas[0]?.content,
      v.result?.ctas[1]?.content,
      v.result?.ctas[2]?.content,
      v.result?.ctas[0]?.translation,
      v.result?.recommendationReason
    ]);

    const csvContent = [headers, ...rows].map(e => e.map(item => `"${(item || '').replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `cta_batch_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const stats = useMemo(() => ({
    total: videos.length,
    completed: videos.filter(v => v.status === 'completed').length,
    processing: videos.filter(v => v.status === 'processing').length,
    pending: videos.filter(v => v.status === 'pending').length,
    error: videos.filter(v => v.status === 'error').length,
  }), [videos]);

  return (
    <div className="min-h-screen bg-[#F4F4F7] text-[#1A1A1A] font-sans pb-24">
      {/* Top Banner / Stats */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm">
        <div className="max-w-[1600px] mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-black p-2 rounded-xl text-white">
              <Zap className="w-5 h-5 fill-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-none">批量 CTA 工作台</h1>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">Marketing Batch Processor v2.0</p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-4 text-xs font-bold border-r pr-6 border-gray-100">
              <div className="flex flex-col items-center">
                <span className="text-gray-400">TOTAL</span>
                <span className="text-black">{stats.total}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-green-500">DONE</span>
                <span className="text-green-600">{stats.completed}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-blue-500">WAIT</span>
                <span className="text-blue-600">{stats.pending}</span>
              </div>
              {stats.error > 0 && (
                <div className="flex flex-col items-center">
                  <span className="text-red-500">FAIL</span>
                  <span className="text-red-600">{stats.error}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button 
                onClick={() => setViewMode(prev => prev === 'grid' ? 'list' : 'grid')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500"
                title="切换视图"
              >
                {viewMode === 'grid' ? <Rows className="w-5 h-5" /> : <LayoutGrid className="w-5 h-5" />}
              </button>
              <button 
                onClick={() => setShowBulkPaste(true)}
                className="flex items-center gap-2 px-3 py-2 text-sm font-bold bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
              >
                <Clipboard className="w-4 h-4" /> 批量粘贴
              </button>
              <button 
                onClick={generateAll}
                disabled={isProcessingAll || stats.pending === 0}
                className="flex items-center gap-2 px-4 py-2 text-sm font-bold bg-black text-white rounded-xl hover:bg-gray-800 transition-all shadow-lg active:scale-95 disabled:bg-gray-300 disabled:shadow-none"
              >
                {isProcessingAll ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-white" />}
                一键生成全部
              </button>
              <button 
                onClick={exportToCSV}
                disabled={stats.completed === 0}
                className="p-2 hover:bg-blue-50 hover:text-blue-600 rounded-lg transition-colors text-gray-500 border border-transparent hover:border-blue-100"
                title="导出 CSV"
              >
                <Download className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-6 py-8">
        <div className={cn(
          "grid gap-6 transition-all",
          viewMode === 'grid' ? "grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3" : "grid-cols-1"
        )}>
          <AnimatePresence mode="popLayout">
            {videos.map((video) => (
              <motion.div
                key={video.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={cn(
                  "bg-white rounded-3xl border border-gray-200 overflow-hidden flex flex-col group",
                  video.status === 'processing' && "ring-2 ring-blue-500 ring-inset border-transparent",
                  video.status === 'completed' && "border-green-100",
                  video.status === 'review' && "border-yellow-200 bg-yellow-50/10"
                )}
              >
                {/* Card Header */}
                <div className="px-5 py-3 bg-gray-50/50 border-b border-gray-100 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      video.status === 'pending' && "bg-gray-300",
                      video.status === 'processing' && "bg-blue-500 animate-pulse",
                      video.status === 'completed' && "bg-green-500",
                      video.status === 'error' && "bg-red-500"
                    )} />
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      {video.status === 'processing' ? 'Generating...' : video.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => duplicateVideo(video.id)} className="p-1.5 hover:bg-white rounded-lg text-gray-400 hover:text-blue-600 transition-colors" title="复制">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => removeVideo(video.id)} className="p-1.5 hover:bg-white rounded-lg text-gray-400 hover:text-red-600 transition-colors" title="删除">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Card Content (Split View: Input | Result) */}
                <div className={cn(
                  "flex-1 flex",
                  viewMode === 'list' && video.result ? "flex-row h-[420px]" : "flex-col"
                )}>
                  {/* Left/Top: Input Form */}
                  <div className={cn(
                    "p-5 space-y-4",
                    viewMode === 'list' && video.result ? "w-[400px] border-r border-gray-50 shrink-0" : "w-full"
                  )}>
                    <input
                      value={video.input.title}
                      onChange={(e) => updateInput(video.id, 'title', e.target.value)}
                      placeholder="视频标题 (必填)"
                      className="w-full bg-transparent font-bold text-lg outline-none placeholder:text-gray-200 focus:placeholder:text-gray-300 transition-all border-b border-transparent focus:border-gray-100 pb-1"
                    />
                    <textarea
                      value={video.input.description}
                      onChange={(e) => updateInput(video.id, 'description', e.target.value)}
                      placeholder="简介摘要..."
                      className="w-full bg-transparent text-sm text-gray-500 outline-none border-none resize-none h-20 placeholder:text-gray-200"
                    />
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-50">
                      <input
                        value={video.input.keywords}
                        onChange={(e) => updateInput(video.id, 'keywords', e.target.value)}
                        placeholder="关键词..."
                        className="text-xs text-gray-400 outline-none w-full bg-transparent"
                      />
                    </div>

                    {!video.result && video.status !== 'processing' && (
                      <button 
                        onClick={() => analyzeVideo(video.id)}
                        disabled={!video.input.title}
                        className="w-full mt-4 py-2.5 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-xl transition-all disabled:bg-gray-100 disabled:text-gray-300"
                      >
                        开始分析
                      </button>
                    )}
                  </div>

                  {/* Right/Bottom: Results Area */}
                  {video.result && (
                    <div className="flex-1 bg-gray-50/30 p-5 overflow-y-auto border-t md:border-t-0 border-gray-100 min-h-[400px]">
                      <div className="flex justify-between items-start mb-6">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-black bg-black text-white px-2 py-0.5 rounded leading-none">
                              {video.result.recommendedProduct}
                            </span>
                            <span className="text-[10px] font-bold text-gray-400 uppercase italic">
                              {video.result.detectedLanguage}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-400 line-clamp-1 italic">{video.result.themeSummary}</p>
                        </div>
                        <button 
                          onClick={() => analyzeVideo(video.id)}
                          className="p-1.5 hover:bg-white rounded-lg text-gray-300 hover:text-black transition-colors"
                          title="重新生成"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                      </div>

                      {video.result.recommendedProduct !== '无适配产品' ? (
                        <div className="space-y-4">
                          {video.result.ctas.map((cta, i) => (
                            <div key={i} className="group/cta relative bg-white p-4 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all cursor-default">
                              <div className="flex justify-between items-start mb-2">
                                <span className={cn(
                                  "text-[8px] font-black px-1.5 py-0.5 rounded border leading-none uppercase",
                                  cta.style === 'Natural' ? "text-green-600 bg-green-50 border-green-100" :
                                  cta.style === 'Pain-point' ? "text-orange-600 bg-orange-50 border-orange-100" :
                                  "text-blue-600 bg-blue-50 border-blue-100"
                                )}>
                                  {cta.style}
                                </span>
                                <button 
                                  onClick={() => navigator.clipboard.writeText(cta.content)}
                                  className="opacity-0 group-hover/cta:opacity-100 p-1 hover:bg-gray-100 rounded text-gray-300 hover:text-black transition-all"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              </div>
                              <p className="text-sm font-bold text-gray-800 leading-snug mb-2 font-mono">
                                "{cta.content}"
                              </p>
                              <p className="text-[11px] text-gray-400 border-t border-gray-50 pt-2">
                                {cta.translation}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center h-48 text-center px-4">
                          <AlertCircle className="w-8 h-8 text-gray-200 mb-2" />
                          <h4 className="text-sm font-bold text-gray-400">不建议植入</h4>
                          <p className="text-[11px] text-gray-300 mt-1">{video.result.recommendationReason}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Error State */}
                  {video.status === 'error' && (
                    <div className="p-5 flex-1 flex flex-col items-center justify-center text-center bg-red-50/30">
                      <AlertCircle className="w-8 h-8 text-red-200 mb-2" />
                      <p className="text-xs text-red-400 font-bold">{video.error}</p>
                      <button onClick={() => analyzeVideo(video.id)} className="mt-3 text-[10px] font-black text-red-500 uppercase border-b border-red-200">Retry</button>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Add Button Placeholder */}
          <button
            onClick={addVideo}
            disabled={isProcessingAll}
            className="h-full min-h-[300px] border-2 border-dashed border-gray-200 rounded-3xl flex flex-col items-center justify-center gap-3 text-gray-300 hover:border-gray-300 hover:text-gray-400 transition-all active:scale-95"
          >
            <div className="p-4 bg-gray-50 rounded-full">
              <Plus className="w-8 h-8" />
            </div>
            <span className="font-bold">新增一条视频信息</span>
          </button>
        </div>
      </main>

      {/* Bulk Paste Modal */}
      <AnimatePresence>
        {showBulkPaste && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setShowBulkPaste(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl relative overflow-hidden flex flex-col"
            >
              <div className="p-8 pb-4">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h2 className="text-2xl font-black">批量导入视频</h2>
                    <p className="text-sm text-gray-400 mt-1">按行输入，系统将自动识别为新条目</p>
                  </div>
                  <button onClick={() => setShowBulkPaste(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 mb-6">
                  <div className="flex items-center gap-2 mb-3 text-[10px] font-black text-gray-300 uppercase tracking-widest">
                    <ListCheck className="w-3 h-3" /> 格式指南
                  </div>
                  <code className="text-[11px] text-gray-500 block leading-relaxed">
                    每行一个视频<br />
                    格式: 标题 | 简介 | 关键词 (支持 | 或 tab 分隔)<br />
                    示例: 10 Filmora Tips | How to edit video fast | video editing, tips
                  </code>
                </div>

                <textarea
                  value={bulkValue}
                  onChange={(e) => setBulkValue(e.target.value)}
                  placeholder="在此输入或粘贴多行视频信息..."
                  className="w-full h-64 bg-gray-50 p-6 rounded-3xl border border-gray-100 focus:ring-4 focus:ring-black/5 outline-none font-mono text-sm resize-none"
                />
              </div>
              <div className="p-8 pt-0 flex gap-4">
                <button 
                  onClick={() => setShowBulkPaste(false)}
                  className="flex-1 py-4 text-sm font-bold text-gray-500 hover:text-black transition-colors"
                >
                  取消
                </button>
                <button 
                  onClick={handleBulkPaste}
                  disabled={!bulkValue.trim()}
                  className="flex-[2] py-4 bg-black text-white rounded-2xl font-black shadow-lg hover:shadow-xl active:scale-[0.98] transition-all disabled:bg-gray-200"
                >
                  确认导入 ({bulkValue.split('\n').filter(l => l.trim()).length} 条)
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer / Mobile Batch Bar */}
      {stats.total > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
          <div className="bg-black/90 backdrop-blur-md px-6 py-3 rounded-2xl shadow-2xl border border-white/10 flex items-center gap-8 text-white">
            <div className="flex items-center gap-6 pr-6 border-r border-white/10">
              <div className="flex flex-col">
                <span className="text-[8px] font-black text-gray-500 tracking-widest uppercase">Progress</span>
                <span className="text-sm font-bold">{stats.completed} / {stats.total}</span>
              </div>
              <div className="w-32 h-1.5 bg-white/10 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${(stats.completed / stats.total) * 100}%` }}
                  className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]" 
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setVideos([{ id: crypto.randomUUID(), input: { ...emptyInput }, result: null, status: 'pending' }])}
                className="text-[10px] font-black text-gray-400 hover:text-white uppercase transition-colors"
              >
                Clear Work
              </button>
              <button 
                onClick={generateAll}
                disabled={isProcessingAll || stats.pending === 0}
                className="px-4 py-2 bg-white text-black rounded-xl text-xs font-black shadow-lg hover:bg-gray-100 disabled:bg-gray-500 disabled:text-gray-300 transition-all flex items-center gap-2"
              >
                {isProcessingAll && <RefreshCw className="w-3 h-3 animate-spin" />}
                Resume Batch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
