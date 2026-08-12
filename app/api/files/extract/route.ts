import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { extractText, getDocumentProxy } from 'unpdf';
import { authorize } from '@/lib/auth/authorize';

export const runtime = 'nodejs';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_EXTRACTED_CHARACTERS = 500_000;

function extensionOf(name: string) {
  return name.split('.').pop()?.toLowerCase() ?? '';
}

function cleanExtractedText(text: string) {
  return text.replace(/\0/g, '').replace(/\r\n?/g, '\n').trim().slice(0, MAX_EXTRACTED_CHARACTERS);
}

async function extractPdf(buffer: Buffer) {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const result = await extractText(pdf, { mergePages: false });
  const pages = Array.isArray(result.text) ? result.text : [result.text];
  const text = pages.map((page, index) => `--- Page ${index + 1} ---\n${page}`).join('\n\n');
  if (!text.replace(/--- Page \d+ ---/g, '').trim()) {
    throw new Error('This PDF contains scanned images and no readable text. OCR support is required for this file.');
  }
  return text;
}

async function extractWord(buffer: Buffer) {
  const result = await mammoth.extractRawText({ buffer });
  if (!result.value.trim()) throw new Error('The Word document does not contain readable text.');
  return result.value;
}

function extractWorkbook(buffer: Buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer', sheetRows: 5_000 });
  const sheets = workbook.SheetNames.map((name) => {
    const csv = XLSX.utils.sheet_to_csv(workbook.Sheets[name], { blankrows: false });
    return `--- Sheet: ${name} ---\n${csv}`;
  }).filter((sheet) => sheet.split('\n').slice(1).join('\n').trim());
  if (!sheets.length) throw new Error('The workbook does not contain readable cells.');
  return sheets.join('\n\n');
}

export async function POST(request: Request) {
  const authorization = await authorize('files.upload');
  if (authorization.response) return authorization.response;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) return Response.json({ error: 'No document was provided.' }, { status: 400 });
    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      return Response.json({ error: 'Documents must be between 1 byte and 10 MB.' }, { status: 400 });
    }

    const extension = extensionOf(file.name);
    if (!['pdf', 'docx', 'xlsx', 'xls'].includes(extension)) {
      return Response.json({ error: 'Supported documents: PDF, DOCX, XLSX, and XLS.' }, { status: 415 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const extracted = extension === 'pdf'
      ? await extractPdf(buffer)
      : extension === 'docx'
        ? await extractWord(buffer)
        : extractWorkbook(buffer);
    const text = cleanExtractedText(extracted);
    if (!text) return Response.json({ error: 'No readable text was found in this document.' }, { status: 422 });
    return Response.json({ text, truncated: extracted.length > MAX_EXTRACTED_CHARACTERS });
  } catch (error) {
    console.error('Document extraction failed', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Could not extract this document.' },
      { status: 422 }
    );
  }
}
