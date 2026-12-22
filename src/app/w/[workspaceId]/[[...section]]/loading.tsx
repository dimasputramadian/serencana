import { getRequestLocale } from "@/lib/i18n/server";
export default async function Loading(){
  const id=(await getRequestLocale())==="id";
  return <main aria-busy="true" className="mx-auto grid max-w-6xl gap-6 px-5 py-12" role="status">
    <span className="sr-only">{id?"Memuat ruang kerja":"Loading workspace"}</span>
    <div className="editorial-skeleton h-12 w-3/5 rounded" aria-hidden/>
    <div className="grid gap-4 md:grid-cols-3" aria-hidden>
      {[0,1,2].map(key=><div key={key} className="editorial-skeleton h-52 rounded-xl"/>)}
    </div>
  </main>;
}
