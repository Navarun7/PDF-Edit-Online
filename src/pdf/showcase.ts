import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { CommentAnnotation } from '../types/pdf';

export async function buildShowcasePdf(): Promise<{
  bytes: Uint8Array;
  annotations: CommentAnnotation[];
}> {
  const doc = await PDFDocument.create();
  doc.setTitle('PdfCraft Showcase');
  doc.setAuthor('ArtCraft Team');
  doc.setSubject('PDF Reader, Organizer, Annotations & Interactive Forms Specimen');
  doc.setKeywords(['PdfCraft', 'Specimen', 'Forms', 'Annotations', 'Typography']);
  doc.setCreator('PdfCraft');
  doc.setProducer('PdfCraft Web Workbench');

  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  const ink = rgb(0.086, 0.129, 0.231);
  const muted = rgb(0.32, 0.35, 0.42);
  const paper = rgb(0.984, 0.973, 0.949);
  const crimson = rgb(0.718, 0.008, 0.157);
  const teal = rgb(0.102, 0.62, 0.561);
  const rule = rgb(0.88, 0.85, 0.79);

  // Page 1: Cover
  const p1 = doc.addPage([612, 792]);
  p1.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: paper });
  p1.drawRectangle({ x: 54, y: 716, width: 504, height: 3, color: crimson });

  p1.drawText('PDFCRAFT WORKBENCH SPECIMEN', {
    x: 54,
    y: 690,
    size: 9,
    font: sansBold,
    color: crimson,
  });

  p1.drawText('PdfCraft Showcase', {
    x: 54,
    y: 615,
    size: 38,
    font: serifBold,
    color: ink,
  });
  p1.drawText('Read, organize, annotate, fill forms & protect PDFs locally.', {
    x: 54,
    y: 582,
    size: 14,
    font: serifItalic,
    color: muted,
  });

  p1.drawLine({ start: { x: 54, y: 556 }, end: { x: 558, y: 556 }, thickness: 0.75, color: rule });

  const highlights = [
    ['1. Faithful Reading', 'Continuous, single-page, and two-up layouts with deep zoom and reading-order search.'],
    ['2. Page Organization', 'Rotate, reorder, insert blank pages, extract selections, combine files, and split by interval.'],
    ['3. Review & Markup', 'Highlight passages, attach threaded comments, draw shapes, and inspect properties offline.'],
    ['4. Interactive Forms', 'Fill AcroForm text inputs, checkboxes, and dropdowns directly in the browser with full save support.'],
  ];

  let yPos = 510;
  for (const [heading, body] of highlights) {
    p1.drawText(heading, { x: 54, y: yPos, size: 12, font: sansBold, color: ink });
    p1.drawText(body, { x: 54, y: yPos - 18, size: 10.5, font: serif, color: muted });
    yPos -= 54;
  }

  // Specimen graphic card
  p1.drawRectangle({
    x: 54,
    y: 120,
    width: 504,
    height: 125,
    color: rgb(0.95, 0.935, 0.9),
    borderColor: rule,
    borderWidth: 1,
  });
  p1.drawCircle({ x: 112, y: 182, size: 28, color: crimson, opacity: 0.9 });
  p1.drawCircle({ x: 142, y: 182, size: 28, color: teal, opacity: 0.75 });
  p1.drawText('No account. No telemetry. No cloud upload.', {
    x: 196,
    y: 192,
    size: 13,
    font: sansBold,
    color: ink,
  });
  p1.drawText('All parsing, rendering, page edits, and saves execute in your browser.', {
    x: 196,
    y: 170,
    size: 10.5,
    font: serif,
    color: muted,
  });
  p1.drawText('Press Cmd/Ctrl+K to open the Command Palette or Cmd/Ctrl+F to search text.', {
    x: 196,
    y: 150,
    size: 9.5,
    font: mono,
    color: crimson,
  });

  p1.drawText('Page 1 of 4  ·  Cover', { x: 54, y: 42, size: 8.5, font: sans, color: muted });

  // Page 2: Typography & Search Specimen
  const p2 = doc.addPage([612, 792]);
  p2.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: paper });
  p2.drawText('CHAPTER I  ·  TYPOGRAPHY & READING ORDER', {
    x: 54,
    y: 740,
    size: 8.5,
    font: sansBold,
    color: crimson,
  });
  p2.drawLine({ start: { x: 54, y: 730 }, end: { x: 558, y: 730 }, thickness: 0.5, color: rule });

  p2.drawText('Setting Text with Precision', { x: 54, y: 688, size: 26, font: serifBold, color: ink });
  const paragraphs = [
    'Good document tools stay out of the way until you need them. Whether you are reviewing a',
    'multi-page technical specification, reorganizing scanned pages from a client, or checking the',
    'embedded fonts in a press-ready brochure, every operation should be immediate and reversible.',
    '',
    'Try searching for words like "specification", "telemetry", or "AcroForm" using the Find bar.',
    'PdfCraft indexes every page in reading order so matches highlight cleanly across the document.',
  ];
  let py = 646;
  for (const line of paragraphs) {
    if (line) {
      p2.drawText(line, { x: 54, y: py, size: 11.5, font: serif, color: ink });
    }
    py -= 19;
  }

  // Monospace code sample box
  p2.drawRectangle({
    x: 54,
    y: 380,
    width: 504,
    height: 115,
    color: rgb(0.11, 0.12, 0.15),
  });
  const codeLines = [
    '// Incremental page workflow in PdfCraft',
    'const doc = await PdfCraft.open("quarterly-report.pdf");',
    'doc.rotatePages([1, 2], 90);',
    'doc.setMetadata({ title: "Q4 Financial Review", author: "Finance" });',
    'await doc.save();',
  ];
  let cy = 468;
  for (const line of codeLines) {
    p2.drawText(line, { x: 70, y: cy, size: 9.5, font: mono, color: rgb(0.92, 0.94, 0.97) });
    cy -= 18;
  }

  p2.drawText('Page 2 of 4  ·  Typography', { x: 54, y: 42, size: 8.5, font: sans, color: muted });

  // Page 3: Interactive Form Specimen
  const p3 = doc.addPage([612, 792]);
  p3.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: paper });
  p3.drawText('CHAPTER II  ·  INTERACTIVE ACROFORM', {
    x: 54,
    y: 740,
    size: 8.5,
    font: sansBold,
    color: crimson,
  });
  p3.drawLine({ start: { x: 54, y: 730 }, end: { x: 558, y: 730 }, thickness: 0.5, color: rule });
  p3.drawText('Review & Sign-Off Form', { x: 54, y: 688, size: 24, font: serifBold, color: ink });
  p3.drawText('Open the Forms panel on the right to inspect and edit every interactive field below.', {
    x: 54,
    y: 662,
    size: 11,
    font: serifItalic,
    color: muted,
  });

  const form = doc.getForm();

  p3.drawText('Reviewer Name', { x: 54, y: 616, size: 10, font: sansBold, color: ink });
  const nameField = form.createTextField('reviewer_name');
  nameField.setText('Alex Rivera');
  nameField.addToPage(p3, { x: 54, y: 584, width: 240, height: 24 });

  p3.drawText('Department / Team', { x: 318, y: 616, size: 10, font: sansBold, color: ink });
  const deptField = form.createTextField('department');
  deptField.setText('Design Systems');
  deptField.addToPage(p3, { x: 318, y: 584, width: 240, height: 24 });

  p3.drawText('Release Status', { x: 54, y: 546, size: 10, font: sansBold, color: ink });
  const statusDropdown = form.createDropdown('release_status');
  statusDropdown.addOptions(['Draft', 'In Review', 'Approved for Print', 'Archived']);
  statusDropdown.select('In Review');
  statusDropdown.addToPage(p3, { x: 54, y: 514, width: 240, height: 24 });

  p3.drawText('Budget Estimate (USD)', { x: 318, y: 546, size: 10, font: sansBold, color: ink });
  const budgetField = form.createTextField('budget_usd');
  budgetField.setText('$4,250.00');
  budgetField.addToPage(p3, { x: 318, y: 514, width: 240, height: 24 });

  const check1 = form.createCheckBox('verify_fonts_embedded');
  check1.check();
  check1.addToPage(p3, { x: 54, y: 462, width: 16, height: 16 });
  p3.drawText('All fonts verified and embedded', { x: 80, y: 466, size: 10.5, font: sans, color: ink });

  const check2 = form.createCheckBox('approve_distribution');
  check2.addToPage(p3, { x: 54, y: 432, width: 16, height: 16 });
  p3.drawText('Approve document for external distribution', { x: 80, y: 436, size: 10.5, font: sans, color: ink });

  p3.drawText('Reviewer Notes', { x: 54, y: 392, size: 10, font: sansBold, color: ink });
  const notesField = form.createTextField('reviewer_notes');
  notesField.enableMultiline();
  notesField.setText('Checked cover layout, typography alignment, and interactive form fields.');
  notesField.addToPage(p3, { x: 54, y: 300, width: 504, height: 82 });

  p3.drawText('Page 3 of 4  ·  Interactive Form', { x: 54, y: 42, size: 8.5, font: sans, color: muted });

  // Page 4: Organize & Export Checklist
  const p4 = doc.addPage([612, 792]);
  p4.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: paper });
  p4.drawText('CHAPTER III  ·  ORGANIZE, SPLIT & EXPORT', {
    x: 54,
    y: 740,
    size: 8.5,
    font: sansBold,
    color: crimson,
  });
  p4.drawLine({ start: { x: 54, y: 730 }, end: { x: 558, y: 730 }, thickness: 0.5, color: rule });
  p4.drawText('Ready for Organization', { x: 54, y: 688, size: 24, font: serifBold, color: ink });

  const steps = [
    'Switch to Organize Pages in the toolbar to view all pages as a thumbnail card grid.',
    'Click pages to select them, rotate clockwise/counter-clockwise, reorder, or delete.',
    'Use Split Document to divide any PDF every N pages and download each part cleanly.',
    'Use Combine Files in the Tools panel to merge multiple PDFs into one document.',
    'Inspect Properties to edit the Title, Author, Subject, and Keywords before saving.',
  ];
  let sy = 640;
  steps.forEach((step, idx) => {
    p4.drawText(`0${idx + 1}`, { x: 54, y: sy, size: 11, font: mono, color: crimson });
    p4.drawText(step, { x: 84, y: sy, size: 11, font: serif, color: ink });
    sy -= 34;
  });

  p4.drawText('Page 4 of 4  ·  Organize & Export', { x: 54, y: 42, size: 8.5, font: sans, color: muted });

  const bytes = await doc.save();

  const annotations: CommentAnnotation[] = [
    {
      id: 'demo-note-1',
      pageIndex: 0,
      kind: 'note',
      rect: { x: 0.78, y: 0.2, width: 0.04, height: 0.04 },
      color: '#eab308',
      author: 'ArtCraft Team',
      content: 'Welcome to the PdfCraft Showcase! Click Comments in the right rail to reply or add new annotations.',
      createdAt: 'Today, 10:15 AM',
      status: 'open',
      replies: [
        {
          id: 'demo-reply-1',
          author: 'Reviewer',
          text: 'Tested undo/redo and saving modified PDFs — works smoothly.',
          createdAt: 'Today, 10:18 AM',
        },
      ],
    },
    {
      id: 'demo-highlight-1',
      pageIndex: 1,
      kind: 'highlight',
      rect: { x: 0.088, y: 0.175, width: 0.72, height: 0.028 },
      color: '#fde047',
      author: 'ArtCraft Team',
      content: 'Good document tools stay out of the way until you need them.',
      createdAt: 'Today, 10:20 AM',
      status: 'open',
      replies: [],
    },
  ];

  return { bytes, annotations };
}
