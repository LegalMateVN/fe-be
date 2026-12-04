import {
  buildSheets,
  extractTables,
  toCell,
} from './chat-message-table-export';

// The "Xuất Excel" of an AI answer: its markdown tables, as cells a
// spreadsheet can count with.
describe('chat-message-table-export', () => {
  const answer = [
    'Thu nhập theo phiên [[1]]:',
    '',
    '| Khách | Ngày | Thu nhập | Đánh giá |',
    '|---|---|---:|---:|',
    '| **Nguyễn Văn A** [[2]] | 01/12/2026 | 1.500.000 đ | 4,9 |',
    '| [Trần B](https://x.vn) | 02/12/2026 | 300000đ | 5 |',
    '',
    'Và một bảng nữa:',
    '',
    '| Mã | Tỉ lệ |',
    '|---|---|',
    '| 0912345678 | 12% |',
  ].join('\n');

  it('finds every table, as the plain words a reader sees', () => {
    const tables = extractTables(answer);

    expect(tables).toHaveLength(2);
    expect(tables[0].header).toEqual(['Khách', 'Ngày', 'Thu nhập', 'Đánh giá']);
    expect(tables[0].rows[0][0]).toBe('Nguyễn Văn A');
    expect(tables[0].rows[1][0]).toBe('Trần B');
    expect(extractTables('Không có bảng nào.')).toEqual([]);
  });

  it('turns Vietnamese-written numbers into numbers, keeps the rest as text', () => {
    expect(toCell('1.500.000 đ')).toEqual({
      value: 1500000,
      format: '#,##0 "đ"',
    });
    expect(toCell('300000đ')).toMatchObject({ value: 300000 });
    expect(toCell('1.234')).toMatchObject({ value: 1234 });
    expect(toCell('4,9')).toMatchObject({ value: 4.9 });
    expect(toCell('12%')).toMatchObject({ value: 0.12 });
    // A phone number or an id is not a quantity.
    expect(toCell('0912345678')).toBe('0912345678');
    expect(toCell('01/12/2026')).toBe('01/12/2026');
    expect(toCell('Đã hoàn thành')).toBe('Đã hoàn thành');
  });

  it('makes one sheet per table: what it is, then a frozen bold header', () => {
    const sheets = buildSheets(extractTables(answer), {
      title: 'Thu nhập tháng 12',
      exportedAtLabel: 'Xuất lúc',
      exportedAt: '03/12/2026 15:20',
      sheetName: (index) => `Bảng ${index}`,
    });

    expect(sheets.map((sheet) => sheet.sheet)).toEqual(['Bảng 1', 'Bảng 2']);
    const [first] = sheets;
    expect(first.data[0][0]).toMatchObject({ value: 'Thu nhập tháng 12' });
    expect(first.data[1][0]).toMatchObject({
      value: 'Xuất lúc: 03/12/2026 15:20',
    });
    expect(first.data[3][2]).toMatchObject({
      value: 'Thu nhập',
      fontWeight: 'bold',
    });
    expect(first.data[4][2]).toMatchObject({ value: 1500000 });
    expect(first.stickyRowsCount).toBe(4);
  });
});
