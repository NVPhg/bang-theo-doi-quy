// Phần model của Hưng, viết lại từ bảng Google Sheet: lọc theo khung, tách lãi lỗ, theo dõi tháng.
// Mỗi hàm chỉ nhận số và trả số, không đụng tới giao diện. Bổ sung cho tinh.js, không thay hàm nào ở đó.
(function (goc) {
  const tong = v => v.reduce((s, x) => s + x, 0), tb = v => tong(v) / v.length;
  const co = x => x !== undefined && x !== null && x !== "";
  const loiSuat = g => g.slice(1).map((x, i) => x / g[i] - 1);
  const lech = a => { const m = tb(a); return Math.sqrt(tb(a.map(x => (x - m) ** 2))); };
  function beta(r, m) { const a = tb(r), b = tb(m); return tong(r.map((x, i) => (x - a) * (m[i] - b))) / tong(m.map(y => (y - b) ** 2)); }
  const soNgay = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
  const tronBuoc = v => Math.round(v * 1e4) / 1e4;
  // [tổng 19 phiên trước, như vậy cho phiên kế tiếp, MA20 của 5 phiên trước, như vậy cho phiên kế tiếp]
  const ma20 = g => { const n = g.length; return [tong(g.slice(n - 20, n - 1)), tong(g.slice(n - 19)), tb(g.slice(n - 25, n - 5)), tb(g.slice(n - 24, n - 4))]; };

  // Số nền của mọi mã tới hết phiên den. dong: [{code,date,adClose,close,nmValue}], vni: [[ngày, điểm]] tăng dần
  function nen(dong, vni, den, ngayGoc) {
    const cs = vni.filter(x => x[0] <= den), c = cs.map(x => x[1]), rm = new Map(cs), N = c.length, gom = new Map();
    if (!N || cs[N - 1][0] !== den || N < 61) return null;
    for (const x of dong) if (x.close && x.date <= den) (gom.get(x.code) || gom.set(x.code, []).get(x.code)).push(x);
    const ma = {};
    for (const [m, v] of gom) {
      v.sort((a, b) => (a.date < b.date ? -1 : 1));
      const p = v.map(x => tronBuoc(x.adClose * 1000)), n = p.length, lui = k => (n > k ? p[n - 1 - k] : null), o = { du: +(n >= 61 && v[n - 1].date === den), gia: tronBuoc(v[n - 1].close * 1000), dc: p[n - 1], gt: tb(v.slice(-20).map(x => x.nmValue || 0)) / 1e9, g5: lui(5), g5t: lui(4), g20: lui(20), g20t: lui(19), g60: lui(60), g60t: lui(59), dinh: Math.max(...p) };
      if (v[n - 1].date !== den) continue;
      const g = v.filter(x => x.date <= ngayGoc).pop(); o.k = g ? v[n - 1].adClose / g.adClose : 1; // đưa P/E, P/B về giá phiên nền mới
      if (n >= 61) o.bd = lech(loiSuat(p.slice(-61)));
      if (n >= 25) o.s = ma20(p);
      const c60 = v.slice(-61).filter(x => rm.has(x.date));
      if (o.du && c60.length >= 55) o.b60 = beta(loiSuat(c60.map(x => x.adClose)), loiSuat(c60.map(x => rm.get(x.date))));
      ma[m] = o;
    }
    return { ngay: den, ma, vni: { vni: c[N - 1], g20: c[N - 21], g20t: c[N - 20], g60: c[N - 61], g60t: c[N - 60], dinh: Math.max(...c.slice(-250)), s: ma20(c) } };
  }

  // ---------- Lọc theo khung (docs/3 mục 3.4)
  const KL = [null, "ĐẠT", "ĐẠT, TỪ HNX", "HẾT CHỖ NGÀNH", "LÃI QUÝ 3 GIẢM", "THIẾU LÃI QUÝ 3", "MUA ĐUỔI", "MA20 DỐC XUỐNG", "DƯỚI MA20", "ĐANG GIỮ"];
  function loc(B, Q, meta, L) {
    const cung = meta.ngay_gia <= meta.ngay_nen, s = meta.nen.s, i = cung ? 0 : 1, vni = meta.vni.diem;
    const vniMa = s ? (s[i] + vni) / 20 : null, tren = vniMa === null ? null : vni > vniMa;
    const giu = new Set(Q.ds.filter(v => v.sl > 0).map(v => v.ma)), day = {};
    for (const v of Q.ds) if (v.sl > 0) day[v.nganh] = Math.max(day[v.nganh] || 0, v.cungNganh || 0);
    const cam = [String(L.Nganh_1), String(L.Nganh_2)], ds = [];
    for (const t of B.ds) {
      const x = t.n, k = x.k; if (!k || !k.du || !k.s || !(x.gtgd >= L.Thanh_khoan) || cam.includes(k.mn)) continue;
      const m = (k.s[i] + t.dc) / 20, r = { ma: t.ma, t, nganh: k.nganh, ma20: m, cach: t.dc / m - 1, doc: m / k.s[i + 2] - 1, l3: co(k.l3) ? k.l3 : null, cho: Math.max(0, L.Toi_da_nganh - (day[k.nganh] || 0)), hnx: !!k.hnx, b60: co(k.b60) ? k.b60 : null };
      r.so = giu.has(t.ma) ? 9 : r.cach <= 0 ? 8 : r.doc <= 0 ? 7 : r.cach > L.Cach_MA20 ? 6 : r.l3 === null ? 5 : r.l3 < 0 ? 4 : r.cho <= 0 ? 3 : r.hnx ? 2 : 1;
      r.kl = KL[r.so]; ds.push(r);
    }
    ds.sort((a, b) => a.so - b.so || b.t.n.gtgd - a.t.n.gtgd);
    return { ds, vniMa, tren, toiDa: tren === null ? null : tren ? 2 : 1, dat: ds.filter(r => r.so === 1), hnx: ds.filter(r => r.so === 2) };
  }

  // ---------- Tách lãi lỗ thành phí, thị trường, chọn mã
  // Thị trường = số tiền × (lãi suất phi rủi ro theo ngày + beta × (VN-Index đã chạy − lãi suất đó)). Mua thì mốc là phiên trước ngày mua, bán thì lấy đóng cửa ngày bán.
  function tach(Q, lenh, meta, L) {
    const vni = meta.vniNgay || [], rf = (L.Loi_suat_TP - L.Chenh_vo_no) / 365, nay = meta.vni.diem, cuoi = vni.length ? vni.at(-1)[0] : "";
    const moc = x => { const ban = x.chieu === "BAN"; if (ban && x.ngay > cuoi) return nay; const d = vni.filter(v => (ban ? v[0] <= x.ngay : v[0] < x.ngay)); return d.length ? d.at(-1)[1] : null; };
    const so = lenh.map(x => ({ ...x, chieu: String(x.chieu).toUpperCase().replace("BÁN", "BAN"), khoa: [x.phan, +x.nhip, x.ma].join("|") }));
    const ds = Q.ds.map(v => {
      const cua = so.filter(x => x.khoa === v.khoa); let tt = 0;
      for (const x of cua) {
        if (x.chieu === "CO-TUC") continue;
        const m = moc(x), r = rf * Math.max(0, soNgay(x.ngay, meta.ngay_gia)), gt = x.so_luong * x.gia;
        tt = m === null || v.beta === null || tt === null ? null : tt + (x.chieu === "MUA" ? 1 : -1) * gt * (r + v.beta * (nay / m - 1 - r));
      }
      const phi = -tong(cua.map(x => +x.phi || 0));
      return { v, ma: v.ma, von: v.tienMua, lai: v.laiDong, phi, tt, chon: tt === null ? null : v.laiDong - phi - tt, beta: v.beta };
    });
    const gop = d => { const thieu = d.some(x => x.tt === null), c = k => tong(d.map(x => x[k])); return { von: c("von"), lai: c("lai"), phi: c("phi"), tt: thieu ? null : c("tt"), chon: thieu ? null : c("chon") }; };
    return { ds, tong: gop(ds), coDinh: gop(ds.filter(x => x.v.phan === "co-dinh")), active: gop(ds.filter(x => x.v.phan === "active")), nhip: n => gop(ds.filter(x => x.v.phan === "active" && x.v.nhip === n)) };
  }

  // ---------- Giá trị quỹ mỗi ngày, tính lại từ ngày đầu nên lệnh ghi muộn vẫn đúng
  // dong: { mã: [[ngày, giá đóng cửa]] tăng dần }
  function thang(lenh, dong, meta, L) {
    const vni = meta.vniNgay || [], k = vni.filter(v => v[0] < L.Bat_dau).length - 1; if (k < 0) return null;
    const goc = vni[k][1]; let truoc = L.Von; const ra = [];
    for (const [ngay, diem] of vni.slice(k)) {
      let tien = L.Von, cp = 0; const giu = {};
      for (const x of lenh) {
        if (x.ngay > ngay) continue;
        const c = String(x.chieu).toUpperCase().replace("BÁN", "BAN"), gt = x.so_luong * x.gia, phi = +x.phi || 0;
        tien += c === "MUA" ? -gt - phi : c === "CO-TUC" ? gt : gt - phi;
        giu[x.ma] = (giu[x.ma] || 0) + (c === "MUA" ? +x.so_luong : c === "BAN" ? -x.so_luong : 0);
      }
      for (const [m, sl] of Object.entries(giu)) { if (!sl) continue; const g = (dong[m] || []).filter(d => d[0] <= ngay).at(-1); if (!g) return null; cp += sl * g[1]; }
      const quy = tien + cp; ra.push({ ngay, quy, cp, tien, diem, p: quy / L.Von - 1, pv: diem / goc - 1, lai: quy - truoc }); truoc = quy;
    }
    return ra;
  }

  // ---------- CAPM cả rổ cạnh lãi thật. Rổ cố định bình quân theo tiền mua, cả quỹ tính tiền mặt có beta bằng 0
  function capmRo(Q, meta, L) {
    const cd = Q.ds.filter(v => v.phan === "co-dinh"), von = tong(cd.map(v => v.tienMua)), thieu = Q.ds.some(v => v.beta === null), rf = L.Loi_suat_TP - L.Chenh_vo_no;
    const ngay = Math.min(L.So_ngay, Math.max(0, soNgay(L.Bat_dau, meta.ngay_gia)));
    const cot = (beta, tien, laiDong) => { const nam = rf + beta * L.ERP, lai = laiDong / tien; return { beta, nam, ky: nam * L.So_ngay / 365, kyDong: nam * L.So_ngay / 365 * tien, nay: nam * ngay / 365, lai, laiDong, hon: lai - nam * ngay / 365 }; };
    if (thieu) return { ngay, thieu };
    return { ngay, coDinh: von ? cot(tong(cd.map(v => v.tienMua * v.beta)) / von, von, tong(cd.map(v => v.laiDong))) : null, quy: cot(tong(Q.ds.map(v => v.gt * v.beta)) / Q.tong, L.Von, Q.lai) };
  }

  // ---------- Kiểm từng dòng lệnh. Trả về lỗi bằng chữ, rỗng là đủ
  function kiem(x, lenh, bang, L, homNay) {
    const c = String(x.chieu).toUpperCase().replace("BÁN", "BAN"), khoa = y => [y.phan, +y.nhip, y.ma].join("|"), sl = k => tong(lenh.filter(y => khoa(y) === khoa(x) && String(y.chieu).toUpperCase().replace("BÁN", "BAN") === k).map(y => +y.so_luong || 0));
    if (!/^\d{4}-\d\d-\d\d$/.test(x.ngay) || isNaN(Date.parse(x.ngay))) return "Thiếu ngày hoặc ngày sai kiểu";
    if (x.ngay < L.Bat_dau) return "Ngày trước khi bắt đầu thi";
    if (x.ngay > homNay) return "Ngày chưa tới";
    if (new Date(x.ngay + "T00:00:00Z").getUTCDay() % 6 === 0 || x.ngay === L.Nghi) return "Ngày này sàn nghỉ";
    if (x.phan !== "co-dinh" && x.phan !== "active") return "Phần phải là co-dinh hoặc active";
    if (x.phan === "active" && ![1, 2, 3].includes(+x.nhip)) return "Active thì nhịp phải là 1, 2 hoặc 3";
    if (x.phan === "co-dinh" && +x.nhip !== 0) return "Cố định thì nhịp phải là 0";
    if (!["MUA", "BAN", "CO-TUC"].includes(c)) return "Chiều phải là MUA, BAN hoặc CO-TUC";
    if (!(+x.so_luong > 0)) return "Thiếu hoặc sai số lượng";
    if (!(+x.gia > 0) || (c !== "CO-TUC" && +x.gia < 1000)) return "Giá phải tính bằng đồng";
    if (x.phi !== "" && !(+x.phi >= 0)) return "Phí phải là số dương";
    if (c === "BAN" && sl("BAN") > sl("MUA")) return "Bán nhiều hơn số đang giữ";
    if (!bang.theo[x.ma]) return "Chưa có giá mã này";
    return "";
  }

  const api = { KL, nen, loc, tach, thang, capmRo, kiem };
  if (typeof module !== "undefined") module.exports = api; else goc.Khung = api;
})(this);
