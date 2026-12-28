"use client";
import type { FC, ReactNode } from "react";

type ProvidersProps = Readonly<{ children: ReactNode }>;

export const Providers: FC<ProvidersProps> = ({ children }) => children;
