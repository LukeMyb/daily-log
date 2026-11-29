"use client";

export type DiaryItem = {
  date: string;
  content: string;
  updatedAt?: string;
};

type DiaryListProps = {
  diaries: DiaryItem[];
  isLoading?: boolean;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onSearchSubmit?: (e: React.FormEvent) => void;
  onCloseMobileList?: () => void;
  onOpenExport?: () => void;
};

function formatPreview(content: string): string {
  const singleLine = content.replace(/\r?\n/g, " ").trim();
  if (singleLine.length > 30) {
    return `${singleLine.slice(0, 30)}...`;
  }
  return singleLine;
}

export default function DiaryList({
  diaries,
  isLoading = false,
  selectedDate,
  onSelectDate,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  onCloseMobileList,
  onOpenExport,
}: DiaryListProps) {
  return (
    <aside className="w-full md:w-[340px] shrink-0 md:border-r border-zinc-800 bg-[#1E1E1E] flex flex-col h-full select-none">
      {/* 上部：キーワード検索フォーム（スマホ時はエディタ画面へ戻るボタンも表示） */}
      <div className="p-3 border-b border-zinc-800 bg-zinc-900">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit?.(e);
          }}
          className="flex flex-row gap-2 w-full"
        >
          <div className="relative grow flex items-center">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="キーワードを入力..."
              className="p-2.5 pr-9 bg-[#27272a] rounded-md text-sm text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600 w-full min-w-0"
            />

            {/* 文字が入力されている時だけ表示されるクリアボタン */}
            {searchQuery && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onSearchQueryChange("")}
                className="absolute right-1.5 p-1.5 text-zinc-400 hover:text-white rounded-full transition-colors flex items-center justify-center cursor-pointer"
                title="クリア"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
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
            )}
          </div>

          <button
            type="submit"
            className="p-2.5 bg-[#27272a] hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-md transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            title="検索"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </button>

          {onOpenExport && (
            <button
              type="button"
              onClick={onOpenExport}
              className="p-2.5 bg-[#27272a] hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-md transition-colors flex items-center justify-center shrink-0 cursor-pointer"
              title="日記をエクスポート"
              aria-label="日記をエクスポート"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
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
            </button>
          )}

          {/* スマホ表示時のみ：編集画面へ切り替えるボタン */}
          {onCloseMobileList && (
            <button
              type="button"
              onClick={onCloseMobileList}
              className="md:hidden px-3 py-2.5 bg-[#27272a] hover:bg-zinc-700 text-zinc-200 hover:text-white rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              title="編集画面へ"
            >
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
                <path d="M12 20h9" />
                <path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" />
              </svg>
              <span>編集</span>
            </button>
          )}
        </form>
      </div>

      {/* エクスプローラー詳細表示風の列ヘッダー */}
      <div className="grid grid-cols-[105px_1fr] gap-2 px-3 py-2 border-b border-white/10 bg-zinc-900/60 text-xs font-medium text-zinc-400">
        <span>日付</span>
        <span>本文プレビュー</span>
      </div>

      {/* 一覧リスト */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="p-4 text-sm text-zinc-500">読み込み中...</div>
        ) : diaries.length === 0 ? (
          <div className="p-4 text-sm text-zinc-500">
            {searchQuery.trim()
              ? "一致する日記が見つかりません"
              : "日記はまだありません"}
          </div>
        ) : (
          diaries.map((diary) => {
            const isSelected = diary.date === selectedDate;
            return (
              <div
                key={diary.date}
                onClick={() => onSelectDate(diary.date)}
                className={`grid grid-cols-[105px_1fr] gap-2 items-center px-3 py-3 border-b border-white/5 last:border-0 cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-zinc-800 border-l-2 border-l-blue-600 pl-2.5"
                    : "hover:bg-zinc-800/70"
                }`}
              >
                <span
                  className={`font-mono text-xs shrink-0 ${
                    isSelected ? "text-white font-semibold" : "text-zinc-400"
                  }`}
                >
                  {diary.date}
                </span>
                <span
                  className={`truncate text-sm ${
                    isSelected ? "text-white" : "text-zinc-200"
                  }`}
                >
                  {formatPreview(diary.content)}
                </span>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
