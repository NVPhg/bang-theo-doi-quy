# Bảng theo dõi quỹ 500 triệu

Trang theo dõi bài quỹ mô phỏng của một nhóm sinh viên. Trong phiên, trang tự lấy giá từ VNDirect mỗi phút.

Đây là bài mô phỏng, không phải tín hiệu mua bán hay lời khuyên cho tiền thật.

## Trang gồm những gì

| Phần | Ở đâu |
|---|---|
| Rủi ro, CAPM cả danh mục, giá trong phiên | `tinh.js`, `song.js`, `data/` (Phương) |
| Lọc theo khung, tách lãi lỗ, theo dõi tháng, kiểm tra lệnh | `khung.js` (Hưng) |
| Tự làm mới số nền (MA20, 20 và 60 phiên, thanh khoản) mỗi ngày | `nen.js` (Hưng) |
| Kết quả backtest, chạy một lần ngày 29/12/2026 | `data/backtest.json` (Hưng) |
| Lãi quý 3 và ngành của mã từ HNX sang, số nền dự phòng | `data/khung.json` (Hưng) |

Lệnh đọc từ `data/lenh.csv` ở repo của nhóm, lệnh mới phải có ở đó thì trang mới tính.

Thiếu một trong hai file `data/khung.json`, `data/backtest.json` hoặc VNDirect không trả số nền thì các tờ cũ vẫn chạy bình thường.
