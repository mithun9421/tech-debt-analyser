export { auth as middleware } from "@/lib/auth";

export const config = {
  matcher: ["/scan/:path*", "/dashboard/:path*", "/history/:path*"],
};
