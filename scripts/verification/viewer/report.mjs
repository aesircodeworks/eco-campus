import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function writeReport(directory, { bundle, csv }) {
  const jsonFile = join(directory, 'eco-campus-viewer-v1.json')
  const csvFile = join(directory, 'eco-campus-page-map.csv')
  if (existsSync(jsonFile) || existsSync(csvFile))
    throw new Error('Report already exists in ' + directory)
  mkdirSync(directory, { recursive: true })
  writeFileSync(jsonFile, JSON.stringify(bundle, null, 2) + '\n', { flag: 'wx' })
  writeFileSync(csvFile, csv, { flag: 'wx' })
  return { jsonFile, csvFile }
}
