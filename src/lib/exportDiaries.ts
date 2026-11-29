import type { DiaryItem } from "@/components/DiaryList";

export type ExportFormat = "md" | "txt" | "json" | "csv";
export type ExportScope = "all" | "range" | "current";
export type ExportOrder = "asc" | "desc";

export type ExportFormatMeta = {
  id: ExportFormat;
  label: string;
  extension: string;
  mimeType: string;
  description: string;
};

export const EXPORT_FORMATS: ExportFormatMeta[] = [
  {
    id: "md",
    label: "Markdown",
    extension: "md",
    mimeType: "text/markdown;charset=utf-8",
    description: "見出し付き・ノートアプリ向け",
  },
  {
    id: "txt",
    label: "テキスト",
    extension: "txt",
    mimeType: "text/plain;charset=utf-8",
    description: "汎用プレーンテキスト",
  },
  {
    id: "json",
    label: "JSON",
    extension: "json",
    mimeType: "application/json;charset=utf-8",
    description: "構造化データ・バックアップ向け",
  },
  {
    id: "csv",
    label: "CSV",
    extension: "csv",
    mimeType: "text/csv;charset=utf-8",
    description: "Excel・スプレッドシート向け",
  },
];

function escapeCsvField(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * 範囲・並び順に応じてエクスポート対象の日記配列を絞り込む
 */
export function filterAndSortDiaries(
  diaries: DiaryItem[],
  options: {
    scope: ExportScope;
    selectedDate: string;
    startDate: string;
    endDate: string;
    order: ExportOrder;
  }
): DiaryItem[] {
  const { scope, selectedDate, startDate, endDate, order } = options;

  let filtered: DiaryItem[];
  if (scope === "current") {
    filtered = selectedDate
      ? diaries.filter((item) => item.date === selectedDate)
      : [];
  } else if (scope === "range") {
    filtered = diaries.filter((item) => {
      if (startDate && item.date < startDate) return false;
      if (endDate && item.date > endDate) return false;
      return true;
    });
  } else {
    filtered = [...diaries];
  }

  return filtered.sort((a, b) =>
    order === "asc"
      ? a.date.localeCompare(b.date)
      : b.date.localeCompare(a.date)
  );
}

/**
 * 指定された保存形式の文字列データを生成する
 */
export function formatDiaries(
  items: DiaryItem[],
  format: ExportFormat
): { content: string; mimeType: string; extension: string } {
  const meta =
    EXPORT_FORMATS.find((f) => f.id === format) ?? EXPORT_FORMATS[0];

  if (format === "md") {
    const body = items
      .map((item) => `## ${item.date}\n\n${item.content.trimEnd()}`)
      .join("\n\n---\n\n");
    return {
      content: body ? `${body}\n` : "",
      mimeType: meta.mimeType,
      extension: meta.extension,
    };
  }

  if (format === "txt") {
    const body = items
      .map((item) => `=== ${item.date} ===\n\n${item.content.trimEnd()}`)
      .join("\n\n");
    return {
      content: body ? `${body}\n` : "",
      mimeType: meta.mimeType,
      extension: meta.extension,
    };
  }

  if (format === "json") {
    const payload = items.map((item) => ({
      date: item.date,
      content: item.content,
      ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}),
    }));
    return {
      content: `${JSON.stringify(payload, null, 2)}\n`,
      mimeType: meta.mimeType,
      extension: meta.extension,
    };
  }

  // CSV（Excelでの文字化け防止のため UTF-8 BOM 付き・CRLF）
  const header = "date,content,updatedAt";
  const rows = items.map((item) =>
    [
      escapeCsvField(item.date),
      escapeCsvField(item.content),
      escapeCsvField(item.updatedAt ?? ""),
    ].join(",")
  );
  return {
    content: `\uFEFF${[header, ...rows].join("\r\n")}\r\n`,
    mimeType: meta.mimeType,
    extension: meta.extension,
  };
}

/**
 * エクスポート時のファイル名を生成する
 */
export function buildExportFilename(options: {
  scope: ExportScope;
  selectedDate: string;
  startDate: string;
  endDate: string;
  todayDate: string;
  extension: string;
}): string {
  const { scope, selectedDate, startDate, endDate, todayDate, extension } =
    options;

  if (scope === "current" && selectedDate) {
    return `daily-log-${selectedDate}.${extension}`;
  }
  if (scope === "range") {
    const from = startDate || "start";
    const to = endDate || "end";
    return `daily-log-${from}_${to}.${extension}`;
  }
  return `daily-log-${todayDate || "export"}.${extension}`;
}

/**
 * iPhone / iPad / Android などのモバイル端末かどうかを判定する
 */
export function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;
  // iPadOS デスクトップモード判定
  if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) {
    return true;
  }
  return false;
}

/**
 * Web Share API でファイル共有が可能か判定する
 */
export function canShareFiles(): boolean {
  if (
    typeof navigator === "undefined" ||
    typeof File === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function"
  ) {
    return false;
  }
  try {
    const testFile = new File(["test"], "test.txt", { type: "text/plain" });
    return navigator.canShare({ files: [testFile] });
  } catch {
    return false;
  }
}

/**
 * 通常のブラウザダウンロードを実行する
 * （iOS Safari での失敗を避けるため ObjectURL の解放を十分に遅延させる）
 */
export function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

export type ShareExportResult = "shared" | "cancelled" | "downloaded";

/**
 * iPhone/iPad等の共有シート（Web Share API）でファイルを保存・共有する。
 * 非対応や制限で共有できない場合は通常ダウンロードにフォールバックする。
 */
export async function shareOrDownloadFile(
  content: string,
  filename: string,
  mimeType: string
): Promise<ShareExportResult> {
  const baseMimeType = mimeType.split(";")[0].trim();

  if (
    typeof navigator !== "undefined" &&
    typeof File !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function"
  ) {
    let file = new File([content], filename, { type: baseMimeType });

    // iOS等で text/markdown が共有非対応と判定された場合は text/plain で再試行
    if (!navigator.canShare({ files: [file] }) && baseMimeType !== "text/plain") {
      file = new File([content], filename, { type: "text/plain" });
    }

    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: filename,
        });
        return "shared";
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return "cancelled";
        }
        // 共有が拒否・失敗した場合はダウンロードへフォールバック
      }
    }
  }

  triggerFileDownload(content, filename, mimeType);
  return "downloaded";
}
