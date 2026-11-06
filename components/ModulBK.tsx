"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Crud from "./Crud";
import Absensi from "./Absensi";
import RiwayatSiswa from "./RiwayatSiswa";
import Persuratan from "./Persuratan";
import SuratTemplate from "./SuratTemplate";
import { TEMPLATES } from "../lib/templateSurat";

const db = supabase();

const tabs = ["Absensi Harian", "Pelanggaran", "Layanan BK", "Riwayat Siswa", "Dokumen BK"];

function JenisPelanggaran() {
  return (
    <Crud
      eyebrow="BIMBINGAN KONSELING"
      title="Jenis Pelanggaran"
      subtitle="Daftar jenis pelanggaran tata tertib beserta kategori dan poinnya. Tambah atau ubah sesuai aturan madrasah."
      table="jenis_pelanggaran"
      orderBy="nama_pelanggaran"
      ascending
      addLabel="Tambah Jenis Pelanggaran"
      columns={[
        { key: "nama_pelanggaran", label: "Jenis Pelanggaran" },
        { key: "kategori", label: "Kategori" },
        { key: "poin", label: "Poin" },
      ]}
      fields={[
        { name: "nama_pelanggaran", label: "Nama Pelanggaran", required: true, full: true },
        { name: "kategori", label: "Kategori", type: "select", options: ["Ringan", "Sedang", "Berat"] },
        { name: "poin", label: "Poin", type: "number", defaultValue: 0 },
      ]}
    />
  );
}

function CatatPelanggaran() {
  return (
    <Crud
      eyebrow="BIMBINGAN KONSELING"
      title="Pelanggaran Siswa"
      subtitle="Catat pelanggaran tata tertib beserta poin dan tindak lanjutnya."
      table="pelanggaran_siswa"
      orderBy="tanggal"
      addLabel="Catat Pelanggaran"
      columns={[
        { key: "tanggal", label: "Tanggal", date: true },
        { key: "siswa", label: "Siswa" },
        { key: "jenis_pelanggaran", label: "Pelanggaran" },
        { key: "poin", label: "Poin" },
        { key: "tindak_lanjut", label: "Tindak Lanjut" },
      ]}
      fields={[
        { name: "siswa_id", label: "Siswa", type: "siswa", required: true, full: true },
        { name: "tanggal", label: "Tanggal", type: "date", required: true },
        {
          name: "jenis_pelanggaran",
          label: "Jenis Pelanggaran",
          required: true,
          source: { table: "jenis_pelanggaran", value: "nama_pelanggaran", fill: { poin: "poin" } },
        },
        { name: "poin", label: "Poin", type: "number", defaultValue: 0 },
        { name: "tindak_lanjut", label: "Tindak Lanjut" },
        { name: "keterangan", label: "Keterangan", type: "textarea", full: true },
      ]}
    />
  );
}

function Pelanggaran() {
  const sub = ["Catat Pelanggaran", "Rekap SP", "Jenis Pelanggaran"];
  const [t, setT] = useState(sub[0]);
  return (
    <>
      <div className="tabs">
        {sub.map((x) => (
          <button key={x} className={x === t ? "tab on" : "tab"} onClick={() => setT(x)}>
            {x}
          </button>
        ))}
      </div>
      {t === sub[0] && <CatatPelanggaran />}
      {t === sub[1] && <RekapSP />}
      {t === sub[2] && <JenisPelanggaran />}
    </>
  );
}

function RekapSP() {
  const [rows, setRows] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    db.from("surat")
      .select("id,siswa_id,tanggal,data,siswa(nama_lengkap,kelas(nama_kelas))")
      .eq("jenis_surat", "panggilan_ortu")
      .order("tanggal", { ascending: true })
      .then((res: any) => {
        if (res.error) return setMsg(res.error.message);
        const m = new Map<string, any>();
        (res.data ?? []).forEach((r: any) => {
          if (!r.siswa_id) return;
          const sp = Number(r.data?.sp_ke) || 0;
          const cur = m.get(r.siswa_id) ?? { id: r.siswa_id, nama: "", kelas: "", jumlah: 0, sp: 0, terakhir: "" };
          const sw = Array.isArray(r.siswa) ? r.siswa[0] : r.siswa;
          const kl = Array.isArray(sw?.kelas) ? sw.kelas[0] : sw?.kelas;
          cur.nama = sw?.nama_lengkap ?? cur.nama;
          cur.kelas = kl?.nama_kelas ?? cur.kelas;
          cur.jumlah += 1;
          cur.sp = Math.max(cur.sp, sp || cur.jumlah);
          cur.terakhir = r.tanggal;
          m.set(r.siswa_id, cur);
        });
        setRows([...m.values()].sort((a, b) => b.sp - a.sp || a.nama.localeCompare(b.nama)));
      });
  }, []);

  const shown = rows.filter((r) => r.nama.toLowerCase().includes(q.toLowerCase()));

  return (
    <section className="studentsPage">
      <div className="titleRow">
        <div>
          <p className="eyebrow">BIMBINGAN KONSELING</p>
          <h2>Rekap Surat Peringatan (SP)</h2>
          <p className="muted">
            Panggilan orang tua pertama = SP 1, kedua = SP 2, dan seterusnya. Surat dibuat di tab Dokumen BK → Panggilan Orang Tua.
          </p>
        </div>
      </div>
      {msg && <div className="notice">{msg}</div>}
      <div className="studentPanel">
        <div className="toolbar">
          <div className="recess">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari siswa..." />
          </div>
          <span className="muted">{shown.length} siswa</span>
        </div>
        <div className="studentTable">
          <table>
            <thead>
              <tr>
                <th>Siswa</th>
                <th>Kelas</th>
                <th>SP Terakhir</th>
                <th>Jumlah Panggilan</th>
                <th>Terakhir</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.nama}</b>
                  </td>
                  <td>{r.kelas || "—"}</td>
                  <td>
                    <span className="statusPill">SP {r.sp}</span>
                  </td>
                  <td>{r.jumlah}</td>
                  <td>{r.terakhir ? new Date(r.terakhir).toLocaleDateString("id-ID") : "—"}</td>
                </tr>
              ))}
              {!shown.length && (
                <tr>
                  <td colSpan={5} className="emptyRow">
                    Belum ada siswa yang dipanggil.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function KlasifikasiBK() {
  return (
    <Crud
      eyebrow="BIMBINGAN KONSELING"
      title="Klasifikasi Surat BK"
      subtitle="Kode klasifikasi untuk surat BK. Kode ini dipakai pada nomor surat otomatis."
      table="klasifikasi_surat"
      orderBy="kode"
      ascending
      fixed={{ kategori: "BK" }}
      addLabel="Tambah Klasifikasi"
      fields={[
        { name: "kode", label: "Kode (mis. 421.4 atau BK)", required: true },
        { name: "nama", label: "Nama Klasifikasi", required: true },
      ]}
      columns={[
        { key: "kode", label: "Kode" },
        { key: "nama", label: "Nama" },
      ]}
    />
  );
}

function DokumenBK() {
  const bk = TEMPLATES.filter((t) => t.kategori === "BK");
  const tabs2 = [
    { key: "arsip", label: "Arsip Surat BK" },
    ...bk.map((t) => ({ key: t.key, label: t.label })),
    { key: "klasifikasi", label: "Klasifikasi Surat" },
  ];
  const [t, setT] = useState("arsip");
  const tpl = bk.find((x) => x.key === t);
  return (
    <>
      <div className="tabs">
        {tabs2.map((x) => (
          <button key={x.key} className={x.key === t ? "tab on" : "tab"} onClick={() => setT(x.key)}>
            {x.label}
          </button>
        ))}
      </div>
      {t === "arsip" && <Persuratan kategori="BK" />}
      {tpl && <SuratTemplate key={tpl.key} template={tpl} />}
      {t === "klasifikasi" && <KlasifikasiBK />}
    </>
  );
}

function LayananBK() {
  return (
    <Crud
      eyebrow="BIMBINGAN KONSELING"
      title="Layanan BK"
      subtitle="Catat konseling, bimbingan, dan tindak lanjutnya."
      table="layanan_bk"
      orderBy="tanggal"
      addLabel="Catat Layanan"
      columns={[
        { key: "tanggal", label: "Tanggal", date: true },
        { key: "siswa", label: "Siswa" },
        { key: "jenis_layanan", label: "Layanan" },
        { key: "topik", label: "Topik" },
        { key: "status", label: "Status" },
      ]}
      fields={[
        { name: "siswa_id", label: "Siswa", type: "siswa", required: true, full: true },
        { name: "tanggal", label: "Tanggal", type: "date", required: true },
        {
          name: "jenis_layanan",
          label: "Jenis Layanan",
          type: "select",
          options: [
            "Konseling Individu",
            "Konseling Kelompok",
            "Bimbingan Klasikal",
            "Konsultasi Orang Tua",
            "Home Visit",
            "Lainnya",
          ],
        },
        { name: "topik", label: "Topik", required: true },
        { name: "status", label: "Status", type: "select", options: ["Berjalan", "Selesai", "Tindak Lanjut"] },
        { name: "uraian", label: "Uraian", type: "textarea", full: true },
        { name: "tindak_lanjut", label: "Tindak Lanjut", type: "textarea", full: true },
      ]}
    />
  );
}

export default function ModulBK({ view }: { view: string }) {
  const [tab, setTab] = useState(tabs[0]);
  // Menu "BK" (admin) menampilkan tab; menu BK lain langsung ke halamannya
  const current = view === "BK" ? tab : view;

  return (
    <>
      {view === "BK" && (
        <div className="tabs">
          {tabs.map((t) => (
            <button key={t} className={t === current ? "tab on" : "tab"} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
      )}

      {current === "Absensi Harian" && <Absensi />}
      {current === "Pelanggaran" && <Pelanggaran />}
      {current === "Layanan BK" && <LayananBK />}
      {current === "Riwayat Siswa" && <RiwayatSiswa />}
      {current === "Dokumen BK" && <DokumenBK />}
    </>
  );
}
