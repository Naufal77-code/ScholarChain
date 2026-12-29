import { useMemo, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Building2,
  FilePlus2,
  PlusCircle,
  Save,
  XCircle,
} from 'lucide-react';
import { isAddress } from 'ethers';
import type { DataTypeDef, Issuer, Notify } from '../types/scholarchain';
import { shortenHash } from '../utils/crypto';

interface PortalAdminProps {
  issuers: Issuer[];
  dataTypes: DataTypeDef[];
  onAddIssuer: (payload: {
    name: string;
    wallet: string;
    category: 'Kampus' | 'Penyelenggara';
  }) => Promise<boolean>;
  onAddDataType: (payload: { name: string; campusOnly: boolean }) => Promise<boolean>;
  onSetIssuerActive: (wallet: string, active: boolean) => Promise<boolean>;
  onSetDataTypeActive: (id: string, active: boolean) => Promise<boolean>;
  onNotify: Notify;
  sibuk: boolean;
}

type RegistryFilter = 'semua' | 'penerbit' | 'jenis';

export function PortalAdmin({
  issuers,
  dataTypes,
  onAddIssuer,
  onAddDataType,
  onSetIssuerActive,
  onSetDataTypeActive,
  onNotify,
  sibuk,
}: PortalAdminProps) {
  // Form 1: Tambah Penerbit Resmi
  const [issuerName, setIssuerName] = useState('');
  const [issuerWallet, setIssuerWallet] = useState('');
  const [issuerCategory, setIssuerCategory] = useState<'Kampus' | 'Penyelenggara'>('Kampus');

  // Form 2: Tambah Jenis Data
  const [dataTypeName, setDataTypeName] = useState('');
  const [campusOnly, setCampusOnly] = useState(true);

  // Filter table
  const [filter, setFilter] = useState<RegistryFilter>('semua');

  const handleIssuerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!issuerName.trim() || !issuerWallet.trim()) {
      onNotify('Lengkapi nama institusi dan alamat wallet penerbit.', 'warning');
      return;
    }
    if (!isAddress(issuerWallet.trim())) {
      onNotify('Alamat wallet harus 0x diikuti 40 karakter heksadesimal.', 'warning');
      return;
    }
    const berhasil = await onAddIssuer({
      name: issuerName.trim(),
      wallet: issuerWallet.trim(),
      category: issuerCategory,
    });
    if (!berhasil) return;
    onNotify(`${issuerName.trim()} terdaftar sebagai penerbit resmi.`, 'success');
    setIssuerName('');
    setIssuerWallet('');
  };

  const handleDataTypeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dataTypeName.trim()) {
      onNotify('Masukkan nama jenis data terlebih dahulu.', 'warning');
      return;
    }
    if (!(await onAddDataType({ name: dataTypeName.trim(), campusOnly }))) return;
    onNotify(`Jenis data ${dataTypeName.trim()} tersimpan.`, 'success');
    setDataTypeName('');
  };

  const registryRows = useMemo(() => {
    const rows: {
      key: string;
      kind: 'penerbit' | 'jenis';
      id: string;
      name: string;
      categoryLabel: string;
      ruleOrWallet: string;
      isMono: boolean;
      active: boolean;
    }[] = [];

    if (filter === 'semua' || filter === 'penerbit') {
      issuers.forEach((iss) => {
        rows.push({
          key: `iss-${iss.wallet}`,
          kind: 'penerbit',
          id: iss.wallet,
          name: iss.name,
          categoryLabel: `Penerbit (${iss.category})`,
          ruleOrWallet: shortenHash(iss.wallet),
          isMono: true,
          active: iss.active,
        });
      });
    }

    if (filter === 'semua' || filter === 'jenis') {
      dataTypes.forEach((dt) => {
        rows.push({
          key: `dt-${dt.id}`,
          kind: 'jenis',
          id: dt.id,
          name: dt.name,
          categoryLabel: 'Jenis Data',
          ruleOrWallet: dt.campusOnly ? 'Khusus Kampus' : 'Kampus & Penyelenggara',
          isMono: false,
          active: dt.active,
        });
      });
    }

    return rows;
  }, [issuers, dataTypes, filter]);

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-[24px] leading-8 font-bold tracking-[-0.25px] text-light-on-surface">
          Portal Admin
        </h1>
        <p className="text-[14px] leading-5 text-light-on-surface-variant max-w-2xl">
          Kelola daftar penerbit resmi (Kampus/Penyelenggara), definisi jenis data, dan status aktif/nonaktif jaringan.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Tambah Penerbit Resmi */}
        <form
          onSubmit={handleIssuerSubmit}
          className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
            <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
              Tambah Penerbit Resmi
            </h2>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-light-on-surface">
              Nama Institusi / Penyelenggara
            </span>
            <input
              type="text"
              value={issuerName}
              onChange={(e) => setIssuerName(e.target.value)}
              placeholder="Universitas Gadjah Mada"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-light-on-surface">
                Wallet Address
              </span>
              <input
                type="text"
                value={issuerWallet}
                onChange={(e) => setIssuerWallet(e.target.value)}
                placeholder="0x..."
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-mono text-[13px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-light-on-surface">
                Kategori Penerbit
              </span>
              <select
                value={issuerCategory}
                onChange={(e) =>
                  setIssuerCategory(e.target.value as 'Kampus' | 'Penyelenggara')
                }
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="Kampus">Kampus</option>
                <option value="Penyelenggara">Penyelenggara</option>
              </select>
            </label>
          </div>

          <button
            type="submit"
            disabled={sibuk}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary min-h-[42px] cursor-pointer"
          >
            <PlusCircle className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>Tambah Penerbit</span>
          </button>
        </form>

        {/* Form Tambah Jenis Data */}
        <form
          onSubmit={handleDataTypeSubmit}
          className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex items-center gap-2.5">
            <FilePlus2 className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
            <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
              Tambah Jenis Data
            </h2>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-light-on-surface">
              Nama Jenis Data
            </span>
            <input
              type="text"
              value={dataTypeName}
              onChange={(e) => setDataTypeName(e.target.value)}
              placeholder="Sertifikat Kompetensi Profesi"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <div className="flex items-center justify-between gap-4 bg-light-surface-container-low rounded-xl p-4">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[14px] font-semibold text-light-on-surface">
                Khusus Kampus
              </span>
              <span className="text-[13px] leading-5 text-light-on-surface-variant">
                Hanya institusi berkategori Kampus yang dapat menerbitkan jenis data ini.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={campusOnly}
              aria-label="Toggle Khusus Kampus"
              onClick={() => setCampusOnly((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 ${
                campusOnly ? 'bg-light-primary' : 'bg-light-outline-variant'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-light-on-primary transition-transform duration-150 ${
                  campusOnly ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <button
            type="submit"
            disabled={sibuk}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary min-h-[42px] cursor-pointer"
          >
            <Save className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>Simpan Jenis Data</span>
          </button>
        </form>
      </div>

      {/* Tabel Manajemen Status Aktif / Nonaktif */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-headline text-[20px] leading-7 font-semibold text-light-on-surface">
            Manajemen Status Aktif / Nonaktif
          </h2>

          <div
            role="group"
            aria-label="Filter entitas registri"
            className="inline-flex items-center gap-1 p-1 bg-light-surface-container rounded-lg self-start sm:self-auto"
          >
            {(
              [
                { id: 'semua', label: 'Semua' },
                { id: 'penerbit', label: 'Penerbit' },
                { id: 'jenis', label: 'Jenis Data' },
              ] as { id: RegistryFilter; label: string }[]
            ).map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`px-3 py-1 text-[12px] font-semibold rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-on-surface'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Entitas / Jenis Data
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Kategori
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Wallet / Aturan
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right text-[12px] font-semibold text-light-on-surface-variant whitespace-nowrap"
                  >
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/70">
                {registryRows.map((row) => (
                  <tr
                    key={row.key}
                    className="hover:bg-light-surface-container-low/60 transition-colors"
                  >
                    <td className="px-4 py-3.5 text-[14px] text-light-on-surface">
                      {row.name}
                    </td>
                    <td className="px-4 py-3.5 text-[14px] text-light-on-surface-variant whitespace-nowrap">
                      {row.categoryLabel}
                    </td>
                    <td
                      className={`px-4 py-3.5 whitespace-nowrap ${
                        row.isMono
                          ? 'font-mono text-[12px] text-light-on-surface-variant tabular-nums'
                          : 'text-[12px] font-semibold text-light-primary'
                      }`}
                    >
                      {row.ruleOrWallet}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {row.active ? (
                        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success">
                          <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Aktif</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-light-error">
                          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Nonaktif</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={sibuk}
                        onClick={() =>
                          void (row.kind === 'penerbit' ? onSetIssuerActive : onSetDataTypeActive)(
                            row.id,
                            !row.active
                          )
                        }
                        className={`inline-flex items-center px-3 py-1.5 rounded-lg disabled:opacity-60 text-[12px] font-semibold transition-colors duration-150 cursor-pointer ${
                          row.active
                            ? 'bg-light-error-container text-light-on-error-container hover:bg-light-error hover:text-light-on-error'
                            : 'bg-success-container text-on-success-container hover:bg-success hover:text-on-success'
                        }`}
                      >
                        {row.active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
