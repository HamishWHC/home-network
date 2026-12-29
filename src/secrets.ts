import type * as Secrets from "alchemy/Secrets";
import * as Config from "effect/Config";
import { ConfigError } from "effect/Config";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { SecretSpec } from "secretspec";

/** A `secrets` entry that resolves the secretspec profile named like the selected Alchemy profile. */
export class SecretSpecProvider extends Data.TaggedClass("home-network/SecretProvider::SecretSpec")<{
	readonly layer: Secrets.SecretsLayer;
}> {}

const sourceError = (message: string, cause?: unknown) =>
	new ConfigError(new ConfigProvider.SourceError({ message, ...(cause === undefined ? {} : { cause }) }));

const load = (profile: string, scope: string | undefined) =>
	Effect.tryPromise({
		try: () => {
			const builder = SecretSpec.builder()
				.withPath("secretspec.toml")
				.withProfile(profile)
				.withReason(`alchemy run with profile ${profile}`);
			return (scope === undefined ? builder : builder.withScope(scope)).loadAsync();
		},
		catch: (cause) =>
			sourceError(
				`secretspec couldn't resolve profile "${profile}"${scope === undefined ? "" : ` (scope ${scope})`}: ${cause instanceof Error ? cause.message : String(cause)}`,
				cause,
			),
	}).pipe(
		Effect.map((resolved) => {
			const fields = Object.entries(resolved.fields()).flatMap(([name, value]) =>
				value === null ? [] : [[name, value] as const],
			);
			return ConfigProvider.fromUnknown(Object.fromEntries(fields));
		}),
	);

/**
 * The secrets of the selected profile. Alchemy builds every `secrets` entry on
 * a view where `ALCHEMY_PROFILE` is `--profile` (or the shell's
 * `ALCHEMY_PROFILE`), never a value from a provider, so this can't be
 * redirected by a secret. With no profile selected there are no secrets, and
 * the stack's profile check (`site` in `src/sites.ts`) says what to pass.
 */
const resolve = (scope: string | undefined) =>
	Effect.gen(function* () {
		const profile = yield* Config.option(Config.String("ALCHEMY_PROFILE"));
		if (Option.isNone(profile)) return ConfigProvider.fromUnknown({});
		return yield* load(profile.value, scope);
	});

/**
 * Adds the selected profile's secrets to the stack's configuration, keyed by
 * secret name: the console's `UNIFI_*` credentials, which the provider reads
 * as it would environment variables, and the Wi-Fi secrets. `scope` limits
 * them to a secretspec scope.
 *
 * ```ts
 * secrets: [Secrets.ProcessEnv(), SecretSpecSecrets()]
 * ```
 */
export const SecretSpecSecrets = (options: { readonly scope?: string } = {}) =>
	new SecretSpecProvider({ layer: ConfigProvider.layerAdd(resolve(options.scope), { asPrimary: true }) });
