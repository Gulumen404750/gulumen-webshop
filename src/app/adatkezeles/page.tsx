import { redirect } from 'next/navigation'

/** Régi útvonal. A tartalom az /adatvedelem oldalon van; a next.config is ide irányít. */
export default function AdatkezelesRedirectPage() {
  redirect('/adatvedelem')
}
