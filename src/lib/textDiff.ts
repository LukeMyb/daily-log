export type DiffSegment = {
  text: string;
  added: boolean;
};

export type DiffLine =
  | {
      type: "unchanged";
      text: string;
    }
  | {
      type: "added";
      text: string;
    }
  | {
      type: "modified";
      text: string;
      segments: DiffSegment[];
    };

type LineOp =
  | { kind: "equal"; oldLine: string; newLine: string }
  | { kind: "delete"; oldLine: string }
  | { kind: "insert"; newLine: string };

const MAX_LCS_CELLS = 250_000;

/**
 * 2つの配列の共通先頭・末尾要素をトリミングして差分対象範囲を返す
 */
function trimCommonBounds<T>(
  oldArr: T[],
  newArr: T[]
): { prefix: number; suffix: number } {
  let prefix = 0;
  const minLen = Math.min(oldArr.length, newArr.length);
  while (prefix < minLen && oldArr[prefix] === newArr[prefix]) {
    prefix++;
  }

  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    oldArr[oldArr.length - 1 - suffix] === newArr[newArr.length - 1 - suffix]
  ) {
    suffix++;
  }

  return { prefix, suffix };
}

/**
 * 行内の文字単位差分を計算し、newLine 側の各部分が追加されたかどうかを返す
 */
function computeInlineSegments(
  oldLine: string,
  newLine: string
): { segments: DiffSegment[]; hasCommon: boolean; hasAdded: boolean } {
  const oldChars = Array.from(oldLine);
  const newChars = Array.from(newLine);

  const { prefix, suffix } = trimCommonBounds(oldChars, newChars);

  const oldMid = oldChars.slice(prefix, oldChars.length - suffix);
  const newMid = newChars.slice(prefix, newChars.length - suffix);

  const isAdded = new Array<boolean>(newChars.length).fill(false);

  if (oldMid.length === 0) {
    for (let i = prefix; i < newChars.length - suffix; i++) {
      isAdded[i] = true;
    }
  } else if (newMid.length === 0) {
    // 削除のみ：追加文字なし
  } else if (oldMid.length * newMid.length > MAX_LCS_CELLS) {
    // 非常に長い行では中央の変更区間全体をハイライトにフォールバック
    for (let i = prefix; i < newChars.length - suffix; i++) {
      isAdded[i] = true;
    }
  } else {
    const m = oldMid.length;
    const n = newMid.length;
    const dp = new Uint32Array((m + 1) * (n + 1));
    const stride = n + 1;

    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (oldMid[i] === newMid[j]) {
          dp[i * stride + j] = dp[(i + 1) * stride + (j + 1)] + 1;
        } else {
          const down = dp[(i + 1) * stride + j];
          const right = dp[i * stride + (j + 1)];
          dp[i * stride + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (oldMid[i] === newMid[j]) {
        i++;
        j++;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)]) {
        i++;
      } else {
        isAdded[prefix + j] = true;
        j++;
      }
    }
    while (j < n) {
      isAdded[prefix + j] = true;
      j++;
    }
  }

  const segments: DiffSegment[] = [];
  let hasCommon = false;
  let hasAdded = false;

  for (let idx = 0; idx < newChars.length; idx++) {
    const added = isAdded[idx];
    if (added) {
      hasAdded = true;
    } else {
      hasCommon = true;
    }

    const last = segments[segments.length - 1];
    if (last && last.added === added) {
      last.text += newChars[idx];
    } else {
      segments.push({ text: newChars[idx], added });
    }
  }

  return { segments, hasCommon, hasAdded };
}

/**
 * 行単位の差分操作列を計算する
 */
function computeLineOps(oldLines: string[], newLines: string[]): LineOp[] {
  const { prefix, suffix } = trimCommonBounds(oldLines, newLines);
  const ops: LineOp[] = [];

  for (let i = 0; i < prefix; i++) {
    ops.push({ kind: "equal", oldLine: oldLines[i], newLine: newLines[i] });
  }

  const oldMid = oldLines.slice(prefix, oldLines.length - suffix);
  const newMid = newLines.slice(prefix, newLines.length - suffix);

  if (oldMid.length === 0) {
    for (const line of newMid) {
      ops.push({ kind: "insert", newLine: line });
    }
  } else if (newMid.length === 0) {
    for (const line of oldMid) {
      ops.push({ kind: "delete", oldLine: line });
    }
  } else if (oldMid.length * newMid.length > MAX_LCS_CELLS) {
    for (const line of oldMid) {
      ops.push({ kind: "delete", oldLine: line });
    }
    for (const line of newMid) {
      ops.push({ kind: "insert", newLine: line });
    }
  } else {
    const m = oldMid.length;
    const n = newMid.length;
    const dp = new Uint32Array((m + 1) * (n + 1));
    const stride = n + 1;

    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (oldMid[i] === newMid[j]) {
          dp[i * stride + j] = dp[(i + 1) * stride + (j + 1)] + 1;
        } else {
          const down = dp[(i + 1) * stride + j];
          const right = dp[i * stride + (j + 1)];
          dp[i * stride + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (oldMid[i] === newMid[j]) {
        ops.push({ kind: "equal", oldLine: oldMid[i], newLine: newMid[j] });
        i++;
        j++;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)]) {
        ops.push({ kind: "delete", oldLine: oldMid[i] });
        i++;
      } else {
        ops.push({ kind: "insert", newLine: newMid[j] });
        j++;
      }
    }
    while (i < m) {
      ops.push({ kind: "delete", oldLine: oldMid[i] });
      i++;
    }
    while (j < n) {
      ops.push({ kind: "insert", newLine: newMid[j] });
      j++;
    }
  }

  for (let i = 0; i < suffix; i++) {
    const oldIdx = oldLines.length - suffix + i;
    const newIdx = newLines.length - suffix + i;
    ops.push({
      kind: "equal",
      oldLine: oldLines[oldIdx],
      newLine: newLines[newIdx],
    });
  }

  return ops;
}

/**
 * 保存済みテキストと現在のテキストの差分を行ごとに計算する。
 * - 純粋な追加行: type = "added"（行全体を緑背景）
 * - 既存行への追記・編集: type = "modified"（行全体を薄い緑背景＋追加文字を濃い緑背景）
 * - 変更なし（または削除のみ）: type = "unchanged"
 */
export function computeDiffLines(
  savedText: string,
  currentText: string
): DiffLine[] {
  const newLines = currentText.split("\n");

  if (savedText === currentText) {
    return newLines.map((text) => ({ type: "unchanged", text }));
  }

  // 保存済みテキストが空の場合は全行が新規追加
  if (savedText.length === 0) {
    return newLines.map((text) => ({ type: "added", text }));
  }

  const normalizedSaved = savedText.replace(/\r\n/g, "\n");
  const normalizedCurrent = currentText.replace(/\r\n/g, "\n");
  const oldLines = normalizedSaved.split("\n");
  const compareNewLines = normalizedCurrent.split("\n");

  const ops = computeLineOps(oldLines, compareNewLines);
  const result: DiffLine[] = [];

  let newLineCursor = 0;
  let opIdx = 0;

  while (opIdx < ops.length) {
    const op = ops[opIdx];
    if (op.kind === "equal") {
      result.push({ type: "unchanged", text: newLines[newLineCursor] ?? op.newLine });
      newLineCursor++;
      opIdx++;
      continue;
    }

    // 連続する delete / insert を1つのハンクとしてまとめる
    const deletedLines: string[] = [];
    const insertedIndices: number[] = [];

    while (opIdx < ops.length && ops[opIdx].kind !== "equal") {
      const currentOp = ops[opIdx];
      if (currentOp.kind === "delete") {
        deletedLines.push(currentOp.oldLine);
      } else if (currentOp.kind === "insert") {
        insertedIndices.push(newLineCursor);
        newLineCursor++;
      }
      opIdx++;
    }

    const pairCount = Math.min(deletedLines.length, insertedIndices.length);

    for (let k = 0; k < insertedIndices.length; k++) {
      const rawLine = newLines[insertedIndices[k]] ?? "";

      if (k < pairCount) {
        const oldLine = deletedLines[k];
        if (rawLine.length === 0) {
          // 空行になった場合は追加文字がないためハイライトなし
          result.push({ type: "unchanged", text: rawLine });
          continue;
        }

        const { segments, hasCommon, hasAdded } = computeInlineSegments(
          oldLine,
          rawLine
        );

        if (!hasAdded) {
          // 既存行から文字を削除しただけの場合
          result.push({ type: "unchanged", text: rawLine });
        } else if (!hasCommon) {
          // 行全体が別内容に置き換わった場合は行全体を均一な緑背景にする
          result.push({ type: "added", text: rawLine });
        } else {
          result.push({ type: "modified", text: rawLine, segments });
        }
      } else {
        // 純粋な新規追加行
        result.push({ type: "added", text: rawLine });
      }
    }
  }

  return result;
}
