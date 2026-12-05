import { redirect } from 'next/navigation'

/** Outlet az aukciós piactéren – régi shop URL kompatibilitás. */
export default function ShopOutletRedirectPage() {
  redirect('/auction/outlet')
}