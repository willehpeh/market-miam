import { SubdomainAlreadyAssignedError } from './subdomain-already-assigned.error';
import { SubdomainAssignment, SubdomainRegistry } from './subdomain-registry';
import { SubdomainTakenError } from './subdomain-taken.error';

export class InMemorySubdomainRegistry implements SubdomainRegistry {
  private readonly vendors = new Map<string, string>();

  async register(subdomain: string, vendorId: string): Promise<void> {
    const name = subdomain.toLowerCase();
    const assignedTo = this.vendors.get(name);
    if (assignedTo === vendorId) {
      return;
    }
    if (assignedTo !== undefined) {
      throw new SubdomainTakenError();
    }
    const reserved = await this.subdomainFor(vendorId);
    if (reserved !== undefined && reserved !== name) {
      throw new SubdomainAlreadyAssignedError();
    }
    this.vendors.set(name, vendorId);
  }

  async vendorFor(subdomain: string): Promise<string | undefined> {
    return this.vendors.get(subdomain.toLowerCase());
  }

  async subdomainFor(vendorId: string): Promise<string | undefined> {
    for (const [subdomain, id] of this.vendors) {
      if (id === vendorId) return subdomain;
    }
    return undefined;
  }

  async removeFor(vendorId: string): Promise<void> {
    for (const [subdomain, id] of this.vendors) {
      if (id === vendorId) this.vendors.delete(subdomain);
    }
  }

  async assignments(): Promise<SubdomainAssignment[]> {
    return [...this.vendors]
      .map(([subdomain, vendorId]) => ({ subdomain, vendorId }))
      .sort((a, b) => (a.subdomain < b.subdomain ? -1 : 1));
  }
}
