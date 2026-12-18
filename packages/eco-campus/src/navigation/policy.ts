import { freezeData } from '../core/register.js'

export const roles = Object.freeze(['visitor', 'hosted', 'resident', 'service'] as const)
export type Role = (typeof roles)[number]
export type Access = 'Public' | 'Hosted' | 'Resident' | 'Private' | 'Service'

function policy(accessClass: Access, allowedRoles: readonly Role[]) {
  return freezeData({
    accessClass,
    allowedRoles,
    requiresIndividualGrant: accessClass === 'Private',
  })
}

const policies = {
  Public: policy('Public', roles),
  Hosted: policy('Hosted', ['hosted', 'resident', 'service']),
  Resident: policy('Resident', ['resident']),
  Private: policy('Private', ['resident']),
  Service: policy('Service', ['service']),
}

export function accessPolicy(accessClass: Access) {
  return policies[accessClass]
}

// Existing exterior role eligibility only. The host owns individual grants.
export function allowed(role: Role, access: Access) {
  return Object.hasOwn(policies, access) && policies[access].allowedRoles.includes(role)
}
