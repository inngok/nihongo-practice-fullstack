import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../../config';
import { Flame, Star, Search, RefreshCw, ChevronLeft, ChevronRight, Calendar, Layers, RotateCcw, X } from 'lucide-react';
import { message, Select } from 'antd';
import { useParams, Link } from 'react-router-dom';

export default function JlptPastVocab() {
  const { level } = useParams(); // Get level from route (e.g. N2, N3)
  const [vocabs, setVocabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState('all');
  const [selectedFreq, setSelectedFreq] = useState('all');
  const [flashcardOpen, setFlashcardOpen] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [touchStartX, setTouchStartX] = useState(null);

  useEffect(() => {
    fetchVocabs();
  }, [level]); // Re-fetch when level param changes

  const fetchVocabs = async () => {
    setLoading(true);
    try {
      const url = level
        ? `${API_BASE_URL}/jlpt-vocabs?level=${level}`
        : `${API_BASE_URL}/jlpt-vocabs`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Không thể tải dữ liệu từ vựng JLPT');
      }
      const data = await response.json();
      setVocabs(data);
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Extract all unique exam periods in reverse chronological order
  const uniquePeriods = Array.from(
    new Set(
      vocabs
        .flatMap(v => v.examHistory ? v.examHistory.split(',').map(s => s.trim()) : [])
    )
  ).sort((a, b) => {
    const [m1, y1] = a.split('/').map(Number);
    const [m2, y2] = b.split('/').map(Number);
    if (y1 !== y2) return y2 - y1;
    return m2 - m1;
  });

  const filteredVocabs = vocabs.filter(v => {
    // Search match
    const matchesSearch = v.word.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (v.kanji && v.kanji.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (v.meaning && v.meaning.toLowerCase().includes(searchTerm.toLowerCase()));

    // Period match
    const matchesPeriod = selectedPeriod === 'all' ||
      (v.examHistory && v.examHistory.split(',').map(s => s.trim()).includes(selectedPeriod));

    // Frequency match
    let matchesFreq = true;
    if (selectedFreq === 'hot') {
      matchesFreq = v.appearanceCount >= 3;
    } else if (selectedFreq === 'warm') {
      matchesFreq = v.appearanceCount >= 2;
    }

    return matchesSearch && matchesPeriod && matchesFreq;
  });

  const progressStorageKey = `jlpt_past_vocab_progress_${level || 'ALL'}_${selectedPeriod}_${selectedFreq}`;

  const openFlashcardMode = () => {
    if (filteredVocabs.length === 0) return;
    let resumeIndex = 0;
    try {
      const saved = localStorage.getItem(progressStorageKey);
      if (saved) {
        const { index, wordId } = JSON.parse(saved);
        if (wordId) {
          const foundIdx = filteredVocabs.findIndex(v => v.id === wordId);
          if (foundIdx !== -1) resumeIndex = foundIdx;
        } else if (typeof index === 'number' && index >= 0 && index < filteredVocabs.length) {
          resumeIndex = index;
        }
      }
    } catch {
      // ignore storage errors
    }
    setCardIndex(resumeIndex);
    setIsFlipped(false);
    setFlashcardOpen(true);
  };

  useEffect(() => {
    if (!flashcardOpen || filteredVocabs.length === 0) return;
    const currentCard = filteredVocabs[cardIndex];
    if (!currentCard) return;
    try {
      localStorage.setItem(
        progressStorageKey,
        JSON.stringify({ index: cardIndex, wordId: currentCard.id })
      );
    } catch {
      // ignore storage errors
    }
  }, [flashcardOpen, cardIndex, progressStorageKey, filteredVocabs]);

  useEffect(() => {
    if (!flashcardOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setFlashcardOpen(false);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setIsFlipped(prev => !prev);
      } else if (e.key === 'ArrowRight') {
        setCardIndex(prev => (prev < filteredVocabs.length - 1 ? prev + 1 : prev));
        setIsFlipped(false);
      } else if (e.key === 'ArrowLeft') {
        setCardIndex(prev => (prev > 0 ? prev - 1 : prev));
        setIsFlipped(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [flashcardOpen, filteredVocabs.length]);

  const currentFlashcard = filteredVocabs[cardIndex];

  return (
    <div className="min-h-screen w-full bg-white dark:bg-slate-950 pt-36 md:pt-24 pb-16 px-6 md:px-12 font-sans selection:bg-slate-200 text-slate-900 dark:text-slate-100 transition-colors duration-300">
      <div className="w-full max-w-7xl mx-auto">

        {/* Back Link */}
        <div className="mb-8">
          <Link
            to="/exam-jlpt"
            className="group inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <span className="transition-transform group-hover:-translate-x-1">←</span>
            QUAY LẠI
          </Link>
        </div>

        {/* Premium Header Section */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800 mb-8">
          <div className="space-y-1.5">
            <span className="text-[9px] tracking-[0.3em] font-bold text-slate-350 dark:text-slate-500 uppercase block">Đề thi thực tế</span>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tighter leading-tight italic uppercase">
              Từ Vựng JLPT Đã Thi {level || ''}
            </h1>
            <p className="text-slate-400 dark:text-slate-500 font-medium text-xs md:text-sm max-w-xl italic leading-relaxed">
              Tổng hợp các từ vựng và chữ Hán đã từng xuất hiện trong đề thi JLPT {level || ''} thực tế.
            </p>
          </div>

          {/* Controls Toolbar with Filters */}
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto mt-4 lg:mt-0">
            {/* Search Input */}
            <div className="relative flex-grow sm:flex-initial sm:w-64">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={15} />
              <input
                type="text"
                placeholder="Tìm từ vựng..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl outline-none focus:border-slate-300 dark:focus:border-slate-700 transition-all font-medium text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
              />
            </div>

            {/* Filter by Exam Period */}
            <div className="w-36">
              <Select
                placeholder="Đợt thi"
                className="w-full custom-select-small h-10"
                onChange={setSelectedPeriod}
                value={selectedPeriod}
                options={[
                  { value: 'all', label: 'Tất cả đợt thi' },
                  ...uniquePeriods.map(p => ({ value: p, label: `Kỳ thi ${p}` }))
                ]}
              />
            </div>

            {/* Filter by Frequency */}
            <div className="w-36">
              <Select
                placeholder="Mức độ"
                className="w-full custom-select-small h-10"
                onChange={setSelectedFreq}
                value={selectedFreq}
                options={[
                  { value: 'all', label: 'Tất cả mức độ' },
                  { value: 'warm', label: 'Thi ≥ 2 lần' },
                  { value: 'hot', label: 'Thi ≥ 3 lần' }
                ]}
              />
            </div>

            {/* Refresh Button */}
            <button
              onClick={fetchVocabs}
              disabled={loading}
              className="p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-xl transition-all shadow-sm active:scale-95 disabled:opacity-50 h-10 w-10 flex items-center justify-center"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>

            {/* Flashcard Mode Button */}
            <button
              onClick={openFlashcardMode}
              disabled={loading || filteredVocabs.length === 0}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 h-10 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-slate-800 dark:hover:bg-slate-100 transition-all shadow-sm active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Layers size={14} />
              <span>Học Flashcard</span>
            </button>
          </div>
        </div>

        {/* Content Section */}
        {loading ? (
          <div className="flex flex-col justify-center items-center h-80 gap-3">
            <div className="w-8 h-8 border-2 border-slate-100 dark:border-slate-800 border-t-slate-900 dark:border-t-white rounded-full animate-spin"></div>
            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Đang tải dữ liệu...</span>
          </div>
        ) : filteredVocabs.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-20 px-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-[2rem] bg-slate-50/50 dark:bg-slate-900/10">
            <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 flex items-center justify-center shadow-sm text-slate-400 mb-6">
              <Search size={24} />
            </div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight uppercase">Không tìm thấy từ vựng nào</h3>
            <p className="text-slate-400 dark:text-slate-500 text-xs font-medium max-w-sm mt-2 leading-relaxed">
              {vocabs.length === 0
                ? "Hệ thống chưa có dữ liệu từ vựng JLPT đã thi. Quản trị viên vui lòng truy cập trang Quản lý để tải lên file Excel dữ liệu."
                : "Không khớp với bất kỳ bộ lọc hoặc từ khóa nào trong danh sách. Hãy thử điều chỉnh bộ lọc hoặc từ khóa nhé!"}
            </p>
            {vocabs.length === 0 && (
              <Link
                to="/manage/jlpt-vocab"
                className="mt-6 px-6 py-3 bg-slate-900 dark:bg-white text-white dark:text-black font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-slate-800 dark:hover:bg-slate-100 transition-all shadow-md active:scale-95"
              >
                Đi tới trang quản lý
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredVocabs.map((vocab, index) => {
              const isHot = vocab.appearanceCount >= 3;
              const isWarm = vocab.appearanceCount === 2;

              return (
                <div
                  key={vocab.id}
                  className="relative group bg-white dark:bg-slate-900/30 border border-slate-100 dark:border-slate-850 rounded-[2rem] p-8 transition-all duration-500 flex flex-col justify-between shadow-[0_10px_40px_-15px_rgba(0,0,0,0.02)] hover:shadow-[0_25px_60px_-20px_rgba(0,0,0,0.06)] hover:border-slate-200 dark:hover:border-slate-800 hover:-translate-y-1"
                >

                  {/* Badge Tần Suất */}
                  {vocab.appearanceCount > 1 && (
                    <div className={`absolute -top-3 -right-3 px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider shadow-md transform rotate-2 group-hover:rotate-4 transition-all duration-300 ${isHot
                        ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-350 border border-slate-200/50 dark:border-slate-750'
                      }`}>
                      {isHot ? <Flame size={12} className="fill-current animate-pulse text-amber-500" /> : <Star size={12} className="fill-current text-blue-500" />}
                      Thi {vocab.appearanceCount} lần
                    </div>
                  )}

                  {/* Rank STT */}
                  <div className="text-[10px] font-bold text-slate-300 dark:text-slate-700 tracking-widest select-none mb-4 uppercase">
                    Thứ hạng #{index + 1}
                  </div>

                  {/* Content block */}
                  <div className="flex flex-col items-center text-center my-2 flex-grow justify-center">
                    {/* Hán tự / Chữ phụ */}
                    <span className="text-xs font-kanji font-bold text-slate-450 dark:text-slate-500 uppercase tracking-widest mb-1.5 block min-h-[16px]">
                      {vocab.kanji || ' '}
                    </span>
                    {/* Từ vựng chính */}
                    <h2 className="text-3xl md:text-4.5xl font-kanji font-bold text-slate-900 dark:text-white tracking-tighter mb-4 group-hover:scale-[1.03] transition-transform duration-300">
                      {vocab.word}
                    </h2>
                    {/* Nghĩa */}
                    <div className="inline-flex items-center justify-center px-4 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-850 rounded-xl">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        {vocab.meaning}
                      </span>
                    </div>
                  </div>

                  {/* Exam History block */}
                  <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-850">
                    <div className="flex items-center gap-1.5 justify-center mb-3">
                      <Calendar size={11} className="text-slate-400" />
                      <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Lịch sử đề thi</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 justify-center">
                      {vocab.examHistory?.split(',').map((history, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-bold bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-100 dark:border-slate-850 px-2 py-0.5 rounded-md hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                        >
                          {history.trim()}
                        </span>
                      ))}
                    </div>
                  </div>

                </div>
              );
            })}
          </div>
        )}

      </div>

      {/* Flashcard Study Overlay */}
      {flashcardOpen && currentFlashcard && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 sm:p-6"
          onClick={() => setFlashcardOpen(false)}
        >
          <div
            className="w-full max-w-lg flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Floating Bar */}
            <div className="flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-widest">
                  JLPT {level || 'ALL'}
                </span>
                <span className="text-sm font-bold tracking-wide text-white/90">
                  {cardIndex + 1} <span className="text-white/40">/ {filteredVocabs.length}</span>
                </span>
                {cardIndex > 0 && (
                  <button
                    onClick={() => {
                      setCardIndex(0);
                      setIsFlipped(false);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-white/60 hover:text-white transition-colors"
                    title="Học lại từ đầu"
                  >
                    <RotateCcw size={13} />
                    <span>Từ đầu</span>
                  </button>
                )}
              </div>
              <button
                onClick={() => setFlashcardOpen(false)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            {/* Thin Progress Bar */}
            <div className="w-full h-1 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-all duration-300"
                style={{ width: `${((cardIndex + 1) / filteredVocabs.length) * 100}%` }}
              />
            </div>

            {/* Flippable & Swipeable 3D Card */}
            <div
              className="relative h-[300px] sm:h-[340px] w-full cursor-pointer select-none touch-pan-y"
              style={{ perspective: '1200px' }}
              onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
              onTouchMove={(e) => {
                if (touchStartX === null) return;
                setDragOffset(e.touches[0].clientX - touchStartX);
              }}
              onTouchEnd={() => {
                if (touchStartX !== null) {
                  if (dragOffset < -60 && cardIndex < filteredVocabs.length - 1) {
                    setCardIndex(prev => prev + 1);
                    setIsFlipped(false);
                  } else if (dragOffset > 60 && cardIndex > 0) {
                    setCardIndex(prev => prev - 1);
                    setIsFlipped(false);
                  }
                }
                setTouchStartX(null);
                setDragOffset(0);
              }}
              onClick={() => {
                if (Math.abs(dragOffset) < 10) setIsFlipped(prev => !prev);
              }}
            >
              <div
                className="relative w-full h-full transition-transform duration-500 ease-out"
                style={{
                  transformStyle: 'preserve-3d',
                  transform: `translateX(${dragOffset * 0.4}px) rotateY(${isFlipped ? 180 : 0}deg)`,
                }}
              >
                {/* Front Face */}
                <div
                  className="absolute inset-0 rounded-[1.75rem] border border-slate-200/80 dark:border-slate-800 bg-gradient-to-b from-white to-slate-50/70 dark:from-slate-900 dark:to-slate-950 p-8 flex flex-col items-center justify-center text-center shadow-[0_20px_50px_-15px_rgba(0,0,0,0.08)]"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <span className="absolute top-5 left-6 text-[10px] font-bold uppercase tracking-widest text-slate-300 dark:text-slate-600">
                    Mặt trước
                  </span>
                  {currentFlashcard.appearanceCount > 1 && (
                    <div className={`absolute top-4 right-5 px-3 py-1 rounded-xl flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider shadow-sm ${currentFlashcard.appearanceCount >= 3
                        ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}>
                      {currentFlashcard.appearanceCount >= 3 ? <Flame size={11} className="fill-current text-amber-500" /> : <Star size={11} className="fill-current text-blue-500" />}
                      Thi {currentFlashcard.appearanceCount} lần
                    </div>
                  )}
                  <h2 className="text-5xl md:text-6xl font-kanji font-bold text-slate-900 dark:text-white tracking-tight mb-5">
                    {currentFlashcard.word}
                  </h2>
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    Chạm thẻ hoặc nhấn Space để lật · Vuốt để chuyển thẻ
                  </span>
                </div>

                {/* Back Face */}
                <div
                  className="absolute inset-0 rounded-[1.75rem] border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-8 flex flex-col items-center justify-center text-center shadow-[0_20px_50px_-15px_rgba(0,0,0,0.08)]"
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  <span className="absolute top-5 left-6 text-[10px] font-bold uppercase tracking-widest text-slate-300 dark:text-slate-600">
                    Nghĩa & Cách đọc
                  </span>
                  {currentFlashcard.kanji && (
                    <span className="text-base font-kanji font-bold text-slate-500 dark:text-slate-400 tracking-widest mb-1.5">
                      {currentFlashcard.kanji}
                    </span>
                  )}
                  <h2 className="text-3xl md:text-4xl font-kanji font-bold text-slate-900 dark:text-white tracking-tight mb-4">
                    {currentFlashcard.word}
                  </h2>
                  <div className="inline-flex items-center justify-center px-6 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl mb-5 shadow-sm">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                      {currentFlashcard.meaning}
                    </span>
                  </div>
                  {currentFlashcard.examHistory && (
                    <div className="flex flex-wrap gap-1.5 justify-center">
                      {currentFlashcard.examHistory.split(',').map((history, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-bold bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 px-2.5 py-0.5 rounded-md"
                        >
                          {history.trim()}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Navigation Controls */}
              <div className="flex items-center justify-between gap-2 sm:gap-3 mt-5 sm:mt-6">
                <button
                  onClick={() => {
                    setCardIndex(prev => Math.max(0, prev - 1));
                    setIsFlipped(false);
                  }}
                  disabled={cardIndex === 0}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-3 sm:py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95"
                >
                  <ChevronLeft size={15} />
                  <span>Trước</span>
                </button>

                <button
                  onClick={() => setIsFlipped(prev => !prev)}
                  className="flex-1 sm:flex-initial px-4 sm:px-5 py-3 sm:py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all active:scale-95"
                >
                  {isFlipped ? 'Ẩn nghĩa' : 'Lật thẻ'}
                </button>

                <button
                  onClick={() => {
                    setCardIndex(prev => Math.min(filteredVocabs.length - 1, prev + 1));
                    setIsFlipped(false);
                  }}
                  disabled={cardIndex === filteredVocabs.length - 1}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-3 sm:py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold uppercase tracking-wider hover:bg-slate-800 dark:hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95"
                >
                  <span>Tiếp</span>
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </div>
      )}
        </div>
      );
}
