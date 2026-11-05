import { maskReviewerName } from './review.mapper';

describe('maskReviewerName', () => {
  it('keeps the family name and shortens the rest', () => {
    expect(maskReviewerName('Nguyễn Văn An')).toBe('Nguyễn V. A.');
    expect(maskReviewerName('Lê Thị Thu Hà')).toBe('Lê T. T. H.');
  });

  it('handles one-word and padded names', () => {
    expect(maskReviewerName('  minh  ')).toBe('M.');
    expect(maskReviewerName('Trần   Bình')).toBe('Trần B.');
    expect(maskReviewerName('')).toBe('');
  });
});
