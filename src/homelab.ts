/** Services on the homelab's fixed addresses (Homelab network, sites with a homelab only). */

/**
 * The homelab's web gateway: the cluster's ingress, on a one-address
 * LoadBalancer pool. My DNS resolves every homelab app's hostname to it, so
 * guests and IoT (Open) reach it, on HTTP and HTTPS only.
 */
export const HOMELAB_WEB = { address: "192.168.2.32", ports: [80, 443] };
