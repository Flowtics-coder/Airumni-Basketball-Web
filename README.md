# Airumni

Ứng dụng web full-stack quản lý đội hình phong cách **NBA 2K (37 chỉ số)**, giải đấu nội bộ (**1v1, 2v2, 3v3, KOTC, 2v2 Individual**), giao hữu đội ngoài (**5v5, 3v3**) và trung tâm phân tích thống kê nâng cao (**TS%, eFG%, GmSc, USG%, PIE, +/-**) cho đội bóng rổ **Airumni**.

---

## 1. Cấu trúc Monorepo

```text
airumni/
├── client/                 # React + Vite + Tailwind CSS + Recharts + Lucide + i18n (EN/VI)
│   ├── src/
│   │   ├── api/            # Fetch wrapper gắn JWT Bearer token
│   │   ├── components/     # Layout Mobile-First, PlayerCard2K, RadarChart6Axis, BoxScore...
│   │   ├── context/        # ThemeContext (Dark/Light), LanguageContext (VI/EN), AuthContext
│   │   ├── hooks/          # useMatchTimer.js (đồng hồ dựa trên timestamp không trôi giờ)
│   │   ├── i18n/           # Từ điển song ngữ en.js & vi.js + công thức tooltip
│   │   ├── pages/          # Home, Roster, Profile, Compare, Stats, Internal, Friendlies, Live, Admin
│   │   └── utils/          # ovrEngine.js dùng chung công thức OVR với server
│   └── .env.example
├── server/                 # Node.js + Express + Mongoose + JWT + bcryptjs + Zod
│   ├── src/
│   │   ├── middleware/     # JWT Auth, Admin Guard, Claim Profile v2 Guard, Error Handler
│   │   ├── models/         # User, Player (37 attrs), Tournament, Match, FriendlyMatch, boxScoreSchema
│   │   ├── routes/         # auth, players, tournaments, matches, friendlies, stats
│   │   ├── services/       # ovrEngine.js, statsService.js, kotcAndScheduleService.js, timerService.js
│   │   ├── validators/     # Zod schemas
│   │   ├── index.js        # Express entry point
│   │   └── seed.js         # Seed 1 Admin + 9 cầu thủ Airumni ở trạng thái TBE
│   └── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## 2. Yêu cầu hệ thống & Cấu hình MongoDB

- **Node.js:** `>= 18.x` (khuyến nghị `20.x` hoặc `22+`).
- **MongoDB:** Chọn 1 trong 2 cách:
  1. **MongoDB Local (Community Server):** Cài MongoDB trên máy, mặc định chạy ở `mongodb://127.0.0.1:27017/airumni`.
  2. **MongoDB Atlas (Cloud miễn phí):**
     - Tạo cluster M0 miễn phí tại [mongodb.com/atlas](https://www.mongodb.com/atlas).
     - Tạo Database User + mở Network Access (`0.0.0.0/0` khi dev/deploy hoặc IP máy bạn).
     - Copy chuỗi kết nối dạng `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/airumni?retryWrites=true&w=majority` dán vào `MONGO_URI`.

---

## 3. Cài đặt & Chạy trên máy cá nhân (Local Development)

### Bước 1: Cài đặt thư viện
Từ thư mục gốc dự án:
```bash
npm run install:all
```
*(Hoặc chạy riêng `cd server && npm install` và `cd client && npm install`).*

### Bước 2: Tạo file `.env` từ `.env.example`

**Tại thư mục `/server`:** tạo file `server/.env` dựa theo `server/.env.example`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/airumni
JWT_SECRET=hay_doi_chuoi_bi_mat_ngau_nhien_dai_it_nhat_32_ky_tu
ADMIN_EMAIL=admin@airumni.club
ADMIN_PASSWORD=MatKhauAdminManh123!
CLIENT_URL=http://localhost:5173
```

**Tại thư mục `/client`:** tạo file `client/.env` dựa theo `client/.env.example`:
```env
VITE_API_URL=http://localhost:5000/api
```

### Bước 3: Chạy script Seed dữ liệu mẫu (`seed.js`)
Khởi tạo tài khoản Admin (lấy từ `server/.env`) và **9 cầu thủ mẫu của Airumni** (`4 core`, `2 official`, `2 unofficial`, `1 retired` — toàn bộ 37 chỉ số NBA 2K khởi tạo `null` / `isEvaluated: false` hiển thị **`TBE`**):

```bash
npm run seed
```
*(Nếu muốn reset lại danh sách 9 cầu thủ về trạng thái ban đầu: `cd server && npm run seed:reset`).*

### Bước 4: Khởi động Backend & Frontend
Mở 2 cửa sổ terminal từ thư mục gốc:

- **Terminal 1 (Backend API — cổng `5000`):**
  ```bash
  npm run dev:server
  ```
- **Terminal 2 (Frontend Vite — cổng `5173`):**
  ```bash
  npm run dev:client
  ```

Mở trình duyệt tại `http://localhost:5173`. Bấm biểu tượng **Ổ khóa (Admin)** trên góc phải Header để đăng nhập bằng `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

---

## 4. Khởi tạo Git & Đẩy lên GitHub trống an toàn

File `.gitignore` ở thư mục gốc đã loại bỏ hoàn toàn `node_modules/`, mọi file `.env` (chỉ giữ `.env.example`) và `dist/`. Khi bạn tạo một repository trống trên GitHub:

```bash
git init
git status
# Kiểm tra chắc chắn KHÔNG có server/.env hay client/.env trong danh sách staged
git add .
git commit -m "feat: initial Airumni full-stack basketball platform"
git branch -M main
git remote add origin https://github.com/<username>/<ten-repo>.git
git push -u origin main
```

---

## 5. Lưu ý khi Deploy lên môi trường Production

1. **Database (MongoDB Atlas):** Dùng connection string `MONGO_URI` trên Atlas.
2. **Backend (`/server` — Render / Railway / Fly.io / VPS):**
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Thiết lập đầy đủ biến môi trường: `PORT`, `MONGO_URI`, `JWT_SECRET` (chuỗi ngẫu nhiên mạnh), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, và `CLIENT_URL` (trỏ tới domain chính thức của Frontend, vd `https://airumni.vercel.app`).
   - Sau khi deploy lần đầu, chạy `npm run seed` trong Shell của host (hoặc chạy từ máy local trỏ `MONGO_URI` lên Atlas một lần) để tạo tài khoản Admin và 9 cầu thủ `TBE`.
3. **Frontend (`/client` — Vercel / Netlify / Cloudflare Pages):**
   - Root Directory: `client`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Environment Variable: `VITE_API_URL=https://<ten-backend-cua-ban>.onrender.com/api`
   - **SPA Routing:** Cấu hình rewrite toàn bộ đường dẫn `/*` về `/index.html` để khi F5 ở các trang `/roster`, `/stats`, `/internal`, `/compare`, `/admin` React Router hoạt động mượt mà (nếu dùng Vercel có thể thêm `vercel.json` với `rewrites: [{ "source": "/(.*)", "destination": "/index.html" }]`).
