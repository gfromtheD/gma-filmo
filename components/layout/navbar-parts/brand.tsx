import Link from "next/link";

export function NavbarBrand() {
  return (
    <Link href="/" className="flex shrink-0 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo-manzoo.svg" alt="Manzoo" width={54} height={40} className="h-10 w-auto" />
    </Link>
  );
}
