export interface PythonSample {
  id: string;
  filename: string;
  title: string;
  level: string;
  code: string;
}

export interface HtmlSample {
  id: string;
  title: string;
  topic: string;
  code: string;
}

export const PYTHON_SAMPLES: PythonSample[] = [
  {
    id: 'hello',
    filename: 'Bai1.py',
    title: '1. Chương trình Xin chào & Nhập tên',
    level: 'Cơ bản',
    code: `# Bài 1: Làm quen với lệnh print() và input()
ten = input("Nhập họ và tên của bạn: ")
lop = input("Bạn học lớp nào? ")
print("Xin chào", ten, "- học sinh lớp", lop + "!")
`,
  },
  {
    id: 'sum',
    filename: 'TinhTong.py',
    title: '2. Tính tổng và trung bình cộng hai số',
    level: 'Biến & Phép toán',
    code: `# Bài 2: Tính tổng và trung bình cộng
a = float(input("Nhập số thứ nhất a = "))
b = float(input("Nhập số thứ hai b = "))

tong = a + b
tbc = tong / 2

print("Tổng hai số là:", tong)
print("Trung bình cộng là:", tbc)
`,
  },
  {
    id: 'even-odd',
    filename: 'ChanLe.py',
    title: '3. Kiểm tra số chẵn lẻ (Câu lệnh rẽ nhánh if)',
    level: 'Cấu trúc rẽ nhánh',
    code: `# Bài 3: Kiểm tra một số nguyên là chẵn hay lẻ
n = int(input("Nhập một số nguyên n: "))

if n % 2 == 0:
    print(n, "là số chẵn.")
else:
    print(n, "là số lẻ.")
`,
  },
  {
    id: 'multiplication',
    filename: 'BangCuuChuong.py',
    title: '4. In bảng cửu chương (Vòng lặp for)',
    level: 'Vòng lặp',
    code: `# Bài 4: In bảng cửu chương của số k
k = int(input("Bạn muốn xem bảng cửu chương mấy? "))
print("--- BẢNG CỬU CHƯƠNG", k, "---")
for i in range(1, 11):
    print(f"{k} x {i:2d} = {k * i}")
`,
  },
  {
    id: 'prime',
    filename: 'SoNguyenTo.py',
    title: '5. Kiểm tra số nguyên tố (Hàm def)',
    level: 'Hàm & Danh sách',
    code: `# Bài 5: Viết hàm kiểm tra số nguyên tố
def la_so_nguyen_to(n):
    if n < 2:
        return False
    for i in range(2, int(n ** 0.5) + 1):
        if n % i == 0:
            return False
    return True

n = int(input("Nhập số nguyên dương n: "))
if la_so_nguyen_to(n):
    print(n, "là số nguyên tố!")
else:
    print(n, "không phải là số nguyên tố.")

# Liệt kê các số nguyên tố nhỏ hơn hoặc bằng 30
ds = [x for x in range(2, 31) if la_so_nguyen_to(x)]
print("Các số nguyên tố <= 30:", ds)
`,
  },
];

export const HTML_SAMPLES: HtmlSample[] = [
  {
    id: 'intro',
    title: '1. Trang web giới thiệu bản thân',
    topic: 'Thẻ tiêu đề, đoạn văn & danh sách',
    code: `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <title>Giới thiệu bản thân</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      background-color: #f0f7ff;
      color: #1e293b;
      max-width: 720px;
      margin: 40px auto;
      padding: 24px;
    }
    .card {
      background: white;
      padding: 28px;
      border-radius: 12px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
    }
    h1 {
      color: #0369a1;
      margin-top: 0;
    }
    h2 {
      color: #0f766e;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 6px;
    }
    ul {
      line-height: 1.8;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>Xin chào! Mình là Minh Anh</h1>
    <p>Học sinh lớp <strong>12A1</strong> — Trường THPT Chu Văn An.</p>

    <h2>Sở thích của mình</h2>
    <ul>
      <li>Lập trình Python và thiết kế trang web HTML</li>
      <li>Đọc sách khoa học và giải toán tư duy</li>
      <li>Chơi cầu lông cùng các bạn cuối tuần</li>
    </ul>

    <h2>Mục tiêu năm học này</h2>
    <p>Hoàn thành dự án <em>Báo tường điện tử</em> bằng HTML và CSS thật đẹp!</p>
  </div>
</body>
</html>`,
  },
  {
    id: 'timetable',
    title: '2. Thời khóa biểu (Thẻ Table & CSS)',
    topic: 'Bảng biểu & định dạng CSS',
    code: `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <title>Thời khóa biểu lớp 12A</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      padding: 32px;
      background: #f8fafc;
    }
    h1 {
      text-align: center;
      color: #1d4ed8;
    }
    table {
      width: 100%;
      max-width: 700px;
      margin: 20px auto;
      border-collapse: collapse;
      background: white;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 12px;
      text-align: center;
    }
    th {
      background-color: #1d4ed8;
      color: white;
    }
    tr:nth-child(even) {
      background-color: #f1f5f9;
    }
  </style>
</head>
<body>
  <h1>THỜI KHÓA BIỂU BUỔI SÁNG</h1>
  <table>
    <tr>
      <th>Tiết</th>
      <th>Thứ Hai</th>
      <th>Thứ Ba</th>
      <th>Thứ Tư</th>
      <th>Thứ Năm</th>
      <th>Thứ Sáu</th>
    </tr>
    <tr>
      <td><strong>Tiết 1</strong></td>
      <td>Chào cờ</td>
      <td>Toán</td>
      <td>Ngữ văn</td>
      <td>Vật lí</td>
      <td>Tin học</td>
    </tr>
    <tr>
      <td><strong>Tiết 2</strong></td>
      <td>Toán</td>
      <td>Tiếng Anh</td>
      <td>Ngữ văn</td>
      <td>Hóa học</td>
      <td>Tin học</td>
    </tr>
    <tr>
      <td><strong>Tiết 3</strong></td>
      <td>Lịch sử</td>
      <td>Tin học</td>
      <td>Toán</td>
      <td>Tiếng Anh</td>
      <td>Sinh học</td>
    </tr>
  </table>
</body>
</html>`,
  },
  {
    id: 'form',
    title: '3. Biểu mẫu đăng ký Câu lạc bộ',
    topic: 'Thẻ Form, Input & Button',
    code: `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <title>Đăng ký CLB Tin học</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      background: #eef2ff;
      padding: 32px;
    }
    form {
      max-width: 460px;
      margin: 0 auto;
      background: white;
      padding: 24px;
      border-radius: 10px;
      border: 1px solid #c7d2fe;
    }
    h2 {
      margin-top: 0;
      color: #3730a3;
    }
    label {
      display: block;
      margin-top: 14px;
      font-weight: bold;
      color: #334155;
    }
    input[type="text"], select, textarea {
      width: 100%;
      padding: 8px 10px;
      margin-top: 6px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      box-sizing: border-box;
    }
    button {
      margin-top: 18px;
      width: 100%;
      padding: 10px;
      background: #4338ca;
      color: white;
      border: none;
      border-radius: 6px;
      font-size: 15px;
      cursor: pointer;
    }
    button:hover {
      background: #3730a3;
    }
  </style>
</head>
<body>
  <form onsubmit="event.preventDefault(); alert('Đã ghi nhận đăng ký của ' + document.getElementById('name').value + '!');">
    <h2>Đăng ký Câu lạc bộ Tin học</h2>

    <label for="name">Họ và tên:</label>
    <input type="text" id="name" placeholder="Ví dụ: Nguyễn Văn An" required>

    <label for="grade">Khối lớp:</label>
    <select id="grade">
      <option>Khối 10</option>
      <option>Khối 11</option>
      <option>Khối 12</option>
    </select>

    <label>Mảng yêu thích:</label>
    <input type="radio" name="track" value="python" checked> Lập trình Python
    <input type="radio" name="track" value="web"> Thiết kế Web HTML/CSS

    <label for="note">Giới thiệu ngắn:</label>
    <textarea id="note" rows="3" placeholder="Lý do bạn muốn tham gia..."></textarea>

    <button type="submit">Gửi đăng ký</button>
  </form>
</body>
</html>`,
  },
  {
    id: 'blank',
    title: '4. Trang HTML5 trống (Bắt đầu mới)',
    topic: 'Khung chuẩn HTML5',
    code: `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <title>Trang web của em</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      padding: 24px;
    }
  </style>
</head>
<body>
  <h1>Xin chào HTML!</h1>
  <p>Hãy bắt đầu viết mã HTML của bạn ở đây.</p>
</body>
</html>`,
  },
];
