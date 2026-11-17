import { MAX_CHAT_LINKS, toChatLinks } from './chat-links';

describe('toChatLinks', () => {
  it('keeps portal pages and public profiles', () => {
    expect(
      toChatLinks([
        { label: 'Thu nhập', href: '/lawyer/earnings' },
        { label: 'Phiên', href: '/lawyer/consultations/ab12-cd' },
        { label: 'Hồ sơ', href: '/lawyers/nguyen-minh-tuan' },
        { label: 'Lịch hẹn', href: '/lawyer/consultations?tab=requests' },
      ]),
    ).toEqual([
      { label: 'Thu nhập', href: '/lawyer/earnings' },
      { label: 'Phiên', href: '/lawyer/consultations/ab12-cd' },
      { label: 'Hồ sơ', href: '/lawyers/nguyen-minh-tuan' },
      { label: 'Lịch hẹn', href: '/lawyer/consultations?tab=requests' },
    ]);
  });

  it('drops outside, scripted and non-portal links', () => {
    expect(
      toChatLinks([
        { label: 'x', href: 'https://evil.example/lawyer' },
        { label: 'x', href: '//evil.example' },
        { label: 'x', href: 'javascript:alert(1)' },
        { label: 'x', href: '/wallet' },
        { label: 'x', href: '/lawyer/../wallet"><script>' },
        { label: 'x', href: '/lawyer/../wallet' },
        { label: '  ', href: '/lawyer/earnings' },
      ]),
    ).toBeNull();
  });

  it('removes duplicates, trims labels and caps the count', () => {
    const links = toChatLinks([
      { label: '  Thu nhập  ', href: '/lawyer/earnings' },
      { label: 'Again', href: '/lawyer/earnings' },
      ...Array.from({ length: 10 }, (_, i) => ({
        label: `P${i}`,
        href: `/lawyer/consultations/s${i}`,
      })),
    ]);
    expect(links).toHaveLength(MAX_CHAT_LINKS);
    expect(links?.[0]).toEqual({ label: 'Thu nhập', href: '/lawyer/earnings' });
  });

  it('is null for a missing or malformed list', () => {
    expect(toChatLinks(undefined)).toBeNull();
    expect(toChatLinks(null)).toBeNull();
    expect(toChatLinks([{ label: 1, href: 2 } as never])).toBeNull();
  });
});
