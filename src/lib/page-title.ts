export const appName = "Student Information System";

/**
 * Route `head` with the browser-tab title. Keep people's names out of it: titles stay in the
 * browser history of shared computers.
 */
export function pageTitle(title: string) {
  return { meta: [{ title: `${title} · ${appName}` }] };
}
