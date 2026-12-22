import Image from "next/image";
import Link from "next/link";

export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-2.5 rounded font-serif text-[1.35rem] font-semibold tracking-tight text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Image
        src="/icons/icon-192.png"
        alt=""
        width={31}
        height={31}
        unoptimized
        className="rounded-[7px]"
      />
      <span>
        serencana<span className="text-primary">.</span>
      </span>
    </Link>
  );
}
