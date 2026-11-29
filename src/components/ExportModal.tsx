"use client";

import { useEffect, useMemo, useState } from "react";
import type { DiaryItem } from "@/components/DiaryList";
import { getTodayLocalDate } from "@/components/DiaryEditor";
import {
  EXPORT_FORMATS,
  buildExportFilename,
  canShareFiles,
  filterAndSortDiaries,
  formatDiaries,
  isMobileDevice,
  shareOrDownloadFile,
  triggerFileDownload,
  type ExportFormat,
  type ExportOrder,
  type ExportScope,
} from "@/lib/exportDiaries";

type ExportModalProps = {
  diaries: DiaryItem[];
  selectedDate: string;
  onClose: () => void;
};

export default function ExportModal({
  diaries,
  selectedDate,
  onClose,
}: ExportModalProps) {
  const dateBounds = useMemo(() => {
    if (diaries.length === 0) {
      const today = getTodayLocalDate();
      return { min: today, max: today };
    }
    let min = diaries[0].date;
    let max = diaries[0].date;
    for (const item of diaries) {
      if (item.date < min) min = item.date;
      if (item.date > max) max = item.date;
    }
    return { min, max };
  }, [diaries]);

  const [scope, setScope] = useState<ExportScope>("all");
  const [format, setFormat] = useState<ExportFormat>("md");
  const [order, setOrder] = useState<ExportOrder>("asc");
  const [startDate, setStartDate] = useState<string>(dateBounds.min);
  const [endDate, setEndDate] = useState<string>(dateBounds.max);
  const [todayDate] = useState<string>(() => getTodayLocalDate());
  const [preferShareSheet] = useState<boolean>(
    () => isMobileDevice() && canShareFiles()
  );
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // ESCキーでモーダルを閉じる
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isExporting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isExporting, onClose]);

  const targetDiaries = useMemo(
    () =>
      filterAndSortDiaries(diaries, {
        scope,
        selectedDate,
        startDate,
        endDate,
        order,
      }),
    [diaries, scope, selectedDate, startDate, endDate, order]
  );

  const selectedFormatMeta =
    EXPORT_FORMATS.find((f) => f.id === format) ?? EXPORT_FORMATS[0];

  const previewFilename = useMemo(
    () =>
      buildExportFilename({
        scope,
        selectedDate,
        startDate,
        endDate,
        todayDate,
        extension: selectedFormatMeta.extension,
      }),
    [
      scope,
      selectedDate,
      startDate,
      endDate,
      todayDate,
      selectedFormatMeta.extension,
    ]
  );

  const isRangeInvalid =
    scope === "range" && Boolean(startDate && endDate && startDate > endDate);
  const isActionDisabled =
    isExporting || targetDiaries.length === 0 || isRangeInvalid;

  const handleExport = async (mode: "auto" | "download") => {
    if (isActionDisabled) return;

    setIsExporting(true);
    setFeedback(null);

    try {
      const { content, mimeType } = formatDiaries(targetDiaries, format);

      if (mode === "auto" && preferShareSheet) {
        const result = await shareOrDownloadFile(
          content,
          previewFilename,
          mimeType
        );
        if (result === "shared") {
          setFeedback({ type: "success", text: "共有シートから出力しました" });
        } else if (result === "downloaded") {
          setFeedback({ type: "success", text: "ダウンロードを開始しました" });
        }
      } else {
        triggerFileDownload(content, previewFilename, mimeType);
        setFeedback({ type: "success", text: "ダウンロードを開始しました" });
      }
    } catch (error) {
      console.error("Failed to export diaries:", error);
      setFeedback({
        type: "error",
        text: "エクスポートに失敗しました",
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => !isExporting && onClose()}
      />

      <div className="relative bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 md:p-6 flex flex-col gap-5">
        {/* ヘッダー */}
        <div className="flex items-center justify-between gap-2">
          <h3 id="export-modal-title" className="text-lg font-medium text-white">
            日記のエクスポート
          </h3>
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-md transition-colors cursor-pointer"
            title="閉じる"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* 1. エクスポート範囲 */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-zinc-400">
            エクスポート範囲
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "all", label: "すべて" },
                { id: "range", label: "期間指定" },
                { id: "current", label: "表示中の日" },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  setScope(option.id);
                  setFeedback(null);
                }}
                className={`px-2.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  scope === option.id
                    ? "bg-blue-600/25 ring-1 ring-blue-500 text-white"
                    : "bg-[#27272a] hover:bg-zinc-700 text-zinc-300"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {scope === "range" && (
            <div className="grid grid-cols-2 gap-2 mt-1">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-zinc-400">開始日</span>
                <input
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setFeedback(null);
                  }}
                  className="px-2.5 py-2 bg-[#27272a] rounded-md font-mono text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-600 [color-scheme:dark]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-zinc-400">終了日</span>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setFeedback(null);
                  }}
                  className="px-2.5 py-2 bg-[#27272a] rounded-md font-mono text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-600 [color-scheme:dark]"
                />
              </label>
            </div>
          )}

          {scope === "current" && (
            <p className="text-xs text-zinc-400 mt-0.5">
              対象日:{" "}
              <span className="font-mono text-zinc-200">
                {selectedDate || "未選択"}
              </span>
            </p>
          )}

          {isRangeInvalid && (
            <p className="text-xs text-red-400">
              開始日は終了日以前の日付を指定してください
            </p>
          )}
        </div>

        {/* 2. 保存形式 */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-zinc-400">保存形式</span>
          <div className="grid grid-cols-2 gap-2">
            {EXPORT_FORMATS.map((item) => {
              const isSelected = format === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFormat(item.id);
                    setFeedback(null);
                  }}
                  className={`p-2.5 rounded-md text-left transition-colors cursor-pointer flex flex-col gap-0.5 ${
                    isSelected
                      ? "bg-blue-600/25 ring-1 ring-blue-500 text-white"
                      : "bg-[#27272a] hover:bg-zinc-700 text-zinc-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm font-medium">{item.label}</span>
                    <span className="font-mono text-[11px] text-zinc-400">
                      .{item.extension}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400 leading-tight">
                    {item.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. 並び順（複数件対象時） */}
        {scope !== "current" && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">並び順</span>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "asc", label: "古い順" },
                  { id: "desc", label: "新しい順" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setOrder(option.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    order === option.id
                      ? "bg-blue-600/25 ring-1 ring-blue-500 text-white"
                      : "bg-[#27272a] hover:bg-zinc-700 text-zinc-300"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 対象件数と出力ファイル名 */}
        <div className="p-3 bg-[#1E1E1E] border border-white/10 rounded-md flex flex-col gap-1 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-zinc-400">対象件数</span>
            <span
              className={`font-semibold ${
                targetDiaries.length > 0 ? "text-white" : "text-zinc-500"
              }`}
            >
              {targetDiaries.length}件
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-zinc-400 shrink-0">ファイル名</span>
            <span className="font-mono text-zinc-300 truncate">
              {previewFilename}
            </span>
          </div>
        </div>

        {/* ステータスメッセージ */}
        {feedback && (
          <p
            className={`text-xs ${
              feedback.type === "success" ? "text-green-400" : "text-red-400"
            }`}
          >
            {feedback.text}
          </p>
        )}

        {/* アクションボタン */}
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={onClose}
              className="px-4 py-2 text-sm text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-md transition-colors cursor-pointer"
            >
              閉じる
            </button>

            <button
              type="button"
              disabled={isActionDisabled}
              onClick={() => handleExport("auto")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${
                isActionDisabled
                  ? "bg-[#27272a] text-zinc-600 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
              }`}
            >
              {preferShareSheet ? (
                <>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                    <polyline points="16 6 12 2 8 6" />
                    <line x1="12" x2="12" y1="2" y2="15" />
                  </svg>
                  <span>{isExporting ? "準備中..." : "保存 / 共有"}</span>
                </>
              ) : (
                <>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" x2="12" y1="15" y2="3" />
                  </svg>
                  <span>{isExporting ? "準備中..." : "ダウンロード"}</span>
                </>
              )}
            </button>
          </div>

          {preferShareSheet && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isActionDisabled}
                onClick={() => handleExport("download")}
                className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-2 disabled:opacity-40 cursor-pointer"
              >
                直接ダウンロードを試す
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
