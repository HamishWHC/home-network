import * as UnifiNetwork from "@alchemy-unifi/network";
import { RemovalPolicy } from "alchemy";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import type { Networks } from "./networks.ts";

/** Settings both SSIDs share. */
const common = {
	type: "STANDARD",
	enabled: true,
	hideName: false,
	multicastToUnicastConversionEnabled: false,
	uapsdEnabled: false,
	channel2gLockedTo6: false,
	dtimPeriod2gLockedTo3: false,
	advertiseDeviceName: false,
	arpProxyEnabled: false,
	bssTransitionEnabled: true,
} as const;

/** The stage's Wi-Fi secrets, from its 1Password item (see `secretspec.toml`). */
const WifiSecrets = Config.all({
	mainSsid: Config.NonEmptyString("WIFI_MAIN_SSID"),
	mainPassphrase: Config.Redacted("WIFI_MAIN_PASSPHRASE"),
	iotSsid: Config.NonEmptyString("WIFI_IOT_SSID"),
	iotPassphraseOpen: Config.Redacted("WIFI_IOT_PASSPHRASE_OPEN"),
	iotPassphraseRestricted: Config.Redacted("WIFI_IOT_PASSPHRASE_RESTRICTED"),
});

/**
 * The two SSIDs. Their names identify the houses, so they come from the
 * stage's secrets along with the passphrases.
 */
export const wifi = (networks: Networks) =>
	Effect.gen(function* () {
		const secrets = yield* WifiSecrets;
		const main = yield* UnifiNetwork.WifiBroadcast("main", {
			...common,
			name: secrets.mainSsid,
			network: networks.trusted,
			clientIsolationEnabled: false,
			bandSteeringEnabled: true,
			broadcastingFrequenciesGHz: [2.4, 5, 6],
			handoffSuggestionsConfiguration: { band6GHzRssiThreshold: -88 },
			securityConfiguration: {
				type: "WPA2_WPA3_PERSONAL",
				passphrase: secrets.mainPassphrase,
				pmfMode: "OPTIONAL",
				fastRoamingEnabled: false,
				wpa3FastRoamingEnabled: false,
				saeConfiguration: { anticloggingThresholdSeconds: 5, syncTimeSeconds: 5 },
			},
		}).pipe(RemovalPolicy.retain());

		/** One SSID for IoT devices; the key a device joins with picks its network. */
		const iot = yield* UnifiNetwork.WifiBroadcast("iot", {
			...common,
			name: secrets.iotSsid,
			clientIsolationEnabled: true,
			bandSteeringEnabled: false,
			broadcastingFrequenciesGHz: [2.4, 5],
			securityConfiguration: {
				type: "WPA2_PERSONAL",
				fastRoamingEnabled: false,
				presharedKeys: [
					{
						network: { type: "SPECIFIC", networkId: networks.iotOpen.networkId },
						passphrase: secrets.iotPassphraseOpen,
					},
					{
						network: { type: "SPECIFIC", networkId: networks.iotRestricted.networkId },
						passphrase: secrets.iotPassphraseRestricted,
					},
				],
			},
		});

		return { main, iot };
	});
