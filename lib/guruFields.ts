import { norm, txt, toDate } from "./siswaLengkap";

export const GURU_TEXT = [
  "nama_lengkap", "gelar_depan", "gelar_belakang", "nik", "nip", "nuptk", "peg_id", "tempat_lahir", "agama",
  "alamat", "no_hp", "email", "status_kepegawaian", "jabatan", "pendidikan_terakhir",
  "mata_pelajaran", "tugas_tambahan", "golongan", "sertifikasi", "nrg", "no_sertifikat", "foto_url",
];
export const GURU_DATE = ["tanggal_lahir", "tmt_mengajar"];

const A = (f: string, ...n: string[]) => n.map((x) => [x, f] as const);
export const GURU_ALIAS: Record<string, string> = Object.fromEntries([
  ...A("nama_lengkap", "namalengkap", "nama", "namaguru", "namagtk"),
  ...A("gelar_depan", "gelardepan"),
  ...A("gelar_belakang", "gelarbelakang", "gelar"),
  ...A("nik", "nik", "noktp", "ktp"),
  ...A("nip", "nip"),
  ...A("nuptk", "nuptk", "nuptkor npk".replace(" ","")),
  ...A("peg_id", "pegid", "idpegawai", "pegawaiid"),
  ...A("jenis_kelamin", "jeniskelamin", "jk", "lp"),
  ...A("tempat_lahir", "tempatlahir"),
  ...A("tanggal_lahir", "tanggallahir", "tgllahir"),
  ...A("ttl", "ttl", "tempattanggallahir", "tempatdantanggallahir"),
  ...A("agama", "agama"),
  ...A("alamat", "alamat", "alamatlengkap"),
  ...A("no_hp", "nohp", "hp", "telepon", "telp", "nowa", "nohpwa"),
  ...A("email", "email"),
  ...A("status_kepegawaian", "statuskepegawaian", "statuspegawai", "status"),
  ...A("jabatan", "jabatan", "tugas"),
  ...A("pendidikan_terakhir", "pendidikanterakhir", "pendidikan", "pendidikanakhir"),
  ...A("mata_pelajaran", "matapelajaran", "mapel", "mengajar", "matapelajaranyangdiajarkan"),
  ...A("tugas_tambahan", "tugastambahan"),
  ...A("golongan", "golongan", "pangkatgolongan", "golru", "pangkat"),
  ...A("tmt_mengajar", "tmt", "tmtmengajar", "tanggalmulaitugas", "tmtguru"),
  ...A("sertifikasi", "sertifikasi", "statussertifikasi", "sertifikasiguru"),
  ...A("nrg", "nrg", "nomorregistrasiguru"),
  ...A("no_sertifikat", "nosertifikat", "nomorsertifikat", "nosertifikatpendidik"),
  ...A("foto_url", "foto", "fotourl", "linkfoto", "linkfotodrive"),
  ...A("aktif", "aktif", "statusaktif"),
]);

export function bacaTabelGuru(aoa: any[][]) {
  let h = -1;
  for (let i = 0; i < Math.min(aoa.length, 25); i++) {
    const cells = (aoa[i] ?? []).map(norm);
    const hasNama = cells.some((c) => c === "nama" || c === "namalengkap" || c === "namaguru" || c === "namagtk");
    const known = cells.filter((c) => GURU_ALIAS[c]).length;
    if (hasNama && known >= 2) {
      h = i;
      break;
    }
  }
  if (h < 0) return null;
  const headers = (aoa[h] ?? []).map(norm);
  return { headers, rows: aoa.slice(h + 1).map((cells, i) => ({ rowNo: h + 2 + i, cells })) };
}

export { txt, toDate, norm };
