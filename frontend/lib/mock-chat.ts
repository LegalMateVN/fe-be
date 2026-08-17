// Dùng làm câu trả lời tạm khi backend AI Service (/ask) chưa được nối —
// việc tích hợp AI thật là hạng mục của tuần sau, chưa nằm trong scope này.
export const getMockAssistantReply = (userText: string): string => {
  const text = userText.toLowerCase();

  if (text.includes("hợp đồng") || text.includes("lao động")) {
    return "Theo quy định pháp luật, hợp đồng lao động cần ghi rõ nội dung công việc, mức lương, thời hạn, điều khoản chấm dứt. Nếu bạn muốn, tôi có thể giúp bạn rà soát một mẫu hợp đồng hoặc tư vấn về quyền lợi khi nghỉ việc.";
  }

  if (text.includes("thừa kế") || text.includes("di sản")) {
    return "Về vấn đề thừa kế, cần xác định người thừa kế, tài sản được hưởng và các giấy tờ liên quan như giấy khai sinh, giấy chứng nhận quyền sử dụng đất, sổ đỏ hoặc các tài liệu chứng minh tài sản. Tôi có thể hướng dẫn bạn các bước xử lý cơ bản.";
  }

  if (text.includes("kinh doanh") || text.includes("đăng ký")) {
    return "Đối với thủ tục đăng ký kinh doanh, bạn cần chuẩn bị thông tin doanh nghiệp, tên doanh nghiệp, địa chỉ, loại hình doanh nghiệp và các giấy tờ đăng ký phù hợp. Nếu bạn muốn, tôi có thể tóm tắt quy trình đăng ký từng bước.";
  }

  if (text.includes("bồi thường") || text.includes("tai nạn")) {
    return "Vấn đề bồi thường liên quan đến trách nhiệm pháp lý và các căn cứ chứng minh thiệt hại. Tôi có thể hỗ trợ bạn hiểu về căn cứ yêu cầu bồi thường và các giấy tờ cần thu thập.";
  }

  return "Câu hỏi của bạn đã được ghi nhận. Tôi có thể hỗ trợ tư vấn về hợp đồng, doanh nghiệp, thừa kế, lao động hoặc các vấn đề pháp lý phổ biến khác. Bạn có thể mô tả ngắn gọn tình huống để tôi đưa ra hướng dẫn phù hợp.";
};
