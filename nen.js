// Tự làm mới số nền (20 phiên, 60 phiên, MA20, thanh khoản, khối ngoại) từ VNDirect, mỗi ngày một lần,
// để không ai phải đẩy số lên GitHub hằng ngày. Lấy không được thì trang vẫn dùng số trong thư mục data.
(function (goc) {
  const FI = "https://api-finfo.vndirect.com.vn/v4/", KHO = "bang-live-500-nen";
  async function vnd(bang, q, size, f) {
    let loi;
    for (let i = 0; i < 2; i++) {
      try {
        const r = await fetch(`${FI}${bang}?q=${q}&size=${size}&fields=${f}`, { signal: AbortSignal.timeout(45000) }); if (!r.ok) throw Error(r.status);
        const j = await r.json(); if (j.totalElements > j.data.length) throw Error(`${bang} trả thiếu dòng`); return j.data;
      } catch (x) { loi = x; }
    }
    throw loi;
  }
  const lui = (ngay, n) => new Date(Date.parse(ngay + "T00:00:00Z") - n * 864e5).toISOString().slice(0, 10);

  // Gắn phần cố định của khung (lãi quý 3, ngành của mã từ HNX sang, MA20 dự phòng) vào từng mã, gọi một lần lúc mở trang
  function gan(san, meta, K) {
    if (!K) return;
    for (const x of san) {
      const o = K.ma[x.ma]; if (!o) continue;
      x.k = { l3: o.l3 ?? null, hnx: o.hnx, mn: x.mn || o.mn, nganh: x.mn ? x.nganh : o.nganh || x.nganh, du: +(!!o.s && K.ngay === meta.ngay_nen), s: K.ngay === meta.ngay_nen ? o.s : null };
      if (!x.mn && o.mn) x.nganh = o.nganh;
    }
    if (K.ngay === meta.ngay_nen) meta.nen.s = K.vni;
    meta.vniNgay = K.vniNgay;
    for (const l of [...K.luat].reverse()) if (!meta.luat.some(x => x.ten === l.ten)) meta.luat.splice(meta.luat.findIndex(x => x.ten === "Thanh_khoan") + 1, 0, l);
  }

  // Phiên dùng làm nền: giá đang chạy thì là phiên liền trước, đã đóng cửa thì là chính phiên đó
  const denCua = (vni, meta, xong) => vni.filter(v => (xong ? v[0] <= meta.ngay_gia : v[0] < meta.ngay_gia)).at(-1)?.[0];

  function ap(san, meta, N) {
    const g = meta._nenGoc ||= { ngay: meta.ngay_nen }, V = N.vni;
    for (const x of san) {
      const n = N.ma[x.ma], o = x._g ||= { hs_pe: x.hs_pe, hs_pb: x.hs_pb }; if (!n) { if (x.k) x.k.du = 0; continue; }
      Object.assign(x, { gia: n.gia, dc: n.dc, gtgd: n.gt, g5: n.g5, g5t: n.g5t, g20: n.g20, g20t: n.g20t, g60: n.g60, g60t: n.g60t, dinh: n.dinh });
      if (n.bd) x.bd = n.bd;
      if (o.hs_pe) x.hs_pe = o.hs_pe * n.k;
      if (o.hs_pb) x.hs_pb = o.hs_pb * n.k;
      if (n.nn !== undefined) x.nn20 = n.nn;
      if (x.k) Object.assign(x.k, { du: n.du, s: n.s || null, b60: n.b60 ?? null });
    }
    Object.assign(meta.nen, { vni: V.vni, g20: V.g20, g20t: V.g20t, g60: V.g60, g60t: V.g60t, dinh: V.dinh, s: V.s });
    meta.ngay_nen = N.ngay; meta.vniNgay = N.vniNgay; meta._goc = { ngay: N.ngay, vni: V.vni };
    const cu = N.phien.filter(d => d > N.ngay && d < meta.ngay_gia).length > 0; meta.nen_cu = cu;
    for (const x of san) x.mau = cu ? x.gia : null;
    return g;
  }

  // Trả về true nếu số nền vừa đổi. xong: phiên của giá đang xem đã đóng cửa chưa
  async function lay(san, meta, xong) {
    const khoa = `${meta.ngay_gia}|${xong ? 1 : 0}|${meta._nenGoc?.ngay || meta.ngay_nen}`; if (meta._nenKhoa === khoa) return false;
    let N = null; try { N = JSON.parse(localStorage.getItem(KHO)); if (N?.khoa !== khoa) N = null; } catch { }
    if (!N) {
      const vni = (await vnd("vnmarket_prices", `code:VNINDEX~date:gte:${lui(meta.ngay_gia, 400)}`, 400, "date,close")).map(x => [x.date, x.close]).sort((a, b) => (a[0] < b[0] ? -1 : 1)), den = denCua(vni, meta, xong);
      if (!den) throw Error("chưa có phiên nào làm nền");
      const dong = await vnd("stock_prices", `floor:HOSE,HNX~type:STOCK~date:gte:${lui(den, 130)}`, 99000, "code,date,adClose,close,nmValue");
      N = Khung.nen(dong, vni, den, meta._nenGoc?.ngay || meta.ngay_nen);
      if (!N || Object.keys(N.ma).length < san.length * .8) throw Error("VNDirect trả thiếu giá các phiên trước");
      N.khoa = khoa; N.phien = vni.slice(-10).map(v => v[0]); N.vniNgay = vni.filter(v => v[0] <= den).slice(-45);
      // Khối ngoại chỉ là số xem thêm, lấy không được thì giữ số cũ
      const can = san.filter(x => x.nn20 !== undefined || (N.ma[x.ma]?.gt || 0) >= 10).map(x => x.ma), ph = vni.filter(v => v[0] <= den).at(-20)[0], gom = {};
      try {
        await Promise.all(Array.from({ length: Math.ceil(can.length / 60) }, (_, i) => vnd("foreigns", `code:${can.slice(i * 60, i * 60 + 60).join(",")}~tradingDate:gte:${ph}`, 5000, "code,tradingDate,netVal")
          .then(d => { for (const x of d) if (x.tradingDate <= den) gom[x.code] = (gom[x.code] || 0) + (x.netVal || 0); })));
        for (const m in gom) if (N.ma[m]) N.ma[m].nn = gom[m] / 1e9;
      } catch (x) { console.warn("Khối ngoại:", x.message); }
      try { localStorage.setItem(KHO, JSON.stringify(N, (k, v) => (typeof v === "number" && !Number.isInteger(v) ? +v.toPrecision(12) : v))); } catch { }
    }
    ap(san, meta, N); meta._nenKhoa = khoa; return true;
  }

  // Giá đóng cửa từng phiên của các mã từng có trong sổ lệnh, từ trước ngày bắt đầu
  async function dong(meta, L) {
    const ma = [...new Set(meta.lenh.map(x => x.ma))].sort(), khoa = ma.join() + "|" + meta.vniNgay?.at(-1)[0]; if (!ma.length || meta._dongKhoa === khoa) return false;
    const o = {}; for (const x of await vnd("stock_prices", `code:${ma.join(",")}~date:gte:${lui(L.Bat_dau, 10)}`, 5000, "code,date,close")) if (x.close) (o[x.code] ||= []).push([x.date, x.close * 1000]);
    for (const m in o) o[m].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    meta._dong = o; meta._dongKhoa = khoa; return true;
  }

  // Mã đã mua mà bảng giá từ 2024 chưa có (thường là mã active mới) thì tải thêm một cột, để có beta, CAPM và VaR
  async function lichSu(gia, meta) {
    const thieu = [...new Set(meta.lenh.map(x => x.ma))].filter(m => /^[A-Z0-9]{3}$/.test(m) && !gia[0].includes(m)); let moi = false;
    for (const m of thieu) {
      const d = new Map((await vnd("stock_prices", `code:${m}~date:gte:${gia[1][0]}`, 2000, "date,adClose")).map(x => [x.date, x.adClose * 1000]));
      if (d.size < 250) continue; // niêm yết quá ngắn, beta chưa tin được
      gia[0].push(m); for (const r of gia.slice(1)) r.push(d.get(r[0]) ?? null); moi = true;
    }
    return moi;
  }

  goc.Nen = { gan, lay, dong, lichSu };
})(this);
