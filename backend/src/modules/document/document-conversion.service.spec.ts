import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { t } from '../../i18n/messages';
import { DocumentConversionService } from './document-conversion.service';

// LibreOffice missing or failing (the Mac's backend image once shipped
// without it): callers get a translated 503, not "spawn soffice ENOENT".
describe('DocumentConversionService when LibreOffice cannot run', () => {
  const service = new DocumentConversionService({
    get: (key: string) =>
      key === 'LIBREOFFICE_BINARY'
        ? '/nonexistent/libreoffice/soffice'
        : undefined,
  } as unknown as ConfigService);

  beforeAll(() => {
    // The failure is logged on purpose; keep the test output clean.
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest
      .spyOn(
        (service as unknown as { logger: { error: () => void } }).logger,
        'error',
      )
      .mockImplementation(() => undefined);
  });

  it('says the document cannot be shown when a preview fails', async () => {
    const attempt = service.convertToPdf(Buffer.from('Điều 1.'), '.txt');
    await expect(attempt).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(attempt).rejects.toThrow(t('document.previewFailed'));
  });

  it('says the Word file could not be made when an export fails', async () => {
    const attempt = service.convertHtmlToDocx('<p>Trả lời</p>');
    await expect(attempt).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(attempt).rejects.toThrow(t('chat.exportFailed'));
  });
});
