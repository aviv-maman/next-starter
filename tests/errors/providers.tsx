import type { FC, ReactNode } from "react";
import { cookies } from "next/headers";

type ProvidersProps = Readonly<{ children: ReactNode }>;

// Trigger a layout failure without replacing the real document or translation provider.
export const Providers: FC<ProvidersProps> = async ({ children }) => {
  if ((await cookies()).get("failure")?.value === "layout") throw new Error("Synthetic failure");

  return children;
};
