"use client";

import { createContext, useContext } from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export type MemberProfile = { id: string; displayName: string; avatarUrl: string | null };

const MembersContext = createContext<ReadonlyMap<string, MemberProfile>>(new Map());

/** Household members' photos, so any `UserAvatar` only needs a user id. Provided once by the app shell. */
export function MembersProvider({ members, children }: { members: MemberProfile[]; children: React.ReactNode }) {
  return <MembersContext.Provider value={new Map(members.map((m) => [m.id, m]))}>{children}</MembersContext.Provider>;
}

export const useMember = (userId: string | null | undefined) => {
  const members = useContext(MembersContext);
  return userId ? members.get(userId) : undefined;
};

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const SIZES = {
  xs: "size-4 text-[8px]",
  sm: "size-5 text-[9px]",
  md: "size-7 text-xs",
  lg: "size-10 text-sm",
  xl: "size-20 text-2xl",
} as const;

/**
 * A user's photo in a circle, falling back to their initials. Use it wherever the app refers to a person.
 * The photo comes from `MembersProvider` by `userId`; pass `avatarUrl` to override (e.g. a preview).
 */
export function UserAvatar({
  userId,
  name,
  avatarUrl,
  size = "md",
  className,
  fallbackClassName,
}: {
  userId?: string | null;
  name: string;
  avatarUrl?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
  fallbackClassName?: string;
}) {
  const member = useMember(userId);
  const src = avatarUrl !== undefined ? avatarUrl : member?.avatarUrl;
  return (
    <Avatar className={cn(SIZES[size], className)} title={name}>
      {src && <AvatarImage src={src} alt="" className="object-cover" />}
      <AvatarFallback className={cn("font-medium", fallbackClassName)}>{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

/** Overlapping avatars of several people, e.g. a shared account's owners. */
export function AvatarStack({ people, size = "sm", className }: { people: { userId: string; name: string }[]; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span className={cn("flex -space-x-1.5", className)}>
      {people.map((p) => (
        <UserAvatar key={p.userId} userId={p.userId} name={p.name} size={size} className="ring-2 ring-background" />
      ))}
    </span>
  );
}
