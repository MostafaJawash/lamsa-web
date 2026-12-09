"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  BagIcon,
  BellIcon,
  HeartIcon,
  PinIcon,
  SettingsIcon,
  UserIcon,
} from "@/components/shared/icons";
const ICONS: Record<string, React.ReactNode> = {
  "/account": <UserIcon />,
  "/account/orders": <BagIcon />,
  "/account/addresses": <PinIcon />,
  "/account/notifications": <BellIcon />,
  "/favorites": <HeartIcon />,
  "/account/settings": <SettingsIcon />,
};

type Item = { href: Route; label: string };

/** The account navigation: icons, the current page marked (aria-current), unread count. */
export function AccountNav({
  items,
  notificationsBadge,
}: {
  items: readonly Item[];
  /** The unread count (a server-rendered node, it reads the session). */
  notificationsBadge: React.ReactNode;
}) {
  const pathname = usePathname();
  const current = (href: string) =>
    href === "/account"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <ul>
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            aria-current={current(item.href) ? "page" : undefined}
          >
            {ICONS[item.href]}
            <span>{item.label}</span>
            {item.href === "/account/notifications" ? (
              <span className="lm-inline-badge">{notificationsBadge}</span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
