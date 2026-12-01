"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { IconChef, IconCash, IconLogout, IconStore } from "@/components/Icons";
import { LiveDot, Logo, Skeleton } from "@/components/ui";
import { getBackend } from "@/lib/backend";
import { ROLE_LABEL } from "@/lib/config";
import { useStaffGate } from "@/lib/hooks";
import type { Role, StaffSession } from "@/lib/types";

const ROLE_ICON: Record<Role, ReactNode> = {
  admin: <IconStore size={16} />,
  chef: <IconChef size={16} />,
  receptionist: <IconCash size={16} />,
};

/** Guards a console by role and renders the common top bar. */
export function StaffGate({ role, children }: { role: Role; children: (session: StaffSession) => ReactNode }) {
  const session = useStaffGate(role);
  const router = useRouter();

  async function signOut() {
    await getBackend().signOut();
    router.replace("/staff");
  }

  if (!session) {
    return (
      <div className="staff">
        <div className="staff-top"><Logo size={30} /></div>
        <div className="staff-main">
          <Skeleton style={{ height: 38, width: 260, marginBottom: 20 }} />
          <div className="stats">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} style={{ height: 112, borderRadius: 18 }} />)}
          </div>
          <Skeleton style={{ height: 360, borderRadius: 20, marginTop: 20 }} />
        </div>
      </div>
    );
  }

  return (
    <div className="staff">
      <header className="staff-top">
        <Logo size={30} />
        <span className={`role-pill role-pill--${role}`}>{ROLE_ICON[role]} {ROLE_LABEL[role]}</span>
        <span className="staff-top__spacer" />
        <LiveDot label="Live" />
        <span className="staff-top__user">
          <span className="avatar">{session.fullName.charAt(0).toUpperCase()}</span>
          <span className="staff-top__name">{session.fullName}</span>
        </span>
        <button className="btn btn--ghost btn--sm" onClick={signOut}><IconLogout size={16} /> <span className="hide-sm">Sign out</span></button>
      </header>
      <div className="staff-main">{children(session)}</div>
    </div>
  );
}
