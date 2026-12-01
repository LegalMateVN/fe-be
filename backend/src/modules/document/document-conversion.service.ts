import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile } from 'child_process';
import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { promisify } from 'util';
import { t } from '../../i18n/messages';

const execFileAsync = promisify(execFile);
const CONVERT_TIMEOUT_MS = 60_000;

// Converts DOCX/TXT to PDF, or HTML to DOCX, using LibreOffice run headless
// (--headless) — the same rendering engine LibreOffice Writer/Word use to
// display, preserving the original formatting (bold, tables, margins)
// much better than re-rendering it with a JS library (docx-preview, used
// previously, was only an approximation). The DOCX/TXT->PDF direction runs
// once when a document is uploaded (see DocumentService.uploadDocument) so
// the source-viewing panel in chat only needs a single PDF viewer for
// EVERY format, instead of 2-3 different renderers (PDF canvas,
// docx-preview HTML, raw text) — which used to make files look
// inconsistent/out of sync. The HTML->DOCX direction
// (convertHtmlToDocx) is used to export an AI answer to a Word file (see
// ChatMessageExportService).
@Injectable()
export class DocumentConversionService {
  private readonly logger = new Logger(DocumentConversionService.name);
  private readonly binaryCandidates: string[];

  constructor(configService: ConfigService) {
    const configured = configService.get<string>('LIBREOFFICE_BINARY');

    if (configured) {
      this.binaryCandidates = [configured];
      return;
    }

    // Right after installing LibreOffice, the system PATH variable may not
    // have been reloaded into the already-running backend process yet
    // (Windows/macOS need a new terminal window) — try each OS's default
    // install path as a fallback, instead of only relying on "soffice"
    // already being on PATH.
    if (process.platform === 'win32') {
      this.binaryCandidates = [
        'soffice.exe',
        'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
        'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
      ];
    } else if (process.platform === 'darwin') {
      this.binaryCandidates = [
        'soffice',
        '/Applications/LibreOffice.app/Contents/MacOS/soffice',
      ];
    } else {
      this.binaryCandidates = ['soffice', 'libreoffice'];
    }
  }

  async convertToPdf(buffer: Buffer, extension: string): Promise<Buffer> {
    return this.runConversion(buffer, extension || '.docx', 'pdf');
  }

  // Produces a .docx file from HTML (see ChatMessageExportService — an AI
  // answer is originally markdown, rendered to HTML before reaching here)
  // — the same headless LibreOffice engine as the convertToPdf direction
  // above, just a different target format, so it shares runConversion()
  // instead of duplicating all the binary-lookup/temp-dir/timeout logic.
  async convertHtmlToDocx(html: string): Promise<Buffer> {
    return this.runConversion(Buffer.from(html, 'utf-8'), '.html', 'docx');
  }

  private async runConversion(
    buffer: Buffer,
    inputExtension: string,
    targetFormat: 'pdf' | 'docx',
  ): Promise<Buffer> {
    const workDir = await fs.mkdtemp(
      path.join(os.tmpdir(), 'legalai-convert-'),
    );
    const inputPath = path.join(workDir, `input${inputExtension}`);
    // "pdf" doesn't need a filter specified (only one possible PDF export
    // filter, no ambiguity). "docx" from HTML input is the OPPOSITE:
    // LibreOffice has multiple .docx filters but can't auto-pick one for
    // HTML input, so plain "docx" fails with "no export filter found" —
    // and worse, it still exits code 0 (does NOT throw), leaving the
    // result-file-reading step below to report a confusing ENOENT instead
    // of a clear conversion error. The filter must be named explicitly as
    // "MS Word 2007 XML" (LibreOffice's internal name for .docx) so it
    // picks the right one.
    const convertToArg =
      targetFormat === 'docx' ? 'docx:MS Word 2007 XML' : targetFormat;

    try {
      await fs.writeFile(inputPath, buffer);

      let lastError: unknown;
      for (const binary of this.binaryCandidates) {
        try {
          await execFileAsync(
            binary,
            [
              '--headless',
              '--norestore',
              '--convert-to',
              convertToArg,
              '--outdir',
              workDir,
              inputPath,
            ],
            { timeout: CONVERT_TIMEOUT_MS },
          );
          lastError = undefined;
          break;
        } catch (error) {
          lastError = error;
        }
      }

      if (lastError) {
        throw lastError instanceof Error
          ? lastError
          : new Error('LibreOffice could not be run', { cause: lastError });
      }

      const outputPath = path.join(
        workDir,
        `${path.basename(inputPath, path.extname(inputPath))}.${targetFormat}`,
      );
      // LibreOffice can exit code 0 even when conversion fails (e.g. a
      // missing filter, see the comment on convertToArg) — check that the
      // result file actually exists instead of letting fs.readFile throw
      // a vague ENOENT, which is much harder to diagnose.
      try {
        await fs.access(outputPath);
      } catch {
        throw new Error(
          `LibreOffice did not produce an output file (target=${targetFormat})`,
        );
      }
      return await fs.readFile(outputPath);
    } catch (error) {
      this.logger.error(
        'LibreOffice conversion failed',
        error instanceof Error ? error.stack : String(error),
      );
      // What the reader is told, translated, instead of LibreOffice's own
      // error ("spawn soffice ENOENT") — it was reaching the export button
      // as the message of a 200 response. The details stay in the log.
      throw new ServiceUnavailableException(
        t(
          targetFormat === 'docx'
            ? 'chat.exportFailed'
            : 'document.previewFailed',
        ),
      );
    } finally {
      await fs.rm(workDir, { recursive: true, force: true });
    }
  }
}
