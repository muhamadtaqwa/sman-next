export type Wilayah = { id: string; name: string };

async function fetchWilayah(url: string): Promise<Wilayah[]> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Gagal memuat data wilayah (${res.status}).`);
    return res.json();
}

export const getProvinsi = () =>
    fetchWilayah("https://www.emsifa.com/api-wilayah-indonesia/api/provinces.json");

export const getKabupaten = (provinsiId: string) =>
    fetchWilayah(`https://www.emsifa.com/api-wilayah-indonesia/api/regencies/${encodeURIComponent(provinsiId)}.json`);

export const getKecamatan = (kabupatenId: string) =>
    fetchWilayah(`https://www.emsifa.com/api-wilayah-indonesia/api/districts/${encodeURIComponent(kabupatenId)}.json`);

export const getDesa = (kecamatanId: string) =>
    fetchWilayah(`https://www.emsifa.com/api-wilayah-indonesia/api/villages/${encodeURIComponent(kecamatanId)}.json`);
