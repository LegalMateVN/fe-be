// The user guide's topics, as the web's "guide.<topic>.*" translations but
// written for the app (tabs and taps rather than menus and clicks). Keys:
// <topic>.title, <topic>.summary, <topic>.s<step>. **bold** marks a
// button, a tab or a menu item; (1), (2)… are the numbered boxes on the
// step's screenshot (integration_test/guide_capture_test.dart).

String guideText(String languageCode, String key) =>
    (languageCode == 'en' ? _en : _vi)[key] ?? _vi[key] ?? key;

const _vi = {
  'account.title': 'Đăng ký và đăng nhập',
  'account.summary': 'Tạo tài khoản, xác nhận email và đăng nhập.',
  'account.s1': 'Ở tab **Tài khoản**, bấm **Đăng ký**. Điền họ tên, email, số điện thoại, ngày sinh, mật khẩu (1), tick ô đồng ý với Điều khoản sử dụng và Chính sách bảo mật (2), rồi bấm **Đăng ký** (3).',
  'account.s2': 'Ứng dụng báo **Kiểm tra email của bạn**. Mở thư xác nhận và bấm **Xác nhận email**. Không thấy thư thì xem mục Spam hoặc gửi lại (1).',
  'account.s3': 'Sau khi xác nhận, đăng nhập bằng email và mật khẩu (1). Quên mật khẩu thì bấm **Quên mật khẩu** (2).',
  'assistant.title': 'Hỏi Trợ lý AI',
  'assistant.summary': 'Đặt câu hỏi pháp luật, xem trích dẫn điều luật, lưu và xuất câu trả lời.',
  'assistant.s1': 'Mở tab **Trợ lý AI** (1). Gõ câu hỏi vào ô dưới cùng (2); nút kẹp giấy để đính kèm tệp hoặc ảnh giấy tờ cho AI đọc cùng (3).',
  'assistant.s2': 'Câu trả lời kèm trích dẫn Điều, Khoản; chạm vào số trích dẫn (1) để mở văn bản gốc. Các cuộc trò chuyện cũ nằm ở nút lịch sử góc trên (2).',
  'assistant.s3': 'Dưới mỗi câu trả lời (1): sao chép, xem hoặc tải file Word, và 👍 / 👎 để đánh giá câu trả lời.',
  'topup.title': 'Nạp tiền vào ví',
  'topup.summary': 'Nạp tiền qua chuyển khoản ngân hàng (PayOS) hoặc MoMo để thanh toán buổi tư vấn.',
  'topup.s1': 'Ở tab **Tài khoản**, mở **Ví của tôi** và bấm **Nạp tiền** (1).',
  'topup.s2': 'Chọn phương thức (1), nhập số tiền (2), bấm **Tiếp tục thanh toán** (3). Trang thanh toán mở ngay trong ứng dụng và tự đóng khi xong.',
  'topup.s3': 'Thanh toán xong, tiền vào **Số dư khả dụng** (1). Các lần nạp, thanh toán, hoàn tiền nằm ở lịch sử giao dịch (2).',
  'find-lawyer.title': 'Tìm luật sư',
  'find-lawyer.summary':
      'Lọc luật sư theo lĩnh vực, khu vực, giá, đánh giá và xem hồ sơ.',
  'find-lawyer.s1': 'Mở tab **Luật sư**. Tìm theo tên hoặc bấm **Bộ lọc** để chọn lĩnh vực, khu vực, giá, đánh giá (1); chạm vào một luật sư (2) để xem hồ sơ.',
  'find-lawyer.s2': 'Hồ sơ cho thấy kinh nghiệm, lĩnh vực, các dịch vụ kèm giá (1) và đánh giá của khách trước. Mọi luật sư đều đã được kiểm tra chứng chỉ hành nghề.',
  'booking.title': 'Đặt lịch hẹn',
  'booking.summary': 'Chọn dịch vụ, giờ trống và thanh toán bằng ví; tiền được giữ trung gian tới khi tư vấn xong.',
  'booking.s1': 'Trên hồ sơ luật sư, bấm **Đặt lịch**. Chọn **Đặt lịch hẹn** (1) và dịch vụ (2).',
  'booking.s2': 'Kéo xuống, chọn ngày và giờ còn trống (1), rồi mô tả vấn đề để luật sư chuẩn bị.',
  'booking.s3': 'Bấm gửi yêu cầu, kiểm tra số dư ví ở bảng xác nhận rồi bấm **Xác nhận và thanh toán** (1).',
  'booking.s4': 'Lịch hẹn nằm ở tab **Lịch hẹn**, mục **Sắp tới** (1). Luật sư từ chối hoặc không nhận kịp thì bạn được hoàn 100% vào ví.',
  'instant.title': 'Tư vấn ngay',
  'instant.summary': 'Gặp ngay một luật sư đang trực tuyến, không cần đặt giờ.',
  'instant.s1': 'Ở tab **Luật sư**, chọn **Sẵn sàng tư vấn ngay** (1) để chỉ xem luật sư đang trực tuyến.',
  'instant.s2': 'Trên trang đặt lịch, chọn **Tư vấn ngay** (1), chọn dịch vụ, mô tả vấn đề rồi gửi. Luật sư nhận là phòng tư vấn mở ngay; từ chối hoặc hết giờ chờ thì bạn được hoàn tiền.',
  'during.title': 'Trong buổi tư vấn',
  'during.summary':
      'Nhắn tin, gửi tệp, tin nhắn thoại và gọi điện với luật sư.',
  'during.s1': 'Buổi đang diễn ra nằm ở tab **Lịch hẹn**, mục **Đang diễn ra** (1). Chạm vào để mở chi tiết.',
  'during.s2': 'Trong chi tiết lịch hẹn, bấm **Mở tin nhắn** (1) để vào phòng trò chuyện với luật sư.',
  'during.s3': 'Gõ tin nhắn, đính kèm tệp, chèn biểu tượng cảm xúc hoặc ghi âm tin nhắn thoại (1). Buổi tư vấn có gọi điện thì có thêm nút gọi thoại, gọi video ở đầu phòng.',
  'after.title': 'Sau buổi tư vấn',
  'after.summary':
      'Xem kết quả tư vấn, hóa đơn, đánh giá luật sư hoặc khiếu nại.',
  'after.s1': 'Luật sư nộp **Kết quả tư vấn** (tóm tắt, căn cứ pháp lý, khuyến nghị) thì buổi tư vấn hoàn thành (1). Xem lại ở mục **Đã qua**.',
  'after.s2': 'Thẻ **Hóa đơn** (1) có hóa đơn giá trị gia tăng cho số tiền bạn đã trả; chạm vào để xem, rồi bấm nút chia sẻ để lưu vào máy hoặc gửi đi. Bản PDF cũng được gửi vào email của bạn.',
  'after.s3': 'Đánh giá luật sư bằng số sao và nhận xét (1). Buổi tư vấn chưa như cam kết thì khiếu nại, yêu cầu hoàn tiền (2) trong thời hạn ghi trên trang.',
  'withdraw.title': 'Rút tiền về ngân hàng',
  'withdraw.summary': 'Rút số dư ví về tài khoản ngân hàng của bạn.',
  'withdraw.s1': 'Trong **Ví của tôi**, bấm **Rút tiền** (1).',
  'withdraw.s2': 'Chọn hoặc thêm tài khoản ngân hàng (1), nhập số tiền (2) rồi gửi yêu cầu. Nhập mã xác nhận 6 số gửi tới email để hoàn tất; tiền về ngân hàng sau khi quản trị viên duyệt.',
  'lawyer-signup.title': 'Đăng ký làm luật sư',
  'lawyer-signup.summary':
      'Tạo tài khoản luật sư, hoàn thiện hồ sơ hành nghề và gửi duyệt.',
  'lawyer-signup.s1': 'Ở màn đăng ký, chọn đăng ký tài khoản luật sư. Điền thông tin (1), tick ô đồng ý với các điều khoản và Quy định dành cho luật sư (2), rồi đăng ký và xác nhận email.',
  'lawyer-signup.s2': 'Đăng nhập, mở **Tài khoản** → **Hồ sơ hành nghề** (1): điền giới thiệu, kinh nghiệm, số chứng chỉ hành nghề, lĩnh vực, học vấn và nơi công tác.',
  'lawyer-signup.s3': 'Tải lên chứng chỉ hành nghề và thẻ luật sư (1), rồi gửi duyệt. Quản trị viên kiểm tra và báo kết quả qua thông báo.',
  'lawyer-services.title': 'Dịch vụ và lịch rảnh',
  'lawyer-services.summary':
      'Mở các gói tư vấn kèm giá và các khung giờ khách đặt được.',
  'lawyer-services.s1': 'Ở **Tài khoản** → **Dịch vụ tư vấn**, bấm thêm dịch vụ (1): tên, lĩnh vực, thời lượng, giá, nhắn tin hay gọi, cho phép đặt lịch và/hoặc tư vấn ngay.',
  'lawyer-services.s2': 'Ở **Tài khoản** → **Lịch rảnh**, chọn ngày (1) rồi mở khung giờ (2); có thể mở cùng lúc cho nhiều ngày.',
  'lawyer-consultations.title': 'Nhận và thực hiện tư vấn',
  'lawyer-consultations.summary':
      'Nhận yêu cầu, bật tư vấn ngay, trò chuyện và nộp kết quả.',
  'lawyer-consultations.s1': 'Tab **Lịch hẹn** có các mục **Yêu cầu mới**, **Sắp tới**, **Đang diễn ra**, **Đã qua** (1). Bật **Sẵn sàng tư vấn ngay** (2) để khách gửi yêu cầu tư vấn ngay cho bạn.',
  'lawyer-consultations.s2':
      'Mở một yêu cầu mới để **Nhận** hoặc **Từ chối** trước hạn trả lời (1).',
  'lawyer-consultations.s3': 'Buổi đang diễn ra: trò chuyện với khách qua tin nhắn, rồi điền và gửi **Kết quả tư vấn** (1) để hoàn thành buổi tư vấn.',
  'lawyer-earnings.title': 'Thu nhập và rút tiền',
  'lawyer-earnings.summary':
      'Theo dõi thu nhập từng buổi tư vấn và rút về ngân hàng.',
  'lawyer-earnings.s1': 'Tab **Thu nhập** cho thấy số tiền rút được, đang chờ đối soát (1) và thu nhập từng buổi tư vấn (2). Thu nhập về ví sau thời gian chờ khiếu nại.',
  'lawyer-earnings.s2': 'Ở **Rút tiền**, chọn tài khoản ngân hàng, nhập số tiền (1) và xác nhận bằng mã gửi qua email.',
};

const _en = {
  'account.title': 'Sign up and sign in',
  'account.summary': 'Create an account, confirm your email and sign in.',
  'account.s1': 'On the **Account** tab, tap **Sign up**. Fill in your name, email, phone, date of birth and password (1), tick the box agreeing to the Terms of use and the Privacy policy (2), then tap **Sign up** (3).',
  'account.s2': 'The app says **Check your email**. Open the confirmation email and tap **Confirm email**. No email? Look in Spam or send it again (1).',
  'account.s3': 'Once confirmed, sign in with your email and password (1). Forgot your password? Tap **Forgot password** (2).',
  'assistant.title': 'Ask the AI assistant',
  'assistant.summary': 'Ask legal questions, see the cited articles, keep and export the answers.',
  'assistant.s1': 'Open the **AI** tab (1). Type your question at the bottom (2); the paper clip attaches a file or a photo of a document for the AI to read (3).',
  'assistant.s2': 'Answers cite articles and clauses; tap a citation number (1) to open the source. Earlier conversations are under the history button at the top (2).',
  'assistant.s3': 'Under each answer (1): copy, view or download it as Word, and 👍 / 👎 to rate it.',
  'topup.title': 'Top up your wallet',
  'topup.summary':
      'Top up by bank transfer (PayOS) or MoMo to pay for consultations.',
  'topup.s1':
      'On the **Account** tab, open **My wallet** and tap **Top up** (1).',
  'topup.s2': 'Choose a method (1), enter the amount (2), tap **Continue to payment** (3). The payment page opens in the app and closes itself when done.',
  'topup.s3': 'Once paid, the money is in your **Available balance** (1). Top-ups, payments and refunds are in the transaction history (2).',
  'find-lawyer.title': 'Find a lawyer',
  'find-lawyer.summary': 'Filter lawyers by practice area, region, price and rating, and read their profiles.',
  'find-lawyer.s1': 'Open the **Lawyers** tab. Search by name or tap **Filters** for practice area, region, price and rating (1); tap a lawyer (2) to see the profile.',
  'find-lawyer.s2': "The profile shows experience, practice areas, the services with their prices (1) and earlier clients' reviews. Every lawyer's practising certificate has been checked.",
  'booking.title': 'Book a consultation',
  'booking.summary': 'Pick a service and a free time and pay from your wallet; the money is held until the consultation is done.',
  'booking.s1': "On the lawyer's profile, tap **Book**. Choose **Schedule** (1) and a service (2).",
  'booking.s2': 'Scroll down, pick a free day and time (1), then describe your problem so the lawyer can prepare.',
  'booking.s3': 'Send the request, check your wallet balance in the confirmation and tap **Confirm and pay** (1).',
  'booking.s4': 'The booking is on the **Bookings** tab, under **Upcoming** (1). If the lawyer declines or does not answer in time, you get 100% back.',
  'instant.title': 'Consult now',
  'instant.summary':
      'Talk to a lawyer who is online right now, without booking a time.',
  'instant.s1': 'On the **Lawyers** tab, choose **Available now** (1) to see only lawyers who are online.',
  'instant.s2': 'On the booking page, choose **Consult now** (1), a service, describe your problem and send. When the lawyer accepts, the consultation opens at once; otherwise you are refunded.',
  'during.title': 'During the consultation',
  'during.summary':
      'Message, send files and voice messages, and call your lawyer.',
  'during.s1': 'A running consultation is on the **Bookings** tab, under **In progress** (1). Tap it to open it.',
  'during.s2':
      'In the consultation, tap **Open messages** (1) to talk with the lawyer.',
  'during.s3': 'Type a message, attach a file, add an emoji or record a voice message (1). A consultation with calls also has voice and video call buttons at the top.',
  'after.title': 'After the consultation',
  'after.summary':
      'Read the outcome and the invoice, review the lawyer or file a dispute.',
  'after.s1': 'The consultation is complete when the lawyer sends the **Outcome** (summary, legal basis, recommendations) (1). Find it under **Past**.',
  'after.s2': 'The **Invoices** card (1) has the VAT invoice for what you paid; tap it to view it, then the share button saves or sends it. The PDF is also emailed to you.',
  'after.s3': 'Review the lawyer with stars and a comment (1). If the consultation was not as promised, dispute it and ask for a refund (2) before the deadline on the page.',
  'withdraw.title': 'Withdraw to your bank',
  'withdraw.summary': 'Move your wallet balance to your bank account.',
  'withdraw.s1': 'In **My wallet**, tap **Withdraw** (1).',
  'withdraw.s2': 'Pick or add a bank account (1), enter the amount (2) and send the request. Enter the 6-digit code emailed to you; the money reaches your bank once an admin approves it.',
  'lawyer-signup.title': 'Join as a lawyer',
  'lawyer-signup.summary': 'Create a lawyer account, complete your practice profile and submit it for review.',
  'lawyer-signup.s1': 'On the sign-up screen, choose to sign up as a lawyer. Fill in your details (1), tick the box agreeing to the terms and the rules for lawyers (2), then sign up and confirm your email.',
  'lawyer-signup.s2': 'Sign in and open **Account** → **Practice profile** (1): introduction, experience, practising certificate number, practice areas, education and workplace.',
  'lawyer-signup.s3': "Upload your practising certificate and lawyer's card (1), then submit for review. An admin checks it and tells you in a notification.",
  'lawyer-services.title': 'Services and free times',
  'lawyer-services.summary':
      'Offer consultation packages with prices and the times clients can book.',
  'lawyer-services.s1': 'In **Account** → **Consultation services**, add a service (1): name, practice area, duration, price, chat or call, and whether it can be booked and/or taken instantly.',
  'lawyer-services.s2': 'In **Account** → **Schedule**, pick days (1) and open time windows (2); several days can be opened at once.',
  'lawyer-consultations.title': 'Take and run consultations',
  'lawyer-consultations.summary': 'Accept requests, go available for instant consultations, talk and send the outcome.',
  'lawyer-consultations.s1': 'The **Bookings** tab has **New requests**, **Upcoming**, **In progress** and **Past** (1). Turn on **Available now** (2) so clients can ask you for an instant consultation.',
  'lawyer-consultations.s2': 'Open a new request to **Accept** or **Decline** it before the answer deadline (1).',
  'lawyer-consultations.s3': 'While it runs, talk with the client in messages, then fill in and send the **Outcome** (1) to complete it.',
  'lawyer-earnings.title': 'Earnings and withdrawals',
  'lawyer-earnings.summary':
      'Follow what each consultation earned you and withdraw to your bank.',
  'lawyer-earnings.s1': "The **Earnings** tab shows what you can withdraw, what is pending (1) and each consultation's earning (2). An earning reaches your wallet after the dispute window.",
  'lawyer-earnings.s2': 'In **Withdraw**, pick a bank account, enter the amount (1) and confirm with the code sent to your email.',
};
