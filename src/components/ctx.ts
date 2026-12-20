import { createContext, useContext } from "react";
import type { Lang, Tab, Text } from "../lib/i18n";
import type { Payslip, Period } from "../lib/payroll";
import type { Tepat } from "../lib/store";

export type Ctx = {
  lang: Lang;
  t: Text;
  app: Tepat;
  go: (tab: Tab) => void;
  openSlip: (slip: Payslip, period: Period, preview: boolean) => void;
};

export const AppCtx = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error("AppCtx belum tersedia");
  return c;
}
