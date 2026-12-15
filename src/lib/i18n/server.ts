import "server-only";
import { cookies } from "next/headers";
import { normalizeLocale } from "./messages";
export async function getRequestLocale() { return normalizeLocale((await cookies()).get("serencana_locale")?.value); }
