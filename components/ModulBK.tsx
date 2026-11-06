import React, { useState } from 'react';

export interface CatatanBK {
  id: string;
  siswaId: string;
  namaSiswa: string;
  kelas: string;
  tanggal: string;
  jenisPelanggaran: string;
  poin: number;
  jumlahPemanggilan: number; // Pemanggilan ke-1, 2, dst.
  statusSP: 'Tanpa SP' | 'SP 1' | 'SP 2' | 'SP 3';
  keterangan: string;
}

export default function ModulBK() {
  const [dataBK, setDataBK] = useState<CatatanBK[]>([]);
  const [form, setForm] = useState({
    namaSiswa: '',
    kelas: '',
    jenisPelanggaran: '',
    poin: 10,
    jumlahPemanggilan: 1,
    keterangan: '',
  });

  // Fungsi menghitung SP berdasarkan frekuensi pemanggilan orang tua
  const hitungStatusSP = (pemanggilan: number): CatatanBK['statusSP'] => {
    if (pemanggilan === 1) return 'SP 1';
    if (pemanggilan === 2) return 'SP 2';
    if (pemanggilan >= 3) return 'SP 3';
    return 'Tanpa SP';
  };

  const handleTambahBK = (e: React.FormEvent) => {
    e.preventDefault();
    const statusSP = hitungStatusSP(form.jumlahPemanggilan);
    const dataBaru: CatatanBK = {
      id: Date.now().toString(),
      siswaId: `SIS-${Date.now()}`,
      namaSiswa: form.namaSiswa,
      kelas: form.kelas,
      tanggal: new Date().toISOString().split('T')[0],
      jenisPelanggaran: form.jenisPelanggaran,
      poin: form.poin,
      jumlahPemanggilan: form.jumlahPemanggilan,
      statusSP: statusSP,
      keterangan: form.keterangan,
    };

    setDataBK([dataBaru, ...dataBK]);
    setForm({ namaSiswa: '', kelas: '', jenisPelanggaran: '', poin: 10, jumlahPemanggilan: 1, keterangan: '' });
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow space-y-6">
      <h2 className="text-2xl font-bold text-gray-800">Modul Bimbingan Konseling (BK)</h2>

      {/* Form Input Pelanggaran */}
      <form onSubmit={handleTambahBK} className="grid grid-cols-1 md:grid-cols-2 gap-4 border p-4 rounded-md bg-gray-50">
        <div>
          <label className="block text-sm font-medium">Nama Siswa</label>
          <input
            type="text"
            required
            value={form.namaSiswa}
            onChange={(e) => setForm({ ...form, namaSiswa: e.target.value })}
            className="w-full mt-1 p-2 border rounded-md"
            placeholder="Contoh: Ahmad Sodiq"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">Kelas</label>
          <input
            type="text"
            required
            value={form.kelas}
            onChange={(e) => setForm({ ...form, kelas: e.target.value })}
            className="w-full mt-1 p-2 border rounded-md"
            placeholder="Contoh: 1B"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-sm font-medium">Jenis Pelanggaran</label>
          <input
            type="text"
            required
            value={form.jenisPelanggaran}
            onChange={(e) => setForm({ ...form, jenisPelanggaran: e.target.value })}
            className="w-full mt-1 p-2 border rounded-md"
            placeholder="Deskripsi pelanggaran..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium">Jumlah Pemanggilan Orang Tua</label>
          <select
            value={form.jumlahPemanggilan}
            onChange={(e) => setForm({ ...form, jumlahPemanggilan: Number(e.target.value) })}
            className="w-full mt-1 p-2 border rounded-md bg-white"
          >
            <option value={1}>Pemanggilan Ke-1 (Terbit SP 1)</option>
            <option value={2}>Pemanggilan Ke-2 (Terbit SP 2)</option>
            <option value={3}>Pemanggilan Ke-3 (Terbit SP 3)</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium">Status SP Otomatis</label>
          <div className="mt-2 text-lg font-bold text-red-600">
            {hitungStatusSP(form.jumlahPemanggilan)}
          </div>
        </div>

        <div className="md:col-span-2">
          <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700">
            Simpan Catatan BK & Terbitkan SP
          </button>
        </div>
      </form>

      {/* Tabel Data Pelanggaran Siswa */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse border border-gray-200">
          <thead>
            <tr className="bg-gray-100">
              <th className="p-3 border">Tanggal</th>
              <th className="p-3 border">Siswa</th>
              <th className="p-3 border">Kelas</th>
              <th className="p-3 border">Pelanggaran</th>
              <th className="p-3 border">Pemanggilan Ortup</th>
              <th className="p-3 border">Status SP</th>
            </tr>
          </thead>
          <tbody>
            {dataBK.map((item) => (
              <tr key={item.id} className="hover:bg-gray-50">
                <td className="p-3 border">{item.tanggal}</td>
                <td className="p-3 border font-semibold">{item.namaSiswa}</td>
                <td className="p-3 border">{item.kelas}</td>
                <td className="p-3 border">{item.jenisPelanggaran}</td>
                <td className="p-3 border text-center">Ke-{item.jumlahPemanggilan}</td>
                <td className="p-3 border">
                  <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                    item.statusSP === 'SP 1' ? 'bg-yellow-100 text-yellow-800' :
                    item.statusSP === 'SP 2' ? 'bg-orange-100 text-orange-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {item.statusSP}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
