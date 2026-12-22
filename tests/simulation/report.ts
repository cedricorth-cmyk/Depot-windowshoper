/** Eine Zeile je Prüfung, die run.mjs einsammelt. */
export function result(area: string, name: string, ok: boolean, detail: string) {
  console.log(`RESULT|${area}|${name}|${ok ? 'PASS' : 'FAIL'}|${detail.replace(/[|\n]/g, ' ')}`);
}
