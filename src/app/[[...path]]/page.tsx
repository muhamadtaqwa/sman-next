import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PageScreen } from "@/components/page-screen";
import { currentUser } from "@/lib/auth";
import { loadPage, pages, toClient, type PageName } from "@/lib/page-data";
import { HttpError } from "@/lib/validation";

type Params = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Page({ params, searchParams }: Params) {
  const { path } = await params;
  const page = (path ?? []).join("/") as PageName;
  if (!pages.includes(page)) notFound();
  const actor = await currentUser(true);
  if (page === "login") {
    if (actor) redirect("/");
    return <PageScreen page={page} props={{}} />;
  }
  if (!actor) redirect("/login");
  const query = Object.fromEntries(Object.entries(await searchParams).flatMap(([key, value]) =>
    typeof value === "string" ? [[key, value.slice(0, 255)]] : [],
  ));
  try {
    const props = await loadPage(page, actor, query);
    return <PageScreen key={page} page={page} props={toClient({ ...props, auth: { user: actor } })} />;
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) {
      return (
        <main className="mx-auto max-w-lg px-6 py-24 text-slate-800">
          <h1 className="mb-4 text-2xl font-bold">Akses dibatasi</h1>
          <p className="mb-6">{error.message}</p>
          <Button asChild className="px-4 py-2"><Link href="/">Kembali ke dashboard</Link></Button>
        </main>
      );
    }
    throw error;
  }
}
