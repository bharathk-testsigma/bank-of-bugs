// Tiny dependency-free PDF writer: monospaced text pages (US Letter). Enough for a bank statement.
function esc(s: string) {
  return s.replace(/[\u2022\u00b7]/g, '*').replace(/[\u2212\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00a0/g, ' ').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/[^\x20-\x7E]/g, '?');
}

export function textPdf(lines: string[], opts: { title?: string; fontSize?: number } = {}): Blob {
  const fs = opts.fontSize ?? 9;
  const lead = fs + 3.5;
  const perPage = Math.floor((792 - 80) / lead);
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage));
  if (!pages.length) pages.push(['']);

  const objs: string[] = [];
  const add = (s: string) => { objs.push(s); return objs.length; };
  const catalogId = add('');
  const pagesId = add('');
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');
  const boldId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>');
  const pageIds: number[] = [];
  pages.forEach((pl, pi) => {
    let stream = `BT /F1 ${fs} Tf ${lead} TL 40 752 Td\n`;
    pl.forEach((l) => {
      const bold = l.startsWith('**');
      const text = bold ? l.slice(2) : l;
      stream += `${bold ? `/F2 ${fs} Tf` : `/F1 ${fs} Tf`} (${esc(text)}) Tj T*\n`;
    });
    stream += `ET\nBT /F1 7 Tf 40 24 Td (${esc(`${opts.title || 'Bug Syndicate'}  -  page ${pi + 1} of ${pages.length}  -  simulated bank for testing`)}) Tj ET`;
    const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    pageIds.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldId} 0 R >> >> >>`));
  });
  objs[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((i) => `${i} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([out], { type: 'application/pdf' });
}
