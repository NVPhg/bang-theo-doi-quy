// Phép tính của bảng live, viết lại từ các công thức Excel trong bang_live.py của Hưng.
// Mỗi hàm chỉ nhận số và trả số, không đụng tới giao diện.
(function (goc) {
  const CK = "8700"; // chứng khoán xem P/B
  const co = x => x !== undefined && x !== null && x !== "";
  const chuan = x => Math.round(x * 1e6) / 1e6;

  const giua = v => { const s = [...v].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
  const loiSuat = v => v.map((x, i) => (i && x && v[i - 1] ? x / v[i - 1] - 1 : null)).slice(1);
  function beta(a, m) {
    const c = a.map((x, i) => [x, m[i]]).filter(p => p[0] !== null && p[1] !== null), n = c.length;
    if (n < 2) return null;
    const ta = c.reduce((s, p) => s + p[0], 0) / n, tm = c.reduce((s, p) => s + p[1], 0) / n;
    return c.reduce((s, p) => s + (p[0] - ta) * (p[1] - tm), 0) / c.reduce((s, p) => s + (p[1] - tm) ** 2, 0);
  }

  // Ngưỡng: lấy luật nhóm, ô nào đang thử thì thay
  function nguong(luat, thu) {
    const o = {};
    for (const x of luat) if (x.ten) o[x.ten] = x.thu && co(thu && thu[x.ten]) ? thu[x.ten] : x.gt;
    return o;
  }

  // Tờ Tính: mỗi mã một dòng, mỗi trường một bước
  function tinhSan(san, meta, L) {
    const cung = meta.ngay_gia <= meta.ngay_nen, V = meta.nen, cam = [String(L.Nganh_1), String(L.Nganh_2)];
    const vni20 = meta.vni.diem / (cung ? V.g20 : V.g20t) - 1, vni20nen = V.vni / V.g20 - 1;
    const gt = san.filter(x => x.du).map(x => x.gtgd).sort((a, b) => b - a);
    const ds = san.map(x => {
      const t = { ma: x.ma, n: x }, ck = x.mn === CK;
      t.gia = co(x.gia_l) ? x.gia_l : x.gia; t.tc = co(x.tc) ? x.tc : x.gia;
      t.pct = t.tc ? t.gia / t.tc - 1 : 0; t.gt = x.gt || 0; t.nn = co(x.nn) ? x.nn : null;
      t.mau = cung ? x.gia : x.mau || t.tc; t.dc = t.gia * x.dc / t.mau;
      const doi = (a, b) => { const g = cung ? x[a] : x[b]; return g ? t.dc / g - 1 : null; };
      t.p5 = doi("g5", "g5t"); t.p20 = doi("g20", "g20t"); t.p60 = doi("g60", "g60t");
      t.hang = x.du ? gt.findIndex(g => g <= x.gtgd) + 1 : null;
      const nhan = k => co(x[k]) ? x[k] * x["hs_" + k] * t.gia / t.mau : null;
      t.pe = nhan("pe"); t.pbl = nhan("pb");
      t.ck = ck; t.dg = ck ? t.pbl : t.pe; t.dgg = (ck ? x.pb_giua : x.pe_giua) ?? null;
      t.re = +(t.dg !== null && t.dgg !== null && t.dg < t.dgg && (!co(x.ly) || ck || !co(x.pb_giua) || (t.pbl !== null && t.pbl < x.pb_giua)));
      t.lai = +(co(x.lai9) && x.lai9 >= 0); t.no = +(ck || !co(x.no) || x.no > -L.No_rong);
      t.hon = t.p20 === null ? null : chuan(t.p20 - vni20);
      t.tu14 = x.g14 ? t.dc / x.g14 - 1 : null; t.so_dinh = t.dc / Math.max(x.dinh, t.dc) - 1;
      t.cam = cam.includes(x.mn); t.cd = !!(x.vn30 && !t.cam && x.tu24);
      const lon = x.du && x.gtgd >= L.Thanh_khoan;
      t.tet = !!(co(x.tet) && lon && (t.hon || 0) > 0); t.tet_yeu = !!(co(x.tet) && lon && (t.hon || 0) <= 0);
      t.roi = !!(lon && (t.p60 || 0) <= L.Giam_60); t.nd = t.roi && !t.cam; t.nd_cam = t.roi && t.cam;
      t.top = +(t.hang !== null && t.hang <= L.Hang_toi_da);
      t.nd_d = t.nd ? t.re + t.lai + t.no + t.top : null;
      t.nd_moi = t.nd && !((x.g60 ? x.dc / x.g60 - 1 : 0) <= L.Giam_60);
      t.tet_moi = t.tet && !(chuan((x.g20 ? x.dc / x.g20 - 1 : 0) - vni20nen) > 0);
      return t;
    });
    const bdGiua = giua(ds.filter(t => t.cd).map(t => t.n.bd));
    for (const t of ds) { t.em = +(t.cd && t.n.bd <= bdGiua); t.cd_d = t.cd ? t.re + t.lai + t.no + t.em : null; }
    const chu = (a, b) => (a.ma < b.ma ? -1 : 1), duoi = meta.vni.diem / Math.max(V.dinh, meta.vni.diem) - 1;
    return {
      ds, theo: Object.fromEntries(ds.map(t => [t.ma, t])), vni20, bdGiua, duoi, mo: duoi <= L.Thi_truong_yeu,
      nd: ds.filter(t => t.nd).sort((a, b) => b.nd_d - a.nd_d || a.hang - b.hang),
      tet: ds.filter(t => t.tet).sort((a, b) => b.hon - a.hon || chu(a, b)),
      cd: ds.filter(t => t.cd).sort((a, b) => b.cd_d - a.cd_d || chu(a, b)),
      nd_cam: ds.filter(t => t.nd_cam).map(t => t.ma), tet_yeu: ds.filter(t => t.tet_yeu).map(t => t.ma)
    };
  }

  // Ngày làm việc thứ n sau một ngày, bỏ cuối tuần và ngày nghỉ (hàm WORKDAY)
  function congPhien(ngay, n, nghi) {
    const d = new Date(ngay + "T00:00:00Z");
    while (n > 0) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() % 6 && d.toISOString().slice(0, 10) !== nghi) n--; }
    return d.toISOString().slice(0, 10);
  }

  // Tờ Danh mục. tay: giá gõ tay theo mã. giaCu: giá trên trang không phải giá lúc này. homNay: YYYY-MM-DD
  function tinhQuy(lenh, bang, betaCua, L, { tay = {}, giaCu = false, homNay, ngayGia }) {
    const vt = new Map();
    let tien = L.Von;
    for (const x of lenh) {
      const sl = +x.so_luong, gia = +x.gia, phi = +x.phi || 0, gt = sl * gia, chieu = String(x.chieu).toUpperCase().replace("BÁN", "BAN");
      const vao = chieu === "MUA" ? -gt - phi : chieu === "CO-TUC" ? gt : gt - phi, khoa = [x.phan, +x.nhip, x.ma].join("|");
      if (!vt.has(khoa)) vt.set(khoa, { khoa, ma: x.ma, phan: x.phan, nhip: +x.nhip, ngay: x.ngay, sl: 0, slMua: 0, tienMua: 0, slMoi: 0, tienMoi: 0, slBanMoi: 0, dongMoi: 0, phiMoi: 0, dong: 0 });
      const v = vt.get(khoa);
      if (chieu === "MUA") { v.sl += sl; v.slMua += sl; v.tienMua += gt; if (x.ngay === ngayGia) { v.slMoi += sl; v.tienMoi += gt; } } else if (chieu === "BAN") { v.sl -= sl; if (x.ngay === ngayGia) v.slBanMoi += sl; }
      if (x.ngay === ngayGia) { v.dongMoi += vao; v.phiMoi += phi; }
      v.dong += vao; tien += vao;
    }
    const ds = [...vt.values()];
    for (const v of ds) {
      const t = bang.theo[v.ma], act = v.phan === "active";
      v.nganh = t ? t.n.nganh : "chưa rõ"; v.tay = co(tay[v.ma]) ? +tay[v.ma] : null;
      v.gia = v.tay ?? (t ? t.gia : null); v.khop = !t || t.n.khop !== 0;
      v.mua = v.slMua ? v.tienMua / v.slMua : 0; v.pct = t && t.tc ? (v.gia || 0) / t.tc - 1 : null;
      v.gt = v.sl * (v.gia || 0); v.lai = v.sl > 0 && v.mua ? (v.gia || 0) / v.mua - 1 : null; v.laiDong = v.gt + v.dong;
      v.cat = act && v.sl > 0 ? v.mua * (1 - L.Cat_lo) : null; v.cach = v.cat ? (v.gia || 0) / v.cat - 1 : null;
      v.banTu = act ? congPhien(v.ngay, L.Cho_ban, L.Nghi) : null; v.han = act ? L["Han_" + v.nhip] : null;
      v.matThem = v.cat ? Math.min(0, v.sl * v.mua * (1 - L.Lo_that) - v.gt) : 0;
      v.beta = betaCua(v.ma); v.capm = v.beta === null ? null : L.Loi_suat_TP - L.Chenh_vo_no + v.beta * L.ERP;
      // Cổ phiếu mua đúng phiên này thì tính từ giá mua, bán đúng phiên này thì tính tới giá bán, không từ giá tham chiếu
      v.homNayPhi = t ? v.sl * (v.gia || 0) - (v.sl - v.slMoi + v.slBanMoi) * t.tc + v.dongMoi : 0; v.homNay = v.homNayPhi + v.phiMoi;
      v.bao = !v.sl ? "đã bán" : v.sl < 0 ? "LỆNH SAI" : !act ? "không được bán" : homNay >= v.han ? "HẾT HẠN" : v.gia === null || (v.tay === null && (giaCu || (t && t.n.cu))) ? "GIÁ CŨ"
        : v.gia <= v.cat ? (homNay < v.banTu ? "CẮT, CHỜ NGÀY BÁN" : "CẮT") : v.tay === null && !v.khop ? "CHƯA KHỚP" : v.cach <= L.Gan_cat ? "GẦN CẮT" : "ổn";
    }
    for (const v of ds) v.cungNganh = v.sl ? new Set(ds.filter(y => y.sl > 0 && y.nganh === v.nganh).map(y => y.ma)).size : null;
    const cong = k => ds.reduce((s, v) => s + v[k], 0), cp = cong("gt"), tong = cp + tien;
    for (const v of ds) v.ty = v.gt / tong;
    return { ds, cp, tien, tong, lai: tong - L.Von, congLai: cong("laiDong"), matThem: cong("matThem"), homNay: cong("homNay"), homNayPhi: cong("homNayPhi"), neuCat: tong - L.Von + cong("matThem"), conDung: L.Cau_dao + Math.min(0, tong - L.Von) };
  }

  // Rủi ro cả danh mục, cùng cách tính với quy/ro.py: tỷ trọng hôm nay nhân lợi suất từng ngày từ đầu 2024.
  // ds: [{ ma, tien }]; gia: bảng giá điều chỉnh, dòng đầu là tên cột
  const phanVi = (v, p) => { const s = [...v].sort((a, b) => a - b), k = (s.length - 1) * p, i = Math.floor(k); return i + 1 >= s.length ? s[i] : s[i] + (s[i + 1] - s[i]) * (k - i); };
  const tb = v => v.reduce((s, x) => s + x, 0) / v.length;
  function tuongQuan(a, b) { const x = tb(a), y = tb(b); let t = 0, u = 0, v = 0; a.forEach((q, i) => { t += (q - x) * (b[i] - y); u += (q - x) ** 2; v += (b[i] - y) ** 2; }); return t / Math.sqrt(u * v); }
  function ruiRo(ds, gia, p) {
    const vt = m => gia[0].indexOf(m), thieu = ds.filter(x => vt(x.ma) < 0).map(x => x.ma), co_ = ds.filter(x => vt(x.ma) > 0 && x.tien > 0);
    if (!co_.length) return null;
    const cot = [...co_.map(x => vt(x.ma)), vt("VNINDEX")], dong = gia.slice(1).filter(d => cot.every(i => co(d[i])));
    const ls = i => dong.slice(1).map((d, j) => d[i] / dong[j][i] - 1), vni = ls(vt("VNINDEX")), tong = co_.reduce((s, x) => s + x.tien, 0);
    const ma = co_.map(x => { const q = ls(vt(x.ma)); return { ma: x.ma, tien: x.tien, w: x.tien / tong, r: q, beta: beta(q, vni), va: Math.max(0, -phanVi(q, p) * x.tien) }; });
    const rr = vni.map((_, i) => ma.reduce((s, x) => s + x.w * x.r[i], 0)), nguong = phanVi(rr, p), g = [1]; for (const x of rr) g.push(g.at(-1) * (1 + x));
    const thang = g.slice(21).map((x, i) => x / g[i] - 1), cap = []; ma.forEach((a, i) => ma.slice(i + 1).forEach(b => cap.push([tuongQuan(a.r.slice(-250), b.r.slice(-250)), a.ma, b.ma])));
    const xau = rr.map((x, i) => ({ ngay: dong[i + 1][0], x, vni: vni[i], keo: ma.reduce((a, b) => (b.w * b.r[i] < a.w * a.r[i] ? b : a)).ma })).sort((a, b) => a.x - b.x);
    return { ma, tong, rr, n: rr.length, den: dong.at(-1)[0], thieu, beta: ma.reduce((s, x) => s + x.w * x.beta, 0), nguong, va: Math.max(0, -nguong * tong), es: -tb(rr.filter(x => x <= nguong)) * tong, vaRieng: ma.reduce((s, x) => s + x.va, 0), thangXau: Math.min(...thang), cap: cap.sort((a, b) => b[0] - a[0])[0], xau: xau.slice(0, 8) };
  }

  // Ngày sập: rổ này rơi bao nhiêu lần VN-Index ở các phiên chỉ số giảm từ 5%. Mã chưa niêm yết lúc đó thì coi như rơi bằng VN-Index.
  function sap(ds, S) {
    ds = ds.filter(x => x.tien > 0); if (!S || !S.ngay.length || !ds.length) return null;
    const tong = ds.reduce((s, x) => s + x.tien, 0), lay = (m, i) => S.ma[m]?.[i] ?? null;
    const ngay = S.ngay.map((n, i) => ({ ngay: n, vni: S.vni[i], x: ds.reduce((s, x) => s + x.tien / tong * (lay(x.ma, i) ?? S.vni[i]), 0) }));
    return { tong, n: ngay.length, lan: tb(ngay.map(x => x.x)) / tb(ngay.map(x => x.vni)), ngay: [...ngay].sort((a, b) => a.x - b.x), thieu: ds.filter(x => S.ngay.some((_, i) => lay(x.ma, i) === null)).map(x => x.ma) };
  }

  const api = { sap, ruiRo, co, giua, loiSuat, beta, nguong, tinhSan, tinhQuy, congPhien };
  if (typeof module !== "undefined") module.exports = api; else goc.Tinh = api;
})(this);
