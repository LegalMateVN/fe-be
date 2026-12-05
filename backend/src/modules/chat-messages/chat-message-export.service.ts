import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { marked } from 'marked';
import { Model } from 'mongoose';
import writeXlsxFile from 'write-excel-file/node';
import { t } from 'src/i18n/messages';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { DocumentConversionService } from '../document/document-conversion.service';
import { CHAT_EXPORT_PREFIX, MinioService } from '../minio/minio.service';
import { buildSheets, extractTables } from './chat-message-table-export';
import { ChatMessage } from './schemas/chat-message.schema';

export const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

// The model inlines a "[[n]]" marker right at the citation spot so the FE
// can show a clickable number (see CITATION_MARKER_RE/remarkCitationRefs
// in chat-interface.tsx) — once a user exports the file to use outside
// the app, these internal numbers are meaningless, stripped the exact
// same way handleCopyMessage (chat-interface.tsx) does before copying.
const CITATION_MARKER_RE = /\[\[(\d+)\]\]/g;

@Injectable()
export class ChatMessageExportService {
  constructor(
    private readonly chatSessionService: ChatSessionService,
    private readonly documentConversionService: DocumentConversionService,
    private readonly minioService: MinioService,
    private readonly configService: ConfigService,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
  ) {}

  // Generates a NEW .docx file from the AI answer's markdown content
  // (never saved/reused between clicks — see CHAT_EXPORT_PREFIX on
  // MinioService, the object expires itself after 1 day), then returns a
  // public URL pointing at the Backend's domain, the exact same mechanism
  // as ChatAttachmentService/DocumentService's getViewUrl (the Google Docs
  // Viewer/a browser needs a URL reachable from the Internet, and
  // self-hosted MinIO has no public domain).
  // 60 minutes (not 5) — same reasoning as DocumentController.getViewUrl:
  // this URL gets wrapped by chat-interface.tsx's handleExportMessage
  // through the Google Docs Viewer (docs.google.com/viewer?url=...), and
  // it's Google's SERVER, not the user's browser, that actually fetches
  // it — at some uncontrolled point after the token is signed (network
  // delay, Google's crawl queue...). 5 minutes was short enough to expire
  // before Google got around to fetching, making /raw-file return 403 and
  // Google silently fall back to offering a raw download instead of
  // displaying the preview — the exact intermittent "sometimes works,
  // sometimes just downloads" symptom reported in practice.
  async getExportUrl(
    userId: number,
    sessionId: number,
    messageId: string,
    expiresInSeconds = 60 * 60,
  ): Promise<string> {
    const { buffer, fileName } = await this.buildExport(
      userId,
      sessionId,
      messageId,
    );
    const objectKey = `${CHAT_EXPORT_PREFIX}${userId}/${randomUUID()}.docx`;
    await this.minioService.uploadBuffer({
      objectKey,
      buffer,
      mimeType: DOCX_MIME_TYPE,
    });

    const token = this.minioService.signFileAccessToken(
      { objectKey, fileName },
      expiresInSeconds,
    );
    const backendPublicUrl =
      this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL');

    // The trailing /${fileName} segment is PURELY cosmetic — the token is
    // still the only thing verified server-side (see
    // ChatMessageExportPublicController.getRawFile) — but it gives the
    // URL a real ".docx" extension, which Google Docs Viewer's format
    // sniffing leans on more heavily than the Content-Type header alone;
    // without it the URL was just ".../raw-file?token=...", extension-less.
    return `${backendPublicUrl}/chats/messages/export/raw-file/${encodeURIComponent(fileName)}?token=${token}`;
  }

  // The answer as a .docx, for whoever asks with their own session (the
  // mobile app's GET .../export): it downloads the bytes through the API
  // it already talks to, so it needs neither BACKEND_PUBLIC_URL to be
  // reachable from the phone nor the Office viewer to reach the backend.
  async buildExport(
    userId: number,
    sessionId: number,
    messageId: string,
  ): Promise<{ buffer: Buffer; fileName: string }> {
    const { session, message } = await this.findAnswer(
      userId,
      sessionId,
      messageId,
    );
    const html = this.buildExportHtml(message.content);
    const buffer = await this.documentConversionService.convertHtmlToDocx(html);
    const fileName = `${this.buildFileNameBase(session.title, message.id)}.docx`;
    return { buffer, fileName };
  }

  // The answer's tables as an .xlsx, one sheet each, for the "Xuất Excel"
  // button the web and the app show under an answer with a table (all
  // roles: a client's, a lawyer's or an admin's assistant). An answer with
  // no table has nothing to put in a spreadsheet.
  async buildExcelExport(
    userId: number,
    sessionId: number,
    messageId: string,
  ): Promise<{ buffer: Buffer; fileName: string }> {
    const { session, message } = await this.findAnswer(
      userId,
      sessionId,
      messageId,
    );
    const tables = extractTables(message.content);
    if (tables.length === 0) {
      throw new BadRequestException(t('chatExport.noTable'));
    }
    const title = this.buildFileNameBase(session.title, message.id);
    const buffer = await writeXlsxFile(
      buildSheets(tables, {
        title,
        exportedAtLabel: t('chatExport.exportedAt'),
        exportedAt: formatVietnamTime(new Date()),
        sheetName: (index) => t('chatExport.sheet', { index }),
      }),
    ).toBuffer();
    return { buffer, fileName: `${title}.xlsx` };
  }

  // The same Word file as a PDF, for the mobile app's "View": it shows the
  // PDF in its own viewer (the one citations use), so viewing needs no app
  // on the phone that opens .docx — many Android phones have none. Made
  // from the .docx itself so what is viewed is exactly what is saved.
  async buildExportPdf(
    userId: number,
    sessionId: number,
    messageId: string,
  ): Promise<{ buffer: Buffer; fileName: string }> {
    const docx = await this.buildExport(userId, sessionId, messageId);
    const buffer = await this.documentConversionService.convertToPdf(
      docx.buffer,
      '.docx',
    );
    return { buffer, fileName: docx.fileName.replace(/\.docx$/, '.pdf') };
  }

  // The session must be the caller's, and only an AI answer can be
  // exported — a user's question has nothing to "export as a document",
  // the buttons only appear on role="assistant" messages.
  private async findAnswer(
    userId: number,
    sessionId: number,
    messageId: string,
  ) {
    const session = await this.chatSessionService.getSessionForUser(
      sessionId,
      userId,
    );
    const message = await this.chatMessageModel.findOne({
      _id: messageId,
      sessionId,
    });
    if (!message) {
      throw new NotFoundException('Message not found');
    }
    if (message.role !== 'assistant') {
      throw new BadRequestException('Only AI answers can be exported');
    }
    return { session, message };
  }

  // Used by ChatMessageExportPublicController.getRawFile — same reason as
  // ChatAttachmentService.getObjectKeyForToken: the public route has no
  // JwtAuthGuard (a direct browser navigation/Google Docs Viewer fetch
  // can't send an Authorization header), the token's signature + short
  // expiry is the only protection layer, no need to re-authenticate the
  // current session.
  getExportForToken(token: string): { objectKey: string; fileName: string } {
    try {
      return this.minioService.verifyFileAccessToken<{
        objectKey: string;
        fileName: string;
      }>(token);
    } catch {
      throw new ForbiddenException('Invalid or expired token');
    }
  }

  private buildExportHtml(content: string): string {
    const withoutCitationMarkers = content
      .replace(CITATION_MARKER_RE, '')
      .replace(/[ \t]{2,}/g, ' ');
    const body = marked.parse(withoutCitationMarkers, { async: false });

    // TESTED IN PRACTICE with LibreOffice --headless: when converting HTML to DOCX,
    // tables are ALWAYS hardcoded to render at exactly 20cm (11,339 twips) during the
    // internal "Writer/Web" step — completely ignoring any CSS width/table-layout set
    // on <table> (tested with width: 100%, explicit cm widths, table-layout: fixed —
    // all yield the exact same value regardless of column count or content length).
    // Since the default PORTRAIT A4 page only has ~18cm of printable width (21cm - margins),
    // a 20cm table consistently overflows the right margin → breaking the layout
    // exactly as reported in the issue screenshots, both upon direct download and in
    // Google Docs Viewer (the defect is baked into the generated DOCX itself, not caused by the viewer).
    // WHAT WORKS: LibreOffice does respect `@page` CSS rules for the actual page size
    // and margins of the exported DOCX (verified that pgSz/pgMar match the CSS accurately).
    // Therefore, switching the page orientation to LANDSCAPE A4 (~28cm printable width)
    // whenever an answer contains tables is the most reliable workaround to ensure the
    // fixed 20cm table fits neatly within the margins, rather than fighting futile <table>
    // CSS rules. Keep portrait orientation for text-only answers to preserve the standard reading experience.
    const hasTable = body.includes('<table');
    const pageCss = hasTable
      ? '@page { size: A4 landscape; margin: 1.5cm; }'
      : '';
    const style = `
      ${pageCss}
      table { border-collapse: collapse; }
      th, td {
        border: 1px solid #ccc;
        padding: 4px 8px;
        word-wrap: break-word;
        overflow-wrap: break-word;
        vertical-align: top;
        text-align: left;
      }
    `;

    // Explicitly declare the charset in <head> — required for LibreOffice to preserve
    // Vietnamese diacritics correctly during conversion; omitting this often leads to encoding or font-rendering issues.
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${style}</style></head><body>${body}</body></html>`;
  }

  // The session's title (AI-generated/user-renamed) is the most
  // meaningful description for the exported file — sanitize strips
  // characters invalid in a file name (keeps accented letters, digits,
  // spaces, hyphens/underscores), falling back to a generic name plus the
  // messageId if the title is empty/entirely filtered out (e.g. an
  // untitled session).
  private buildFileNameBase(title: string | null, messageId: string): string {
    const sanitized = (title ?? '')
      .replace(/[/\\?%*:|"<>]/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');

    return sanitized || `cau-tra-loi-${messageId}`;
  }
}

// "03/12/2026 15:20", the time in Vietnam (UTC+7, no daylight saving)
// whatever the server's zone, date first.
function formatVietnamTime(date: Date): string {
  const vietnam = new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString();
  const [day, time] = vietnam.split('T');
  const [year, month, dayOfMonth] = day.split('-');
  return `${dayOfMonth}/${month}/${year} ${time.slice(0, 5)}`;
}
