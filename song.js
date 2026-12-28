// Tự lấy giá trong phiên từ VNDirect (nến 1 phút) và sổ lệnh thật từ GitHub của nhóm.
// Chỉ thay số trong san và meta, không đụng tới giao diện và phép tính.
(function (goc) {
  const NEN = "https://dchart-api.vndirect.com.vn/dchart/history", SK = "https://api-finfo.vndirect.com.vn/v4/events";
  const SO = "https://raw.githubusercontent.com/quanmikew193/portfolio-management/main/data/lenh.csv";
  const giay = (ngay, gio = "00:00") => Date.parse(`${ngay}T${gio}:00+07:00`) / 1000;
  const doi = t => new Date((t + 7 * 3600) * 1000).toISOString(), ngayCua = t => doi(t).slice(0, 10), gioCua = t => doi(t).slice(11, 16);
  const buoc = g => g < 10000 ? 10 : g < 50000 ? 50 : 100;
  const tranCua = tc => { const g = tc * 1.07, b = buoc(g); return Math.floor(g / b + 1e-9) * b; }, sanCua = tc => { const g = tc * .93, b = buoc(g); return Math.ceil(g / b - 1e-9) * b; };
  const phut = g => +g.slice(0, 2) * 60 + +g.slice(3, 5);

  async function tai(u, chu) {
    let loi;
    for (let i = 0; i < 2; i++) {
      try { const r = await fetch(u, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error(r.status); return await (chu ? r.text() : r.json()); } catch (x) { loi = x; }
    }
    throw loi;
  }
  const nen = async (ma, tu, den) => { const x = await tai(`${NEN}?resolution=1&symbol=${ma}&from=${tu}&to=${den}`); return x && Array.isArray(x.t) ? x : { t: [], c: [], h: [], l: [], v: [] }; };
  async function nhieu(ds, viec, luong = 6) { const q = [...ds]; await Promise.all(Array.from({ length: luong }, async () => { while (q.length) await viec(q.shift()); })); }

  // Lúc này thì giá mới nhất phải có từ mấy giờ (nghỉ trưa và phiên ATC không có khớp mới)
  const canCo = g => g < "09:20" ? "09:15" : g > "11:30" && g < "13:05" ? "11:30" : g > "14:30" && g < "14:50" ? "14:30" : g >= "14:50" ? "14:45" : g;

  function docCsv(s) {
    const ra = []; let d = [""], q = false;
    s = s.replace(/^\ufeff/, "");
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === '"') { if (s[i + 1] === '"') { d[d.length - 1] += c; i++; } else q = false; } else d[d.length - 1] += c; }
      else if (c === '"') q = true; else if (c === ",") d.push(""); else if (c === "\n") { ra.push(d); d = [""]; } else if (c !== "\r") d[d.length - 1] += c;
    }
    if (d.length > 1 || d[0]) ra.push(d);
    return ra.slice(1).map(x => Object.fromEntries(ra[0].map((k, i) => [k.trim(), (x[i] || "").trim()])));
  }
  async function soLenh(meta) {
    const s = await tai(SO, true);
    if (!/^\ufeff?ngay,/.test(s)) throw Error("sổ lệnh lạ");
    const K = ["ngay", "gio", "phan", "nhip", "ma", "chieu", "so_luong", "gia", "phi", "ly_do"], cu = JSON.stringify(meta.lenh);
    meta.lenh = docCsv(s).filter(x => x.ma).map(x => Object.fromEntries(K.map(k => [k, x[k] || ""])));
    return JSON.stringify(meta.lenh) !== cu;
  }

  // Mã giao dịch không hưởng quyền hôm nay: giá tham chiếu khác giá đóng cửa phiên trước
  async function quyen(ngay) {
    const ra = {};
    for (const x of (await tai(`${SK}?q=locale:VN~effectiveDate:${ngay}&size=200`)).data || []) {
      if (/DIVIDEND/.test(x.type) && x.dividend > 0) (ra[x.code] ||= { tien: 0, note: "" }).tien += x.dividend;
      else if (/STOCKDIV|KINDDIV|ISSUE/.test(x.type)) (ra[x.code] ||= { tien: 0, note: "" }).la = 1;
      if (ra[x.code]) ra[x.code].note = x.note || x.typeDesc || "";
    }
    return ra;
  }

  // Trả về { moi: có đổi số không }. ds: các mã cần lấy lần này, bỏ trống là cả sàn.
  async function lay(san, meta, n, ds) {
    const homNay = giay(n.ngay), den = giay(n.ngay, n.gio) + 60, goc = meta._goc ||= { ngay: meta.ngay_gia, vni: meta.vni.diem };
    const V = await nen("VNINDEX", giay(goc.ngay), den), nay = V.t.findIndex(t => t >= homNay);
    if (nay < 0) return { moi: false };
    const cuoi = V.t.length - 1, truoc = nay ? ngayCua(V.t[nay - 1]) : goc.ngay, sangNgay = meta.ngay_gia < n.ngay || !meta._song, cu = truoc > goc.ngay;
    if (sangNgay) ds = null;
    const q = sangNgay ? await quyen(n.ngay).catch(() => ({})) : null, can = ds ? san.filter(x => ds.has(x.ma)) : san, kq = new Map();
    await nhieu(can, async x => { try { kq.set(x.ma, await nen(x.ma, sangNgay ? giay(truoc) : homNay, den)); } catch { kq.set(x.ma, null); } });
    if ([...kq.values()].filter(Boolean).length < can.length * .8) throw Error("VNDirect trả thiếu giá");
    for (const x of can) {
      const k = kq.get(x.ma); x.cu = k ? 0 : 1;
      const i = k ? k.t.findIndex(t => t >= homNay) : -1;
      if (sangNgay) {
        const p = k && i !== 0 ? (i < 0 ? k.t.length : i) - 1 : -1, r = q[x.ma];
        // Nến phiên trước của VNDirect đã trừ sẵn cổ tức, làm tròn theo bước giá là ra giá tham chiếu hôm nay.
        // Phiên trước không khớp lệnh thì lấy giá cũ, tự trừ cổ tức tiền.
        const tron = g => Math.round(g / buoc(g)) * buoc(g), cuGia = x._dong ?? x.gia_l ?? x.gia, coTuc = r ? r.tien : 0;
        const dong = goc.ngay === n.ngay ? x.tc : tron(p >= 0 ? k.c[p] * 1000 : cuGia - coTuc);
        x.mau = cu ? x.gia : null; x.quyen = r ? r.note : null;
        x.tc = dong;
        if (goc.ngay !== n.ngay) { x.tran = tranCua(x.tc); x.san = sanCua(x.tc); }
        if (goc.ngay !== n.ngay) x.nn = null;
        x.gia_l = x.tc; x.khop = 0; x.kl = x.gt = 0; x.cao = x.thap = null;
      }
      if (i < 0) continue;
      const c = k.c.slice(i), v = k.v.slice(i);
      x.gia_l = Math.round(c.at(-1) * 1000); x.cao = Math.round(Math.max(...k.h.slice(i)) * 1000); x.thap = Math.round(Math.min(...k.l.slice(i)) * 1000);
      x.kl = v.reduce((a, b) => a + b, 0); x.gt = c.reduce((s, y, j) => s + y * v[j], 0) / 1e6; x.khop = 1; x.ngay = n.ngay; x._dong = x.gia_l;
    }
    const luc = gioCua(V.t[cuoi]), tuoi = phut(canCo(n.gio)) - phut(luc) <= 5, dem = f => san.filter(x => x.khop && f(Math.sign(x.gia_l - x.tc))).length;
    meta._song = true; meta.ngay_gia = n.ngay; meta.luc_gia = luc; meta.nen_cu = cu; meta.lay_luc = `${n.ngay}T${tuoi ? n.gio : luc}+07:00`;
    Object.assign(meta.vni, { diem: V.c[cuoi], tc: nay ? V.c[nay - 1] : goc.ngay === n.ngay ? meta.vni.tc : goc.vni, luc: `${n.ngay}T${luc}+07:00`, tang: dem(d => d > 0), giam: dem(d => d < 0), dung: dem(d => !d), gt: san.reduce((s, x) => s + (x.gt || 0), 0) });
    return { moi: true, caSan: !ds };
  }

  // Giá đóng cửa chính thức của một phiên đã xong, có từ khoảng 15:12. Dùng cho buổi tối, cuối tuần và sáng sớm.
  // Không dùng nến phút lúc này: buổi tối nến đã trừ sẵn cổ tức của ngày hôm sau.
  // Trả về false nếu ngày đó chưa có giá (chưa ra số, hoặc là ngày nghỉ).
  async function chot(san, meta, ngay) {
    const FI = "https://api-finfo.vndirect.com.vn/v4", goc = meta._goc ||= { ngay: meta.ngay_gia, vni: meta.vni.diem };
    const [P, V] = await Promise.all([tai(`${FI}/stock_prices?q=floor:HOSE~type:STOCK~date:${ngay}&size=1500`), tai(`${FI}/vnmarket_prices?q=code:VNINDEX~date:lte:${ngay}&sort=date:desc&size=2`)]);
    const theo = new Map((P.data || []).map(x => [x.code, x])), [v, tr] = V.data || [];
    if (theo.size < 200 || !v || v.date !== ngay) return false;
    const cu = tr.date > goc.ngay, moi = meta.ngay_gia < ngay || !meta._song;
    for (const x of san) {
      const p = theo.get(x.ma); x.cu = p && p.basicPrice ? 0 : 1; if (x.cu) continue;
      const k = y => Math.round((y || 0) * 1000);
      if (moi) { x.mau = cu ? x.gia : null; x.quyen = null; if (goc.ngay !== ngay) x.nn = null; }
      x.tc = k(p.basicPrice); x.tran = k(p.ceilingPrice); x.san = k(p.floorPrice); x.khop = p.nmVolume > 0 ? 1 : 0;
      x.gia_l = x.khop && p.close ? k(p.close) : x.tc; x.cao = x.khop ? k(p.high) : null; x.thap = x.khop ? k(p.low) : null;
      x.kl = p.nmVolume || 0; x.gt = (p.nmValue || 0) / 1e9; x.ngay = ngay; x._dong = x.gia_l;
    }
    const dem = f => san.filter(x => x.khop && x.ngay === ngay && f(Math.sign(x.gia_l - x.tc))).length;
    meta._song = true; meta.ngay_gia = ngay; meta.luc_gia = "15:10"; meta.nen_cu = cu && goc.ngay !== ngay; meta.lay_luc = `${ngay}T15:10+07:00`;
    Object.assign(meta.vni, { diem: v.close, tc: tr.close, luc: meta.lay_luc, tang: dem(d => d > 0), giam: dem(d => d < 0), dung: dem(d => !d), gt: (v.nmValue || 0) / 1e9 });
    return true;
  }

  goc.Song = { lay, chot, soLenh, docCsv, canCo };
})(this);
