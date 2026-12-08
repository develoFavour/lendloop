import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-hairline bg-obsidian text-paper">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col items-start justify-between gap-4 px-4 py-10 sm:flex-row sm:items-center sm:px-6">
        <div className="space-y-1">
          <p className="text-[16px] tracking-[-0.01em] text-paper">LendLoop</p>
          <p className="text-[13px] text-ash">
            Borrow what you need. Lend what you don’t.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-[13px] text-ash">
          <Link
            href="/#shelf"
            className="transition-colors duration-300 ease-out hover:text-paper"
          >
            Shelf
          </Link>
          <Link
            href="/dashboard"
            className="transition-colors duration-300 ease-out hover:text-paper"
          >
            Dashboard
          </Link>
          <span>Fluence International Take-Home</span>
        </div>
      </div>
    </footer>
  );
}
