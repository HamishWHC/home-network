import * as UnifiNetwork from "@alchemy-unifi/network";
import * as Effect from "effect/Effect";
import { HOMELAB_DNS } from "./homelab.ts";
import type { Site } from "./sites.ts";

/**
 * The gateway's DNS policies. On sites with a homelab, it forwards the
 * homelab's domain to the homelab's DNS server, so every network resolves
 * the cluster's names through the gateway.
 *
 * No firewall policy is needed for the forwarded queries: the gateway sends
 * them itself, and UniFi's built-in matrix allows everything from the
 * Gateway zone to every other zone, Dmz included.
 */
export const dns = (site: Site) =>
	Effect.gen(function* () {
		if (!site.homelab) return {};
		return {
			homelab: yield* UnifiNetwork.DnsPolicy("dns-forward-homelab", {
				type: "FORWARD_DOMAIN",
				enabled: true,
				domain: HOMELAB_DNS.domain,
				ipAddress: HOMELAB_DNS.address,
			}),
		};
	});
