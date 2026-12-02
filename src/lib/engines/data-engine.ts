import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { XMLBuilder, XMLParser } from "fast-xml-parser";
import yaml from "js-yaml";
import Papa from "papaparse";

export type StructuredFormat = "json" | "csv" | "yaml" | "xml" | "xlsx";

function normalizeRows(parsed: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(parsed)) {
    return parsed.map((item) =>
      typeof item === "object" && item !== null && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : { value: item }
    );
  }
  if (typeof parsed === "object" && parsed !== null) {
    const obj = parsed as Record<string, unknown>;
    const values = Object.values(obj);
    if (values.length === 1 && Array.isArray(values[0])) {
      return normalizeRows(values[0]);
    }
    return [obj];
  }
  return [{ value: parsed }];
}

function escapeXmlText(val: string): string {
  return val
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function columnIndexToLetters(index: number): string {
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function buildMinimalXlsx(rows: Array<Record<string, unknown>>): Uint8Array {
  const headers = Array.from(
    rows.reduce<Set<string>>((acc, row) => {
      for (const k of Object.keys(row)) acc.add(k);
      return acc;
    }, new Set<string>())
  );

  const matrix: string[][] = [
    headers,
    ...rows.map((row) =>
      headers.map((h) => {
        const val = row[h];
        if (val === null || val === undefined) return "";
        if (typeof val === "object") return JSON.stringify(val);
        return String(val);
      })
    ),
  ];

  const rowsXml = matrix
    .map((cells, rIdx) => {
      const cellXml = cells
        .map((cell, cIdx) => {
          const ref = `${columnIndexToLetters(cIdx)}${rIdx + 1}`;
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXmlText(cell)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rIdx + 1}">${cellXml}</row>`;
    })
    .join("");

  const sheetXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`;

  const relsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const wbRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `</Relationships>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `</Types>`;

  const entries: Zippable = {
    "[Content_Types].xml": [strToU8(contentTypesXml), { level: 6 }],
    "_rels/.rels": [strToU8(relsXml), { level: 6 }],
    "xl/workbook.xml": [strToU8(workbookXml), { level: 6 }],
    "xl/_rels/workbook.xml.rels": [strToU8(wbRelsXml), { level: 6 }],
    "xl/worksheets/sheet1.xml": [strToU8(sheetXml), { level: 6 }],
  };

  return zipSync(entries, { level: 6 });
}

function parseMinimalXlsx(bytes: Uint8Array): Array<Record<string, unknown>> {
  const files = unzipSync(bytes);
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });

  const sharedStringsRaw = files["xl/sharedStrings.xml"];
  const sharedStrings: string[] = [];
  if (sharedStringsRaw) {
    const parsedShared = parser.parse(strFromU8(sharedStringsRaw)) as {
      sst?: { si?: unknown };
    };
    const siList = Array.isArray(parsedShared.sst?.si)
      ? parsedShared.sst.si
      : parsedShared.sst?.si
        ? [parsedShared.sst.si]
        : [];
    for (const item of siList) {
      if (typeof item === "string") {
        sharedStrings.push(item);
      } else if (typeof item === "object" && item !== null) {
        const rec = item as { t?: unknown; r?: Array<{ t?: unknown }> };
        if (typeof rec.t === "string" || typeof rec.t === "number") {
          sharedStrings.push(String(rec.t));
        } else if (Array.isArray(rec.r)) {
          sharedStrings.push(
            rec.r.map((run) => (run.t !== undefined ? String(run.t) : "")).join("")
          );
        } else {
          sharedStrings.push("");
        }
      }
    }
  }

  const sheetEntryKey = Object.keys(files).find((k) =>
    /^xl\/worksheets\/sheet\d+\.xml$/i.test(k)
  );
  if (!sheetEntryKey || !files[sheetEntryKey]) {
    throw new Error("Worksheet tidak ditemukan di dalam file XLSX");
  }

  const sheetParsed = parser.parse(strFromU8(files[sheetEntryKey])) as {
    worksheet?: { sheetData?: { row?: unknown } };
  };
  const rawRows = sheetParsed.worksheet?.sheetData?.row;
  const rowList = Array.isArray(rawRows) ? rawRows : rawRows ? [rawRows] : [];

  const matrix: string[][] = [];
  for (const r of rowList) {
    if (typeof r !== "object" || r === null) continue;
    const rawCells = (r as { c?: unknown }).c;
    const cellList = Array.isArray(rawCells) ? rawCells : rawCells ? [rawCells] : [];
    const rowValues: string[] = [];

    for (const c of cellList) {
      if (typeof c !== "object" || c === null) continue;
      const cell = c as {
        "@_t"?: string;
        v?: unknown;
        is?: { t?: unknown };
      };
      const t = cell["@_t"];
      if (t === "s" && cell.v !== undefined) {
        const idx = Number(cell.v);
        rowValues.push(sharedStrings[idx] ?? "");
      } else if (t === "inlineStr" && cell.is?.t !== undefined) {
        rowValues.push(String(cell.is.t));
      } else if (cell.v !== undefined) {
        rowValues.push(String(cell.v));
      } else {
        rowValues.push("");
      }
    }
    matrix.push(rowValues);
  }

  if (matrix.length === 0) return [];
  const headers = (matrix[0] ?? []).map((h, i) => h.trim() || `col_${i + 1}`);
  return matrix.slice(1).map((row) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      obj[h] = row[i] ?? "";
    });
    return obj;
  });
}

export function parseStructuredInput(
  input: string | Uint8Array,
  format: StructuredFormat
): unknown {
  if (format === "xlsx") {
    if (!(input instanceof Uint8Array)) {
      throw new Error("Input XLSX harus berupa binary file");
    }
    return parseMinimalXlsx(input);
  }

  const text = typeof input === "string" ? input : strFromU8(input);
  if (!text.trim()) return [];

  if (format === "json") {
    return JSON.parse(text) as unknown;
  }

  if (format === "csv") {
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
    });
    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      throw new Error(parsed.errors[0]?.message ?? "CSV tidak valid");
    }
    return parsed.data;
  }

  if (format === "yaml") {
    return yaml.load(text);
  }

  if (format === "xml") {
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
    });
    const parsed = parser.parse(text) as Record<string, unknown>;
    const rootKeys = Object.keys(parsed).filter((k) => !k.startsWith("?"));
    const firstKey = rootKeys[0];
    if (firstKey && typeof parsed[firstKey] === "object" && parsed[firstKey] !== null) {
      return parsed[firstKey];
    }
    return parsed;
  }

  throw new Error(`Format sumber "${format}" tidak dikenal`);
}

export function serializeStructuredOutput(
  data: unknown,
  targetFormat: StructuredFormat
): {
  textPreview: string;
  blob: Blob;
  rows: Array<Record<string, unknown>>;
} {
  const rows = normalizeRows(data);

  if (targetFormat === "json") {
    const text = JSON.stringify(data, null, 2);
    return {
      textPreview: text,
      blob: new Blob([text], { type: "application/json;charset=utf-8" }),
      rows,
    };
  }

  if (targetFormat === "csv") {
    const text = Papa.unparse(rows);
    return {
      textPreview: text,
      blob: new Blob([text], { type: "text/csv;charset=utf-8" }),
      rows,
    };
  }

  if (targetFormat === "yaml") {
    const text = yaml.dump(data, { indent: 2, lineWidth: 100 });
    return {
      textPreview: text,
      blob: new Blob([text], { type: "application/yaml;charset=utf-8" }),
      rows,
    };
  }

  if (targetFormat === "xml") {
    const builder = new XMLBuilder({
      format: true,
      indentBy: "  ",
      ignoreAttributes: false,
    });
    const payload = Array.isArray(data) ? { root: { item: data } } : { root: data };
    const text = `<?xml version="1.0" encoding="UTF-8"?>\n${builder.build(payload)}`;
    return {
      textPreview: text,
      blob: new Blob([text], { type: "application/xml;charset=utf-8" }),
      rows,
    };
  }

  if (targetFormat === "xlsx") {
    const xlsxBytes = buildMinimalXlsx(rows);
    const copy = new Uint8Array(xlsxBytes.byteLength);
    copy.set(xlsxBytes);
    return {
      textPreview: JSON.stringify(rows.slice(0, 20), null, 2),
      blob: new Blob([copy], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      rows,
    };
  }

  throw new Error(`Format target "${targetFormat}" tidak didukung`);
}

export function markdownToHtmlLocal(markdown: string, title = "EniFiles Export"): string {
  const escaped = markdown
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

  const htmlBody = escaped
    .replace(/^### (.*$)/gim, "<h3>$1</h3>")
    .replace(/^## (.*$)/gim, "<h2>$1</h2>")
    .replace(/^# (.*$)/gim, "<h1>$1</h1>")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\n\n+/g, "</p><p>")
    .replace(/\n/g, "<br/>");

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeXmlText(title)}</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; max-width: 720px; margin: 48px auto; padding: 0 20px; line-height: 1.6; color: #0f172a; }
    code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; }
  </style>
</head>
<body><p>${htmlBody}</p></body>
</html>`;
}
