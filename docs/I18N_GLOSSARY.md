# Bảng Thuật Ngữ & Quy Chuẩn Song Ngữ (I18n Glossary & Style Guide) — Light Stage

Tài liệu này xác định các quy tắc quốc tế hóa (i18n), danh mục thuật ngữ giữ nguyên và quy chuẩn biên soạn nội dung (copywriting) cho hai ngôn ngữ: **Tiếng Việt (`vi`)** và **English (`en`)** trong ứng dụng điều phối sân khấu Light Stage.

---

## 1. Nguyên Tắc Cốt Lõi (Core Principles)

1. **Một màn hình = Một ngôn ngữ (Single Language Per Screen)**
   - Tuyệt đối **cấm** phong cách song ngữ trong ngoặc đơn: ví dụ `"Nhập file (Import CSV)"`, `"Mở file (Open Project)"`, `"Dự án mới (New Show)"`, `"Trợ giúp & Phím tắt (Help)"`.
   - Khi người dùng chọn `Tiếng Việt`, toàn bộ UI hiển thị tiếng Việt chuẩn mực (trừ các thuật ngữ nghề bất biến).
   - Khi người dùng chọn `English`, toàn bộ UI hiển thị tiếng Anh chuẩn mực.

2. **Tự xưng ngôn ngữ bản địa (Endonym Display)**
   - Tên của mỗi ngôn ngữ trong menu chọn/chuyển đổi luôn được hiển thị bằng chính ngôn ngữ đó:
     - `Tiếng Việt` (không viết "Vietnamese" trong giao diện tiếng Anh khi chọn ngôn ngữ).
     - `English` (không viết "Tiếng Anh" trong giao diện tiếng Việt khi chọn ngôn ngữ).

3. **Bảo toàn dữ liệu người dùng (Preserve User Data)**
   - Hệ thống i18n chỉ dịch các chuỗi hệ thống (nhãn, nút bấm, hướng dẫn, thông báo lỗi, tooltip, tiêu đề bảng/cột).
   - Dữ liệu do người dùng nhập hoặc import (tên cue, mô tả cảnh diễn, ghi chú đạo diễn/MC, lời thoại) được giữ nguyên vẹn 100%.

4. **Quy chuẩn số nhiều (Pluralization Rules)**
   - **Tiếng Việt**: Không biến đổi danh từ số nhiều (ví dụ: `1 màn hình`, `3 màn hình`; `1 đèn`, `12 đèn`).
   - **Tiếng Anh**: Biến đổi hình thái đúng chuẩn ngữ pháp (`1 screen`, `3 screens`; `1 fixture`, `12 fixtures`). Tuyệt đối loại bỏ lỗi tồn đọng như `"1 screens"`.

5. **Định dạng số, ngày giờ và thời gian (Formatting)**
   - Thời gian thực (Wall Clock / Date): Sử dụng `Intl.DateTimeFormat` theo locale (`vi-VN` cho Tiếng Việt, `en-US` cho English).
   - Định dạng số thập phân / phân cách nghìn: Dùng `Intl.NumberFormat`.
   - Timecode sân khấu (`MM:SS`, `HH:MM:SS`, `+00:15`): Giữ định dạng kỹ thuật đồng nhất trên cả hai ngôn ngữ.

---

## 2. Thuật Ngữ Nghề Sân Khấu Bất Biến (Universal Untranslated Terms)

Các thuật ngữ sau đây là tiêu chuẩn quốc tế trong ngành tổ chức sự kiện, biểu diễn trực tiếp và điều phối show-calling. Chúng **giữ nguyên không dịch** ở cả giao diện Tiếng Việt lẫn English:

| Thuật ngữ | Ý nghĩa kỹ thuật | Quy ước viết hoa |
| :--- | :--- | :--- |
| **Cue** | Điểm mốc lệnh điều phối trong kịch bản | `Cue` / `cue` |
| **GO** | Lệnh thực thi cue ngay lập tức | Viết hoa toàn bộ: `GO` |
| **Standby** | Lệnh sẵn sàng chuẩn bị cho cue kế tiếp | `Standby` |
| **Hold** | Lệnh tạm dừng đồng hồ / giữ trạng thái | `Hold` |
| **LX** | Phân hệ Ánh sáng (Lighting) | Viết hoa: `LX` |
| **VX** | Phân hệ Màn hình LED / Visual (Visual Effects) | Viết hoa: `VX` |
| **SQ** | Phân hệ Âm thanh / Tiếng động (Sound / Audio Cue) | Viết hoa: `SQ` |
| **ST** | Phân hệ Diễn viên / Sân khấu (Stage / Talent / Action) | Viết hoa: `ST` |
| **FOH** | Vị trí bàn điều khiển trước sân khấu (Front of House) | Viết hoa: `FOH` |
| **Top-Down** | Góc nhìn từ trên xuống sân khấu ảo | `Top-Down` |
| **Backstage** | Khu vực hậu trường / sau cánh gà | `Backstage` |
| **Blackout** | Tắt toàn bộ ánh sáng sân khấu | `Blackout` |
| **Haze** | Hiệu ứng khói mờ để hiện chùm sáng | `Haze` |
| **Delta** | Chênh lệch thời gian thực tế so với kịch bản | `Delta` (hoặc `Δ`) |

### 2b. Thuật ngữ kỹ thuật hiển thị giữ nguyên (Technical Terms)

Các nhãn kỹ thuật dưới đây **không dịch** ở cả hai ngôn ngữ (đã chốt trong test song ngữ 20.5). Chúng không phải câu tiếng Anh bị sót:

| Nhóm | Thuật ngữ |
| :--- | :--- |
| Khung nhìn | `Rundown`, `Dual View`, `Timeline Tracks`, `Stage 3D`, `Master View`, `Inspector` |
| Rig / thiết bị | `Rig`, `Stage Rig Configuration`, `Fixture`, `Truss`, `Preset`, `Outputs` |
| Màu / hình ảnh | `Kelvin`, `Hex`, `Gamut`, `Layer`, `Loop`, `Clip`, `Fade`, `Slide`, `Overlay` |
| Trạng thái cue | `GO`, `STBY`, `Standby`, `HOLD`, `SKIP` (bản dịch `COMPLETED` → `HOÀN TẤT`, `PENDING` → `CHỜ`) |
| Phím / thiết bị | `Space`, `Enter`, `Escape`, `Ctrl`, `Alt`, `Shift`, `F1`–`F4` |

---

## 3. Bảng Đối Chiếu Thuật Ngữ Hệ Thống (System Terminology Mapping)

| Ngữ cảnh / Khái niệm | Tiếng Việt (`vi`) | English (`en`) |
| :--- | :--- | :--- |
| Rundown / Cue sheet | Kịch bản điều phối | Rundown |
| Master Rundown | Kịch bản tổng | Master Rundown |
| Timeline Tracks | Dòng thời gian | Timeline Tracks |
| Virtual Stage 2D/3D | Sân khấu ảo | Virtual Stage |
| Stage Confidence Clock | Đồng hồ sân khấu | Stage Confidence Clock |
| Wall Clock | Đồng hồ thực | Wall Clock |
| Elapsed Time | Thời gian đã trôi | Elapsed Time |
| Remaining Time | Thời gian còn lại | Remaining Time |
| Target Time | Giờ mục tiêu | Target Time |
| Overrun | Quá giờ | Overrun |
| Operator Lock | Khóa vận hành | Operator Lock |
| New Project | Dự án mới | New Project |
| Open Project | Mở dự án | Open Project |
| Save Project | Lưu dự án | Save Project |
| Import CSV / TSV | Nhập kịch bản | Import Rundown |
| Export & Print | Xuất tệp & In ấn | Export & Print |
| Help & Shortcuts | Trợ giúp & Phím tắt | Help & Shortcuts |
| Language | Ngôn ngữ | Language |
| Audio Alerts / Mute | Âm thanh cảnh báo / Tắt âm | Audio Alerts / Mute |
| Fixture / Rig | Thiết bị đèn / Giàn đèn | Fixtures / Lighting Rig |
| LED Screen | Màn hình LED | LED Screen |
| Truss | Khung giàn truss | Truss |
| Beam Cones | Chùm sáng | Beam Cones |
| Lee / Rosco Gels | Bộ lọc màu Lee / Rosco | Lee / Rosco Gels |
| Kelvin Temperature | Nhiệt độ màu Kelvin | Kelvin Temperature |

---

## 4. Tuyên Bố Phạm Vi Ranh Giới (Scope Footnote)

Mọi vị trí hiển thị mô tả ranh giới kỹ thuật của Light Stage (như trong `WelcomeModal`, `HelpModal`, chân trang) phải được dịch tương đương chính xác:

- **Tiếng Việt**:
  > *"Light Stage là công cụ rundown, gọi cue và preview. Chưa xuất DMX / sACN / Art-Net / OSC / MIDI và chưa đọc trực tiếp file .xlsx (hãy xuất CSV/TSV hoặc dán bảng từ Excel/Sheets)."*

- **English**:
  > *"Light Stage is a rundown, cue-calling, and stage preview tool. DMX / sACN / Art-Net / OSC / MIDI output is not yet supported, and direct .xlsx reading is not supported (please export CSV/TSV or paste from Excel/Sheets)."*
