import { verify } from './verify.mjs'
import { writeReport } from './report.mjs'

const result = verify()
if (process.argv[2]) writeReport(process.argv[2], result)
console.log(JSON.stringify(result.bundle.checks, null, 2))
