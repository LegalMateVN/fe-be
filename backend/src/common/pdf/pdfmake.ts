import * as path from 'path';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';

// pdfmake, set up once for every PDF the backend draws (invoices, payout
// statements). Roboto, shipped with pdfmake, has every Vietnamese letter.

type Pdfmake = typeof import('pdfmake');
let pdfmakeInstance: Pdfmake | null = null;

// Loaded on first use: pdfmake pulls in fontkit, an ES module Node's
// require() takes but Jest can't, so the specs only test the document
// definitions. pdfmake reads the font files from disk; nothing else may be
// read, and nothing fetched from the network.
function loadPdfmake(): Pdfmake {
  if (pdfmakeInstance) return pdfmakeInstance;
  // module.exports is a class instance: `import * as` would drop its methods.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfmake = require('pdfmake') as Pdfmake;
  const fontDir = path.join(
    path.dirname(require.resolve('pdfmake/package.json')),
    'fonts',
    'Roboto',
  );
  pdfmake.setFonts({
    Roboto: {
      normal: path.join(fontDir, 'Roboto-Regular.ttf'),
      bold: path.join(fontDir, 'Roboto-Medium.ttf'),
      italics: path.join(fontDir, 'Roboto-Italic.ttf'),
      bolditalics: path.join(fontDir, 'Roboto-MediumItalic.ttf'),
    },
  });
  pdfmake.setLocalAccessPolicy((file) =>
    path.resolve(file).startsWith(fontDir),
  );
  pdfmake.setUrlAccessPolicy(() => false);
  pdfmakeInstance = pdfmake;
  return pdfmake;
}

export function renderPdf(document: TDocumentDefinitions): Promise<Buffer> {
  return loadPdfmake().createPdf(document).getBuffer();
}
