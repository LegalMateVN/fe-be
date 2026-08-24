import { useEffect, useState } from "react";

// Trả về `value` nhưng trễ `delayMs`, chỉ cập nhật sau khi value ngừng đổi
// trong khoảng thời gian đó — dùng để hoãn lọc/gọi API theo ô tìm kiếm mà
// không làm chậm việc hiển thị ký tự người dùng đang gõ.
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}
