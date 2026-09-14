import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile } from 'child_process';
import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const CONVERT_TIMEOUT_MS = 60_000;

// Convert DOCX/TXT sang PDF, hoặc HTML sang DOCX, bằng LibreOffice chạy ẩn
// (--headless) — cùng engine render mà LibreOffice Writer/Word dùng để hiển
// thị, giữ đúng định dạng gốc (đậm, bảng, canh lề) tốt hơn nhiều so với tự
// dựng lại bằng thư viện JS (docx-preview từng dùng trước đây, chỉ là xấp
// xỉ). Chiều DOCX/TXT->PDF chạy 1 lần lúc tài liệu được tải lên (xem
// DocumentService.uploadDocument) để từ đó panel xem nguồn trong chat chỉ
// cần đúng 1 trình xem PDF cho MỌI định dạng, thay vì 2-3 bộ hiển thị khác
// nhau (PDF canvas, docx-preview HTML, text thô) — nguyên nhân khiến các
// file trông rời rạc/không đồng bộ. Chiều HTML->DOCX (convertHtmlToDocx)
// dùng để xuất câu trả lời AI ra file Word (xem ChatMessageExportService).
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
    return this.runConversion(buffer, extension || '.docx', 'pdf');
  }

  // Sinh file .docx từ HTML (xem ChatMessageExportService — câu trả lời AI
  // vốn là markdown, được render ra HTML trước khi tới đây) — cùng engine
  // LibreOffice headless với chiều convertToPdf ở trên, chỉ khác định dạng
  // đích, nên dùng chung runConversion() thay vì lặp lại toàn bộ logic tìm
  // binary/temp dir/timeout.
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
    // "pdf" không cần chỉ định filter (chỉ 1 export filter PDF khả dĩ, không
    // mơ hồ). "docx" từ input HTML thì NGƯỢC LẠI: LibreOffice có nhiều filter
    // .docx nhưng không tự chọn được filter nào cho input HTML, nên "docx"
    // trơn thất bại với "no export filter found" — và tệ hơn, vẫn thoát mã 0
    // (KHÔNG throw), khiến bước đọc file kết quả bên dưới báo ENOENT khó hiểu
    // thay vì lỗi convert rõ ràng. Phải chỉ đích danh filter "MS Word 2007
    // XML" (tên nội bộ LibreOffice cho .docx) để nó chọn đúng.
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
        throw lastError;
      }

      const outputPath = path.join(
        workDir,
        `${path.basename(inputPath, path.extname(inputPath))}.${targetFormat}`,
      );
      // LibreOffice có thể thoát mã 0 dù convert thất bại (vd thiếu filter,
      // xem comment ở convertToArg) — kiểm tra file kết quả thật sự tồn tại
      // thay vì để fs.readFile ném ENOENT mù mờ, khó chẩn đoán hơn nhiều.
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
      throw error;
    } finally {
      await fs.rm(workDir, { recursive: true, force: true });
    }
  }
}
