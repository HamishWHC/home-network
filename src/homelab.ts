/** Services on the homelab's fixed addresses (Homelab network, sites with a homelab only). */

/**
 * The homelab's web gateway: the cluster's ingress, on a one-address
 * LoadBalancer pool. My DNS resolves every homelab app's hostname to it, so
 * guests and IoT (Open) reach it, on HTTP and HTTPS only.
 */
export const HOMELAB_WEB = { address: "192.168.2.32", ports: [80, 443] };

/**
 * The homelab's DNS server: an authoritative BIND for `domain`, which
 * external-dns fills from the cluster, on a fixed LoadBalancer address. The
 * gateway forwards the domain's queries to it (`src/dns.ts`). The base domain
 * will change, so it's only here.
 */
export const HOMELAB_DNS = { domain: "homelab.hamishwhc.com", address: "192.168.2.33" };
