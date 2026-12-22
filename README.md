# Airumni

Ứng dụng web full-stack cho đội bóng rổ **Airumni**, tích hợp bộ **37 chỉ số đánh giá & tính OVR theo vị trí**, thẻ cầu thủ **lật 3D**, giải đấu nội bộ (**1v1, 2v2, 3v3, KOTC, 2v2 Cá nhân**) với **nhà vô địch, Bục Vinh Quang (2 bậc / 3 bậc) và Bảng Vàng Vô Địch (`/champions`)**, giao hữu đội ngoài (**5v5, 4v4, 3v3**), bảng điều khiển trận trực tiếp và trung tâm phân tích thống kê nâng cao (**TS%, eFG%, GmSc, USG%, PIE, +/-**).

---

## 1. Tính năng nổi bật

- **Giao diện, Theme & Đa ngôn ngữ:**
  - Mặc định **Dark Mode** phong cách tối obsidian/charcoal điểm nhấn vàng-cam (chuyển đổi Sáng/Tối lưu vào `localStorage`).
  - Song ngữ **Tiếng Việt / English** (`VI` / `EN`), toàn bộ chuỗi hiển thị lưu trong `client/src/i18n/vi.js` và `client/src/i18n/en.js`.
  - Header tối giản (chỉ gồm Logo **Airumni**, Sáng/Tối, `VI`/`EN`, Quản trị và Đăng xuất).
  - **Sidebar bên trái thu gọn được** từ `md` trở lên (`localStorage`), và **Bottom Navigation cuộn ngang** trên mobile (`< md`).
  - Toàn bộ dropdown dùng component `CustomSelect` tùy chỉnh (có tìm kiếm nhanh cho Archetype và Badge).
- **Đội hình, Thẻ cầu thủ & Đánh giá OVR:**
  - **Đội hình (`/roster`):** Chia 3 nhóm rõ ràng — **Official** (4 cầu thủ Core ghim đầu kèm nhãn `CORE` + 2 Official), **Unofficial**, và **Retired** (tông xám trung tính).
  - **Thẻ cầu thủ lật 3D (`/cards`):** Chạm vào bất kỳ vị trí nào trên mặt trước hoặc mặt sau để lật 3D xem trọn bộ 37 chỉ số và huy hiệu.
  - **Hồ sơ cầu thủ (`/players/:id`):** Biểu đồ Radar 6 trục, 7 nhóm chỉ số dạng Accordion, Huy hiệu, lịch sử biến động OVR, ma trận thống kê sự nghiệp theo 11 chế độ, độ ăn ý đồng đội và đối đầu trực tiếp (H2H).
  - **So sánh (`/compare`):** Chồng 2 biểu đồ Radar, đối chiếu đối xứng 37 chỉ số và thống kê thực chiến (tự chọn 2 cầu thủ, không chọn sẵn mặc định).
- **Giải đấu nội bộ (`/internal`), Bục Vinh Quang & Bảng Vàng Vô Địch (`/champions`):**
  - Đủ **5 chế độ nội bộ**: `1v1`, `2v2`, `3v3`, `KOTC` (`1v2_cutthroat` mặc định `rotate_next`, `1v1_queue` mặc định `stay_on_offense`, Rebound lên công ngay, Hoàn tác nhiều bước), và `2v2 Cá nhân` (tự sinh 3 trận đảo cặp 4 người, xếp hạng `Win% → PF − PA → PF`, tách riêng điểm đội gán khỏi điểm cá nhân).
  - Hỗ trợ **Đấu vòng tròn (`round_robin`)** và **Loại trực tiếp (`single_elim`)** với định vị nhánh chuẩn `bracketSlot` (xử lý chính xác các suất Bye cho 3, 5, 6, 7 đội mà không ghi đè đội Bye hay làm sai lịch các mode khác).
  - **Tự động vinh danh Nhà Vô Địch & Bục Vinh Quang (Podium):** Ngay khi giải kết thúc (tự động khi toàn bộ trận hoàn thành hoặc khi Admin bấm **Kết thúc giải**), hệ thống tự tính và lưu **Nhà Vô Địch** kèm **Bục Vinh Quang** (tự động hiển thị **2 bậc** nếu giải chỉ có 2 đội/người, hoặc **3 bậc** nếu từ 3 đội/người trở lên) ngay trong trang giải để xem lại trong lịch sử.
  - **Bảng Vàng Vô Địch (`/champions`):** Không gian vinh danh riêng liệt kê tất cả các nhà vô địch **chia theo từng thể loại (`1v1`, `2v2`, `3v3`, `KOTC`, `2v2 Cá nhân`)**, kèm bảng tổng sắp số cúp vô địch của từng cầu thủ và liên kết trực tiếp về lịch sử từng giải.
- **Giao hữu đội ngoài (`/friendlies`):**
  - Hỗ trợ **`5v5`, `4v4`, `3v3`**, thêm **khách mượn**, tùy chọn tính giờ / không tính giờ, lịch sử đối đầu theo tên từng đội bạn và lưới 5 thẻ thành tích cân đối trên mọi màn hình.
- **Bảng điều khiển trận trực tiếp (`/matches/:source/:id`):**
  - Nút gạt 1 chạm chuyển hệ điểm `1–2` ↔ `2–3`, đồng hồ tính giờ theo timestamp (`Date.now() - startedAt`) chống trôi giờ trên điện thoại.
  - Chấm điểm mượt mà không hiện popup làm nhảy giao diện khi bấm `+điểm` / `-điểm`, đồng thời cho phép **chạm trực tiếp vào số điểm để gõ nhanh tỉ số cuối** rồi bấm **Kết thúc trận**.
  - Box Score phân tầng chuẩn NBA (`Traditional` → `Shooting Splits` → `Hustle & Misc`).
- **Trung tâm Thống kê (`/stats`):**
  - Chuyển đổi `Tổng chỉ số` / `Trung bình` (`Mỗi trận`, `Mỗi 36 phút`, `Mỗi 100 lượt bóng`), đồng bộ URL query params.
  - Chia 11 chế độ (`mode=all` cho Toàn sự nghiệp, `all_internal`, `all_friendlies`, 5 mode nội bộ, `friendly_5v5`, `friendly_4v4`, `friendly_3v3`).
  - **Quy tắc lọc trận không đếm chỉ số cá nhân:** Các trận kết thúc chỉ nhập tỉ số (hoặc statline cá nhân toàn `0`) vẫn được tính vào **Bảng xếp hạng giải đấu** và **thành tích đội Giao hữu**, nhưng **không tính vào thống kê cầu thủ (kể cả `GP`)** để không làm sai lệch chỉ số trung bình.
  - Tính tỷ lệ từ **tổng tử số / tổng mẫu số**, chuẩn hóa `eqPTS` giữa hệ `1–2` và `2–3` cho `TS%`, và thay động số người trên sân `N = 1, 2, 3, 4, 5`.
- **Quản trị (`/admin`, bảo vệ bằng JWT):**
  - Đăng nhập Admin xong tự động chuyển về **Trang chủ / Dashboard (`/`)**.
  - Quản lý cầu thủ, upload Avatar từ máy (tự cắt vuông & nén JPEG `400×400` dạng base64 Data URL) **hoặc** dán link ảnh URL.
  - Bộ chỉnh 37 chỉ số với thanh trượt + xem trước OVR trực tiếp dùng chung `ovrEngine.js`, dropdown tìm kiếm Archetype & Badge, có xác nhận an toàn trước khi xóa dữ liệu.
  - Sẵn kiến trúc mở rộng **Claim Profile** (`role: 'player'`, `claimCode`, `claimStatus`, stub route trả `501 coming_soon`) và **gợi ý OVR từ thống kê**.

---

## 2. Cấu trúc Monorepo

```text
airumni/
├── client/                 # React + Vite + Tailwind CSS + Recharts + Lucide + i18n (VI/EN)
│   ├── src/
│   │   ├── api/            # Fetch wrapper gắn JWT Bearer token
│   │   ├── components/     # Layout (sidebar thu gọn), CustomSelect, ChampionPodium, PlayerCard2K,
│   │   │                   # MyTeamCard2K, RadarChart6Axis, PointSystemSwitch,
│   │   │                   # ProgressiveBoxScoreEditor, FormulaTooltip
│   │   ├── context/        # ThemeContext (Dark/Light), LanguageContext (VI/EN), AuthContext
│   │   ├── hooks/          # useMatchTimer.js (đồng hồ dựa trên timestamp)
│   │   ├── i18n/           # Từ điển song ngữ vi.js & en.js
│   │   ├── pages/          # Home, Roster, PlayerCards, PlayerProfile, Compare, Stats,
│   │   │                   # Internal, TournamentDetail, Champions, Friendlies,
│   │   │                   # MatchDetailAndLive, Admin
│   │   └── utils/          # ovrEngine.js (dùng chung công thức OVR), nba2kCatalog.js (Archetypes & Badges)
│   ├── vercel.json         # SPA rewrites chống lỗi 404 khi F5 trên Vercel
│   └── .env.example
├── server/                 # Node.js + Express + Mongoose + JWT + bcryptjs + Zod
│   ├── src/
│   │   ├── middleware/     # JWT Auth, Admin Guard, Claim Profile v2 Guard, Error Handler
│   │   ├── models/         # User, Player (37 attrs), Tournament (awards + podium),
│   │   │                   # Match (bracketSlot), FriendlyMatch, boxScoreSchema
│   │   ├── routes/         # auth, players, tournaments (+ /champions), matches, friendlies, stats
│   │   ├── services/       # ovrEngine.js, statsService.js, kotcAndScheduleService.js, timerService.js
│   │   ├── validators/     # Zod schemas
│   │   ├── index.js        # Express entry point (DNS SRV fallback, không lộ MONGO_URI)
│   │   └── seed.js         # Seed 1 Admin + 8 cầu thủ Airumni ở trạng thái TBE
│   └── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## 3. Yêu cầu hệ thống & Cấu hình MongoDB

- **Node.js:** `>= 18.x` (khuyến nghị `20.x` hoặc `22+`).
- **MongoDB:**
  1. **MongoDB Local (Community Server):** mặc định `mongodb://127.0.0.1:27017/airumni`.
  2. **MongoDB Atlas (Cloud miễn phí):** tạo cluster M0 tại [mongodb.com/atlas](https://www.mongodb.com/atlas), tạo Database User, mở Network Access và lấy chuỗi kết nối dạng `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/airumni?retryWrites=true&w=majority`.

---

## 4. Cài đặt & Chạy Local

### Bước 1: Cài đặt thư viện
Từ thư mục gốc:
```bash
npm run install:all
```

### Bước 2: Tạo file `.env` từ `.env.example`

**Tại `/server/.env`** (theo [server/.env.example](server/.env.example)):
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/airumni
JWT_SECRET=chuoi_bi_mat_ngau_nhien_dai_it_nhat_32_ky_tu
ADMIN_EMAIL=admin@airumni.club
ADMIN_PASSWORD=MatKhauAdminCuaBan
CLIENT_URL=http://localhost:5173
```
*(Gợi ý sinh `JWT_SECRET`: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.)*

**Tại `/client/.env`** (theo [client/.env.example](client/.env.example)):
```env
VITE_API_URL=http://localhost:5000/api
```
*(Nếu trên Windows có tiến trình khác chiếm IPv6 `::5000`, có thể dùng `VITE_API_URL=http://127.0.0.1:5000/api`.)*

### Bước 3: Chạy Seed dữ liệu (`seed.js`)
Tạo / cập nhật tài khoản Admin (lấy từ `server/.env`) và khởi tạo **8 cầu thủ Airumni** (`4 core`, `2 official`, `1 unofficial`, `1 retired`, thông tin phụ để trống và toàn bộ 37 chỉ số ở trạng thái **`TBE`**; tự động bỏ qua nếu collection `players` đã có dữ liệu để tránh trùng):

```bash
npm run seed
```
*(Để đặt lại toàn bộ danh sách cầu thủ về trạng thái seed ban đầu: `cd server && npm run seed:reset`.)*

### Bước 4: Khởi động Backend & Frontend
Mở 2 terminal ở thư mục gốc:

- **Backend (cổng `5000`):**
  ```bash
  npm run dev:server
  ```
- **Frontend (cổng `5173`):**
  ```bash
  npm run dev:client
  ```

Truy cập `http://localhost:5173` và bấm nút **Quản trị** ở góc phải Header để đăng nhập.

---

## 5. Ghi chú API & Bảo mật

- **All-Time Leaderboard:** Tham số query đúng trên `/api/stats/leaderboard` cho toàn sự nghiệp là **`mode=all`**. Các chế độ khác: `all_internal`, `all_friendlies`, `1v1`, `2v2`, `3v3`, `kotc`, `2v2_individual`, `friendly_5v5`, `friendly_4v4`, `friendly_3v3`.
- **Hall of Champions API:** `GET /api/tournaments/champions` trả về danh sách các giải đã hoàn tất có nhà vô địch, nhóm sẵn theo từng thể loại (`byFormat`) cùng bảng đếm số danh hiệu của từng cầu thủ (`playerTitles`).
- **Avatar Upload:** Ảnh tải từ máy ở `/admin` được cắt vuông/nén JPEG `400×400` phía trình duyệt và lưu dạng base64 Data URL trực tiếp trong MongoDB (`express.json({ limit: '5mb' })`).
- **Xác thực & Biến môi trường:** Tất cả các route ghi/sửa/xóa dữ liệu (trừ `POST /api/auth/login` và stub `POST /api/auth/claim-profile`) đều yêu cầu JWT hợp lệ của Admin (trả `401` nếu thiếu hoặc sai token). File `.gitignore` đã chặn toàn bộ `.env`, `.env.*`, `node_modules/` và `dist/` — tuyệt đối không commit `server/.env` hoặc chia sẻ chuỗi `MONGO_URI` / `JWT_SECRET`.

---

## 6. Deploy lên Production (Render + Vercel)

1. **Database:** Dùng **MongoDB Atlas** (`MONGO_URI`).
2. **Backend (`/server` — Render):**
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Biến môi trường: `PORT` (Render tự cấp), `MONGO_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLIENT_URL` (domain chính thức của Frontend, vd `https://airumni.vercel.app`, hỗ trợ nhiều origin cách nhau dấu phẩy).
   - Sau lần deploy đầu, chạy `npm run seed` một lần để khởi tạo Admin và 8 cầu thủ `TBE` trên DB production.
3. **Frontend (`/client` — Vercel):**
   - Root Directory: `client`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Biến môi trường: **`VITE_API_URL=https://<app-render>.onrender.com/api`** (bắt buộc có đuôi `/api`).
   - **SPA Routing:** Đã có sẵn [client/vercel.json](client/vercel.json) tự động rewrite mọi route con (`/roster`, `/cards`, `/champions`, `/stats`, `/internal`, `/friendlies`, `/compare`, `/admin`, ...) về `/index.html` để chống lỗi 404 khi F5.
