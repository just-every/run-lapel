/** What the owner compares between a request and their reviewer list. Made from one grant, so a new invitation changes it.
 * It gives no access and cannot be turned back into the grant. Two grants can share one, so check it against the list.
 * Eight digits: the agent door takes nine or more for a phone number and drops them from a decided request. */
export async function reviewerNumber(grant: string): Promise<string> {
 const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lapel reviewer number:' + grant))
 const digits = String(new DataView(hash).getBigUint64(0) % 100_000_000n).padStart(8, '0')
 return digits.slice(0, 4) + ' ' + digits.slice(4)
}
