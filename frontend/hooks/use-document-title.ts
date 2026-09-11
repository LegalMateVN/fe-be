"use client";

import { useEffect } from "react";

// Đặt tên tab trình duyệt cho 1 trang cụ thể (giống Gemini/ChatGPT: mỗi
// trang/cuộc trò chuyện có tên tab riêng) — thay cho tên tĩnh cố định
// "Legal AI Chatbot" khai báo ở app/layout.tsx.
//
// ĐÃ THỬ 2 CÁCH "sạch" hơn và ĐỀU KHÔNG ăn, kiểm chứng bằng MutationObserver
// + polling (document.title đọc lại NGAY sau khi gán vẫn đúng giá trị mới,
// nhưng bị Next.js App Router âm thầm ghi đè lại thành metadata tĩnh của
// layout gốc chỉ ~20ms sau, dù không có code nào trong app này tự làm việc
// đó):
//   1) document.title = "..." thẳng trong 1 useEffect — bị ghi đè lại.
//   2) Render thẳng <title>...</title> khai báo (React 19 lẽ ra tự "hoist"
//      lên <head> và khử trùng lặp, thẻ render sau/sâu hơn thắng) — CŨNG bị
//      ghi đè lại y hệt, cho thấy cơ chế đồng bộ metadata nội bộ của Next
//      không tham gia dedupe kiểu React 19, mà chủ động ép lại theo
//      metadata đã resolve cho route hiện tại.
// Cách DUY NHẤT ăn: tự "giữ" giá trị bằng MutationObserver — hễ thấy
// <title> bị đổi khác giá trị mong muốn (bất kể ai/cơ chế nào đổi) thì gán
// lại ngay lập tức. Không đẹp, nhưng không phụ thuộc việc hiểu đúng/đoán
// đúng cơ chế nội bộ của Next đang làm gì.
//
// QUAN TRỌNG: observe thẳng document.head (KHÔNG phải chính thẻ <title>) —
// đã thử gắn observer vào thẻ <title> cụ thể lúc effect chạy, ăn được ở lần
// tải trang đầy đủ (hard navigation) nhưng KHÔNG ăn khi điều hướng client-
// side (Link/router.push) sang route khác: Next.js App Router thay hẳn node
// <title> cũ bằng 1 node MỚI cho route mới thay vì sửa text tại chỗ, khiến
// observer (đang gắn vào node cũ, giờ đã bị gỡ khỏi DOM) im lặng không còn
// nhận được sự kiện nào nữa. document.head là node ổn định, không bao giờ bị
// thay thế, nên observer gắn vào đó (subtree: true) vẫn bắt được mọi thay
// đổi bên trong, kể cả khi <title> bị thay nguyên node.
//
// `title` rỗng/undefined thì giữ nguyên tên tab hiện tại — dùng cho các
// trang cần đợi dữ liệu (vd tên tài liệu) tải xong mới có tên thật.
export function useDocumentTitle(title: string | undefined | null): void {
  useEffect(() => {
    if (!title) return;

    document.title = title;

    const observer = new MutationObserver(() => {
      if (document.title !== title) {
        document.title = title;
      }
    });
    observer.observe(document.head, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, [title]);
}
