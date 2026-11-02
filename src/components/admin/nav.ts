/** The admin sections, in sidebar order. */
export const ADMIN_LINKS = [
  { href: "/admin", label: "Review queue" },
  { href: "/admin/stops", label: "Stops" },
  { href: "/admin/areas", label: "Areas" },
  { href: "/admin/regions", label: "Regions" },
  { href: "/admin/quests", label: "Quests" },
  { href: "/admin/check-ins", label: "Check-ins" },
] as const;

/** The section a path belongs to; /admin itself only matches exactly. */
export function activeLink(pathname: string) {
  return (
    ADMIN_LINKS.find((link) =>
      link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href),
    ) ?? ADMIN_LINKS[0]
  );
}
