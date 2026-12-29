import * as UnifiNetwork from "@alchemy-unifi/network";
import * as Alchemy from "alchemy";
import * as Secrets from "alchemy/Secrets";
import { Stack } from "alchemy/Stack";
import * as Effect from "effect/Effect";
import { firewall } from "./src/firewall.ts";
import { networks } from "./src/networks.ts";
import { SecretSpecSecrets } from "./src/secrets.ts";
import { PLACEHOLDER_STAGE, site } from "./src/sites.ts";
import { wifi } from "./src/wifi.ts";
import { zones } from "./src/zones.ts";

/**
 * One stack, deployed once per physical site. The stage selects the site
 * (`--stage home`), and a profile for that site (`--profile home` or
 * `--profile home-remote`) picks the secretspec profile with its console's
 * credentials and its Wi-Fi secrets.
 */
export default Alchemy.Stack(
	"HomeNetwork",
	{
		providers: UnifiNetwork.providers(),
		state: UnifiNetwork.state(),
		// The shell first, so the selected profile's secrets override it: a stray UNIFI_* can't redirect a run.
		// The placeholder stage (state and profile commands) gets only the console's credentials.
		secrets: ({ stage }) => [
			Secrets.ProcessEnv(),
			SecretSpecSecrets(stage === PLACEHOLDER_STAGE ? { scope: "console" } : {}),
		],
	},
	Effect.gen(function* () {
		if ((yield* Stack).stage === PLACEHOLDER_STAGE) return undefined;
		// Fails unless the profile belongs to this stage's site.
		const current = yield* site;
		const zoneResources = yield* zones;
		const networkResources = yield* networks(current, zoneResources);
		const wifiResources = yield* wifi(networkResources);
		yield* firewall(current, zoneResources, networkResources);
		return {
			site: current.name,
			networks: Object.values(networkResources).flatMap((n) => (n === undefined ? [] : [n.vlanId])),
			wifi: [wifiResources.main.wifiBroadcastId, wifiResources.iot.wifiBroadcastId],
		};
	}),
);
