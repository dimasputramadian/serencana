"use client";
import { createContext, useContext } from "react";
import type { Locale, MessageKey } from "./messages";
import { t } from "./messages";
export const LocaleContext = createContext<Locale>("id");
export function useI18n() { const locale = useContext(LocaleContext); return { locale, t: (key: MessageKey) => t(locale, key) }; }
