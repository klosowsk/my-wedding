import createMiddleware from "next-intl/middleware";
import { routing } from "./lib/i18n/routing";

export default createMiddleware(routing);

export const config = {
  matcher: ["/((?!api|icon|_next|_vercel|admin|fonts|images|gallery|assets|.*\\..*).*)"],
};
