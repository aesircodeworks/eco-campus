import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
export function writeCSV(output: string, file: string, rows: (string | number)[][]) {
  mkdirSync(output, { recursive: true })
  const esc = (n: string | number) =>
    typeof n === 'number' ? String(n) : '"' + n.replaceAll('"', '""') + '"'
  writeFileSync(
    resolve(output, 'EC-P03.11-' + file + '.csv'),
    rows.map((row) => row.map(esc).join(',')).join('\r\n') + '\r\n',
  )
}
