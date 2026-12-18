import { getNavigationRegister } from '../../src/destination/network.js'
import { check } from './registry.js'

const document = getNavigationRegister()
check('navigation-register', document)
process.stdout.write(JSON.stringify(document, null, 2) + '\n')
