import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile } from 'child_process';
import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const CONVERT_TIMEOUT_MS = 60_000;

// Convert DOCX/TXT sang PDF bằng LibreOffice chạy ẩn (--headless) — cùng
// engine render mà LibreOffice Writer/Word dùng để hiển thị, giữ đúng định
// dạng gốc (đậm, bảng, canh lề) tốt hơn nhiều so với tự dựng lại bằng thư
// viện JS (docx-preview từng dùng trước đây, chỉ là xấp xỉ). Chạy 1 lần lúc
// tài liệu được tải lên (xem DocumentService.uploadDocument) để từ đó panel
// xem nguồn trong chat chỉ cần đúng 1 trình xem PDF cho MỌI định dạng, thay
// vì 2-3 bộ hiển thị khác nhau (PDF canvas, docx-preview HTML, text thô) —
// nguyên nhân khiến các file trông rời rạc/không đồng bộ.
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

    // Ngay sau khi cài LibreOffice, biến PATH hệ thống có thể chưa được nạp
    // lại vào tiến trình backend đang chạy (Windows/macOS cần mở terminal
    // mới) — thử thêm đường dẫn cài đặt mặc định của từng OS làm phương án
    // dự phòng, thay vì chỉ trông chờ "soffice" đã có sẵn trong PATH.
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
    const workDir = await fs.mkdtemp(
      path.join(os.tmpdir(), 'legalai-convert-'),
    );
    const inputPath = path.join(workDir, `input${extension || '.docx'}`);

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
              'pdf',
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
        throw lastError;
      }

      const outputPath = path.join(
        workDir,
        `${path.basename(inputPath, path.extname(inputPath))}.pdf`,
      );
      return await fs.readFile(outputPath);
    } catch (error) {
      this.logger.error(
        'LibreOffice conversion failed',
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    } finally {
      await fs.rm(workDir, { recursive: true, force: true });
    }
  }
}
