const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const PDFDocument = require('pdfkit');
const { Document, HeadingLevel, Packer, Paragraph, TextRun } = require('docx');
const pptxgen = require('pptxgenjs');
const XLSX = require('xlsx');
const bidiFactory = require('bidi-js');
const { ArabicShaper } = require('arabic-persian-reshaper');

const bidi = bidiFactory();
const MIME = {
  pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  csv: 'text/csv; charset=utf-8', txt: 'text/plain; charset=utf-8', md: 'text/markdown; charset=utf-8',
  html: 'text/html; charset=utf-8', json: 'application/json; charset=utf-8',
};

function hasArabic(text) { return /[\u0600-\u06ff]/.test(text); }
function visualRtl(text) {
  if (!hasArabic(text)) return text;
  const shaped = ArabicShaper.convertArabic(text);
  const levels = bidi.getEmbeddingLevels(shaped, 'rtl');
  const chars = shaped.split('');
  for (const [index, replacement] of bidi.getMirroredCharactersMap(shaped, levels)) chars[index] = replacement;
  for (const [start, end] of bidi.getReorderSegments(shaped, levels)) {
    for (let left = start, right = end; left < right; left++, right--) [chars[left], chars[right]] = [chars[right], chars[left]];
  }
  return chars.join('');
}
function plain(line) { return line.replace(/^#{1,6}\s+/, '').replace(/^[-*]\s+/, '').replace(/\*\*/g, '').trim(); }
function lines(content) { return content.split('\n').map((line) => line.trim()).filter(Boolean); }
function escapeHtml(value) { return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

async function pdf(content, target, font) {
  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', font, margins: { top: 52, bottom: 52, left: 52, right: 52 } });
    const stream = fs.createWriteStream(target); doc.pipe(stream); stream.on('finish', resolve); stream.on('error', reject); doc.on('error', reject);
    for (const raw of content.split('\n')) {
      if (!raw.trim()) { doc.moveDown(0.45); continue; }
      const heading = raw.match(/^(#{1,3})\s+(.+)$/); const text = plain(raw); const rtl = hasArabic(text);
      doc.fontSize(heading ? (heading[1].length === 1 ? 20 : 15) : 11).text(rtl ? visualRtl(text) : text, { align: rtl ? 'right' : 'left', lineGap: 4 });
      doc.moveDown(heading ? 0.5 : 0.2);
    }
    doc.end();
  });
}
async function docx(content, target) {
  const children = lines(content).map((raw) => {
    const heading = raw.match(/^(#{1,3})\s+(.+)$/); const text = plain(raw); const rtl = hasArabic(text);
    if (heading) return new Paragraph({ text, bidirectional: rtl, heading: heading[1].length === 1 ? HeadingLevel.TITLE : heading[1].length === 2 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2 });
    return new Paragraph({ children: [new TextRun({ text, size: 24 })], bidirectional: rtl, bullet: /^[-*]\s+/.test(raw) ? { level: 0 } : undefined, spacing: { after: 140 } });
  });
  fs.writeFileSync(target, Buffer.from(await Packer.toBuffer(new Document({ sections: [{ children }] }))));
}
function tableRows(content) {
  const candidates = content.split('\n').filter((line) => line.includes('|') && !/^\s*\|?[\s:|-]+\|?\s*$/.test(line));
  if (candidates.length >= 2) return candidates.map((line) => line.split('|').map((cell) => cell.trim()).filter(Boolean));
  return [['Content'], ...lines(content).map((line) => [plain(line)])];
}
function xlsx(content, target) { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(tableRows(content)), 'Reeka Document'); XLSX.writeFile(wb, target); }
async function pptx(content, target) {
  const deck = new pptxgen(); deck.layout = 'LAYOUT_WIDE'; deck.author = 'Reeka AI'; deck.subject = 'Generated document';
  const sections = content.split(/\n(?=#{1,2}\s)/).filter(Boolean).slice(0, 20);
  for (const section of sections.length ? sections : [content]) {
    const sectionLines = lines(section); const title = plain(sectionLines.shift() || 'Reeka AI'); const body = sectionLines.map(plain).join('\n'); const rtl = hasArabic(title + body);
    const slide = deck.addSlide(); slide.background = { color: 'F7F8FA' };
    slide.addText(title, { x: 0.65, y: 0.5, w: 12, h: 0.7, fontFace: 'Arial', fontSize: 24, bold: true, color: '151823', align: rtl ? 'right' : 'left', rtlMode: rtl, margin: 0 });
    slide.addText(body, { x: 0.7, y: 1.45, w: 11.9, h: 5.2, fontFace: 'Arial', fontSize: 16, color: '303442', breakLine: false, valign: 'top', align: rtl ? 'right' : 'left', rtlMode: rtl, margin: 0.08 });
  }
  await deck.writeFile({ fileName: target });
}

async function main(payload) {
  const { id, format, content, filename, fontPath } = payload;
  if (!MIME[format] || !/^[a-f0-9-]{36}$/.test(id)) throw new Error('Invalid worker request');
  const dir = path.join(os.tmpdir(), 'reeka-generated-files'); fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, `${id}.${format}`);
  if (format === 'pdf') await pdf(content, target, fontPath);
  else if (format === 'docx') await docx(content, target);
  else if (format === 'xlsx') xlsx(content, target);
  else if (format === 'pptx') await pptx(content, target);
  else if (format === 'csv') fs.writeFileSync(target, '\uFEFF' + XLSX.utils.sheet_to_csv(XLSX.utils.aoa_to_sheet(tableRows(content))), 'utf8');
  else if (format === 'html') fs.writeFileSync(target, `<!doctype html><html dir="${hasArabic(content) ? 'rtl' : 'ltr'}"><meta charset="utf-8"><title>Reeka Document</title><style>body{max-width:850px;margin:40px auto;font:16px/1.7 Arial;padding:0 24px;white-space:pre-wrap}</style><body>${escapeHtml(content)}</body></html>`, 'utf8');
  else if (format === 'json') fs.writeFileSync(target, JSON.stringify({ title: filename.replace(/\.[^.]+$/, ''), content, generatedAt: new Date().toISOString() }, null, 2), 'utf8');
  else fs.writeFileSync(target, content, 'utf8');
  const stat = fs.statSync(target); const metadata = { id, filename, format, mimeType: MIME[format], size: stat.size, path: target, createdAt: Date.now() };
  fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify(metadata)); return metadata;
}

let input = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', (chunk) => { input += chunk; });
process.stdin.on('end', () => main(JSON.parse(input)).then((result) => process.stdout.write(JSON.stringify(result))).catch((error) => { process.stderr.write(error.stack || error.message); process.exitCode = 1; }));
