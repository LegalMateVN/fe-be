// Decode phần payload của JWT (base64url JSON) để đọc claim `exp` phía
// client, không cần verify chữ ký — chỉ dùng để tránh render UI cần đăng
// nhập với token đã hết hạn sẵn từ trước (server vẫn là nơi verify thật).
export function isTokenExpired(token: string): boolean {
  try {
    const payloadSegment = token.split(".")[1];
    const base64 = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64)) as { exp?: number };

    if (typeof payload.exp !== "number") return false;

    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}
