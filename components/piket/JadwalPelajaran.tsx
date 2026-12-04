"use client";

import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Upload, Download } from "lucide-react";
import { Button } from "../arc/button/button";
import { Dialog, DialogClose, DialogContent } from "../arc/dialog/dialog";
import { Input } from "../arc/input/input";
import { Select } from "../arc/select/select";
import Combobox from "../Combobox";
import { Guru, HARI, Jadwal, Kelas, db, hm, namaGuru, norm, pad } from "./shared";

export /* ====================== JADWAL PELAJARAN ====================== */


const kosong = { id: "", hari: "1", jam_ke: "", jam_mulai: "07:00", jam_selesai: "07:40", kelas_id: "", guru_id: "", mata_pelajaran: "" };

export function JadwalPelajaran({ guru, kelas, jadwal, reload, setMsg }: { guru: Guru[]; kelas: Kelas[]; jadwal: Jadwal[]; reload: () => void; setMsg: (m: string) => void }) {
  const [hari, setHari] = useState(0);
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(kosong);
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [impor, setImpor] = useState(false);
  const [simpanBusy, setSimpanBusy] = useState(false);

  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);
  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k.nama_kelas])), [kelas]);

  const tampil = jadwal.filter((j) => {
    if (hari && j.hari !== hari) return false;
    return (namaGuru(guruMap.get(j.guru_id)) + " " + j.mata_pelajaran + " " + (kelasMap.get(j.kelas_id ?? "") ?? "")).toLowerCase().includes(q.toLowerCase());
  });

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  function baru() {
    setForm({ ...kosong, hari: String(hari || 1) });
    setModal(true);
  }
  function ubah(j: Jadwal) {
    setForm({
      id: j.id,
      hari: String(j.hari),
      jam_ke: j.jam_ke ? String(j.jam_ke) : "",
      jam_mulai: hm(j.jam_mulai),
      jam_selesai: hm(j.jam_selesai),
      kelas_id: j.kelas_id ?? "",
      guru_id: j.guru_id,
      mata_pelajaran: j.mata_pelajaran,
    });
    setModal(true);
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!form.guru_id) return setMsg("Pilih guru terlebih dahulu.");
    if (form.jam_selesai <= form.jam_mulai) return setMsg("Jam selesai harus setelah jam mulai.");
    setSimpanBusy(true);
    const data = {
      hari: Number(form.hari),
      jam_ke: form.jam_ke ? Number(form.jam_ke) : null,
      jam_mulai: form.jam_mulai,
      jam_selesai: form.jam_selesai,
      kelas_id: form.kelas_id || null,
      guru_id: form.guru_id,
      mata_pelajaran: form.mata_pelajaran.trim(),
    };
    const { error } = form.id ? await db.from("jadwal_pelajaran").update(data).eq("id", form.id) : await db.from("jadwal_pelajaran").insert(data);
    setSimpanBusy(false);
    if (error) return setMsg("Gagal menyimpan jadwal: " + error.message);
    setModal(false);
    setMsg(form.id ? "Jadwal diperbarui." : "Jadwal ditambahkan.");
    reload();
  }

  async function hapus() {
    if (!hapusId) return;
    const { error } = await db.from("jadwal_pelajaran").delete().eq("id", hapusId);
    setHapusId(null);
    if (error) return setMsg("Gagal menghapus: " + error.message);
    setMsg("Jadwal dihapus.");
    reload();
  }

  return (
    <div className="studentPanel">
      <div className="toolbar piketBar">
        <div className="recess">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari guru, mapel, atau kelas" aria-label="Cari jadwal" />
        </div>
        <Button variant="secondary" onClick={() => setImpor(true)}>
          <Upload size={16} aria-hidden="true" />
          Impor Excel
        </Button>
        <Button variant="primary" onClick={baru}>
          <Plus size={16} aria-hidden="true" />
          Tambah jadwal
        </Button>
      </div>

      <div className="rombelFilter" role="group" aria-label="Saring hari">
        {[0, 1, 2, 3, 4, 5, 6].map((h) => (
          <button key={h} type="button" className={hari === h ? "rombel on" : "rombel"} aria-pressed={hari === h} onClick={() => setHari(h)}>
            {h ? HARI[h] : "Semua hari"}
            <span>{jadwal.filter((j) => !h || j.hari === h).length}</span>
          </button>
        ))}
      </div>

      <div className="studentTable">
        <table>
          <thead>
            <tr>
              <th>Hari</th>
              <th>Jam</th>
              <th>Guru</th>
              <th>Mata pelajaran</th>
              <th>Kelas</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {tampil.map((j) => (
              <tr key={j.id}>
                <td>{HARI[j.hari]}</td>
                <td>
                  {j.jam_ke ? `Jam ${j.jam_ke} | ` : ""}
                  {hm(j.jam_mulai)} - {hm(j.jam_selesai)}
                </td>
                <td>{namaGuru(guruMap.get(j.guru_id))}</td>
                <td>{j.mata_pelajaran}</td>
                <td>{kelasMap.get(j.kelas_id ?? "") ?? "-"}</td>
                <td>
                  <div className="rowActions">
                    <button className="editBtn" onClick={() => ubah(j)} aria-label="Ubah jadwal">
                      <Pencil size={15} />
                    </button>
                    <button className="editBtn dangerBtn" onClick={() => setHapusId(j.id)} aria-label="Hapus jadwal">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {tampil.length === 0 && (
              <tr>
                <td colSpan={6} className="emptyRow">
                  Belum ada jadwal. Tambahkan satu per satu atau impor dari Excel.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={modal} onOpenChange={setModal}>
        <DialogContent title={form.id ? "Ubah jadwal" : "Tambah jadwal"} description="Satu baris mewakili satu jam mengajar seorang guru." style={{ width: "min(calc(100vw - 32px), 560px)" }}>
          <form onSubmit={simpan} className="formStack">
            <Select label="Hari" required value={form.hari} onValueChange={(v) => set("hari", v)} options={[1, 2, 3, 4, 5, 6].map((h) => ({ value: String(h), label: HARI[h] }))} />
            <div className="formRow3">
              <Input label="Jam ke" type="number" min={1} value={form.jam_ke} onChange={(e) => set("jam_ke", e.target.value)} />
              <Input label="Mulai" type="time" required value={form.jam_mulai} onChange={(e) => set("jam_mulai", e.target.value)} />
              <Input label="Selesai" type="time" required value={form.jam_selesai} onChange={(e) => set("jam_selesai", e.target.value)} />
            </div>
            <Combobox
              label="Guru *"
              required
              placeholder="Ketik nama guru"
              value={form.guru_id}
              onChange={(v) => {
                set("guru_id", v);
                const g = guruMap.get(v);
                if (g?.mata_pelajaran && !form.mata_pelajaran) set("mata_pelajaran", g.mata_pelajaran);
              }}
              options={guru.map((g) => ({ value: g.id, label: namaGuru(g) }))}
            />
            <Input label="Mata pelajaran" required value={form.mata_pelajaran} onChange={(e) => set("mata_pelajaran", e.target.value)} />
            <Combobox label="Kelas" placeholder="Ketik nama kelas" value={form.kelas_id} onChange={(v) => set("kelas_id", v)} options={kelas.map((k) => ({ value: k.id, label: k.nama_kelas }))} />
            <div className="actions">
              <DialogClose asChild>
                <Button variant="secondary">Batal</Button>
              </DialogClose>
              <Button type="submit" variant="primary" loading={simpanBusy}>
                Simpan jadwal
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!hapusId} onOpenChange={(o) => !o && setHapusId(null)}>
        <DialogContent title="Hapus jadwal ini?" description="Catatan kehadiran yang terkait jadwal ini ikut terhapus.">
          <div className="actions" style={{ marginTop: 0 }}>
            <DialogClose asChild>
              <Button variant="secondary">Batal</Button>
            </DialogClose>
            <Button variant="danger" onClick={hapus}>
              Hapus jadwal
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {impor && <ImporJadwal guru={guru} kelas={kelas} jumlahLama={jadwal.length} onClose={() => setImpor(false)} onDone={reload} setMsg={setMsg} />}
    </div>
  );
}

export function ImporJadwal({ guru, kelas, jumlahLama, onClose, onDone, setMsg }: { guru: Guru[]; kelas: Kelas[]; jumlahLama: number; onClose: () => void; onDone: () => void; setMsg: (m: string) => void }) {
  const [baris, setBaris] = useState<any[]>([]);
  const [gagal, setGagal] = useState<string[]>([]);
  const [ganti, setGanti] = useState(false);
  const [busy, setBusy] = useState(false);

  async function templat() {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.aoa_to_sheet([
      ["Hari", "Jam ke", "Mulai", "Selesai", "Kelas", "Mata pelajaran", "Guru"],
      ["Senin", 1, "07:00", "07:40", "7A", "Matematika", guru[0]?.nama_lengkap ?? "Nama guru"],
      ["Senin", 2, "07:40", "08:20", "7B", "Matematika", guru[0]?.nama_lengkap ?? "Nama guru"],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Jadwal");
    XLSX.writeFile(wb, "template_jadwal_pelajaran.xlsx");
  }

  const waktu = (v: any) => {
    if (typeof v === "number") {
      const m = Math.round(v * 24 * 60);
      return `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
    }
    const m = String(v ?? "").match(/(\d{1,2})[.:](\d{2})/);
    return m ? `${pad(Number(m[1]))}:${m[2]}` : "";
  };

  async function baca(f: File) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
    const aoa: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" });
    const head = (aoa[0] ?? []).map(norm);
    const col = (...n: string[]) => head.findIndex((h) => n.some((x) => h.includes(x)));
    const c = { hari: col("hari"), jam: col("jamke", "jam"), mulai: col("mulai"), selesai: col("selesai"), kelas: col("kelas"), mapel: col("mapel", "matapelajaran"), guru: col("guru", "nama") };
    const ok: any[] = [];
    const bad: string[] = [];
    aoa.slice(1).forEach((r, i) => {
      if (r.every((x) => x === "" || x == null)) return;
      const no = i + 2;
      const hr = HARI.findIndex((h) => h && norm(h) === norm(r[c.hari]));
      const mulai = waktu(r[c.mulai]);
      const selesai = waktu(r[c.selesai]);
      const ng = norm(r[c.guru]);
      const g = guru.find((x) => norm(x.nama_lengkap) === ng) ?? guru.find((x) => ng && (norm(namaGuru(x)).includes(ng) || ng.includes(norm(x.nama_lengkap))));
      const kl = c.kelas >= 0 && r[c.kelas] !== "" ? kelas.find((k) => norm(k.nama_kelas) === norm(r[c.kelas])) : null;
      if (hr < 1) return bad.push(`Baris ${no}: hari tidak dikenali`);
      if (!mulai || !selesai) return bad.push(`Baris ${no}: jam mulai atau selesai tidak terbaca`);
      if (!g) return bad.push(`Baris ${no}: guru "${r[c.guru]}" tidak ditemukan di Data Guru`);
      if (c.kelas >= 0 && r[c.kelas] !== "" && !kl) return bad.push(`Baris ${no}: kelas "${r[c.kelas]}" tidak ditemukan`);
      ok.push({
        hari: hr,
        jam_ke: r[c.jam] !== "" && !isNaN(Number(r[c.jam])) ? Number(r[c.jam]) : null,
        jam_mulai: mulai,
        jam_selesai: selesai,
        kelas_id: kl?.id ?? null,
        guru_id: g.id,
        mata_pelajaran: String(r[c.mapel] ?? "").trim() || g.mata_pelajaran || "-",
      });
    });
    setBaris(ok);
    setGagal(bad);
  }

  async function jalankan() {
    setBusy(true);
    if (ganti) {
      const { error } = await db.from("jadwal_pelajaran").delete().not("id", "is", null);
      if (error) {
        setBusy(false);
        return setMsg("Gagal mengosongkan jadwal lama: " + error.message);
      }
    }
    for (let i = 0; i < baris.length; i += 200) {
      const { error } = await db.from("jadwal_pelajaran").insert(baris.slice(i, i + 200));
      if (error) {
        setBusy(false);
        return setMsg("Gagal mengimpor: " + error.message);
      }
    }
    setBusy(false);
    setMsg(`${baris.length} jam mengajar berhasil diimpor.`);
    onDone();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Impor jadwal pelajaran" description="Kolom: Hari, Jam ke, Mulai, Selesai, Kelas, Mata pelajaran, Guru." style={{ width: "min(calc(100vw - 32px), 620px)" }}>
        <div className="formStack">
          <div className="rowActions">
            <Button variant="secondary" onClick={templat}>
              <Download size={16} aria-hidden="true" />
              Unduh templat
            </Button>
            <input type="file" accept=".xlsx,.xls,.csv" aria-label="Pilih berkas Excel" onChange={(e) => e.target.files?.[0] && baca(e.target.files[0])} />
          </div>
          {(baris.length > 0 || gagal.length > 0) && (
            <p>
              <b>{baris.length}</b> baris siap diimpor{gagal.length ? `, ${gagal.length} dilewati.` : "."}
            </p>
          )}
          {gagal.length > 0 && (
            <ul className="importErr">
              {gagal.slice(0, 8).map((g) => (
                <li key={g}>{g}</li>
              ))}
              {gagal.length > 8 && <li>dan {gagal.length - 8} lainnya</li>}
            </ul>
          )}
          {jumlahLama > 0 && (
            <label className="checkRow">
              <input type="checkbox" checked={ganti} onChange={(e) => setGanti(e.target.checked)} />
              Hapus {jumlahLama} jadwal lama terlebih dahulu (catatan kehadiran terkait ikut terhapus)
            </label>
          )}
          <div className="actions">
            <Button variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <Button variant="primary" onClick={jalankan} loading={busy} disabled={!baris.length}>
              Impor {baris.length} jadwal
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
