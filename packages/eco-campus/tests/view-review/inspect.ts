import { scan } from './model.js'
const { summary, rows } = scan()
console.log(JSON.stringify(process.argv.includes('--all') ? { summary, rows } : summary, null, 2))
