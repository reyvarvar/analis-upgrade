import { redirect } from 'next/navigation';

// Isi lama sama dengan halaman utama. Tautan lama tetap berfungsi.
export default function ScannerPage() {
  redirect('/');
}
